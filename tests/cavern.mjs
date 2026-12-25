// Every cavern must be connected, roomy enough to walk and free of traps. No browser needed.
import assert from 'node:assert/strict';
import { planCavern, WALL } from '../src/cavern-plan.js';
let hearts = 0, rooms = 0;
for (let seed = 1; seed <= 400; seed++) {
  const p = planCavern(seed * 7919), R = .55 + WALL, step = 1;
  rooms += p.rooms.length; hearts += p.rooms.filter(o => o.kind === 'heart').length;
  assert(p.rooms.length >= 4, 'rooms ' + seed);
  // Walk the floor from the entrance and make sure every chamber is reached.
  const open = (x, z) => p.dist(x, z) < -R && !p.posts.some(o => Math.hypot(o.x - x, o.z - z) < o.r + .55), seen = new Set(['0,0']), q = [[0, 0]];
  assert(open(0, 0), 'entrance ' + seed);
  while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a * step, v = z + b * step, k = u + ',' + v; if (!seen.has(k) && open(u, v)) { seen.add(k); q.push([u, v]); } } }
  for (const o of p.rooms) assert([...Array(9).keys()].some(i => seen.has(Math.round(o.x) + (i % 3 - 1) + ',' + (Math.round(o.z) + Math.floor(i / 3) - 1))), `chamber ${o.kind} unreachable in ${seed}`);
  // There is head room everywhere a body can stand, and pushes always end inside.
  for (const k of seen) { const [x, z] = k.split(',').map(Number); assert(p.roof(x, z) - p.floor(x, z) > 2.5, 'low roof ' + seed); }
  for (let i = 0; i < 20; i++) { const o = p.rooms[i % p.rooms.length], pos = { x: o.x + Math.cos(i) * (o.r + .5), z: o.z + Math.sin(i) * (o.r + .5) }; for (let n = 0; n < 5; n++) p.collide(pos, .55); assert(p.dist(pos.x, pos.z) < -1.2, 'stuck in wall ' + seed); }
}
assert.equal(hearts, 400);
console.log('PASS 400 caverns: connected, walkable, about', (rooms / 400).toFixed(1), 'chambers each');
