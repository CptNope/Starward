import assert from 'node:assert/strict';
import { localModels } from './local-models.mjs';
import { genUniverse } from '../src/gen/universe.js';
import { buildCharacter, animateCharacter, disposeTree } from '../src/models.js';
import { loadHeroes } from '../src/heroes.js';
import { applyPreset } from '../src/quality.js';
import { crewPose } from '../src/crew-poses.js';
import { helmets, syncHelmet } from '../src/headgear.js';
import { cuts, marks, identity, sculpt } from '../src/head-sculpt.js';
import { PERSONAL_GEAR } from '../src/data.js';
import { Box3 } from 'three';

const U=genUniverse('STARWARD');
const human=U.species[0], alien=U.species[1];
assert.deepEqual(helmets,PERSONAL_GEAR.suit.base);
for (const sp of [human,alien]) {
  const before=identity(sp,439);
  assert.deepEqual(identity(sp,439),before);
  for (const cut of cuts) for (const mark of [...marks,'none']) {
    assert.deepEqual(identity(sp,439,{cut,mark}),{...before,cut,mark});
  }
  assert.deepEqual(identity(sp,439,{cut:'missing',mark:'missing'}),before);
  for (const coarse of [true,false]) {
    const {geo,open,depth}=sculpt(sp,before,coarse);
    const p=geo.attributes.position;
    assert.ok(p.count>=(coarse?900:3500));
    const upper=p.getY(p.count-1), lower=p.getY(1);
    open(.9);
    assert.equal(p.getY(p.count-1),upper);
    assert.ok(p.getY(1)<lower-.1);
    open(0);
    assert.equal(p.getY(1),lower);
    for (const y of [-.6,-.25,0,.5]) assert.ok(depth(.34,y)<-.5 && depth(.34,y)===depth(-.34,y));
    geo.dispose();
  }
}

const {base}=await localModels('characters');
const suit={base:'Combat Armor',tier:2};
const actor=(role,sp=human)=>buildCharacter(sp,139,0x357997,{role,fieldHead:true,companion:true,suit,jointed:true});
const early=actor('captain');
const first=early.userData.appearance;
assert.equal(first.head.visible,false);
await loadHeroes(base);
animateCharacter(early,.01);
assert.ok(early.userData.motion);
assert.equal(first.mount.parent,early.userData.head);
assert.equal(first.collar.parent,early.userData.spine);
assert.equal(first.helmet.parent,first.mount);
assert.equal(first.mount.scale.x,1);
disposeTree(early);
for (const role of ['captain','scientist','smuggler','medic','soldier','engineer','pilot']) {
  for (const sp of [human,alien]) {
    const model=actor(role,sp), u=model.userData, a=u.appearance;
    assert.ok(u.motion && a);
    const skin=model.getObjectByProperty('isSkinnedMesh',true).geometry;
    assert.ok(skin.userData.shared && skin.userData.openCollar);
    const muzzle=u.muzzle;
    for (const base of helmets) {
      const old=a.helmet;
      syncHelmet(model,{base,tier:4});
      assert.ok(old.userData.retired && !old.parent);
      const helmet=a.helmet;
      syncHelmet(model,{base,tier:4});
      assert.equal(a.helmet,helmet);
      for (const action of ['Talk','Listen','Console','Repair']) {
        crewPose(model,.036,{},action,.83,1);
        model.updateMatrixWorld(true);
        const box=new Box3().setFromObject(helmet);
        assert.ok(box.max.y>1.82*sp.height && box.max.y<2.65*sp.height);
      }
    }
    syncHelmet(model,null);
    assert.equal(a.head.visible,true);
    assert.equal(a.head.children.length,1);
    assert.equal(a.collar.children.length,1);
    assert.equal(u.muzzle,muzzle);
    disposeTree(model);
  }
}
const original=buildCharacter(human,1,0x556677,{role:'captain'});
assert.ok(!original.getObjectByProperty('isSkinnedMesh',true).geometry.userData.openCollar);
disposeTree(original);
applyPreset(0);
const low=actor('pilot',alien);
assert.ok(!low.userData.motion && low.userData.appearance.helmet);
disposeTree(low);
console.log('PASS sculpt, identity, suit families, tier changes, eight rigs, late loads, Low and equipment anchors');
