import assert from 'node:assert/strict';
import * as T from 'three';
import { Projectiles, fireWeapon, coverEntry, sphereEntry } from '../src/projectiles.js';
import { handlingStep, direction, flinch, response } from '../src/feedback.js';
import { bearing } from '../src/field-hud.js';
import { PERSONAL_WEAPONS } from '../src/data.js';
import { cues } from '../src/sound-cues.js';
import { readFileSync } from 'node:fs';

const v=(x,y=0,z=0)=>new T.Vector3(x,y,z);
assert.equal(bearing(0),0);
assert.equal(bearing(-Math.PI/2),90);
assert.equal(bearing(Math.PI*2),0);
assert.equal(direction(v(0),v(4),0),Math.PI/2);
assert(Math.abs(direction(v(0),v(-3),Math.PI/2))<1e-5);
assert.equal(sphereEntry(v(0),v(10),v(4),1),.3);
assert.equal(sphereEntry(v(0),v(0),v(0),1),0);
assert.equal(sphereEntry(v(0),v(1),v(4),1),Infinity);
const wall=p=>p.x>=4.31 && p.x<4.43;
assert(Math.abs(coverEntry(v(0),v(16),wall)*16-4.31)<.004);
const proj=Object.create(Projectiles.prototype),contacts=[];
let reports=0;
Object.assign(proj,{list:[],pool:[],colors:{},scale:1,onFire:()=>reports++,
  collideWorld:wall,canHit:()=>true,impact:(p,t)=>contacts.push([t?.id||'wall',p.pos.x])});
const src=v(0);
fireWeapon(proj,{kind:'pweapon',weapon:{count:8,spread:.1,speed:150,dmg:5,range:60}},src,v(1),{});
assert.equal(new Set(proj.list.map(p=>p.pos)).size,8);
assert.equal(reports,1);
proj.list[0].pos.x=5;
assert.equal(src.x,0);
assert.equal(proj.list[1].pos.x,0);
const targets=[9,3,2].map(id=>({id,alive:true,pos:v(id),radius:.5}));
for (const pierce of [0,2]){
  contacts.length=0;
  const p=proj.spawn({pos:src,dir:v(1),speed:320,range:180,pierce});
  p.pos.set(16,0,0);
  assert(proj.traceFoot(p,targets));
  assert.deepEqual(contacts.map(t=>t[0]),pierce?[2,3,'wall']:[2]);
  assert.equal(contacts[0][1],1.5);
}
assert.equal(contacts[1][1],2.5);
assert.equal(new Set(PERSONAL_WEAPONS.map(w=>response(w))).size,9);
const camera=new T.PerspectiveCamera(70);
const mode={focus:0,recoil:.04,gunKick:1,stride:0,camera};
for(let i=0;i<90;i++)handlingStep(mode,{base:'Longrifle'},1/60,true,false);
assert(camera.fov<38 && mode.recoil<.001 && mode.gunKick<.001);
for(let i=0;i<90;i++)handlingStep(mode,null,1/60,false,false);
assert(camera.fov>69.9);
const actor={hpMax:100,team:'h',mode:{time:1},mesh:new T.Group(),cool:0,kind:'npc'};
flinch(actor,null,30);
assert(actor.stagger>0);
actor.stagger=0;
flinch(actor,null,30);
assert.equal(actor.stagger,0);
assert.equal(Object.keys(cues).length,12);
assert(readFileSync('sfx/field.mp3').length>20000);
let previous=0;
for(const [start,duration] of Object.values(cues)){
  assert(start>=previous && duration>0);
  previous=start+duration;
}
console.log('PASS trigger reports, pellet isolation, nearest target, pierce, cover, recoil, bearings, flinch and SFX timing');
