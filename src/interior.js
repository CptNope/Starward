import * as THREE from 'three';
import { RNG } from './rng.js';
import { genNPC } from './gen/universe.js';
import { planDeck, CEIL } from './deck.js';
import { restoreDeck } from './exploration.js';
import { buildDeck } from './deck-art.js';

function vec(p) { return new THREE.Vector3(p.x, 0, p.z); }

// A room's occupant and loot sockets never overlap cover or the main aisle.
// Reserve the contract cache before the crew, even on a tiny scout.
export function populateDeck(env, U) {
  const { ship, deck, peaceful } = env, def = ship.def;
  const r = new RNG(def.seed).fork('crew');
  const loot = new RNG(def.seed).fork('salvage');
  const layout = new RNG(def.seed).fork('positions');
  const available = deck.free.map(cells => layout.shuffle(cells.slice()));
  const bridge = available.length - 1;
  function point(index) {
    const p = available[index].pop() || available.find(a => a.length)?.pop();
    if (!p) throw new Error('Missing interior spawn point for ' + def.cls);
    return vec(p);
  }
  if (ship.missionId) env.crates.push({ pos: point(bridge), missionId: ship.missionId, level: def.level });
  const visitors = peaceful ? r.int(2, 5) : 2 + Math.round(
    (def.cls === 'dreadnought' ? 12 : def.cls === 'frigate' ? 8 : def.cls === 'corvette' ? 6 : 3) * r.range(0.8, 1.3));
  const count = ship.derelict ? r.int(0, 3) : visitors;
  for (let i = 0; i < count; i++) {
    const trader = peaceful && deck.family === 'cargo' && i === 0;
    const faction = ship.derelict ? U.factions.find(f => f.ideology === 'pirate').id : def.faction;
    const role = trader ? 'merchant' : !peaceful && r.chance(0.7) ? 'soldier' : null;
    const npc = genNPC(U, r, { faction, role, level: def.level });
    env.actors.push({ kind: 'npc', npc, level: npc.level, team: peaceful ? 'p' : 'h',
      aggro: 22, pos: point(1 + i % bridge), crew: true, stationary: trader, quartermaster: trader });
  }
  if (!ship.derelict) {
    const npc = { ...def.captain, hp: (def.captain.hp || 80) * (peaceful ? 1 : 2.5) };
    env.actors.push({ kind: 'npc', npc, level: npc.level, team: peaceful ? 'p' : 'h', aggro: 22,
      pos: vec(deck.captain), boss: !peaceful, stationary: true, captain: true });
  }
  if (!peaceful) env.crates.push({ pos: point(bridge), locked: Math.min(5, 1 + Math.floor(def.level / 5)), level: def.level + 2 });
  const caches = loot.int(2, 4) + (ship.derelict ? 3 : 0);
  for (let i = 0; i < caches; i++) env.crates.push({ pos: point(loot.int(0, bridge)),
    locked: loot.chance(0.3) ? loot.int(1, 3) : 0, level: def.level + (ship.derelict && i < 3 ? 1 : 0) });
}

export function makeInteriorEnv(game, spaceMode, ship, peaceful) {
  const { def } = ship, deck = planDeck(def);
  const color = game.U.factions[def.faction]?.color ?? 0x8daec1;
  const env = {
    type: 'interior', level: def.level, gravity: 1, hazard: 0, height: () => 0,
    collide: deck.collide, blocksShot: deck.blocksShot, ceiling: CEIL,
    title: ship.derelict ? `Exploring the ${def.name}. Scavengers may be aboard.` :
      peaceful ? `Aboard the ${def.name} (${def.clsName})` : `Boarding the ${def.name}! Clear the crew.`,
    actors: [], crates: [], deposits: [], deck, ship, peaceful, onExit: mode => game.leaveInterior(mode),
    build(scene) {
      populateDeck(env, game.U);
      restoreDeck(env);
      env.update = buildDeck(scene, deck, color, ship.derelict, def.seed);
      return { pos: vec(deck.air), yaw: -Math.PI / 2, exit: { pos: vec(deck.air), r: 2.6, label: 'Return through the airlock' } };
    },
  };
  return env;
}
