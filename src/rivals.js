// Rivals: pilots who beat you, or slipped away, come back stronger and hunt you across the
// galaxy until you finish them. Factions that hate you send kill teams.
import * as THREE from 'three';
import { dist } from './gen/universe.js';
import { warDay } from './war.js';

const MAX_RIVALS = 4, REACH = 26, FINAL_GRUDGE = 3;
const EPITHETS = ['the Undying', 'Grudgebearer', 'the Returned', 'Ashwake', 'Last Light', 'the Patient', 'Ironjaw', 'Nightfall'];

// Make a rival from a ship. `why` is 'killed you' or 'escaped'.
export function makeRival(p, ship, why, sysId) {
  p.rivals ??= [];
  const name = (ship.def?.captain?.name || ship.name).replace(/^"|"$/g, '');
  if (p.rivals.some(r => r.name === name)) return null;
  if (p.rivals.length >= MAX_RIVALS) p.rivals.shift();
  const r = { id: 'r' + ((p.rivalSerial = (p.rivalSerial || 0) + 1)), name, ship: ship.def?.name || ship.name, fac: ship.faction ?? null,
    cls: ship.def?.cls || 'fighter', level: Math.max(ship.level || 1, p.level || 1) + 1, grudge: 0, why, sysId, seen: warDay(p),
    epithet: EPITHETS[(name.length + (p.rivalSerial || 0)) % EPITHETS.length] };
  p.rivals.push(r);
  return r;
}

// On arrival: a rival that has had a day to track you may jump in. At most one per system.
export function pickRival(U, p, sysId, roll) {
  const here = U.systems[sysId], today = warDay(p);
  const ready = (p.rivals || []).filter(r => today > r.seen && dist(here, U.systems[r.sysId] ?? here) <= REACH);
  if (!ready.length || roll > 0.3 + 0.1 * ready.length) return null;
  return ready.sort((a, b) => b.grudge - a.grudge)[0];
}

export function spawnRival(mode, r) {
  const g = mode.game, P = g.player, rng = mode.rng;
  const at = mode.player.pos.clone().add(new THREE.Vector3(rng.range(-1, 1), rng.range(-0.2, 0.2), rng.range(-1, 1)).normalize().multiplyScalar(2600));
  const level = Math.max(r.level, P.level + 1) + r.grudge;
  const [ship] = mode.spawnGroup({ faction: r.fac, n: 1, role: 'raid', cls: r.cls, name: `${r.name} ${r.epithet}`, level, bounty: true, at });
  ship.rivalId = r.id;
  ship.st.hullMax *= 1.4 + 0.2 * r.grudge; ship.hull = ship.st.hullMax;
  ship.st.shieldMax *= 1.3; ship.shield = ship.st.shieldMax;
  const wing = mode.spawnGroup({ faction: r.fac, n: Math.min(3, 1 + r.grudge), role: 'raid', level: level - 1, at });
  for (const s of [ship, ...wing]) { s.target = mode.player; s.state = 'attack'; s.aggro.add(mode.player); }
  r.seen = warDay(P); r.sysId = mode.sysId;
  g.ui.toast(`☠ Your rival ${r.name} ${r.epithet} has tracked you down${r.grudge ? ' — and brought friends' : ''}!`, '#ff5a8a');
  return ship;
}

// The rival's ship went down. Returns 'escaped' (comes back stronger) or 'defeated'.
export function rivalDown(p, id, roll) {
  const r = (p.rivals || []).find(x => x.id === id);
  if (!r) return null;
  if (r.grudge < FINAL_GRUDGE && roll < 0.5) {
    r.grudge++; r.level += 2; r.seen = warDay(p);
    return { r, out: 'escaped' };
  }
  p.rivals = p.rivals.filter(x => x !== r);
  return { r, out: 'defeated' };
}

// Factions that hate you send kill teams into their own space.
export function hunterChance(U, p, sys) {
  if (sys.owner === null) return 0;
  const rep = p.rep[sys.owner] ?? 0;
  return rep <= -60 ? 0.35 : rep <= -35 ? 0.15 : 0;
}
