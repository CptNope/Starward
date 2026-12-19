import * as THREE from 'three';
import { fixture, beam } from './helm.js';
import { placement } from './kit.js';
import { bake } from './models.js';
import { Q } from './quality.js';
import { lights, levels } from './career.js';

// A single batch for the lenses and path lights. Hazard markings, instruments
// and signs stay independent so they remain legible in every watch setting.
export function cabinLighting(scene, plan, shell) {
  const lamps = new THREE.Group(), mounts = [];
  scene.add(lamps);
  for (const z of plan.gates) {
    for (const side of [-1, 1]) for (const face of [-1, 1]) {
      const x = side * (plan.opening(z) + 5) / 2;
      mounts.push(placement(x, 3.42, z + face * 0.48, 0.86, 0.86, 0.28, face < 0 ? Math.PI : 0));
      const lens = new THREE.CylinderGeometry(0.269, 0.269, 0.04, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2);
      const bulb = new THREE.Mesh(lens, new THREE.MeshStandardMaterial({ emissive: 0xffffff }));
      bulb.position.set(x, 3.85, z + face * 0.625);
      lamps.add(bulb);
    }
  }
  fixture(scene, 'prism', ...mounts);
  const fill = new THREE.HemisphereLight(0xf0f9ff, 0x7493bb, 1.65);
  const key = new THREE.DirectionalLight(0xbadaff, 1.85);
  key.position.set(-4, 6, -3);
  scene.add(fill, key);
  const pools = [-6, 0, plan.aft - 2.47].slice(0, Q.lights).map((z, i) => {
    const lamp = new THREE.PointLight([0x51cfff, 0xffb065, plan.accent][i], 15, 7);
    lamp.position.set(0, 3.5, z); scene.add(lamp);
    return { lamp, base: lamp.color.clone() };
  });
  return {
    light(color, x, y, z, w, h, d, angle = 0) {
      const strip = color === plan.accent;
      return beam(strip ? lamps : shell, strip ? 0xffffff : color, x, y, z, w, h, d, angle, true);
    },
    seal() {
      bake(lamps);
      const batch = lamps.children[0];
      batch.name = 'Cabin lighting';
      // Baked vertex materials are normally shared across the universe.
      batch.material = new THREE.MeshBasicMaterial({ vertexColors: true });
    },
    set(style) {
      const hue = lights[style.light][1], strength = levels[style.level][1];
      const tint = new THREE.Color(hue ?? plan.accent);
      lamps.children[0].material.color.copy(tint).multiplyScalar(strength);
      fill.color.setHex(0xf0f9ff).lerp(tint, hue === null ? 0 : 0.61);
      key.color.setHex(0xbadaff).lerp(tint, hue === null ? 0 : 0.32);
      fill.intensity = 1.65 * strength;
      key.intensity = 1.85 * strength;
      for (const { lamp, base } of pools) {
        lamp.color.copy(hue === null ? base : tint);
        lamp.intensity = 15 * strength;
      }
    },
  };
}
