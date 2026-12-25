// Tame companions: offer Xeno Biomatter to a calm animal and it may follow you. A pet fights
// beside you, sniffs out points of interest, and comes along to every world you land on.
// One at a time. If it's knocked out it's back by your next landing.
import * as THREE from 'three';
import { cultureWord } from './gen/names.js';

export const TAME_COST = 2;
const CHANCE = { skittish: 0.6, grazer: 0.5, territorial: 0.35 };
export const tameable = a => a.alive && a.kind === 'creature' && a.team === 'n' && CHANCE[a.temper] !== undefined && !(a.fleeT > 0);

export function tameLabel(p, a) {
  const have = p.cargo.bio || 0, swap = p.pet ? ` (replaces ${p.pet.name})` : '';
  return have >= TAME_COST ? `Offer ${TAME_COST} biomatter to the ${a.name}${swap}` : `Taming the ${a.name} takes ${TAME_COST} Xeno Biomatter`;
}

// Try to tame. Returns 'tamed', 'refused', 'spooked' or 'cost'.
export function tryTame(mode, a, roll) {
  const g = mode.game, P = g.player;
  if ((P.cargo.bio || 0) < TAME_COST) return 'cost';
  P.cargo.bio -= TAME_COST;
  const chance = CHANCE[a.temper] + (mode.sneaking ? 0.15 : 0);
  if (roll > chance) {
    if (a.temper === 'territorial' && roll > chance + 0.35) return 'spooked';
    return 'refused';
  }
  const sp = mode.env.roster?.find(s => s.key === a.species);
  const r = mode.rng, culture = mode.U.species[r.int(0, mode.U.species.length - 1)].culture, w = cultureWord(culture, r, 2);
  P.pet = { name: w[0].toUpperCase() + w.slice(1), species: a.name.replace(/^Alpha /, ''), seed: sp?.seed ?? a.seed, plan: sp?.plan, scale: (sp?.scale || 1) * (a.temper === 'skittish' ? 1.3 : 1),
    temper: a.temper, home: mode.env.planet.name, since: P.time || 0 };
  // The wild one leaves; the pet arrives in its place so its stats are a pet's.
  a.alive = false; a.mesh.visible = false;
  spawnPet(mode, a.pos.clone());
  return 'tamed';
}

export function spawnPet(mode, at) {
  const P = mode.game.player, pet = P.pet;
  if (!pet || !['ground', 'cavern'].includes(mode.env.type)) return null;
  const pos = at || mode.me.pos.clone().add(new THREE.Vector3(2.5, 0, 2.5));
  const a = mode.addActor({ kind: 'creature', seed: pet.seed, plan: pet.plan, pack: -7, level: Math.max(1, P.level), team: 'p', aggro: 0,
    name: `${pet.name} the ${pet.species}`, scale: pet.scale, pos });
  a.pet = true; a.hpMax = a.hp = Math.round(a.hp * 1.6); a.bite *= 1.2;
  return a;
}

// Follow the captain, a few metres behind. Called each frame before the creature AI.
const behind = new THREE.Vector3();
export function petFollow(mode, a) {
  const me = mode.me.pos;
  behind.set(Math.sin(mode.yaw) * 3.5, 0, Math.cos(mode.yaw) * 3.5).add(me);
  a.home.copy(behind);
  const far = a.pos.distanceTo(me);
  if (far > 60) { a.pos.copy(behind); a.pos.y = mode.env.height(a.pos.x, a.pos.z); }
  if (a.target && (!a.target.alive || a.target.pos.distanceTo(me) > 30)) a.target = null;
  return far > 7 && !a.target ? behind : null;
}

// Every minute the pet noses out the nearest unrevealed point of interest.
export function petSniff(mode, a) {
  const me = mode.me.pos, list = (mode.env.pois || []).filter(o => o.pos && !o.used && !o.revealed);
  if (!list.length) return;
  const o = list.reduce((x, y) => x.pos.distanceTo(me) < y.pos.distanceTo(me) ? x : y);
  o.revealed = true;
  mode.game.ui.toast(`${a.name.split(' the ')[0]} sniffed something out · ${Math.round(o.pos.distanceTo(me))} m (marked on radar)`, '#9fe8b0');
}
