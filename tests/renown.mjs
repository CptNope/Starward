import assert from 'node:assert/strict';
import { advance, rank, stars, renown, record, codexDone, title, renownCredits, tracks } from '../src/career.js';
import { newPlayer, shipStats } from '../src/player.js';
import { contractCredits } from '../src/standing.js';

const p = newPlayer({ factions: [{ id: 0, ideology: 'mercantile', baseRep: 0, makers: ['Test'] }], startSystem: 0 });
const base = shipStats(p);
assert.equal(renown(p), 0); assert.equal(title(p), 'Spacer');
let line;
for (let i = 0; i < 120; i++) line = advance(p, 'ace') || line;
assert.equal(rank(p, 'ace'), 3);
assert.match(line, /Ace 3/);
const s = shipStats(p);
assert.ok(Math.abs(s.weaponMods.dmg - base.weaponMods.dmg * 1.05) < 1e-9);
for (let i = 0; i < 39; i++) assert.equal(advance(p, 'ace'), undefined);
assert.match(advance(p, 'ace'), /Ace ★1 · Renown 1 · Known captain/);
assert.equal(stars(p, 'ace'), 1);
advance(p, 'trader', null, 500);
assert.equal(rank(p, 'trader'), 3);
assert.equal(shipStats(p).cargo, base.cargo + 4);
p.discovered = Array.from({ length: 70 }, (_, i) => i);
assert.equal(rank(p, 'cartographer'), 3);
assert.equal(shipStats(p).radar, base.radar * 1.2);
// Codex: a finished collection is worth two stars, once.
for (const t of ['incursion', 'convoy', 'storm', 'graveyard']) assert.equal(record(p, 'events', t), null);
assert.match(record(p, 'events', 'ace'), /Codex complete · Galaxy events resolved · Renown 3/);
assert.equal(record(p, 'events', 'ace'), null);
assert.ok(codexDone(p, 'events'));
assert.equal(renown(p), 3);
const m = { reward: { credits: 1000 }, townId: 'x' };
assert.equal(contractCredits(p, m), Math.round(1000 * (1 + renownCredits(p))));
// Old saves without the new tracks keep working.
const old = JSON.parse(JSON.stringify({ ...p, career: { biomes: ['ocean'], craft: 2, jobs: 1 } }));
for (const id in tracks) assert.ok(rank(old, id) >= 0);
console.log('PASS endless tracks, perks, renown stars, codex collections and contract bonus');
