"""Build and sample rigid ship mechanisms in a separate Blender 4.2 process."""
import json
import sys
from math import sin, cos, pi, tau
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

# One mesh per rigid link. The game is Y up and looks toward -Z.
C = Matrix(((1,0,0),(0,0,-1),(0,1,0)))
paint = [0x162236,0x35485e,0x728698,0xc2d1d3,0xf09934,0x67eeff,0xffc558]
ink, dark, steel, pale, orange, ice, amber = range(len(paint))
frames = 30


def smooth(t, a=0, b=1):
    p = min(1,max(0,(t-a)/(b-a)))
    return p*p*(3-2*p)


def turn(axis, angle):
    return Matrix.Rotation(angle,3,axis)


def link(name, pose, parent=None, origin=(0,0,0)):
    global bm, current
    finish()
    mesh = bpy.data.meshes.new(name)
    current = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(current)
    current.parent = parent
    current.rotation_mode = 'QUATERNION'
    for m in materials:
        mesh.materials.append(m)
    current['origin'] = origin
    for i in range(frames+1):
        xyz, rotation = pose(i/frames)
        current.location = C @ (Vector(origin)+Vector(xyz))
        current.rotation_quaternion = (C @ rotation @ C.transposed()).to_quaternion()
        current.keyframe_insert('location',frame=i+1)
        current.keyframe_insert('rotation_quaternion',frame=i+1)
    action = current.animation_data.action
    action.name = name
    for curve in action.fcurves:
        for k in curve.keyframe_points:
            k.interpolation = 'LINEAR'
    bm = bmesh.new()
    return current


def finish():
    if bm is None:
        return
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(current.data)
    bm.free()


def solid(color, center, size, sides=0, rot=None, bevel=0):
    # Extrude a bevelled rectangular section or a bearing around the Y axis.
    w,h,d = (k/2 for k in size)
    if sides:
        outline = [(w*cos(tau*i/sides),d*sin(tau*i/sides)) for i in range(sides)]
    elif bevel:
        b = min(bevel,w*.7,d*.7)
        outline = [(-w+b,-d),(w-b,-d),(w,-d+b),(w,d-b),(w-b,d),(-w+b,d),(-w,d-b),(-w,-d+b)]
    else:
        outline = [(-w,-d),(w,-d),(w,d),(-w,d)]
    def put(x,y,z):
        v = Vector((x,y,z))
        if rot is not None:
            v = rot @ v
        return bm.verts.new(C @ (v+Vector(center)))
    a,b = [[put(x,y,z) for x,z in outline] for y in (-h,h)]
    for face in [a,b]+[[a[i-1],a[i],b[i],b[i-1]] for i in range(len(a))]:
        bm.faces.new(face).material_index = color


def caches():
    # Y up, positive Z faces the player. Keep the inside hollow so the
    # reward tray and the lining remain visible after the lid opens.
    def fixed(t):
        return (0,0,0),Matrix.Identity(3)
    link('Case',fixed,origin=(-1.45,0,0))
    solid(ink,(0,.095,0),(1.71,.19,1.04),bevel=.16)
    for s in [-1,1]:
        solid(dark,(0,.36,s*.435),(1.58,.44,.105),bevel=.04)
        solid(steel,(0,.38,s*.488),(1.22,.30,.044))
        solid(ink,(0,.38,s*.513),(.90,.24,.017))
        solid(pale,(s*.72,.34,0),(.25,.52,1.055),bevel=.11)
        solid(ink,(s*.815,.34,0),(.10,.37,.68),bevel=.035)
        solid(steel,(s*.87,.4,0),(.034,.065,.46))
        for d in [-1,1]:
            solid(ink,(s*.69,.12,d*.44),(.33,.21,.23),bevel=.05)
            solid(orange,(s*.69,.26,d*.5),(.22,.055,.065))
            solid(ink,(s*.51,.44,d*.51),(.13,.35,.07))
            solid(steel,(s*.51,.47,d*.555),(.085,.14,.026))
            for i in range(3):
                solid(pale,(s*(.245+i*.06),.38,d*.526),(.026,.09,.019),rot=turn('Z',-.37))
    link('Lid',lambda t: ((0,.58+.033*smooth(t,0,.13),-.51),
         turn('X',-1.88*smooth(t,.12,.89)+.055*smooth(t,.89,1))),origin=(-1.45,0,0))
    solid(ink,(0,.056,.51),(1.74,.11,1.075),bevel=.11)
    solid(steel,(0,.14,.51),(1.62,.12,1),bevel=.12)
    solid(dark,(0,.205,.51),(.87,.043,.82),bevel=.1)
    for s in [-1,1]:
        solid(pale,(s*.675,.14,.51),(.30,.23,1.06),bevel=.095)
        solid(ink,(s*.515,.125,.51),(.13,.21,1.13),bevel=.04)
        solid(orange,(s*.515,.24,.51),(.13,.04,.99))
        solid(steel,(s*.42,.03,0),(.20,.36,.20),10,turn('Z',pi/2))
        solid(dark,(s*.356,-.01,.51),(.58,.045,.78),bevel=.07)
        for i in range(3):
            solid(steel,(s*.356,-.04,.32+.19*i),(.46,.027,.032))
    # Paired halves on the vault move outward and drop into their channels.
    link('Reliquary',fixed,origin=(1.45,0,0))
    for y,w,h,col in [(.09,2.23,.18,ink),(.215,2.15,.08,orange),(.30,2,.10,dark),
                      (.43,1.88,.22,steel),(.565,1.77,.05,orange),(.635,1.68,.09,ink)]:
        solid(col,(0,y,0),(w,h,w),8,turn('Y',pi/8))
    for j in range(8):
        a = turn('Y',j*pi/4)
        solid(ink,a@Vector((0,.43,.873)),(.57,.19,.045),rot=a)
        solid(pale,a@Vector((0,.434,.903)),(.097,.097,.036),rot=a@turn('Z',pi/4))
    for s,name in [(-1,'WestSeal'),(1,'EastSeal')]:
        def split(t):
            k=smooth(t,.09,.74)
            drop=smooth(t,.55,1)
            return (s*.81*k,.1*k-.32*drop,0),turn('Z',-s*.38*drop)
        link(name,split,origin=(1.45,0,0))
        solid(dark,(s*.424,.83,0),(.804,.34,1.4),bevel=.175)
        solid(orange,(s*.425,1,0),(.8,.045,1.38),bevel=.16)
        solid(ink,(s*.424,1.053,0),(.77,.079,1.37),bevel=.17)
        for i in range(3):
            solid(steel,(s*(.225+i*.194),1.14-.02*i,0),(.16,.12-.02*i,1.22-.127*i),bevel=.072)
        for d in [-1,1]:
            solid(orange,(s*.22,.845,d*.707),(.3,.083,.027),rot=turn('Z',s*.49))


def undercarriage():
    # Positive X is outboard. The shoe counter-rotates to stay level.
    def swing(t):
        return 1.49-1.06*smooth(t,0,.65)
    def stroke(t):
        return 1.19+1.30*smooth(t,.19,.72)-.19*smooth(t,.72,.92)+.032*smooth(t,.92,1)
    arm = link('Trunnion',lambda t: ((0,0,0),turn('Z',swing(t))),origin=(0,0,2.3))
    solid(ink,(0,-.68,0),(.45,1.4,.55),bevel=.07)
    solid(steel,(0,-.79,0),(.53,.67,.61),bevel=.09)
    for y in [-.42,-1.13,-1.27]:
        solid(orange if y==-.42 else dark,(0,y,0),(.58,.104,.68),bevel=.1)
    for s in [-1,1]:
        solid(dark,(0,-.15,s*.31),(.62,.135,.62),12,turn('X',pi/2))
        solid(pale,(0,-.15,s*.39),(.32,.06,.32),10,turn('X',pi/2))
        solid(amber,(0,-.85,s*.31),(.25,.09,.032))
    shoe = link('Piston',lambda t: ((0,-stroke(t),0),Matrix.Identity(3)),arm)
    solid(pale,(0,.62,0),(.29,1.24,.29),10)
    solid(dark,(0,.21,0),(.45,.41,.46),bevel=.06)
    for s in [-1,1]:
        solid(steel,(0,0,s*.26),(.35,.11,.35),10,turn('X',pi/2))
        solid(orange,(0,0,s*.325),(.22,.03,.22),10,turn('X',pi/2))
    link('Shoe',lambda t: ((0,0,0),turn('Z',-swing(t))),shoe)
    solid(ink,(0,-.158,0),(1.19,.1,1.64),bevel=.24)
    solid(steel,(0,-.066,0),(1.14,.085,1.57),bevel=.23)
    for s in [-1,1]:
        solid(dark,(0,.015,s*.5),(.98,.115,.27),bevel=.07)
        solid(orange,(s*.37,.082,s*.50),(.17,.023,.25))
    # The first leaf slides out of its sleeve before the second extends.
    ramp = link('Ramp',lambda t: ((0,0,-2.5+2.5*smooth(t,0,.46)),
                turn('X',.321*smooth(t,.24,1))),origin=(4,1.74,0))
    for j in range(2):
        if j:
            link('Tongue',lambda t: ((0,-.093,2.28*smooth(t,.27,.91)),Matrix.Identity(3)),ramp)
        w = 2.48-.22*j
        solid(dark,(0,-.047,1.30),(w,.094,2.6),bevel=.07)
        for s in [-1,1]:
            solid(steel,(s*(w/2-.095),.017,1.30),(.18,.105,2.6))
            solid(orange,(s*(w/2-.095),.079,1.30),(.115,.025,2.6))
            for i in range(4):
                solid(ice,(s*(w/2-.095),.097,.29+i*.65),(.12,.018,.22))
        for i in range(8):
            solid(ink,(0,.005,.16+i*.325),(w-.43,.023,.305))
            solid(steel,(0,.021,.12+i*.325),(w-.57,.018,.038))
        if j:
            solid(orange,(0,.036,2.52),(w-.38,.028,.135))


def mechanisms():
    link('Bulkhead',lambda t: ((1.03*smooth(t,.04,.96),0,0),Matrix.Identity(3)),origin=(-4,0,0))
    solid(ink,(.50,1.67,0),(1,3.34,.17))
    for s in [-1,1]:
        for y,h in [(2.46,1.45),(.8,1.13)]:
            solid(steel,(.53,y,s*.10),(.8,h,.06))
        solid(orange,(.53,1.55,s*.10),(.88,.22,.07))
        solid(ice,(.068,2.42,s*.10),(.037,1.55,.07))
        solid(amber,(.068,.77,s*.10),(.037,1.34,.07))
        for i in range(4):
            solid(ink,(.33+.12*i,.35,s*.145),(.045,.22,.04),rot=turn('Z',-.42))
    link('Rotor',lambda t: ((0,0,0),turn('Z',tau*t)),origin=(-2,2,0))
    solid(steel,(0,0,0),(.72,.23,.72),12,turn('X',pi/2))
    solid(ice,(0,0,.14),(.28,.06,.28),12,turn('X',pi/2))
    for i in range(8):
        a = turn('Z',i*tau/8)
        solid(steel if i%2 else pale,a @ Vector((0,.65,0)),(.28,.69,.12),rot=a @ turn('Z',.24) @ turn('Y',.45))
        solid(orange if i else ice,a @ Vector((-.065,.89,.08)),(.22,.10,.05),rot=a)
    link('Throttle',lambda t: ((0,.87*t,.17*sin(pi*t)),turn('X',.32-.72*t)),origin=(0,2.2,-4))
    solid(steel,(0,.21,0),(.41,1.04,.34),bevel=.065)
    solid(ink,(0,.66,0),(1.46,.53,.59),bevel=.12)
    for d in [-1,1]:
        solid(pale,(d*.66,.66,0),(.15,.62,.67),bevel=.08)
        solid(steel,(d*.39,.66,.29),(.14,.50,.05))
    solid(amber,(0,.66,.327),(.96,.095,.045))
    link('Gimbal',lambda t: ((0,0,0),turn('Z',.32*(2*t-1))),origin=(2,2,-4))
    solid(dark,(0,.09,0),(1.26,.31,.93),bevel=.21)
    solid(steel,(0,.31,0),(.97,.22,.69),bevel=.12)
    solid(ice,(0,.32,.35),(.62,.074,.08))
    link('Pitch',lambda t: ((0,0,0),turn('X',.25+.37*(2*t-1))),origin=(4,2,-4))
    solid(steel,(0,.4,0),(.47,.61,.47),10)
    link('Roll',lambda t: ((0,0,0),turn('Z',-.84*(2*t-1))),origin=(-2,2,-4))
    solid(orange,(0,.78,0),(.12,.36,.11))
    solid(amber,(0,.92,0),(.16,.12,.12))
    link('Kick',lambda t: ((0,0,.32*(1-smooth(t,.18,1))*smooth(t,0,.18)),Matrix.Identity(3)),origin=(-4,2,-4))
    solid(orange,(0,0,0),(.36,.21,.51),bevel=.045)


def sample(scene):
    def xyz(values):
        return [round(v,6) for v in values]
    out = {}
    for obj in sorted(scene.objects,key=lambda o:o.name):
        mesh = obj.data
        # Keep convex polygons and material IDs. Triangulate once on load.
        faces = [[f.material_index,*f.vertices] for f in mesh.polygons]
        points = [xyz(C.transposed() @ v.co) for v in mesh.vertices]
        if not points or not faces:
            raise ValueError(obj.name)
        keys = []
        for frame in range(1,frames+2):
            scene.frame_set(frame)
            m = obj.matrix_local
            pos = C.transposed() @ m.translation - Vector(obj['origin'])
            q = (C.transposed() @ m.to_3x3() @ C).to_quaternion()
            keys.append(xyz((*pos,q.x,q.y,q.z,q.w)))
        out[obj.name] = dict(vertices=points,faces=faces,keys=keys)
    return out


args = sys.argv[sys.argv.index('--')+1:]
stage = Path(args[0]).resolve()
stage.mkdir(parents=True,exist_ok=True)
kind = 'caches' if '--caches' in args else 'machinery'
path = stage/(kind+'.blend')
if '--sample' not in args:
    if path.exists():
        raise ValueError('Use a fresh stage or --sample to preserve edits')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.frame_start,scene.frame_end,scene.render.fps = 1,frames+1,30
    materials = []
    for hexcode in paint:
        m = bpy.data.materials.new('%06x'%hexcode)
        m.diffuse_color = [((hexcode >> i & 255)/255)**2.2 for i in (16,8,0)]+[1]
        materials.append(m)
    bm = None
    if kind=='caches':
        caches()
    else:
        undercarriage()
        mechanisms()
    finish()
    scene.frame_set(31)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            v = area.spaces.active
            v.shading.color_type = 'MATERIAL'
            v.overlay.show_overlays = False
            v.region_3d.view_distance = 5.7 if kind=='caches' else 14
            v.region_3d.view_location = (0,0,.63 if kind=='caches' else 1.7)
            v.region_3d.view_rotation = Vector((-.6,1,-.45)).to_track_quat('-Z','Y')
    # Write the complete scene without the workstation's file-browser history.
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=False)
    # Factory workspaces can retain a default Documents directory in a
    # dormant browser. Clear that exact string without changing block sizes.
    default = (str(Path.home()/'Documents')).encode()+bytes(1)
    raw = path.read_bytes()
    if default in raw:
        path.write_bytes(raw.replace(default,b'//'.ljust(len(default),bytes(1))))
bpy.ops.wm.open_mainfile(filepath=str(path))
data = sample(bpy.context.scene)
text = '// Generated by tools/starward-blender/scripts/machinery.py\n'
text += 'export const colors = '+json.dumps(paint)+';\nexport const links = {\n'
for name,value in data.items():
    text += '  '+name+': '+json.dumps(value,separators=(',',':'))+',\n'
(stage/(kind+'-data.js')).write_text(text+'};\n',newline='\n')
print('Checked',len(data),'rigid links,',sum(len(v['keys']) for v in data.values()),'transform samples')
