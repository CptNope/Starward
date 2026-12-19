"""Build the eight editable landforms and export local, indexed triangles."""
from math import cos, sin, tau
from pathlib import Path
from random import Random
import json
import base64
import struct
import sys

import bpy

stage = Path(sys.argv[sys.argv.index('--')+1]).resolve()
stage.mkdir(parents=True, exist_ok=True)
source = stage / 'landmarks.blend'
rng = Random(731)
rand = rng.uniform


def start(name, colors):
    global label, palette, vertices, faces, slots
    label, palette = name, colors.split()
    vertices, faces, slots = [], [], []


def loft(rows, n=9, rough=.1, phase=0):
    # Cross-sections run bottom to top. Keep ridges continuous between courses.
    radial = [rand(1-rough, 1+rough) for i in range(n)]
    first = len(vertices)
    faces.append(tuple(reversed(range(first, first+n))))
    slots.append(rows[0][-1])
    for j, (y, x, z, w, d, tint) in enumerate(rows):
        ring = len(vertices)
        for i in range(n):
            a = phase + tau*i/n
            q = radial[i]*rand(1-rough*.22, 1+rough*.22)
            vertices.append((x+w*q*cos(a), -z+d*q*sin(a), y+w*rough*.43*sin(3*a+phase)))
            if j:
                k, m = ring+i, ring+(i+1)%n
                faces.append((k-n, m-n, m, k))
                slots.append(tint)
    faces.append(tuple(range(ring, ring+n)))
    slots.append(tint)


def finish():
    data = bpy.data.meshes.new(label)
    data.from_pydata(vertices, [], faces)
    assert not data.validate(), label
    for color in palette:
        material = bpy.data.materials.new(color)
        rgb = bytes.fromhex(color[-6:])
        material.diffuse_color = [((v/255+.055)/1.055)**2.4 for v in rgb] + [1]
        data.materials.append(material)
    for face, slot in zip(data.polygons, slots):
        face.material_index = slot
    obj = bpy.data.objects.new(label, data)
    scene = bpy.context.scene
    i = len(scene.objects)
    obj.location = (36*((i % 4)-1.5), 40*(i//4-.5), 0)
    scene.collection.objects.link(obj)


def pedestal():
    loft([(-5,0,0,4.9,4.9,0), (.4,0,0,4.4,4.4,0),
          (2.6,0,0,3.9,3.9,1), (4.6,0,0,2.6,2.6,0)], 14)


def sandstone():
    start('desert', '753e34 aa5033 ca6639 e98e50 f2b575 913d2b')
    pedestal()
    # Undercut layers and paired hoodoos.
    for x,z,h,r in [(0,0,24,4), (-3,1,11,1.8), (2.4,-1,15,2.1)]:
        rings = []
        for t,w,c in [(0,1,0),(.19,.93,1),(.27,.7,2),(.3,.8,4),(.41,.68,3),
                      (.45,.72,2),(.51,.64,1),(.57,.54,5),(.66,.48,2),(.72,.7,3),
                      (.75,1.23,5),(.8,1.52,1),(.825,1.57,4),(.86,1.39,2),(.96,1.32,3),(1,.91,4)]:
            rings.append((h*t,x+sin(7*t)*.53,z,w*r,w*r*.81,c))
        loft(rings, 14, .16, x)
    finish()


def frost():
    start('ice', '296099 3888b2 61c2df a9ebfc e9feff 73a0c2')
    pedestal()
    # A fan of wind-sheared glacier fins with fractured snow lips.
    for j in range(11):
        x, z = (j%4-1.5)*1.34, (j//4-1)*1.64
        h = 26 - abs(x)*3.7 - abs(z)*4 + rand(-3,4)
        tip = x*2.9+h*.14
        loft([(0,x,z,1.9,1.64,0), (h*.32,x*1.48,z,1.45,1.33,1),
              (h*.86,tip-1,z*1.8,1.19,1.01,2 if j%3 else 5),
              (h*.91,tip-.51,z*1.8,1.21,1,3),(h,tip+1,z*1.8,.06,.46,4)], 6,.12,j)
    finish()


def forest():
    start('jungle', '442f30 775139 194944 18745b 54ae49 abc942 !ffb13c')
    pedestal()
    loft([(0,0,0,4,4,0),(7,0,0,2.37,2.37,1),(15,-1,0,1.88,2,0),(22,0,0,1,1,1)])
    for i in range(14):
        a = i*2.399
        x,z = cos(a),sin(a)
        if i<9:
            loft([(0,x*3.3,z*3.3,1.27,1.27,0),(5,x*2,z*2,1,1,1),
                  (10,x,z,.38,.38,0)],6)
        y = 13+i*.92
        reach = 8 if i<10 else 3
        u,v = x*reach,z*reach
        loft([(y-6,-.47,0,1.14,1.14,0),(y-3,u*.67,v*.67,.75,.75,1),(y,u,v,.49,.49,0)],6)
        for j in range(3):
            cx,cz = u+rand(-2,2),v+rand(-2,2)
            t = y+rand(0,1.6)
            loft([(y-1.4,u,v,1,1,2),(t,cx,cz,4.4,3.7,2+j%2),
                  (t+1,cx,cz,4,3,3+j%2),(t+2,cx,cz,1.91,1.46,4+j%2)],8,.21,a)
            b = y-rand(3,8)
            loft([(b,cx,cz,.055,.055,2),(b+.42,cx,cz,.17,.17,6),
                  (b+.83,cx,cz,.079,.079,6),(t,cx,cz,.1,.1,3)],4)
    finish()


def flues():
    start('volcanic', '201c2c 39263a 5c3641 a14030 !ff5815 !ffbc44')
    pedestal()
    for i in range(13):
        a = tau*i/12
        r,h,w = (3.04,rand(6,17),1.3) if i else (0,23,3.1)
        x,z = r*cos(a),r*sin(a)
        def level(t,scale,c):
            return (h*t,x*(1+.21*t),z*(1+.21*t),w*scale,w*scale,c)
        loft([level(t,s,c) for t,s,c in [(0,1.32,0),(.36,.91,1),(.37,.9,4),(.59,.81,0),
              (.62,.84,2),(.78,.88,1),(.8,.89,4),(.84,1.03,3),(.98,1.12,0),
              (1,1.04,2),(.98,.78,3),(.92,.74,4),(.9,.69,5)]],8,.1,a)
    finish()


def spores():
    start('toxic', '412653 784664 995C92 b565bc 6dad64 !cbff59 !ffbf52')
    pedestal()
    for i in range(7):
        a = tau*i/6
        x,z = cos(a),sin(a)
        h = 23 if not i else rand(8,18)
        w = 10 if not i else rand(3.3,5.3)
        u,v = (0,0) if not i else (x*6.3,z*6.3)
        loft([(0,x*2,z*2,w*.34,w*.34,0),(.4*h,u*.47,v*.47,w*.16,w*.16,1),
              (h-3,u,v,w*.12,w*.12,2),(h-2,u,v,w*.3,w*.3,3),(h-1,u,v,w*.77,w*.77,5),
              (h-.8,u,v,w,w,4),(h,u,v,w,w,5),(h+1,u,v,w*.88,w*.88,0),
              (h+w*.38,u,v,w*.47,w*.47,2),(h+w*.42,u,v,w*.13,w*.13,3)],16,.09,a)
        for j in range(14):
            cx,cz = u+w*.78*cos(j*tau/14),v+w*.78*sin(j*tau/14)
            loft([(h-rand(1.6,3.8),cx,cz,.046,.046,6),(h-.9,cx,cz,.19,.19,5),
                  (h,cx,cz,.15,.15,4)],4)
    finish()


def iron():
    start('barren', '292735 494454 766363 b57148 998884 d19662')
    pedestal()
    # A listing iron mesa with exposed bands of ore and a shattered summit.
    for i in range(9):
        x,z = (i%3-1)*2,(i//3-1)*2
        h = 18+x*3+rand(-4,3)
        rows = []
        for t,w,c in [(0,1.9,1),(.32,1.64,1),(.36,1.71,3),(.37,1.7,5),
                      (.63,1.69,0),(.65,1.74,3),(.76,1.8,2),(.91,1.68,1),(1,1.52,4)]:
            rows.append((t*h,x+t*h*.31,z,w,w,c))
        loft(rows,5,.145,i)
    finish()


def reef():
    start('ocean', '284751 487f7b 8e9982 ff905f be4056 ffce75 !ffecab')
    pedestal()
    loft([(0,0,0,4,4,0),(5,0,0,3.5,3.5,1),(10,-1,0,2.8,3,0),
          (12,0,0,4.7,4,1),(13,0,0,4.9,4,2)],14,.21)

    def branch(x,z,y,dx,dz,h,w,depth):
        loft([(y,x,z,w,w,4),(y+h*.58,x+dx,z+dz,w*.73,w*.73,4),
              (y+h,x+dx,z+dz,w*.66,w*.66,3),(y+h+.45*w,x+dx,z+dz,w*.4,w*.4,5 if depth else 6)],6)
        if depth:
            for s in (-1,1):
                branch(x+dx,z+dz,y+h*.85,dx*.32+s*h*.53,rand(-1,1),h*rand(.58,1),w*.63,depth-1)
    for i in range(8):
        a = tau*i/8
        branch(cos(a)*2,sin(a)*2,12,cos(a)*3,sin(a)*2,rand(2.5,5.6),.91,3)
    finish()


def prisms():
    start('crystal', '2f2150 594491 7632bc b772fa 57d7fe !91fcff !ff8ffe')
    pedestal()
    for i in range(22):
        a = i*2.399
        h = 29 if not i else rand(5,23)
        u,v = cos(a),sin(a)
        x,z = (u*2.7,v*2.7) if i else (0,0)
        d = 0 if not i else rand(2,9)
        w = 2.35 if not i else rand(.63,1.53)
        rows = []
        for t,s,c in [(0,1,1),(.35,1,2),(.75,1,3 if i%3 else 4),(.77,1,5 if i%3 else 6),
                      (.86,1,3),(1,.018,4 if i%2 else 6)]:
            rows.append((t*h,x+u*d*t,z+v*d*t,w*s,w*s,c))
        loft(rows,6,.011,a)
    finish()


if '--sample' not in sys.argv:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for build in (sandstone, frost, forest, flues, spores, iron, reef, prisms):
        build()
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.shading.color_type = 'MATERIAL'
            area.spaces.active.region_3d.view_distance = 118
    bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=False)
    default = str(Path.home()/'Documents').encode()+bytes(1)
    raw = source.read_bytes()
    if default in raw:
        source.write_bytes(raw.replace(default, b'//'.ljust(len(default),bytes(1))))

bpy.ops.wm.open_mainfile(filepath=str(source))
lines = ['// Generated by tools/starward-blender/scripts/landmarks.py', 'export const landforms = {']
for obj in sorted(bpy.context.scene.objects, key=lambda o:o.name):
    mesh = obj.data
    colors = [m.name for m in mesh.materials]
    vertices = [round(v*100) for p in mesh.vertices for v in (p.co.x,p.co.z,-p.co.y)]
    triangles = mesh.loop_triangles
    packed = struct.pack('<H'+'h'*len(vertices), len(vertices)//3, *vertices)
    packed += b''.join(struct.pack('<HHHB', *t.vertices,t.material_index) for t in triangles)
    print(obj.name, len(vertices)//3, len(triangles))
    lines.append('  '+obj.name+': [')
    lines.append('    '+json.dumps(colors)+',')
    lines.append('    "'+base64.b64encode(packed).decode()+'",')
    lines.append('  ],')
(stage/'landforms.js').write_text('\n'.join(lines+['};','']), newline='\n')
