"""Build editable Blender characters and sample their actions in Starward's joint axes."""
import json
import sys
from math import acos, atan2, cos, pi, sin, sqrt, tau
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, Quaternion

sys.path.insert(0, str(Path(__file__).resolve().parent))
from combat import ACTIONS, FALLS, combat
from living import LIFE, SEATED, living
from wildlife import Wildlife, EVENTS
from traversal import TRAVERSAL, mantle

# Rest landmarks in a 2.3-unit Y-up frame. Left is the wearer's left (-X).
#           hip x/z, shoulder x/y, elbow x/y, wrist x/y/z, armpit, arm release angle
PROFILES = {
    'captain':   (.21, -.10, .34, 1.77, .54, 1.47, .73, 1.26, -.22, .37, .49),
    'engineer':  (.18,  .01, .27, 1.74, .39, 1.40, .49, 1.14, -.03, .30, .16),
    'soldier':   (.24, -.12, .37, 1.72, .54, 1.32, .62, 1.08, -.22, .39, .11),
    'pilot':     (.18,  .01, .25, 1.77, .49, 1.38, .65, 1.12, -.21, .31, .38),
    'scientist': (.18,  .00, .26, 1.79, .55, 1.53, .76, 1.31, -.05, .32, .70),
    'smuggler':  (.19,  .00, .28, 1.73, .46, 1.38, .56, 1.10, -.09, .34, .24),
    'medic':     (.24,  .01, .26, 1.74, .43, 1.42, .56, 1.16, -.07, .33, .25),
    'ranger':    (.29,  .04, .36, 1.72, .56, 1.37, .64, 1.09, -.04, .39, .16),
}
C = Matrix(((-1,0,0,0), (0,0,1,0), (0,1,0,0), (0,0,0,1)))
SIDES = (('L', -1), ('R', 1))
HIP, KNEE, BOOT = 1.01, .555, .14
# Action length in frames (30 fps), travel per cycle, planted fraction, lift
GAITS = {'Walk': (22, 1.672, .50, .145), 'Jog': (18, 3.6, .22, .265),
         'Sprint': (14, 5.6, .145, .355), 'Back': (22, -1.45, .50, .16),
         'StrafeL': (20, 1.16, .31, .12), 'StrafeR': (20, 1.16, .31, .12),
         'TurnL': (20, .53, .50, .09), 'TurnR': (20, .53, .50, .09)}
FRAMES = {k:v[0] for k,v in GAITS.items()} | {'Idle': 84, 'Jump': 20, 'Land': 9} | ACTIONS | LIFE | TRAVERSAL


def skeleton(profile):
    hx, z, sx, sy, ex, ey, wx, wy, wz, _, _ = profile
    joints = {'hips': (None, (0, HIP, z)), 'spine': ('hips', (0, 1.12, z)),
              'head': ('spine', (0, 1.87, z))}
    for s, d in SIDES:
        joints['hip'+s] = ('hips', (d*hx, HIP, z))
        joints['knee'+s] = ('hip'+s, (d*hx, KNEE, z))
        joints['boot'+s] = ('knee'+s, (d*hx, BOOT, z))
        joints['sh'+s] = ('spine', (d*sx, sy, z))
        joints['el'+s] = ('sh'+s, (d*ex, ey, (wz+z)/2))
        joints['hand'+s] = ('el'+s, (d*wx, wy, wz))
    return joints


def smooth(x):
    x = min(1, max(0, x))
    return x*x*(3-2*x)


def skin(name, profile, data):
    _, cz, _, sy, _, ey, _, wy, _, pit, _ = profile
    coat = name in ('scientist','smuggler','captain')
    def weights(x,y,z):
        side = 'L' if x < 0 else 'R'
        x = abs(x)
        def pair(a,b,t):
            k = smooth(t)
            return {a:1-k, b:k}
        # Hands are beside the thighs in the A-pose. Keep bulky packs on the spine.
        edge = pit+max(0,1.4-y)*.2
        if wy-.34 < y < sy+.18 and x > edge and z < cz+.32:
            if y < (wy+ey)/2:
                return pair('hand'+side,'el'+side,(y-wy+.085)/.17)
            if y < (sy+ey)/2:
                return pair('el'+side,'sh'+side,(y-ey+.1)/.2)
            return pair('sh'+side,'spine',(y-sy+.14-(x-pit)*.5)/.24)
        if y < .34:
            return pair('boot'+side,'knee'+side,(y-.142)/.155)
        if y < 1.15:
            # Cloth bridging the legs follows the pelvis at the centre seam.
            seam = smooth((.14-x)/.14) if coat and y>.47 else 0
            k = max(seam, smooth((y-.84+max(0,.1-x))/.30))
            b = smooth((y-KNEE+.126)/.252)
            return {'knee'+side:(1-k)*(1-b), 'hip'+side:(1-k)*b, 'hips':k}
        if y < 1.69 or z > cz+.31:
            return pair('hips','spine',(y-1.15)/.24)
        return pair('spine','head',(y-1.81)/.16)

    # Diffuse along triangle edges, sharing weights across split UVs.
    points = [tuple(v) for v in data['vertices']]
    neighbours = {v:set() for v in points}
    idx = data['indices']
    for i in range(0,len(idx),3):
        face = [points[j] for j in idx[i:i+3]]
        for v in face:
            neighbours[v].update(face)
    field = {v:weights(*v) for v in neighbours}
    for _ in range(3):
        refined = {}
        for v,near in neighbours.items():
            if v[1]<.16 or not near:
                refined[v] = field[v]
                continue
            merged = {}
            for q in near:
                for b,w in field[q].items():
                    merged[b] = merged.get(b,0)+w*(.52/len(near)+(.48 if q==v else 0))
            top = sorted(merged.items(), key=lambda kv:(-kv[1],kv[0]))[:4]
            total = sum(w for b,w in top if w>.001)
            refined[v] = {b:w/total for b,w in top if w>.001}
        field = refined
    return [field[v] for v in points]


def rot(x=0,y=0,z=0):
    return Matrix.Rotation(x,4,'X') @ Matrix.Rotation(y,4,'Y') @ Matrix.Rotation(z,4,'Z')


def motion(clip, p, profile):
    # Solve the planted ankle target in the hip's vertical plane, then bend
    # the knee forward. Match position and velocity at toe-off and contact.
    ph = tau*p
    air, land = clip=='Jump', clip=='Land'
    gait = GAITS.get(clip)
    run = {'Jog':.52,'Sprint':1}.get(clip,0)
    side = clip.startswith('Strafe')
    turn = clip.startswith('Turn')
    bend = sin(pi*p)**2 if land else 0
    if gait:
        _, stride, stance, lift = gait
        wave = sin(ph-pi*stance+pi/2)**2
        y = (.861 if not turn else .911)+.09*wave
        if run:
            y = .815+.208*sin(ph-pi*stance)**2
        arm = cos(ph-pi*stance+pi/2-.24)*(.30+.26*run)
        if side or turn: arm *= .41
        if stride<0: arm *= -1
    else:
        y = .998-.18*bend
        arm = .035*sin(ph) if clip=='Idle' else 0
    lean = .025 + (.052+.19*run if gait else .01*sin(ph))+.21*bend
    pose = {'hips': Matrix.Identity(4), 'spine':rot(lean,.24*arm,.022*sin(ph) if gait else 0),
            'head':rot(-lean*.78,-.2*arm)}
    for s,d in SIDES:
        x = z = h = roll = 0
        if gait:
            u = (p+(.5 if d>0 else 0))%1
            f = max(0,(u-stance)/(1-stance))
            # Hermite swing, with shorter follow-through at high speeds.
            offset = stride*(u-stance/2-smooth(f))
            if run:
                offset -= stride*(1-stance)*f*(1-f)*(1-2*f)*.94
            h = lift*sin(pi*f)**2
            if run:
                h += max(0,y-.995)
                h += .055*sin(pi*f)**2*cos(pi*f)
            roll = -.21*sin(pi*f)**2*cos(pi*f)
            if side:
                x = .119*d + offset*(1 if clip=='StrafeL' else -1)
                z = d*.083
            elif turn:
                z = offset*d*(1 if clip=='TurnL' else -1)
            else:
                z = offset
        if air:
            h = (.21-d*.085)*sin(pi*p)**.8+.048
            z = d*.245*sin(pi*p)
            roll = -.32*sin(pi*p)
        dy = y-BOOT-h
        a,b = HIP-KNEE,KNEE-BOOT
        r = min(a+b-.00001,sqrt(dy*dy+z*z+x*x))
        thigh = atan2(-z,sqrt(dy*dy+x*x))+acos((a*a+r*r-b*b)/(2*a*r))
        knee = -acos((r*r-a*a-b*b)/(2*a*b))
        pose['hip'+s] = rot(z=atan2(x,dy)) @ rot(thigh)
        pose['knee'+s] = rot(knee)
        pose['boot'+s] = (pose['hip'+s] @ pose['knee'+s]).inverted() @ rot(roll)
        swing = d*arm + (.38*d*sin(pi*p) if air else 0)
        pose['sh'+s] = rot(-.18+swing-.25*run-.28*bend,0,-d*(profile[-1]-.067-(.3*sin(pi*p) if air else 0)))
        pose['el'+s] = rot(.24+.23*swing+.77*run+.35*bend)
        pose['hand'+s] = rot(-.07,0,d*profile[-1])
    return y, pose

def build(folder, name, wild):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    profile = PROFILES.get(name)
    joints = wild.joints if wild else skeleton(profile)
    root = 'body' if wild else 'hips'
    label = 'Wildlife' if wild else 'Crew'
    data = json.loads((folder / (name+'.json')).read_text())
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, (wild.frames if wild else FRAMES)['Walk']
    mesh = bpy.data.meshes.new(name)
    idx = data['indices']
    mesh.from_pydata([(-x,z,y) for x,y,z in data['vertices']], [],
                     [idx[i:i+3] for i in range(0,len(idx),3)])
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    uv = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        u,v = data['uv'][loop.vertex_index]
        uv.data[loop.index].uv = (u,1-v)
    for face in mesh.polygons:
        face.use_smooth = True
    material = bpy.data.materials.new('Uniform')
    material.use_nodes = True
    tex = material.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location = (-640,300)
    tex.image = bpy.data.images.load(str(folder/(name+'.webp')))
    tex.image.pack()
    tex.image.filepath = '//'+name+'.webp'
    shader = material.node_tree.nodes.get('Principled BSDF')
    material.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(material)

    arm = bpy.data.armatures.new(label)
    rig = bpy.data.objects.new(label,arm)
    scene.collection.objects.link(rig)
    scene.view_layers[0].objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for bone,(parent,point) in joints.items():
        e = arm.edit_bones.new(bone)
        e.head = C @ Vector(point)
        child = next((pos for p,pos in joints.values() if p==bone),None)
        if wild:
            e.tail = C @ Vector(wild.tips[bone])
        elif child:
            e.tail = C @ Vector(child)
        elif bone=='head':
            e.tail = e.head+Vector((0,0,.4))
        elif bone.startswith('boot'):
            e.tail = e.head+Vector((0,-.24,-.06))
        else:
            e.tail = e.head+Vector((.04 if bone.endswith('L') else -.04,-.06,-.21))
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.parent = rig
    obj.modifiers.new('Skin','ARMATURE').object = rig
    groups = {n:obj.vertex_groups.new(name=n) for n in joints}
    for i,weights in enumerate(wild.weights(data) if wild else skin(name,profile,data)):
        for n,w in weights.items():
            if w:
                groups[n].add([i],w,'REPLACE')
    controls = rig.animation_data_create()
    # Change of basis between Blender's bone-local rotation and the Y-up
    # unrotated rest axes used by the game for equipment and aiming.
    axes = {b.name:b.matrix_local.to_3x3().transposed() @ C.to_3x3() for b in arm.bones}
    for clip,frames in (wild.frames if wild else FRAMES).items():
        act = bpy.data.actions.new(clip)
        act.use_fake_user = True
        controls.action = act
        for i in range(frames+1):
            if wild:
                offset, pose = wild.pose(clip,i/frames)
            else:
                y, pose = motion(clip,i/frames,profile)
                if clip=='Mantle':
                    y, pose = mantle(i/frames,profile,pose)
                if clip in LIFE:
                    y, pose = living(clip,i/frames,profile,pose)
                if clip in ACTIONS:
                    y, pose = combat(clip,i/frames,profile,pose)
                offset = Vector((0,y-HIP,0))
            for n,r in pose.items():
                b = rig.pose.bones[n]
                basis = axes[n]
                b.rotation_quaternion = (basis @ r.to_3x3() @ basis.transposed()).to_quaternion()
                b.keyframe_insert('rotation_quaternion',frame=i+1,group=n)
                if n==root:
                    b.location = basis @ offset
                    b.keyframe_insert('location',frame=i+1,group=n)
        if wild:
            wild.fit_floor(scene, obj, rig.pose.bones[root], axes[root], clip)
        elif clip in FALLS or clip=='Sleep':
            # A coat and a rigid backpack touch the deck at different heights.
            # Fit against evaluated skinned vertices rather than bone tips.
            hips = rig.pose.bones['hips']
            # Let each leg settle independently. A pack can hold the pelvis
            # high enough for straight legs to leave both heels in midair.
            scene.frame_set(frames+1)
            deps = bpy.context.evaluated_depsgraph_get()
            body = [i for i,(x,y,z) in enumerate(data['vertices']) if y>1.05]
            def height(indices):
                vertices = obj.evaluated_get(deps).data.vertices
                return min(vertices[j].co.z for j in indices)
            floor = height(body)
            for side,d in SIDES:
                foot = [i for i,(x,y,z) in enumerate(data['vertices']) if y<.24 and x*d>0]
                bone = rig.pose.bones['hip'+side]
                axis = axes[bone.name] @ Vector((1,0,0))
                sign = 1 if clip=='DeathFront' else -1
                base = bone.rotation_quaternion.copy()
                lo,hi = -.22,.65
                for _ in range(8):
                    mid = (lo+hi)/2
                    bone.rotation_quaternion = Quaternion(axis,sign*mid) @ base
                    bpy.context.view_layer.update()
                    if height(foot)>floor+.012:
                        lo = mid
                    else:
                        hi = mid
                # Sample the uncorrected curve before inserting any new keys.
                cutoff = 0 if clip=='Sleep' else int(frames*.55)
                for frame in range(frames+1, cutoff, -1):
                    scene.frame_set(frame)
                    blend = 1 if clip=='Sleep' else smooth(((frame-1)/frames-.56)/.31)
                    bone.rotation_quaternion = Quaternion(axis,sign*lo*blend) @ bone.rotation_quaternion
                    bone.keyframe_insert('rotation_quaternion',frame=frame,group=bone.name)
                scene.frame_set(frames+1)
            for frame in range(1,frames+2):
                scene.frame_set(frame)
                skin_mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
                dz = min(v.co.z for v in skin_mesh.vertices)
                hips.location -= axes['hips'] @ Vector((0,dz,0))
                hips.keyframe_insert('location',frame=frame,group='hips')
        for curve in act.fcurves:
            for k in curve.keyframe_points:
                k.interpolation = 'LINEAR'
            if clip not in ACTIONS and clip not in EVENTS and clip not in TRAVERSAL and clip not in ('Jump','Land'):
                curve.modifiers.new('CYCLES')
    controls.action = bpy.data.actions['Walk']
    scene.frame_set(3)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            v = area.spaces.active
            v.shading.color_type = 'TEXTURE'
            v.overlay.show_overlays = False
            v.region_3d.view_distance = max(4.3, max(wild.scale)*2.9) if wild else 4.3
            v.region_3d.view_location = (0,0,2.5 if wild and wild.air else 1.14)
            v.region_3d.view_rotation = Vector((.9,.52,-.12)).to_track_quat('-Z','Y')
            v.region_3d.view_perspective = 'ORTHO'
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/(name+'.blend')))


def sample(folder,name,wild):
    # Reopen to test the packed file and include edits from the Action Editor.
    bpy.ops.wm.open_mainfile(filepath=str(folder/(name+'.blend')))
    rig = bpy.data.objects['Wildlife' if wild else 'Crew']
    obj = bpy.data.objects[name]
    joints = wild.joints if wild else skeleton(PROFILES[name])
    bone_names = list(joints)
    weights = [[[bone_names.index(obj.vertex_groups[g.group].name),g.weight]
                for g in v.groups if g.weight>0] for v in obj.data.vertices]
    for row in weights:
        if len(row)>4 or abs(sum(w for j,w in row)-1)>.0001:
            raise ValueError('Normalize weights and limit to four influences')
    clips = {}
    for clip,frames in (wild.frames if wild else FRAMES).items():
        rig.animation_data.action = bpy.data.actions[clip]
        keys = {n:[] for n in joints}
        keys['position'] = []
        step = 3 if clip in LIFE else 1
        for i in range(0,frames+1,step):
            bpy.context.scene.frame_set(i+1)
            world = {}
            for n,(parent,point) in joints.items():
                b = rig.pose.bones[n]
                world[n] = C @ b.matrix @ b.bone.matrix_local.inverted() @ C @ Matrix.Translation(point)
                local = world[parent].inverted() @ world[n] if parent else world[n]
                q = local.to_quaternion()
                keys[n].append([round(v,6) for v in (q.x,q.y,q.z,q.w)])
                if not parent:
                    keys['position'].append([round(v,6) for v in local.translation])
        if not wild and clip in ACTIONS and clip not in FALLS:
            mask = ['spine','head']
            if clip!='Hit':
                mask += ['shL','shR','elL','elR','handL','handR']
            keys = {n:keys[n] for n in mask}
        if clip in LIFE and clip not in (*SEATED,'Sleep'):
            keys = {n:keys[n] for n in ('spine','head','shL','shR','elL','elR','handL','handR')}
        clips[clip] = dict(step=step, keys=keys)
    payload = dict(bones=joints, clips=clips, weights=weights, release=None if wild else PROFILES[name][-1])
    (folder/(name+'.rig.json')).write_text(json.dumps(payload))


args = sys.argv[sys.argv.index('--')+1:]
folder = Path(args[0])
wildlife = args[1]=='--wildlife'
for role in args[2 if wildlife else 1:]:
    wild = Wildlife(role,json.loads((folder/(role+'.json')).read_text())) if wildlife else None
    if not (folder/(role+'.blend')).exists():
        build(folder,role,wild)
    sample(folder,role,wild)
