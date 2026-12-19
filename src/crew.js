import { PACK_LIMIT } from './refit.js';

// A crew member is the only owner of their assignment, experience and issued kit.
// Actors, routes, targets and current orders belong to an individual scene.
export const duties = {
  assault: ['Assault', '+30% field damage', 0xff8657],
  medic: ['Medic', 'Treats nearby wounds', 0x65f5ad],
  tech: ['Engineer', 'Restores nearby shields', 0x66cfff],
  scout: ['Scout', 'Marks nearby deposits and caches', 0xffd354],
};
export const orders = { follow: 'Follow', hold: 'Hold position', quiet: 'Follow quietly' };
export const grades = ['Recruit', 'Specialist', 'Veteran', 'Elite'];
export const thresholds = [0, 30, 85, 175];
export const rank = c => thresholds.filter(n => (c.fieldXP || 0) >= n).length - 1;
export const duty = c => c.duty || ({ medic: 'medic', engineer: 'tech', pilot: 'scout',
  scientist: 'scout', smuggler: 'scout', merchant: 'tech' }[c.role] || 'assault');
export const readyTeam = p => p.crew.filter(c => !c.posting && c.away && !c.wing && !c.injured).slice(0, 2);
export const morale = c => c.morale ?? 70;
export const trust = c => c.trust || 0;
export const canCheckIn = c => c.lastTalk !== (c.fieldXP || 0);
export const gear = c => c.kit?.pweapon || c.weapon;

export function assign(p, c, post) {
  if (!p.crew.includes(c) || c.posting || !['ship', 'away', 'wing'].includes(post)) return false;
  if (post !== 'ship' && (c.injured || p.crew.filter(o => o !== c && o[post]).length >= 2)) return false;
  c.wing = post === 'wing';
  c.away = post === 'away';
  return true;
}

// Swap through the same inventory index so a full pack can still exchange gear.
export function issue(p, c, kind, id) {
  if (!p.crew.includes(c) || c.posting || !['pweapon', 'suit'].includes(kind)) return false;
  const old = c.kit?.[kind], bag = p.inventory;
  if (!id) {
    if (!old || bag.length >= PACK_LIMIT) return false;
    bag.push(old); delete c.kit[kind];
  } else {
    const index = bag.findIndex(it => it.id === id && it.kind === kind);
    if (index === -1) return false;
    const [item] = bag.splice(index, 1, ...(old ? [old] : []));
    (c.kit ??= {})[kind] = item;
  }
  return true;
}

export function fieldStats(c) {
  const suit = c.kit?.suit?.stats || {}, r = rank(c);
  const hp = Math.round((70 + c.level * 12 + (suit.hpMax || 0)) * (1 + r * 0.15));
  const dmg = (duty(c) === 'assault' ? 0.78 : 0.6) * (1 + r * 0.12 + trust(c) * 0.001 + (morale(c) - 70) / 500);
  return { hp, dmg, armor: 2 * c.level + (suit.armor || 0) };
}

export function experience(c, n) {
  const previous = rank(c);
  c.fieldXP = Math.min(thresholds.at(-1), (c.fieldXP || 0) + n);
  c.morale = Math.min(100, morale(c) + 2);
  c.trust = Math.min(100, trust(c) + 1);
  return rank(c) > previous;
}

export function checkIn(c) {
  if (!canCheckIn(c)) return false;
  c.lastTalk = c.fieldXP || 0;
  c.trust = Math.min(100, trust(c) + 6);
  c.morale = Math.min(100, morale(c) + 5);
  return true;
}

export function injured(c) {
  c.injured = true;
  c.condition = 0;
  c.morale = Math.max(0, morale(c) - 20);
}

export function recover(c, fraction = 1) {
  c.injured = false;
  c.condition = fraction;
  c.morale = Math.min(100, morale(c) + 10);
}

export function revive(p, c) {
  const i = p.inventory.findIndex(item => item.kind === 'medkit');
  if (i < 0 || !c.injured || !p.crew.includes(c)) return false;
  p.inventory.splice(i, 1);
  recover(c, 0.45);
  c.trust = Math.min(100, trust(c) + 5);
  return true;
}
