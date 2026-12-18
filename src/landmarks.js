import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mat } from './models.js';
import { Q } from './quality.js';

let coastModel;
function loadCoast() {
  if (!coastModel) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    coastModel = loader.loadAsync('models/basalt-arch.glb').then(({ scene }) => {
      const bounds = new THREE.Box3().setFromObject(scene);
      const span = bounds.max.x - bounds.min.x;
      const scale = 30 / span;
      scene.scale.multiplyScalar(scale);
      scene.position.y = -bounds.min.y * scale - 0.6;
      scene.traverse(o => {
        if (!o.isMesh) return;
        o.geometry.userData.shared = o.material.userData.shared = true;
        o.material.metalness = 0.05;
        o.material.roughness = 0.95;
      });
      return scene;
    }).catch(() => null);
  }
  return coastModel;
}

// Collision and the passage stay identical if the detailed model arrives late or fails.
export function addArch(scene, arch, addCircle) {
  const root = new THREE.Group();
  root.name = 'Basalt arch';
  root.position.set(arch.x, 0, arch.z);
  root.rotation.y = arch.yaw;
  scene.add(root);
  const rock = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.35, 2.75, 1, 6),
    mat(0x44556b, { metal: 0, rough: 1 }), 15);
  const column = new THREE.Object3D();
  let index = 0;
  for (const side of [-1, 1]) {
    const dx = side * 10.5;
    addCircle(arch.x + dx * Math.cos(arch.yaw), arch.z - dx * Math.sin(arch.yaw), 5);
    for (let j = -1; j <= 1; j++) for (const z of [-1.9, 1.9]) {
      const h = 21 - j * 3 + z * side;
      column.scale.set(1, h, 1);
      column.position.set(dx + j * side * 3, h * 0.5 - 0.3, z);
      column.updateMatrix();
      rock.setMatrixAt(index++, column.matrix);
    }
  }
  for (let i = -1; i <= 1; i++) {
    column.position.set(i * 4, 22 - Math.abs(i), 0);
    column.scale.set(1.35, 7, 1.45);
    column.updateMatrix();
    rock.setMatrixAt(index++, column.matrix);
  }
  root.add(rock);
  if (!Q.lambert && typeof window !== 'undefined') loadCoast().then(asset => {
    if (!asset || Q.lambert || !root.parent || root.userData.retired) return;
    rock.visible = false;
    root.add(asset.clone());
  });
}
// Drifts of beach pebbles and salt grass are decorative on every preset.
export function dressCoast(scene, surface, pad, height, r) {
  const n = Math.round(520 * Q.props);
  const pebbles = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(0x44586b, { metal: 0 }), n * 5);
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 1, 4), mat(0x57ac82, { metal: 0 }), n * 4);
  const obj = new THREE.Object3D();
  let rocks = 0, blades = 0;
  for (let i = 0; i < n; i++) {
    const a = r.range(0, 6.28), d = r.range(12, 46);
    const x = i < 48 ? surface.arch.x + Math.cos(a) * d : r.range(-416, 416);
    const z = i < 48 ? surface.arch.z + Math.sin(a) * d : r.range(-416, 416);
    if (height(x, z) > 3.5 || height(x, z) < surface.waterY ||
        Math.hypot(x - pad.x, z - pad.z) < 22 ||
        surface.sites.some(s => Math.hypot(x - s.x, z - s.z) < s.r)) continue;
    const size = r.range(0.22, 0.88);
    for (let k = 0; k < 5; k++) {
      const px = x + r.range(-3, 3), pz = z + r.range(-2, 2);
      const s = size * r.range(0.25, 1);
      obj.position.set(px, height(px, pz), pz);
      obj.scale.set(s * 1.6, s * 0.62, s);
      obj.rotation.set(0, a, 0);
      obj.updateMatrix(); pebbles.setMatrixAt(rocks++, obj.matrix);
    }
    for (let k = 0; k < 4; k++) {
      const h = r.range(0.35, 1);
      obj.position.set(x + k * 0.22, height(x, z) + h * 0.36, z);
      obj.scale.set(1, h, 1);
      obj.rotation.set(0, a, (1.5 - k) * 0.5);
      obj.updateMatrix(); grass.setMatrixAt(blades++, obj.matrix);
    }
  }
  pebbles.count = rocks; grass.count = blades;
  scene.add(pebbles, grass);
}
