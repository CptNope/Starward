import assert from 'node:assert/strict';
import { genUniverse } from '../src/gen/universe.js';
import { planArk, shut, opening, irisAt, hasArk, fireReach, LEN, CORE, TR, HULL, ROOM, ROOM_HALF, KINDS, LOGS } from '../src/ark-plan.js';

const seen = {};
for (let s = 1; s <= 1500; s++) {
  const A = planArk(s), B = planArk(s); assert.deepEqual(A.gates, B.gates); assert.deepEqual(A.cans, B.cans);
  assert.equal(A.gates.length, 13); assert.equal(A.gates[0].kind, 'wall'); let prev = 0;
  for (let z = 0; z <= LEN; z += 40) { const [x, y] = A.center(z); assert.ok(Math.hypot(x, y) + TR < HULL - 5, `${s} ${z}`); const r = A.radius(z); assert.ok(r >= TR - .01 && r <= ROOM + .01); if (z) { const [a, b] = A.center(z - 40); assert.ok(Math.hypot(x - a, y - b) < 22, 'no bend is sharper than a freighter can follow'); } }
  assert.ok(Math.hypot(...A.center(0)) < .01 && Math.hypot(...A.center(LEN)) < .01 && Math.hypot(...A.center(CORE)) < .01);
  for (const [i, g] of A.gates.entries()) {
    seen[g.kind] = (seen[g.kind] || 0) + 1; assert.ok(g.z - prev > 250); prev = g.z; assert.ok(Math.abs(g.z - CORE) > ROOM_HALF + 90); if (i) assert.notEqual(g.kind + (g.z < CORE), A.gates[i - 1].kind + (A.gates[i - 1].z < CORE));
    let open = 0, longest = 0, run = 0; for (let t = 0; t < 24; t += .1) { const ok = !shut(g, ...opening(g, t), t, 12); open += ok; run = ok ? run + .1 : 0; longest = Math.max(longest, run); }
    if (g.kind === 'iris') assert.ok(open / 240 > .45 && longest > 2, `${open} ${longest}`); else assert.equal(open, 240, g.kind); // everything but the iris always has a way through
    if (g.kind === 'wall') assert.ok(Math.hypot(g.ox, g.oy) + g.hole < TR);
    assert.ok(shut(g, TR * (g.kind === 'blades' ? 0 : .99), 0, g.kind === 'iris' ? (1.98 - g.ph) * g.period : g.kind === 'slot' ? (Math.PI / 2 - g.ph) / g.w : 0), 'every gate can stop you: ' + g.kind);
  }
  for (const c of A.cans) { const [x, y] = A.center(c.z); assert.ok(Math.hypot(c.x - x, c.y - y) < TR - 40); }
}
assert.ok(KINDS.every(k => seen[k] > 2500), JSON.stringify(seen));
// Fly it at half throttle and the fire has you. Keep most of your speed and it doesn't.
for (const v of [124, 209, 329]) { const at = k => { const t = (LEN - CORE) / (v * k); return LEN - CORE - fireReach(t, v); }; assert.ok(at(.45) < 0 && at(.75) > 0, `${v} ${at(.45)} ${at(.75)}`); }
const U = genUniverse('STARWARD'); let n = 0; for (const s of U.systems) n += hasArk(U, s.id, 0); assert.ok(n > 38 && n < 75, n); assert.ok(hasArk(U, U.startSystem, 9)); assert.equal(LOGS.length, 8);
console.log('arks ok', JSON.stringify(seen), n + ' systems have one');
