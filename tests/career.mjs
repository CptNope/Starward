import assert from 'node:assert/strict';
import { advance, rank, finish, applyFinish, factory } from '../src/career.js';
import { newPlayer, shipStats } from '../src/player.js';
import { BIOMES, HULL_CLASSES } from '../src/data.js';
import { transferHull } from '../src/refit.js';

const p = newPlayer({ factions: [{ id: 0, ideology: 'mercantile', baseRep: 0, makers: ['Test'] }], startSystem: 0 });
p.credits = 1e7;
const base = shipStats(p);
assert.deepEqual(finish(p), factory);
const draft = { ...factory, body: 'lagoon', trim: 'iris', light: 'foundry' };
assert.equal(applyFinish(p, 'fighter', draft), false);
assert.equal(applyFinish(p, 'scout', factory), false);
assert.equal(applyFinish(p, 'fighter', { ...factory, body: 'invalid' }), false);
assert.equal(p.finishes, undefined);
assert.equal(advance(p, 'survey', 'unknown'), undefined);
for (const { id } of BIOMES) {
  advance(p, 'survey', id);
  assert.equal(advance(p, 'survey', id), undefined);
}
assert.equal(p.career.biomes.length, 8);
assert.equal(rank(p, 'survey'), 3);
for (let i = 0; i < 12; i++) {
  advance(p, 'craft'); advance(p, 'jobs');
  assert.equal(applyFinish(p, 'fighter', draft), i >= 3);
}
assert.deepEqual(finish(p), draft);
const restored = JSON.parse(JSON.stringify(p));
assert.deepEqual(finish(restored), draft);
const enhanced = shipStats(restored);
assert.equal(enhanced.jumpRange, base.jumpRange + 1);
assert.equal(enhanced.energyRegen, base.energyRegen * 1.1);
assert.equal(enhanced.cargo, base.cargo + 2);
for (const hull of HULL_CLASSES) {
  if (hull.id === 'fighter') continue;
  assert.ok(transferHull(restored, hull.id));
  assert.deepEqual(finish(restored), factory);
  assert.ok(applyFinish(restored, hull.id, { ...factory, level: 'high' }));
}
assert.ok(transferHull(restored, 'fighter', { name: 'Second life', loadout: {} }));
assert.deepEqual(finish(restored), draft);
assert.deepEqual(finish(p), draft);
assert.equal(shipStats(restored).cargo, enhanced.cargo);
console.log('PASS legacy defaults, unique biomes, gates, bonuses, saves, purchases and capture');
