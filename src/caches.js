import * as T from 'three';
import { genItem, genLoot, rollTier } from './gen/items.js';
import { TIERS } from './data.js';
import { link, sample } from './machinery.js';
import { bake, mat, glowSprite, glowTexture } from './models.js';

export function cacheLabel(c) {
  if (c.opened) return 'Collect '+[c.items.length && c.items.length+' item'+(c.items.length===1?'':'s'),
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
    }
    c.opened=true;
    c.relicPending=!!c.relic;
    c.highlight=TIERS[c.items.reduce((best,item)=>Math.max(best,item.tier),0)].color;
    if (c.credits) g.addCredits(c.credits);
    if (c.locked) g.addXP(15*c.locked,'Cache hacked');
    if (c.missionId) g.missionProgress(c.missionId,'loot');
  }
  while (c.items.length && g.giveItem(c.items[0])) c.items.shift();
  if (c.relicPending && g.addCargo('relic',1)) {
    c.relicPending=false;
    g.addXP(40+mode.env.level*10,'Relic recovered');
  }
  c.empty=!c.items.length && !c.relicPending;
  return first;
}

export function cacheModel(c) {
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
  let age=0, prize;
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
    for (const part of moving) sample(part,t);
    // The award resolves on use. Its display follows the lift of the lid.
    const flash=Math.sin(t*Math.PI);
    if (!prize) {
      prize=new T.Mesh(new T.OctahedronGeometry(.157),tray.material.clone());
      prize.material.color.set(c.highlight);
      root.add(prize);
    }
    const rise=T.MathUtils.smoothstep(t,.23,.84);
    const fade=c.empty ? 1-T.MathUtils.smoothstep(t,.68,1) : 1;
    prize.visible=rise*fade>0;
    prize.scale.set(1,1.45,1).multiplyScalar(fade*rise);
    prize.position.y=(c.relic ? .71:.38)+rise*(.78+.22*(1-fade));
    prize.rotation.y=3.7*t;
    if (c.empty && t===1) {
      root.remove(prize);
      prize.geometry.dispose(); prize.material.dispose();
    }
    lights.visible=false;
    emblem.visible=false;
    glint.material.color.set(c.highlight);
    glint.position.y=(c.relic?1:.61)+.93*flash;
    glint.material.opacity=.85*flash+(c.empty?0:.45);
    tray.visible=t>.22 && (!c.empty || t<.92);
    tray.material.color.set(c.highlight);
    if (c.empty && t===1) {
      for(const part of [base,...moving]) part.material.color.setScalar(.46);
      return true;
    }
  }};
}
