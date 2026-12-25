// The shape of a cavern: round chambers joined by bent tunnels. Everything (walls, floor, roof,
// collision, bullets, the camera) reads the same distance field, so what you see is what you hit.
// No three.js here, so tests can check a plan without a browser.
import { RNG } from './rng.js';

export const WALL = 0.95; // how far a body keeps from the wall, on top of its radius
const seg = (x, z, t) => { // distance to a tunnel's centre line
  const u = Math.max(0, Math.min(1, ((x - t.x1) * t.dx + (z - t.z1) * t.dz) / t.l2));
  return Math.hypot(x - t.x1 - t.dx * u, z - t.z1 - t.dz * u);
};

export function planCavern(seed) {
  const r = new RNG(seed), rooms = [{ x: 0, z: 0, r: 8.5, kind: 'mouth', h: 6.5 }], tunnels = [];
  const fits = (x, z, rad) => rooms.every(o => Math.hypot(o.x - x, o.z - z) > o.r + rad + 7);
  const clearRun = (a, x, z) => rooms.every(o => o === a || seg(o.x, o.z, line(a.x, a.z, x, z, 1)) > o.r + 5);
  function line(x1, z1, x2, z2, w) { const dx = x2 - x1, dz = z2 - z1; return { x1, z1, dx, dz, l2: dx * dx + dz * dz || 1, w }; }
  function join(a, b) {
    const w = r.range(3.8, 4.5), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot(b.x - a.x, b.z - a.z), k = r.range(-4, 4);
    const px = mx - (b.z - a.z) / d * k, pz = mz + (b.x - a.x) / d * k;
    tunnels.push(line(a.x, a.z, px, pz, w), line(px, pz, b.x, b.z, w));
  }
  function grow(from, heading, spread, rad, kind, h) {
    for (let i = 0; i < 40; i++) {
      const a = heading + r.range(-spread, spread) * (1 + i / 20), d = from.r + rad + r.range(10, 17), x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
      if (!fits(x, z, rad) || !clearRun(from, x, z)) continue;
      const room = { x, z, r: rad, kind, h, from, heading: a };
      rooms.push(room); join(from, room);
      return room;
    }
    return null;
  }
  // The way down, then side chambers off it.
  const main = [rooms[0]], heading = r.range(0, 6.28), steps = r.int(3, 4);
  let at = rooms[0], dir = heading;
  for (let i = 0; i < steps; i++) {
    const next = grow(at, dir, .8, r.range(9.5, 12.5), 'hall', r.range(6.5, 8));
    if (!next) break;
    main.push(at = next); dir = next.heading;
  }
  const heart = grow(at, dir, .8, 16.5, 'heart', 11) || at;
  heart.kind = 'heart';
  for (let i = 0, want = r.int(2, 3); i < want; i++) {
    const from = main[1 + (i % Math.max(1, main.length - 1))] || rooms[0];
    grow(from, (from.heading ?? heading) + r.sign() * r.range(1.2, 1.9), .5, r.range(7.5, 9.5), 'side', r.range(5.5, 6.5));
  }
  // Stone columns give the bigger chambers some cover.
  const posts = [];
  for (const o of rooms) if (o.kind !== 'mouth' && o.r > 9) for (let i = 0, n = o.kind === 'heart' ? 5 : 2; i < n; i++) {
    const a = r.range(0, 6.28) + i * 6.28 / n, d = o.r * r.range(.5, .64);
    posts.push({ x: o.x + Math.cos(a) * d, z: o.z + Math.sin(a) * d, r: r.range(.7, 1.15) });
  }
  const p1 = r.range(0, 6), p2 = r.range(0, 6);
  const rough = (x, z) => Math.sin(x * .55 + p1) * .45 + Math.sin(z * .62 + p2) * .45 + Math.sin((x + z) * 1.3 + p1) * .22;
  // Negative inside the cave, zero at the wall.
  function dist(x, z) {
    let d = 1e9;
    for (const o of rooms) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r);
    for (const t of tunnels) d = Math.min(d, seg(x, z, t) - t.w);
    return d + rough(x, z);
  }
  const floor = (x, z) => Math.sin(x * .16 + p2) * .28 + Math.sin(z * .19 + p1) * .28;
  function height(x, z) { // roof height above the floor
    let h = 0, sum = 0;
    for (const o of rooms) { const w = Math.max(0, 1 - (Math.hypot(x - o.x, z - o.z) - o.r * .55) / (o.r * .75)); if (w > 0) { const k = Math.min(1, w) ** 2; h += o.h * k; sum += k; } }
    return sum > 1 ? h / sum : h + 5.4 * (1 - sum);
  }
  function roof(x, z, d = dist(x, z)) {
    const t = Math.max(0, Math.min(1, -d / 4.6));
    return floor(x, z) + height(x, z) * Math.sqrt(t * (2 - t)) + Math.sin(x * .9 + p2) * Math.sin(z * .8 + p1) * .35 * t;
  }
  function slope(x, z) {
    const e = .25, gx = dist(x + e, z) - dist(x - e, z), gz = dist(x, z + e) - dist(x, z - e), l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }
  function collide(pos, radius) {
    for (const o of posts) {
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), R = o.r + radius;
      if (d < R) { const k = d > 1e-5 ? R / d : 1; pos.x = o.x + (d > 1e-5 ? dx * k : R); pos.z = o.z + (d > 1e-5 ? dz * k : 0); }
    }
    for (let i = 0; i < 4; i++) {
      const over = dist(pos.x, pos.z) + radius + WALL;
      if (over <= 0) break;
      const [gx, gz] = slope(pos.x, pos.z);
      pos.x -= gx * (over + .005); pos.z -= gz * (over + .005);
    }
  }
  function blocksShot(p) {
    const d = dist(p.x, p.z);
    return d > 0 || p.y < floor(p.x, p.z) || p.y > roof(p.x, p.z, d) || posts.some(o => Math.hypot(p.x - o.x, p.z - o.z) < o.r);
  }
  // A free floor spot in a room, away from walls and everything already placed.
  const taken = [];
  function spot(rng, room, gap = 3, wall = 2.6) {
    for (let i = 0; i < 80; i++) {
      const a = rng.range(0, 6.28), d = Math.sqrt(rng.next()) * room.r, x = room.x + Math.cos(a) * d, z = room.z + Math.sin(a) * d, g = i > 50 ? gap * .6 : gap;
      if (dist(x, z) > -wall || posts.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.4) || taken.some(o => Math.hypot(o.x - x, o.z - z) < g)) continue;
      const p = { x, z }; taken.push(p); return p;
    }
    return null;
  }
  const xs = rooms.map(o => o.x), zs = rooms.map(o => o.z), pad = 24;
  return { rooms, main, heart, tunnels, posts, heading, dist, floor, roof, slope, collide, blocksShot, spot, taken,
    box: [Math.min(...xs) - pad, Math.min(...zs) - pad, Math.max(...xs) + pad, Math.max(...zs) + pad] };
}
