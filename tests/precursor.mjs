import assert from 'node:assert/strict';
import { genUniverse, dist } from '../src/gen/universe.js';
import { beacons, searchRing, addClue, trail, nextBeacon, riftOpen, riftSystem, hasKey, BEACONS, RIFT_AT } from '../src/precursor.js';
import { tierMods, waves, bankValue, tierEssence, MODS } from '../src/rift.js';

for (const seed of ['A', 'PRECURSOR', 'WORLD', '42']) {
  const U = genUniverse(seed), b = beacons(U);
  assert.equal(b.length, BEACONS); assert.equal(new Set(b).size, BEACONS);
  assert.ok(!b.includes(U.startSystem));
  for (const f of U.factions) assert.ok(!b.includes(f.home), 'no beacon in a faction home');
  const start = U.systems[U.startSystem];
  assert.ok(dist(start, U.systems[b[0]]) <= 16, 'the first beacon is in reach of a new captain');
  assert.deepEqual(beacons(genUniverse(seed)), b, 'deterministic per seed');
  const p = { level: 1 };
  assert.equal(nextBeacon(U, p), b[0]);
  // The search ring always contains the beacon and tightens with clues.
  let last = Infinity;
  for (let c = 0; c <= 3; c++) {
    const r = searchRing(U, p), s = U.systems[r.id];
    assert.ok(Math.hypot(s.x - r.x, s.y - r.y) <= r.radius + 1e-9);
    assert.ok(r.radius < last); last = r.radius;
    addClue(p);
  }
  assert.ok(searchRing(U, p).exact);
  assert.equal(addClue(p), false, 'three clues is the most you need');
  for (let i = 0; i < RIFT_AT; i++) { trail(p).found.push(nextBeacon(U, p)); trail(p).clues = 0; }
  assert.ok(riftOpen(U, p)); assert.equal(riftSystem(U), b[RIFT_AT - 1]);
  while (nextBeacon(U, p) !== null) trail(p).found.push(nextBeacon(U, p));
  assert.ok(hasKey(p)); assert.equal(searchRing(U, p), null);
}
// Rift tiers get harder and pay more.
for (let d = 1; d < 30; d++) {
  const m = tierMods(d, 7);
  assert.equal(new Set(m).size, m.length); assert.ok(m.every(k => MODS[k]));
  assert.ok(tierMods(d + 3, 7).length >= m.length);
  assert.ok(waves(d + 1) >= waves(d)); assert.ok(tierEssence(d + 1) > tierEssence(d));
}
assert.deepEqual(tierMods(5, 7), tierMods(5, 7));
const a = bankValue(100, 5, 10, false), k = bankValue(100, 5, 10, true);
assert.ok(k.credits > a.credits && k.parts >= a.parts && a.items <= 4 && a.luck <= 0.9);
console.log('PASS seven deterministic beacons, rings that tighten and always contain the beacon, rift opens at three, key at seven, tiers scale');
