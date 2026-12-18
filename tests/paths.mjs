import assert from 'node:assert/strict';

// Probe the same solids as the walking controller, including props and pad hull.
// Search a 2 m lattice, with an extra margin for a player's 0.55 m radius.
export function checkPaths(env, name) {
  function clear(x, z, radius) {
    const y = env.height(x, z);
    if (env.biome.water && y <= env.waterY) return false;
    const pos = { x, y, z };
    env.collide(pos, radius);
    return pos.x === x && pos.z === z;
  }
  if (env.trails) {
    for (const [key, line] of [['ridge', env.trails.ridge], ['short', env.trails.short]]) {
      let wet = false;
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1], q = line[i];
        const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) * 2);
        for (let j = 0; j <= n; j++) {
          const x = p.x + (q.x - p.x) * j / n, z = p.z + (q.z - p.z) * j / n;
          if (Math.hypot(x - env.pad.x, z - env.pad.z) < 9) continue;
          const pos = { x, y: env.height(x, z), z };
          env.collide(pos, 0.65);
          assert(pos.x === x && pos.z === z, name + ' blocked ' + key);
          if (pos.y <= env.waterY) wet = true;
          if (key === 'ridge') assert(!env.zones.some(f => Math.hypot(f.x - x, f.z - z) <= f.r), name + ' exposed ridge');
        }
      }
      assert.equal(wet, key === 'short', name + ' tide mismatch');
    }
  }
  const N = 421, seen = new Uint8Array(N * N), queue = new Int32Array(N * N);
  let tail = 0;
  function visit(i, j) {
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const k = j * N + i;
    if (seen[k]) return;
    seen[k] = 1;
    if (!clear(i * 2 - 420, j * 2 - 420, 1.18)) return;
    seen[k] = 2;
    queue[tail++] = k;
  }
  visit(Math.round((env.pad.x + 430) / 2), Math.round((env.pad.z + 430) / 2));
  for (let h = 0; h < tail; h++) {
    const k = queue[h], i = k % N, j = Math.floor(k / N);
    visit(i - 1, j); visit(i + 1, j); visit(i, j - 1); visit(i, j + 1);
  }
  const targets = [...(env.towns || []).flatMap(t => [t.board,t.kiosk,t.relay,t.breaker,...t.people]), ...env.sites, ...env.deposits.map(d => d.pos), ...env.crates.map(c => c.pos)];
  for (const t of targets) {
    const i = Math.round((t.x + 420) / 2), j = Math.round((t.z + 420) / 2);
    let ok = false;
    for (let v = j - 2; v <= j + 2; v++) for (let u = i - 2; u <= i + 2; u++) {
      if (seen[v * N + u] !== 2) continue;
      const x = 2 * u - 420, z = 2 * v - 420;
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < 3.1) ok = true;
      // A beacon can cover all four lattice samples next to its centre.
      // Walk the last few steps at captain radius instead of enlarging interaction range.
      if (d >= 3.1 && d < 5.5) {
        let reachable = true;
        for (let k = 0; k <= 12; k++) {
          const a = (1 - 2.85 / d) * k / 12;
          if (!clear(x + a * (t.x - x), z + a * (t.z - z), 0.55)) reachable = false;
        }
        if (reachable) ok = true;
      }
    }
    assert(ok, name + ' isolated target ' + [t.x,t.z]);
  }
}
