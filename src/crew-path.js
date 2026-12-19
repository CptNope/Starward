// Use the same collision response as the player. Local searches run on a change
// of station, or when a follower loses a straight route around an obstacle.
function clear(env, x, z, radius) {
  const test = { x, y: env.height?.(x, z) || 0, z };
  env.collide(test, radius);
  return Math.abs(test.x - x) + Math.abs(test.z - z) < 0.001;
}

export function openLine(env, a, b, radius) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35);
  for (let i = 1; i <= n; i++)
    if (!clear(env, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, radius)) return false;
  return true;
}

export function route(env, start, end, radius = 0.43, step = 0.5, limit = 4500) {
  if (openLine(env, start, end, radius)) return [end];
  const queue = [{ x: start.x, z: start.z, i: 0, j: 0 }], seen = new Set([0]);
  for (let index = 0; index < queue.length && index < limit; index++) {
    const a = queue[index];
    if (Math.hypot(a.x - end.x, a.z - end.z) < step * 2 && openLine(env, a, end, radius)) {
      const path = [end];
      for (let b = a; b.prev; b = b.prev) {
        if (!openLine(env, b.prev, path[0], radius)) path.unshift(b);
      }
      return path.map(({ x, z }) => ({ x, z }));
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = a.i + dx, j = a.j + dz, key = i * 2048 + j;
      if (seen.has(key)) continue;
      seen.add(key);
      const x = start.x + i * step, z = start.z + j * step;
      if (clear(env, x, z, radius)) queue.push({ x, z, i, j, prev: a });
    }
  }
  return [];
}

export function watchPosts(plan) {
  const posts = plan.stations.filter(s => s.x).map(s => ({
    id: s.id, x: Math.sign(s.x) * (s.z > plan.aft - 3 ? 2.87 : 2.32), z: s.z,
    yaw: -Math.sign(s.x) * Math.PI / 2,
  }));
  for (const side of [-1, 1]) {
    posts.push({ id: 'bridge', x: side * 2.75, z: -6.76, yaw: 0 });
    posts.push({ id: 'meal', x: side * 2.75, z: -4.7, yaw: side * Math.PI / 2 });
  }
  return posts;
}
