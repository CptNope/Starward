import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { BIOMES, HULL_CLASSES } from '../src/data.js';
import { cabinPlan } from '../src/cabin-plan.js';
import { planDeck } from '../src/deck.js';
import { ambienceCues } from '../src/ambience-cues.js';
import { soundscapeMix as mix, Soundscapes } from '../src/soundscapes.js';

const takes=JSON.parse(readFileSync('tools/soundscapes.json')).sfx;
const ends=new Map();
assert.equal(takes.length,24);
for (const {id,bank,loop} of takes) {
  const [group,at,duration,repeat]=ambienceCues[id];
  assert.equal(group,bank);
  assert.equal(loop,repeat);
  assert.ok(at>(ends.get(bank)||0)+.15 && duration>(loop?4:.2));
  ends.set(bank,at+duration);
}
assert.equal(ends.size,5);
for (const [bank,end] of ends) assert.ok(statSync('sfx/'+bank+'.mp3').size>16000*end);

const pos={x:0,y:0,z:0}, me={pos}, pad={x:0,z:100};
const env={planet:{seed:13},roofs:[],towns:[],sites:[],sheltered:()=>false,pad,waterY:0};
const ground={kind:'ground',env,me,yaw:0,time:0};
for (const biome of BIOMES) {
  env.biome=biome;
  const id=biome.id, wet=['ocean','jungle'].includes(id), wind=wet?'rain':'gust';
  const open=mix(ground);
  assert.deepEqual(Object.keys(open),[id,wind]);
  assert.ok(open[id].gain>0);
  assert.notEqual(mix({...ground,time:11})[wind].gain,open[wind].gain);
  env.roofs=[{minX:-2,maxX:2,minZ:-2,maxZ:2,bottom:4}];
  const inside=mix(ground);
  assert.ok(inside.vent && inside[id].cutoff<1000 && inside[wind].gain<open[wind].gain);
  env.roofs=[];
  if (id==='ocean'||id==='toxic') {
    pos.y=20;
    assert.ok(mix(ground)[id].gain<open[id].gain*.5);
    pos.y=0;
  }
}
env.towns.push({center:{x:18,z:0}});
env.sites.push({kind:'ruins',x:-20,z:0});
assert.ok(mix(ground).port.pan>0 && mix(ground).ruins.pan<0);
ground.yaw=Math.PI;
assert.ok(mix(ground).ruins.pan>0);
pos.z=99;
assert.ok(!mix(ground).port && !mix(ground).ruins && mix(ground).idle);
pos.z=0;
assert.deepEqual(mix({...ground,death:true}),{});

const player={hc:HULL_CLASSES[0],alive:true,st:{speed:200},vel:{length:()=>0},throttle:0};
const space={kind:'space',player,cruise:0};
const idle=mix(space);
assert.deepEqual(Object.keys(idle),['idle']);
player.throttle=1;
const chase=mix(space);
assert.ok(chase.idle.rate>idle.idle.rate);
assert.ok(mix({...space,seated:true}).thrust.cutoff<chase.thrust.cutoff);
assert.ok(mix({...space,cruise:1}).cruise);
for (const {id:cls} of HULL_CLASSES) {
  const plan=cabinPlan(cls), deck=planDeck({cls,seed:14});
  for (const [station,cue] of [['helm','bridge'],['bench','workshop'],['power','reactor']]) {
    const q=plan.stations.find(s=>s.id===station);
    const layers=mix({kind:'cabin',env:{plan,home:true},me:{pos:q},yaw:0});
    assert.ok(layers.vent && layers[cue],cls+' '+station);
  }
  const m={kind:'interior',env:{deck,ship:{}},me:{pos:deck.captain},yaw:0};
  assert.ok(mix(m).bridge);
  m.env.ship.derelict=true;
  assert.deepEqual(Object.keys(mix(m)),['vent']);
}

// A late decode must never launch the old scene. Missing files are tried once.
const requests=[];
globalThis.fetch=async url=>{
  requests.push(url);
  return {ok:!url.includes('decks'),arrayBuffer:async()=>null};
};
const param=()=>({setTargetAtTime(x){ assert.ok(Number.isFinite(x)); this.value=x; }});
const node=()=>({connect(n){return n;},disconnect(){this.disconnected=true;}});
const sources=[];
const ctx={currentTime:0,createGain:()=>({...node(),gain:param()}),
  createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
  decodeAudioData:async()=>({duration:36}),
  createBufferSource(){
    const src={...node(),playbackRate:param(),start(){},stop(t){this.stopped=t;}};
    sources.push(src);
    return src;
  }};
const a=new Soundscapes(ctx,node());
function tick(m,vol=1) { ctx.currentTime+=.1; a.update(m,vol); }
tick(space);
tick(null);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(sources.length,0);
tick(space);
const motor=a.loops.get('thrust').src;
assert.ok(motor.loop && motor.loopStart>0 && motor.loopEnd<20);
player.boosting=true;
for (let i=0;i<12;i++) tick(space);
assert.equal(a.shots.size,1);
assert.equal(a.loops.get('thrust').src,motor);
const intro=ground.intro={progress:0};
tick(ground);
assert.ok(a.loops.get('thrust').src===motor && a.shots.size===0);
intro.progress=.16;
tick(ground);
assert.equal(a.shots.size,1);
tick(ground,0);
assert.ok(motor.stopped);
motor.onended();
assert.ok(motor.disconnected);
intro.progress=.84;
tick(ground);
assert.equal(a.shots.size,0);
await new Promise(resolve=>setImmediate(resolve));
for (let i=0;i<10;i++) tick({...space,seated:true});
assert.ok(!a.loops.has('bridge') && a.loops.has('idle'));
assert.equal(requests.filter(url=>url.endsWith('decks.mp3')).length,1);
tick(null);
assert.equal(a.loops.size,0);
assert.equal(a.bus.gain.value,0);
console.log('PASS 24 cues, 8 biomes, 8 hulls, spatial mix, transition edges, missing bank and disposal');
