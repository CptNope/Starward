import { clamp } from './rng.js';

function segmentDistance(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

export function trailDistance(x, z, line) {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, segmentDistance(x, z, line[i - 1], line[i]));
  return d;
}

// The trails belong to the landscape. Moving the ship never moves the ore or tide.
export function coastTrails(angle, sites) {
  const origin = { x: 0, z: 0 };
  let best, score = -Infinity;
  for (const length of [123, 136, 145]) for (let i = 0; i < 48; i++) {
    const a = angle + 1.3 + i * Math.PI / 24;
    const dx = Math.cos(a), dz = Math.sin(a);
    const point = (t, offset) => ({ x: length * dx * t - dz * offset, z: length * dz * t + dx * offset });
    const arch = { ...point(1, 0), yaw: -a - Math.PI / 2, r: 28 };
    const seam = point(1, 18), short = [origin, seam];
    const ridge = [origin, point(0.35, 46), point(0.72, 49), seam];
    const tide = { ...point(0.55, 9.9), r: 10, phase: 0 };
    const clear = Math.min(...sites.map(p => Math.min(
      Math.hypot(p.x - arch.x, p.z - arch.z) - 85,
      trailDistance(p.x, p.z, ridge) - 50, trailDistance(p.x, p.z, short) - 50)));
    if (clear > score) { best = { arch, short, ridge, tide, seam }; score = clear; }
    if (clear >= 0) return best;
  }
  return best;
}

export function nearTrail(trails, x, z, margin) {
  return trails && (trailDistance(x, z, trails.ridge) < margin || trailDistance(x, z, trails.short) < margin);
}
