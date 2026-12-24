import * as T from 'three';
import { genItem, genLoot, rollTier } from './gen/items.js';
import { TIERS } from './data.js';
import { link, sample } from './machinery.js';
import { bake, mat, glowSprite, glowTexture } from './models.js';

// Project a small silhouette of the reward. A partial pickup always shows
// the next item the inventory will accept, then the cargo-only relic.
function preview(c) {
  const item=c.items[0];
  if (item) return {kind:item.weapon?'weapon':item.kind, color:TIERS[item.tier].color};
  if (c.relicPending) return {kind:'relic',color:'#f3a7ff'};
  return c.award;
}

function projection(kind) {
  const root=new T.Group(),white=mat(0xffffff),shade=mat(0x62728d);
  const box=(x,y,w,h,roll=0,m=white)=>{
    const part=new T.Mesh(new T.BoxGeometry(w,h,.086),m);
    part.position.set(x,y,0);part.rotation.z=roll;
    root.add(part);
  };
  if(kind==='weapon'){
    box(0,.052,.43,.107);
    box(.26,.065,.16,.045,0,shade);
    box(-.125,-.063,.077,.194,-.32);
    box(.056,-.059,.095,.134,.16,shade);
    box(-.026,.148,.18,.04);
    box(-.04,.117,.044,.055);
    box(-.25,.008,.12,.108,.21,shade);
  }else if(kind==='medkit'){
    box(0,0,.39,.132);
    box(0,0,.131,.39);
  }else if(kind==='relic'){
    root.add(new T.Mesh(new T.OctahedronGeometry(.16),white));
    for(const s of [-1,1])for(const j of [-1,1])box(s*.126,j*.13,.023,.356,s*j*.76,shade);
  }else if(kind==='credits'){
    for(let i=0;i<3;i++)box(0,(i-1)*.113,.34,.08);
  }else {
    box(0,0,.29,.29,Math.PI/4,shade);
    for(const s of [-1,1])for(const j of [-1,1])box(s*.118,j*.118,.041,.34,s*j*Math.PI/4);
  }
  bake(root);
  const mesh=root.children[0];
  mesh.material=new T.MeshBasicMaterial({vertexColors:true});
  mesh.name='Reward · '+kind;
  return mesh;
}

export function cacheLabel(c) {
  if (c.opened) return 'Collect '+[c.items.length && (c.items.length===1 ? c.items[0].name : c.items.length+' items'),
    c.relicPending && 'Xeno Relic'].filter(Boolean).join(' + ');
  const type=c.relic?'relic vault':c.missionId?'mission cache':'cache';
  return c.locked ? 'Hack '+type+' · Hacking '+c.locked : c.drop ? 'Loot' : 'Open '+type;
}

// Roll once when the lock opens. Leave undelivered rewards in the same
// container, independent of the opening animation and of the gear preset.
export function collectCache(mode,c) {
  const {game:g,ps,rng:r}=mode;
  if (c.empty) return false;
  const first=!c.opened;
  if (first) {
    if (c.locked && ps.hack<c.locked) {
      g.ui.toast('Needs Hacking rank '+c.locked,'#ff7a5a');
      return false;
    }
    const level=c.level || mode.env.level;
    if (!c.items) {
      c.items=[];
      const count=c.relic ? 2 : 1+Number(r.chance(.4));
      const luck=ps.luck+(c.locked || 0)*.25+(c.relic ? .5 : 0);
      if (c.relic || c.locked) {
        const tier=Math.max(c.relic?3:2,rollTier(r,luck));
        c.items.push(genItem(r,{level,tier}));
      }
      while (c.items.length<count) c.items.push(genLoot(r,level,luck));
      // Add rolls only after generating the base contents. Keep the original
      // reward floor and don't reroll on a partial pickup or a return visit.
      if (mode.env.type==='interior' && !mode.env.peaceful && !c.drop && ps.hack>0) {
        let extras=0;
        for (let i=0;i<count;i++) if (r.chance(.1*ps.hack)) extras++;
        for (let i=0;i<extras;i++) c.items.push(genLoot(r,level,luck));
      }
    }
    c.opened=true;
    c.relicPending=!!c.relic;
    const best=c.items.reduce((top,it)=>!top || it.tier>top.tier ? it : top,null);
    c.award=best ? {kind:best.weapon?'weapon':best.kind,color:TIERS[best.tier].color} :
      {kind:'credits',color:'#ffcd6f'};
    if (c.credits) g.addCredits(c.credits,'cache');
    if (c.cargo) {
      const got=g.addCargo(c.cargo.id,c.cargo.n);
      if (got) g.ui.toast('+'+got+' Xeno Biomatter','#9fe8b0');
    }
    if (c.locked) g.addXP(15*c.locked,'Cache hacked');
    if (c.missionId) g.missionProgress(c.missionId,'loot');
  }
  let tier=-1;
  while (c.items.length && g.giveItem(c.items[0],false,false)) {
    tier=Math.max(tier,c.items.shift().tier);
  }
  if (c.relicPending && g.addCargo('relic',1)) {
    tier=Math.max(tier,3);
    c.relicPending=false;
    g.addXP(40+mode.env.level*10,'Relic recovered');
  }
  // Keep the toasts per item, but sound only the best accepted reward.
  if (tier>=0) {
    if ((first && !c.drop) || c.chime!=null) c.chime=Math.max(c.chime??-1,tier);
    else g.audio?.loot(tier);
  }
  c.empty=!c.items.length && !c.relicPending;
  // Keep the last displayed reward through the close of its animation.
  if (!c.empty || first) {
    const reward=preview(c);
    c.highlight=reward.color;
    c.previewKind=reward.kind;
  }
  return first;
}

export function cacheModel(c,onReveal) {
  if (c.opened) {
    const next=c.empty ? {color:'#596479',kind:'credits'} : preview(c);
    c.highlight=next.color;
    c.previewKind=next.kind;
  }
  const root=new T.Group(), lights=new T.Group(), emblem=new T.Group();
  const color=c.locked?0xff514b:c.relic?0xc87aff:c.missionId?0x40ecff:0xffc348;
  const bright=mat(color,{emissive:color,ei:1.7}), violet=mat(0xad63ff,{emissive:0x9b37ff,ei:1.8});
  const black=mat(0x0d1625);
  root.name=c.relic?'Relic vault':c.missionId?'Mission cache':c.drop?'Salvage':'Field cache';
  const base=link(root,c.relic?'Reliquary':'Case');
  const foot=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:glowTexture(),color:0x090814,transparent:true,opacity:.83,depthWrite:false}));
  foot.scale.set(c.relic?2.2:1.77,1,c.relic?2.2:1.28);
  foot.position.y=c.relic ? .04 : .012;
  root.add(foot);
  const moving=(c.relic?['WestSeal','EastSeal']:['Lid']).map(key=>link(root,key));
  const bar=(parent,m,x,y,z,w,h,d,angle=0)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z); mesh.rotation.z=angle; parent.add(mesh);
  };
  if (c.relic) {
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const glyph=new T.Mesh(new T.BoxGeometry(.49,.045,.035),violet);
      glyph.position.set(Math.sin(a)*.91,.56,Math.cos(a)*.91);
      glyph.rotation.y=a;lights.add(glyph);
    }
    const prism=new T.Mesh(new T.OctahedronGeometry(.29),violet);
    prism.scale.y=1.7; emblem.add(prism);
    for(const s of [-1,1]) for(const j of [-1,1])
      bar(emblem,bright,.20*s,.31*j,0,.046,.75,.056,s*j*.575);
    emblem.position.y=1.82;
  } else {
    for(const s of [-1,1]) {
      bar(lights,bright,0,.586,s*.523,1.28,.044,.022);
      bar(lights,bright,s*.867,.266,0,.026,.043,.57);
      bar(emblem,bright,s*.17,.86,0,.12,.024,.58);
    }
    if (c.drop) root.scale.setScalar(.62);
  }
  // A lock silhouette stays legible even with bloom disabled.
  if (c.locked) for(const s of [-1,1]) {
    const y=c.relic ? .83:.416, z=s*(c.relic ? .75:.545);
    bar(lights,black,0,y,z,.35,.34,.035);
    bar(lights,bright,0,y-.03,z+s*.024,.19,.13,.03);
    bar(lights,bright,0,y+.095,z+s*.024,.132,.025,.027);
    for (const j of [-1,1]) bar(lights,bright,j*.055,y+.055,z+s*.024,.024,.092,.027);
  }
  root.add(bake(lights),bake(emblem));
  const glint=glowSprite(color,c.relic?2.6:1.72,.48);
  glint.position.y=c.relic?1.8:.85;
  root.add(glint);
  const tray=new T.Mesh(new T.CylinderGeometry(.5,.45,.09,8),new T.MeshBasicMaterial({color}));
  tray.position.y=c.relic ? .71:.39;
  if (!c.relic) tray.scale.set(1.22,1,.73);
  tray.visible=false;root.add(tray);
  // A circular projector is only visible after the seals clear it.
  const dial=new T.Group();
  for(let i=0;i<12;i++) {
    const arc=new T.Mesh(new T.RingGeometry(.34,.375,5,1,i*Math.PI/6,.37).rotateX(-Math.PI/2),violet);
    dial.add(arc);
    const a=i*Math.PI/6;
    const mark=new T.Mesh(new T.BoxGeometry(.025,.021,i%3?.063:.135),bright);
    mark.position.set(.415*Math.sin(a),.005,.415*Math.cos(a));mark.rotation.y=a;
    dial.add(mark);
  }
  bake(dial);
  dial.position.y=tray.position.y+.057;
  dial.visible=false;
  root.add(dial);
  let age=0, prize,lastKind;
  return {root,update(dt,time) {
    if (!c.opened) {
      if (c.relic) {
        emblem.rotation.y=time*.66;
        emblem.position.y=1.82+.075*Math.sin(time*2);
      }
      glint.material.opacity=.37+.12*Math.cos(time*3);
      return;
    }
    age+=dt;
    const t=Math.min(1,age/.86);
    if (t>=.55 && c.chime!=null) {
      onReveal?.(c.chime);
      c.chime=null;
    }
    for (const part of moving) sample(part,t);
    // The award resolves on use. Its display follows the lift of the lid.
    const flash=Math.sin(t*Math.PI);
    if (!prize || lastKind!==c.previewKind) {
      if (prize) {
        root.remove(prize);
        prize.geometry.dispose();
        prize.material.dispose();
      }
      lastKind=c.previewKind;
      prize=projection(lastKind);
      root.add(prize);
    }
    prize.material.color.set(c.highlight);
    const rise=T.MathUtils.smoothstep(t,.23,.84);
    const fade=c.empty ? 1-T.MathUtils.smoothstep(t,.68,1) : 1;
    prize.visible=rise*fade>0;
    prize.scale.setScalar((c.relic?1.36:1)*fade*rise);
    dial.visible=prize.visible;
    dial.rotation.y=time*.71;
    dial.scale.setScalar(fade*rise);
    prize.position.y=(c.relic ? .71:.38)+rise*(.78+.22*(1-fade));
    prize.rotation.y=time*1.4;
    prize.position.y+=.059*Math.sin(time*3)*rise;
    if (c.empty && t===1) {
      root.remove(prize);
      prize.geometry.dispose(); prize.material.dispose();
      prize=null;
    }
    lights.visible=false;
    emblem.visible=false;
    glint.material.color.set(c.highlight);
    glint.position.y=(c.relic?1:.61)+.93*flash;
    glint.material.opacity=.85*flash+(c.empty?0:.45);
    tray.visible=t>.22 && (!c.empty || t<.92);
    tray.material.color.set(c.highlight).multiplyScalar(.39);
    if (c.empty && t===1) {
      for(const part of [base,...moving]) part.material.color.setScalar(.46);
      return true;
    }
  }};
}
