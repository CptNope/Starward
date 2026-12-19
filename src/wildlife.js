import * as THREE from 'three';
import { creatureSound } from './field-sound.js';

export const contact = .4; // Blender frame 13 at 30 fps
const attackSeconds = 1;
const air = plan => plan==='flyer' || plan==='floater';
export function wildlifeClips(plan) {
  const names = ['Idle','Walk','Hunt',plan==='golem'?'Guard':'Feed','Attack','Hit','Death'];
  if (plan==='flyer') names.push('Glide');
  return names;
}

export function wildAnimator(model, animations) {
  const mixer = new THREE.AnimationMixer(model), actions = {};
  for (const clip of animations) {
    const a = mixer.clipAction(clip);
    a.paused = true;
    a.weight = clip.name==='Idle' ? 1 : 0;
    a.setLoop(THREE.LoopOnce,1);
    actions[clip.name] = a.play();
  }
  return { mixer, actions };
}

export function sampleWild(rig, name, time, dt=0) {
  const blend = dt ? 1-Math.exp(-dt*(name==='Hit' || name==='Attack' ? 27 : 11)) : 1;
  for (const key in rig.actions) {
    const a = rig.actions[key];
    const goal = key===name ? 1 : 0;
    a.weight += (goal-a.weight)*blend;
    if (Math.abs(goal-a.weight)<.0001) a.weight = goal;
    if (goal) a.time = time*a.getClip().duration;
  }
  rig.mixer.update(0);
}

// Idle animals alternate feeding and surveying with short patrols. Keep
// decisions independent of the model download and quality preset.
export function patrol(a, dt) {
  a.wanderT -= dt;
  if (a.wanderT<=0) {
    const seed = a.seed*.001 + a.home.x*1.72 + a.home.z*.53;
    a.routine = a.routine===undefined ? Math.abs(Math.floor(seed)%3) : (a.routine+1)%3;
    a.wanderT = [4.3,3,2.8][a.routine] + .7*Math.sin(seed);
    if (a.routine===0) {
      a.lap = (a.lap || 0)+1;
      const angle = seed + a.lap*2.4;
      a.wanderTo.copy(a.home);
      a.wanderTo.x += 6*Math.cos(angle);
      a.wanderTo.z += 6*Math.sin(angle);
    }
  }
  a.feeding = a.routine===1;
  return a.routine===0 && !a.stationary && Math.hypot(a.wanderTo.x-a.pos.x,a.wanderTo.z-a.pos.z)>.8 ? a.wanderTo : null;
}

const aim = new THREE.Vector3(), probe = new THREE.Vector3();
function canStrike(a, target, env) {
  const {x,y,z} = a.pos, dx = target.pos.x-x, dz = target.pos.z-z;
  if (!target.alive || a.pos.distanceTo(target.pos)>a.radius+1.6 ||
      -(Math.sin(a.mesh.rotation.y)*dx+Math.cos(a.mesh.rotation.y)*dz)<.45*Math.hypot(dx,dz)) return false;
  aim.copy(target.pos); aim.y += (target.height || 2.3)*.52;
  const start = probe.set(x,y+a.height*.52,z);
  const steps = Math.ceil(start.distanceTo(aim)/.12);
  for (let i=1; i<steps; i++) {
    probe.set(x,y+a.height*.52,z).lerp(aim,i/steps);
    if (env.blocksShot(probe)) return false;
  }
  return true;
}

// Lock the attack heading during the tell. A miss still completes recovery.
// Damage is tied to crossing contact exactly once, never to a render callback.
export function hunt(mode, a, target, dt) {
  if (a.strike && a.strike.target!==target) {
    a.strike = null;
    a.cool = .35;
  }
  if (!target) return patrol(a,dt);
  a.feeding = false;
  if (!a.strike) {
    const dx = target.pos.x-a.pos.x, dz = target.pos.z-a.pos.z;
    const yaw = Math.atan2(-dx,-dz), delta = yaw-a.mesh.rotation.y;
    a.mesh.rotation.y += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-14*dt));
    a.cool -= dt;
    if (a.pos.distanceTo(target.pos)>a.radius+1.6) return target.pos;
    if (a.cool>0 || !canStrike(a,target,mode.env)) return null;
    a.strike = {target, elapsed:0};
  }
  const swing = a.strike;
  const prev = swing.elapsed;
  swing.elapsed += dt;
  const crossing=prev<contact && swing.elapsed>=contact;
  if (crossing) creatureSound(mode,a,'Swipe');
  if (crossing && canStrike(a,target,mode.env)) {
    const damage = a.bite || 6+a.level*3.2;
    if (target.isPlayer) mode.playerHit(damage,'kinetic',{owner:a});
    else target.hit(damage,'kinetic',{owner:a});
  }
  if (swing.elapsed>=attackSeconds) a.strike=null;
  return null;
}

export function wildState(u, dt, {speed=0, hunting=false, feeding=false, strike=null, lunge=0}) {
  const p = u.pose;
  u.t += dt;
  // Integrate cadence to keep wings and feet in phase across speed changes.
  const flight = air(u.plan);
  const pace = flight ? (u.plan==='flyer' ? 1.12 : .48)+Math.min(speed*.075,.7)
    : Math.min(2.95,speed/(u.s*(hunting ? 2.12 : 1.43)));
  p.phase = (p.phase+dt*pace)%1;
  p.hit = Math.max(0,p.hit-dt);
  if (lunge) p.preview = contact;
  else if (p.preview!==undefined) {
    p.preview += dt;
    if (p.preview>=1) delete p.preview;
  }
  const attack = strike?.elapsed ?? p.preview;
  const glide = u.plan==='flyer' && speed>.05 && !hunting && u.t%3.4>1.98;
  const name = attack!==undefined ? 'Attack' : p.hit ? 'Hit' : glide ? 'Glide' :
    speed>.05 ? hunting ? 'Hunt' : 'Walk' : feeding ? u.plan==='golem'?'Guard':'Feed' : 'Idle';
  if (p.action!==name) { p.action=name; p.elapsed=0; }
  p.elapsed += dt;
  const time = name==='Attack' ? attack : name==='Hit' ? 1-p.hit/.333 :
    name==='Feed' || name==='Guard' ? (p.elapsed/3)%1 :
    name==='Idle' && !flight ? (u.t/2.8)%1 : p.phase;
  p.progress = time;
  if (u.wild) sampleWild(u.wild,name,time,dt);
}
