import { HULL_CLASSES } from './data.js';
import { cargoUsed, crewCap, shipStats } from './player.js';

export const PACK_LIMIT = 40;
export const tradeValue = hull => Math.round(hull.price * 0.45);

// A missing prize means a shipyard purchase. An empty array is still a capture.
export function previewHull(player, id, prize = null) {
  const from = HULL_CLASSES.find(h => h.id === player.ship.cls);
  const to = HULL_CLASSES.find(h => h.id === id);
  if (!to || (!prize && from === to)) return null;
  const next = { ...player, ship: { ...player.ship, cls: id }, equip: { ...player.equip } };
  const stowed = [];
  for (let i = to.slots + 1; i <= 4; i++) {
    const key = 'weapon' + i;
    if (next.equip[key]) {
      stowed.push(next.equip[key]);
      delete next.equip[key];
    }
  }
  const cargo = cargoUsed(player), crew = player.crew.length;
  const hold = shipStats(next).cargo, bunks = crewCap(next);
  const required = player.inventory.length + stowed.length;
  const recovered = (prize || []).slice(0, Math.max(0, PACK_LIMIT - required));
  const cost = prize ? 0 : Math.max(0, to.price - tradeValue(from));
  const issues = [];
  if (crew > bunks) issues.push('Crew berths needed · ' + (crew - bunks));
  if (cargo > hold) issues.push('Unload ' + (cargo - hold) + (cargo - hold === 1 ? ' cargo unit' : ' cargo units'));
  if (required > PACK_LIMIT) issues.push('Inventory slots needed · ' + (required - PACK_LIMIT));
  if (cost > player.credits) issues.push('Short by ' + (cost - player.credits).toLocaleString() + ' cr');
  return { from, to, cost, issues, crew, bunks, hold, cargo, stowed, recovered,
    equipped: next.equip, pack: required + recovered.length, left: (prize?.length || 0) - recovered.length };
}

// Recheck at the point of transfer. Neither code path can silently fire crew,
// delete a player's cargo, or put captured loot ahead of their own equipment.
export function transferHull(player, id, capture = null) {
  const plan = previewHull(player, id, capture ? capture.loadout.weapons || [] : null);
  if (!plan || plan.issues.length) return false;
  player.ship = capture
    ? { cls: id, name: capture.name, hull: 0.35, shield: 0, energy: 1, missiles: 0 }
    : { ...player.ship, cls: id, hull: 1, shield: 1 };
  player.credits -= plan.cost;
  player.equip = plan.equipped;
  player.inventory.push(...plan.stowed, ...plan.recovered);
  return true;
}
