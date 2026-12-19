import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { sees, detectPlayer, visionFan, noise, silentTarget, takedown, awareness } from '../src/stealth.js';
import { beginSabotage, updateDevices, devicePrompt } from '../src/sabotage.js';
import { formSquads, updateSquads } from '../src/squads.js';

const point=(x,z)=>new Vector3(x,0,z);
const actor=(x,z,yaw)=>({
  pos:point(x,z),home:point(x,z),get center(){return this.pos.clone().setY(1.25)},
  squadId:'fort',mesh:{rotation:{y:yaw}},radius:.55,height:2.3,npc:{seed:5,faction:1},
  hp:95,hpMax:95,team:'h',alive:true,aggro:30,
});
function encounter() {
  const env={blocksShot:()=>false,collide(){},height:()=>0,bound:100,boxes:[],surface:{dry:()=>true}};
  const m={env,time:0,me:{pos:point(0,-14),isPlayer:true,alive:true,onGround:true,lastHit:-10},
    actors:[actor(0,0,0)],heldWeapon:{},game:{audio:{tone(){}}},yaw:0,
    actorDown(a){assert(a.alive);a.alive=false;}};
  formSquads(m);
  return m;
}
{
  const m=encounter(),a=m.actors[0];
  assert(sees(m.env,a,point(0,-29)));
  assert(!sees(m.env,a,point(0,-29),true));
  assert(!sees(m.env,a,point(-15,-2)));
  assert(!sees(m.env,a,point(0,3)));
  a.mesh.rotation.y=Math.PI/2;
  assert(sees(m.env,a,point(-13,0)));
  a.mesh.rotation.y=0;
  m.sneaking=true;
  updateSquads(m);
  assert.equal(awareness(m).label,'Suspicious');
  const level=a.suspicion;
  m.env.blocksShot=p=>Math.abs(p.z+4)<.4;
  m.time=.26;updateSquads(m);
  assert(a.suspicion<level && !a.target);
  const cone=visionFan(m,a);
  assert(Math.abs(cone.points[7][1])<=4);
  m.env.blocksShot=()=>false;
  for (let i=0;i<6;i++) {m.time+=.25;updateSquads(m)}
  assert(!a.target);
  m.time+=.25;updateSquads(m);
  assert.equal(a.target,m.me);
  assert.equal(awareness(m).label,'Detected');
  assert(detectPlayer(m,a,.25));
}
{
  const m=encounter(),a=m.actors[0];
  m.me.pos.set(0,0,12);
  m.env.blocksShot=p=>Math.abs(p.z-6)<.2;
  noise(m,m.me.pos,20);
  assert(!a.squad.heard);
  noise(m,m.me.pos,42);
  m.me.pos.x=9;
  updateSquads(m);
  assert(a.squad.last.equals(point(0,12)) && a.order==='Search' && !a.target);
  assert.equal(awareness(m).label,'Searching');
  m.time=7;updateSquads(m);
  assert(!a.squad.engaged);
  noise(m,m.me.pos,.8);
  assert(!a.squad.heard);
}
for (const witness of [false,true]) {
  const m=encounter(),a=m.actors[0];
  m.sneaking=true;
  m.me.pos.set(0,0,1.55);
  assert.equal(silentTarget(m),a);
  a.boss=true;
  assert(!silentTarget(m));a.boss=false;
  m.env.blocksShot=()=>true;
  assert(!takedown(m,a));m.env.blocksShot=()=>false;
  a.mesh.rotation.y=Math.PI;
  assert(!takedown(m,a));a.mesh.rotation.y=0;
  a.suspicion=.75;
  assert(!takedown(m,a));a.suspicion=0;
  if (witness) {
    m.actors.push(actor(5,0,Math.PI/2));
    formSquads(m);
  }
  assert(takedown(m,a));
  assert(!takedown(m,a));
  assert.equal(!!a.squad.report,witness);
  assert(!m.noisePulse);
}
{
  const m=encounter(),s=m.squads[0];
  const d={kind:'relay',pos:point(1,-14),radio:s.radio,light:{color:{setHex(){}}}};
  m.devices=[d];
  assert(!devicePrompt(m));
  m.sneaking=true;
  assert.equal(devicePrompt(m).device,d);
  beginSabotage(m,d);m.me.lastHit=.2;m.time=.5;updateDevices(m);
  assert(!m.operation && !d.used);
  beginSabotage(m,d);m.sneaking=false;updateDevices(m);
  assert(!m.operation && !d.used);
  m.sneaking=true;
  s.call={caller:m.actors[0],end:3};s.radio.used=true;
  beginSabotage(m,d);m.time=2;updateDevices(m);
  assert(s.radio.jammed && !s.call && d.used);
  assert(!devicePrompt(m));
  const decoy={...d,kind:'decoy',used:false};
  m.devices=[decoy];
  beginSabotage(m,decoy);m.time=3.4;updateDevices(m);
  assert(decoy.fireAt && !s.heard);
  m.time=6.5;updateDevices(m);
  assert(s.heard.point.equals(decoy.pos) && !m.noisePulse);
  assert(!devicePrompt(m));
}
console.log('PASS guard cones, cover, suspicion, noise memory, takedowns, witnesses, sabotage interruption, relay and decoy');
