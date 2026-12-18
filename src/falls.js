import * as THREE from 'three';
import { sampleWild } from './wildlife.js';
import { samplePose } from './combat.js';

const smooth = THREE.MathUtils.smoothstep;
const box = new THREE.Box3();

// Store only visual state. Gameplay can remove the target immediately, even
// if its final pose remains visible for several seconds.
export function startFall(mesh, clip) {
  const u = mesh.userData;
  const bones = u.motion ? mesh.getObjectByProperty('isSkinnedMesh',true).skeleton.bones : [];
  const initial = bones.map(b => [b,b.quaternion.clone(),b.position.clone()]);
  const duration = u.wild?.actions.Death.getClip().duration || u.motion?.combat[clip].duration || .95;
  const start = u.body || u.hips;
  return { mesh, clip, duration, initial, age:0, start:start.position.clone(), rotation:start.rotation.clone() };
}

export function fallPose(f, dt) {
  const { mesh, clip, initial } = f, u = mesh.userData;
  f.age += dt;
  const p = Math.min(1, f.age/f.duration);
  if (u.wild) return sampleWild(u.wild,'Death',p,p===1 ? 0 : dt);
  if (u.gun) u.gun.visible = p < .23;
  if (u.motion) {
    const weight = smooth(p,0,.19);
    for (const [b,q,pos] of initial) { b.quaternion.copy(q); b.position.copy(pos); }
    samplePose(u,clip,p,weight);
  } else {
    const root = u.body || u.hips;
    const front = clip === 'DeathFront';
    const tilt = smooth(p,.1,.84)-.06*Math.sin(Math.PI*smooth(p,.84,1));
    root.position.copy(f.start);
    root.rotation.copy(f.rotation);
    if (u.body) {
      // Flyers fold their wings, walkers buckle, hovering bodies drop.
      const flying = u.plan==='flyer' || u.plan==='floater';
      root.rotation.z += (flying ? .47 : 1.37)*tilt;
      root.rotation.x += (flying ? .58 : .16)*tilt;
      for (const leg of u.legs) if (leg.knee) leg.knee.rotation.x = -1.28*tilt;
      if (u.plan==='flyer') for (const l of u.limbs) l.g.rotation.z = l.side*(.12+1.3*tilt);
    } else {
      root.rotation.x += (front ? -1 : 1)*1.54*tilt;
      u.shL.rotation.x = u.shR.rotation.x = .55*(1-p);
      if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = -1.17*Math.sin(p*Math.PI);
    }
    // Retain terrain height on the actor root for loot, rescue and targeting.
    mesh.updateMatrixWorld(true);
    const floor = box.setFromObject(mesh,true).min.y;
    if (Number.isFinite(floor)) root.position.y += (mesh.position.y-floor)*smooth(p,0,.77)/mesh.scale.y;
  }
}

export function resetFall(f) {
  const u = f.mesh.userData;
  for (const [b,q,pos] of f.initial) { b.quaternion.copy(q); b.position.copy(pos); }
  if (!u.motion) { u.hips.rotation.copy(f.rotation); u.hips.position.copy(f.start); }
  if (u.gun) u.gun.visible = true;
  u.pose.hit = u.pose.shot = u.pose.kick = 0;
}
