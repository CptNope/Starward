import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { BIOMES } from '../src/data.js';
import { wildCues } from '../src/wild-cues.js';
import { spatial, shipSound, terrainUnderfoot, distantWildlife, creatureSound, flyby } from '../src/field-sound.js';
import { footstep } from '../src/feedback.js';
import { Projectiles } from '../src/projectiles.js';

const takes=JSON.parse(readFileSync('tools/wild-audio.json')).sfx;
const ends=new Map();
assert.equal(takes.length,42);
assert.equal(Object.keys(wildCues).length,takes.length);
for (const {id,bank} of takes) {
  const [group,at,seconds,loop]=wildCues[id];
  assert.equal(group,bank);
  assert.ok(!loop && seconds>.15 && at>(ends.get(bank)||0)+.15);
  ends.set(bank,at+seconds);
}
for(const [bank,end] of ends) assert.ok(statSync('sfx/'+bank+'.mp3').size>16000*end);
const pos=(x,y=0,z=0)=>new Vector3(x,y,z);
const plays=[], steps=[];
const me={pos:pos(0),lastHit:-20};
const env={type:'ground',planet:{seed:72},pad:pos(65),towns:[],waterY:-1,
  sheltered:()=>false,blocksShot:()=>false};
const ambience={level:1,start(id,mix){plays.push({id,...mix});}};
const audio={ambience,vol:1,throttle:()=>true,step:(...args)=>steps.push(args)};
const m={kind:'ground',env,me,meProxy:{pos:pos(0,1.3),radius:.75},time:8,yaw:0,game:{audio}};
for (const biome of BIOMES) {
  env.biome=biome;
  assert.equal(terrainUnderfoot(env,me.pos),biome.id);
  for(const side of ['A','B']) assert.ok(wildCues[biome.id+side]);
  assert.equal(terrainUnderfoot(env,pos(0,-2)),biome.water?'splash':biome.id);
}
assert.equal(terrainUnderfoot(env,env.pad),'metal');
assert.equal(terrainUnderfoot({type:'cabin'},me.pos),'metal');
footstep(m,1,false);
assert.equal(steps.length,0);
footstep(m,1.2,false);
footstep(m,3,true);
assert.deepEqual(steps.map(s=>s[2]),[1,2]);
assert.ok(steps[1][1]>steps[0][1]);

const right=pos(12,1.45);
const direct=spatial(m,right,90);
assert.ok(direct.pan>.9 && spatial(m,pos(-12),90).pan<-.9);
assert.ok(spatial(m,pos(50),90).gain<direct.gain);
assert.equal(spatial(m,pos(95),90),null);
env.blocksShot=p=>p.x>4 && p.x<5;
const blocked=spatial(m,right,90);
assert.ok(blocked.cutoff<1000 && blocked.gain<direct.gain*.5);
env.blocksShot=()=>false;
const space={camera:{quaternion:new Quaternion()},player:me};
assert.ok(shipSound(space,right,100).pan>.9);
space.camera.quaternion.setFromAxisAngle(pos(0,0,1),Math.PI);
assert.ok(shipSound(space,right,100).pan<-.9);
assert.ok(shipSound({...space,seated:true},right,100).cutoff<shipSound(space,right,100).cutoff);

const a={kind:'creature',home:pos(1),pos:pos(55),seed:5,alive:true,height:2,mesh:{userData:{plan:'raptor'}}};
m.actors=[a,{...a,alive:false,seed:7},{...a,seed:8,pos:pos(260)}];
distantWildlife(m);
distantWildlife(m);
assert.equal(plays.length,1);
assert.equal(plays[0].id,'raptorCall');
assert.ok(!plays[0].effect);
m.time=50;
a.target=me;
distantWildlife(m);
assert.equal(plays.length,1);
for (const plan of ['beast','raptor','crawler','spider','floater','flyer','golem']) {
  a.mesh.userData.plan=plan;
  m.time+=2;
  for (const event of ['Threat','Hurt','Hurt','Down']) creatureSound(m,a,event);
  const [threat,hurt,down]=plays.slice(-3);
  assert.equal(threat.id,plan+'Threat');
  assert.equal(hurt.id,plan+'Hurt');
  assert.ok(wildCues[plan+'Call'] && wildCues[hurt.id] && wildCues[threat.id]);
  assert.ok(down.rate<hurt.rate && down.effect);
}
plays.length=0;
const shot={prev:pos(-1,1.3,-5),pos:pos(-1,1.3,5),owner:{team:'h'}};
const proj=Object.create(Projectiles.prototype);
proj.collideWorld=p=>p.z>=-2;
proj.impact=()=>{};
proj.traceFoot(shot,[]);
flyby(m,shot);
assert.equal(plays.length,0);
shot.pos.z=5;
flyby(m,{...shot,owner:{team:'p'}});
flyby(m,{...shot,aoe:4});
flyby(m,shot);
flyby(m,shot);
assert.equal(plays.length,1);
assert.ok(plays[0].pan<-.8 && plays[0].id==='whizz');
console.log('PASS 42 cues, ground overrides, reactions, real callers, cover, banking and near misses');
