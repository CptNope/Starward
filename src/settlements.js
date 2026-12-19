import { baseKey, shipment, operator, freightStatus, manifest } from './base-duty.js';
import { RNG, hashInts } from './rng.js';

export const kioskPlot = { x:-4.4, z:-8.65 };
const first = ['Vela', 'Arc', 'Kestrel', 'Mica', 'Sable', 'Yarrow', 'Delta', 'Mirren', 'Nacre', 'Halcyon'];
const districts = [
  { name: 'Exchange', suffix: ['Market', 'Quay', 'Crossing'], color: 0xffb552, trade: 'food' },
  { name: 'Research colony', suffix: ['Field', 'Reach', 'Station'], color: 0x50e3c0, trade: 'med' },
  { name: 'Mining town', suffix: ['Ridge', 'Forge', 'Shaft'], color: 0x78bcff, trade: 'ore' },
];

export function townsFor(sys, planet, sites, minerals) {
  const towns = [];
  for (const [i, site] of sites.entries()) {
    if (site.kind !== 'faction') continue;
    const seed = hashInts(planet.seed, i, 1601), rng = new RNG(seed);
    const type = (planet.biome === 'crystal' || planet.biome === 'barren') ? 2 :
      (planet.biome === 'ice' || planet.biome === 'toxic' || planet.biome === 'jungle') ? 1 : 0;
    const district = districts[(type + towns.length) % districts.length];
    const base = rng.pick(first) + ' ' + rng.pick(district.suffix);
    const name = towns.some(t => t.name === base) ? base + ' ' + (i+1) : base;
    const id = 'port-' + sys.id + '-' + planet.id + '-' + i;
    // Face the main avenue toward the center of the survey. Quarter turns
    // keep the same collision boxes usable for all facings.
    const turn = Math.round(Math.atan2(-site.x, -site.z) / (Math.PI / 2));
    const yaw = turn * Math.PI / 2, cos = Math.round(Math.cos(yaw)), sin = Math.round(Math.sin(yaw));
    const point = (x, z) => ({ x: site.x + x * cos + z * sin, z: site.z + z * cos - x * sin });
    const side = rng.sign();
    const plots = [];
    const add = (kind, x, z, w, h, d, facing = 0) =>
      plots.push({ kind, x, z, w, h, d, facing });
    add('hall', 0, -15, 14, 6, 10);
    add('clinic', 15 * side, -1, 10, 5, 9, -side);
    add('workshop', 15 * side, 12, 10, 5, 9, -side);
    add('bazaar', -14 * side, 0, 8, 4.9, 6, side);
    add('hab', 16 * side, -17, 12, 9, 12);
    add('hab', -16 * side, -17, 12, 11, 12);
    add('relay', 0, -27, 6, 11, 5);
    if (district.trade === 'food') add('bazaar', -14 * side, 12, 8, 4.3, 6, side);
    else if (district.trade === 'med') add('hab', -16 * side, 13, 11, 8, 11);
    else add('depot', -15 * side, 12, 10, 4, 7, side);
    const people = [
      ['merchant', -9.4 * side, 0], ['medic', 15 * side, -3.4],
      ['engineer', 14 * side, 14.6], ['scientist', 4.3, -15], ['soldier', -6 * side, 9],
    ].map(([role, x, z]) => ({ role, ...point(x, z) }));
    const samples = minerals.slice().sort((a,b) => distance(a,site) - distance(b,site)).slice(0,2);
    towns.push({ id, seed, siteIndex: i, name, district, faction: site.faction, side, yaw, center: point(0,0),
      plots, people, kiosk: point(kioskPlot.x,kioskPlot.z), receiving: point(10*side,21), board: point(0,-16), breaker: point(16 * side,12), relay: point(0,-23.3),
      samples: samples.map(({x,z}) => ({x,z})) });
  }
  return towns;
}

export const distance = (a,b) => Math.hypot(a.x - b.x, a.z - b.z);
export const localDay = p => Math.floor(p.time / 600);
export const activeHere = (p,town) => p.missions.filter(m => !m.done && m.townId === town.id);

const supplies = { ore: ['Raw Ore', 3, 180], food: ['Rations', 3, 120], med: ['Medical Supplies', 1, 210] };
export function freightFor(trade) {
  const [label,amount] = supplies[trade];
  return trade === 'ore'
    ? [{id:'ore', label:'Raw Ore', qty:6}, {id:'tech', label:'Electronics', qty:1}]
    : [{id:trade, label, qty:amount+1}, {id:'ore', label:'Raw Ore', qty:3}];
}

export function offers(p, town, sys, planet, faction) {
  const day = localDay(p), done = p.localJobs?.[town.id], list = [];
  function job(key, title, details, steps, credits, specialty) {
    if (done?.day === day && done.paid.includes(key)) return;
    if (activeHere(p, town).some(m => m.job === key)) return;
    const level = sys.level;
    list.push({ id: town.id + '-' + day + '-' + key, type: 'local', job: key, townId: town.id, townName: town.name,
      day, step: 0, steps, specialty, sysId: sys.id, sysName: sys.name, planetId: planet.id, planetName: planet.name,
      giver: faction.id, giverName: faction.name, level, title, desc: details + ' Return to ' + town.name + ' on ' + planet.name + '.',
      reward: { credits: credits + level * 80, xp: 30 + level * 10, rep: 2 } });
  }
  const commodity = town.district.trade, [label, amount, price] = supplies[commodity];
  const source = commodity === 'ore' ? 'Mine local seams' : 'Buy at a station market';
  job('supply', 'Restock ' + town.name, 'Deliver ' + amount + ' × ' + label + ' from your hold. ' + source + '.', [], 180 + price, 'medic');
  const supply = list.find(m => m.job === 'supply');
  if (supply) supply.cargo = { commodity, amount, label };
  job('power', 'Bring the relay online', 'Reset the workshop breaker, then align the dish behind the hall.',
    [{ ...town.breaker, label: 'Reset breaker' }, { ...town.relay, label: 'Align relay' }], 325, 'tech');
  if (town.samples.length === 2) job('survey', 'Survey the mineral band',
    'Take readings at two marked mineral sites. Mining is optional.',
    town.samples.map((pos, i) => ({ ...pos, label: 'Scan sample ' + (i+1) })), 520, 'scout');
  const base = p.bases?.[baseKey(sys.id,planet.id)];
  if (base && !base.route?.flight && !shipment(p,base)) {
    const freight = freightFor(commodity);
    job('resupply','Base resupply · '+town.name,
      'Send '+manifest({freight})+' from this planet’s base locker. Post crew and launch inside the shelter.',
      [], 790 + price, 'scout');
    const order = list.find(m => m.job === 'resupply');
    if (order) order.freight = freight;
  }
  return list;
}

export function objective(p, m, town) {
  if (m.job === 'resupply') {
    const b = p.bases?.[baseKey(m.sysId,m.planetId)];
    const ready = !!m.flight && p.time >= m.flight.arrive;
    const point = m.flight ? town.board : b || town.board;
    return { x:point.x, z:point.z, label:freightStatus(p,m), ready };
  }
  if (m.job === 'supply') {
    const [label, amount] = supplies[town.district.trade], have = p.cargo[town.district.trade] || 0;
    if (have < amount) return { ...town.board, label: label + ' · ' + have + '/' + amount, need: amount - have };
  }
  return m.steps[m.step] || { ...town.board, label: 'Collect payment', ready: true };
}

export function acceptLocal(p, town, id, sys, planet, faction) {
  if (p.missions.length >= 5) return false;
  const job = offers(p, town, sys, planet, faction).find(m => m.id === id);
  if (!job) return false;
  p.missions.push(job);
  return true;
}

export function stepLocal(p, town, id, step, pos) {
  const m = activeHere(p, town).find(m => m.id === id);
  if (!m || m.step !== step || !m.steps[step] || distance(m.steps[step], pos) > 3.2) return false;
  m.step++;
  return true;
}

// Consume cargo and record the receipt before Game.completeMission pays out.
// Finishing an old contract also covers the same job for the current shift.
export function turnIn(p, town, id) {
  const m = activeHere(p, town).find(m => m.id === id);
  if (!m || !objective(p, m, town).ready) return null;
  if (m.job === 'resupply') {
    const b = p.bases?.[baseKey(m.sysId,m.planetId)];
    if (!b || shipment(p,b) !== m || operator(p,b)?.id !== m.flight.crew ||
        m.freight.some(l => !(b.cargo[l.id] >= l.qty))) return null;
  }
  const day = localDay(p), ledger = p.localJobs ??= {};
  if (ledger[town.id]?.day !== day) ledger[town.id] = { day, paid: [] };
  const paid = ledger[town.id].paid;
  if (paid.includes(m.job)) return null;
  if (m.job === 'supply') {
    const key = town.district.trade;
    p.cargo[key] -= supplies[key][1];
  }
  if (m.job === 'resupply') {
    const b = p.bases[baseKey(m.sysId,m.planetId)];
    for (const l of m.freight) b.cargo[l.id] -= l.qty;
  }
  paid.push(m.job);
  return m;
}
