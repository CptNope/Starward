import assert from 'node:assert/strict';
import { genUniverse, dist } from '../src/gen/universe.js';
import { ensureWar, WAR_DAY } from '../src/war.js';
import { ensureEvents, tickEvents, eventAt, EVENTS, hoursLeft } from '../src/events.js';

const U = genUniverse('EVTEST');
const p = { time: 0, systemId: U.startSystem };
ensureWar(U, p);
ensureEvents(U, p);
assert.equal(p.events.length, 4, 'four events on a new game');
const here = U.systems[p.systemId];
for (const e of p.events) {
  assert.ok(EVENTS[e.type]);
  assert.ok(dist(here, U.systems[e.sysId]) <= 14, 'events roll in near the player');
  assert.ok(e.until > e.from);
}
assert.equal(new Set(p.events.map(e => e.sysId)).size, 4, 'one event per system');
const e = p.events[0];
assert.equal(eventAt(p, e.sysId), e);
e.done = true; e.doneDay = 0;
assert.equal(eventAt(p, e.sysId), null);
assert.equal(tickEvents(U, p).length, 1, 'a resolved event is replaced');
assert.ok(p.events.includes(e), 'and stays listed for the rest of its day');
p.time = WAR_DAY;
const fresh = tickEvents(U, p);
assert.ok(!p.events.includes(e), 'resolved events clear the next day');
assert.equal(p.events.filter(x => !x.done && !x.failed).length, 4, 'the list tops back up');
assert.ok(Array.isArray(fresh));
// Expiry
p.time = 50 * WAR_DAY; tickEvents(U, p);
for (const x of p.events) { assert.ok(x.until >= 50); assert.ok(hoursLeft(p, x) > 0); }
// Moving the player moves the events.
const far = U.systems.reduce((a, b) => dist(here, b) > dist(here, a) ? b : a);
p.systemId = far.id; p.time = 60 * WAR_DAY; tickEvents(U, p);
assert.ok(p.events.some(x => dist(far, U.systems[x.sysId]) <= 14));
const restored = JSON.parse(JSON.stringify(p)); ensureEvents(U, restored);
assert.deepEqual(restored.events, p.events);
console.log('PASS events spawn near you, one per system, clear when settled or expired, follow you and save');
