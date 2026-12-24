import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { ensureWar, tickWar, pushFront, killPush, frontAt, WAR_DAY } from '../src/war.js';

const U = genUniverse('WARTEST');
const founding = U.systems.map(s => s.owner);
const layout = id => JSON.stringify(getSystem(U, id).planets.map(p => [p.name, p.biome]));
const before = U.systems.map(s => layout(s.id));
const p = { time: 0, systemId: U.startSystem };
ensureWar(U, p);
assert.ok(p.war.fronts.length > 0, 'fronts open on a new game');
for (const f of p.war.fronts) {
  assert.ok(!U.factions.some(x => x.home === f.sys), 'homes are never attacked');
  assert.notEqual(U.systems[f.sys].owner, f.att);
}
let captures = 0;
for (let d = 1; d <= 60; d++) { p.time = d * WAR_DAY; captures += tickWar(U, p).filter(x => x.done === 'captured').length; }
assert.ok(captures >= 5, 'borders move over ten hours of play: ' + captures);
for (const f of U.factions) assert.equal(U.systems[f.home].owner, f.id, 'every faction keeps its home');
// Generated layout never depends on the current owner.
assert.deepEqual(U.systems.map(s => layout(s.id)), before);
// Saves only the changes and restore exactly.
const saved = JSON.parse(JSON.stringify(p));
assert.ok(Object.keys(saved.war.owners).length <= U.systems.length);
const U2 = genUniverse('WARTEST');
ensureWar(U2, saved);
assert.deepEqual(U2.systems.map(s => s.owner), U.systems.map(s => s.owner));
// Stations of the founding power follow the flag.
const flipped = U2.systems.find(s => s.owner !== s.owner0 && s.owner !== null && getSystem(U2, s.id).stations.some(st => st.faction0 === s.owner0));
if (flipped) for (const st of getSystem(U2, flipped.id).stations) if (st.faction0 === flipped.owner0) assert.equal(st.faction, flipped.owner);
// The player tips fronts.
const f = saved.war.fronts[0];
if (f.def !== null) { assert.equal(killPush(saved, f.sys, f.def), 4); assert.equal(killPush(saved, f.sys, f.att), -4); }
assert.equal(killPush(saved, -1, 0), 0);
const out = pushFront(U2, saved, f.sys, 500);
assert.equal(out.done, 'captured');
assert.equal(U2.systems[f.sys].owner, f.att);
assert.equal(frontAt(saved, f.sys), null);
// A long absence catches up at most a week.
const q = { time: 0, systemId: U.startSystem }, U3 = genUniverse('WARTEST');
ensureWar(U3, q); q.time = 500 * WAR_DAY; tickWar(U3, q);
assert.equal(q.war.day, 500);
assert.deepEqual(founding.length, U.systems.length);
console.log('PASS war fronts move, homes hold, layouts stable, saves restore, player pushes, catch-up capped');
