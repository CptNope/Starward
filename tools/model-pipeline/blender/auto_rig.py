"""auto_rig.py: rig and animate an AI-made mesh from scratch (no reference skeleton needed).

Builds a skeleton for a body plan, fitted to the mesh itself (hands at the arm tips, feet at the
lowest points, wing tips, tentacles), skins the mesh to it with distance weights blended at the
joints, keys a set of looping game clips, and exports one GLB with every clip.

    blender -b -P auto_rig.py -- config.json
    python auto_rig.py config.json                 (with the bpy module: pip install bpy)
or through the Blender MCP: exec this file's text, then print(run(CONFIG)["log"]).

Config (metres; Blender axes: Z up, the creature faces -Y; TRELLIS GLBs import facing -Y):
{
  "mesh": "C:/.../model.glb",          # textured mesh (TRELLIS output, or game_ready output)
  "out_glb": "C:/.../model_rigged.glb",
  "out_blend": "C:/.../model_rigged.blend",   # optional
  "body": "biped",       # biped | quadruped | flyer | multileg | floater
  "legs": 8,             # multileg: number of legs (6 crawler, 8 spider)
  "tail": true,          # quadruped / flyer / multileg: add a tail chain toward +Y
  "rotate_z": 0,         # degrees, if the mesh does not face -Y
  "height": 1.8,         # scale the mesh to this height (omit to keep its size)
  "faces": 6000,         # decimate to about this many triangles first (omit to keep)
  "texture": 1024,       # shrink the base-colour texture (omit to keep)
  "clips": ["idle", "walk", "run", "attack", "hit", "death"],   # any the body plan supports
  "fps": 30
}
Clips per body: biped and quadruped: idle walk run attack hit death; flyer: idle fly glide
attack hit death; multileg: idle walk attack hit death; floater: idle swim attack hit death.
Bones use Blender's .L/.R naming, so the result also works with Blender's own mirror tools.
"""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector, Quaternion, Matrix

CLIPS = {
    'biped': ['idle', 'walk', 'run', 'attack', 'hit', 'death'],
    'quadruped': ['idle', 'walk', 'run', 'attack', 'hit', 'death'],
    'flyer': ['idle', 'fly', 'glide', 'attack', 'hit', 'death'],
    'multileg': ['idle', 'walk', 'attack', 'hit', 'death'],
    'floater': ['idle', 'swim', 'attack', 'hit', 'death'],
}


# ---------------------------------------------------------------- mesh preparation
def _clear_scene():
    # headless: start from an empty factory scene (no default cube, light or camera)
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _import(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    for o in new:
        if o.type not in ('MESH',):
            bpy.data.objects.remove(o, do_unlink=True)
    for o in meshes:  # bake parents/transforms into the mesh
        mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


def _prepare(ob, cfg, say):
    if cfg.get('rotate_z'):
        ob.rotation_euler[2] = math.radians(cfg['rotate_z'])
        bpy.ops.object.transform_apply(rotation=True)
    if cfg.get('faces') and len(ob.data.polygons) > cfg['faces']:
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        m = ob.modifiers.new('decimate', 'DECIMATE'); m.ratio = min(1.0, cfg['faces'] / max(tris, 1))
        bpy.ops.object.modifier_apply(modifier=m.name)
        say(f'decimated {tris} -> {sum(len(p.vertices) - 2 for p in ob.data.polygons)} triangles')
    co = _coords(ob)
    lo, hi = co.min(0), co.max(0)
    s = cfg['height'] / (hi[2] - lo[2]) if cfg.get('height') else 1.0
    # centre on x/y, feet on the floor, then scale
    ob.data.transform(Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))))
    ob.data.update()
    if cfg.get('texture'):
        for mat in ob.data.materials:
            for n in (mat.node_tree.nodes if mat and mat.use_nodes else []):
                if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > cfg['texture']:
                    w, h = n.image.size; k = cfg['texture'] / max(w, h)
                    n.image.scale(max(1, int(w * k)), max(1, int(h * k)))
    return ob


def _coords(ob):
    a = np.empty(len(ob.data.vertices) * 3, dtype=np.float64)
    ob.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


# ---------------------------------------------------------------- skeleton templates
def _side_extreme(co, side, zlo, zhi):
    band = co[(co[:, 2] >= zlo) & (co[:, 2] <= zhi)]
    band = band[band[:, 0] * side > 0] if len(band) else band
    return Vector(band[np.argmax(band[:, 0] * side)]) if len(band) else None


def _feet(co, H, n, center=(0.0, 0.0)):
    """n foot points from the lowest vertices, clustered by angle around the body centre."""
    low = co[co[:, 2] < co[:, 2].min() + 0.12 * H]
    ang = np.arctan2(low[:, 0] - center[0], -(low[:, 1] - center[1]))  # 0 = straight ahead (-Y)
    order = np.argsort(ang); low, ang = low[order], ang[order]
    # k-means on the angle circle, seeded evenly
    cents = np.linspace(-math.pi, math.pi, n, endpoint=False) + math.pi / n
    for _ in range(20):
        d = np.abs(((ang[:, None] - cents[None, :]) + math.pi) % (2 * math.pi) - math.pi)
        lab = d.argmin(1)
        for k in range(n):
            if (lab == k).any():
                cents[k] = math.atan2(np.sin(ang[lab == k]).mean(), np.cos(ang[lab == k]).mean())
    feet = []
    for k in range(n):
        pts = low[lab == k]
        if len(pts) == 0:
            a = cents[k]; r = 0.4 * H; feet.append(Vector((center[0] + math.sin(a) * r, center[1] - math.cos(a) * r, 0.0)))
        else:
            far = pts[np.argsort(-np.hypot(pts[:, 0] - center[0], pts[:, 1] - center[1]))[:max(3, len(pts) // 5)]]
            feet.append(Vector(far.mean(0)))
    return feet


def _end_point(co, axis, sign, frac=0.05):
    """mean of the vertices within frac of the extreme along an axis (e.g. the snout at -Y)."""
    v = co[:, axis] * sign; th = v.max() - frac * (v.max() - v.min())
    return Vector(co[v >= th].mean(0))


def skeleton(co, body, cfg):
    lo, hi = co.min(0), co.max(0); H = hi[2]; W = hi[0] - lo[0]; L = hi[1] - lo[1]
    B = []  # (name, head, tail, parent, deform)
    add = lambda n, h, t, p=None, d=True: B.append((n, Vector(h), Vector(t), p, d))
    add('root', (0, 0, 0), (0, 0.25 * max(H, L) * 0.5, 0), None, False)
    if body == 'biped':
        add('hips', (0, 0, 0.50 * H), (0, 0, 0.58 * H), 'root'); add('spine', (0, 0, 0.58 * H), (0, 0, 0.70 * H), 'hips')
        add('chest', (0, 0, 0.70 * H), (0, 0, 0.82 * H), 'spine'); add('neck', (0, 0, 0.82 * H), (0, 0, 0.88 * H), 'chest')
        add('head', (0, 0, 0.88 * H), (0, 0, H), 'neck')
        for s, sd in ((1, 'L'), (-1, 'R')):
            sx = min(0.16 * H, 0.45 * W)
            tip = _side_extreme(co, s, 0.30 * H, 0.86 * H) or Vector((s * 0.4 * H, 0, 0.5 * H))
            sh = Vector((s * sx, 0, 0.80 * H)); hand = sh + (tip - sh) * 0.88
            el = (sh + hand) / 2 + Vector((0, 0.02 * H, 0))
            add(f'shoulder.{sd}', (s * 0.03 * H, 0, 0.80 * H), sh, 'chest'); add(f'upper_arm.{sd}', sh, el, f'shoulder.{sd}')
            add(f'forearm.{sd}', el, hand, f'upper_arm.{sd}'); add(f'hand.{sd}', hand, tip, f'forearm.{sd}')
            foot = co[(co[:, 2] < 0.06 * H) & (co[:, 0] * s > 0)]
            fx = float(foot[:, 0].mean()) if len(foot) else s * 0.09 * H
            add(f'thigh.{sd}', (s * 0.09 * H, 0, 0.50 * H), (fx, -0.01 * H, 0.27 * H), 'hips')
            add(f'shin.{sd}', (fx, -0.01 * H, 0.27 * H), (fx, 0, 0.05 * H), f'thigh.{sd}')
            add(f'foot.{sd}', (fx, 0, 0.05 * H), (fx, -0.10 * H, 0.01 * H), f'shin.{sd}')
    elif body in ('quadruped', 'flyer'):
        snout = _end_point(co, 1, -1); rear = _end_point(co, 1, 1)
        zb = 0.62 * H if body == 'quadruped' else float(np.median(co[:, 2]))
        yb, yf = lo[1] + 0.75 * L, lo[1] + 0.30 * L  # back and front of the body
        add('pelvis', (0, yb, zb), (0, (yb + yf) / 2, zb + 0.02 * H), 'root')
        add('spine', (0, (yb + yf) / 2, zb + 0.02 * H), (0, yf, zb + 0.04 * H), 'pelvis')
        neck = Vector((0, yf - 0.08 * L, (zb + snout.z) / 2 + 0.05 * H))
        add('neck', (0, yf, zb + 0.04 * H), neck, 'spine'); add('head', neck, (0, snout.y, snout.z), 'neck')
        if cfg.get('tail', True):
            mid = Vector((0, (yb + rear.y) / 2, (zb + rear.z) / 2))
            add('tail1', (0, yb, zb), mid, 'pelvis'); add('tail2', mid, (0, rear.y, rear.z), 'tail1')
        if body == 'quadruped':
            feet = _feet(co, H, 4, (0.0, (yb + yf) / 2))
            for f in feet:
                sd = 'L' if f.x > 0 else 'R'; fr = 'front' if f.y < (yb + yf) / 2 else 'back'
                hip = Vector((f.x * 0.7, yf if fr == 'front' else yb, zb - 0.05 * H)); knee = Vector((f.x, f.y + (0.02 if fr == 'front' else -0.02) * L, 0.28 * H))
                par = 'spine' if fr == 'front' else 'pelvis'
                add(f'leg_{fr}_upper.{sd}', hip, knee, par); add(f'leg_{fr}_lower.{sd}', knee, (f.x, f.y, 0.02 * H), f'leg_{fr}_upper.{sd}')
        else:
            for s, sd in ((1, 'L'), (-1, 'R')):
                tip = _side_extreme(co, s, lo[2], hi[2]) or Vector((s * W / 2, (yb + yf) / 2, zb))
                root = Vector((s * 0.08 * W, (yb + yf) / 2, zb + 0.03 * H)); mid = root + (tip - root) * 0.45
                add(f'wing_upper.{sd}', root, mid, 'spine'); add(f'wing_lower.{sd}', mid, tip, f'wing_upper.{sd}')
            low = co[co[:, 2] < lo[2] + 0.15 * (hi[2] - lo[2])]
            if len(low) > 10:
                for s, sd in ((1, 'L'), (-1, 'R')):
                    side = low[low[:, 0] * s > 0]
                    if len(side):
                        f = Vector(side.mean(0)); add(f'leg.{sd}', (s * 0.05 * W, yb - 0.05 * L, zb - 0.02 * H), f, 'pelvis')
    elif body == 'multileg':
        n = int(cfg.get('legs', 8)); zb = 0.5 * H
        feet = _feet(co, H, n)
        add('body', (0, 0.1 * L, zb), (0, -0.25 * L, zb), 'root')
        snout = _end_point(co, 1, -1); add('head', (0, -0.25 * L, zb), (0, snout.y, snout.z), 'body')
        if cfg.get('tail', False):
            rear = _end_point(co, 1, 1); top = Vector((0, (0.1 * L + rear.y) / 2, max(zb, rear.z)))
            add('tail1', (0, 0.1 * L, zb), top, 'body'); add('tail2', top, rear, 'tail1')
        for i, f in enumerate(sorted(feet, key=lambda p: (p.y, p.x))):
            sd = 'L' if f.x > 0 else 'R'; d = Vector((f.x, f.y, 0)); hip = Vector((0, f.y * 0.5, zb)) + d * 0.25
            knee = Vector((0, f.y * 0.5, 0)) + d * 0.6 + Vector((0, 0, 0.75 * H))
            add(f'leg{i}_upper.{sd}', hip, knee, 'body'); add(f'leg{i}_lower.{sd}', knee, f, f'leg{i}_upper.{sd}')
    elif body == 'floater':
        zt = 0.45 * H
        add('body', (0, 0, zt), (0, 0, H), 'root')
        below = co[co[:, 2] < zt]
        if len(below) > 20:
            ang = np.arctan2(below[:, 0], -below[:, 1]); k = 8
            for i in range(k):
                a0 = -math.pi + 2 * math.pi * i / k; sel = below[(ang >= a0) & (ang < a0 + 2 * math.pi / k)]
                if len(sel) < 5:
                    continue
                bottom = Vector(sel[np.argmin(sel[:, 2])]); top = Vector((bottom.x * 0.6, bottom.y * 0.6, zt)); mid = (top + bottom) / 2
                add(f'tentacle{i}_upper', top, mid, 'body'); add(f'tentacle{i}_lower', mid, bottom, f'tentacle{i}_upper')
    else:
        raise ValueError(f'unknown body {body!r}')
    return B


def build_armature(bones, name='Armature'):
    arm = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    for n, h, t, p, d in bones:
        e = arm.edit_bones.new(n); e.head = h; e.tail = t if (t - h).length > 1e-4 else h + Vector((0, 0, 0.01))
        e.use_deform = d
        if p:
            e.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


# ---------------------------------------------------------------- skinning
def skin(ob, arm, blend_frac=0.08):
    """Distance weights: each vertex to its nearest bone, blended with the next-nearest near the joints."""
    co = _coords(ob); H = co[:, 2].max() - co[:, 2].min() + 1e-6
    bones = [b for b in arm.data.bones if b.use_deform]
    A = np.array([b.head_local for b in bones]); Bt = np.array([b.tail_local for b in bones])
    ab = Bt - A; t = np.clip(np.einsum('vbk,bk->vb', co[:, None, :] - A[None], ab) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    d = np.linalg.norm(co[:, None, :] - (A[None] + t[..., None] * ab[None]), axis=2)
    order = np.argsort(d, 1); b1, b2 = order[:, 0], order[:, 1]
    d1 = d[np.arange(len(co)), b1]; d2 = d[np.arange(len(co)), b2]
    w2 = np.clip(0.5 * (1 - (d2 - d1) / (blend_frac * H)), 0, 0.5); w1 = 1 - w2
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    groups = [ob.vertex_groups.new(name=b.name) for b in bones]
    for i in range(len(co)):
        groups[b1[i]].add([i], float(w1[i]), 'REPLACE')
        if w2[i] > 0.01:
            groups[b2[i]].add([i], float(w2[i]), 'ADD')
    m = ob.modifiers.new('Armature', 'ARMATURE'); m.object = arm
    ob.parent = arm
    return len(bones)


# ---------------------------------------------------------------- animation
def _rot(arm, name, axis, deg):
    """rotate a pose bone by deg about an armature-space axis (x pitch, y roll, z yaw)."""
    pb = arm.pose.bones.get(name)
    if not pb:
        return
    pb.rotation_mode = 'QUATERNION'
    ax = (pb.bone.matrix_local.to_3x3().inverted() @ Vector(axis)).normalized()
    pb.rotation_quaternion = pb.rotation_quaternion @ Quaternion(ax, math.radians(deg))


def _reset(arm):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)


def _pose(arm, body, clip, t, H):
    """t in [0, 1). Side bones: .L is +X."""
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    s = math.sin(2 * math.pi * t); c = math.cos(2 * math.pi * t)
    R = lambda n, ax, d: _rot(arm, n, ax, d)
    names = [b.name for b in arm.pose.bones]
    root = arm.pose.bones['root']
    if body == 'biped':
        if clip == 'idle':
            R('chest', X, 2 * s); R('head', Z, 4 * math.sin(2 * math.pi * t + 1)); R('upper_arm.L', Y, -2 * s); R('upper_arm.R', Y, 2 * s)
        elif clip in ('walk', 'run'):
            k = 1.0 if clip == 'walk' else 1.7
            for sd, ph in (('L', 0), ('R', math.pi)):
                a = math.sin(2 * math.pi * t + ph)
                R(f'thigh.{sd}', X, 25 * k * a); R(f'shin.{sd}', X, -35 * k * max(0.0, -math.cos(2 * math.pi * t + ph)))
                R(f'upper_arm.{sd}', X, -20 * k * a); R(f'forearm.{sd}', X, 15 * k)
            root.location = (0, 0, 0.02 * H * k * abs(c)); R('chest', Z, 4 * k * s)
            if clip == 'run':
                R('spine', X, 8)
        elif clip == 'attack':
            u = math.sin(math.pi * t)
            R('upper_arm.R', X, 100 * u - 40 * max(0.0, (t - 0.5) * 2)); R('forearm.R', X, 40 * u); R('chest', Z, -20 * u); R('spine', X, 6 * u)
        elif clip == 'hit':
            u = math.sin(math.pi * t); R('spine', X, -15 * u); R('head', X, -15 * u)
        elif clip == 'death':
            u = min(1.0, t * 1.4); R('root', X, -88 * u ** 2); root.location = (0, 0.02 * H * u, 0)
            R('thigh.L', X, 30 * u); R('shin.L', X, -50 * u); R('upper_arm.L', Y, -30 * u); R('upper_arm.R', Y, 30 * u)
    elif body == 'quadruped':
        legs = [n for n in names if n.startswith('leg_') and '_upper' in n]
        if clip == 'idle':
            R('spine', X, 1.5 * s); R('head', X, 3 * math.sin(2 * math.pi * t + 1)); R('tail1', Z, 8 * s)
        elif clip in ('walk', 'run'):
            k = 1.0 if clip == 'walk' else 1.6
            for n in legs:
                fr = 'front' in n; sd = n.endswith('L')
                ph = (0 if fr == sd else math.pi) if clip == 'walk' else (0 if fr else math.pi * 0.6)
                a = math.sin(2 * math.pi * t + ph)
                R(n, X, 25 * k * a); R(n.replace('_upper', '_lower'), X, (-1 if fr else 1) * 25 * k * max(0.0, -math.cos(2 * math.pi * t + ph)))
            root.location = (0, 0, 0.015 * H * k * abs(c)); R('tail1', Z, 10 * s); R('head', X, 3 * k * c)
            if clip == 'run':
                R('spine', X, 6 * s)
        elif clip == 'attack':
            u = math.sin(math.pi * t); R('neck', X, -25 * u); R('head', X, -20 * u); root.location = (0, -0.15 * H * u, 0)
            for n in legs:
                if 'front' in n:
                    R(n, X, -20 * u)
        elif clip == 'hit':
            u = math.sin(math.pi * t); R('spine', Z, 10 * u); R('head', Z, -15 * u); root.location = (0, 0.05 * H * u, 0)
        elif clip == 'death':
            u = min(1.0, t * 1.4); R('root', Y, 85 * u ** 2)
            for n in legs:
                R(n, X, 15 * u)
    elif body == 'flyer':
        if clip in ('idle', 'fly'):
            f = math.sin(2 * math.pi * t * (1 if clip == 'idle' else 2))
            for sd, sg in (('L', 1), ('R', -1)):
                R(f'wing_upper.{sd}', Y, -sg * 35 * f); R(f'wing_lower.{sd}', Y, -sg * 20 * f)
            root.location = (0, 0, -0.04 * H * f); R('tail1', X, 6 * f)
        elif clip == 'glide':
            for sd, sg in (('L', 1), ('R', -1)):
                R(f'wing_upper.{sd}', Y, -sg * (5 + 3 * s))
            R('root', Y, 6 * s); R('tail1', Z, 5 * s)
        elif clip == 'attack':
            u = math.sin(math.pi * t); R('root', X, -25 * u); R('head', X, -20 * u); root.location = (0, -0.3 * H * u, -0.2 * H * u)
            for sd, sg in (('L', 1), ('R', -1)):
                R(f'wing_upper.{sd}', Y, sg * 40 * u)
        elif clip == 'hit':
            u = math.sin(math.pi * t); R('root', Y, 20 * u); root.location = (0, 0.1 * H * u, 0)
        elif clip == 'death':
            u = min(1.0, t * 1.3); R('root', Y, 160 * u); root.location = (0, 0, -1.5 * H * u ** 2)
            for sd, sg in (('L', 1), ('R', -1)):
                R(f'wing_upper.{sd}', Y, sg * 50 * u)
    elif body == 'multileg':
        legs = sorted(n for n in names if '_upper' in n and n.startswith('leg'))
        if clip == 'idle':
            R('body', X, 1.5 * s); R('tail1', X, 4 * s)
        elif clip == 'walk':
            for i, n in enumerate(legs):
                ph = 0 if (i % 2 == 0) == n.endswith('L') else math.pi
                a = math.sin(2 * math.pi * t + ph); lift = max(0.0, -math.cos(2 * math.pi * t + ph))
                pb = arm.pose.bones[n]; out = Vector((pb.bone.tail_local.x, pb.bone.tail_local.y, 0)).normalized()
                R(n, Z, 18 * a); R(n, (-out.y, out.x, 0), 15 * lift * (1 if pb.bone.tail_local.x > 0 else -1))
            root.location = (0, 0, 0.01 * H * abs(c))
        elif clip == 'attack':
            u = math.sin(math.pi * t); R('body', X, -10 * u); R('tail1', X, -40 * u); R('tail2', X, -30 * u)
            for n in legs[:2]:
                R(n, X, -30 * u)
        elif clip == 'hit':
            u = math.sin(math.pi * t); R('body', Z, 10 * u)
        elif clip == 'death':
            u = min(1.0, t * 1.4); R('root', Y, 175 * u); root.location = (0, 0, 0.4 * H * math.sin(math.pi * u))
    elif body == 'floater':
        tent = [n for n in names if n.startswith('tentacle')]
        if clip in ('idle', 'swim'):
            k = 1 if clip == 'idle' else 2
            root.location = (0, 0, 0.06 * H * s); arm.pose.bones['body'].scale = (1 + 0.04 * s, 1 + 0.04 * s, 1 - 0.05 * s)
            for i, n in enumerate(tent):
                R(n, X, 10 * k * math.sin(2 * math.pi * t + i)); R(n, Y, 8 * math.cos(2 * math.pi * t + i))
        elif clip == 'attack':
            u = math.sin(math.pi * t); root.location = (0, -0.3 * H * u, 0)
            for n in tent:
                R(n, X, -45 * u)
        elif clip == 'hit':
            u = math.sin(math.pi * t); arm.pose.bones['body'].scale = (1 - 0.15 * u, 1 - 0.15 * u, 1 + 0.1 * u)
        elif clip == 'death':
            u = min(1.0, t * 1.2); root.location = (0, 0, -0.8 * H * u ** 2); R('root', Y, 30 * u)
            for n in tent:
                R(n, X, 30 * u)


LENGTH = {'idle': 2.0, 'walk': 1.0, 'run': 0.6, 'fly': 1.0, 'glide': 3.0, 'swim': 2.0, 'attack': 0.8, 'hit': 0.4, 'death': 1.4}
LOOP = {'idle', 'walk', 'run', 'fly', 'glide', 'swim'}


def animate(arm, body, clips, H, fps=30, say=print):
    arm.animation_data_create()
    made = []
    for clip in clips:
        if clip not in CLIPS[body]:
            say(f'skip clip {clip!r}: {body} has {CLIPS[body]}'); continue
        act = bpy.data.actions.new(clip); act.use_fake_user = True
        arm.animation_data.action = act
        n = max(2, round(LENGTH[clip] * fps)); step = 2
        frames = list(range(0, n + 1, step))
        if frames[-1] != n:
            frames.append(n)
        for f in frames:
            _reset(arm)
            t = (f / n) % 1.0 if clip in LOOP else min(f / n, 1.0)
            if clip in LOOP and f == n:
                t = 0.0  # loops end where they start
            _pose(arm, body, clip, t, H)
            for pb in arm.pose.bones:
                pb.keyframe_insert('rotation_quaternion', frame=f, group=pb.name)
                if pb.name == 'root' or pb.name == 'body':
                    pb.keyframe_insert('location', frame=f, group=pb.name); pb.keyframe_insert('scale', frame=f, group=pb.name)
        made.append((clip, n))
        track = arm.animation_data.nla_tracks.new(); track.name = clip
        track.strips.new(clip, 0, act); track.mute = True
    arm.animation_data.action = None; _reset(arm)
    return made


# ---------------------------------------------------------------- main
def run(cfg):
    log = []
    say = lambda *a: (log.append(' '.join(str(x) for x in a)), print(*a))
    if not bpy.app.background:  # Blender with a UI (the MCP): work in a fresh scene
        sc = bpy.data.scenes.new(cfg.get('scene', 'AutoRig')); bpy.context.window.scene = sc
    else:
        _clear_scene()
    body = cfg.get('body', 'biped')
    ob = _prepare(_import(cfg['mesh']), cfg, say)
    co = _coords(ob); H = float(co[:, 2].max())
    bones = skeleton(co, body, cfg)
    arm = build_armature(bones)
    nb = skin(ob, arm, cfg.get('blend', 0.08))
    say(f'{body}: {len(bones)} bones ({nb} deforming), {len(co)} vertices, height {H:.2f}')
    made = animate(arm, body, cfg.get('clips', CLIPS[body]), H, cfg.get('fps', 30), say)
    say('clips: ' + ', '.join(f'{c} ({n} frames)' for c, n in made))
    if cfg.get('out_blend'):
        bpy.ops.wm.save_as_mainfile(filepath=cfg['out_blend'])
    if cfg.get('out_glb'):
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True)
        bpy.ops.export_scene.gltf(filepath=cfg['out_glb'], export_format='GLB', use_selection=True, use_active_scene=True,
                                  export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                                  export_force_sampling=True, export_yup=True)
        say(f"wrote {cfg['out_glb']} ({os.path.getsize(cfg['out_glb']) // 1024} KB)")
    return {'log': '\n'.join(log), 'bones': [b[0] for b in bones], 'clips': [c for c, _ in made]}


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if args:
        print(run(json.load(open(args[0], encoding='utf-8')))['log'])
