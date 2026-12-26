// Precursor temples: the halls, the doors and the four kinds of puzzle in them. No three.js here,
// so tests can build thousands of temples and prove every one of them can be opened.
import { RNG, hashInts } from './rng.js';

export const HALF = 2.2, DOOR_H = 4.6, KINDS = ['light', 'echo', 'steps', 'dials'];
export const hasTemple = planet => new RNG(hashInts(planet.seed, 7741)).chance(.5);

// ---------------- Light: turn mirrors until the beam reaches the crystal ----------------
// Cells are 4 m apart. x runs right and z runs towards the way in. Directions: 0 right, 1 in, 2 left, 3 deeper.
export const N = 5, CELL = 4, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const TURN = [[3, 2, 1, 0], [1, 0, 3, 2]]; // mirror state 0 is '/', state 1 is '\'
export function trace(p, state = p.state) {
  let i = -1, j = p.row, d = 0; const pts = [[i, j]];
  for (let n = 0; n < 60; n++) {
    i += DIR[d][0]; j += DIR[d][1];
    if (i < 0 || j < 0 || i >= N || j >= N) { pts.push([i, j]); return { pts, hit: i === p.goal[0] && j === p.goal[1] }; }
    const m = p.mirrors.findIndex(o => o[0] === i && o[1] === j);
    if (m >= 0) { pts.push([i, j]); d = TURN[state[m]][d]; }
  }
  return { pts, hit: false };
}
function light(r) {
  for (let tries = 0; tries < 4000; tries++) {
    const row = r.int(0, N - 1), want = r.int(3, 4), seen = new Set(), mirrors = [], key = []; let i = -1, j = row, d = 0, ok = true;
    for (let t = 0; t < want && ok; t++) {
      for (let k = r.int(1, 3); k > 0 && ok; k--) { i += DIR[d][0]; j += DIR[d][1]; if (i < 0 || j < 0 || i >= N || j >= N || mirrors.some(m => m[0] === i && m[1] === j)) ok = false; else if (k > 1) seen.add(i + ',' + j); }
      if (!ok || seen.has(i + ',' + j)) { ok = false; break; }
      const s = r.int(0, 1); mirrors.push([i, j]); key.push(s); d = TURN[s][d];
    }
    if (!ok) continue;
    for (;;) { i += DIR[d][0]; j += DIR[d][1]; if (i < 0 || j < 0 || i >= N || j >= N) break; if (mirrors.some(m => m[0] === i && m[1] === j)) { ok = false; break; } seen.add(i + ',' + j); }
    // The crystal can't sit in a doorway, or where the beam comes in.
    if (!ok || ((j < 0 || j >= N) && i === 2) || (i < 0 && j === row)) continue;
    const free = []; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (!seen.has(a + ',' + b) && !mirrors.some(m => m[0] === a && m[1] === b)) free.push([a, b]);
    const p = { kind: 'light', row, goal: [i, j], mirrors: [...mirrors], key: [...key] };
    for (const c of r.shuffle(free).slice(0, 2)) { p.mirrors.push(c); p.key.push(-1); }
    for (let k = 0; k < 30; k++) { p.state = p.mirrors.map(() => r.int(0, 1)); if (!trace(p).hit && p.key.filter((s, n) => s >= 0 && s !== p.state[n]).length >= 2) return p; }
  }
  throw Error('no light puzzle');
}

// ---------------- Echo: repeat what the pillars play. Each round adds one more ----------------
const echo = r => { const seq = [r.int(0, 3)]; while (seq.length < 5) { const n = r.int(0, 3); if (n !== seq.at(-1) || r.chance(.25)) seq.push(n); } return { kind: 'echo', seq, round: 3, at: 0 }; };

// ---------------- Steps: only some of the floor will hold you ----------------
export const COLS = 5, ROWS = 6, TILE = 3.2;
function steps(r) {
  let c = r.int(0, COLS - 1); const path = [];
  for (let row = 0; row < ROWS; row++) {
    path.push([c, row]);
    if (row === ROWS - 1 || !r.chance(.8)) continue;
    const dir = c === 0 ? 1 : c === COLS - 1 ? -1 : r.sign(); for (let n = r.int(1, 2); n > 0 && c + dir >= 0 && c + dir < COLS; n--) path.push([c += dir, row]);
  }
  return { kind: 'steps', path, done: false };
}
export const holds = (p, c, row) => p.path.some(o => o[0] === c && o[1] === row);
// Where on the floor is this? `z` counts from the middle of the hall, smaller is deeper. Corners forgive you.
export function footing(p, x, z) {
  const u = x / TILE + COLS / 2, v = ROWS / 2 - z / TILE, c = Math.floor(u), row = Math.floor(v);
  if (row < 0) return 'near'; if (row >= ROWS) return 'far';
  if (c < 0 || c >= COLS || holds(p, c, row)) return 'safe';
  const e = .5 / TILE, fu = u - c, fv = v - row;
  if ((fu < e && holds(p, c - 1, row)) || (fu > 1 - e && holds(p, c + 1, row)) || (fv < e && (row === 0 || holds(p, c, row - 1))) || (fv > 1 - e && (row === ROWS - 1 || holds(p, c, row + 1)))) return 'safe';
  return 'gone';
}

// ---------------- Dials: each stone turns its neighbours too ----------------
export const DIALS = 5;
function turn(p, i, n = 1) { for (const k of [i - 1, i, i + 1]) if (k >= 0 && k < DIALS) p.at[k] = (p.at[k] + n + 4) % 4; p.need[i] = (p.need[i] - n + 4) % 4; }
function dials(r) {
  const p = { kind: 'dials', at: Array(DIALS).fill(0), need: Array(DIALS).fill(0) };
  do { p.at.fill(0); p.need.fill(0); for (const i of r.shuffle([0, 1, 2, 3, 4]).slice(0, 3)) turn(p, i, -r.int(1, 2)); } while (p.at.filter(Boolean).length < 3);
  return p;
}

const MAKE = { light, echo, steps, dials };
export const newPuzzle = (kind, r) => MAKE[kind](r);
export const solved = p => p.kind === 'light' ? trace(p).hit : p.kind === 'echo' ? p.round > p.seq.length : p.kind === 'steps' ? p.done : p.at.every(a => a === 0);
// Use part `i` of a puzzle. Echo answers 'right', 'wrong', 'round' or 'done'.
export function press(p, i) {
  if (p.kind === 'light') { p.state[i] ^= 1; return 'turned'; }
  if (p.kind === 'dials') { turn(p, i); return 'turned'; }
  if (p.kind !== 'echo') return null;
  if (p.seq[p.at] !== i) { p.at = 0; return 'wrong'; }
  if (++p.at < p.round) return 'right';
  p.at = 0; p.round++; return p.round > p.seq.length ? 'done' : 'round';
}
// Help from the temple: one step closer, never the whole answer.
export function help(p) {
  if (p.kind === 'light') { const i = p.key.findIndex((s, n) => s >= 0 && s !== p.state[n]); if (i >= 0) p.state[i] ^= 1; return i; }
  if (p.kind === 'dials') { const i = p.need.findIndex(Boolean); if (i >= 0) turn(p, i); return i; }
  if (p.kind === 'echo') { p.at = 0; p.round++; return p.round; }
  return -1;
}

// ---------------- The halls ----------------
// A porch, three halls in a line and the star vault, joined by short passages. Every hall ends in a door.
export function planTemple(seed, epoch = 0) {
  const r = new RNG(hashInts(seed, 1)), pr = new RNG(hashInts(seed, 2, epoch)), kinds = r.shuffle(KINDS.slice()).slice(0, 3), rects = [{ x: 6, z0: -7, z1: 7, h: 6.4 }], halls = [], posts = []; let z = -7;
  const passage = () => { rects.push({ x: HALF, z0: z - 9.5, z1: z + 3.5, h: DOOR_H, passage: true }); z -= 6; };
  for (const kind of kinds) {
    passage();
    const puzzle = newPuzzle(kind, pr), x = kind === 'steps' ? 8 : 12, L = 24, o = { kind, puzzle, x, z0: z - L, z1: z, cz: z - L / 2, h: 7.6, door: z - L - 3 };
    halls.push(o); rects.push(o); z -= L;
    if (kind === 'light') for (const [i, j] of puzzle.mirrors) posts.push({ x: (i - 2) * CELL, z: o.cz + (j - 2) * CELL, r: .72, h: 2.5 });
    if (kind === 'echo') { for (let i = 0; i < 4; i++) posts.push({ ...pillarAt(o, i), r: .7, h: 3.4 }); posts.push({ x: 0, z: o.cz + 5, r: .55, h: 1.1 }); }
    if (kind === 'dials') for (let i = 0; i < DIALS; i++) posts.push({ ...dialAt(o, i), r: .75, h: 2.7 });
  }
  passage();
  const vault = { kind: 'vault', x: 12, z0: z - 24, z1: z, cz: z - 12, h: 13 }; rects.push(vault); posts.push({ x: 0, z: vault.cz, r: 1.1, h: 1.2 });
  const box = (o, x, zz) => { const a = Math.abs(x) - o.x, b = Math.max(o.z0 - zz, zz - o.z1); return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b); };
  const dist = (x, zz) => { let d = 1e9; for (const o of rects) d = Math.min(d, box(o, x, zz)); return d; };
  const roof = (x, zz) => { let h = 0; for (const o of rects) if (box(o, x, zz) <= 0) h = Math.max(h, o.h); return h; };
  const plan = { rects, halls, vault, posts, open: 0, dist, roof, floor: () => 0,
    get stop() { return plan.open < halls.length ? halls[plan.open].door : -1e9; },
    hallAt: zz => halls.findIndex(o => zz <= o.z1 + 3 && zz >= o.z0 - 3),
    collide(pos, radius) {
      for (const o of posts) { const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), R = o.r + radius; if (d < R && (pos.y ?? 0) < o.h) { const k = d > 1e-5 ? R / d : 1; pos.x = o.x + (d > 1e-5 ? dx * k : R); pos.z = o.z + (d > 1e-5 ? dz * k : 0); } }
      for (let i = 0; i < 4; i++) {
        const over = dist(pos.x, pos.z) + radius + .12; if (over <= 0) break;
        const e = .05, gx = dist(pos.x + e, pos.z) - dist(pos.x - e, pos.z), gz = dist(pos.x, pos.z + e) - dist(pos.x, pos.z - e), l = Math.hypot(gx, gz) || 1; pos.x -= gx / l * (over + .003); pos.z -= gz / l * (over + .003);
      }
      const stop = plan.stop + radius + .45; if (pos.z < stop) pos.z = stop;
    },
    blocksShot: p => dist(p.x, p.z) > 0 || p.y < 0 || p.y > roof(p.x, p.z) || p.z < plan.stop + .3 || posts.some(o => p.y < o.h * .8 && Math.hypot(p.x - o.x, p.z - o.z) < o.r * .8),
  };
  return plan;
}
export const pillarAt = (o, i) => ({ x: (i - 1.5) * 5, z: o.cz - (i === 0 || i === 3 ? 2 : 4.5) });
export const dialAt = (o, i) => ({ x: (i - 2) * 4, z: o.cz - 2 });

// What the Precursors wrote down. One tablet per vault, in order, wherever you find them.
export const TABLETS = [
  ['The first count', 'We counted the stars, and then we counted again, because one had moved.'],
  ['On listening', 'A child asked why we build with stone when we could build with light. We told her that light leaves. Stone stays and listens.'],
  ['The long hall', 'We make each hall a question, so that whoever comes after us arrives already thinking.'],
  ['A gardener’s note', 'I planted the same seed on forty worlds. Forty different flowers. I have never been so happy to be wrong.'],
  ['The serpents', 'They were here before us. They taught us to ride the wind, and asked for nothing except that we let go when we were done.'],
  ['The lanes', 'We strung the lanes between the stars the way you would string a fence. We did not tell the young ones what the fence was for.'],
  ['The quiet year', 'For one year nothing came from the dark at all. That was the year we were most afraid.'],
  ['The walkers', 'The great walkers carry our oldest songs in the way they step. Count their footfalls if you want to learn one.'],
  ['The bells', 'Seven bells, seven keepers. Mine is the third. The view is good and the company is a cloud.'],
  ['An argument', 'Half of us wished to close the last door. Half wished to look through it once more. We did both, in the wrong order.'],
  ['For the next ones', 'If you can read this, you turned the light and trusted the floor. You will do. Better than we did, I hope.'],
  ['The last count', 'We counted the stars one more time before we left. They were all there. Please keep an eye on them.'],
];
