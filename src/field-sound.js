import { Vector3 } from 'three';

export function direction(from,to,yaw) {
  const dx=to.x-from.x,dz=to.z-from.z;
  return Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw));
}

const probe=new Vector3();
// Sample only for audible events, never for every enemy or projectile each frame.
// Leave both ends clear of the shooter's body and the impact surface.
export function spatial(m,point,range,height=0) {
  const from=m.me.pos, angle=direction(from,point,m.yaw);
  const x=point.x-from.x, z=point.z-from.z, y=point.y+height-from.y-1.45;
  const distance=Math.hypot(x,y,z);
  if (distance>=range) return null;
  const steps=Math.min(72,Math.ceil(distance/.44));
  let blocked=false;
  for (let i=1;i<steps;i++) {
    const t=i/steps;
    if (m.env.blocksShot(probe.set(from.x+t*x,from.y+1.45+t*y,from.z+t*z))) {
      blocked=true;
      break;
    }
  }
  const near=1-distance/range, front=.5+.5*Math.cos(angle);
  return {
    blocked, pan:.92*Math.sin(angle),
    gain:near*(blocked ? .38 : 1),
    cutoff:blocked ? 880 : (3500+12500*near)*(.52+.48*front),
  };
}

// Use the camera's right axis so banking the ship also rotates the stereo image.
const delta=new Vector3();
export function shipSound(m,point,range) {
  delta.subVectors(point,m.player.pos);
  const d=delta.length();
  if (d>=range) return null;
  const q=m.camera.quaternion;
  const pan=d ? delta.normalize().applyQuaternion(q.clone().invert()).x : 0;
  const gain=(1-d/range)/(1+d/390);
  return {pan:pan*.94,gain,cutoff:m.seated ? 2300 : 4100+11000*gain};
}

export function terrainUnderfoot(env,p) {
  if (env.type==='cavern') return 'barren';
  if (env.type!=='ground' || Math.hypot(p.x-env.pad.x,p.z-env.pad.z)<15 ||
    env.sheltered?.(p) || env.towns.some(t=>Math.hypot(t.center.x-p.x,t.center.z-p.z)<19)) return 'metal';
  if (env.biome.water && p.y<env.waterY) return 'splash';
  return env.biome.id;
}

// Only gameplay actions reach the SFX bus. Detection stays independent of
// output settings, decoding and the listener's position.
export function actionSound(m,id,pos,gain,range,rate=1,height=1) {
  const audio=m.game.audio;
  if (!audio?.vol || !audio.ambience) return;
  const mix=spatial(m,pos,range,height);
  if (!mix) return;
  const player=audio.ambience, level=gain*mix.gain;
  const shot=player.start(id,{...mix,gain:level,rate,effect:true});
  if (!shot) {
    // A missing or still loading bank must not hide a gameplay tell.
    const [hz,end]=fallback[id];
    audio.voice(hz,end,.23,level*.24,'triangle',mix.pan);
    return;
  }
  shot.follow=pos;
  shot.source={gain,range,height};
  if (id==='crystalBreak') audio.voice(2100*rate,1760*rate,.26,.045*level,'sine',mix.pan,.23);
  return ()=>{
    if (player.shots.delete(shot)) player.fade(shot,.045);
  };
}
const fallback={
  oreBreak:[310,70], crystalBreak:[1860,1320], caseLatch:[720,265], vaultSeal:[410,93],
  radioCall:[550,1045], decoyBurst:[930,372], relayDown:[430,142], suitCatch:[160,53],
  lanceCharge:[420,1260],
};

// Select a single nearby moving guard per frame. Keep the rhythm tied to
// planted feet on rigs and to accepted travel on the simplified models.
export function guardStride(m,a,metres,previous) {
  if (!a.squad || !metres || a.stationary || !m.game.audio?.vol) return;
  const phase=a.mesh.userData.motion?.phase;
  if (phase!=null && previous!=null) {
    if ((phase<.5)===(previous<.5)) return;
  } else {
    a.paces=(a.paces||0)+metres;
    if (a.paces<1.75) return;
    a.paces%=1.75;
  }
  const d=m.me.pos.distanceToSquared(a.pos);
  if (d<18*18 && (!m.nearStep || d<m.nearStep.distance)) m.nearStep={a,distance:d};
}

export function guardStep(m) {
  if (!m.nearStep) return;
  const {a}=m.nearStep;
  m.nearStep=null;
  if (!a.alive || m.time<(m.nextGuardStep||0)) return;
  const mix=spatial(m,a.pos,18,.18);
  if (!mix) return;
  a.steps=(a.steps||0)+1;
  m.game.audio.step(terrainUnderfoot(m.env,a.pos),.65*mix.gain,a.steps,mix);
  m.nextGuardStep=m.time+.12;
}

export function creatureSound(m,a,event) {
  const audio=m.game?.audio, plan=a.mesh.userData.plan;
  if (!audio?.ambience || !audio.vol || !plan || (event==='Call' && !audio.ambience.level)) return;
  const call=event==='Call', swipe=event==='Swipe', down=event==='Down';
  const id=swipe ? 'swipe' : plan+(down ? 'Hurt' : event);
  const range=call ? 270 : swipe ? 14 : a.alpha ? 85 : 72;
  const height=a.height*.55;
  const mix=spatial(m,a.pos,range,height);
  if (!mix) return;
  // Each animal has a stable pitch. An alpha is deeper and carries farther.
  const pitch=(a.alpha ? .81 : 1)*(.96+.045*Math.sin(a.home.x+2*a.home.z));
  const rate=pitch*(down ? .71 : event==='Hurt' ? 1.26 : 1);
  const gain=(a.alpha ? 1.18 : 1)*(call ? .29 : swipe ? .25 : down ? .54 : .37);
  if (event==='Hurt' && m.time<(a.nextYelp||0)) return;
  if (call) {
    mix.cutoff=Math.min(mix.cutoff,3400);
    if (m.env.sheltered(m.me.pos)) { mix.gain*=.36; mix.cutoff=720; }
  } else if (!audio.throttle('animal-'+event,swipe ? 105 : 165)) return;
  if (event==='Hurt') a.nextYelp=m.time+1.1;
  const player=audio.ambience;
  if (!swipe && a.vocal) player.fade(a.vocal,.07);
  const voice=player.start(id,{...mix,gain:gain*mix.gain,rate,effect:!call});
  if (!voice || swipe) return;
  a.vocal=voice;
  voice.follow=a.pos;
  voice.src.addEventListener('ended',()=>{ if(a.vocal===voice) a.vocal=null; },{once:true});
}

// Callers come from this planet's actual population. Keep their timing off
// the simulation RNG and avoid back-to-back repeats when other packs are near.
export function distantWildlife(m) {
  if (m.kind!=='ground' || !m.game.audio.ambience?.level || m.intro || m.time<(m.nextCall??3)) return;
  const seed=m.env.planet.seed>>>0;
  const index=m.callIndex || 0;
  m.nextCall=m.time+2;
  if (m.time-m.me.lastHit<5 || m.actors.some(a=>a.target===m.me && a.alive)) return;
  const packs=new Map();
  for (const a of m.actors) {
    if (!a.alive || a.kind!=='creature' || a.target || a.strike || a.vocal) continue;
    const d=m.me.pos.distanceTo(a.pos);
    if (d<24 || d>235) continue;
    const key=a.pack??a.seed;
    if (!packs.has(key) || a.alpha) packs.set(key,a);
  }
  if (!packs.size) return;
  if (packs.size>1) packs.delete(m.lastPack);
  const [pack,a]=[...packs][(seed+index)%packs.size];
  m.callIndex=index+1;
  m.lastPack=pack;
  m.nextCall=m.time+9+4*(1+Math.sin(seed+index*2.4));
  creatureSound(m,a,'Call');
}

// Test the closest point on the segment *after* the collision trace clips
// its end. A round stopped by cover before it reaches you cannot whistle past.
const segment=new Vector3(), closest=new Vector3();
export function flyby(m,p) {
  if (p.passed || p.owner?.team!=='h' || p.aoe || p.missile) return;
  const ear=m.meProxy.pos;
  segment.subVectors(p.pos,p.prev);
  const t=closest.subVectors(ear,p.prev).dot(segment)/segment.lengthSq();
  if (!(t>0 && t<=1)) return;
  closest.copy(p.prev).addScaledVector(segment,t);
  const d=ear.distanceTo(closest);
  if (d<=m.meProxy.radius || d>=3.2) return;
  p.passed=true;
  const audio=m.game.audio;
  const mix=spatial(m,closest,3.2);
  if (mix && !mix.blocked && audio.throttle('flyby',170)) {
    audio.ambience?.start('whizz',{...mix,gain:.44*mix.gain,effect:true});
  }
}
