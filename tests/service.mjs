import assert from 'node:assert/strict';
import { genUniverse, factionsAtWar } from '../src/gen/universe.js';
import { enlist, enlistBlock, resign, addMerit, killMerit, rankOf, serving, warBonus, requisition, ENLIST_REP } from '../src/commission.js';
import { ensureOrders, progressOrder, ORDER_PERIOD, period } from '../src/orders.js';
import { makeRival, pickRival, rivalDown, hunterChance } from '../src/rivals.js';
import { WAR_DAY } from '../src/war.js';

const U = genUniverse('SERVICE');
// ---- Commissions
const fac = U.factions.find(f => f.ideology === 'militarist'), pirate = U.factions.find(f => f.ideology === 'pirate');
const p = { time: 0, level: 5, rep: Object.fromEntries(U.factions.map(f => [f.id, 0])), systemId: U.startSystem };
assert.match(enlistBlock(U, p, pirate.id), /Pirates/);
assert.match(enlistBlock(U, p, fac.id), /reputation/);
p.rep[fac.id] = ENLIST_REP;
const foes = enlist(U, p, fac.id);
assert.ok(serving(p));
for (const f of foes) { assert.ok(factionsAtWar(U, f.id, fac.id)); assert.ok(p.rep[f.id] <= -35); }
assert.match(enlistBlock(U, p, fac.id), /already/);
assert.equal(rankOf(0).name, 'Recruit');
assert.equal(addMerit(p, 14), null);
assert.equal(addMerit(p, 1).name, 'Ensign');
assert.equal(rankOf(500).name, 'Admiral');
assert.equal(rankOf(700).name, 'Admiral ★1');
const foe = foes[0];
if (foe) {
  assert.equal(killMerit(U, p, foe.id, null), 1);
  assert.equal(killMerit(U, p, foe.id, { att: fac.id, def: foe.id }), 2);
}
assert.equal(killMerit(U, p, fac.id, null), 0);
assert.ok(warBonus(p, fac.id) > 0); assert.equal(warBonus(p, -1), 0);
assert.ok(requisition(rankOf(40), 5) > requisition(rankOf(15), 5));
assert.ok(resign(p)); assert.equal(serving(p), null); assert.equal(resign(p), false);
// ---- Orders
const q = { time: 0, level: 3 };
assert.ok(ensureOrders(q, 'S')); assert.equal(ensureOrders(q, 'S'), false);
assert.equal(q.orders.list.length, 3);
assert.equal(new Set(q.orders.list.map(o => o.kind)).size, 3);
const same = { time: 0, level: 3 }; ensureOrders(same, 'S');
assert.deepEqual(same.orders, q.orders, 'orders are deterministic per hour');
let all = false;
for (const o of q.orders.list) {
  const r = progressOrder(q, o.kind, o.need, o.kind === 'jump' ? undefined : undefined);
  assert.ok(r.done.includes(o)); all = all || r.all;
}
assert.ok(all && q.orders.bonus);
assert.equal(progressOrder(q, q.orders.list[0].kind, 5).all, false, 'the bonus pays once');
const j = { time: 0, level: 1, orders: { period: 0, bonus: false, seen: [], list: [{ kind: 'jump', need: 2, got: 0, done: false }] } };
progressOrder(j, 'jump', 1, 7); progressOrder(j, 'jump', 1, 7);
assert.equal(j.orders.list[0].got, 1, 'the same system counts once');
q.time = ORDER_PERIOD; assert.ok(ensureOrders(q, 'S')); assert.equal(q.orders.period, period(q));
// ---- Rivals
const r0 = { time: 0, level: 4, rep: {}, systemId: U.startSystem };
const ship = { name: 'Kestrel', faction: pirate.id, level: 6, def: { name: 'Kestrel', cls: 'gunship', captain: { name: 'Vex Arro' } } };
const rival = makeRival(r0, ship, 'killed you', U.startSystem);
assert.equal(rival.name, 'Vex Arro'); assert.equal(makeRival(r0, ship, 'killed you', U.startSystem), null);
assert.equal(pickRival(U, r0, U.startSystem, 0), null, 'a rival needs a day to track you');
r0.time = 2 * WAR_DAY;
assert.equal(pickRival(U, r0, U.startSystem, 0), rival);
assert.equal(pickRival(U, r0, U.startSystem, 0.99), null);
let res = rivalDown(r0, rival.id, 0);
assert.equal(res.out, 'escaped'); assert.equal(rival.grudge, 1);
for (let i = 0; i < 2; i++) rivalDown(r0, rival.id, 0);
res = rivalDown(r0, rival.id, 0);
assert.equal(res.out, 'defeated', 'three escapes and they are done'); assert.equal(r0.rivals.length, 0);
for (let i = 0; i < 6; i++) makeRival(r0, { ...ship, def: { ...ship.def, captain: { name: 'R' + i } } }, 'escaped', U.startSystem);
assert.equal(r0.rivals.length, 4, 'at most four rivals');
const owned = U.systems.find(s => s.owner === fac.id);
assert.equal(hunterChance(U, { rep: { [fac.id]: 0 } }, owned), 0);
assert.ok(hunterChance(U, { rep: { [fac.id]: -70 } }, owned) > hunterChance(U, { rep: { [fac.id]: -40 } }, owned));
console.log('PASS commissions, merit and ranks, deterministic orders with one-time bonus, rivals escape and return, kill teams');
