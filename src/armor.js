import * as THREE from 'three';
import { armorGeometry, suitStyle, suitMaterial } from './suit-material.js';
import { fitKit, placement } from './kit.js';
import { beam, fixture } from './helm.js';
import { TIERS } from './data.js';
import { bake, disposeTree } from './models.js';

const down=new THREE.Vector3(0,-1,0);
const grade=item=>TIERS[item?.tier]?.color || '#82a9c1';

// Line segments on a shield. Use the same heraldry on the chest and pack.
const glyphs={
  mercantile:[[-4,0,0,5],[0,5,4,0],[4,0,0,-5],[0,-5,-4,0],[-3,0,3,0]],
  militarist:[[-4,0,0,4],[0,4,4,0],[-4,-4,0,0],[0,0,4,-4]],
  pirate:[[-4,-4,4,4],[-4,4,4,-4],[-4,2,-4,4],[4,2,4,4]],
  scientific:[[-4,0,4,0],[0,5,0,-5],[-2.7,-3,2.7,3],[-2.7,3,2.7,-3]],
  zealot:[[0,-5,0,5],[-4,2,0,-2],[0,-2,4,2],[-3,-4,3,-4]],
  isolationist:[[-4,4,4,4],[-4,4,-4,-1],[4,4,4,-1],[-4,-1,0,-5],[0,-5,4,-1],[0,0,0,2]],
};

function crest(parent,faction,x,y,z,scale=1) {
  if (!faction) return;
  const badge=new THREE.Group();
  badge.name='insignia-'+faction.id;
  const dark=0x0b1523;
  beam(badge,dark,0,0,0,.165,.172,.016);
  beam(badge,faction.color,0,.075,-.012,.162,.015,.011);
  for (const [a,b,c,d] of glyphs[faction.ideology] || glyphs.mercantile) {
    beam(badge,faction.color,(a+c)*.006,(b+d)*.006,-.016,
      Math.hypot(c-a,d-b)*.012+.009,.016,.009,Math.atan2(d-b,c-a),true);
  }
  bake(badge);
  badge.scale.setScalar(scale);
  badge.position.set(x,y,z);
  if (z>0) badge.rotation.y=Math.PI;
  parent.add(badge);
}

function backpack(pack,spec,style) {
  const {gear,crew}=spec;
  if (crew) {
    fixture(pack,'fieldpack',placement(0,.032,.39,.663,.748,.375));
    crest(pack,style.badge,0,.608,.584,.89);
  } else {
    const proxy=new THREE.Group();
    proxy.name='proxy-pack';
    beam(proxy,0x162333,0,.378,.37,.468,.619,.257);
    beam(proxy,0x8496a3,0,.669,.393,.486,.094,.26);
    for (const s of [-1,1]) {
      beam(proxy,0xc7d3d5,s*.164,.39,.498,.108,.456,.102);
      beam(proxy,0x47c5e4,s*.164,.39,.554,.018,.208,.016,0,true);
    }
    pack.add(bake(proxy));
    fitKit(pack,'pack',[placement(0,.044,.389,.52,.69,.335)],proxy);
    crest(pack,style.badge,0,.457,.56,.86);
  }
  const meters=new THREE.Group();
  meters.name='equipment-indicators';
  for (const [i,slot] of ['suit','shieldgen','implant'].entries()) {
    const item=gear[slot];
    if (!item) continue;
    const side=i===1?-1:1;
    const x=i ? side*.264 : 0, y=i ? .385 : .203, z=crew ? .581 : .563;
    if (i) {
      beam(meters,0x1b2937,x,y,z-.098,.108,.427,.139);
      beam(meters,0x8197a7,x,y+.19,z-.088,.112,.058,.147);
    }
    beam(meters,0x102030,x,y,z,i ? .095:.24,i ? .294:.087,.036);
    for (let j=0;j<=item.tier;j++) {
      const offset=(j-item.tier/2)*.031;
      beam(meters,grade(item),x+(i?0:offset),y+(i?offset:0),z+.023,
        i ? .048:.016,i ? .016:.046,.009,0,true);
    }
  }
  pack.add(bake(meters));
  const status=beam(pack,0x4ddbc9,0,.113,crew ? .593:.56,.154,.022,.026,0,true);
  status.material=new THREE.MeshBasicMaterial({color:0x4ddbc9});
  return status;
}

export function condition(hp) {
  return hp<=.25 ? 3 : hp<=.5 ? 2 : hp<=.8 ? 1 : 0;
}

export function showDamage(actor,hp) {
  const armor=actor?.userData.armor;
  if (!armor) return;
  armor.hp=hp;
  const stage=condition(hp);
  if (stage===armor.stage) return;
  armor.stage=stage;
  armor.wear.value=[0,.34,.67,1][stage];
  armor.status?.material.color.setHex([0x4ddbc9,0xd2df61,0xff962c,0xff392d][stage]);
}

function clearArmor(u) {
  const old=u.armor;
  if (!old) return;
  for (const o of old.hidden) o.visible=true;
  for (const root of old.roots) {
    root.traverse(o=>{if (o.isGroup) o.userData.retired=true;});
    root.removeFromParent();
    disposeTree(root);
  }
  delete u.armor;
  delete u.rebuildArmor;
}

// Bind rigid pieces along the actual rest-bone vectors, including the
// diagonal A-pose arms. The original mesh stays available for unequip.
export function dressArmor(actor,spec) {
  const u=actor.userData;
  clearArmor(u);
  const {gear,look,universe,faction,crew,pack=true}=spec, suit=gear.suit;
  if (!suit && (!pack || !(crew || gear.implant || gear.shieldgen))) return;
  const style=suitStyle(suit,look,universe,faction);
  const state=u.armor={roots:[],hidden:[],style,wear:{value:0}};
  const unit=u.motion?1:u.height/2.3;
  function mount(joint,name) {
    const group=new THREE.Group();
    group.name=name;
    group.scale.setScalar(unit);
    joint.add(group);
    state.roots.push(group);
    return group;
  }
  if (suit) {
    const torso=mount(u.spine,'Suit torso');
    const material=state.material=suitMaterial(style,state.wear);
    const skin=actor.getObjectByProperty('isSkinnedMesh',true);
    state.hidden=skin?[skin]:u.uniform || [];
    for (const o of state.hidden) o.visible=false;
    function piece(group,name,side=1,target,length) {
      const part=new THREE.Mesh(armorGeometry(style.family,name,spec.regiment,spec.commander),material);
      part.name='armor-'+name;
      part.scale.set(side*style.width,1,style.width);
      if (target) {
        const axis=target.position.clone();
        part.scale.y=axis.length()/(unit*length);
        part.quaternion.setFromUnitVectors(down,axis.normalize());
      }
      group.add(part);
      return part;
    }
    const chest=piece(torso,'Chest');
    chest.scale.y=u.head.position.y/(unit*.75);
    // Some procedural species have very wide shoulders and a short torso.
    // Fit the flexible underlayer between the actual joints.
    const reach=Math.abs(u.shR.position.x)/unit;
    if (reach>.4) {
      const bridge=beam(torso,0x1b2836,0,u.shR.position.y/unit-.067,0,2*reach,.153,.207);
      bridge.name='Shoulder underlayer';
    }
    const hips=Math.abs(u.hipR.position.x)/unit;
    if (hips>.253) beam(torso,0x1b2836,0,-.103,0,2*hips,.115,.232);
    crest(chest,style.badge,0,.452,-.29);
    piece(mount(u.hips,'Suit belt'),'Belt');
    state.ankles={};
    for (const [s,side] of [['L',-1],['R',1]]) {
      const sh=u['sh'+s], el=u['el'+s], hand=u['hand'+s];
      const hip=u['hip'+s], knee=u['knee'+s], boot=u['boot'+s];
      piece(mount(sh,'Pauldron '+s),'Shoulder',side,el,.36);
      piece(mount(el,'Bracer '+s),'Sleeve',side,hand,.34);
      piece(mount(hand,'Gauntlet '+s),'Glove',side);
      piece(mount(hip,'Cuisses '+s),'Thigh',side,knee,.455);

      const foot=mount(boot || knee,'Boot '+s);
      if (!boot) {
        // The fallback has no ankle bone. Give its rigid shoe a pivot
        // so bending the knee doesn't drive the toe through the floor.
        foot.position.y=-.33*unit;
        state.ankles[s]=foot;
      }
      piece(mount(knee,'Greave '+s),'Shin',side,boot || foot,.415);
      piece(foot,'Boot',side);
    }
  }
  if (pack) state.status=backpack(mount(u.spine,'Personal equipment'),spec,style);
  if (spec.cuff && suit) spec.cuff.material=state.material;
  showDamage(actor,spec.hp??1);
  u.rebuildArmor=()=>{
    const hp=state.hp;
    dressArmor(actor,spec);
    showDamage(actor,hp);
  };
}
