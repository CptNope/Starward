// The floor plan of a station concourse: a long hall with shops down both sides, a dock gate at
// one end and a great window at the other. No three.js here, so tests can walk it.
export const HALF = 8.6, END = 30, SHOP_Z = [21, 8, -5, -18], DEPTH = 5;
const SHOPS = {
  market: ['Gear Market', 'merchant', '#ffd34d'], commodities: ['Exchange', 'merchant', '#7ee08a'], workshop: ['Workshop', 'engineer', '#ff9d4f'], shipyard: ['Shipyard', 'pilot', '#8fb8ff'],
  services: ['Hangar & Medical', 'medic', '#7ff3ff'], missions: ['Contracts', 'soldier', '#ff8f6b'], bar: ['Bar', 'smuggler', '#ff7ad0'], command: ['Command', 'soldier', '#c9d6e8'],
};
export function planConcourse(station, pirate) {
  const left = ['market', 'commodities', 'workshop', 'shipyard'], right = ['services', 'missions', 'bar', 'command'], shops = [], boxes = [];
  const box = (x, z, w, d, top = 1.2, tag) => boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top, tag });
  for (const [side, list] of [[-1, left], [1, right]]) list.forEach((id, i) => {
    const [title, role, color] = SHOPS[id], shut = id === 'shipyard' && !station.shipyard || id === 'command' && pirate;
    shops.push({ id, title, role, color, side, z: SHOP_Z[i], x: side * HALF, shut, desk: { x: side * (HALF + .75), z: SHOP_Z[i] }, stand: { x: side * (HALF - 1.5), z: SHOP_Z[i] }, keeper: { x: side * (HALF + 2.3), z: SHOP_Z[i] } });
  });
  // Down the middle: planters with benches, and the hologram.
  for (const z of [15, -12]) box(0, z, 2.6, 5.2, 1, 'planter');
  box(0, 1.5, 4.2, 4.2, 1.1, 'holo');
  const benches = [15, -12].flatMap(z => [-1, 1].map(s => ({ x: s * 1.95, z, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2 })));
  for (const b of benches) box(b.x, b.z, .8, 3.6, .6, 'bench');
  // Things standing against the piers between shops.
  const pier = (id, side, z, w = 1.5, d = 1.2) => { box(side * (HALF - d / 2), z, d, w, 2.2, id); return { id, x: side * (HALF - d / 2), z, side, stand: { x: side * (HALF - d - .8), z } }; };
  const fixtures = [pier('arcade', -1, 14.5), pier('vending', 1, 14.5), pier('notice', 1, 1.5, 2.4, .5), pier('memorial', -1, 1.5, 1.8, 1.4), pier('crates', -1, -11.5, 2.4, 1.6), pier('crates', 1, -11.5, 2.2, 1.5)];
  const stage = { x: -3.4, z: -23.5 }, look = { x: 0, z: -END + 1.9 }, gate = { x: 0, z: END - 1.6 };
  // Where small lost things turn up.
  const hides = [{ x: 1.95, z: 12.4 }, { x: -1.95, z: -14.6 }, { x: 5.4, z: -11.2 }, { x: -5.2, z: -11.6 }, { x: 6.6, z: 24.8 }, { x: -6.6, z: -26.4 }, { x: 2.7, z: 1.5 }, { x: -6.3, z: 3.4 }];
  const inside = (x, z, r = 0) => Math.abs(x) < HALF - r && Math.abs(z) < END - r;
  function collide(pos, radius) {
    for (const b of boxes) {
      if (pos.y > b.top) continue;
      const cx = Math.max(b.minX, Math.min(b.maxX, pos.x)), cz = Math.max(b.minZ, Math.min(b.maxZ, pos.z)), dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      if (d > 1e-5) { pos.x = cx + dx / d * radius; pos.z = cz + dz / d * radius; }
      else { const o = [[b.minX - radius - pos.x, 0], [b.maxX + radius - pos.x, 0], [0, b.minZ - radius - pos.z], [0, b.maxZ + radius - pos.z]].sort((p, q) => Math.abs(p[0] + p[1]) - Math.abs(q[0] + q[1]))[0]; pos.x += o[0]; pos.z += o[1]; }
    }
    pos.x = Math.max(-HALF + radius, Math.min(HALF - radius, pos.x)); pos.z = Math.max(-END + radius, Math.min(END - radius, pos.z));
  }
  const blocksShot = p => p.y < 0 || p.y > 9.4 || !inside(p.x, p.z, .15) || boxes.some(b => p.y < b.top && p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ);
  // Walkers keep to a lane on each side, clear of everything in the middle.
  const lane = x => (x < 0 ? -1 : 1) * 4.5;
  function route(a, b) {
    const la = lane(a.x), lb = lane(b.x), out = [{ x: la, z: a.z }];
    if (la !== lb) { const z = [27, 8, -5.5, -20].sort((p, q) => Math.abs(p - a.z) + Math.abs(p - b.z) - Math.abs(q - a.z) - Math.abs(q - b.z))[0]; out.push({ x: la, z }, { x: lb, z }); }
    out.push({ x: lb, z: b.z }, { x: b.x, z: b.z });
    return out;
  }
  const room = z => z > 25 ? 'Dock gate' : z < -22 ? 'Observation end' : 'Concourse';
  return { shops, boxes, benches, fixtures, stage, look, gate, hides, inside, collide, blocksShot, route, room, stations: [] };
}
