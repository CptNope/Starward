// Background life: flocks wheeling overhead, fish schooling in the shallows, and fireflies,
// spores or sparkles drifting near the ground. Visual only, so it costs little and never
// touches gameplay or the world's layout.
import * as THREE from 'three';
import { RNG, hashInts } from './rng.js';
import { Q } from './quality.js';
import { glowTexture } from './models.js';

const MOTES = {
  jungle: [0xd9ff7a, 'fireflies'], toxic: [0xc6ff4a, 'spores'], crystal: [0xe6c4ff, 'sparkles'], ocean: [0xbff4ff, 'spray'],
  volcanic: [0xff8a3a, 'embers'], ice: [0xffffff, 'flurries'], desert: [0xffe0a0, 'dust'], barren: [0xcfc6b0, 'dust'],
};
const BIRD = { desert: 0x7a5a3a, ice: 0xdfe8f0, jungle: 0x2e6b3a, volcanic: 0x2a1a18, toxic: 0x5a6a20, barren: 0x5a5650, ocean: 0xf0f0f0, crystal: 0x8a5cc0 };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

export function buildAmbient(scene, env) {
  const r = new RNG(hashInts(env.planet.seed, 5151)), biome = env.biome.id, lite = Q.tier === 0;
  const life = { flocks: [], schools: [], motes: null, t: 0 };
  // Birds: a flat chevron per bird, flapped by scaling.
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, -1, 0.15, -0.3, 0, 0, -0.1, 0, 0, 0.5, 0, 0, -0.1, 1, 0.15, -0.3], 3));
  wing.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: BIRD[biome] ?? 0x333333, side: THREE.DoubleSide });
  const flocks = lite ? 2 : r.int(2, 4);
  for (let f = 0; f < flocks; f++) {
    const n = r.int(6, lite ? 8 : 13), mesh = new THREE.InstancedMesh(wing, birdMat, n);
    mesh.frustumCulled = false;
    scene.add(mesh);
    life.flocks.push({ mesh, n, cx: r.range(-250, 250), cz: r.range(-250, 250), h: r.range(28, 70), rad: r.range(30, 70), speed: r.range(0.18, 0.35) * (r.chance(0.5) ? 1 : -1),
      drift: r.range(0, 6.28), size: r.range(0.9, 1.6), off: Array.from({ length: n }, () => [r.range(-8, 8), r.range(-3, 3), r.range(-8, 8), r.range(0, 6.28)]) });
  }
  // Fish in the shallows of water worlds.
  if (env.biome.water && env.waterY !== undefined) {
    const fish = new THREE.ConeGeometry(0.18, 0.7, 5); fish.rotateX(Math.PI / 2);
    const fishMat = new THREE.MeshBasicMaterial({ color: r.pick([0xffa34a, 0x6ad5ff, 0xff6aa8, 0xd8ff6a]) });
    for (let k = 0; k < (lite ? 2 : 4); k++) {
      // Find a spot just under the surface.
      let spot = null;
      for (let i = 0; i < 80 && !spot; i++) { const x = r.range(-380, 380), z = r.range(-380, 380), h = env.height(x, z); if (h < env.waterY - 1.2 && h > env.waterY - 8) spot = { x, z }; }
      if (!spot) continue;
      const n = lite ? 8 : 14, mesh = new THREE.InstancedMesh(fish, fishMat, n);
      mesh.frustumCulled = false; scene.add(mesh);
      life.schools.push({ mesh, n, cx: spot.x, cz: spot.z, y: env.waterY - 0.7, rad: r.range(3, 7), speed: r.range(0.5, 0.9), off: Array.from({ length: n }, () => [r.range(-1.5, 1.5), r.range(-0.4, 0.2), r.range(0, 6.28)]) });
    }
  }
  // Motes that hang around the player.
  const [color] = MOTES[biome] || MOTES.barren, count = lite ? 60 : 160;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { pos[i * 3] = r.range(-30, 30); pos[i * 3 + 1] = r.range(0.3, 6); pos[i * 3 + 2] = r.range(-30, 30); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ color, map: glowTexture(), size: biome === 'jungle' || biome === 'crystal' || biome === 'toxic' ? 0.35 : 0.16, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; scene.add(motes);
  life.motes = { points: motes, base: pos.slice(), glow: biome === 'jungle' || biome === 'crystal' || biome === 'toxic' };
  return life;
}

export function updateAmbient(life, dt, me, height) {
  if (!life) return;
  life.t += dt;
  const t = life.t;
  for (const f of life.flocks) {
    const a = t * f.speed + f.drift, cx = f.cx + Math.sin(t * 0.02 + f.drift) * 60, cz = f.cz + Math.cos(t * 0.017 + f.drift) * 60;
    for (let i = 0; i < f.n; i++) {
      const [ox, oy, oz, ph] = f.off[i];
      _p.set(cx + Math.cos(a) * f.rad + ox, f.h + oy + Math.sin(t * 0.7 + ph) * 1.5, cz + Math.sin(a) * f.rad + oz);
      _e.set(0, -a + (f.speed > 0 ? 0 : Math.PI), 0); _q.setFromEuler(_e);
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + ph));
      _s.set(f.size, f.size * flap, f.size);
      f.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    f.mesh.instanceMatrix.needsUpdate = true;
  }
  for (const s of life.schools) {
    for (let i = 0; i < s.n; i++) {
      const [ox, oy, ph] = s.off[i], a = t * s.speed + ph * 0.15;
      _p.set(s.cx + Math.cos(a) * (s.rad + ox), s.y + oy + Math.sin(t * 2 + ph) * 0.1, s.cz + Math.sin(a) * (s.rad + ox));
      _e.set(0, -a, 0); _q.setFromEuler(_e); _s.set(1, 1, 1);
      s.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    s.mesh.instanceMatrix.needsUpdate = true;
  }
  const M = life.motes;
  if (M) {
    const arr = M.points.geometry.attributes.position.array, b = M.base;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] = b[i] + Math.sin(t * 0.3 + i) * 1.2; arr[i + 2] = b[i + 2] + Math.cos(t * 0.27 + i) * 1.2;
      arr[i + 1] = b[i + 1] + Math.sin(t * 0.9 + i * 0.7) * 0.4;
    }
    M.points.geometry.attributes.position.needsUpdate = true;
    M.points.position.set(Math.round(me.x / 20) * 20, height(me.x, me.z), Math.round(me.z / 20) * 20);
    if (M.glow) M.points.material.opacity = 0.45 + 0.35 * Math.sin(t * 1.7);
  }
}
