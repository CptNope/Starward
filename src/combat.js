import * as THREE from 'three';

// The nine personal weapons share three grip widths and two reload motions.
export function handling(item) {
  const name = item?.base;
  if (['Sidearm','SMG','Ion Blaster'].includes(name)) return 'Compact';
  if (['Longrifle','Scattergun','Plasma Caster','Grenade Launcher'].includes(name)) return 'Heavy';
  return 'Rifle';
}

export const cellWeapon = item => ['Beam Carbine','Ion Blaster','Plasma Caster','Command Lance'].includes(item?.base);
export const combatClips = ['AimCompact','AimRifle','AimHeavy','FireCompact','FireRifle','FireHeavy',
  'ReloadMag','ReloadCell','Bash','Hit','DeathBack','DeathFront','Down'];

const q = new THREE.Quaternion(), pitchAxis = new THREE.Vector3(1,0,0);
const smooth = THREE.MathUtils.smoothstep;
export const pulse = (t,a,b,c) => smooth(t,a,b)-smooth(t,b,c);

// Sample only the joints exported for this action. Keep movement, events and
// ammunition authoritative even when an actor still has its procedural body.
export function samplePose(u, name, progress, weight = 1, additive = false) {
  const m = u.motion;
  const clip = m.combat[name] || m.life[name] || m.traversal[name];
  const tracks = m.samples[name] ??= clip.tracks.map(track => {
    const [id,key] = track.name.split('.');
    return { target:u[id][key], key, curve:track.createInterpolant() };
  });
  for (const {target,key,curve} of tracks) {
    const values = curve.evaluate(progress * clip.duration);
    if (key === 'position') target.lerp(v.fromArray(values), weight);
    else if (additive) target.multiply(q.fromArray(values));
    else target.slerp(q.fromArray(values), weight);
  }
}

export function react(mesh) {
  const p = mesh.userData.pose;
  if (p && !(p.hit > .18)) p.hit = .333;
}

export function combatPose(u, dt, { weapon, kick = 0, pitch = 0, reload = 0, bash = 0 }) {
  const p = u.pose, style = handling(weapon);
  if (p.grip !== style) {
    p.previous = p.grip;
    p.grip = style;
    p.swap = p.previous ? 1 : 0;
    p.shot = 0;
  }
  p.swap = Math.max(0,p.swap-dt*6);
  const fire = 'Fire'+style;
  const duration = u.motion?.combat[fire].duration || .2;
  p.shot = kick ? Math.max(0,duration-dt*.5) : Math.max(0,p.shot-dt);
  p.hit = Math.max(0,(p.hit || 0)-dt);
  const loading = pulse(reload,0,.15,.99);
  const strike = pulse(bash,0,8/18,1);
  if (u.motion) {
    if (u.gun && p.aim > .001) {
      const a = p.aim;
      if (p.swap) samplePose(u,'Aim'+p.previous,0,a);
      samplePose(u,p.shot ? fire : 'Aim'+style,1-p.shot/duration,p.swap ? 1-p.swap : a);
      u.spine.quaternion.premultiply(q.setFromAxisAngle(pitchAxis,pitch*a*.52));
      for (const sh of [u.shL,u.shR]) sh.quaternion.premultiply(q.setFromAxisAngle(pitchAxis,pitch*a*.48));
      if (reload) samplePose(u,cellWeapon(weapon)?'ReloadCell':'ReloadMag',reload,
        smooth(reload,0,.1)*(1-smooth(reload,.87,1)));
      if (bash) samplePose(u,'Bash',bash,smooth(bash,0,.16)*(1-smooth(bash,.79,1)));
    }
    if (p.hit) samplePose(u,'Hit',1-p.hit/.333,1,true);
  } else {
    u.shR.rotation.x -= .61*loading + .58*pulse(bash,0,.23,.45);
    u.shL.rotation.x -= 1.48*pulse(reload,.1,.42,.72);
    u.spine.rotation.y += .69*strike;
    u.spine.rotation.x -= .23*strike;
    u.spine.rotation.x += .22*pulse(1-p.hit/.333,0,.22,1);
  }
  if(p.hit && p.side)u.spine.rotation.z+=p.side*.21*pulse(1-p.hit/.333,0,.23,1);
}

export const bashDuration = .6;
export const bashImpact = 8/30;
const v = new THREE.Vector3();

// Resolve at contact, not on button-down. Restrict to a single hostile in
// front of the player and check the same solid cover used by projectiles.
export function bashTarget(mode) {
  const pos = mode.me.pos, sin = Math.sin(mode.yaw), cos = Math.cos(mode.yaw);
  const start = pos.clone(); start.y += 1.28;
  let nearest = Infinity, victim = null;
  for (const a of mode.actors) {
    if (!a.alive || a.team !== 'h' || a.companion) continue;
    const end = a.center.clone();
    const x = end.x-start.x, z = end.z-start.z;
    const distance = Math.hypot(x,z);
    const reach = Math.min(1.2,a.radius);
    if (distance > 1.58+reach || distance >= nearest || Math.abs(end.y-start.y) > 1.2+reach ||
        -(sin*x+cos*z) < .61*distance) continue;
    let blocked = false;
    const steps = Math.ceil(start.distanceTo(end)/.1);
    for (let i=1; i<=steps; i++) if (mode.env.blocksShot(v.lerpVectors(start,end,i/steps))) {
      blocked = true; break;
    }
    if (!blocked) { nearest = distance; victim = a; }
  }
  return victim;
}

// Hands and weapon are a separate camera-space assembly in first person.
export function viewCombat(mode, gun, item) {
  const reload = mode.reloadPhase || 0, bash = mode.bashPhase || 0;
  const load = pulse(reload,0,.31,.97), seat = pulse(reload,.6,.71,.81);
  const pull = pulse(bash,0,.21,.44), thrust = pulse(bash,.21,8/18,1);
  const recoil = mode.gunKick*({ Compact:.72, Rifle:1, Heavy:1.65 }[handling(item)]);
  gun.position.x += -.11*load+.079*pull-.155*thrust;
  gun.position.y += -.082*load+.048*seat+.068*thrust;
  gun.position.z += .046*recoil+.105*load+.092*pull-.24*thrust;
  gun.rotation.set(.106*recoil-.43*load+.14*seat+.13*thrust,.05-.42*pull+.46*thrust,
    (cellWeapon(item) ? .8 : -.6)*load+.43*thrust);
}

// Per-actor magazines stay out of the shared inventory and save data.
export function magazine(actor, weapon, dt) {
  actor.rounds ??= weapon.mag;
  if (actor.rounds > 0) return 0;
  actor.reload = Math.max(0,(actor.reload || weapon.reload)-dt);
  if (actor.reload) return 1-actor.reload/weapon.reload;
  actor.rounds = weapon.mag;
  return 0;
}
