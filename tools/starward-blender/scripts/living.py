"""Looping crew actions in the same Y-up rest frame as rig.py."""
from math import sin, cos, pi, tau
from combat import reach, rot, pulse

# Number of intervals at 30 fps. Sample every third key for the slower loops.
LIFE = {'Sit':72, 'Eat':90, 'Drink':108, 'Sleep':126, 'Console':72,
        'Repair':84, 'Inspect':84, 'Talk':90, 'Listen':108}
SEATED = ('Sit','Eat','Drink')


def living(name, p, profile, pose):
    t = tau*p
    _, z, sx, sy = profile[:4]
    y = .998
    # Positions are relative to standing shoulders. Moving the pelvis carries
    # the entire chain, including the hand sockets.
    def hand(s, x, dy, depth, pitch=1.38, yaw=0, roll=0):
        reach(pose,profile,s,(x,sy+dy,z-depth),rot(pitch,yaw,roll))

    if name in SEATED:
        y = .604
        nibble = pulse(p,.08,.32,.57)+.92*pulse(p,.59,.77,.97) if name=='Eat' else 0
        sip = pulse(p,.08,.44,.87) if name=='Drink' else 0
        lift = nibble+sip
        pose['spine'] = rot(-.056-.067*lift+.016*sin(t),.04*sin(t))
        pose['head'] = rot(-.083*lift+.16*sip+.028*sin(2*t),.10*sin(t))
        for s,d in [('L',-1),('R',1)]:
            pose['hip'+s] = rot(1.49,0,d*.055)
            pose['knee'+s] = rot(-1.61)
            pose['boot'+s] = rot(.12)
        hand('L',-.163,-.435,.35-.017*sin(t),1.43,-.4,.15)
        hand('R',.215-.183*lift,-.433+.592*lift,.37+.026*sin(t)-.153*lift,
             1.44+.22*nibble+.57*sip,.28-.25*lift,-.12*(1-lift))
    elif name=='Sleep':
        # Face up, one bent leg and a hand resting over the abdomen. Floor
        # fitting in Blender takes account of the shape of the backpack.
        pose['hips'] = rot(pi/2)
        pose['spine'] = rot(-.043+.016*sin(t),.032)
        pose['head'] = rot(-.115+.019*cos(t),-.48+.047*sin(t))
        for s,d in [('L',-1),('R',1)]:
            pose['hip'+s] = rot(.36 if d<0 else .105,.07*d,.09*d)
            pose['knee'+s] = rot(-.65 if d<0 else -.18)
            pose['boot'+s] = rot(-.17,.17*d)
        hand('L',.01,-.37,.28,.6,-.84,.24)
        hand('R',.104,-.45,.21,.45,.91,-.15)
    elif name=='Console':
        pose['spine'] = rot(-.089+.023*cos(t),.048*sin(t))
        pose['head'] = rot(-.15+.082*cos(t),.21*sin(t))
        for s,d in [('L',-1),('R',1)]:
            k = t+d*pi/2
            tap = (.5+.5*cos(k*3))**3
            hand(s,d*(.204+.081*sin(k)), -.35-.049*tap+.03*sin(k),.46+.04*cos(k),1.36-.2*tap,-.2*d)
    elif name=='Repair':
        push = pulse(p,.09,.21,.36)+pulse(p,.38,.49,.64)+pulse(p,.66,.77,.94)
        pose['spine'] = rot(-.138-.056*push,.11-.09*push,-.036)
        pose['head'] = rot(-.13+.05*push,.083*cos(t))
        hand('L',-.185,-.215,.49,1.42,-.17)
        hand('R',.14+.041*sin(t),-.19-.051*push,.32+.095*push,1.62+.135*push,.08,.63*push)
    elif name=='Inspect':
        swipe = pulse(p,.2,.39,.69)
        pose['spine'] = rot(-.046,-.065)
        pose['head'] = rot(-.32+.16*cos(t),-.11+.072*sin(t))
        hand('L',-.15,-.285,.377,1.45,-.23)
        hand('R',.218-.19*swipe,-.215+.065*swipe,.267+.083*swipe,1.32,.55+.23*swipe)
    elif name=='Talk':
        open_hand = pulse(p,.015,.24,.53)
        point = pulse(p,.37,.61,.95)
        pose['spine'] = rot(-.031*open_hand,.095*(open_hand-point))
        pose['head'] = rot(-.097*sin(3*t)+.042*sin(t),.115*sin(t),.073*cos(t))
        hand('R',sx+.044+.11*open_hand,-.52+.335*open_hand,.09+.305*open_hand,
             .34+1.17*open_hand,.14+.28*open_hand,.79*open_hand)
        hand('L',-sx-.042-.05*point,-.52+.28*point,.09+.34*point,.34+1.11*point,-.31*point,-.66*point)
    elif name=='Listen':
        nod = pulse(p,.16,.24,.36)+.56*pulse(p,.35,.42,.53)
        pose['spine'] = rot(-.023-.024*nod,.034*sin(t))
        pose['head'] = rot(-.184*nod+.025*sin(t),.045*sin(t),-.076+.041*cos(t))
    return y, pose
