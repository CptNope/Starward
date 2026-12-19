import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Group, Vector3 } from 'three';
import { actionCues } from '../src/action-cues.js';
import { actionSound, guardStride, guardStep } from '../src/field-sound.js';
import { formSquads, updateSquads, squadHit } from '../src/squads.js';
import { beginSabotage, updateDevices } from '../src/sabotage.js';
import { takedown } from '../src/stealth.js';
import { commandLance, charge } from '../src/commander.js';
import { warnPilot } from '../src/helm.js';

const {sfx}=JSON.parse(readFileSync('tools/action-audio.json'));
assert.equal(sfx.length,12);
assert.deepEqual(Object.keys(actionCues),sfx.map(t=>t.id));
const end={};
for (const t of sfx) {
  const [bank,at,length,loop]=actionCues[t.id];
  assert.equal(bank,t.bank);
  assert(!loop && length>.1 && at>(end[bank]||0));
  assert(existsSync('sfx/'+bank+'.mp3'));
  end[bank]=at+length;
}

const heard=[],steps=[],notes=[];
const ambience={
  shots:new Set(),
  start(id,opt) {
    if (this.missing) return;
    assert(opt.effect && opt.gain>0);
    const shot={id,...opt};
    heard.push(shot);
    this.shots.add(shot);
    return shot;
  },
  fade(shot,t){ assert(t<.1);shot.faded=true; },
};
const audio={vol:.35,ambience,step:(...args)=>steps.push(args),voice:(...args)=>notes.push(args),tone(){}};
const pos=(x,z=0)=>new Vector3(x,0,z);
const guard=x=>({team:'h',alive:true,pos:pos(x),home:pos(x),npc:{seed:1,faction:1},
  get center(){return this.pos.clone().setY(1.25);},
  squadId:'gate',mesh:new Group(),radius:.55,height:2.3,hp:100,hpMax:100,aggro:36,suspicion:1});
const m={time:0,yaw:0,actors:[0,4,-4,7].map(guard),game:{audio},heldWeapon:{},
  env:{bound:200,height:()=>0,boxes:[],surface:{dry:()=>true},collide(){},blocksShot:()=>false},
  me:{isPlayer:true,team:'p',alive:true,pos:pos(0,-20),onGround:true,lastHit:-10}};
const a=m.actors[0];
formSquads(m);
updateSquads(m);
m.time=3.4;updateSquads(m);
const radio=heard.at(-1);
assert.equal(radio.id,'radioCall');
squadHit(m,a,m.me);
assert(radio.faded);

m.me.pos.set(0,0,1.55);
m.sneaking=true;
m.actors=[a];formSquads(m);
a.suspicion=0;a.target=null;a.mesh.rotation.y=0;
const relay={kind:'relay',pos:pos(1,1.55),radio:a.squad.radio,light:{color:{setHex(){}}}};
m.devices=[relay];
beginSabotage(m,relay);m.time+=1;updateDevices(m);
assert.equal(heard.length,1);
m.time+=.3;updateDevices(m);
assert.equal(heard.at(-1).id,'relayDown');
const lure={...relay,kind:'decoy',used:false};
m.devices=[lure];
beginSabotage(m,lure);m.time+=1.3;updateDevices(m);
assert.equal(heard.length,2);
m.time+=3;updateDevices(m);updateDevices(m);
assert.equal(heard.length,3);
assert(heard.at(-1).id==='decoyBurst' && heard.at(-1).pan>.9);
m.actorDown=actor=>{actor.alive=false;};
assert(takedown(m,a));
assert.equal(heard.at(-1).id,'suitCatch');
assert(!m.noisePulse);

const boss=guard(-9),gun=new Group(),muzzle=new Group();
boss.mesh.add(gun);gun.add(muzzle);boss.mesh.userData={gun,muzzle};
boss.lance=commandLance(boss.mesh,1);
m.meProxy={pos:pos(0,1.55)};
charge(m,boss,m.me,.47);
const chargeSound=heard.at(-1);
assert(chargeSound.id==='lanceCharge' && chargeSound.pan<-.8);
assert(Math.abs(actionCues.lanceCharge[2]/chargeSound.rate-boss.windMax)<.02);
charge(m,boss,m.me,.47);
charge(m,boss,m.me,.1);
assert.equal(notes.length,1);
assert.equal(heard.length,5);
boss.blocked=true;
charge(m,boss,m.me,.01);
assert(chargeSound.faded);
assert.equal(boss.lance.phase,'ready');

const patrol=guard(-3);
patrol.squad={};patrol.mesh.userData.motion={phase:.53};
guardStride(m,patrol,.12,.52);guardStep(m);
assert(!steps.length);
guardStride(m,patrol,.12,.49);guardStep(m);
assert.equal(steps[0][0],'metal');
assert(steps[0][3].pan<-.7);
m.time+=.5;
m.env.blocksShot=()=>true;
guardStride(m,patrol,.12,.49);guardStep(m);
assert(steps[1][1]<steps[0][1] && steps[1][3].cutoff===880 && !m.noisePulse);
ambience.missing=true;
actionSound(m,'oreBreak',pos(2),.6,15);
assert.equal(notes.length,2);
audio.vol=0;
actionSound(m,'oreBreak',pos(2),.6,15);
assert.equal(notes.length,2);
ambience.missing=false;audio.vol=.35;

const space={seated:true,game:{audio,ui:{}},time:0,player:{alive:true}};
const warn=(energy,shield=90,hull=100)=>warnPilot(space,{energy,shield,hull});
warn(14);warn(16);space.time=8;warn(15);
assert.equal(heard.length,6);
warn(30);warn(14);warn(14);
assert.equal(heard.length,7);
space.time=14;warn(55,0);warn(55,16);warn(55,45);warn(55,20,24);
assert.equal(heard.length,7);
warn(55,45);warn(55,20);
assert.equal(heard.length,8);
assert(heard.slice(-3).every(x=>x.id==='alertChime'));
console.log('PASS 12 cue definitions, positional calls, interruption, relay, lure, takedown, lance, footsteps, fallback and warning priority');
