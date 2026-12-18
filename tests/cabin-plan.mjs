import assert from 'node:assert/strict';
import { cabinPlan } from '../src/cabin-plan.js';
import { HULL_CLASSES } from '../src/data.js';

const seen = new Set();
let tested = 0;
for (const h of HULL_CLASSES) {
  const plan = cabinPlan(h.id);
  seen.add(JSON.stringify(plan.rooms.map(r => [r.port, r.starboard, r.island])));
  assert.ok(plan.crew.length >= h.crew + 2, h.id + ' crew');
  for (const [x, z] of plan.crew) {
    const p = { x, z };
    plan.collide(p, 0.4);
    assert.deepEqual(p, { x, z }, h.id + ' crew inside furniture');
  }
  for (const id of ['helm', 'hatch', 'bunk', 'bench', 'locker', 'cargo', 'guns', 'power'])
    assert.ok(plan.stations.some(s => s.id === id), h.id + ' missing ' + id);

  const queue = [[0, -4.6]], checked = new Set(), reached = new Set();
  for (const [x, z] of queue) {
    const k = Math.round(x * 5) + '/' + Math.round(z * 5);
    if (checked.has(k)) continue;
    checked.add(k);
    const p = { x, z };
    plan.collide(p, 0.55);
    if (Math.hypot(p.x - x, p.z - z) > 0.001) continue;
    const station = plan.nearest(p);
    if (station) reached.add(station);
    for (const [dx, dz] of [[0, 0.2], [0, -0.2], [0.2, 0], [-0.2, 0]]) queue.push([x + dx, z + dz]);
  }
  for (const s of plan.stations) assert.ok(reached.has(s), h.id + ' blocked ' + s.id + ' at ' + s.z);
  assert.equal(plan.nearest({ x: 0, z: plan.aft - 1.62 }).id, 'hatch');
  tested += reached.size;
}
assert.equal(seen.size, HULL_CLASSES.length);
console.log(seen.size + ' unique plans, ' + tested + ' stations reachable at full player radius');
