import assert from 'node:assert/strict';
import * as T from 'three';
import { HULL_CLASSES } from '../src/data.js';
import { applyPreset } from '../src/quality.js';
import { playerHull } from '../src/ships.js';
import { localModels } from './local-models.mjs';
import { loadHeroes } from '../src/heroes.js';
import { links } from '../src/machinery-data.js';
import { cabinDoors, flightControls, sample } from '../src/machinery.js';
import { dockPose, deckHeight, parkedHeight, padYaw, rampAt, rampLane } from '../src/undercarriage.js';
import { cabinPlan } from '../src/cabin-plan.js';
import { disposeTree } from '../src/models.js';
import { syncHull, recoil } from '../src/loadout.js';

globalThis.document={createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){}
})})};
const near=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const v=new T.Vector3(), box=new T.Box3(), rotation=new T.Quaternion();
const {base}=await localModels('hulls');
for (const part of Object.values(links)) {
  assert.equal(part.keys.length,31);
  for (const key of part.keys) near(Math.hypot(...key.slice(3)),1);
  for (const [paint,...face] of part.faces) {
    assert.ok(paint>=0 && paint<7 && face.length>=3);
    assert.ok(face.every(i=>part.vertices[i].every(Number.isFinite)));
  }
}
const player={ship:{name:'Wayfarer'},equip:{weapon1:{id:1,base:'Railgun',tier:1,weapon:{}}}};
for (const tier of [1,2,0]) {
  if (tier===2) await loadHeroes(base);
  applyPreset(tier);
  for (const hc of HULL_CLASSES) {
    player.ship.cls=hc.id;
    const ship=playerHull(player,hc.size*1.4);
    assert.equal(!!ship.userData.hero,tier===2);
    ship.rotation.y=padYaw;
    syncHull(ship,player);
    const rest=parkedHeight, radius=ship.userData.radius, muzzle=ship.userData.muzzles[0].clone();
    const kit=dockPose(ship,rest,0);
    for (let i=0;i<=100;i++) {
      const t=i/100;
      assert.equal(dockPose(ship,rest,t),kit);
      ship.updateMatrixWorld(true);
      for (const leg of kit.legs) {
        leg.shoe.getWorldQuaternion(rotation);
        near(v.set(0,1,0).applyQuaternion(rotation).y,1);
        const floor=box.setFromObject(leg.shoe,true).min.y;
        assert.ok(floor>=deckHeight-.001);
        if (t>=.6) near(floor,deckHeight);
      }
      if (t<=.68) near(kit.ramp.rotation.x,0);
      if (t<=.79) near(kit.hatch.progress,0);
      assert.ok(box.setFromObject(kit.tongue,true).min.y>=deckHeight-.001);
    }
    near(ship.position.y,rest);
    near(kit.hatch.progress,1);
    const endpoint=kit.tongue.localToWorld(v.set(0,0,2.6));
    near(endpoint.y-deckHeight,rampAt(endpoint.x,endpoint.z),.025);
    assert.ok(endpoint.length()<9);
    assert.equal(ship.userData.radius,radius);
    near(ship.userData.muzzles[0].distanceTo(muzzle),0);
    const gun=ship.userData.guns[0];
    gun.elapsed=0; recoil(ship,.04);
    assert.ok(gun.slide.position.z>.28);
    recoil(ship,.2); near(gun.slide.position.z,0);
    delete player.equip.weapon1;
    syncHull(ship,player);
    assert.equal(ship.userData.parking,kit);
    assert.equal(ship.getObjectByName('External equipment').parent,kit.hull);
    player.equip.weapon1={id:1,base:'Railgun',tier:1,weapon:{}};
    dockPose(ship,rest,0);
    near(ship.position.y,rest+55);
    disposeTree(ship);
  }
}
const ctrl=new T.Group(), rotationCheck=new T.Vector3();
const update=flightControls(ctrl,new T.Group());
update({player:{throttle:1},stickYaw:1,stickPitch:1,stickRoll:-1});
near(ctrl.getObjectByName('throttle').position.y,-3.9);
near(ctrl.getObjectByName('Roll').rotation.z,.84);
near(ctrl.getObjectByName('Gimbal').rotation.z,.32);
near(ctrl.getObjectByName('Pitch').rotation.x,.62);
const plan=cabinPlan('dreadnought');
const {doors,update:sense}=cabinDoors(ctrl,plan);
const crew=new Map([[1,{mesh:{position:{x:1,z:plan.gates[0]}}}]]);
sense(.05,null,crew);
near(doors[0].progress,1);
crew.clear();sense(.5,null,crew);
near(doors[0].progress,0);
sense(.05,{x:0,z:plan.gates[1]},crew);
near(doors[1].progress,1);
sample(doors[1].leaves[0],1).getWorldPosition(rotationCheck);
assert.ok(rotationCheck.x < -plan.opening(plan.gates[1]));
const foot=new T.Vector3(0,0,3.65).applyAxisAngle(new T.Vector3(0,1,0),padYaw);
assert.ok(rampLane(foot,{x:0,z:0}));
near(foot.length(),4.53);
assert.equal(rampAt(7,0),null);
disposeTree(ctrl);
console.log('PASS 12 mechanisms, 8 hulls, 3 model paths, footpad contact, ramp, retraction, recoil, sensors and controls');
