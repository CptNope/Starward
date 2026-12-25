// The concourse floor plan, its walkers' routes, the errands and the Rockfall rules. No browser needed.
import assert from 'node:assert/strict';
import { planConcourse, END } from '../src/concourse-plan.js';
import { newGame, step, score, W, H, fall } from '../src/arcade.js';
import { errandFor, ERRAND_PERIOD, ready } from '../src/errands.js';
const R = .55;
for (const [yard, pirate] of [[true, false], [false, true]]) {
  const p = planConcourse({ shipyard: yard }, pirate), free = (x, z) => { const q = { x, y: 0, z }; p.collide(q, R); return Math.hypot(q.x - x, q.z - z) < 1e-6; };
  const seen = new Set(['0,50']), todo = [[0, 50]], S = .5; // from just inside the dock gate
  while (todo.length) { const [i, j] = todo.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u + ',' + v; if (!seen.has(k) && free(u * S, v * S)) { seen.add(k); todo.push([u, v]); } } }
  const near = (o, r) => [...seen].some(k => { const [i, j] = k.split(',').map(Number); return Math.hypot(i * S - o.x, j * S - o.z) < r; });
  for (const s of p.shops) assert(near(s.stand, .6), 'counter ' + s.id);
  for (const f of p.fixtures) assert(near(f.stand, .8), 'fixture ' + f.id);
  for (const h of p.hides) assert(near(h, 1.4), 'hiding place ' + JSON.stringify(h));
  assert(near(p.stage, 1) && near({ x: 0, z: -END + 1 }, 1));
  assert.equal(p.shops.filter(s => s.shut).length, yard ? 0 : 2);
  // Walkers never cut through furniture.
  const pts = [...p.shops.map(s => s.stand), { x: 5, z: 24 }, { x: -5, z: -21 }, { x: 0, z: -26.8 }];
  for (const a of pts) for (const b of pts) if (a !== b) { let at = a; for (const to of p.route(a, b)) { const n = Math.ceil(Math.hypot(to.x - at.x, to.z - at.z) / .3); for (let i = 0; i <= n; i++) { const x = at.x + (to.x - at.x) * i / (n || 1), z = at.z + (to.z - at.z) * i / (n || 1); assert(!p.boxes.some(o => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ), `route ${JSON.stringify([a, b])} hits furniture at ${x},${z}`); } at = to; } }
}
// Rockfall: standing still ends quickly, a careful player beats any station's record, nothing is unfair.
const idle = [], good = [];
for (let s = 1; s <= 60; s++) {
  let G = newGame(s * 77); for (let i = 0; i < 9000 && !G.over; i++) step(G, 1 / 60, 0); idle.push(score(G));
  G = newGame(s * 77); const y = H - 34;
  for (let i = 0; i < 9000 && !G.over; i++) {
    let best = -1e9, to = G.x;
    for (let x = 14; x <= W - 14; x += 8) { let v = -Math.abs(x - G.x) * .12; for (const o of G.rocks) { const t = (y - o.y) / o.v; if (t < -.1 || t > 1.1) continue; const reach = Math.abs(x - G.x) / 270; const gap = Math.abs(o.x - x) - o.r - 12; if (gap < 0) v -= 200 * (1.3 - t); if (reach > t - .12 && (o.x - G.x) * (x - G.x) > 0 && Math.abs(o.x - G.x) - o.r < Math.abs(x - G.x)) v -= 150; } for (const o of G.sparks) if (Math.abs(o.x - x) < 14) v += 22; if (v > best) { best = v; to = x; } }
    step(G, 1 / 60, 0, to);
  }
  good.push(score(G));
}
const mid = l => l.sort((a, b) => a - b)[l.length >> 1];
console.log('Rockfall medians: idle', mid(idle), 'careful', mid(good), 'worst careful', good[0]);
assert(mid(idle) < 120 && mid(good) > 520);
// Errands: every kind turns up, stay put until done, and refresh.
const kinds = new Set();
for (let s = 1; s < 60; s++) { const P = { time: 0 }, st = { id: 0, seed: s * 31 }, e = errandFor(P, 4, st); kinds.add(e.type); assert.equal(errandFor(P, 4, st), e); e.on = true; P.time = ERRAND_PERIOD + 5; assert.equal(errandFor(P, 4, st), e, 'an accepted errand waits for you'); e.got = e.need; assert(ready(e)); e.paid = true; assert.notEqual(errandFor(P, 4, st), e); }
assert.equal(kinds.size, 3);
console.log('PASS concourse plan, routes, Rockfall and errands');
