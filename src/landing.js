import * as THREE from 'three';
import { mat, bake } from './models.js';

// One lit batch and one emissive batch for the pad and trail furniture.
export function dressLanding(scene, env) {
  const g = new THREE.Group();
  const { pad, padY, trails } = env;
  const dark = mat(0x263849), panel = mat(0x566c7e), edge = mat(0xb3c8cc);
  const cyan = mat(0x67faff, { emissive: 0x36d5ff, ei: 1.7 });
  const amber = mat(0xffcc50, { emissive: 0xff8e24, ei: 1.5 });
  const add = (geometry, material, x, y, z, yaw = 0) => {
    const o = new THREE.Mesh(geometry, material);
    o.position.set(x, y, z); o.rotation.y = yaw; g.add(o);
  };
  function ring(inner, outer, y, m) {
    add(new THREE.RingGeometry(inner, outer, 32).rotateX(-Math.PI / 2), m, pad.x, padY + y, pad.z);
  }
  ring(0, 8.4, 0.616, panel); ring(8.4, 8.65, 0.62, dark);
  ring(9.8, 10, 0.62, edge); ring(11.7, 13.65, 0.62, dark);
  for (let i = 0; i < 16; i++) {
    const a = 2 * Math.PI * i / 16;
    const strip = (radius, width, depth, material, y) => add(new THREE.BoxGeometry(width, 0.035, depth),
      material, pad.x + Math.sin(a) * radius, padY + y, pad.z + Math.cos(a) * radius, a);
    strip(10, 0.085, 6.8, dark, 0.64);
    strip(12.45, 2.15, 0.32, i % 4 ? panel : amber, 0.65);
    if (!(i % 4)) {
      strip(8, 2.6, 0.32, edge, 0.65);
      strip(8.9, 0.32, 1.8, edge, 0.65);
    }
  }
  if (trails) {
    for (const [path, lamp, double] of [[trails.ridge, cyan, false], [trails.short, amber, true]]) {
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1], q = path[i], dx = q.x - p.x, dz = q.z - p.z;
        const len = Math.hypot(dx, dz);
        for (let j = 0; j < len; j += 12) {
          const x = p.x + (dx * j - dz * 2) / len, z = p.z + (dz * j + dx * 2) / len;
          if (Math.hypot(x - pad.x, z - pad.z) < 17) continue;
          const y = Math.max(env.waterY, env.height(x, z));
          add(new THREE.CylinderGeometry(0.11, 0.17, 2.1, 6), dark, x, y + 0.3, z);
          add(new THREE.CylinderGeometry(0.16, 0.16, 0.35, 6), lamp, x, y + 1.4, z);
          if (double) add(new THREE.CylinderGeometry(0.16, 0.16, 0.19, 6), lamp, x, y + 1, z);
        }
      }
    }
  }
  g.name = 'Landing apron';
  scene.add(bake(g));
}
