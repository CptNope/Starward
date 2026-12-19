import assert from 'node:assert/strict';
import { cabinPlan } from '../src/cabin-plan.js';
import { HULL_CLASSES } from '../src/data.js';
import { watchPosts, route, openLine } from '../src/crew-path.js';
import { assign, readyTeam, checkIn, experience, fieldStats, issue, rank, injured, revive, recover } from '../src/crew.js';

const p = { crew: [1, 2, 3].map(seed => ({ seed, level: 1, role: 'pilot' })), inventory: [] };
const [a, b, c] = p.crew;
assert.ok(assign(p, a, 'away') && assign(p, b, 'away'));
assert.equal(assign(p, c, 'away'), false);
assert.ok(assign(p, a, 'wing'));
assert.deepEqual(readyTeam(p), [b]);
assert.ok(!a.away && a.wing);
assert.ok(assign(p, c, 'away'));
assert.ok(checkIn(b) && !checkIn(b));
const novice = fieldStats(b);
assert.ok(experience(b, 30) && checkIn(b));
experience(b, 200);
assert.equal(rank(b), 3);
assert.ok(fieldStats(b).dmg > novice.dmg && fieldStats(b).hp > novice.hp);
injured(b);
assert.deepEqual(readyTeam(p), [c]);
assert.ok(!revive(p, b));
p.inventory.push({kind:'medkit'});
assert.ok(revive(p, b) && !revive(p, b));
assert.equal(p.inventory.length, 0);
recover(b);
assert.deepEqual(readyTeam(p), [b,c]);
p.inventory.push({kind:'suit', id:'s1'}, {kind:'suit', id:'s2'});
assert.ok(!issue(p,b,'pweapon','s1') && issue(p,b,'suit','s1'));
while (p.inventory.length < 40) p.inventory.push({});
assert.ok(!issue(p,b,'suit',null) && issue(p,b,'suit','s2'));
assert.equal(p.inventory[0].id,'s1');
assert.equal(b.kit.suit.id,'s2');
let paths = 0;
for (const h of HULL_CLASSES) {
  const plan = cabinPlan(h.id), posts = watchPosts(plan);
  assert.ok(posts.length > h.crew + 2);
  for (const start of posts) for (const end of posts) {
    if (start === end) continue;
    const path = route(plan, start, end);
    assert.ok(path.length, h.id + ' blocked route ' + JSON.stringify({start,end}));
    let prev = start;
    for (const step of path) {
      assert.ok(openLine(plan, prev, step, 0.43));
      prev = step;
    }
    assert.equal(prev.x,end.x); assert.equal(prev.z,end.z); paths++;
  }
}
console.log('PASS',paths,'crew routes, team caps, promotions, field kit, recovery and check-ins');
