import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { newPlayer, skillMods } from '../src/player.js';
import { RNG } from '../src/rng.js';
import { plantRoster, findSeed, addSeed, plant, growth, ripe, water, minutes, cross, worth, dish, ripeCount, plantArt, GROW, SEED_KINDS } from '../src/garden-rules.js';
import { ensureOrders, ORDERS } from '../src/orders.js';

const U = genUniverse('STARWARD'), all = [];
for (const e of U.systems.slice(0, 60)) { const sys = getSystem(U, e.id); for (const p of sys.planets) { const L = plantRoster(U, sys, p, p.biome); assert.deepEqual(L, plantRoster(U, sys, p, p.biome)); assert.equal(L.filter(s => s.deep).length, 1); assert.ok(L.every(s => s.rarity < 3)); all.push(...L); } }
assert.equal(new Set(all.map(s => s.key)).size, all.length);
assert.deepEqual([...new Set(all.map(s => s.look.form))].sort(), [0, 1, 2, 3, 4, 5]);

// The first wild plant always gives a seed; stacks grow and new kinds stop at the limit.
const P = newPlayer(U), home = all.slice(0, 4);
for (let i = 0; i < 30; i++) assert.ok(findSeed({ }, home, false, new RNG(i)));
let deep = findSeed(P, home, true, new RNG(1)); assert.equal(deep, home[3]);
assert.ok(addSeed(P, home[0]) && addSeed(P, home[0], 2)); assert.equal(P.seeds[0].n, 3); assert.equal(P.seeds.length, 1);
let none = 0; for (let i = 0; i < 200; i++) if (!findSeed(P, home, false, new RNG(i * 7 + 1))) none++; assert.ok(none > 40 && none < 120, none);
for (const s of all.slice(4, 40)) addSeed(P, s); assert.equal(P.seeds.length, SEED_KINDS); assert.equal(addSeed(P, all[60]), false); assert.ok(addSeed(P, home[0])); assert.equal(P.seeds[0].n, 4);

// Growth runs on play time and watering helps once.
const bed = plant(P.seeds[0], 100, false); assert.equal(bed.s.n, undefined); assert.equal(growth(bed, 100), 0); assert.equal(growth(bed, 1e9), 1); assert.ok(!ripe(bed, 99 + GROW[0])); assert.ok(ripe(bed, 100 + GROW[0]));
const wet = water(bed, 100 + GROW[0] / 2); assert.equal(wet.need, GROW[0] * .875); assert.equal(water(wet, 200), null); assert.equal(water(bed, 1e6), null); assert.equal(bed.wet, false);
assert.equal(minutes(bed, 100), GROW[0] / 60); assert.equal(plant(home[0], 0, true).need, GROW[0] * .75); assert.equal(ripeCount({ beds: [bed, null, bed] }, 1e6), 2); assert.equal(ripeCount({}, 5), 0);

// Crossing: symmetric, repeatable, never worse than its better parent, and it can reach legendary.
const r = new RNG(5), tally = [0, 0, 0, 0]; let up = 0, evenUp = 0, even = 0;
for (let i = 0; i < 1500; i++) {
  const a = r.pick(all), b = r.pick(all), h = cross(a, b); if (a.key === b.key) { assert.equal(h, null); continue; }
  assert.deepEqual(h, cross(b, a)); assert.ok(h.rarity >= Math.max(a.rarity, b.rarity) && h.rarity < 4); assert.equal(h.gen, 1); assert.ok(h.look.hue >= 0 && h.look.hue < 1); assert.match(h.name, /^\S{3,} \S+$/); tally[h.rarity]++;
  assert.ok(!/NaN|undefined/.test(plantArt(h) + plantArt(a)));
}
assert.ok(tally[3] > 100 && tally[3] < 700, tally);
const h1 = cross(all[0], all[9]), h2 = cross(h1, all[20]); assert.equal(h2.gen, 2);
assert.ok(worth({ rarity: 3 }, 5) > worth({ rarity: 2 }, 5) && worth({ rarity: 1 }, 5) > worth({ rarity: 0 }, 5));
P.time = 50; const base = skillMods(P)[dish(home[0]).stat] || 0; P.meal = { ...dish(home[0]), until: 60 }; assert.ok(skillMods(P)[dish(home[0]).stat] > base); delete P.meal;

// Garden orders only go to captains with a garden.
let bare = 0, grown = 0; for (let i = 0; i < 300; i++) { const p = { time: i * 3600, level: 3 }; ensureOrders(p, 'x'); bare += p.orders.list.some(o => o.kind === 'grow'); const q = { time: i * 3600, level: 3, bases: { a: { garden: true } } }; ensureOrders(q, 'x'); grown += q.orders.list.some(o => o.kind === 'grow'); }
assert.equal(bare, 0); assert.ok(grown > 10 && ORDERS.grow, grown);
console.log('garden ok', all.length, 'plants, hybrids by rarity', tally.join('/'));
