import { Vector3 } from 'three';
import { actionSound } from './field-sound.js';
import { bashTarget } from './combat.js';
import { gap, visible } from './squad-path.js';

const eye=a=>a.pos.clone().setY(a.pos.y+a.height*.68);
const halfAngle=a=>a.squad.engaged?1.19:.87;
const range=a=>a.reserve?Math.min(10,a.aggro):a.aggro*(a.squad.engaged?1.16:1);

const sightRange=(a,sneak)=>range(a)*(sneak && !a.squad.seen ? .76 : 1);

function facing(a,p,d) {
  const yaw=a.mesh.rotation.y;
  return -((p.x-a.pos.x)*Math.sin(yaw)+(p.z-a.pos.z)*Math.cos(yaw))/Math.max(.001,d);
}

export function sees(env,a,p,sneak=false) {
  const d=gap(a.pos,p);
  const reach=sightRange(a,sneak);
  if (d>reach || (d>.25 && facing(a,p,d)<Math.cos(halfAngle(a)))) return false;
  return visible(env,eye(a),p);
}

// Integrate only the time spent in sight. A squad pursues a sound without
// learning the player's identity or position behind cover.
export function detectPlayer(m,a,dt) {
  const p=m.me.pos.clone();
  p.y+=m.sneaking?1.04:1.48;
  const seen=m.me.alive && sees(m.env,a,p,m.sneaking);
  const previous=a.suspicion||0;
  if (!seen) {
    a.suspicion=Math.max(0,previous-dt*.76);
    return false;
  }
  const near=gap(a.pos,p)<3.2;
  const rate=(m.sneaking ? .65 : m.sprinting ? 4 : 2.35)*(a.squad.engaged?1.55:1);
  a.suspicion=near || (a.squad.focus===m.me && a.squad.seen) ? 1 : Math.min(1,previous+dt*rate);
  return a.suspicion>=1;
}

export const muffledRange=radius=>radius*.38;

export function canHear(env,a,pos,radius,from=a.pos) {
  const distance=from.distanceTo(pos);
  if (distance>radius) return false;
  if (distance<=muffledRange(radius)) return true;
  return visible(env,from.clone().setY(from.y+a.height*.68),pos.clone().setY(pos.y+1));
}

// A sound carries a snapshot, never a reference to a moving actor. Walls
// attenuate its reach. Hearing is independent of the player's audio settings.
export function noise(m,pos,radius,local=true,decoy=null) {
  if (!m.squads?.length) return;
  if (local && (!(m.noisePulse?.until>m.time) || radius>=m.noisePulse.radius))
    m.noisePulse={until:m.time+.64,radius};
  for (const s of m.squads) {
    if (s.seen || s.report || radius<(s.heard?.radius||0)) continue;
    let listener=null,best=Infinity;
    for (const a of s.members) {
      if (!a.alive || !canHear(m.env,a,pos,radius)) continue;
      // Prefer the nearest mobile patrol over a reserve or fixed sentry.
      const cost=a.pos.distanceTo(pos)+(a.stationary || a.lance ? 2*radius : a.reserve ? radius : 0);
      if (cost<best) { listener=a; best=cost; }
      if (!decoy) break;
    }
    if (!listener) continue;
    s.heard={point:pos.clone(),radius,listener,decoy};
    if (decoy) s.nextScan=m.time;
  }
}

export function silentTarget(m) {
  if (!m.sneaking || !m.me.onGround || m.reloading || !m.heldWeapon) return null;
  const a=bashTarget(m);
  if (!a?.squad || a.boss || a.lance || a.target || a.squad.seen || a.suspicion>=.5) return null;
  const d=gap(a.pos,m.me.pos);
  return d>.25 && facing(a,m.me.pos,d)<-.52 ? a : null;
}

export function takedown(m,a) {
  // Recheck reach, facing, awareness and obstruction on the contact frame.
  if (!a || silentTarget(m)!==a) return false;
  let witnessed=false;
  for (const s of m.squads) {
    for (const guard of s.members) {
      if (guard===a || !guard.alive || !sees(m.env,guard,eye(a))) continue;
      s.report=a.pos.clone();
      s.nextScan=m.time;
      guard.reserve=false;
      witnessed=true;
      break;
    }
  }
  a.hp=0;
  m.actorDown(a,{owner:m.meProxy});
  actionSound(m,'suitCatch',a.pos,.31,7,1.13);
  m.enemySignal={text:witnessed?'Takedown witnessed':'Silent takedown',until:m.time+1.7};
  return true;
}

export function awareness(m) {
  let level=0,alert=false,search=false,nearby=false;
  for (const s of m.squads) {
    for (const a of s.members) if (a.alive && gap(a.pos,m.me.pos)<65) {
      nearby=true;
      level=Math.max(level,a.suspicion||0);
      if (a.target===m.me) alert=true;
      if (s.engaged && !s.seen) search=true;
    }
  }
  if (!m.sneaking && !nearby) return null;
  const radius=m.noisePulse?.until>m.time?m.noisePulse.radius:0;
  const label=alert?'Detected':level>0?'Suspicious':search?'Searching':m.sneaking?'Sneaking':radius>=9?'Audible':'';
  if (!label) return null;
  return {label,level,radius,color:alert?'#ff8871':level || search?'#ffcb71':'#75ebd8'};
}

// Approximate the visible footprint on the radar. Rays use the same facing,
// reach and solid cover as detection. Cache them between squad scans.
const ray=new Vector3();
export function visionFan(m,a) {
  const angle=halfAngle(a),yaw=a.mesh.rotation.y;
  const reach=sightRange(a,true);
  if (a.fan && m.time<a.fan.until && Math.abs(yaw-a.fan.yaw)<.23 && reach===a.fan.reach) return a.fan;
  const origin=eye(a),points=[];
  for (let i=0;i<=14;i++) {
    const heading=yaw+angle*(i/7-1),x=-Math.sin(heading),z=-Math.cos(heading);
    let d=0;
    for (let t=.55;t<reach;t+=.55) {
      ray.set(origin.x+t*x,origin.y,origin.z+t*z);
      if (m.env.blocksShot(ray)) break;
      d=t;
    }
    points.push([d*x,d*z]);
  }
  return a.fan={points,yaw,reach,until:m.time+.23};
}
