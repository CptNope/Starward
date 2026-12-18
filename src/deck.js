import { RNG, clamp } from './rng.js';

export const CELL = 5, CEIL = 5.2;
const plans = {
  light: [['Airlock', 3, 3], ['Service bay', 3, 3], ['Flight deck', 3, 3]],
  cargo: [['Cargo lock', 3, 5], ['Freight hold', 7, 7], ['Machine shop', 5, 5], ['Bridge', 5, 5]],
  patrol: [['Security', 3, 5], ['Armory', 5, 5], ['Engineering', 5, 5], ['Bridge', 5, 5]],
  capital: [['Hangar lock', 5, 5], ['Security', 5, 7], ['Reactor gallery', 7, 9], ['Operations', 5, 7], ['Command deck', 7, 7]],
};
const families = { scout: 'light', fighter: 'light', interceptor: 'light', freighter: 'cargo', dreadnought: 'capital' };
const sizes = {
  bulkhead: [0.86, 4.65, 0.95], console: [3.15, 1.95, 1.55], cargo: [3.38, 2.30, 1.85],
  locker: [1.9, 2.85, 1.15], reactor: [3.15, 4.36, 3.15], fabricator: [3.15, 2.38, 1.8],
};

// X runs from the airlock to command. A clear central deck line passes through
// every room. Combat ships and capitals have a second flanking passage.
export function planDeck(def) {
  const family = families[def.cls] || 'patrol';
  const r = new RNG(def.seed).fork('layout'), side = r.sign();
  const rooms = [], doors = [], fixtures = [], open = new Set(), reserved = new Set();
  const key = (x, z) => x + ',' + z;
  const walkable = (x, z) => open.has(key(x, z));
  const passage = (x, z) => { open.add(key(x, z)); reserved.add(key(x, z)); };
  const world = (x, z) => ({ x: x * CELL, z: z * CELL });
  const cell = v => Math.floor(v / CELL + 0.5);
  function addPart(id, x, z, yaw = 0, scale = 1) {
    const [w, h, d] = sizes[id].map(v => v * scale);
    const rotated = Math.abs(Math.sin(yaw)) > 0.5;
    fixtures.push({ id, x, z, yaw, w, h, d, rx: (rotated ? d : w) / 2, rz: (rotated ? w : d) / 2 });
  }
  let start = 0;
  for (const [index, [name, width, height]] of plans[family].entries()) {
    const w = width + (def.cls === 'frigate' && index === 2 ? 2 : 0);
    const reach = (height - 1) / 2;
    const offset = reach > 2 ? r.int(-1, 1) : 0;
    const room = { index, name, start, end: start + w - 1, cx: start + (w - 1) / 2, min: offset - reach, max: offset + reach };
    rooms.push(room);
    for (let x = start; x <= room.end; x++) for (let z = room.min; z <= room.max; z++) open.add(key(x, z));
    if (index) {
      const lanes = [0];
      if (index > 1 && (family === 'capital' || family === 'patrol')) lanes.push(2 * side);
      for (const z of lanes) {
        const door = start - 1;
        passage(door, z);
        reserved.add(key(start, z)); reserved.add(key(start - 2, z));
        doors.push({ ...world(door, z), index });
        for (const sign of [-1, 1]) addPart('bulkhead', door * CELL, z * CELL + sign * 2, Math.PI / 2);
      }
    }
    start = room.end + 2;
  }

  const air = world(rooms[0].cx, 0), bridge = rooms[rooms.length - 1];
  const captain = world(bridge.cx, 0);
  const gangway = (x, z) => z === 0 || reserved.has(key(x, z));
  function furnish(room, x, z, id, yaw, scale) {
    if (x < room.start || x > room.end || z < room.min || z > room.max ||
        gangway(x, z) || x === room.cx) return;
    reserved.add(key(x, z));
    addPart(id, x * CELL, z * CELL, yaw, scale);
  }
  for (const room of rooms) {
    const { name, min, max, start, end, cx } = room;
    const equipment = {
      'Airlock': ['locker', 'cargo'], 'Service bay': ['fabricator', 'locker'],
      'Cargo lock': ['cargo', 'locker'], 'Freight hold': ['cargo', 'cargo'],
      'Hangar lock': ['cargo', 'locker'], 'Security': ['locker', 'console'],
      'Armory': ['locker', 'cargo'], 'Machine shop': ['fabricator', 'cargo'],
      'Engineering': ['reactor', 'fabricator'], 'Reactor gallery': ['reactor', 'reactor'],
      'Operations': ['console', 'locker'],
    }[name] || ['console', 'console'];
    for (const [i, z] of [min, max].entries()) {
      const yaw = z < 0 ? 0 : Math.PI;
      for (let x = start; x <= end; x++) {
        if (x === cx || (family === 'light' && (room === bridge || x === end))) continue;
        const id = equipment[side > 0 ? i : 1 - i];
        if (x === start || x === end || id === 'cargo' || (x - start) % 2 === 0)
          furnish(room, x, z, id, yaw);
      }
    }
    if (room === bridge) {
      // Leave the captain on the centreline, consoles flanking the front window.
      for (const z of [-1, 1]) furnish(room, end, z, 'console', -Math.PI / 2);
    }
    if (name === 'Freight hold' || name === 'Armory' || name === 'Security' || name === 'Reactor gallery') {
      for (const x of [cx - 1, cx + 1]) {
        const z = (x < cx ? 1 : -1) * side;
        furnish(room, x, z, name === 'Reactor gallery' ? 'reactor' : 'cargo', 0, name === 'Armory' ? 0.72 : 1);
      }
    }
  }
  const free = rooms.map(room => {
    const cells = [];
    for (let i = room.start; i <= room.end; i++) for (let j = room.min; j <= room.max; j++)
      if (!gangway(i, j)) cells.push(world(i, j));
    return cells;
  });
  const floors = [...open].map(k => k.split(',').map(Number));
  function roomAt(x, z) {
    const i = cell(x);
    return rooms.find(rm => i >= rm.start && i <= rm.end) || rooms.find(rm => i < rm.start) || bridge;
  }
  function blocksShot(pos) {
    if (pos.y < 0 || pos.y > CEIL || !walkable(cell(pos.x), cell(pos.z))) return true;
    return fixtures.some(o => pos.y <= o.h && Math.abs(o.x - pos.x) < o.rx && Math.abs(o.z - pos.z) < o.rz);
  }
  function collide(pos, radius) {
    const i = cell(pos.x), j = cell(pos.z);
    for (let x = i - 1; x <= i + 1; x++) for (let z = j - 1; z <= j + 1; z++) {
      if (!walkable(x, z)) pushOut(pos, radius, x * CELL, z * CELL, CELL / 2, CELL / 2);
    }
    for (const o of fixtures) pushOut(pos, radius, o.x, o.z, o.rx, o.rz);
  }
  return { family, rooms, fixtures, doors, air, captain, free, floors, roomAt, blocksShot, collide, walkable, world };
}

function pushOut(pos, radius, x, z, rx, rz) {
  const u = pos.x - x, v = pos.z - z;
  if (Math.abs(u) >= rx + radius || Math.abs(v) >= rz + radius) return;
  const dx = u - clamp(u, -rx, rx), dz = v - clamp(v, -rz, rz);
  const d = Math.hypot(dx, dz);
  if (d >= radius) return;
  if (d > 1e-6) {
    pos.x += dx * (radius / d - 1); pos.z += dz * (radius / d - 1);
  } else if (rx - Math.abs(u) < rz - Math.abs(v)) pos.x = x + (u < 0 ? -1 : 1) * (rx + radius);
  else pos.z = z + (v < 0 ? -1 : 1) * (rz + radius);
}
