// Faction commissions: sign on with a faction, earn merit fighting its wars and climb the
// ranks for requisition pay and gear. Enlisting makes its enemies treat you as hostile.
import { factionsAtWar } from './gen/universe.js';

export const RANKS = [
  { name: 'Recruit', merit: 0 }, { name: 'Ensign', merit: 15 }, { name: 'Lieutenant', merit: 40 },
  { name: 'Commander', merit: 90 }, { name: 'Captain', merit: 180 }, { name: 'Commodore', merit: 320 }, { name: 'Admiral', merit: 500 },
];
// Past Admiral, every 200 merit is another service star.
export const STAR = 200;
export const ENLIST_REP = 25;

export const serving = p => p.commission && p.commission.fac !== null && p.commission.fac !== undefined ? p.commission : null;

export function rankOf(merit) {
  let i = 0;
  while (i + 1 < RANKS.length && merit >= RANKS[i + 1].merit) i++;
  const stars = i === RANKS.length - 1 ? Math.floor((merit - RANKS[i].merit) / STAR) : 0;
  return { i, stars, name: RANKS[i].name + (stars ? ' ★' + stars : ''),
    next: i + 1 < RANKS.length ? RANKS[i + 1].merit : RANKS[i].merit + (stars + 1) * STAR };
}

// Why you can't sign on here, or null if you can.
export function enlistBlock(U, p, fac) {
  const f = U.factions[fac];
  if (!f || f.ideology === 'pirate') return 'Pirates don’t issue commissions.';
  if (serving(p)?.fac === fac) return 'You already serve here.';
  if ((p.rep[fac] ?? 0) < ENLIST_REP) return `Needs reputation ${ENLIST_REP} with the ${f.name}.`;
  return null;
}

// Sign on. Every faction at war with your new flag marks you hostile.
export function enlist(U, p, fac) {
  if (enlistBlock(U, p, fac)) return null;
  const enemies = U.factions.filter(f => f.id !== fac && factionsAtWar(U, f.id, fac));
  for (const e of enemies) p.rep[e.id] = Math.min(p.rep[e.id] ?? 0, -35);
  p.commission = { fac, merit: 0, paid: 0, since: p.time || 0, served: (p.commission?.served || 0) };
  return enemies;
}

export function resign(p) {
  const c = serving(p);
  if (!c) return false;
  p.commission = { fac: null, merit: 0, paid: 0, served: (c.served || 0) + 1 };
  return true;
}

// Add merit. Returns the new rank when you were promoted.
export function addMerit(p, n) {
  const c = serving(p);
  if (!c || n <= 0) return null;
  const before = rankOf(c.merit);
  c.merit += n;
  const after = rankOf(c.merit);
  return after.i > before.i || after.stars > before.stars ? after : null;
}

// Merit for a kill: the commission's enemies count, more in a contested system it fights over.
export function killMerit(U, p, faction, front) {
  const c = serving(p);
  if (!c || faction === null || faction === undefined || faction === c.fac) return 0;
  if (!factionsAtWar(U, c.fac, faction)) return 0;
  return front && (front.att === c.fac || front.def === c.fac) ? 2 : 1;
}

// Requisition paid on each promotion.
export const requisition = (rank, level) => 600 * (rank.i + 1) + 120 * level + rank.stars * 1500;
// War contracts for your own faction pay more with rank.
export const warBonus = (p, giver) => serving(p)?.fac === giver ? 0.1 * rankOf(p.commission.merit).i : 0;
