"""Build the symmetric dialogue sculpts and rigid helmet accessories in Blender 4.2.
blender -b --factory-startup -P heads.py -- STAGE [--sample]
Keep the vertex order when editing a sculpt. Dimensions are local to the neck socket.
"""
from pathlib import Path
from math import sin, cos, pi, exp
import json
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

args = sys.argv[sys.argv.index('--')+1:]
stage = Path(args[0]).resolve()
stage.mkdir(exist_ok=True, parents=True)
file = stage/'heads.blend'
C = Matrix(((-1,0,0),(0,0,1),(0,1,0)))
half, height = 32, 56
parts = ['Flight', 'Combat', 'Exo', 'Vanguard']
palette = ['Graphite', 'Alloy', 'Signal', 'Lens']


def bump(x,y):
    return exp(-x*x-y*y)


def point(i,j,alien):
    # Variable density around the eyelids, lips and nasal bridge.
    a = pi*i/half
    a -= .60*sin(a)
    lat = (j/height-.5)*pi
    v = .5+.5*sin(lat)
    y = -1.072+2.29*v
    t = max(.001,cos(lat))
    chin = bump(0,(y+.92)/.37)
    jaw = (.145 if alien else .077)*bump(0,(y+.69)/.42)
    w = (.964 if alien else .907)*t**.82*(1-jaw)
    x = w*sin(a)
    z = .096-.391*chin-1.062*cos(a)*t**.87
    if cos(a)>0:
        # A forward chin, flatter mid-face, swept temples and infraorbital planes.
        X = abs(x)
        depth = (.052*bump(0,(y+.63)/.27)+.019*bump(0,(y+.256)/.28)) * cos(a)**2
        depth += .071*bump((X-.494)/.253,(y+.174)/.187)
        depth += .042*bump((X-.273)/.295,(y+.502)/.258)
        depth -= .042*bump(X/.25,(y+.726)/.078)
        depth += .025*bump(X/.196,(y+.876)/.131)
        depth -= .057*bump((X-.365)/.238,(y-.041)/.148)
        depth += .056*bump((X-.37)/.235,(y-.254)/.112)
        if alien:
            depth += .068*bump((X-.656+.145*y)/.082,(y-.278)/.53)
            depth += .068*bump((X-.143)/.106,(y+.238)/.094)
        else:
            depth += .173*bump(X/.102,(y+.055)/.311)
            depth += .206*bump(X/.125,(y+.219)/.089)
            depth += .137*bump((X-.117)/.077,(y+.251)/.066)
            depth += .024*bump((X-.052)/.032,(y+.353)/.059)
        z -= depth*min(1,3*cos(a))
    return C@Vector((x,y,z))


def make(name,bm,offset):
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    ob.location = offset
    for slot in palette:
        me.materials.append(bpy.data.materials[slot])
    me.update()


def sculpt(name,alien):
    bm = bmesh.new()
    n = half*2
    rings = [[bm.verts.new(point(i,j,alien)) for i in range(n)] for j in range(height+1)]
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            f = bm.faces.new((a[i-1],b[i-1],b[i],a[i]))
            f.smooth = True
    make(name,bm,(1.45 if alien else -1.45,0,2.9))


def fittings(name,index):
    bm = bmesh.new()

    def box(slot,pos,size,rot=(0,0,0)):
        m = C@Euler(rot).to_matrix()@Matrix.Diagonal(size)
        transform = m.to_4x4()
        transform.translation = C@Vector(pos)
        vs = bmesh.ops.create_cube(bm,size=1,matrix=transform)['verts']
        for v in vs:
            for f in v.link_faces:
                f.material_index = slot

    # One half of the fittings, reflected at export. The shell spans +/-1.
    if name=='Flight':
        box(0,(.916,.038,.06),(.217,.568,.516),(.16,0,0))
        box(1,(1.024,.07,.086),(.084,.427,.393),(.16,0,0))
        box(2,(1.073,.116,.067),(.041,.079,.346),(.16,0,0))
        box(1,(.882,.17,.57),(.109,.174,.693),(-.42,0,0))
    elif name=='Combat':
        box(0,(.864,-.39,.04),(.318,.88,.548),(.15,0,-.17))
        box(1,(.915,-.517,-.247),(.273,.473,.644),(.38,-.26,-.19))
        box(0,(.845,-.636,-.581),(.299,.319,.273),(.19,-.41,0))
        for j in range(3):
            box(2,(.796,-.733+j*.095,-.737),(.174,.047,.052),(.1,-.4,0))
    elif name=='Exo':
        box(0,(.91,.016,.044),(.346,.868,.49))
        box(1,(1.051,.001,.04),(.229,.621,.571),(.23,0,0))
        box(1,(.945,.59,.207),(.17,.633,.156),(.12,0,0))
        box(0,(.947,.957,.256),(.252,.302,.248),(.12,0,0))
        box(2,(.947,1.112,.275),(.206,.075,.213))
        box(3,(1.055,.033,-.258),(.173,.29,.105))
    else:
        box(0,(.876,.064,.011),(.407,1.112,.736))
        box(1,(1.034,-.08,.076),(.283,.947,.815),(.17,0,-.219))
        box(1,(.665,.628,-.303),(.569,.344,.953),(.39,-.198,-.458))
        box(0,(.601,.608,-.772),(.478,.158,.145),(.12,-.219,-.234))
        box(2,(.601,.602,-.847),(.311,.052,.046),(0,-.219,-.234))
        box(1,(.852,-.691,-.114),(.428,.373,.926),(-.166,0,-.51))
    bmesh.ops.bevel(bm,geom=list(bm.edges),offset=.017,segments=1,affect='EDGES')
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    make(name,bm,((index-2)*1.85,0,0))


if '--sample' not in args:
    if file.exists():
        raise FileExistsError('Use a fresh stage or --sample')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for slot,col in zip(palette,[(.021,.036,.055),(.44,.56,.62),(.15,.85,.94),(.021,.35,.6)]):
        bpy.data.materials.new(slot).diffuse_color = (*col,1)
    sculpt('Human',False)
    sculpt('Alien',True)
    for i,name in enumerate(parts):
        fittings(name,i)
    bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)

bpy.ops.wm.open_mainfile(filepath=str(file))
with (stage/'heads-data.js').open('w',encoding='utf8',newline='\n') as f:
    print('// Generated by tools/starward-blender/scripts/heads.py. Coordinates in thousandths.',file=f)
    print(f'export const half={half}, rows={height+1};',file=f)
    for name in ['Human','Alien']+parts:
        me = bpy.data.objects[name].data
        sculpted = name not in parts
        vertices = []
        if sculpted:
            assert len(me.vertices)==(height+1)*half*2
        for v in me.vertices:
            if not sculpted or v.index%(half*2)<=half:
                vertices.extend(round(x*1000) for x in C.transposed()@v.co)
        data = dict(points=vertices)
        if not sculpted:
            data['faces'] = [x for p in me.polygons for x in (*p.vertices,p.material_index)]
        print(f'export const {name}='+json.dumps(data,separators=(',',':'))+';',file=f)
