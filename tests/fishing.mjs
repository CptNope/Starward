// Fish rosters and the reeling fight, played by a careful angler, a masher and a sleeper.
import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { RNG } from '../src/rng.js';
import { fishRoster, pickFish, newFight, fight, weigh, price, poolLog, fishArt, RARITY, CATCHES, POOL_PERIOD } from '../src/fishing-rules.js';
const U = genUniverse('FISH'), names = new Set(); let worlds = 0;
for (const s of U.systems.slice(0, 40)) for (const p of getSystem(U, s.id).planets) for (const cave of [false, true]) {
  const a = fishRoster(U, s, p, p.biome?.id || p.biome, cave); worlds++;
  assert.deepEqual(a, fishRoster(U, s, p, p.biome?.id || p.biome, cave)); assert.equal(a.length, cave ? 3 : 6); assert.equal(a.filter(f => f.rarity === 3).length, 1); assert.equal(new Set(a.map(f => f.key)).size, a.length);
  for (const f of a) { names.add(f.name); const svg = fishArt(f); assert(!/NaN|undefined/.test(svg), svg); }
}
// The legend hides until the rest are caught, then turns up.
const s0 = U.systems[0], list = fishRoster(U, s0, getSystem(U, s0.id).planets[0], 'ocean'), P = { time: 0, fish: {} }, r = new RNG(5);
let casts = 0; while (list.some(f => f.rarity < 3 && !P.fish[f.key])) { const f = pickFish(P, list, r); assert(f.rarity < 3); P.fish[f.key] = { best: 1 }; casts++; assert(casts < 200); }
let wait = 0; while (pickFish(P, list, r).rarity < 3) { wait++; assert(wait < 60); }
// Fights.
const play = (rarity, how) => { let w = 0, t = 0; for (let i = 1; i <= 300; i++) { const G = newFight(rarity, i * 97); while (!G.over && G.t < 90) fight(G, 1 / 60, how(G)); if (G.over === 'landed') { w++; t += G.t; } } return [w / 300, t / (w || 1)]; };
const careful = G => G.run <= 0 && G.strain < .8, slow = (() => { const q = []; return G => { q.push(careful(G)); return q.length > 18 ? q.shift() : false; }; })();
const out = RARITY.map((R, i) => { const [a, t] = play(i, careful), [b] = play(i, slow), [m] = play(i, () => true), [z] = play(i, () => false); return { fish: R.name, careful: a, seconds: +t.toFixed(1), 'slow hands (0.3 s)': +b.toFixed(2), masher: m, asleep: z }; });
console.table(out);
for (const o of out) { assert(o.careful > .97 && o.masher < .05 && o.asleep === 0 && o['slow hands (0.3 s)'] > .55, JSON.stringify(o)); assert(o.seconds > 3 && o.seconds < 25); }
assert(price(list[5], list[5].kg, 5) > price(list[0], list[0].kg, 5) * 8);
const log = poolLog(P, 'x'); for (let i = 0; i < CATCHES; i++) log.take(); assert.equal(poolLog(P, 'x').left(), 0); P.time += POOL_PERIOD; assert.equal(poolLog(P, 'x').left(), CATCHES);
console.log(`PASS ${worlds} waters, ${names.size} named fish, legends, fights and pools`);
