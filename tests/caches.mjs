import assert from 'node:assert/strict';
import { RNG } from '../src/rng.js';
import { cacheLabel,collectCache } from '../src/caches.js';
import { links } from '../src/caches-data.js';
import { genLoot } from '../src/gen/items.js';

function encounter(seed) {
  const inventory=[], events=[];
  const game={
    inventory,events,slots:2,room:1,ui:{toast:s=>events.push(s)},
    addCargo(id,n) { if(!this.room)return 0;this.room-=n;events.push(id);return n; },
    giveItem(item) { if(inventory.length>=this.slots)return false; inventory.push(item);return true; },
    missionProgress:id=>events.push(id),addXP:n=>events.push(n),addCredits:n=>events.push(n)
  };
  return {game,ps:{hack:3,luck:0},env:{level:4},rng:new RNG(seed)};
}

const mode=encounter(93),g=mode.game,box={relic:true,locked:4,credits:127,missionId:'test'};
assert.equal(collectCache(mode,box),false);
assert.ok(!box.opened && !box.items);
assert.ok(cacheLabel(box).includes('Hacking 4'));
mode.ps.hack=4;
g.slots=1;g.room=0;
assert.ok(collectCache(mode,box));
assert.equal(g.inventory.length,1);
assert.ok(g.inventory[0].tier>=3);
assert.ok(box.relicPending && !box.empty);
assert.ok(cacheLabel(box).includes('Xeno Relic'));
const pending=box.items[0], roll=mode.rng.s;
assert.equal(collectCache(mode,box),false);
assert.equal(mode.rng.s,roll);
g.slots=2;
collectCache(mode,box);
assert.equal(g.inventory[1],pending);
assert.ok(!box.empty);
g.room=1;
collectCache(mode,box);
collectCache(mode,box);
assert.ok(box.empty);
assert.deepEqual(g.events.slice(1),[127,60,'test','relic',80]);
const drop={items:[],credits:49,drop:true};
assert.ok(collectCache(mode,drop));
assert.ok(drop.empty);
assert.equal(g.events.at(-1),49);
for(let i=1;i<=300;i++){
  const m=encounter(i), r=new RNG(i);
  collectCache(m,{});
  const n=1+Number(r.chance(.4));
  assert.equal(m.game.inventory.length,n);
  for (const item of m.game.inventory) {
    const expected=genLoot(r,4);
    assert.equal(expected.name,item.name);
    assert.equal(expected.tier,item.tier);
  }
  for(const vault of [false,true]) {
    const f=encounter(i);
    collectCache(f,{locked:vault?0:2,relic:vault});
    assert.ok(f.game.inventory[0].tier>=(vault?3:2));
    if (vault) assert.equal(f.game.inventory.length,2);
  }
}
for(const part of Object.values(links)) {
  assert.equal(part.keys.length,31);
  assert.ok(part.keys.flat().every(Number.isFinite));
}
assert.ok(links.Lid.keys.at(-1)[3]<-.73);
assert.ok(links.WestSeal.keys.at(-1)[0]<-.7);
assert.ok(links.EastSeal.keys.at(-1)[0]>.7);
console.log('PASS 900 reward rolls, capacity retries, lock denial, one-time credit, XP, mission and relic transfer');
