import { noise } from './stealth.js';
import { direction, spatial, terrainUnderfoot } from './field-sound.js';
export { direction };
import * as T from 'three';
import { DAMAGE_TYPES } from './data.js';

// Camera impulse in radians, recovery rate, sound weight and focused FOV.
// Rate of fire, base spread and magazine timing still come from the item.
const feel={
  'Command Lance':[.039,14,1.49,47],
  Sidearm:[.021,17,.84,56], SMG:[.011,16,.72,58],
  'Assault Rifle':[.019,13,1,51], Scattergun:[.055,8,1.47,59],
  Longrifle:[.053,8,1.32,37], 'Grenade Launcher':[.059,7,1.62,54],
  'Plasma Caster':[.034,10,1.24,54], 'Ion Blaster':[.016,16,.83,55],
  'Beam Carbine':[.013,15,.9,49],
};
export const response=item=>feel[item?.base] || feel['Assault Rifle'];

export function handlingStep(m,item,dt,aim,moving) {
  const [,rate,,fov]=response(item);
  m.focus+=((aim?1:0)-m.focus)*(1-Math.exp(-dt*15));
  m.recoil*=Math.exp(-dt*rate);
  m.gunKick*=Math.exp(-dt*rate*1.34);
  m.stride+=((moving?1:0)-m.stride)*(1-Math.exp(-dt*12));
  const angle=70+(fov-70)*m.focus;
  if(Math.abs(angle-m.camera.fov)>.01) {
    m.camera.fov=angle;
    m.camera.updateProjectionMatrix();
  }
}

export function footstep(m,distance,sprint) {
  m.paces=(m.paces||0)+distance;
  const gap=sprint?2.92:2.18;
  if(m.paces<gap)return;
  m.paces%=gap;
  const surface=terrainUnderfoot(m.env,m.me.pos);
  m.steps=(m.steps||0)+1;
  m.game.audio.step(surface,m.sneaking ? .24 : sprint?1.2:.79,m.steps);
  noise(m,m.me.pos,m.sneaking ? .8 : sprint?20:9);
}

export function discharge(m,item,origin,owner) {
  const local=!!owner?.isPlayer;
  const d=origin.distanceTo(m.me.pos);
  if(!local && d>84)return;
  const [kick,,body]=response(item);
  if (local || owner?.companion) noise(m,owner.isPlayer?m.me.pos:owner.pos,item.weapon.aoe?56:42,local);
  if(local) {
    m.recoil=Math.min(.087,m.recoil+kick*(1-.46*m.focus));
    m.gunKick=1;
  }
  const mix=local ? null : spatial(m,origin,85);
  if (local || mix) m.game.audio.discharge(item.weapon.dtype,body,
    local ? 1 : mix.gain*.73/(1+d*.05),mix?.pan||0,local,mix?.cutoff);
  m.proj.flash(origin,item.base==='Command Lance'?0xff8c30:DAMAGE_TYPES[item.weapon.dtype]?.color||0xffca78,
    (local && m.fp ? .25 : .66)*body,.13,1.26);
}

// Damage resolution owns the hit and death state. The presentation layer
// reads the actual change to avoid claiming a shield break on an armour hit.
export function registerHit(m,t,dmg,dtype,p,crit) {
  const victim=t.actor||m.me, shield=victim.shield, health=victim.hp;
  t.hit(dmg,dtype,p);
  const kind=shield>0?(victim.shield>0?'shield':'break'):'body';
  if (p.owner?.isPlayer) {
    m.game.ui.hitMarker(crit,kind);
    if (p.leech) m.me.hp=Math.min(m.ps.hpMax,m.me.hp+dmg*p.leech);
    const last=m.confirm;
    const stack=last?.target===t && m.time-last.time<.14;
    const loss=shield-victim.shield+health-Math.max(0,victim.hp);
    m.confirm={target:t,time:m.time,amount:loss+(stack?last.amount:0),kind,
      crit:crit || (stack && last.crit),down:!victim.alive};
  }
  return kind;
}

const normal=new T.Vector3();
export function impact(m,p,target,kind,crit) {
  if (p.aoe && (p.owner?.isPlayer || p.owner?.companion)) noise(m,p.pos,48,false);
  const d=p.pos.distanceTo(m.me.pos);
  if(d>92)return;
  const shield=kind==='shield'||kind==='break';
  const stone=!target && m.env.type==='ground' && p.pos.y<=m.env.height(p.pos.x,p.pos.z)+.16;
  const color=shield?0x52ddff:crit?0xffdc64:stone?m.env.biome.ground[2]:
    target?DAMAGE_TYPES[p.dtype]?.color||0xffeda1:0xffb264;
  if(!target?.isPlayer) {
    const mix=spatial(m,p.pos,96);
    if (mix) {
      const audio=m.game.audio, volume=mix.gain/(1+.035*d);
      audio.contact(p.aoe?'blast':kind||(stone?'stone':'metal'),volume,mix.pan,mix.cutoff);
      if (!target && !p.aoe && !stone && p.dtype==='kinetic' && audio.throttle('ricochet',210))
        audio.ambience?.start('ricochet',{...mix,gain:.21*volume,effect:true});
    }
    if(!p.aoe) m.proj.flash(p.pos,color,shield?1.8:crit?1.14:.73,.157,1.14,true);
    normal.copy(p.vel).normalize().negate();
    if(stone) normal.y=.9;
    m.proj.burst(p.pos,normal,color,kind==='break'?19:stone?7:10,shield?5.6:3.85,shield?2:12);
  }
}

export function flinch(actor,source,damage) {
  const strong=damage/actor.hpMax>.16 || !source?.vel;
  const pose=actor.mesh.userData.pose;
  if(pose && source?.owner?.pos) {
    pose.side=Math.sin(direction(actor.pos,source.owner.pos,actor.mesh.rotation.y));
  }
  // A brief check in the stride. Rapid pellets cannot keep a target pinned.
  if(actor.team!=='h' || actor.strike || actor.mode.time<(actor.nextFlinch||0))return;
  actor.nextFlinch=actor.mode.time+.74;
  actor.stagger=strong?.17:.085;
  if(actor.kind==='npc') actor.cool=Math.max(actor.cool,actor.stagger);
}
