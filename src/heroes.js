// Hero models: hand-picked GLB hulls made with the ComfyUI TRELLIS.2 pipeline (see docs/MODELS.md).
// They sit on top of the procedural ships: the seed still picks the variant, hull tone, faction
// accent, engines, guns and turrets, and every ship falls back to its procedural hull when a model
// isn't loaded, fails to load, or the Low preset is on. Models face -Z, are centred, and their
// longest side is 1 unit. Their teal accent paint is swapped for the faction colour in the shader.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Q } from './quality.js';

const sets = { hulls: {}, stations: {}, creatures: {}, characters: {} };  // set -> key (hull class, station kind) -> [{ geometry, material, size }]
const hulls = sets.hulls;
let ready = null;

export function loadHeroes(base = 'models/') {
  if (ready) return ready;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  ready = fetch(base + 'manifest.json').then(r => (r.ok ? r.json() : {})).then(man => Promise.all(
    Object.keys(sets).flatMap(set => Object.entries(man[set] || {}).flatMap(([key, files]) => files.map(f => loader.loadAsync(base + f).then((gltf) => {
      let mesh = null; gltf.scene.traverse(o => { if (!mesh && o.isMesh) mesh = o; });
      if (!mesh) return;
      mesh.geometry.computeBoundingBox(); mesh.geometry.userData.shared = true;
      (sets[set][key] ||= []).push({ geometry: mesh.geometry, material: mesh.material, size: mesh.geometry.boundingBox.getSize(new THREE.Vector3()), file: f });
    }).catch(e => console.warn('[heroes] skipped', f, e.message))))),
  )).catch(e => console.warn('[heroes] no hero models', e.message)).then(() => hulls);
  return ready;
}

export function heroCount() { return Object.values(sets).flatMap(Object.values).reduce((n, v) => n + v.length, 0); }

// One material per (model, hull tone, accent) so ships share programs and textures.
const matCache = new Map();
function heroMaterial(base, hullHex, accentHex) {
  hullHex &= 0xf0f0f0; // nearby hull tones share a material, so the cache stays small over a long session
  const key = base.uuid + hullHex + '/' + accentHex;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ map: base.map, metalnessMap: base.metalnessMap, roughnessMap: base.roughnessMap, metalness: 0.35, roughness: 1, aoMap: base.aoMap });
  const uHull = { value: new THREE.Color(hullHex) }, uTint = { value: new THREE.Color(accentHex) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHull = uHull; sh.uniforms.uTint = uTint;
    sh.fragmentShader = 'uniform vec3 uHull; uniform vec3 uTint; float vAccentF = 0.0; float vWarmF = 0.0; vec3 vWarmC = vec3(0.0);\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / (mx + 1e-4);
          // the concept art paints accents teal/cyan: green and blue well above red
          float acc = smoothstep(0.3, 0.55, sat) * smoothstep(0.02, 0.12, min(c.g, c.b) - c.r);
          vec3 hull = mix(c, c * uHull * 1.8, 0.5 * (1.0 - sat));
          diffuseColor.rgb = mix(hull, uTint * (0.35 + mx), acc);
          vAccentF = acc;
          // bright warm paint (lit windows) glows a little, so stations read at night like the procedural ones
          vWarmF = smoothstep(0.55, 0.8, mx) * smoothstep(0.12, 0.3, c.r - c.b) * step(c.b, c.g);
          vWarmC = c; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uTint * vAccentF * 0.55 + vWarmC * vWarmF * 0.9;');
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

// A hero station for this kind and seed, or null. Stations keep their axis on +Y; the model is
// scaled so its largest side matches the procedural station's, which keeps docking and collision
// radii as they were.
export function heroStation(kind, seed, fit, accentHex) {
  const list = sets.stations[kind];
  if (!list || !list.length || Q.lambert) return null;
  const h = list[(seed >>> 3) % list.length];
  const mesh = new THREE.Mesh(h.geometry, heroMaterial(h.material, 0x8e949c, accentHex));
  // match the procedural station along the model's own longest axis (a ring's width, a spire's height)
  const fs = fit.getSize(new THREE.Vector3()), ax = ['x', 'y', 'z'].reduce((a, b) => (h.size[b] > h.size[a] ? b : a));
  mesh.scale.setScalar(fs[ax] / h.size[ax]);
  fit.getCenter(mesh.position);
  mesh.userData.heroFile = h.file;
  return mesh;
}

// ---------- Rigged heroes (creatures, characters) ----------
// Creatures and characters are rigged with plain joints, and each rigid body part is a baked mesh
// under its joint. A hero model is fitted over the procedural body, every hero triangle goes to the
// nearest procedural part, and each joint gets one mesh of the triangles it won. The existing
// animation then drives the hero model, and the procedural part meshes are removed.
const _m4 = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Vector3(), _n3 = new THREE.Matrix3();
function triData(h) {
  if (h.tris) return h.tris;
  const g = h.geometry.index ? h.geometry.toNonIndexed() : h.geometry;
  // meshopt models store quantized (normalized integer) attributes: read them through the accessors
  const floats = (a, k) => { if (!a) return null; const out = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let c = 0; c < k; c++) out[i * k + c] = a.getComponent(i, c); return out; };
  const pos = floats(g.attributes.position, 3), n = pos.length / 9, cen = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) cen[t * 3 + k] = (pos[t * 9 + k] + pos[t * 9 + 3 + k] + pos[t * 9 + 6 + k]) / 3;
  h.tris = { pos, nrm: floats(g.attributes.normal, 3), uv: floats(g.attributes.uv, 2), cen, n };
  if (g !== h.geometry) g.dispose();
  return h.tris;
}
export function heroAvailable(set, key) { return !Q.lambert && !!(sets[set][key] && sets[set][key].length); }

// keep(o): true for meshes that stay procedural and win no triangles (a held gun).
// absorb(o): true for meshes that stay procedural and swallow the triangles nearest them, which
// are dropped (a species head that replaces the model's own head).
export function heroRig(set, key, seed, root, hullHex, accentHex, keep = () => false, absorb = null) {
  if (!heroAvailable(set, key)) return null;
  const list = sets[set][key], h = list[(seed >>> 3) % list.length], T = triData(h);
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const pieces = [], body = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.noBake || keep(o)) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (keep(p)) return;
    const drop = !!(absorb && absorb(o));
    o.geometry.computeBoundingBox();
    const toRoot = new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld);
    body.union(o.geometry.boundingBox.clone().applyMatrix4(toRoot)); // the fit includes absorbed parts: the model's head lands on the species head
    const bb = o.geometry.boundingBox, c = bb.getCenter(new THREE.Vector3());
    pieces.push({ o, drop, owner: o.parent, inv: toRoot.clone().invert(), bb, c, diag: bb.getSize(new THREE.Vector3()).length() || 1 });
  });
  if (!pieces.length) return null;
  // fit: centre on the procedural body; scale each axis to its size, kept within 25% of uniform
  const hs = h.size, bs = body.getSize(new THREE.Vector3()), hc = h.geometry.boundingBox.getCenter(new THREE.Vector3()), bc = body.getCenter(new THREE.Vector3());
  const uni = Math.cbrt((bs.x * bs.y * bs.z) / (hs.x * hs.y * hs.z));
  const sc = ['x', 'y', 'z'].map(a => Math.min(uni * 1.25, Math.max(uni * 0.8, bs[a] / hs[a])));
  const fit = new THREE.Matrix4().makeTranslation(bc.x, bc.y, bc.z).multiply(new THREE.Matrix4().makeScale(...sc)).multiply(new THREE.Matrix4().makeTranslation(-hc.x, -hc.y, -hc.z));
  // assign each triangle to the nearest part (distance to the part's box, ties by distance to its centre)
  const owner = new Int32Array(T.n);
  for (let t = 0; t < T.n; t++) {
    _c.set(T.cen[t * 3], T.cen[t * 3 + 1], T.cen[t * 3 + 2]).applyMatrix4(fit);
    let best = 0, bestS = Infinity;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i]; _v.copy(_c).applyMatrix4(p.inv);
      const s = p.bb.distanceToPoint(_v) + 1e-3 * _v.distanceTo(p.c) / p.diag;
      if (s < bestS) { bestS = s; best = i; }
    }
    owner[t] = best;
  }
  // one mesh per joint
  const byJoint = new Map();
  for (let t = 0; t < T.n; t++) { const pc = pieces[owner[t]]; if (pc.drop) continue; const j = pc.owner; if (!byJoint.has(j)) byJoint.set(j, []); byJoint.get(j).push(t); }
  const material = heroMaterial(h.material, hullHex, accentHex);
  for (const p of pieces) if (!p.drop) { p.o.parent.remove(p.o); p.o.geometry.dispose(); }
  for (const [j, tris] of byJoint) {
    const m = new THREE.Matrix4().copy(j.matrixWorld).invert().multiply(root.matrixWorld).multiply(fit);
    _n3.getNormalMatrix(m);
    const P = new Float32Array(tris.length * 9), N = T.nrm && new Float32Array(tris.length * 9), U = T.uv && new Float32Array(tris.length * 6);
    tris.forEach((t, k) => {
      for (let v = 0; v < 3; v++) {
        const s = t * 9 + v * 3, d = k * 9 + v * 3;
        _v.set(T.pos[s], T.pos[s + 1], T.pos[s + 2]).applyMatrix4(m); P[d] = _v.x; P[d + 1] = _v.y; P[d + 2] = _v.z;
        if (N) { _v.set(T.nrm[s], T.nrm[s + 1], T.nrm[s + 2]).applyMatrix3(_n3).normalize(); N[d] = _v.x; N[d + 1] = _v.y; N[d + 2] = _v.z; }
        if (U) { U[k * 6 + v * 2] = T.uv[t * 6 + v * 2]; U[k * 6 + v * 2 + 1] = T.uv[t * 6 + v * 2 + 1]; }
      }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (N) geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); else geo.computeVertexNormals();
    if (U) geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    const hm = new THREE.Mesh(geo, material); hm.userData.noBake = true; // a later bake() of this joint leaves it alone
    j.add(hm);
  }
  return h.file;
}
