import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { bake, mat } from './models.js';
import { sceneryWindow } from './scenery-window.js';
import { outcrop } from './outcrops.js';
import { Q } from './quality.js';

// One small static mesh per biome, loaded on demand and shared across landings.
// Preserve the node transform: meshopt quantization can put the scale on its parent.
const cache = new Map();
function getModel(id) {
  if (!cache.has(id)) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const pending = loader.loadAsync('models/biome-' + id + '.glb').then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const mesh = scene.getObjectByProperty('isMesh', true);
      const box = new THREE.Box3().setFromObject(mesh);
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const s = 1 / Math.max(size.x, size.y, size.z);
      const transform = new THREE.Matrix4().makeScale(s, s, s)
        .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z))
        .multiply(mesh.matrixWorld);
      mesh.geometry.userData.shared = mesh.material.userData.shared = true;
      mesh.material.metalness = 0.05;
      mesh.material.roughness = id === 'ice' || id === 'crystal' ? 0.35 : 0.87;
      return { geometry: mesh.geometry, material: mesh.material, transform };
    }).catch(() => { cache.delete(id); return null; });
    cache.set(id, pending);
  }
  return cache.get(id);
}

// Bake a low-cost silhouette for distant, offline and Low quality instances.
function silhouette(id, { stone, leaf }) {
  const group = new THREE.Group();
  function part(geo, color, x, y, z, sx, sy, sz, tilt = 0) {
    const o = new THREE.Mesh(geo, mat(color));
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    o.rotation.z = tilt;
    group.add(o);
  }
  const rock = (...args) => part(new THREE.DodecahedronGeometry(1), ...args);
  const stem = (...args) => part(new THREE.CylinderGeometry(0.7, 1, 1, 6), ...args);
  rock(stone, 0, 0.08, 0, 0.42, 0.17, 0.35);
  if (id === 'ocean' || id === 'jungle') {
    stem(0x725237, 0, 0.4, 0, 0.09, 0.6, 0.09, 0.12);
    rock(leaf, -0.05, 0.7, 0, 0.52, 0.2, 0.43);
    rock(0x93ca43, -0.03, 0.85, 0, 0.37, 0.14, 0.34);
  } else if (id === 'toxic') {
    for (const x of [-0.18, 0.16]) {
      const h = 0.67 + x;
      stem(0x825897, x, h * 0.55, 0, 0.1, h, 0.1);
      rock(leaf, x, h, 0, 0.31, 0.18, 0.3);
    }
  } else if (id === 'desert') {
    for (let i = 0; i < 3; i++) rock(stone, i * 0.02, 0.28 + 0.27 * i, 0, 0.33 - i * 0.04, 0.21, 0.27);
    rock(leaf, -0.22, 0.27, 0.19, 0.14, 0.25, 0.14);
  } else {
    for (let i = -1; i <= 1; i++) {
      const h = 0.98 - Math.abs(i) * 0.33;
      const geo = id === 'ice' || id === 'crystal' ? new THREE.OctahedronGeometry(1) : new THREE.CylinderGeometry(0.7, 1, 2, 5);
      part(geo, stone, i * 0.22, h * 0.5, i * 0.04, 0.17, h * 0.5, 0.17, -0.31 * i);
    }
    rock(leaf, 0.1, 0.23, 0.22, 0.21, 0.12, 0.14);
  }
  return bake(group).children[0];
}


// Anchor the lowest visible rim to the slope, rather than balancing the mesh
// on its centre. Sample actual terrain around the footprint at eight bearings.
function baseY(env, p) {
  let y = env.height(p.x, p.z);
  for (let j = 0; j < 8; j++) {
    const a = j * Math.PI / 4;
    y = Math.min(y, env.height(p.x + Math.sin(a) * p.r, p.z + Math.cos(a) * p.r));
  }
  return y - p.span * 0.045;
}

// Repeat a small skirt of loose rocks and shoots around the large formations.
// These accents never affect collision or resource rolls.
function scatterEdges(scene, env, rng) {
  const n = Math.round(10 * Q.props), capacity = n * env.formations.length;
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), mat(env.profile.stone, { metal: 0 }), capacity);
  const leaf = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), mat(env.profile.leaf, { metal: 0 }), capacity * 3);
  // Short exposed beds unify the imported formations with local stone.
  // Remain below knee height outside their existing cover circles.
  const cliff=outcrop(env.biome.id,1);
  const beds=new THREE.InstancedMesh(cliff.geometry,cliff.material,env.formations.length*3);
  beds.name='Exposed beds';
  const obj = new THREE.Object3D();
  let strata=0;
  for(const p of env.formations) for(let j=-1;j<=1;j++){
    const a=p.yaw+j*.69, d=p.r*(j===0?.94:1.11);
    const x=p.x+d*Math.sin(a),z=p.z+d*Math.cos(a);
    const y=env.height(x,z);
    if(env.biome.water && y<env.waterY) continue;
    obj.position.set(x,y-.17,z);
    obj.rotation.set(.053,a,.09*j);
    obj.scale.set(Math.min(1.9,p.r*.68),j===0?.48:.31,1.04);
    obj.updateMatrix();
    beds.setMatrixAt(strata++,obj.matrix);
  }
  beds.count=strata;
  scene.add(beds);
  let count = 0;
  for (const p of env.formations) for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.28), d = p.r + rng.range(0, 5);
    const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    const y = env.height(x, z);
    if (env.biome.water && y < env.waterY) continue;
    const s = rng.range(0.29, 1.25);
    obj.position.set(x, y, z);
    obj.rotation.set(0.12, a, 0.13);
    obj.scale.set(s, s * 0.54, s * 0.78);
    obj.updateMatrix();
    stones.setMatrixAt(count, obj.matrix);
    const h = env.biome.id === 'barren' ? s * 0.19 : s * rng.range(0.48, 1.1);
    for (let k = 0; k < 3; k++) {
      obj.position.set(x + (k - 1) * s * 0.2, y + 0.38 * s, z + s * 0.36);
      obj.rotation.set(0.37, a, k - 1);
      obj.scale.set(0.18 * s, h, 0.18 * s);
      obj.updateMatrix();
      leaf.setMatrixAt(count * 3 + k, obj.matrix);
    }
    count++;
  }
  stones.count = count;
  leaf.count = count * 3;
  scene.add(stones, leaf);
  for(const m of [stones,leaf,beds]) m.userData.groundCover=true;
  return sceneryWindow([stones,leaf,beds],env.pad,true);
}

export function addFormations(scene, env, rng) {
  const edges=scatterEdges(scene, env, rng);
  const { formations, biome, profile } = env;
  const fallback = silhouette(biome.id, profile);
  const low = new THREE.InstancedMesh(fallback.geometry, fallback.material, formations.length);
  low.name = 'Distant ' + profile.rock;
  scene.add(low);
  const transforms = formations.map(p => new THREE.Matrix4().makeRotationY(p.yaw)
    .scale(new THREE.Vector3(p.span, p.span, p.span))
    .setPosition(p.x, baseY(env, p), p.z));
  const temp = new THREE.Matrix4();
  let detail, fit, disposed = false, lastX = Infinity, lastZ = Infinity, previousTier;
  function update(pos) {
    edges(pos);
    if (Q.tier === previousTier && Math.hypot(pos.x - lastX, pos.z - lastZ) < 5) return;
    lastX = pos.x; lastZ = pos.z; previousTier = Q.tier;
    let far = 0, near = 0;
    const limit = Q.tier === 2 ? 145 : 100;
    formations.forEach((p, i) => {
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d > Q.drawDist + 75) return;
      if (detail && !Q.lambert && d < limit) detail.setMatrixAt(near++, temp.multiplyMatrices(transforms[i], fit));
      else low.setMatrixAt(far++, transforms[i]);
    });
    low.count = far;
    low.instanceMatrix.needsUpdate = true;
    low.frustumCulled = false;
    if (detail) {
      detail.count = near;
      detail.instanceMatrix.needsUpdate = true;
    }
  }
  update(env.pad);
  if (!Q.lambert && typeof window !== 'undefined') getModel(biome.id).then(model => {
    if (!model || disposed) return;
    detail = new THREE.InstancedMesh(model.geometry, model.material, formations.length);
    detail.name = profile.plant;
    detail.frustumCulled = false;
    fit = model.transform;
    scene.add(detail);
    lastX = Infinity;
    update(env.pad);
  });
  return { update, dispose() {
    disposed = true;
  } };
}
