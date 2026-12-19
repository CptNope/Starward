import assert from 'node:assert/strict';
import { localModels } from './local-models.mjs';
import { loadHeroes } from '../src/heroes.js';
import { genUniverse } from '../src/gen/universe.js';
import { buildCharacter, disposeTree, animateCharacter } from '../src/models.js';
import { applyPreset } from '../src/quality.js';
import { dressArmor, showDamage, condition } from '../src/armor.js';
import { families, materials, suitStyle } from '../src/suit-material.js';
import { PERSONAL_GEAR } from '../src/data.js';

const U=genUniverse('STARWARD');
const gear={suit:{tier:3,base:'Flight Suit',maker:U.factions[2].makers[0]},implant:{tier:1},shieldgen:{tier:4}};
assert.deepEqual(Object.keys(families),PERSONAL_GEAR.suit.base);
assert.equal(suitStyle(gear.suit,{},U).badge.id,2);
assert.equal(suitStyle(gear.suit,{},U,0).badge.id,0);
assert.equal(suitStyle(gear.suit,{badge:0},U,2).badge.id,0);
assert.equal(suitStyle(gear.suit,{badge:'none'},U,1).badge,null);
assert.deepEqual([1,.81,.8,.51,.5,.26,.25,0,-1].map(condition),[0,0,1,1,2,2,3,3,3]);
const {base}=await localModels('characters');
function create(role='captain',species=0) {
  return buildCharacter(U.species[species],43,0x4499bb,{role,companion:true,jointed:true,fieldHead:true,playerGear:true});
}
const first=create();
dressArmor(first,{gear,universe:U});
const initial=first.userData.armor, muzzle=first.userData.muzzle;
showDamage(first,.2);
assert.ok(initial.hidden.length>4 && initial.hidden.every(m=>!m.visible));
await loadHeroes(base);
animateCharacter(first,.02);
assert.ok(first.userData.motion && first.userData.armor!==initial);
assert.equal(first.userData.armor.stage,3);
assert.equal(first.userData.muzzle,muzzle);
assert.ok(initial.roots.every(o=>!o.parent));
assert.equal(first.getObjectsByProperty('name','Personal equipment').length,1);
for (const [role,sp] of [['pilot',0],['captain',0],['scientist',1],['medic',0],['engineer',2],['soldier',1],['smuggler',3],['scientist',0]]) {
  const actor=create(role,sp);
  const u=actor.userData, skin=actor.getObjectByProperty('isSkinnedMesh',true);
  const socket=u.muzzle;
  for (const [i,name] of Object.keys(families).entries()) {
    gear.suit.base=name;
    const look={badge:i,finish:materials[i]};
    dressArmor(actor,{gear,universe:U,look});
    const a=u.armor;
    assert.equal(a.material.name,materials[i]);
    assert.equal(skin.visible,false);
    assert.equal(actor.getObjectsByProperty('name','insignia-'+i).length,2);
    assert.equal(actor.getObjectsByProperty('name','armor-Boot').length,2);
    assert.equal(actor.getObjectsByProperty('name','armor-Shoulder').length,2);
    assert.equal(actor.getObjectsByProperty('name','armor-Glove').length,2);
    assert.equal(actor.getObjectByName('Suit torso').parent,u.spine);
    assert.equal(actor.getObjectByName('Greave L').parent,u.kneeL);
    assert.equal(actor.getObjectByName('Bracer R').parent,u.elR);
    assert.equal(actor.getObjectByName('Personal equipment').parent,u.spine);
    assert.equal(actor.userData.muzzle,socket);
    for (const state of [{speed:5},{aim:1},{kick:1},{grounded:false}]) {
      animateCharacter(actor,.05,state);
      actor.updateMatrixWorld(true);
      for (const root of a.roots) root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    }
    showDamage(actor,.21);
    assert.equal(a.wear.value,1);
    assert.equal(first.userData.armor.stage,3);
    showDamage(actor,1);
    assert.equal(a.wear.value,0);
    assert.equal(first.userData.armor.stage,3);
    assert.equal(a.status.material.color.getHex(),0x4ddbc9);
    dressArmor(actor,{gear:{},universe:U});
    assert.ok(skin.visible && !u.armor && a.roots.every(o=>!o.parent));
  }
  disposeTree(actor);
}
disposeTree(first);
applyPreset(0);
const low=create('engineer',3);
dressArmor(low,{gear,universe:U});
assert.ok(low.getObjectByName('proxy-pack').visible);
const originals=low.userData.armor.hidden;
dressArmor(low,{gear:{},universe:U});
assert.ok(originals.length && originals.every(m=>m.visible));
disposeTree(low);
console.log('PASS armor, materials, faction selection, wear isolation, eight rigs, Low, late binding and unequip');
