import assert from 'node:assert/strict';
import { HULL_CLASSES } from '../src/data.js';
import { previewHull, transferHull } from '../src/refit.js';
import { upgradeScanner } from '../src/survey.js';

function captain(cls) {
  return {
    ship: { cls, name: 'Wayfarer', energy: 1, missiles: 2 },
    surveyLens: true, mineralFilter: true, cargo: { ore: 2 }, credits: 1000000,
    crew: [{ role: 'pilot', level: 1 }], skills: {}, inventory: [], pequip: {},
    equip: { weapon1: { name: 'A', weapon: {} } },
  };
}

let scenarios = 0;
for (const from of HULL_CLASSES) for (const to of HULL_CLASSES) {
  for (const capture of [null, { name: 'Prize', loadout: { weapons: [{ name: 'Recovered' }] } }]) {
    const p = captain(from.id);
    for (let i = 2; i <= from.slots; i++) p.equip['weapon' + i] = { name: 'Weapon ' + i, weapon: {} };
    const before = structuredClone(p);
    const plan = previewHull(p, to.id, capture?.loadout.weapons);
    assert.deepEqual(p, before);
    if (!capture && from === to) {
      assert.equal(plan, null);
      assert.equal(transferHull(p, to.id), false);
      continue;
    }
    assert.ok(transferHull(p, to.id, capture));
    assert.equal(p.ship.cls, to.id);
    assert.equal(p.credits, before.credits - (capture ? 0 : Math.max(0, to.price - Math.round(from.price * .45))));
    assert.equal(p.inventory.length, Math.max(0, from.slots - to.slots) + Number(!!capture));
    assert.equal(p.inventory.length, plan.pack);
    assert.deepEqual(p.crew, before.crew);
    assert.deepEqual(p.cargo, before.cargo);
    assert.ok(p.surveyLens && p.mineralFilter);
    scenarios++;
  }
}

const p = captain('frigate');
p.cargo.ore = 11;
p.crew.push({ role: 'medic', level: 1 });
p.equip.weapon4 = { name: 'Stow', weapon: {} };
p.inventory = Array.from({ length: 40 }, (_, i) => ({ name: String(i) }));
const prize = { name: 'Scout', loadout: { weapons: [{ name: 'Extra' }] } };
for (const resolve of [() => p.skills.leadership = 2, () => p.cargo.ore--, () => p.inventory.pop()]) {
  const blocked = structuredClone(p);
  assert.equal(transferHull(p, 'scout'), false);
  assert.equal(transferHull(p, 'scout', prize), false);
  assert.deepEqual(p, blocked);
  resolve();
}
assert.equal(previewHull(p, 'scout', prize.loadout.weapons).left, 1);
assert.ok(transferHull(p, 'scout', prize));
assert.equal(p.inventory.length, 40);
assert.equal(p.inventory.at(-1).name, 'Stow');
assert.equal(p.crew.length, 2);
p.credits = 0;
assert.equal(transferHull(p, 'frigate'), false);
assert.equal(p.ship.cls, 'scout');

const legacy = captain('fighter');
delete legacy.mineralFilter;
legacy.parts = 4;
legacy.cargo.crystal = 1;
assert.equal(upgradeScanner(legacy), false);
assert.equal(legacy.parts, 4);
legacy.cargo.crystal = 2;
assert.equal(upgradeScanner(legacy), true);
assert.equal(upgradeScanner(legacy), false);
assert.equal(legacy.parts + legacy.cargo.crystal, 0);
console.log(scenarios, 'hull transfers plus capacity, trade, loot and scanner checks passed');
