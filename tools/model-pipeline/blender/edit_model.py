"""edit_model.py: common clean-up and edits for AI-made models, as a list of steps.

    blender -b -P edit_model.py -- edits.json
    python edit_model.py edits.json                (with the bpy module: pip install bpy)
or through the Blender MCP: exec this file's text, then print(run(CONFIG)["log"]).

{
  "in": "C:/.../model.glb",              # .glb/.gltf/.fbx/.obj/.blend
  "steps": [
    {"op": "join"},                           # one mesh object
    {"op": "merge", "dist": 0.0005},          # weld duplicate vertices
    {"op": "remove_loose", "min_verts": 30},  # drop floating crumbs
    {"op": "decimate", "faces": 8000},        # collapse to about this many triangles (keeps UVs)
    {"op": "rotate", "z": 90},                # degrees about x/y/z
    {"op": "mirror_x"},                       # flip left/right
    {"op": "scale_to", "height": 1.8},        # or "length" (Y) or "width" (X), metres
    {"op": "floor"},                          # centre on x/y, lowest point at z = 0
    {"op": "normals"},                        # recalculate outside
    {"op": "shade", "mode": "smooth"},        # smooth | flat | auto (with "angle": 30)
    {"op": "texture", "size": 1024},          # shrink every image
    {"op": "delete_below", "z": 0.0},         # cut away a base/stand under z (e.g. a display plinth)
    {"op": "keep_largest"},                   # keep only the biggest connected part
    {"op": "export", "path": "C:/.../model_clean.glb"}   # .glb, .gltf, .fbx, .obj or .blend
  ]
}
Axes are Blender's: Z up, the model faces -Y (a glTF that faces +Z imports facing -Y). Keep
rigged models' skeleton in mind: rotate/scale/floor move the armature too when one is present.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector


def _meshes():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def _roots():
    return [o for o in bpy.context.scene.objects if o.parent is None]


def _select(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or (objs[0] if objs else None)


def _bounds():
    pts = [o.matrix_world @ Vector(c) for o in _meshes() for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def _transform_all(m):
    for o in _roots():
        o.matrix_world = m @ o.matrix_world


def _load(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == '.blend':
        bpy.ops.wm.open_mainfile(filepath=path); return
    if not bpy.app.background:
        for o in list(bpy.context.scene.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)  # headless: no default cube/light/camera
    {'.glb': lambda: bpy.ops.import_scene.gltf(filepath=path), '.gltf': lambda: bpy.ops.import_scene.gltf(filepath=path),
     '.fbx': lambda: bpy.ops.import_scene.fbx(filepath=path), '.obj': lambda: bpy.ops.wm.obj_import(filepath=path)}[ext]()


def _edit(fn):
    for o in _meshes():
        bm = bmesh.new(); bm.from_mesh(o.data); fn(bm, o); bm.to_mesh(o.data); bm.free(); o.data.update()


def step(s, say):
    op = s['op']
    if op == 'join':
        ms = _meshes()
        if len(ms) > 1:
            _select(ms); bpy.ops.object.join()
        say(f'join: {len(ms)} mesh(es)')
    elif op == 'merge':
        _edit(lambda bm, o: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=s.get('dist', 0.0005)))
    elif op in ('remove_loose', 'keep_largest'):
        def fn(bm, o):
            seen, parts = set(), []
            for v in bm.verts:
                if v in seen:
                    continue
                stack, part = [v], []
                seen.add(v)
                while stack:
                    x = stack.pop(); part.append(x)
                    for e in x.link_edges:
                        y = e.other_vert(x)
                        if y not in seen:
                            seen.add(y); stack.append(y)
                parts.append(part)
            parts.sort(key=len, reverse=True)
            drop = parts[1:] if op == 'keep_largest' else [p for p in parts if len(p) < s.get('min_verts', 30)]
            bmesh.ops.delete(bm, geom=[v for p in drop for v in p], context='VERTS')
            say(f'{op}: removed {len(drop)} of {len(parts)} parts from {o.name}')
        _edit(fn)
    elif op == 'decimate':
        for o in _meshes():
            tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
            if tris > s['faces']:
                _select([o]); m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = s['faces'] / tris
                bpy.ops.object.modifier_apply(modifier=m.name)
                say(f'decimate {o.name}: {tris} -> {sum(len(p.vertices) - 2 for p in o.data.polygons)}')
    elif op == 'rotate':
        m = Matrix.Rotation(math.radians(s.get('z', 0)), 4, 'Z') @ Matrix.Rotation(math.radians(s.get('y', 0)), 4, 'Y') @ Matrix.Rotation(math.radians(s.get('x', 0)), 4, 'X')
        _transform_all(m)
    elif op == 'mirror_x':
        _transform_all(Matrix.Scale(-1, 4, (1, 0, 0)))
        for o in _meshes():
            o.data.flip_normals() if hasattr(o.data, 'flip_normals') else None
    elif op == 'scale_to':
        lo, hi = _bounds(); size = hi - lo
        k = s['height'] / size.z if 'height' in s else s['length'] / size.y if 'length' in s else s['width'] / size.x
        _transform_all(Matrix.Scale(k, 4)); say(f'scale x{k:.3f}')
    elif op == 'floor':
        lo, hi = _bounds(); _transform_all(Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
    elif op == 'normals':
        _edit(lambda bm, o: bmesh.ops.recalc_face_normals(bm, faces=bm.faces))
    elif op == 'shade':
        for o in _meshes():
            _select([o])
            if s.get('mode') == 'flat':
                bpy.ops.object.shade_flat()
            elif s.get('mode') == 'auto':
                bpy.ops.object.shade_auto_smooth(angle=math.radians(s.get('angle', 30)))
            else:
                bpy.ops.object.shade_smooth()
    elif op == 'texture':
        for img in bpy.data.images:
            if img.size[0] and max(img.size) > s['size']:
                k = s['size'] / max(img.size); img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))
                say(f'texture {img.name}: {img.size[0]}x{img.size[1]}')
    elif op == 'delete_below':
        z = s.get('z', 0.0)
        def fn(bm, o):
            mw = o.matrix_world
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if (mw @ v.co).z < z], context='VERTS')
        _edit(fn)
    elif op == 'export':
        p = s['path']; ext = os.path.splitext(p)[1].lower(); os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
        if ext in ('.glb', '.gltf'):
            bpy.ops.export_scene.gltf(filepath=p, export_format='GLB' if ext == '.glb' else 'GLTF_SEPARATE', use_active_scene=True, export_animations=True, export_yup=True)
        elif ext == '.fbx':
            bpy.ops.export_scene.fbx(filepath=p, path_mode='COPY', embed_textures=True, bake_anim=True)
        elif ext == '.obj':
            bpy.ops.wm.obj_export(filepath=p)
        elif ext == '.blend':
            bpy.ops.wm.save_as_mainfile(filepath=p)
        say(f'export {p} ({os.path.getsize(p) // 1024} KB)')
    else:
        raise ValueError(f'unknown op {op!r}')


def run(cfg):
    log = []
    say = lambda *a: (log.append(' '.join(str(x) for x in a)), print(*a))
    if cfg.get('in'):
        _load(cfg['in'])
    for s in cfg.get('steps', []):
        step(s, say)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in _meshes())
    lo, hi = _bounds()
    say(f'now: {len(_meshes())} mesh(es), {tris} triangles, size {tuple(round(v, 3) for v in (hi - lo))}')
    return {'log': '\n'.join(log)}


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if args:
        print(run(json.load(open(args[0], encoding='utf-8')))['log'])
