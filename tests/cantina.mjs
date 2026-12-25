import assert from 'node:assert/strict';
import { genUniverse, getSystem } from '../src/gen/universe.js';
import { RNG } from '../src/rng.js';
import { tab, menu, drink, activeDrink, soberUp, DRINK_TIME, deal, hit, stand, total, payout, BUST, rumor, tradeTip, favour, DRINKS } from '../src/cantina.js';
import { STORIES, TRUST, stage, begin, closeChapter, progressStories, finishStory, loyal } from '../src/crew-stories.js';
import { newPlayer, shipStats, skillMods } from '../src/player.js';
import { NPC_ROLES } from '../src/data.js';

const U = genUniverse('CANTINA'), p = newPlayer(U);
p.systemId = U.startSystem; p.time = 0;
const st = getSystem(U, U.startSystem).stations[0];
// ---- Drinks
assert.equal(new Set(menu(st, 1).map(d => d.id)).size, 3);
assert.deepEqual(menu(st, 1), menu(st, 1));
const plain = shipStats(p).weaponMods.dmg;
drink(p, DRINKS.find(d => d.id === 'stout'));
assert.ok(activeDrink(p) && Math.abs(shipStats(p).weaponMods.dmg - plain - 0.08) < 1e-9);
assert.equal(soberUp(p), false);
p.time = DRINK_TIME;
assert.equal(shipStats(p).weaponMods.dmg, plain, 'the bonus ends on time');
assert.ok(soberUp(p) && !soberUp(p));
// ---- The night's tab is per bar and clears the next day
tab(p, 1, 0, 3).hands = 5;
assert.equal(tab(p, 1, 0, 3).hands, 5); assert.equal(tab(p, 2, 0, 3).hands, 0); assert.equal(tab(p, 1, 0, 3).hands, 5);
assert.equal(tab(p, 1, 0, 4).hands, 0);
// ---- Dice: no holding strategy beats the house by much, and none is hopeless
const r = new RNG(99), rnd = () => r.next(), N = 60000;
const edges = [];
for (let hold = 8; hold <= 14; hold++) {
  let net = 0;
  for (let i = 0; i < N; i++) { const h = deal(1, rnd); while (!h.over && total(h.you) < hold) hit(h, rnd); stand(h, rnd); assert.ok(h.over && h.result); if (total(h.you) > BUST) assert.equal(h.result, 'lose'); net += payout(h) - 1; }
  edges.push([hold, +(net / N).toFixed(3)]);
}
console.log('return per credit by hold', JSON.stringify(edges));
const best = Math.max(...edges.map(e => e[1]));
assert.ok(best < 0.03 && best > -0.12, 'best strategy is close to even: ' + best);
// ---- Rumors and favours are real
const tip = tradeTip(U, U.startSystem);
if (tip) { assert.ok(tip.gain > 0); assert.equal(getSystem(U, tip.sys).market[tip.id], tip.sell); assert.ok(getSystem(U, tip.sys).stations.length); }
for (let d = 0; d < 30; d++) { const R = rumor(U, p, st, d); assert.ok(R.text); if (R.stars) for (const id of R.stars) assert.ok(!p.discovered.includes(id)); }
const f = favour(U, U.startSystem, st, 2, { name: 'Oro' });
assert.ok(f.title.startsWith('Favour: ') && f.reward.item && f.type !== 'raid');
// ---- Crew stories
assert.deepEqual(Object.keys(STORIES).sort(), NPC_ROLES.map(x => x.id).sort(), 'every role has a story');
for (const role of Object.keys(STORIES)) {
  const c = { id: 'c-' + role, name: 'Test', seed: 5, level: 2, role, faction: null, trust: 0 };
  p.crew = [c]; p.missions = [];
  assert.equal(stage(p, c), 'locked'); assert.equal(begin(U, p, c), null);
  for (let ch = 0; ch < 2; ch++) {
    c.trust = TRUST[ch];
    assert.equal(stage(p, c), 'offer'); assert.ok(begin(U, p, c).goal); assert.equal(stage(p, c), 'active');
    const { kind, need } = c.story;
    progressStories(p, kind, 1, 'same'); progressStories(p, kind, 1, 'same');
    assert.equal(c.story.got, 1, 'the same place counts once');
    assert.deepEqual(progressStories(p, 'nothing', 99), []);
    assert.deepEqual(progressStories(p, kind, need), need > 1 ? [c] : []);
    assert.equal(stage(p, c), 'ready'); assert.ok(closeChapter(p, c)); assert.equal(closeChapter(p, c), null);
  }
  c.trust = TRUST[2];
  const { mission } = begin(U, p, c);
  assert.equal(mission.type, 'bounty'); assert.equal(stage(p, c), 'hunt');
  p.missions = [];
  assert.equal(stage(p, c), 'lost', 'an abandoned showdown can be picked up again');
  assert.ok(begin(U, p, c).mission && p.missions.length === 1);
  const stat = NPC_ROLES.find(x => x.id === role).crew.stat, before = skillMods(p)[stat];
  assert.equal(finishStory(p, c.id), c); assert.equal(finishStory(p, c.id), null);
  assert.ok(loyal(c) && stage(p, c) === 'done');
  assert.ok(Math.abs(skillMods(p)[stat] - before * 2) < 1e-9, 'loyal crew count twice');
}
console.log('PASS drinks, tabs, fair dice, real rumors, favours, all eight crew stories');
