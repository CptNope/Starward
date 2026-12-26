import assert from 'node:assert/strict';
import { RNG } from '../src/rng.js';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { planTemple, newPuzzle, press, solved, help, trace, footing, holds, hasTemple, pillarAt, dialAt, KINDS, N, CELL, TILE, ROWS, COLS, DIALS, TABLETS } from '../src/temple-plan.js';

// Every puzzle starts unsolved and can be opened, both the way a player would and with the temple's help.
for (let s = 1; s <= 2500; s++) {
  const L = newPuzzle('light', new RNG(s)); assert.ok(!solved(L)); assert.equal(new Set(L.mirrors.map(String)).size, L.mirrors.length);
  let ways = 0; const n = L.mirrors.length; for (let m = 0; m < 1 << n; m++) if (trace(L, L.mirrors.map((_, i) => m >> i & 1)).hit) ways++; assert.ok(ways > 0 && ways < (1 << n) / 2, `seed ${s}: ${ways}`);
  assert.ok(trace(L, L.key.map(k => k < 0 ? 0 : k)).hit && trace(L, L.key.map(k => k < 0 ? 1 : k)).hit, 'the spare mirrors never block the answer');
  const [gi, gj] = L.goal; assert.ok(gi === -1 || gi === N || gj === -1 || gj === N); assert.ok(!(gj === -1 || gj === N) || gi !== 2);
  let h = 0; while (!solved(L) && h++ < 12) help(L); assert.ok(solved(L));
  const D = newPuzzle('dials', new RNG(s)); assert.ok(!solved(D)); const need = [...D.need]; need.forEach((k, i) => { while (k--) press(D, i); }); assert.ok(solved(D)); assert.ok(need.reduce((a, b) => a + b) <= 6);
  const D2 = newPuzzle('dials', new RNG(s)); press(D2, s % DIALS); press(D2, (s * 3) % DIALS); h = 0; while (!solved(D2) && h++ < 20) help(D2); assert.ok(solved(D2), 'help still works after a wrong turn');
  const S = newPuzzle('steps', new RNG(s)); assert.equal(S.path[0][1], 0); assert.equal(S.path.at(-1)[1], ROWS - 1); assert.equal(new Set(S.path.map(String)).size, S.path.length); assert.ok(S.path.length >= ROWS && S.path.length < 18);
  for (let i = 1; i < S.path.length; i++) assert.equal(Math.abs(S.path[i][0] - S.path[i - 1][0]) + Math.abs(S.path[i][1] - S.path[i - 1][1]), 1);
  const at = ([c, row]) => [(c + .5 - COLS / 2) * TILE, (ROWS / 2 - row - .5) * TILE]; // walk the middle of the path without a slip
  for (let i = 1; i < S.path.length; i++) for (let k = 0; k <= 10; k++) { const a = at(S.path[i - 1]), b = at(S.path[i]); assert.equal(footing(S, a[0] + (b[0] - a[0]) * k / 10, a[1] + (b[1] - a[1]) * k / 10), 'safe'); }
  let bad = 0; for (let c = 0; c < COLS; c++) for (let row = 0; row < ROWS; row++) { const f = footing(S, ...at([c, row])); assert.equal(f, holds(S, c, row) ? 'safe' : 'gone'); bad += f === 'gone'; } assert.ok(bad >= 10);
  assert.equal(footing(S, 0, 11), 'near'); assert.equal(footing(S, 0, -11), 'far');
  const E = newPuzzle('echo', new RNG(s)); assert.equal(E.seq.length, 5); assert.equal(press(E, (E.seq[0] + 1) % 4), 'wrong'); assert.equal(E.at, 0);
  const said = []; for (const round of [3, 4, 5]) for (let i = 0; i < round; i++) said.push(press(E, E.seq[i])); assert.deepEqual(said, ['right', 'right', 'round', 'right', 'right', 'right', 'round', 'right', 'right', 'right', 'right', 'done']); assert.ok(solved(E));
}

// Halls: doors in order, everything reachable, nothing in the doorways, and the same temple every visit.
const count = {};
for (let s = 1; s <= 400; s++) {
  const P = planTemple(s, 3), Q = planTemple(s, 3), later = planTemple(s, 4); assert.deepEqual(P.halls.map(h => h.puzzle), Q.halls.map(h => h.puzzle)); assert.deepEqual(P.halls.map(h => h.kind), later.halls.map(h => h.kind)); assert.notDeepEqual(P.halls.map(h => h.puzzle), later.halls.map(h => h.puzzle));
  assert.equal(new Set(P.halls.map(h => h.kind)).size, 3); for (const h of P.halls) count[h.kind] = (count[h.kind] || 0) + 1;
  for (let stage = 0; stage <= 3; stage++) {
    P.open = stage; const me = { x: 0, y: 0, z: 0 }; let last = null;
    // Flood the floor in half-metre steps with a real body, through the real collision.
    const seen = new Set(['0,0']), queue = [[0, 0]]; let deepest = 0;
    if (s <= 40) { while (queue.length) { const [a, b] = queue.pop(); deepest = Math.min(deepest, b / 2); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (a + i) + ',' + (b + j); if (seen.has(k)) continue; me.x = (a + i) / 2; me.z = (b + j) / 2; const x = me.x, z = me.z; P.collide(me, .55); if (Math.hypot(me.x - x, me.z - z) > .02) continue; seen.add(k); queue.push([a + i, b + j]); } }
      const reach = (p, d) => [...seen].some(k => { const [a, b] = k.split(',').map(Number); return Math.hypot(a / 2 - p.x, b / 2 - p.z) < d; });
      if (stage < 3) { assert.ok(deepest > P.halls[stage].door && deepest < P.halls[stage].door + 2.2, `${deepest} ${P.halls[stage].door}`); const h = P.halls[stage];
        if (h.kind === 'light') for (const [i, j] of h.puzzle.mirrors) assert.ok(reach({ x: (i - 2) * CELL, z: h.cz + (j - 2) * CELL }, 2)); if (h.kind === 'echo') for (let i = 0; i < 4; i++) assert.ok(reach(pillarAt(h, i), 2)); if (h.kind === 'dials') for (let i = 0; i < 5; i++) assert.ok(reach(dialAt(h, i), 2)); }
      else assert.ok(reach({ x: 0, z: P.vault.cz }, 2.4) && deepest < P.vault.cz - 9); }
    assert.ok(P.blocksShot({ x: 0, y: 1, z: 9 }) && !P.blocksShot({ x: 0, y: 1, z: 3 }) && P.blocksShot({ x: 5, y: 1, z: -10 }));
  }
}
assert.ok(KINDS.every(k => count[k] > 240), JSON.stringify(count));
const U = genUniverse('STARWARD'); let n = 0, all = 0; for (const e of U.systems) for (const p of getSystem(U, e.id).planets) { all++; n += hasTemple(p); } assert.ok(n / all > .42 && n / all < .58);
assert.equal(TABLETS.length, 12);
console.log('temples ok', JSON.stringify(count), `${n}/${all} worlds have one`);
