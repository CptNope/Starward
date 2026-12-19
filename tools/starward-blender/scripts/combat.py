"""Starward combat poses in Y-up game coordinates, keyed by rig.py."""
from math import pi, sin, sqrt
from mathutils import Matrix, Vector

# Durations in frames at 30 fps. Frame zero is the first sample.
GRIPS = {'Compact': (.41, .105, .15), 'Rifle': (.33, .232, .10), 'Heavy': (.29, .28, .135)}
FALLS = {'DeathBack': 30, 'DeathFront': 30, 'Down': 27}
ACTIONS = {'Aim'+g: 2 for g in GRIPS} | {'FireCompact': 5, 'FireRifle': 6, 'FireHeavy': 10,
           'ReloadMag': 42, 'ReloadCell': 48, 'Bash': 18, 'Hit': 10} | FALLS


def ease(p, start, end):
    x = max(0, min(1, (p-start)/(end-start)))
    return x*x*(3-2*x)


def pulse(p, a, b, c):
    return ease(p,a,b)-ease(p,b,c)


def rot(x=0, y=0, z=0):
    return Matrix.Rotation(y,4,'Y') @ Matrix.Rotation(x,4,'X') @ Matrix.Rotation(z,4,'Z')


def reach(pose, profile, side, target, orientation):
    # Solve elbow position using the actual lengths of this model's A-pose.
    # The wrist cancels both parent rotations to line up the gun's -Y axis.
    _, z, sx, sy, ex, ey, wx, wy, wz, _, _ = profile
    d = 1 if side=='R' else -1
    start = Vector((sx*d,sy,z))
    elbow = Vector((ex*d,ey,(z+wz)/2))
    upper = elbow-start
    lower = Vector((wx*d,wy,wz))-elbow
    line = Vector(target)-start
    axis = line.normalized()
    a, b = upper.length, lower.length
    distance = min(a+b-.002, max(abs(a-b)+.005, line.length))
    along = (a*a+distance*distance-b*b)/(2*distance)
    pole = Vector((.62*d,-1,.14))
    bend = (pole-axis*pole.dot(axis)).normalized()
    arm = axis*along+bend*sqrt(max(0,a*a-along*along))
    sh = upper.rotation_difference(arm).to_matrix().to_4x4()
    forearm = (sh @ lower).rotation_difference(axis*distance-arm).to_matrix().to_4x4() @ sh
    pose['sh'+side] = sh
    pose['el'+side] = sh.transposed() @ forearm
    pose['hand'+side] = forearm.transposed() @ orientation


def fall(name, p, pose, profile):
    # Buckle at the knees, tip, brace or roll, then settle after contact.
    front, down = name=='DeathFront', name=='Down'
    sign = -1 if front else 1
    buckle = pulse(p,.02,.43,.85)
    tip = ease(p,.18,.81)
    bounce = pulse(p,.80,.875,1)
    twist = sin(pi*p)
    angle = sign*(1.55*tip-.085*bounce+.09*twist)
    pose['hips'] = rot(angle,.18*twist, (.42 if down else .10)*tip)
    pose['spine'] = rot(-.39*buckle+.09*tip,.16*twist,-.09*tip)
    pose['head'] = rot(.18*twist-.14*tip,.46*tip)
    for s,d in [('L',-1),('R',1)]:
        fold = .97*buckle*(1+.21*d)
        rest = (.29 if down else .12)*(1+.55*d)*tip
        pose['hip'+s] = rot(.16*(1-tip)+fold+rest,.08*d*tip,d*.12*tip)
        pose['knee'+s] = rot(-.32*(1-tip)-1.67*fold-1.85*rest)
        pose['boot'+s] = rot(.16*(1-tip)+.62*fold+.12*tip)
        brace = .93*buckle if front else .32*twist
        pose['sh'+s] = rot(brace+.09*d*tip,0,d*(.57*tip+.26*twist-profile[-1]))
        pose['el'+s] = rot(.65*(1-tip)+.21*tip+(.67*tip if down and d<0 else 0))
        pose['hand'+s] = rot(-.12,0,d*.16*tip)
    return .998-.38*buckle-.68*tip, pose


def combat(name, p, profile, pose):
    if name in FALLS:
        return fall(name,p,pose,profile)
    if name=='Hit':
        # Relative to the live torso, including unarmed residents.
        k = pulse(p,0,.22,1)
        pose['spine'] = rot(.23*k,-.15*k,.13*k)
        pose['head'] = rot(.24*k,.21*k,-.12*k)
        return .998, pose
    style = name.removeprefix('Aim').removeprefix('Fire')
    depth, support, drop = GRIPS.get(style, GRIPS['Rifle'])
    _, z, sx, sy = profile[:4]
    kick = pulse(p,0,.21,1)*{'Compact':.67,'Rifle':.42,'Heavy':1}.get(style,0) if name.startswith('Fire') else 0
    reload = name.startswith('Reload')
    cell = name=='ReloadCell'
    tilt = pulse(p,0,.26,.96) if reload else 0
    reach_belt = pulse(p,.12,.43,.69) if reload else 0
    lock = pulse(p,.61,.7,.84) if reload else 0
    wind = pulse(p,0,.23,.45) if name=='Bash' else 0
    strike = pulse(p,.23,8/18,.94) if name=='Bash' else 0
    pose['spine'] = rot(-.045+.09*kick-.23*strike, -.13-.29*wind+.43*strike,.07*tilt)
    pose['head'] = rot(.035+.05*kick-.26*tilt,.12+.18*wind-.36*strike)
    socket = Vector((sx*.52-.1*tilt, sy-drop-.18*tilt+.055*kick+.05*strike,
                     z-depth+.13*kick+.095*wind-.24*strike+.095*tilt))
    grip = rot(pi/2+.045+.28*kick+(.26 if cell else -.31)*tilt+.09*lock,
               .13-.51*wind+.19*strike, (.74 if cell else -.38)*tilt)
    reach(pose, profile, 'R', socket, grip)
    # Free the support hand, reach to belt, seat a magazine or twist a cell.
    left = socket + grip @ Vector((-.074,-support,.018))
    left.lerp(Vector((-.32,1.04,z-.15)),reach_belt)
    left.y += .09*lock
    left.z += .15*tilt
    reach(pose, profile, 'L', left, rot(1.33-1.68*reach_belt,-.41,.47*tilt))
    return .998, pose
