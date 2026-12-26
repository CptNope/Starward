import { cargoUsed, shipStats } from './player.js';
import { PACK_LIMIT } from './refit.js';
import { COMMODITIES } from './gen/items.js';
import { baseKey, operator, shipment, drillPeriod, freeStock } from './base-duty.js';
import { nearTrail } from './trails.js';
import { addSeed } from './garden-rules.js';

export const modules = {
  shelter: { name: 'Field shelter', parts: 2, ore: 4, effect: 'Weather protection and 12 shared storage slots' },
  vault: { name: 'Cargo vault', parts: 2, ore: 2, effect: 'Expand storage to 48 slots' },
  solar: { name: 'Solar array', parts: 3, ore: 2, effect: 'Double shield recovery indoors and power a drill' },
  garden: { name: 'Grow beds', parts: 3, ore: 2, effect: 'Six beds for seeds you find in the wild. Grow, cook, sell and cross them' },
  drill: { name: 'Ore drill', parts: 4, ore: 4, effect: 'Extract 1 Raw Ore per 90 seconds of play, up to 8' },
};
export { baseKey } from './base-duty.js';
export const baseAt = (p, sys, planet) => p.bases?.[baseKey(sys.id, planet.id)];
export const capacity = b => b.vault ? 48 : 12;
export const stored = b => cargoUsed(b) + b.inventory.length;
export const affordable = (p, m) => (p.parts || 0) >= m.parts && (p.cargo.ore || 0) >= m.ore;
export const inside = (b, pos) => !!b && Math.abs(b.x-pos.x) < 4.8 && Math.abs(b.z-pos.z) < 4.8 &&
  pos.y >= b.floor-0.1 && pos.y < b.floor+4;
const distance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);

export function socket(b, x, z) {
  const c = [1,0,-1,0][b.turn], s = [0,1,0,-1][b.turn];
  return { x: b.x + x*c + z*s, z: b.z + z*c - x*s };
}

// Stepped apron around the raised foundation. The terrain mesh stays untouched.
export function baseFloor(b, x, z, terrain) {
  if (!b) return terrain;
  const d = Math.max(Math.abs(x-b.x), Math.abs(z-b.z));
  return d > 8 ? terrain : Math.max(terrain, b.floor - Math.max(0, Math.ceil((d-5.5)*2)) * 0.45);
}

// Reserve all sockets up front. The landing patch reaches 39 m plus one terrain
// cell, so routing pads at least 62 m away also preserves the approach stairs.
export function inspectSite(mode, site) {
  const { env, me } = mode, { surface: s } = env;
  const { x, z, turn } = site;
  const near = (p, gap = 14) => p && distance(site,p) < (p.r || 0) + gap;
  if (env.base) return 'This planet already has a base';
  if (![x,z,turn].every(Number.isInteger) || turn < 0 || turn > 3 || Math.max(Math.abs(x),Math.abs(z)) > 405) return 'Outside the survey';
  if (distance(site,me.pos) > 120) return 'Move within 120 m';
  if (Math.hypot(x,z) < 62 || near(env.pad,62)) return 'Keep 62 m clear of landing areas';
  if (s.sites.some(p => near(p)) || near(s.arch) || near(s.vista,18) || near(s.camp,30) ||
      nearTrail(s.trails,x,z,17) || near(s.trails?.tide,30)) return 'Protected site or trail';
  if (s.zones.some(p => near(p,17))) return 'Hazard perimeter';
  if (s.deposits.some(p => near(p)) || s.caches.some(p => near(p))) return 'Keep resources accessible';
  if (env.formations.some(p => near(p,16)) || env.scenery.some(p => near(p,12))) return 'Rock or vegetation in the way';
  if (near(me.pos) || mode.actors.some(a => near(a.pos)) || mode.crates.some(c => near(c.pos))) return 'Occupied · clear the footprint';
  let max = -Infinity, min = Infinity;
  // Integer coordinates include every vertex and edge crossing on the 6 m grid.
  for (let i=x-8; i<=x+8; i++) for (let j=z-8; j<=z+8; j++) {
    if (!s.dry(i,j) || !s.mainland(i,j)) return 'Choose dry, connected ground';
    const y = s.baseHeight(i,j);
    min = Math.min(min,y); max = Math.max(max,y);
    if (max-min > 2.35) return 'Ground too steep';
  }
  return { x, z, turn, floor: max + 0.12 };
}

export function suggestSite(mode) {
  const p = mode.me.pos;
  for (let r=16; r<=116; r+=5) {
    for (let i=0; i<48; i++) {
      const a = mode.yaw + i*Math.PI/24;
      const site = { x: Math.round(p.x-r*Math.sin(a)), z: Math.round(p.z-r*Math.cos(a)),
        turn: (Math.round(a*2/Math.PI)%4+4)%4 };
      if (typeof inspectSite(mode,site) !== 'string') return site;
    }
  }
  return null;
}

// A separate hopper stops at eight. Time comes from the save's play clock.
export function hopper(b, time, worker) {
  return b.drill ? Math.min(8, Math.max(0, Math.floor((time-b.since)/drillPeriod(worker)))) : 0;
}

export function drawOre(b,time,worker,count) {
  const ready = hopper(b,time,worker), period = drillPeriod(worker);
  if (!Number.isInteger(count) || count <= 0 || count > ready) return false;
  b.since = ready === 8 ? time - (8-count)*period : b.since + count*period;
  return true;
}

// Only publish geometry after the matching player state has been saved.
// Copy containers, keeping equipment instances and their generated stats intact.
export function baseAction(game, action, value) {
  const { player: p, mode } = game, { env } = mode;
  if (mode.kind !== 'ground' || mode.intro || mode.me.hp <= 0) return 'Finish landing first';
  const key = baseKey(env.sys.id,env.planet.id), old = p.bases?.[key];
  const before = { cargo: p.cargo, inventory: p.inventory, bases: p.bases, parts: p.parts, seeds: p.seeds };
  const next = { cargo: {...p.cargo}, inventory: [...p.inventory], bases: {...p.bases}, parts: p.parts || 0 };
  let b;
  if (action === 'shelter') {
    if (old || !value) return 'Site unavailable';
    const site = inspectSite(mode,value);
    if (typeof site === 'string') return site;
    b = { ...site, system: env.sys.id, planet: env.planet.id, name: env.planet.name, cargo: {}, inventory: [] };
  } else {
    if (!old || old !== env.base || !inside(old,mode.me.pos)) return 'Enter your shelter first';
    b = { ...old, inventory: [...old.inventory], cargo: {...old.cargo} };
  }
  const build = Object.hasOwn(modules,action);
  if (build) {
    const m = modules[action];
    if (b[action] || (['drill', 'garden'].includes(action) && !b.solar)) return 'Check installed modules';
    if (!affordable(p,m)) return 'Need more parts or Raw Ore';
    next.parts -= m.parts;
    next.cargo.ore -= m.ore;
    if (action !== 'shelter') b[action] = true;
    if (action === 'drill') b.since = p.time;
  } else if (action === 'remove') {
    if (b.route) return 'End the recurring route before dismantling';
    if (shipment(p,b)) return 'Finish or abandon your resupply contract first';
    if (operator(p,b)) return 'Recall your base crew first';
    if (stored(b)) return 'Empty storage before dismantling';
    next.parts += Object.entries(modules).reduce((sum,[id,m]) => sum + (id === 'shelter' || b[id] ? m.parts : 0), 0);
    for (const bed of b.beds || []) if (bed) { const pouch = { seeds: next.seeds || p.seeds }; if (addSeed(pouch,bed.s)) next.seeds = pouch.seeds; }
    b = null;
  } else if (action === 'collect') {
    const worker = operator(p,b);
    const ready = hopper(b,p.time,worker), count = Math.min(ready,shipStats(p).cargo-cargoUsed(p));
    if (count < 1) return 'Check hopper and hold space';
    next.cargo.ore = (p.cargo.ore || 0) + count;
    drawOre(b,p.time,worker,count);
  } else {
    const [kind,id,amount] = String(value).split('/');
    if (action !== 'store' && action !== 'take') return 'Invalid transfer';
    const deposit = action === 'store';
    const [src,dst] = deposit ? [next,b] : [b,next];
    const room = deposit ? capacity(b)-stored(b) : kind === 'gear' ? PACK_LIMIT-p.inventory.length : shipStats(p).cargo-cargoUsed(p);
    if (room < 1) return 'No room at destination';
    if (kind === 'gear') {
      const i = src.inventory.findIndex(it => String(it.id) === id);
      if (i < 0) return 'Item unavailable';
      dst.inventory.push(...src.inventory.splice(i,1));
    } else if (kind === 'cargo' && COMMODITIES.some(c => c.id === id) && src.cargo[id] > 0) {
      const free = deposit ? src.cargo[id] : freeStock(p,b,id);
      if (free <= 0) return 'Reserved for settlement resupply';
      const n = Math.min(room,amount === 'all' ? free : 1);
      src.cargo[id] -= n;
      dst.cargo[id] = (dst.cargo[id] || 0) + n;
    } else return 'Cargo unavailable';
  }
  if (b) next.bases[key] = b;
  else delete next.bases[key];
  Object.assign(p,next);
  if (!game.save(false)) {
    Object.assign(p,before);
    return 'Could not save · changes cancelled';
  }
  env.base = b;
  if (build || !b) env.refreshBase();
  return null;
}
