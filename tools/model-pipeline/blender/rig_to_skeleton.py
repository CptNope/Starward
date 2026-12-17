"""rig_to_skeleton.py: turn an AI-generated textured mesh (TRELLIS.2, Hunyuan3D...) into a small,
rigged, animated game GLB by reusing the skeleton and clips of a character you already have.

Run inside Blender, either
    blender -b -P rig_to_skeleton.py -- config.json
or, through the Blender MCP, exec this file's text after setting CONFIG = {...} (a dict),
then call run(CONFIG). Everything happens in a new scene, so the open file is left alone.

Config (paths are absolute; numbers in metres, Blender axes: Z up, character faces -Y):
{
  "mesh":     "C:/.../trellis_00001_.glb",       # AI mesh with a baked base-colour texture
  "rig_from": "C:/.../regent_mv.glb",            # rigged GLB whose skeleton + NLA clips to reuse
  "out_glb":  "C:/.../regent_trellis.glb",
  "out_blend": "C:/.../regent_trellis.blend",    # optional
  "out_texture": "C:/.../regent_trellis_texture.png",
  "scene": "Regent_Trellis",
  "height": 2.25,          # scale so the mesh is this tall (match the reference rig)
  "rotate_z": 0,           # degrees, if the AI mesh does not face -Y
  "offset": [0.03, -0.06], # x, y nudge after centring, to sit on the reference skeleton
  "faces": 10500,          # target triangle count
  "texture": 1024,         # base-colour texture size
  "keep_hi": true,         # keep the full-detail mesh, hidden, in the scene
  "move_bones": {"hand.L": [0.47, -0.36, 1.30], "staff": [0.455, -0.49, 1.24]},
                           # move a bone's head; direction, length and roll are kept, so shared
                           # animations still move it the same way
  "skin_to": {"forearm.L": "hand.L"},   # weight this bone along head -> other bone's head
  "torso": ["hips", "spine", "chest", "neck"],
  "skip_bones": ["root"],
  "rigid": [                # parts that move as one piece with one bone (checked in order)
    {"bone": "staff",
     "cylinders": [[0.455, -0.49, 0.075, -1, 1.62]],          # x, y, radius, zmin, zmax
     "boxes": [[0.25, -9, 1.62, 0.70, -0.36, 9]],             # xmin, ymin, zmin, xmax, ymax, zmax
     "not_boxes": [[-9, -0.44, 1.15, 9, 9, 1.38]]}            # carve out (the gripping hand)
  ],
  "colour_rigid": [         # texture-colour parts that follow one bone (e.g. bone wings on the back)
    {"bone": "chest", "kind": "bone", "boxes": [[-9, 0.12, 0.9, 9, 9, 2.05]]}
  ],
  "cloth_kinds": ["cloth", "gold"],     # colour kinds that hang like cloth (blend toward torso)
  "cloth_free": 0.08, "cloth_full": 0.22, # limb distance where the torso blend starts / is total
  "colours": {               # HSV ranges that classify each vertex from the texture
    "cloth": {"h": [0.68, 0.85], "s": [0.25, 1]},
    "gold":  {"h": [0.05, 0.17], "s": [0.45, 1]},
    "bone":  {"h": [0.05, 0.14], "v": [0.35, 1]}
  }
}
"""
import bpy, bmesh, colorsys, json, math, os, sys
from mathutils import Vector


def _in_range(val, rng):
    return rng is None or rng[0] <= val <= rng[1]


def _classify(rgb, colours):
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    for kind, r in colours.items():
        if _in_range(h, r.get("h")) and _in_range(s, r.get("s")) and _in_range(v, r.get("v")):
            return kind
    return "other"


def _in_box(p, b):
    return b[0] <= p.x <= b[3] and b[1] <= p.y <= b[4] and b[2] <= p.z <= b[5]


def _in_cyl(p, c):
    return ((p.x - c[0]) ** 2 + (p.y - c[1]) ** 2) ** 0.5 <= c[2] and c[3] <= p.z <= c[4]


def _dseg(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - (a + ab * t)).length


def _import(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def run(cfg):
    log = []
    say = lambda *a: (log.append(" ".join(str(x) for x in a)), print(*a))
    # 1. a fresh scene
    if not bpy.app.background:  # Blender with a UI (the MCP): work in a new scene, leave the open one alone
        sc = bpy.data.scenes.new(cfg.get("scene", "AI_Character"))
        bpy.context.window.scene = sc
    else:  # headless (blender -b, or the bpy module): no window to switch; start from an empty scene
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
    # 2. the reference skeleton and its clips (drop its meshes)
    ref = _import(cfg["rig_from"])
    rig = next(o for o in ref if o.type == "ARMATURE")
    for o in ref:
        if o is not rig:
            bpy.data.objects.remove(o, do_unlink=True)
    rig.name = cfg.get("rig_name", sc.name + "_Rig")
    rig.data.name = rig.name
    for pb in rig.pose.bones:
        pb.custom_shape = None
    say("skeleton", len(rig.data.bones), "bones; clips",
        [t.name for t in rig.animation_data.nla_tracks] if rig.animation_data else [])
    # 3. the AI mesh: join, weld, orient, scale, centre
    parts = [o for o in _import(cfg["mesh"]) if o.type == "MESH"]
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    hi = bpy.context.view_layer.objects.active
    hi.rotation_euler.z += math.radians(cfg.get("rotate_z", 0))
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new(); bm.from_mesh(hi.data)
    n0 = len(bm.verts)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=cfg.get("weld", 0.00002))
    bm.to_mesh(hi.data); bm.free()
    co = [v.co for v in hi.data.vertices]
    lo_z, hi_z = min(c.z for c in co), max(c.z for c in co)
    s = cfg.get("height", 2.0) / max(hi_z - lo_z, 1e-6)
    cx = (min(c.x for c in co) + max(c.x for c in co)) / 2
    cy = (min(c.y for c in co) + max(c.y for c in co)) / 2
    ox, oy = cfg.get("offset", [0, 0])
    for v in hi.data.vertices:
        v.co = Vector(((v.co.x - cx) * s + ox, (v.co.y - cy) * s + oy, (v.co.z - lo_z) * s))
    hi.name = sc.name + "_hi"
    say("mesh", n0, "verts ->", len(hi.data.vertices), "after weld;", len(hi.data.polygons), "faces")
    # 4. decimated game copy
    lo = hi.copy(); lo.data = hi.data.copy()
    sc.collection.objects.link(lo)
    lo.name = lo.data.name = cfg.get("mesh_name", sc.name.lower())
    m = lo.modifiers.new("dec", "DECIMATE")
    m.ratio = min(1.0, cfg.get("faces", 10000) / max(len(lo.data.polygons), 1))
    m.use_collapse_triangulate = True
    for o in bpy.context.selected_objects:
        o.select_set(False)
    lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.modifier_apply(modifier="dec")
    say("game mesh", len(lo.data.vertices), "verts,", len(lo.data.polygons), "faces")
    if cfg.get("keep_hi", True):
        hi.hide_set(True); hi.hide_render = True
    else:
        bpy.data.objects.remove(hi, do_unlink=True)
    # 5. base colour only, smaller
    src = None
    for mat in lo.data.materials:
        if mat and mat.use_nodes:
            for n in mat.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED" and n.inputs["Base Color"].links:
                    fn = n.inputs["Base Color"].links[0].from_node
                    if fn.type == "TEX_IMAGE":
                        src = fn.image
    if src is None:
        raise SystemExit("No base-colour image texture on the AI mesh.")
    img = src.copy(); img.name = lo.name + "_texture"
    size = cfg.get("texture", 1024)
    img.scale(size, size)
    if cfg.get("out_texture"):
        img.filepath_raw = cfg["out_texture"]; img.file_format = "PNG"; img.save()
    mat = bpy.data.materials.new(lo.name + "_mat"); mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    t = mat.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img
    mat.node_tree.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.85; bsdf.inputs["Metallic"].default_value = 0.0
    lo.data.materials.clear(); lo.data.materials.append(mat)
    # 6. move bones to fit (keep direction, length and roll so shared clips still work)
    if cfg.get("move_bones"):
        for o in bpy.context.selected_objects:
            o.select_set(False)
        bpy.context.view_layer.objects.active = rig; rig.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        for name, head in cfg["move_bones"].items():
            b = rig.data.edit_bones[name]; d = b.tail - b.head
            b.head = Vector(head); b.tail = Vector(head) + d
        bpy.ops.object.mode_set(mode="OBJECT")
    # 7. per-vertex colour kind from the texture
    me = lo.data; W, H = img.size; px = img.pixels[:]
    uvl = me.uv_layers.active.data; acc = {}
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; u, v = uvl[li].uv
            x = min(W - 1, max(0, int((u % 1) * W))); y = min(H - 1, max(0, int((v % 1) * H))); k = (y * W + x) * 4
            c = acc.setdefault(vi, [0, 0, 0, 0]); c[0] += px[k]; c[1] += px[k + 1]; c[2] += px[k + 2]; c[3] += 1
    colours = cfg.get("colours", {})
    kind = {vi: _classify((c[0] / c[3], c[1] / c[3], c[2] / c[3]), colours) for vi, c in acc.items()}
    counts = {}
    for k in kind.values():
        counts[k] = counts.get(k, 0) + 1
    say("colour kinds", counts)
    # 8. weights: nearest two bones (1/d^4); cloth far from a limb blends toward the torso
    skip = set(cfg.get("skip_bones", ["root"]))
    segs = {b.name: (rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local)
            for b in rig.data.bones if b.name not in skip and b.use_deform}
    for a, b in cfg.get("skin_to", {}).items():
        segs[a] = (segs[a][0], segs[b][0])
    torso = set(cfg.get("torso", ["hips", "spine", "chest", "neck"]))
    rigid = cfg.get("rigid", []); colour_rigid = cfg.get("colour_rigid", [])
    rigid_bones = {r["bone"] for r in rigid}
    limbs = {n for n in segs if n not in torso and n not in rigid_bones and n != "head"}
    cloth_kinds = set(cfg.get("cloth_kinds", ["cloth"]))
    free, full = cfg.get("cloth_free", 0.08), cfg.get("cloth_full", 0.22)
    for g in list(lo.vertex_groups):
        lo.vertex_groups.remove(g)
    G = {n: lo.vertex_groups.new(name=n) for n in segs}
    stats = {}
    for v in me.vertices:
        p = lo.matrix_world @ v.co; k = kind.get(v.index, "other"); done = False
        for r in rigid:
            hit = any(_in_cyl(p, c) for c in r.get("cylinders", [])) or any(_in_box(p, b) for b in r.get("boxes", []))
            if hit and not any(_in_box(p, b) for b in r.get("not_boxes", [])):
                G[r["bone"]].add([v.index], 1.0, "REPLACE"); stats[r["bone"]] = stats.get(r["bone"], 0) + 1; done = True; break
        if done:
            continue
        for r in colour_rigid:
            if k == r["kind"] and any(_in_box(p, b) for b in r.get("boxes", [])):
                G[r["bone"]].add([v.index], 1.0, "REPLACE"); stats["colour:" + r["bone"]] = stats.get("colour:" + r["bone"], 0) + 1; done = True; break
        if done:
            continue
        d = sorted((_dseg(p, *segs[n]), n) for n in segs if n not in rigid_bones)
        w = {n: 1 / max(dist, 0.02) ** 4 for dist, n in d[:2]}
        if k in cloth_kinds and d[0][1] in limbs:
            f = min(1.0, max(0.0, (d[0][0] - free) / max(full - free, 1e-6)))
            if f > 0:
                tn = min((dist, n) for dist, n in d if n in torso)[1]
                tot = sum(w.values()); w = {n: x / tot * (1 - f) for n, x in w.items()}; w[tn] = w.get(tn, 0) + f
                stats["cloth blend"] = stats.get("cloth blend", 0) + 1
        tot = sum(w.values())
        for n, x in w.items():
            G[n].add([v.index], x / tot, "REPLACE")
    say("weights", stats)
    lo.parent = rig; lo.matrix_parent_inverse = rig.matrix_world.inverted()
    lo.modifiers.new("Armature", "ARMATURE").object = rig
    # 9. export: rest pose, every NLA track becomes a clip
    ad = rig.animation_data
    if ad:
        ad.action = None
        for t in ad.nla_tracks:
            t.mute = False
    for pb in rig.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    rig.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=cfg["out_glb"], use_selection=True, use_active_scene=True, export_format="GLB",
                              export_animation_mode="NLA_TRACKS", export_skins=True,
                              export_image_format="JPEG", export_image_quality=88)
    say("exported", cfg["out_glb"], round(os.path.getsize(cfg["out_glb"]) / 1e6, 2), "MB")
    if cfg.get("out_blend"):
        bpy.ops.wm.save_as_mainfile(filepath=cfg["out_blend"], copy=True)
        say("saved", cfg["out_blend"])
    return {"rig": rig.name, "mesh": lo.name, "scene": sc.name, "log": log}


if __name__ == "__main__" and "--" in sys.argv:
    run(json.load(open(sys.argv[sys.argv.index("--") + 1], encoding="utf-8")))
