import assert from 'node:assert/strict';
import { HULL_CLASSES } from '../src/data.js';
import { genShipDef, genUniverse } from '../src/gen/universe.js';
import { RNG } from '../src/rng.js';
import { planDeck, CELL } from '../src/deck.js';
import { populateDeck } from '../src/interior.js';

const U = genUniverse('STARWARD');
let total = 0;
for (const { id } of HULL_CLASSES) for (let seed = 0; seed < 25; seed++) {
  const def = genShipDef(U, new RNG('deck-' + seed), { cls:id, faction:1, level:4 });
  const deck = planDeck(def);
  assert.deepEqual(deck.fixtures, planDeck(def).fixtures);
  for (const p of deck.fixtures) {
    assert(deck.blocksShot({x:p.x, y:p.h - 0.1, z:p.z}));
    const sample = { x:p.x, z:p.z };
    deck.collide(sample, 0.55);
    assert(Math.hypot(sample.x-p.x,sample.z-p.z) > 0.55);
  }
  for (let x=deck.air.x; x<=deck.captain.x; x+=0.5) {
    const p={x, y:1.5, z:0};
    deck.collide(p, 0.6);
    assert.equal(p.x, x); assert.equal(p.z, 0); assert(!deck.blocksShot(p));
  }
  // Flood the finished deck at one-unit spacing with the full controller radius.
  const seen = new Set(), q = [deck.air];
  const key = p => p.x + ',' + p.z;
  for (let i=0; i<q.length; i++) {
    const p=q[i];
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const v={x:p.x+dx,z:p.z+dz}, k=key(v);
      if (seen.has(k)) continue;
      if (!deck.walkable(Math.round(v.x/CELL), Math.round(v.z/CELL))) continue;
      deck.collide(v, 0.55);
      if (k!==key(v)) continue;
      seen.add(k); q.push(v);
    }
  }
  for (const type of ['peaceful','hostile','derelict']) {
    const ship = {def, derelict:type==='derelict',missionId:type==='derelict'?'salvage':null};
    const env={ship,deck,peaceful:type==='peaceful',actors:[],crates:[]};
    populateDeck(env,U);
    const used=new Set();
    for(const obj of [...env.actors,...env.crates]) {
      const k=key(obj.pos);
      assert(seen.has(k),id+' '+type+' unreachable '+k);
      assert(!used.has(k),id+' overlap '+k);
      used.add(k);
    }
    assert.equal(env.actors.filter(a=>a.captain).length,ship.derelict?0:1);
    assert(env.actors.every(a=>a.team===(env.peaceful?'p':'h')));
    if (env.peaceful && id==='freighter') assert(env.actors.some(a=>a.quartermaster && a.npc.role==='merchant'));
    if (ship.derelict) assert(env.crates.some(c=>c.missionId===ship.missionId));
    total++;
  }
}
console.log(total+' interior scenarios passed across '+HULL_CLASSES.length+' hull classes');
