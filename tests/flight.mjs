import assert from 'node:assert/strict';
import * as T from 'three';
import { displayClock, flightWarning, panelLayout } from '../src/helm.js';
import { FrameGovernor, applyPreset } from '../src/quality.js';
import { drivePlumes, distantFleet } from '../src/flight-art.js';
import { buildShip } from '../src/ships.js';
import { disposeTree } from '../src/models.js';
import { localModels } from './local-models.mjs';
import { loadHeroes } from '../src/heroes.js';
import { HULL_CLASSES } from '../src/data.js';

const tick=displayClock();
assert(tick(0,'ship','120'));
assert(!tick(.01,'ship','130'));
assert(tick(.02,'lock','130'));
assert(!tick(.3,'lock','130'));
assert(tick(.31,'lock','140'));
assert(tick(0,'lock','140'));
const stats={hull:20,shield:0,energy:10};
assert.equal(flightWarning(stats),'Hull critical');
stats.hull=100;
assert.equal(flightWarning(stats),'Shields offline');
stats.shield=5;
assert.equal(flightWarning(stats),'Low energy');
stats.energy=100;
assert.equal(flightWarning(stats),'Low shields');
stats.shield=100;
assert.equal(flightWarning(stats),'');
for (const [w,h] of [[375,667],[390,844],[667,375],[844,390],[1366,768],[2560,1080]]) {
  for(const touch of [false,true]) {
    const {x,y,unit,vertical}=panelLayout(w,h,touch);
    assert(x-5.53*unit>=0 && x+5.53*unit<=w);
    assert(y-vertical>h/2 && y+vertical<=h);
    if (touch) assert(x+5.53*unit<w-220 || y+vertical<h-188);
  }
}

// Check the floor, recovery and pause behavior at simulated frame rates.
let changes=0, drops=0;
const game={tier:2,settings:{autoQuality:true},applyResolution(){changes++},
  setTier(t){this.tier=t;drops++;this.applyResolution()}};
const g=new FrameGovernor(game);
const run=(n,hz,play=true)=>{for(let i=0;i<n;i++)g.sample(1/hz,play)};
run(300,20,false);
assert.equal(changes,0);
run(21,20);
for(let i=0;i<20;i++){run(10,20);g.sample(.7)}
assert.equal(changes,0);
run(240,20);
assert.equal(drops,1);
assert.equal(changes,5);
assert.equal(g.scale,.85);
run(1400,60);
assert.equal(g.scale,1);
game.settings.autoQuality=false;
run(600,20);
assert.equal(drops,1);

globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
const {base,manifest}=await localModels('hulls');
await loadHeroes(base);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,16/9,1,210000);
const jets=drivePlumes(scene),traffic=distantFleet(scene);
const mesh=scene.getObjectByName('Drive plumes'),dots=scene.getObjectByName('Distant traffic');
const files=new Set();
for(const tier of [0,1,2]){
  applyPreset(tier);
  for(const {id,size} of HULL_CLASSES) for(const seed of [0,8]){
    const ship=buildShip(seed,size*2.2,0x55bbee,id);
    ship.userData.size=size*2.2;
    const p={mesh:ship,alive:true,isPlayer:true,throttle:.6,quat:ship.quaternion,pos:ship.position};
    const space={player:p,ships:[p],cruise:0,time:1};
    if (tier) files.add(ship.userData.hero);
    jets(space);
    assert(mesh.visible);
    const {attributes,instanceCount}=mesh.geometry;
    assert.equal(instanceCount,ship.userData.engines[0].geometry.attributes.position.count);
    assert(instanceCount>0 && attributes.nozzle.array.every(Number.isFinite));
    const idle=mesh.material.uniforms.power.value;
    p.boosting=true;jets(space);
    assert(mesh.material.uniforms.power.value>idle);
    space.seated=true;jets(space);assert(!mesh.visible);
    disposeTree(ship);
  }
}
assert.deepEqual(files,new Set(Object.values(manifest.hulls).flat()));
const ship=buildShip(8,1,0x55bbee,'fighter');
const npc={mesh:ship,pos:ship.position,radius:5,alive:true};
const space={ships:[npc]};
function project(d) {
  npc.pos.z=-d;
  traffic(space,camera,720);
  assert.equal(npc.pos.z,-d);
  assert(npc.alive);
  return ship.visible;
}
assert(project(100));
assert(!project(2000));
assert(dots.visible && dots.geometry.drawRange.count===1);
assert(!project(1300));
assert(project(1050));
assert(project(1300));
space.target=npc;
assert(project(2000) && !dots.visible);
space.target=null;
npc.ally=true;
assert(project(2000));
npc.ally=false;
npc.alive=false;
traffic(space,camera,720);
assert(!dots.visible);
disposeTree(ship);disposeTree(scene);
console.log('PASS all hulls, plumes, traffic hysteresis, warnings, panel bounds and governor');
