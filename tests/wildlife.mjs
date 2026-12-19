import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadHeroes, heroCount } from '../src/heroes.js';
import { buildCreature, animateCreature } from '../src/creatures.js';
import { applyPreset } from '../src/quality.js';
import { disposeTree } from '../src/models.js';
import { react } from '../src/combat.js';
import { startFall, fallPose } from '../src/falls.js';
import { wildlifeClips, patrol, hunt, sampleWild, contact } from '../src/wildlife.js';
import { localModels } from './local-models.mjs';

const {manifest,base} = await localModels('creatures');
const early = buildCreature(651,3,'beast');
assert.ok(!early.userData.hero);
await loadHeroes(base);
assert.equal(heroCount(),7);
animateCreature(early,.02,{});
assert.ok(early.userData.wild);
assert.equal(early.children.length,1);
const joints = {beast:17,raptor:13,crawler:19,spider:18,floater:17,golem:12,flyer:9};
const near = (a,b,e=.0001) => assert.ok(Math.abs(a-b)<e,a+' vs '+b);
let total=0;
for (const plan of Object.keys(manifest.creatures)) {
  const ch=buildCreature(651,3,plan), u=ch.userData, rig=u.wild;
  assert.equal(u.plan,plan);
  assert.equal(u.hero,'creature-'+plan+'.glb');
  const mesh=ch.getObjectByProperty('isSkinnedMesh',true);
  assert.equal(mesh.skeleton.bones.length,joints[plan],plan);
  assert.notEqual(u.body,buildCreature(651,3,plan).userData.body);
  const {position,skinWeight}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++) near(new THREE.Vector4().fromBufferAttribute(skinWeight,i).manhattanLength(),1);
  for (const name of wildlifeClips(plan)) {
    const clip=rig.actions[name].getClip();
    assert.ok(clip.validate() && clip.duration>0);
    total++;
    if (!['Attack','Hit','Death'].includes(name)) for (const track of clip.tracks) {
      const a=track.values, n=track.getValueSize();
      for (let i=0;i<n;i++) near(a[i],a[a.length-n+i],.0002);
    }
    for (const t of [0,.2,.4,.65,1]) {
      sampleWild(rig,name,t);
      ch.updateMatrixWorld(true);
      const point=new THREE.Vector3();
      let low=Infinity;
      for(let i=0;i<position.count;i++) low=Math.min(low,mesh.getVertexPosition(i,point).y);
      assert.ok(Number.isFinite(low) && low>-.03,plan+' '+name+' ground '+low);
      if(name==='Death' && t===1) near(low,0,.006);
    }
  }
  animateCreature(ch,.05,{feeding:true});
  assert.equal(u.pose.action,plan==='golem'?'Guard':'Feed');
  react(ch);
  animateCreature(ch,.04,{});
  assert.equal(u.pose.action,'Hit');
  for(let i=0;i<25;i++) animateCreature(ch,.04,{speed:8,hunting:true});
  assert.equal(u.pose.action,'Hunt');
  const before=u.pose.phase;
  animateCreature(ch,0,{speed:1});
  near(before,u.pose.phase);
  if(plan==='flyer') {
    let glides=0;
    for(let i=0;i<120;i++) {
      animateCreature(ch,.04,{speed:2});
      if(u.pose.action==='Glide') glides++;
    }
    assert.ok(glides>0);
  }
  const height=(x,z)=>.24*x-.17*z;
  const f=startFall(ch,'DeathFront',{type:'ground',height});
  for(let i=0;i<40;i++) fallPose(f,.04);
  near(new THREE.Vector3(0,1,0).applyQuaternion(ch.quaternion)
    .dot(new THREE.Vector3(-.24,1,.17).normalize()),1);
  near(rig.actions.Death.weight,1);
  near(rig.actions.Death.time,1.2);
  applyPreset(0);
  const low=buildCreature(651,3,plan);
  assert.ok(!low.userData.wild);
  near(low.userData.height,u.height); near(low.userData.radius,u.radius);
  for (const state of [{feeding:true},{hunting:true,speed:8},{strike:{elapsed:contact}}])
    animateCreature(low,.04,state);
  fallPose(startFall(low,'DeathBack'),1);
  assert.ok(Number.isFinite(low.userData.body.position.y));
  disposeTree(ch); disposeTree(low);
  applyPreset(2);
}

const roamer={home:new THREE.Vector3(),pos:new THREE.Vector3(),wanderT:0,wanderTo:new THREE.Vector3(),seed:1};
assert.ok(patrol(roamer,.01));
assert.equal(patrol(roamer,6),null);
assert.ok(roamer.feeding);
assert.equal(patrol(roamer,4),null);
assert.ok(!roamer.feeding);
assert.ok(patrol(roamer,4));

for(const hz of [20,30,60,120]) for (const dodge of ['none','cover','distance','behind','lost']) {
  let hits=0,blocked=false;
  const mode={env:{blocksShot:()=>blocked},playerHit:()=>hits++};
  const a={pos:new THREE.Vector3(),mesh:new THREE.Group(),radius:1,height:2,cool:0,level:1};
  const t={pos:new THREE.Vector3(0,0,-2),alive:true,isPlayer:true};
  for(let i=0;i<hz*.94;i++) {
    const time=i/hz;
    if(time>=.28) {
      if(dodge==='cover') blocked=true;
      if(dodge==='distance') t.pos.z=-5;
      if(dodge==='behind') t.pos.z=2;
    }
    if(time<contact-.0001) assert.equal(hits,0);
    hunt(mode,a,dodge==='lost' && time>.28 ? null : t,1/hz);
  }
  assert.equal(hits,dodge==='none'?1:0);
}
console.log('PASS',total,'wildlife clips, ground clearance, transitions, Low, late loading, attack timing and evasion');
