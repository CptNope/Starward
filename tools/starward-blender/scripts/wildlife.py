"""Landmarks for the seven -Z facing Starward wildlife meshes.

x,z are fractions of half-width/depth, y is a fraction of total height.
Each segment is a joint pivot, weight target and editable Blender bone.
"""
from math import cos, sin, tau, pi, exp
from mathutils import Matrix, Vector
from combat import rot, pulse, ease

SIDES = (('L',-1), ('R',1))
AIR = ('flyer','floater')
EVENTS = ('Hit','Death','Attack')


class Wildlife:
    def __init__(self, name, data):
        self.kind = name
        self.joints, self.tips = {}, {}
        self.frames = dict(Idle=84, Walk=30, Hunt=20, Feed=90, Attack=30, Hit=12, Death=36)
        if name=='golem':
            self.frames['Guard'] = self.frames.pop('Feed')
        if name=='flyer':
            self.frames['Glide'] = 60
        vertices = data['vertices']
        self.scale = [max(abs(v[i]) for v in vertices) for i in range(3)]
        self.air = name in AIR
        self.layout()

    def segment(self, name, parent, a, b):
        def point(v):
            return tuple(k*s for k,s in zip(v,self.scale))
        self.joints[name] = (parent,point(a))
        self.tips[name] = point(b)

    def layout(self):
        add, k = self.segment, self.kind
        if k in ('beast','raptor'):
            b = k=='beast'
            add('body',None,(0,.55,.24),(0,.59,-.39))
            add('neck','body',(0,.57,-.39),(0,.53 if b else .83,-.64))
            add('head','neck',(0,.53 if b else .83,-.64),(0,.38 if b else .78,-.96))
            add('tail','body',(0,.56,.27),(0,.51,.66))
            add('tip','tail',(0,.51,.66),(0,.4 if b else .74,.99))
            for side,d in SIDES:
                for pair,z in enumerate((-.51,.29) if b else (0,)):
                    leg = side+str(pair)
                    x = d*(.52 if b else .41)
                    m = (x,.27 if b else .31,z+(.09 if b and not pair else -.10))
                    end = (x*1.21,.09,z+.02)
                    add('leg'+leg,'body',(x*.91,.53,z),m)
                    add('knee'+leg,'leg'+leg,m,end)
                    add('foot'+leg,'knee'+leg,end,(x*1.21,.04,z-.13))
                if not b:
                    add('arm'+side,'body',(d*.29,.57,-.31),(d*.57,.38,-.46))
        elif k in ('spider','crawler'):
            spider = k=='spider'
            add('body',None,(0,.53 if spider else .38,.43),(0,.60 if spider else .3,-.38))
            add('head','body',(0,.64 if spider else .39,-.33),(0,.63 if spider else .38,-.68))
            for side,d in SIDES:
                for i,(z,outer) in enumerate([(-.39,-.95),(-.2,-.49),(.16,.19),(.47,.99)] if spider
                                              else [(-.42,-.5),(-.10,-.07),(.18,.31)]):
                    leg = side+str(i)
                    x = .67 if spider and i in (0,3) else .99
                    pivot = (d*x*.71,.6 if spider else .29,(z+outer)/2)
                    add('leg'+leg,'body',(d*.29,.48 if spider else .32,z),pivot)
                    add('knee'+leg,'leg'+leg,pivot,(d*x,.035,outer))
                if not spider:
                    add('claw'+side,'head',(d*.35,.27,-.56),(d*.82,.06,-.91))
            if not spider:
                add('tail','body',(0,.255,.425),(0,.55,.91))
                add('tip','tail',(0,.55,.91),(0,.87,.87))
                add('sting','tip',(0,.87,.87),(0,.98,.55))
        elif k=='floater':
            add('body',None,(0,.59,0),(0,.91,0))
            for i in range(8):
                a = tau*i/8
                mid = (.49*cos(a),.28,.49*sin(a))
                add('frond'+str(i),'body',(.41*cos(a),.53,.41*sin(a)),mid)
                add('tip'+str(i),'frond'+str(i),mid,(.61*cos(a),.02,.61*sin(a)))
        elif k=='flyer':
            add('body',None,(0,.54,.33),(0,.49,-.47))
            add('head','body',(0,.58,-.54),(0,.68,-.96))
            add('tail','body',(0,.51,.12),(0,.45,.95))
            for s,d in SIDES:
                add('wing'+s,'body',(d*.2,.69,-.32),(d*.55,.79,-.48))
                add('wrist'+s,'wing'+s,(d*.55,.79,-.48),(d*.94,.52,-.77))
                add('leg'+s,'body',(d*.14,.39,-.32),(d*.22,.04,-.2))
        elif k=='golem':
            add('body',None,(0,.44,0),(0,.73,0))
            add('head','body',(0,.83,-.08),(0,.95,-.25))
            for s,d in SIDES:
                add('leg'+s,'body',(d*.22,.45,0),(d*.29,.25,0))
                add('knee'+s,'leg'+s,(d*.29,.25,0),(d*.34,.10,0))
                add('foot'+s,'knee'+s,(d*.34,.10,0),(d*.36,.04,-.45))
                add('arm'+s,'body',(d*.51,.78,0),(d*.72,.56,.08))
                add('fist'+s,'arm'+s,(d*.72,.56,.08),(d*.8,.28,-.47))
        else:
            raise ValueError('Missing wildlife profile: '+k)

    def weights(self, data):
        segments = []
        for name,(_,a) in self.joints.items():
            start = Vector(a)
            axis = Vector(self.tips[name])-start
            segments.append((name,start,axis,1/axis.length_squared))
        vertices = [tuple(p) for p in data['vertices']]
        neighbours = {p:set() for p in vertices}
        idx = data['indices']
        for i in range(0,len(idx),3):
            face = [vertices[j] for j in idx[i:i+3]]
            for p in face:
                neighbours[p].update(face)
        field = {}
        for point in neighbours:
            v = Vector(point)
            x,y,z = (a/b for a,b in zip(point,self.scale))
            scores = []
            for name,start,axis,inv in segments:
                # Protect broad membranes and rigid shells against weights
                # leaking into neighbouring appendages across empty space.
                if self.kind=='flyer':
                    if abs(x)>.35 and not name.startswith(('wing','wrist')):
                        continue
                    if abs(x)<.19 and name.startswith(('wing','wrist')):
                        continue
                if self.kind=='floater' and y>.525 and name!='body':
                    continue
                if self.kind=='crawler' and name in ('tail','tip','sting') and (z<.38 or (abs(x)>.225 and y<.56)):
                    continue
                if self.kind=='crawler' and z>.61 and abs(x)<(.225 if y<.56 else .28) and name not in ('tail','tip','sting'):
                    continue
                if self.kind=='golem' and abs(x)<.4 and name.startswith(('arm','fist')):
                    continue
                if self.kind=='raptor' and abs(x)<.28 and name.startswith('arm'):
                    continue
                offset = v-start
                distance = (offset-axis*max(0,min(1,offset.dot(axis)*inv))).length
                scores.append((distance,name))
            best = sorted(scores)[:3]
            weights = {n:exp(-22*(dist-best[0][0])) for dist,n in best}
            field[point] = {n:w/sum(weights.values()) for n,w in weights.items()}
        for _ in range(3):
            next_field = {}
            for v,adj in neighbours.items():
                sums = {}
                for a in adj or (v,):
                    for n,w in field[a].items():
                        sums[n] = sums.get(n,0)+w*(.45*(a==v)+.55/max(1,len(adj)))
                keep = sorted(sums.items(), key=lambda kv:(-kv[1],kv[0]))[:4]
                total = sum(w for n,w in keep if w>.012)
                next_field[v] = {n:w/total for n,w in keep if w>.012}
            field = next_field
        return [field[v] for v in vertices]

    def pose(self, clip, p):
        k = self.kind
        move = clip in ('Walk','Hunt')
        hunt = clip=='Hunt'
        feed = sin(pi*p)**2 if clip=='Feed' else 0
        alert = sin(pi*p)**2 if clip=='Guard' else 0
        strike = pulse(p,.18,.40,.82) if clip=='Attack' else 0
        wind = pulse(p,0,.2,.4) if clip=='Attack' else 0
        hit = pulse(p,0,.24,1) if clip=='Hit' else 0
        drop = ease(p,.06,.84) if clip=='Death' else 0
        t = tau*p
        a = 1.0 if hunt else .59 if move else 0
        bob = .024*sin(t)
        chomp = feed*(.87+.13*cos(t*3))
        pose = {n:Matrix.Identity(4) for n in self.joints}
        lean = .09*wind-.21*strike+.14*hit
        roll = .06*a*sin(t)+.085*hit
        dz = .19*wind-.82*strike+.22*hit
        dy = 0
        if k in ('beast','raptor','golem'):
            b, g = k=='beast', k=='golem'
            lean += bob-.09*a-(.09 if b else .58)*chomp
            pose['head'] = rot(-.36*chomp+.19*strike-.21*wind,
                               .32*sin(t)*alert+.09*sin(t)*(1-a),.05*hit)
            if not g:
                pose['neck'] = rot(-(.44 if b else .78)*chomp+.29*wind-.23*strike+.24*hit)
                pose['tail'] = rot(-.12*sin(t)+.17*feed,.28*sin(t-.37)+.21*strike)
                pose['tip'] = rot(.15*cos(t),.32*sin(t-1.06))
            for s,d in SIDES:
                for i in range(2 if b else 1):
                    leg = s if g else s+str(i)
                    # Alternating diagonal pairs, with a longer stance on patrol.
                    u = (p+.5*(d>0)+.5*i)%1
                    stance = .38 if hunt else .54
                    f = max(0,(u-stance)/(1-stance))
                    stride = (.58 if g else .86)*a
                    swing = stride*(stance/2-u+ease(f,0,1))*2.4
                    lift = sin(pi*f)**2*a
                    bend = (-1 if not b or i else 1)*(.87*lift+.58*drop+.31*wind)
                    pose['leg'+leg] = rot(swing-.48*bend-lean,0,(d*.12 if g else -.34-.08*d)*drop)
                    pose['knee'+leg] = rot(bend)
                    pose['foot'+leg] = rot(-swing-.52*bend)
                if g:
                    pose['arm'+s] = rot(.45*d*sin(t)*a+1.91*wind+1.12*strike+.21*alert-.41*drop,
                                         d*.17*strike,d*(.35*wind+.44*drop))
                    pose['fist'+s] = rot(.21+.51*wind+.27*strike+.04*sin(t))
                elif not b:
                    pose['arm'+s] = rot(.21*d*cos(t)*a+.92*strike,0,.36*d*wind)
            if g:
                lean -= 1.49*drop
            else:
                roll += 1.42*drop
        elif k in ('spider','crawler'):
            spider = k=='spider'
            # Keep the support legs loaded while the claws or stinger work.
            lean = .043*wind-.044*strike-.05*chomp-.022*hunt+.035*hit
            pose['head'] = rot(-.18*chomp-.11*strike,.093*sin(t))
            for s,d in SIDES:
                for i in range(4 if spider else 3):
                    leg = s+str(i)
                    ph = t+i*(2.61 if spider else pi)+pi*(d>0)
                    lift = max(0,sin(ph))**2*a
                    reach = .42*strike if not i else 0
                    pose['leg'+leg] = rot(0,d*(.30*a*cos(ph)+reach),d*(.32*lift+.24*wind-.65*drop))
                    pose['knee'+leg] = rot(0,0,d*(-.48*lift-.33*strike-.91*drop))
                if not spider:
                    pose['claw'+s] = rot(.27*wind+.39*strike+.21*chomp,d*(.28*chomp-.34*wind+.48*strike))
            if not spider:
                pose['tail'] = rot(-1.59*strike+.12*wind+.1*sin(t),.09*sin(t))
                pose['tip'] = rot(+.56*strike+.18*wind+.06*cos(t))
                pose['sting'] = rot(+.38*strike+.21*chomp)
            roll += (2.98 if spider else 1.54)*drop
            if not spider:
                pose['tail'] = rot(-.73*drop) @ pose['tail']
        elif k=='flyer':
            flap = (.52 if hunt else .33 if move else .065 if clip=='Glide' else .43)
            beat = sin(t)*flap*(1-drop)
            lean += -.33*chomp-.21*hunt+.08*cos(t)
            roll += .22*sin(t) if clip=='Glide' else 3.03*drop
            dy = 1.62-.18*cos(t)-1.32*feed-1.17*strike+.53*wind
            pose['head'] = rot(-.49*chomp-.34*strike+.13*hunt-.63*drop)
            pose['tail'] = rot(.19*sin(t-.72)-.13*drop,.18*sin(t))
            for s,d in SIDES:
                pose['wing'+s] = rot(.18*beat,0,d*(beat+.12+.64*wind-.28*strike-.29*drop))
                pose['wrist'+s] = rot(0,d*.1*beat,d*(.30*sin(t-.91)*flap-.05*drop))
                pose['leg'+s] = rot(-.44*move+.49*strike+.36*feed-.89*drop)
        else:
            dy = .91+.16*sin(t)-.71*feed-.56*strike+.27*wind
            lean += -.15*a
            roll += .065*cos(t)+1.1*drop
            for i in range(8):
                ph = tau*i/8
                curl = .15*sin(t+ph)+.26*chomp+.39*wind-.32*strike+.45*drop
                pose['frond'+str(i)] = rot(-curl*sin(ph)-.34*a+.54*strike,0,curl*cos(ph))
                pose['tip'+str(i)] = rot(.24*sin(t-.7+ph)+.16*chomp,0,.19*cos(t-.7+ph))
        pose['body'] = rot(lean,.035*sin(t),roll)
        # The actor owns world travel. Only the short attack and flinch offsets
        # are baked into the body. Landing heights are fitted after skinning.
        return Vector((0,dy,dz)),pose

    def settle(self, scene, obj, body, axes, deps):
        # Find a stable rest angle near the keyed collapse. Minimize the
        # torso height required to clear the deck across the skinned hull.
        import numpy as np
        frames = self.frames['Death']
        scene.frame_set(frames+1)
        vertices = obj.evaluated_get(deps).data.vertices
        points = np.empty(len(vertices)*3, dtype=np.float32)
        vertices.foreach_get('co', points)
        xyz = points.reshape(-1,3)[:,[0,2,1]] * [-1,1,1]
        xyz -= np.array([-body.head.x,body.head.z,body.head.y])
        best = (float('inf'),0,0)
        for i in range(-8,9):
            for j in range(-9,10):
                x,z = .064*i,(.028 if self.kind in ('beast','raptor','flyer') else .075)*j
                m = rot(x,0,z)
                low = np.min(xyz @ np.array(m[1][:3]))
                best = min(best,(-low+.09*(x*x+z*z),x,z))
        _,pitch,bank = best
        for i in range(frames+1,0,-1):
            scene.frame_set(i)
            fade = ease((i-1)/frames,.39,.91)
            correction = axes @ rot(pitch*fade,0,bank*fade).to_3x3() @ axes.transposed()
            body.rotation_quaternion = correction.to_quaternion() @ body.rotation_quaternion
            body.keyframe_insert('rotation_quaternion',frame=i,group='body')

    def fit_floor(self, scene, obj, body, axes, clip):
        import bpy
        deps = bpy.context.evaluated_depsgraph_get()
        if clip=='Death':
            self.settle(scene,obj,body,axes,deps)
        for i in range(self.frames[clip]+1):
            scene.frame_set(i+1)
            mesh = obj.evaluated_get(deps).data
            floor = min(v.co.z for v in mesh.vertices)
            # Flight, feeding descents and the final fall need different clearance.
            settle = ease(i/self.frames[clip],.05,.83) if self.air and clip=='Death' else 0
            correction = -floor if not self.air else max(-floor,-floor*settle)
            body.location += axes @ Vector((0,correction,0))
            body.keyframe_insert('location',frame=i+1,group='body')
