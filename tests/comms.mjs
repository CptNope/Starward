import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Vector3 } from 'three';
import { Comms, conversationNear, voiceFor } from '../src/comms.js';
import { characterTone, resonances } from '../src/voice-style.js';
import { lines } from '../src/voice-cues.js';
import { settlementCues } from '../src/settlement-cues.js';
import { soundscapeMix } from '../src/soundscapes.js';
import { npcLine } from '../src/gen/universe.js';
import { RNG } from '../src/rng.js';

const script=JSON.parse(readFileSync('tools/voices.json')).lines;
const ends=new Map();
let count=0;
for (const [group,entries] of Object.entries(script)) for (const [key,text] of Object.entries(entries)) {
  assert.equal(lines[key].text,text);
  for (const actor of group==='computer'?['computer']:['a','b','c','d']) {
    const [bank,offset,seconds]=lines[key][actor];
    assert.ok(offset>(ends.get(bank)||0)+.1 && seconds>.1);
    ends.set(bank,offset+seconds);
    count++;
  }
}
assert.equal(count,386);
for (const [bank,end] of ends) assert.ok(statSync('sfx/'+bank+'.mp3').size>7000*end);
assert.equal(Object.keys(settlementCues).length,12);
const u={systems:[{name:'Waystation'}],factions:[{name:'Test'}]};
for (const t of 'gruff cheerful paranoid curious greedy loyal weary boastful pious sarcastic nervous stoic'.split(' ')) {
  for (let n=1;n<45;n++) {
    const l=npcLine(u,{traits:[t],faction:0},new RNG(n),'Home');
    assert.ok(lines[l.greetKey].a && lines[l.rumorKey].b);
    if (!['loyal0','loyal1','boastful1'].includes(l.greetKey)) assert.equal(l.greet,lines[l.greetKey].text);
  }
}

const cast=new Set();
for (const trait of ['gruff','cheerful','nervous','sarcastic','loyal','curious','weary','pious','paranoid','stoic','greedy','boastful']) {
  for (let seed=0;seed<6;seed++) {
    const npc={traits:[trait],seed,species:1};
    const actor=voiceFor(npc);
    cast.add(actor);
    assert.equal(voiceFor({...npc,role:'pilot',fieldXP:100}),actor);
    for(const head of Object.keys(resonances)) {
      const wet=characterTone(npc,{head},1), dry=characterTone(npc,{head},0);
      assert.ok(wet.mix===1 && wet.rate>.85 && wet.rate<1.15);
      assert.equal(dry.mix,0);
      assert.equal(characterTone({...npc,species:0},{head},1).mix,0);
    }
  }
}
assert.deepEqual(cast,new Set(['a','b','c','d']));
assert.equal(voiceFor(null),'computer');
assert.equal(ends.size,21);

const v=x=>new Vector3(x,0,0);
const people=[v(-3),v(3)];
const town={id:'port',seed:42,center:v(0),district:{},people,relay:v(24),breaker:v(49),receiving:v(55)};
const env={towns:[town],pad:v(90),sites:[],roofs:[],planet:{seed:1},biome:{id:'ice'},sheltered:()=>false};
const actors=people.map((pos,i)=>({pos,npc:{name:'Local',seed:i,role:'merchant'},townId:'port',team:'p',alive:true}));
const m={env,kind:'ground',me:{pos:v(0),lastHit:-10},actors,time:1,yaw:0};
for (const [trade,id,role] of [['food','exchange','merchant'],['med','outpost','scientist'],['ore','quarry','engineer']]) {
  town.district.trade=trade;
  actors[0].npc.role=role;
  const mix=soundscapeMix(m);
  assert.ok(mix[id] && mix.bazaar.pan<0 && mix.infirmary.pan>0);
  assert.deepEqual(conversationNear(m,0).map(x=>x.key),[trade+'A',trade+'B']);
}
actors[0].alive=false;
assert.deepEqual(conversationNear(m,0),[]);
actors[0].alive=true;
m.me.pos=v(140);
assert.ok(!soundscapeMix(m).quarry && !conversationNear(m,0).length);
m.me.pos=v(0);
assert.notEqual(voiceFor(actors[0].npc),voiceFor(actors[1].npc));
const watch={members:new Map(actors.map(a=>[a.npc,{mesh:{position:a.pos},path:[],post:{id:'bridge'}}]))};
const cabin={...m,kind:'cabin',env:{watch}};
assert.equal(conversationNear(cabin,1).length,2);
actors[1].npc.injured=true;
assert.equal(conversationNear(cabin,1).length,1);
watch.members.get(actors[0].npc).post.id='bunk';
assert.deepEqual(conversationNear(cabin,1),[]);

globalThis.document={hidden:false};
const play=[], stop=[];
const node=()=>({connect(to){return to;},disconnect(){}});
const ctx={currentTime:5,createGain:()=>({...node(),gain:{setTargetAtTime(){}}}),
  createBiquadFilter:()=>({...node(),frequency:{}}),
  createBufferSource:()=>({...node(),playbackRate:{},start(t,at){play.push(at);},stop(){stop.push(1);}})};
const game={mode:m,settings:{},audio:{vol:.35,ctx,master:node()},ui:{modal:null,toast(){}}};
const c=new Comms(game), tick=()=>new Promise(resolve=>setImmediate(resolve));
let resolve;
c.load=bank=>bank==='greetings-b' ? new Promise(r=>resolve=r) : Promise.resolve({duration:100});
c.dialog(actors[0].npc,'gruff0');
c.dialog(actors[1].npc,'rumor1');
await tick();
resolve({duration:100});
await tick();
assert.deepEqual(play,[lines.rumor1.a[1]]);
c.computer('shield');
assert.equal(c.current.key,'rumor1');
c.stop();
c.computer('shield');
await tick();
assert.equal(c.current.key,'shield');
c.computer('interrupt');
c.crew(actors[1].npc,'hold');
assert.equal(c.current.key,'shield');
document.hidden=true;
c.update();
assert.ok(!c.current && stop.length===2);
document.hidden=false;
c.computer('shield');
assert.ok(!c.current);
c.load=async()=>null;
c.dialog(actors[1].npc,'checkIn');
await tick();
assert.ok(!c.current);
game.settings.voiceVol=0;
c.dialog(actors[0].npc,'gruff0');
assert.ok(!c.current);
// A stalled request should start a silent performance, even during the
// second half of a greeting. Finishing that request must not restart it.
game.settings.voiceVol=1;
const replies=[];
game.ui.crewView={
  reply:(...args)=>replies.push(args), listen:()=>{}, sync:()=>{},
};
c.load=()=>new Promise(r=>resolve=r);
c.dialog(actors[1].npc,'gruff0','rumor0');
ctx.currentTime+=5;
c.update();
assert.deepEqual(replies,[['gruff0',true,'rumor0'],['gruff0',false,'rumor0']]);
assert.ok(!c.current);
const plays=play.length;
resolve({duration:100});
await tick();
assert.equal(play.length,plays);
let first=true;
c.load=()=>first ? (first=false,Promise.resolve({duration:100})) : new Promise(r=>resolve=r);
c.dialog(actors[1].npc,'gruff0','rumor0');
await tick();
c.current.sources[0].onended();
ctx.currentTime+=5;
c.update();
assert.deepEqual(replies[replies.length-1],['rumor0',false,undefined]);
resolve({duration:100});
await tick();
assert.equal(play.length,plays+1);
console.log('PASS 386 speech takes, 12 sound cues, districts, live speakers, priority, mute, missing files and late loads');
