// Exercise the shipped GLBs and actual runtime with local files and no WebGL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadHeroes, heroCount } from '../src/heroes.js';
import { buildCharacter, animateCharacter, muzzleWorld, disposeTree } from '../src/models.js';
import { applyPreset } from '../src/quality.js';
import { genUniverse } from '../src/gen/universe.js';
import { travel, clips } from '../src/motion.js';

const manifest = JSON.parse(await readFile('models/manifest.json'));
const base = 'https://models.invalid/';
const fetchBlob = globalThis.fetch;
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
globalThis.Image = class {
  height = 1;
  set src(url) { queueMicrotask(() => this.onload()); }
};
globalThis.ProgressEvent = class {};
globalThis.fetch = async input => {
  const url = input.url || input;
  if (url.startsWith('blob:')) return fetchBlob(input);
  assert.ok(url.startsWith(base));
  const file = url.slice(base.length);
  if (file === 'manifest.json') return Response.json({ characters: manifest.characters });
  return new Response(await readFile('models/' + file));
};
const U = genUniverse('STARWARD');
function actor(role) {
  return buildCharacter(U.species[role === 'ranger' ? 1 : 0], 7, 0x778899,
    { role: role === 'ranger' ? 'scientist' : role, companion: true });
}
function advance(ch, frames, state = {}, hz = 60) {
  for (let i = 0; i < frames; i++) animateCharacter(ch, 1/hz, state);
}
const near = (a,b,t=.0001) => assert.ok(Math.abs(a-b)<t, a+' vs '+b);
// Start before GLB decode and attach personal equipment on the fallback.
const early = actor('captain'), socket = early.userData.muzzle;
const pack = new THREE.Group();
early.userData.spine.add(pack);
assert.ok(!early.userData.motion);
await loadHeroes(base);
assert.equal(heroCount(), 8);
advance(early, 2);
assert.ok(early.userData.motion);
assert.equal(early.userData.muzzle, socket);
assert.equal(early.userData.gun.parent, early.userData.handR);
assert.equal(pack.parent, early.userData.spine);
assert.equal(early.children.length, 1);
for (const role of Object.keys(manifest.characters)) {
  const ch = actor(role), u = ch.userData, m = u.motion;
  assert.equal(u.hero, 'character-'+role+'.glb');
  const mesh = ch.getObjectByProperty('isSkinnedMesh', true);
  assert.equal(mesh.skeleton.bones.length, 15);
  assert.equal(u.gun.parent, u.handR);
  const { skinWeight, position } = mesh.geometry.attributes;
  for (let i=0; i<position.count; i++)
    near(new THREE.Vector4().fromBufferAttribute(skinWeight,i).manhattanLength(),1);
  for (const name of clips) {
    const clip = m.actions[name].getClip();
    assert.ok(clip.validate() && clip.duration>0);
    if (name==='Jump' || name==='Land') continue;
    for (const track of clip.tracks) {
      const k = track.getValueSize(), a = track.values;
      for (let j=0; j<k; j++) near(a[j],a[a.length-k+j]);
    }
  }
  // Check both boots during load-bearing frames in world units, independently
  // of species height. A full cycle is 1.672 units at standard height.
  const scale = u.height/2.3, state = { speed: 2.28*scale };
  advance(ch, 60, state);
  for (const [index,boot] of [u.bootL,u.bootR].entries()) {
    m.phase = index/2;
    let start;
    for (let f=0; f<=11; f++) {
      if (f) advance(ch, 1, state, 30);
      else animateCharacter(ch, 0, state);
      const point = boot.localToWorld(new THREE.Vector3(0,-.14,-.1)).divideScalar(scale);
      start ??= point.z;
      near(point.y,0,.003);
      near(point.z-start, f*2.28/30,.003);
    }
  }
  advance(ch,50,{speed:9,aim:1,pitch:.16});
  assert.ok(m.actions.Jog.weight>.99);
  assert.ok(muzzleWorld(ch).z < -.6);
  disposeTree(ch);
}

const a=actor('engineer'), b=actor('engineer'), m=a.userData.motion;
assert.notEqual(a.userData.hipL,b.userData.hipL);
assert.equal(a.getObjectByProperty('isSkinnedMesh',true).geometry,b.getObjectByProperty('isSkinnedMesh',true).geometry);
advance(a,30,{speed:2.28},30);
advance(b,60,{speed:2.28});
near(m.phase,b.userData.motion.phase);
for (const [name,state] of [
  ['Sprint',{speed:14.4}],['Back',{speed:2,forward:-1}],
  ['StrafeL',{speed:2,forward:0,right:-1}],['StrafeR',{speed:2,forward:0,right:1}],
  ['Idle', travel(a,.016,0,0)], ['Jump',{grounded:false,velocity:4}],
]) {
  advance(a,40,state);
  assert.ok(m.actions[name].weight>.99,name);
}
advance(a,6);
assert.ok(m.actions.Land.weight>.8);
advance(a,60);
assert.ok(m.actions.Idle.weight>.99);
for (const sign of [1,-1]) {
  for (let i=0; i<45; i++) { a.rotation.y+=sign*.025; advance(a,1); }
  assert.ok(m.actions[sign===1?'TurnL':'TurnR'].weight>.99);
}
a.rotation.y=Math.PI/2;
near(travel(a,.02,-.1,0).forward,1);
assert.equal(travel(a,.02,40,0).speed,0);
assert.equal(travel(a,0,.1,.2).speed,0);
applyPreset(0);
const low = actor('captain');
assert.ok(!low.userData.motion && !low.userData.hero);
advance(low,30,{speed:3,grounded:false});
assert.ok(Number.isFinite(muzzleWorld(low).y));
console.log('PASS 8 Blender rigs, 88 clips, walk contacts, directional movement, air/land, sockets and Low');
