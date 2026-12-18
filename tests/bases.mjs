import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { newPlayer, shipStats } from '../src/player.js';
import { applyExposure } from '../src/ecology.js';
import { makeGroundEnv } from '../src/ground.js';
import { baseAt, baseAction, capacity, stored, inspectSite, suggestSite, hopper, socket } from '../src/bases.js';

const U = genUniverse('STARWARD'), player = newPlayer(U);
const game = { U, player, save: () => true };
const checked = new Set();
function land(sys,planet) {
  const env = makeGroundEnv(game,sys,planet);
  env.refreshBase = () => {};
  game.mode = { kind:'ground', env, actors:[], crates:[], yaw:0.8, me:{ hp:50, pos:{x:10,y:0,z:10} } };
  return game.mode;
}
const act = (action,value) => baseAction(game,action,value);
for (const entry of U.systems) {
  const sys = getSystem(U,entry.id);
  for (const planet of sys.planets) {
    if (checked.has(planet.biome)) continue;
    const m = land(sys,planet), env = m.env;
    assert.equal(baseAt(player,sys,planet), undefined);
    assert.match(inspectSite(m,{x:0,z:0,turn:0}),/landing/);
    for (const area of [...env.sites,...env.zones,...env.formations,...env.surface.deposits,...env.surface.caches]) {
      m.me.pos = {x:area.x+20,z:area.z};
      assert.equal(typeof inspectSite(m,{x:Math.round(area.x),z:Math.round(area.z),turn:0}),'string');
    }
    m.me.pos = {x:10,z:10};
    const site = suggestSite(m);
    assert.ok(site,planet.biome);
    // The preview and the charged action must agree, including on a blocked site.
    player.parts=11; player.cargo={ore:12};
    m.actors.push({pos:site});
    assert.match(act('shelter',site),/Occupied/);
    m.actors.length=0;
    env.scenery.push({...site,r:2});
    assert.match(act('shelter',site),/vegetation/);
    env.scenery.length=0;
    assert.equal(player.parts,11);
    assert.equal(player.cargo.ore,12);
    player.parts=0;
    assert.ok(act('shelter',site));
    assert.equal(player.cargo.ore,12);
    player.parts=11;
    game.save = () => false;
    assert.ok(act('shelter',site));
    assert.equal(env.base,undefined);
    assert.equal(player.parts,11);
    game.save = () => true;
    assert.equal(act('shelter',site),null);
    assert.ok(act('shelter',site));
    assert.ok(act('store','cargo/ore'));
    const b = env.base;
    m.me.pos = {x:b.x,y:b.floor,z:b.z};
    const stats = {pShieldMax:100,pShieldRegen:4,hazard:1};
    m.me.shield=0; m.me.lastHit=0;
    applyExposure(m.me,stats,env,6,1,null);
    assert.equal(m.me.shield,4);
    assert.equal(capacity(env.base),12);
    const before = JSON.stringify(player);
    game.save = () => false;
    assert.ok(act('solar'));
    assert.ok(act('store','gear/'+player.inventory[0].id));
    assert.equal(JSON.stringify(player),before);
    assert.equal(env.base,b);
    game.save = () => true;
    assert.ok(act('drill'));
    assert.equal(act('solar'),null);
    applyExposure(m.me,stats,env,7,1,null);
    assert.equal(m.me.shield,12);
    assert.equal(act('drill'),null);
    assert.equal(act('vault'),null);
    assert.ok(act('vault'));
    assert.equal(player.parts,0);
    const fresh = makeGroundEnv(game,sys,planet,b);
    assert.ok(Math.hypot(fresh.pad.x-b.x,fresh.pad.z-b.z)>=62);
    assert.ok(fresh.formations.every(f=>Math.hypot(f.x-b.x,f.z-b.z)>=16+f.r));
    assert.equal(fresh.height(b.x,b.z),b.floor);
    const door = socket(b,0,5);
    assert.equal(fresh.height(door.x,door.z),b.floor);
    checked.add(planet.biome);
  }
  if (checked.size===8) break;
}
assert.equal(checked.size,8);
const { env } = game.mode;
assert.equal(capacity(env.base),48);
const gear = player.inventory[0];
assert.equal(act('store','gear/'+gear.id),null);
assert.ok(act('store','gear/'+gear.id));
assert.ok(act('remove'));
player.cargo={food:50};
assert.equal(act('store','cargo/food/all'),null);
assert.equal(stored(env.base),48);
assert.equal(player.cargo.food,3);
assert.ok(act('store','cargo/food'));
const cap = shipStats(player).cargo;
player.cargo.food=cap;
assert.ok(act('take','cargo/food'));
player.inventory=Array(40).fill({id:'full'});
assert.ok(act('take','gear/'+gear.id));
player.inventory.pop();
assert.equal(act('take','gear/'+gear.id),null);
assert.equal(player.inventory.at(-1),gear);
player.cargo={};
assert.equal(act('take','cargo/food/all'),null);
assert.equal(player.cargo.food,cap);
player.time=9000;
assert.equal(hopper(env.base,player.time),8);
assert.ok(act('collect'));
player.cargo.food-=2;
assert.equal(act('collect'),null);
assert.equal(hopper(env.base,player.time),6);
player.cargo={};
assert.equal(act('collect'),null);
assert.ok(act('collect'));
assert.equal(hopper(env.base,player.time+89),0);
assert.equal(hopper(env.base,player.time+90),1);
const loaded = JSON.parse(JSON.stringify(player));
assert.deepEqual(baseAt(loaded,env.sys,env.planet),env.base);
assert.equal(Object.keys(loaded.bases).length,8);
for (const base of Object.values(loaded.bases)) {
  if (base !== baseAt(loaded,env.sys,env.planet)) assert.equal(stored(base),0);
}
assert.ok(act('remove'));
while (stored(env.base)) {
  player.cargo={};
  assert.equal(act('take','cargo/food/all'),null);
}
assert.equal(act('remove'),null);
assert.equal(Object.keys(player.bases).length,7);
assert.equal(player.parts,11);
assert.ok(act('remove'));
assert.equal(player.parts,11);
console.log('PASS 8 biomes, siting, return pads, shelter, upgrades, capacity, gear, failed save and capped production');
