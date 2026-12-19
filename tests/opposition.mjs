import assert from 'node:assert/strict';
import * as T from 'three';
import { uniforms, regiment, combatStyle, maneuver, fireInterval } from '../src/opposition.js';
import { genUniverse } from '../src/gen/universe.js';
import { armorGeometry } from '../src/suit-material.js';
import { charge, commandLance } from '../src/commander.js';
import { trail } from '../src/fire-effects.js';
import { Projectiles, fireWeapon } from '../src/projectiles.js';

const U=genUniverse('STARWARD');
assert.deepEqual(new Set(U.factions.map(f=>f.ideology)),new Set(Object.keys(uniforms)));
for (const f of U.factions) {
  const npc={faction:f.id};
  const kit=regiment(U,npc);
  assert.equal(kit.regiment,f.ideology);
  assert.deepEqual([kit.gear.suit.base,kit.look.finish],uniforms[f.ideology]);
  assert.equal(regiment(U,npc,true).gear.suit.base,'Vanguard Plate');
  for (const part of ['Chest','Shoulder']) {
    const geometry=(...args)=>armorGeometry('Vanguard',part,...args);
    const regular=geometry(f.ideology);
    assert.equal(regular,geometry(f.ideology));
    assert(regular.attributes.position.count>geometry().attributes.position.count);
    const rank=geometry(f.ideology,true);
    assert(rank.attributes.position.count>regular.attributes.position.count);
    assert(rank.attributes.position.array.every(Number.isFinite));
    assert(rank.attributes.panel.array.every(n=>n>=0 && n<7));
  }
}

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const target={pos:v(10),center:v(10,1)};
const w={rate:9,range:90};
const a={pos:v(),team:'h',npc:{seed:0,weapon:{weapon:w}},rounds:9,target};
const step=(style,reload=false)=>{
  a.style=combatStyle({id:style==='human'?0:1,head:style});
  return maneuver(a,target,0,reload);
};
assert.equal(step('human'),null);
assert(step('round').z<0);
assert(step('flat').x>0);
assert(step('crest').x<0 && step('crest').z<0);
assert(step('long').x<0);
assert.equal(step('dome'),null);
assert(step('dome',true).x<0);
a.blocked=true;
assert(step('human').z<0);
a.stationary=true;
assert.equal(step('flat'),null);
for (const [style,size] of [['crest',3],['dome',2]]) {
  a.style=style;
  const burst=Array.from({length:size},()=>fireInterval(a,w,.5)*w.rate);
  assert.equal(burst[0],1);
  assert(Math.abs(burst.reduce((x,y)=>x+y)/size-1.9)<1e-6);
  assert.equal(fireInterval(a,{...w,aoe:3},.5),1.9/w.rate);
}

let reports=0;
const proj=Object.assign(Object.create(Projectiles.prototype),{
  list:[],pool:[],colors:{},scale:1,onFire:()=>reports++,
});
const m={proj,env:{blocksShot:()=>false}};
const mesh=new T.Group(),gun=new T.Group(),muzzle=new T.Group();
mesh.add(gun); gun.add(muzzle);
mesh.userData={gun,muzzle};
Object.assign(a,{mesh,lance:commandLance(mesh,1),alive:true,hp:45,hpMax:100,blocked:false,cool:0,rounds:4});
charge(m,a,target,1);
assert.equal(a.lance.phase,'locked');
const closer={pos:v(4),center:v(4,1)};
charge(m,a,closer,.5);
assert.equal(a.lance.phase,'charging');
assert.equal(a.lance.sight.count,1);
m.env.blocksShot=p=>p.x>2;
charge(m,a,closer,1);
assert.equal(proj.list.length,0);
m.env.blocksShot=()=>false;
charge(m,a,target,1.46);
assert.equal(a.rounds,3);
assert.equal(reports,1);
assert.equal(proj.list.length,3);
assert.equal(new Set(proj.list.map(p=>p.vel.z)).size,3);
assert(!a.lance.sight.visible);

const effects=new Set();
for (const signature of ['energy','kinetic','plasma','ion','explosive','lance']) {
  const flashes=[];
  trail({fxBudget:1,flash:(p,color)=>flashes.push(color)},{signature,life:.02,prev:v(),pos:v(2)});
  assert(flashes.length);
  effects.add(flashes.join());
}
assert.equal(effects.size,6);
const recycled=proj.list.pop();
proj.pool.push(recycled);
fireWeapon(proj,{kind:'weapon',weapon:{...w,speed:45,dmg:10,dtype:'ion'}},v(),v(1),a);
assert.equal(recycled.signature,null);
console.log('PASS faction geometry, tactics, volleys, retargeting, close range, cover and shot signatures');
