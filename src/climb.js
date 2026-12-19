import * as THREE from 'three';

const { smoothstep:ease }=THREE.MathUtils;
const probe=new THREE.Vector3();
export const climbDuration=36/30;

// Only marked box tops provide a foothold. Keep the planet height sampler
// unchanged for AI paths, spawns, terrain generation and projectile tests.
export function support(env, pos) {
  for (const b of env.ledges || []) {
    if (pos.y>=b.top-.001 && pos.x>=b.minX && pos.x<=b.maxX && pos.z>=b.minZ && pos.z<=b.maxZ) return b;
  }
  return null;
}

export function edgeAt(env,pos,yaw) {
  if (!env.ledges) return null;
  const fx=-Math.sin(yaw), fz=-Math.cos(yaw);
  const alongX=Math.abs(fx)>Math.abs(fz);
  const dir=Math.sign(alongX ? fx : fz);
  if (Math.max(Math.abs(fx),Math.abs(fz))<.86) return null;
  for (const box of env.ledges) {
    const rise=box.top-pos.y;
    if (rise<.85 || rise>1.65) continue;
    const edge=alongX ? dir>0?box.minX:box.maxX : dir>0?box.minZ:box.maxZ;
    const distance=dir*(edge-(alongX?pos.x:pos.z));
    const cross=alongX?pos.z:pos.x;
    if (distance<.49 || distance>.94 || cross<(alongX?box.minZ:box.minX)+.62 ||
        cross>(alongX?box.maxZ:box.maxX)-.62) continue;
    const forward=new THREE.Vector3(alongX?dir:0,0,alongX?0:dir);
    const right=new THREE.Vector3(-forward.z,0,forward.x);
    const rim=pos.clone().addScaledVector(forward,distance);
    rim.y=box.top;
    const end=rim.clone().addScaledVector(forward,.82);
    let clear=true;
    for (const z of [-.45,.1,.75,1.22]) for (const x of [-.44,0,.44]) {
      probe.copy(rim).addScaledVector(forward,z).addScaledVector(right,x);
      for (const y of [.06,.54,1.04,1.54,2.08,2.47]) {
        probe.y=rim.y+y;
        if (env.blocksShot(probe)) clear=false;
      }
    }
    if (!clear) continue;
    const grip=d=>rim.clone().addScaledVector(right,d*.33).addScaledVector(forward,.025).setY(box.top+.125);
    return {start:pos.clone(),end,rim,forward,L:grip(-1),R:grip(1),box,
      yaw:Math.atan2(-forward.x,-forward.z),progress:0};
  }
  return null;
}

export function climbPosition(pos,c,t) {
  c.progress=Math.min(1,t);
  const approach=ease(t,0,.21), pull=ease(t,.48,.69), step=ease(t,.57,.96);
  const gap=Math.hypot(c.start.x-c.rim.x,c.start.z-c.rim.z);
  pos.copy(c.start).addScaledVector(c.forward,(gap-.65)*approach+.40*pull+1.07*step);
  pos.y=c.start.y+(c.end.y-c.start.y)*ease(t,.24,.68)
    +.092*ease(t,0,.16)*(1-ease(t,.24,.35))-.125*Math.sin(Math.PI*ease(t,.55,.88));
  if (t>=1) pos.copy(c.end);
}
