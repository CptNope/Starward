"""A two-hand mantle. The game moves the actor and fits both wrists to the rim."""
from combat import ease, pulse, reach, rot

TRAVERSAL = {'Mantle': 36}


def mantle(p, profile, pose):
    # Load the legs before pushing off. The left foot clears the lip first,
    # then the trailing foot swings under the pelvis as the hands release.
    load = pulse(p, 0, .19, .38)
    press = pulse(p, .16, .51, .84)
    step = pulse(p, .39, .68, 1)
    crouch = .17*load + .18*press + .17*step
    lean = .18*load + .72*press + .39*step
    pose['spine'] = rot(-lean, -.12*step, .09*step)
    pose['head'] = rot(lean*.83, .08*step)
    for side,d in (('L',-1),('R',1)):
        lift = (pulse(p,.29,.55,.83) if d<0 else pulse(p,.51,.73,.97))
        drive = (.57*pulse(p,.45,.63,.88)-.11*press if d<0 else -.58*press)
        bend = .60*load + .64*step + .39*press + 1.52*lift
        pose['hip'+side] = rot(.16+.53*bend+drive,0,.13*d*lift)
        pose['knee'+side] = rot(-.33-bend)
        pose['boot'+side] = rot(.17+.47*bend-drive-.39*lift)
        # The reference rail is 1.35 units high. Account for the back moving
        # forward over it. Runtime IK handles the actual edge and species size.
        hold = pulse(p, .01 if d<0 else .04, .18, .69 if d<0 else .75)
        hold = max(hold, ease(p,.05,.2)*(1-ease(p,.44 if d<0 else .5,.72)))
        target = (.32*d, 1.48+crouch-.47*press, -.50-.27*press)
        reach(pose,profile,side,target,rot(1.49))
        for joint,rest in (('sh',rot(-.17,0,-d*(profile[-1]-.067))),
                           ('el',rot(.24)),('hand',rot(-.07,0,d*profile[-1]))):
            key = joint+side
            pose[key] = rest.to_quaternion().slerp(pose[key].to_quaternion(),hold).to_matrix().to_4x4()
    return .998-crouch, pose
