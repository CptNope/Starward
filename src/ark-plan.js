// Dead colony arks: the shape of the tunnel through each one, what's in the way, and how fast the fire
// is behind you. Everything is measured along the ark's own axis, z = 0 at the bow. No three.js here.
import { RNG, hashInts, hashStr } from './rng.js';

export const LEN = 5600, CORE = 2750, TR = 120, HULL = 235, ROOM = 265, ROOM_HALF = 300, ARK_PERIOD = 7200;
export const KINDS = ['wall', 'blades', 'iris', 'slot'];
export const arkEpoch = P => Math.floor((P.time || 0) / ARK_PERIOD);
// The home system always has one adrift. Elsewhere it's two in five, and a new one drifts in every two hours.
export const hasArk = (U, sysId, epoch) => sysId === U.startSystem || new RNG(hashInts(hashStr('ark:' + U.seed), sysId, epoch)).chance(.4);

const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const NAMES = ['Patient Harvest', 'Second Morning', 'Long Way Home', 'Quiet Orchard', 'Ten Thousand Doors', 'Kindly Light', 'Winter Wheat', 'Our Better Angels', 'The Slow Boat', 'Hope and Ballast', 'Small Hours', 'Last Train Out'];
export const LOGS = [
  'We voted again tonight. Turn back, or go on. It was a tie, so we went on.',
  'The orchard deck flowered. Nobody aboard had ever seen a blossom. The whole ship queued for six hours.',
  'Chief engineer’s log. I have named the reactor Doris. She responds well to it.',
  'We passed another ark today, going the other way. We flashed our lights. They flashed theirs. That was all.',
  'My granddaughter asked what the ground is for. I have been thinking about my answer all week.',
  'If you find us, we aren’t here. Everyone got off, at a green little world two years back. We only left the lights on in case.',
  'The children have painted the whole of corridor nine. The captain says it is against regulations. The captain is in the painting.',
  'Take Doris if you need her. She was always happier with somewhere to go.',
];

export function planArk(seed) {
  const r = new RNG(seed), A = r.range(28, 52), B = r.range(22, 42), f = r.int(2, 3), g = r.int(2, 3), p = r.range(0, 6.28), q = r.range(0, 6.28);
  // The tunnel wanders, but runs straight at both mouths and through the reactor room.
  const calm = z => ease(z / 380) * ease((LEN - z) / 380) * ease((Math.abs(z - CORE) - ROOM_HALF) / 320);
  const center = z => { const k = calm(z), u = z / LEN * 6.283; return [Math.sin(u * f + p) * A * k, Math.sin(u * g + q) * B * k]; };
  const radius = z => TR + (ROOM - TR) * ease((ROOM_HALF + 90 - Math.abs(z - CORE)) / 150);
  const gates = []; let last = null, ox = 0, oy = 0;
  const half = (from, to, n) => { for (let i = 0; i < n; i++) {
    let kind = i === 0 && from < 1000 ? 'wall' : r.pick(KINDS.filter(k => k !== last)); last = kind;
    const o = { z: from + (to - from) * i / (n - 1), kind };
    if (kind === 'wall') { let a, d, tries = 0; do { a = r.range(0, 6.28); d = r.range(18, 58); } while (Math.hypot(Math.cos(a) * d - ox, Math.sin(a) * d - oy) > 84 && tries++ < 50); o.ox = ox = Math.cos(a) * d; o.oy = oy = Math.sin(a) * d; o.hole = r.range(52, 60); }
    else { ox = oy = 0; }
    if (kind === 'blades') { o.arms = r.int(2, 3); o.w = r.sign() * r.range(.45, .75); o.ph = r.range(0, 6.28); o.thick = 13; }
    if (kind === 'iris') { o.period = r.range(4.4, 5.6); o.ph = r.next(); }
    if (kind === 'slot') { o.w = r.sign() * r.range(.18, .32); o.ph = r.range(0, 6.28); o.thick = 46; }
    gates.push(o);
  } };
  half(520, 2130, 6); half(3370, 5190, 7);
  const cans = []; for (let i = 0; i < 12; i++) { const z = i < 6 ? 640 + i * 290 + r.range(-40, 40) : 3520 + (i - 6) * 290 + r.range(-40, 40), a = r.range(0, 6.28), d = r.range(15, 72), c = center(z); cans.push({ i, z, x: c[0] + Math.cos(a) * d, y: c[1] + Math.sin(a) * d }); }
  return { seed, name: r.pick(NAMES), log: r.int(0, LOGS.length - 1), gates, cans, center, radius };
}

export const HUB = 20;
export const irisAt = (o, t) => { const u = (t / o.period + o.ph) % 1; return 16 + (TR + 14 - 16) * (u < .5 ? ease(u / .14) : 1 - ease((u - .62) / .16)); };
// Is this spot shut right now? x and y count from the middle of the tunnel.
export function shut(o, x, y, t, pad = 5) {
  if (o.kind === 'wall') return Math.hypot(x - o.ox, y - o.oy) > o.hole - pad;
  if (o.kind === 'iris') return Math.hypot(x, y) > irisAt(o, t) - pad;
  if (o.kind === 'slot') { const a = o.ph + o.w * t; return Math.abs(-x * Math.sin(a) + y * Math.cos(a)) > o.thick - pad; }
  if (Math.hypot(x, y) < HUB + pad) return true;
  for (let k = 0; k < o.arms; k++) { const a = o.ph + o.w * t + k * 6.2832 / o.arms, along = x * Math.cos(a) + y * Math.sin(a); if (along > 0 && Math.abs(-x * Math.sin(a) + y * Math.cos(a)) < o.thick + pad) return true; }
  return false;
}
// The best place to aim for at a gate when you'll get there at time t.
export function opening(o, t) {
  if (o.kind === 'wall') return [o.ox, o.oy];
  if (o.kind !== 'blades') return [0, 0];
  const a = o.ph + o.w * t + Math.PI / o.arms; return [Math.cos(a) * 66, Math.sin(a) * 66];
}
// The fire waits a moment, then runs both ways at a share of your own hull's full throttle.
export const FIRE_LEAD = 4, fireReach = (t, speed) => Math.max(0, t - FIRE_LEAD) * speed * .6;
