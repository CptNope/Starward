import { clamp } from './rng.js';

// From the flight deck toward the aft lock. Each row specifies port, starboard,
// and an optional island with room to walk along both sides.
const plans = {
  scout: [0x56dfb4, [
    ['Survey lab', 'scan', 'bench'], ['Field stores', 'locker', 'cargo'], ['Watch cabin', 'bunk', 'power']]],
  fighter: [0x59d9fb, [
    ['Crew quarters', 'bunk', 'bench'], ['Cargo bay', 'locker', 'cargo']]],
  interceptor: [0xff795e, [
    ['Launch bay', 'guns', 'locker'], ['Pilot quarters', 'bench', 'bunk'], ['Drive tunnel', 'power', 'cargo']]],
  gunship: [0xffaa49, [
    ['Battery control', 'guns', 'power'], ['Armory', 'locker', 'bench', 'ordnance'],
    ['Barracks', 'bunk', 'bunk'], ['Magazine', 'cargo', 'guns']]],
  corvette: [0x80c3ff, [
    ['Operations', 'scan', 'guns'], ['Crew berths', 'bunk', 'locker'], ['Engineering', 'bench', 'power'],
    ['Stores', 'cargo', 'cargo']]],
  freighter: [0xffbf54, [
    ['Sleepers', 'bunk', 'bunk'], ['Machine shop', 'locker', 'bench'],
    ['Loading bay', 'cargo', 'cargo', 'freight'], ['Container hold', 'cargo', 'cargo'],
    ['Dispatch', 'power', 'scan']]],
  frigate: [0xbc99ff, [
    ['Tactical control', 'guns', 'scan'], ['Armory', 'locker', 'guns'],
    ['Reactor gallery', 'power', 'power', 'core'], ['Repair bay', 'bench', 'cargo'],
    ['Crew berths', 'bunk', 'bunk'], ['Watch station', 'bunk', 'scan']]],
  dreadnought: [0x64e4da, [
    ['Command center', 'scan', 'scan', 'chart'], ['Gunnery', 'guns', 'guns'],
    ['Officers’ quarters', 'bunk', 'locker'], ['Fabrication', 'bench', 'bench'],
    ['Reactor hall', 'power', 'power', 'core'], ['Crew deck', 'bunk', 'bunk'],
    ['Supply hangar', 'cargo', 'cargo', 'freight'], ['Shuttle control', 'scan', 'locker']]],
};

const prompts = {
  bench: 'Use fabricator', locker: 'Open equipment locker', bunk: 'Check crew roster',
  cargo: 'Inspect cargo', guns: 'Inspect armament', power: 'Inspect ship systems', scan: 'Open galaxy chart',
};

export function cabinPlan(cls) {
  const [accent, rows] = plans[cls];
  const extension = 4 * (rows.length - 2), aft = 9.47 + extension;
  const rooms = rows.map(([name, port, starboard, island], i) => ({
    name, port, starboard, island, z: i * 4 - 0.55,
  }));
  const gates = [-3.1, 5.95 + extension];
  if (rows.length >= 4) gates.splice(1, 0, 5.45);
  if (rows.length >= 6) gates.splice(2, 0, 13.45);
  // Widen a hatch beside an island so both side lanes can be entered directly.
  const opening = z => rooms.some(r => r.island && Math.abs(z - r.z) < 3) ? 2.55 : 1.57;
  const solids = [], stations = [
    { id: 'helm', x: 0, z: -7.15, label: 'Take the helm' },
    { id: 'hatch', x: 0, z: aft, label: 'Return to flight' },
  ];
  function solid(x, z, w, d, h = 4.6) { solids.push({ x, z, w: w / 2, d: d / 2, h }); }
  solid(0, -7.15, 1.32, 1.32, 2.26);
  solid(0, -8.85, 5.1, 1.48, 1.6);
  const crew = [];
  for (const s of [-1, 1]) {
    solid(s * 2.77, -8.67, 1.45, 1.8, 2.1);
    solid(s * 4.48, -6.64, 0.52, 3.62);
    for (const z of gates) solid(s * (5 + opening(z)) / 2, z, 5 - opening(z), 0.92);
    solid(s * 4.24, aft - 1.83, 1.26, 2.84, 3.53);
    solid(s * 2.27, aft - 0.07, 0.83, 0.62, 4.5);
    const id = s < 0 ? 'guns' : 'power';
    stations.push({ id, x: s * 3.91, z: aft - 1.83, label: prompts[id] });
    solid(s*3.72, -4.7, .8, 1.14, .54);
    crew.push([s * 3.42, -5.98], [s * 2.75, -4.55]);
  }
  for (const bay of rooms) {
    if (bay.island) solid(0, bay.z, 1.65, 2.05, { chart: 1.3, freight: 3.2, ordnance: 3.13, core: 4.12 }[bay.island]);
    for (const s of [-1, 1]) {
      const id = s < 0 ? bay.port : bay.starboard;
      solid(s * 3.94, bay.z, 1.88, 3.08, 3.54);
      stations.push({ id, x: s * 3.65, z: bay.z, label: prompts[id] });
      if (!bay.island) crew.push([s * 2.32, bay.z + 0.91]);
    }
  }
  function room(z) {
    if (z < gates[0]) return 'Flight deck';
    if (z > gates.at(-1)) return 'Airlock';
    return rooms[clamp(Math.round((z + 0.55) / 4), 0, rooms.length - 1)].name;
  }
  function collide(p, r) {
    for (const a of solids) {
      const dx = p.x - a.x, dz = p.z - a.z;
      const x = a.w + r - Math.abs(dx), z = a.d + r - Math.abs(dz);
      if (x <= 0 || z <= 0) continue;
      if (x < z) p.x += (dx < 0 ? -x : x); else p.z += (dz < 0 ? -z : z);
    }
    p.x = clamp(p.x, -4.65 + r, 4.65 - r);
    p.z = clamp(p.z, -9.7 + r, aft + 0.03 - r);
  }
  function blocksShot(p) {
    return p.y > 4.32 || p.y < 0.2 || Math.abs(p.x) > 4.62 || p.z < -9.7 || p.z > aft + 0.03 ||
      solids.some(a => p.y < a.h && Math.abs(p.x - a.x) < a.w && Math.abs(p.z - a.z) < a.d);
  }
  function nearest(p) {
    let best, range = 2.35;
    for (const station of stations) {
      const d = Math.hypot(p.x - station.x, p.z - station.z);
      if (d < range && !gates.some(z => (p.z - z) * (station.z - z) < 0)) {
        best = station; range = d;
      }
    }
    return best;
  }
  return { accent, rooms, gates, opening, aft, extension, stations, crew, room, collide, blocksShot, nearest };
}
