// Hero models: hand-picked GLB hulls made with the ComfyUI TRELLIS.2 pipeline (see docs/MODELS.md).
// They sit on top of the procedural ships: the seed still picks the variant, hull tone, faction
// accent, engines, guns and turrets, and every ship falls back to its procedural hull when a model
// isn't loaded, fails to load, or the Low preset is on. Models face -Z, are centred, and their
// longest side is 1 unit. Their teal accent paint is swapped for the faction colour in the shader.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Q } from './quality.js';

const hulls = {};      // cls -> [{ geometry, material, size: Vector3 }]
let ready = null;

export function loadHeroes(base = 'models/') {
  if (ready) return ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  ready = fetch(base + 'manifest.json').then(r => (r.ok ? r.json() : { hulls: {} })).then(man => Promise.all(
    Object.entries(man.hulls || {}).flatMap(([cls, files]) => files.map(f => loader.loadAsync(base + f).then((gltf) => {
      let mesh = null; gltf.scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
      if (!mesh) return;
      mesh.geometry.computeBoundingBox(); mesh.geometry.userData.shared = true;
      (hulls[cls] ||= []).push({ geometry: mesh.geometry, material: mesh.material, size: mesh.geometry.boundingBox.getSize(new THREE.Vector3()), file: f });
    }).catch(e => console.warn('[heroes] skipped', f, e.message)))),
  )).catch(e => console.warn('[heroes] no hero models', e.message)).then(() => hulls);
  return ready;
}

export function heroCount() { return Object.values(hulls).reduce((n, v) => n + v.length, 0); }

// One material per (model, hull tone, accent) so ships share programs and textures.
const matCache = new Map();
function heroMaterial(base, hullHex, accentHex) {
  const key = base.uuid + hullHex + '/' + accentHex;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ map: base.map, metalnessMap: base.metalnessMap, roughnessMap: base.roughnessMap, metalness: 0.35, roughness: 1, aoMap: base.aoMap });
  const uHull = { value: new THREE.Color(hullHex) }, uTint = { value: new THREE.Color(accentHex) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHull = uHull; sh.uniforms.uTint = uTint;
    sh.fragmentShader = 'uniform vec3 uHull; uniform vec3 uTint; float vAccentF = 0.0;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / (mx + 1e-4);
          // the concept art paints accents teal/cyan: green and blue well above red
          float acc = smoothstep(0.3, 0.55, sat) * smoothstep(0.02, 0.12, min(c.g, c.b) - c.r);
          vec3 hull = mix(c, c * uHull * 1.8, 0.5 * (1.0 - sat));
          diffuseColor.rgb = mix(hull, uTint * (0.35 + mx), acc);
          vAccentF = acc; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uTint * vAccentF * 0.55;');
  };
  m.customProgramCacheKey = () => 'starward-hero';
  m.userData.shared = true;
  matCache.set(key, m);
  return m;
}

// A hero hull for this class and seed, or null. `fit` is the procedural ship's bounding box,
// so guns, engines, turrets and the collision radius keep lining up.
export function heroHull(cls, seed, fit, hullHex, accentHex) {
  const list = hulls[cls];
  if (!list || !list.length || Q.lambert) return null;
  const h = list[(seed >>> 3) % list.length];
  const mesh = new THREE.Mesh(h.geometry, heroMaterial(h.material, hullHex, accentHex));
  const fs = fit.getSize(new THREE.Vector3());
  // match the procedural hull's length, but never let the model get much wider than it
  mesh.scale.setScalar(Math.min(fs.z / h.size.z, 1.15 * fs.x / h.size.x));
  fit.getCenter(mesh.position);
  mesh.userData.heroFile = h.file;
  return mesh;
}
