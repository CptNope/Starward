"""Starward segmented pressure suits. Run with Blender 4.2 in a fresh stage."""
from pathlib import Path
import bpy
from mathutils import Vector, Matrix, Euler
from math import pi, sin, cos
import sys
import json

args = sys.argv[sys.argv.index('--')+1:]
stage = Path(args[0]).resolve()
stage.mkdir(exist_ok=True,parents=True)
regiment = '--regalia' in args
asset = 'regalia' if regiment else 'armor'
file = stage/(asset+'.blend')
C = Matrix(((-1,0,0),(0,0,1),(0,1,0)))
palette = {'Seal':(.022,.031,.045),'Weave':(.051,.077,.107),'Shell':(.55,.64,.69),
           'Edge':(.23,.296,.33),'Stripe':(.91,.33,.06),'Lamp':(.17,.91,1),'Steel':(.113,.155,.199)}
seal, cloth, plate, edge, stripe, lamp, steel = range(7)
origins = {'Chest':(0,1.12,0),'Belt':(0,1.01,0),'Thigh':(.202,1.01,0),
           'Shin':(.202,.555,0),'Boot':(.202,.14,0),'Shoulder':(.413,1.755,0),
           'Sleeve':(.413,1.395,0),'Glove':(.413,1.055,0)}
kits = ['Base','Flight','Combat','Exo','Vanguard']


if regiment:
    kits = ['mercantile','militarist','pirate','scientific','zealot','isolationist','Commander']


def start(bone):
    global verts,faces,colors
    verts,faces,colors = [],[],[]


def finish(bone,kit):
    if not verts:
        return
    name = kit+'_'+bone
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    for slot in palette:
        me.materials.append(bpy.data.materials[slot])
    for poly,k in zip(me.polygons,colors):
        poly.material_index = k
    me.update()
    obj=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(obj)
    obj.location=C@Vector(origins[bone])
    obj.location.x+=kits.index(kit)*1.63


def loft(slot,rings,xyz=(0,0,0),turn=(0,0,0),cut=.48):
    # rings run from bottom to top, with half-widths and half-depths.
    mat=C@Euler(turn).to_matrix()
    offset=C@Vector(xyz)
    a=1-cut
    section=[(-a,-1),(a,-1),(1,-a),(1,a),(a,1),(-a,1),(-1,a),(-1,-a)]
    first=len(verts)
    for j,(y,w,d,z) in enumerate(rings):
        base=len(verts)
        verts.extend(mat@Vector((x*w,y,z+v*d))+offset for x,v in section)
        if j:
            for i in range(8):
                p,q=base+i,base+(i+1)%8
                faces.append((p-8,p,q,q-8))
                colors.append(slot)
    faces.extend([tuple(first+i for i in range(8)),tuple(base+7-i for i in range(8))])
    colors.extend([slot,slot])


def box(k,x,y,z,w,h,d,tilt=0,yaw=0,pitch=0,cut=.21):
    b=min(h*.145,w*.14,d*.14,.012)
    loft(k,[(-h/2,w/2-b,d/2-b,0),(-h/2+b,w/2,d/2,0),
            (h/2-b,w/2,d/2,0),(h/2,w/2-b,d/2-b,0)],(x,y,z),(pitch,yaw,tilt),cut)


def band(k,y,w,d,h,z=0):
    loft(k,[(y-h/2,w,d,z),(y+h/2,w,d,z)])


def base():
    start('Chest')
    loft(cloth,[(-.105,.218,.137,0),(.17,.235,.145,0),(.34,.289,.173,0),
                (.536,.333,.192,0),(.625,.32,.175,0),(.717,.157,.13,0)])
    for y in (.064,.125,.186):
        band(seal,y,.249+y*.13,.16+y*.12,.047)
        box(edge,0,y,-.168-y*.09,.302,.038,.041)
    loft(plate,[(.215,.23,.16,-.012),(.286,.295,.209,-.011),
                (.55,.345,.223,0),(.62,.317,.185,.006),(.683,.197,.154,0)],cut=.38)
    for s in (-1,1):
        box(steel,s*.188,.451,-.205,.205,.273,.062,-s*.18,s*-.38)
        box(plate,s*.177,.467,-.227,.207,.236,.063,-s*.18,-s*.39)
        box(stripe,s*.182,.381,-.253,.186,.039,.024,-s*.17,-s*.377)
        box(edge,s*.242,.624,-.135,.116,.156,.079,-s*.55,-s*.37)
        box(stripe,s*.228,.644,-.178,.063,.046,.019,-s*.49,-s*.41)
        box(steel,s*.183,.447,.204,.082,.37,.055)
        box(lamp,s*.186,.568,.235,.038,.098,.012)
    box(seal,0,.446,-.239,.217,.259,.057)
    box(steel,0,.452,-.272,.193,.212,.019)
    box(lamp,0,.322,-.271,.129,.022,.012)
    box(steel,0,.298,-.217,.363,.054,.044)
    box(edge,0,.3,-.24,.25,.015,.012)
    finish('Chest','Base')
    start('Belt')
    loft(cloth,[(-.153,.241,.135,0),(-.049,.305,.169,0),(.088,.255,.151,0),(.178,.22,.144,0)])
    band(seal,.049,.302,.196,.112)
    box(steel,0,.053,-.202,.173,.106,.042)
    box(stripe,0,.053,-.229,.115,.044,.018)
    for s in [-1,1]:
        box(edge,.218*s,.028,-.147,.129,.151,.098,0,-s*.59)
        box(seal,.218*s,.04,-.204,.102,.036,.029,0,-s*.59)
    finish('Belt','Base')
    start('Shoulder')
    loft(cloth,[(-.407,.081,.087,0),(-.324,.097,.099,0),(-.173,.124,.125,0),
                (.002,.14,.146,0),(.088,.102,.116,0),(.114,.059,.073,0)])
    loft(plate,[(-.147,.134,.159,0),(-.105,.156,.177,0),(.021,.151,.171,0),(.104,.086,.118,0)],(.021,0,0))
    band(steel,-.179,.123,.127,.054)
    band(stripe,-.233,.121,.117,.036)
    box(stripe,.042,-.045,-.177,.162,.046,.022)
    finish('Shoulder','Base')
    start('Sleeve')
    loft(cloth,[(-.381,.065,.068,0),(-.202,.095,.1,0),(-.037,.107,.112,0),(.055,.079,.08,0)])
    loft(plate,[(-.278,.089,.087,0),(-.235,.111,.106,0),(-.096,.124,.131,0),(-.057,.108,.111,0)])
    band(seal,-.306,.092,.1,.066)
    band(stripe,-.281,.1,.103,.023)
    box(steel,.112,-.164,0,.054,.18,.119)
    box(lamp,.141,-.155,0,.012,.086,.044)
    finish('Sleeve','Base')
    start('Glove')
    box(seal,0,-.041,-.014,.149,.176,.173)
    box(edge,.059,-.04,.004,.057,.109,.14)
    box(cloth,-.059,-.017,-.082,.086,.076,.082)
    for i in range(4):
        box(cloth,0,-.134,.052-.041*i,.124,.084,.037)
    finish('Glove','Base')
    start('Thigh')
    loft(cloth,[(-.49,.096,.096,0),(-.357,.104,.122,0),(-.117,.141,.153,0),(.043,.146,.148,0)])
    band(seal,-.315,.132,.142,.061)
    box(plate,.004,-.22,-.126,.218,.257,.079,-.066,0,.106)
    box(stripe,.003,-.258,-.165,.189,.042,.017,-.066,0,.106)
    box(steel,.124,-.203,.005,.062,.237,.173)
    finish('Thigh','Base')
    start('Shin')
    loft(seal,[(-.472,.083,.087,0),(-.257,.105,.111,.026),(-.061,.119,.116,0),(.078,.091,.096,0)])
    loft(plate,[(-.352,.102,.115,0),(-.253,.124,.146,0),(-.113,.129,.149,0)],(0,0,.003))
    box(edge,0,-.201,-.141,.111,.189,.056)
    box(plate,0,-.021,-.115,.22,.175,.115)
    box(stripe,0,-.012,-.179,.146,.043,.021)
    band(edge,-.359,.109,.118,.038)
    finish('Shin','Base')
    start('Boot')
    loft(seal,[(-.14,.118,.194,-.059),(-.106,.125,.207,-.066),(-.018,.115,.176,-.05),(.09,.096,.113,0)])
    box(plate,0,-.04,-.189,.216,.095,.151)
    box(edge,0,-.113,-.064,.253,.042,.418)
    box(stripe,0,-.047,.119,.145,.045,.023)
    finish('Boot','Base')


def kits_mesh():
    for name in kits[1:]:
        start('Shoulder')
        if name=='Flight':
            box(stripe,.161,.004,.092,.077,.064,.22,-.13,0,-.36)
            box(edge,.148,.047,.128,.056,.068,.232,-.13,0,-.36)
        if name=='Combat':
            box(steel,.149,-.092,.025,.082,.267,.293,-.14)
            box(edge,.187,-.116,.03,.054,.19,.272,-.16)
            box(stripe,.199,-.077,.03,.05,.044,.274,-.16)
        if name=='Exo':
            box(steel,.15,-.041,.031,.129,.244,.258)
            box(stripe,.179,.079,.036,.119,.116,.242)
            box(lamp,.178,.085,-.095,.089,.055,.017)
        if name=='Vanguard':
            loft(edge,[(-.223,.17,.173,0),(-.171,.192,.194,0),(.06,.162,.194,0),(.135,.082,.142,0)],(.042,0,0))
            box(plate,.194,-.064,.012,.096,.221,.308,-.202)
            box(stripe,.065,-.095,-.197,.19,.043,.02)
        finish('Shoulder',name)
        start('Chest')
        for s in (-1,1):
            if name=='Flight':
                box(stripe,s*.247,.525,-.22,.067,.185,.04,-s*.353,-s*.55)
                box(lamp,s*.248,.53,-.245,.024,.098,.012,-s*.353,-s*.55)
            if name=='Combat':
                for i in range(3):
                    box(edge,s*(.183+i*.026),.354+i*.069,-.258,.154,.049,.048,-s*.27,-s*.47)
            if name=='Exo':
                box(stripe,s*.259,.425,-.205,.082,.365,.121,-s*.24,-s*.265)
                box(steel,s*.234,.362,-.254,.092,.109,.055,-s*.24,-s*.265)
                box(lamp,s*.222,.36,-.286,.061,.028,.014,-s*.24,-s*.265)
            if name=='Vanguard':
                box(plate,s*.209,.467,-.237,.225,.291,.094,-s*.131,-s*.495)
                box(stripe,s*.211,.483,-.29,.213,.041,.026,s*.36,-s*.495)
                box(plate,s*.134,.218,-.174,.226,.113,.093,s*.194,-s*.219)
        finish('Chest',name)
        start('Thigh')
        if name in ('Exo','Combat'):
            box(steel,.167,-.194,.003,.112,.201,.192)
            box(stripe,.178,-.135,.003,.116,.046,.201)
        if name=='Vanguard':
            box(plate,.131,-.25,0,.112,.301,.248)
        finish('Thigh',name)
        start('Shin')
        if name=='Exo':
            box(stripe,.12,-.201,.02,.064,.257,.14)
        if name=='Vanguard':
            box(edge,0,-.074,-.144,.265,.171,.116)
            box(stripe,0,-.06,-.204,.171,.032,.022)
        finish('Shin',name)


def regalia():
    # The outer shoulder is mirrored by the game. Chest elements are paired here.
    for name in kits:
        start('Shoulder')
        if name=='mercantile':
            for i in range(3):
                box(stripe,.193,-.039-.065*i,.054,.076,.043,.384,0,0,-.09)
            box(edge,.159,.052,.042,.131,.101,.36,-.28)
        elif name=='militarist':
            for i in range(3):
                box(plate,.182+.017*i,.081-.09*i,0,.107,.125,.395,-.25)
                box(stripe,.148+.017*i,.061-.09*i,-.199,.158,.029,.02,-.22)
        elif name=='pirate':
            for i in range(3):
                x=.071+.075*i
                loft(stripe if i==1 else edge,[(-.075,.048,.12,0),(.028,.044,.102,0),
                    (.245-.048*i,.005,.006,.018)],(x,.069-i*.025,0),(0,0,-.35-.32*i))
            box(steel,.208,-.065,0,.106,.245,.36,-.26)
            box(lamp,.22,-.117,-.19,.063,.045,.026)
        elif name=='scientific':
            box(plate,.156,.036,.058,.119,.183,.283)
            for i in range(2):
                box(steel,.142,.148,.022+i*.146,.047,.322-i*.118,.057,.09)
                box(lamp,.142,.313-i*.059,.038+i*.146,.055,.054,.054)
            box(stripe,.152,.029,-.091,.067,.105,.016)
        elif name=='zealot':
            for i in range(3):
                box(stripe,.12+i*.061,.131-i*.061,.038,.081,.44-i*.072,.084,-.5)
                box(lamp,.213+i*.044,.302-i*.093,.036,.075,.042,.092,-.5)
        elif name=='isolationist':
            loft(steel,[(-.26,.05,.098,0),(-.095,.119,.21,0),(.067,.122,.183,0),
                        (.148,.061,.122,0)],(.183,0,0),(0,0,.118))
            box(plate,.242,-.03,-.053,.134,.292,.312,.135)
            box(stripe,.246,-.023,-.216,.12,.238,.024,.135)
        else:
            box(stripe,.079,.091,.013,.329,.128,.391,-.262)
            for i in range(4):
                box(lamp,-.005+.064*i,.066-.016*i,-.191,.037,.063,.018,-.26)
        finish('Shoulder',name)
        start('Chest')
        for s in [-1,1]:
            if name=='Commander':
                # High split standard behind the head, visible from the rear too.
                box(steel,s*.225,.482,.235,.169,.404,.123)
                box(seal,s*.313,.773,.209,.108,.754,.14,-s*.26)
                box(stripe,s*.328,.833,.218,.08,.652,.182,-s*.26)
                box(lamp,s*.399,1.104,.222,.101,.063,.201,-s*.26)
                box(stripe,s*.192,.558,-.286,.213,.045,.054,-s*.392,-s*.388)
                box(stripe,s*.168,.263,-.219,.173,.049,.041,s*.29,-s*.43)
            elif name=='mercantile':
                box(steel,s*.201,.15,-.16,.134,.131,.092,0,-s*.33)
                box(stripe,s*.201,.165,-.214,.092,.027,.018,0,-s*.33)
            elif name=='militarist':
                box(steel,s*.235,.503,-.258,.094,.203,.061,-s*.144,-s*.44)
            elif name=='pirate':
                for i in range(3):
                    box(stripe,s*(.123+.045*i),.51,-.283,.021,.112,.024,-s*.34,-s*.29)
            elif name=='scientific':
                box(lamp,s*.142,.478,-.285,.033,.12,.027,-s*.21)
            elif name=='zealot':
                box(stripe,s*.074,.212,-.233,.216,.036,.043,s*.61,-s*.19)
            elif name=='isolationist':
                box(steel,s*.246,.468,-.224,.114,.297,.172,-s*.1,-s*.514)
        finish('Chest',name)


if '--sample' not in args:
    if file.exists():
        raise FileExistsError('Use a fresh stage or --sample')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for key,value in palette.items():
        bpy.data.materials.new(key).diffuse_color=(*value,1)
    if regiment:
        regalia()
    else:
        base()
        kits_mesh()
    bpy.ops.wm.save_as_mainfile(filepath=str(file),compress=True)

bpy.ops.wm.open_mainfile(filepath=str(file))
with (stage/(asset+'-data.js')).open('w',encoding='utf8',newline='\n') as f:
    print('// Blender armor parts in joint-local millimeters. Generated by armor.py.',file=f)
    print('export const parts={',file=f)
    for obj in sorted(bpy.context.scene.objects,key=lambda o:o.name):
        me=obj.data
        points=[round(x*1000) for v in me.vertices for x in C.transposed()@v.co]
        faces=[[p.material_index,*p.vertices] for p in me.polygons]
        print('  '+obj.name+':'+json.dumps([points,faces],separators=(',',':'))+',',file=f)
    print('};',file=f)
