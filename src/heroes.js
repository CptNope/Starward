// Hero models: hand-picked GLB hulls made with the ComfyUI TRELLIS.2 pipeline (see docs/MODELS.md).
// They sit on top of the procedural ships: the seed still picks the variant, hull tone, faction
// accent, engines, guns and turrets, and every ship falls back to its procedural hull when a model
// isn't loaded, fails to load, or the Low preset is on. Models face -Z, are centred, and their
// longest side is 1 unit. Their teal accent paint is swapped for the faction colour in the shader.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { combatClips } from './combat.js';
import { animator, clips, lifeClips, traversalClips } from './motion.js';
import { wildlifeClips, wildAnimator } from './wildlife.js';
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
      const animal = set === 'creatures' && mesh.isSkinnedMesh;
      if (animal && (!mesh.skeleton.getBoneByName('body') ||
          !wildlifeClips(key).every(name=>gltf.animations.some(a=>a.name===name))))
        throw Error('Incomplete wildlife rig');
      const animated = set === 'characters' && mesh.isSkinnedMesh;
      if (animated && (![...clips,...combatClips,...lifeClips,...traversalClips].every(k => gltf.animations.some(a => a.name === k)) ||
          !['hips','spine','head','hipL','hipR','kneeL','kneeR','bootL','bootR','shL','shR','elL','elR','handL','handR']
            .every(k => mesh.skeleton.getBoneByName(k)))) throw Error('Incomplete crew rig');
      (sets[set][key] ||= []).push({ rig: animated || animal ? gltf : null, geometry: mesh.geometry, material: mesh.material, size: mesh.geometry.boundingBox.getSize(new THREE.Vector3()), file: f });
    }).catch(e => console.warn('[heroes] skipped', f, e.message))))),
  )).catch(e => console.warn('[heroes] no hero models', e.message)).then(() => hulls);
  return ready;
}

export function heroCount() { return Object.values(sets).flatMap(Object.values).reduce((n, v) => n + v.length, 0); }

// One material per (model, hull tone, accent) so ships share programs and textures.
const matCache = new Map();
function heroMaterial(base, hullHex, accentHex, painted = false, specialist = false, hull = false) {
  if (!painted) hullHex &= 0xf0f0f0; // nearby hull tones share a material, so the cache stays small over a long session
  const key = base.uuid + hullHex + '/' + accentHex + '/' + painted + '/' + specialist + '/' + hull;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ map: base.map, metalnessMap: base.metalnessMap, roughnessMap: base.roughnessMap, metalness: 0.35, roughness: 1, aoMap: base.aoMap });
  const uHull = { value: new THREE.Color(hullHex) }, uTint = { value: new THREE.Color(accentHex) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSpecialist = { value: specialist ? 1 : 0 };
    sh.uniforms.uShip = { value: hull ? 1 : 0 };
    sh.uniforms.uPaint = { value: painted ? 1 : 0 };
    sh.uniforms.uHull = uHull; sh.uniforms.uTint = uTint;
    sh.fragmentShader = 'uniform float uSpecialist; uniform float uShip; uniform float uPaint; uniform vec3 uHull; uniform vec3 uTint; float vAccentF = 0.0; float vWarmF = 0.0; vec3 vWarmC = vec3(0.0);\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / (mx + 1e-4);
          // the concept art paints accents teal/cyan: green and blue well above red
          float acc = smoothstep(0.3, 0.55, sat) * smoothstep(0.02, 0.12, min(c.g, c.b) - c.r);
          vec3 hull = mix(c, c * uHull * 1.8, 0.5 * (1.0 - sat));
          // Preserve panel shading, bright windows and the separate trim mask.
          vec3 coat = uHull * (0.08 + mx * 1.55);
          hull = mix(hull, coat, uPaint * 0.94 * (1.0 - smoothstep(0.45, 0.95, sat)));
          // Lift shadow detail in field uniforms without changing faction hulls.
          if (uSpecialist > 0.5) {
            hull = pow(c, vec3(0.69));
            acc *= smoothstep(0.68, 0.91, sat);
          }
          diffuseColor.rgb = mix(hull, uTint * (0.35 + mx), acc);
          vAccentF = acc;
          // bright warm paint (lit windows) glows a little, so stations read at night like the procedural ones
          vWarmF = smoothstep(0.55, 0.8, mx) * smoothstep(0.12, 0.3, c.r - c.b) * step(c.b, c.g);
          vWarmC = c; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uTint * vAccentF * 0.55 + vWarmC * vWarmF * 0.9;\n' +
        // Reflected light on ship panels preserves their colour on
        // the dark side of a planet. Station and crew materials are shared.
        '  if (uShip > 0.5) { float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.); totalEmissiveRadiance+=diffuseColor.rgb*.34+vec3(.11,.21,.32)*edge; }');
  };
  m.customProgramCacheKey = () => 'starward-hero';
  m.userData.shared = true;
  matCache.set(key, m);
  return m;
}

// A hero hull for this class and seed, or null. `fit` is the procedural ship's bounding box,
// so guns, engines, turrets and the collision radius keep lining up.
export function heroHull(cls, seed, fit, hullHex, accentHex, painted = false) {
  const list = hulls[cls];
  if (!list || !list.length || Q.lambert) return null;
  const h = list[(seed >>> 3) % list.length];
  const mesh = new THREE.Mesh(h.geometry, heroMaterial(h.material, hullHex, accentHex, painted, false, true));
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

// Every actor owns its bones and clip clock. The vertex buffers, maps and
// animation tracks stay shared. Legacy static characters still use heroRig.
export function heroCharacter(key, seed, root, u, outfit, accent) {
  if (!heroAvailable('characters', key)) return false;
  const list = sets.characters[key], h = list[(seed >>> 3) % list.length];
  if (!h.rig) return false;
  const model = clone(h.rig.scene);
  const body = model.getObjectByProperty('isSkinnedMesh', true);
  body.material = heroMaterial(h.material, outfit, accent, false, key === 'medic' || key === 'ranger');
  body.frustumCulled = false;
  model.scale.setScalar(u.height / 2.3);
  root.add(model);
  for (const bone of body.skeleton.bones) u[bone.name] = bone;
  u.hero = h.file;
  u.release = body.userData.release || 0;
  u.motion = animator(model, h.rig.animations);
  return true;
}

// One independent skeleton per animal. Keep the procedural height/radius
// for combat and use uniform scaling to preserve the authored proportions.
export function heroCreature(root, u, seed, color, accent) {
  if (!heroAvailable('creatures',u.plan)) return false;
  const list = sets.creatures[u.plan], h = list[(seed>>>3)%list.length];
  if (!h.rig) return false;
  const model = clone(h.rig.scene);
  const mesh = model.getObjectByProperty('isSkinnedMesh',true);
  const height = u.plan==='flyer' ? .48 : u.plan==='floater' ? .68 : 1;
  model.scale.setScalar(u.height*height/2.3);
  mesh.material = heroMaterial(h.material,color,accent);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,1.4,0),Math.max(5,h.size.length()));
  root.add(model);
  u.wild = wildAnimator(model,h.rig.animations);
  u.body = mesh.skeleton.getBoneByName('body');
  u.hero = h.file;
  return true;
}

// ---------- Rigged heroes (creatures, characters) ----------
// Creatures and characters are rigged with plain joints, and each rigid body part is a mesh under
// its joint. A hero model is fitted over the procedural body and skinned to it: every joint gets a
// bone, every vertex is weighted to the nearest part's joint (blended with the next joint near the
// seams), and the procedural part meshes are removed. The existing animation then drives the model.
const _v = new THREE.Vector3(), _c = new THREE.Vector3();
export function heroAvailable(set, key) { return !Q.lambert && !!(sets[set][key] && sets[set][key].length); }

// keep(o): true for meshes that stay procedural and win no triangles (a held gun).
// absorb(o): true for meshes that stay procedural and swallow the triangles nearest them, which
// are dropped (a species head that replaces the model's own head).
export function heroRig(set, key, seed, root, hullHex, accentHex, keep = () => false, absorb = null) {
  if (!heroAvailable(set, key)) return null;
  const list = sets[set][key], h = list[(seed >>> 3) % list.length];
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
  if (key === 'ranger' || key === 'medic') sc[1] = bs.y / hs.y;
  const fit = new THREE.Matrix4().makeTranslation(bc.x, bc.y, bc.z).multiply(new THREE.Matrix4().makeScale(...sc)).multiply(new THREE.Matrix4().makeTranslation(-hc.x, -hc.y, -hc.z));
  // skin it: each vertex is weighted to its nearest joint, blended with the next-nearest joint
  // near the seams, so the surface bends at hips and shoulders instead of tearing
  const joints = [...new Set(pieces.map(p => p.owner))], jIndex = new Map(joints.map((j, i) => [j, i]));
  const G = h.geometry, PA = G.attributes.position, NA = G.attributes.normal, UA = G.attributes.uv, nV = PA.count;
  const nfit = new THREE.Matrix3().getNormalMatrix(fit), blend = 0.12 * bs.length();
  const P = new Float32Array(nV * 3), N = NA ? new Float32Array(nV * 3) : null, U = UA ? new Float32Array(nV * 2) : null;
  const SI = new Uint16Array(nV * 4), SW = new Float32Array(nV * 4), dropV = new Uint8Array(nV), best = new Float32Array(joints.length);
  for (let v = 0; v < nV; v++) {
    _c.set(PA.getX(v), PA.getY(v), PA.getZ(v)).applyMatrix4(fit); P[v * 3] = _c.x; P[v * 3 + 1] = _c.y; P[v * 3 + 2] = _c.z;
    if (N) { _v.set(NA.getX(v), NA.getY(v), NA.getZ(v)).applyMatrix3(nfit).normalize(); N[v * 3] = _v.x; N[v * 3 + 1] = _v.y; N[v * 3 + 2] = _v.z; }
    if (U) { U[v * 2] = UA.getX(v); U[v * 2 + 1] = UA.getY(v); }
    best.fill(Infinity); let bp = 0, bs1 = Infinity;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i]; _v.copy(_c).applyMatrix4(p.inv);
      const sc = p.bb.distanceToPoint(_v) + 1e-3 * _v.distanceTo(p.c) / p.diag, ji = jIndex.get(p.owner);
      if (sc < best[ji]) best[ji] = sc;
      if (sc < bs1) { bs1 = sc; bp = i; }
    }
    if (pieces[bp].drop) dropV[v] = 1;
    const j1 = jIndex.get(pieces[bp].owner); let j2 = j1, s2 = Infinity;
    for (let k = 0; k < joints.length; k++) if (k !== j1 && best[k] < s2) { s2 = best[k]; j2 = k; }
    const t = (s2 - bs1) / blend, w2 = t < 1 ? 0.5 * (1 - t) : 0;
    SI[v * 4] = j1; SI[v * 4 + 1] = j2; SW[v * 4] = 1 - w2; SW[v * 4 + 1] = w2;
  }
  // drop the triangles an absorbing part won (most of their corners)
  const src = G.index ? G.index.array : Uint32Array.from({ length: nV }, (_, k) => k), keepTri = [];
  for (let t = 0; t < src.length; t += 3) if (dropV[src[t]] + dropV[src[t + 1]] + dropV[src[t + 2]] < 2) keepTri.push(src[t], src[t + 1], src[t + 2]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  if (N) geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); else geo.computeVertexNormals();
  if (U) geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  geo.setIndex(nV > 65535 ? new THREE.Uint32BufferAttribute(keepTri, 1) : new THREE.Uint16BufferAttribute(keepTri, 1));
  geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.3; // room for the pose to move
  for (const p of pieces) if (!p.drop) { p.o.parent.remove(p.o); p.o.geometry.dispose(); }
  // one bone per joint, riding on the joint, so the existing animation drives the skin
  const bones = joints.map((j) => { const b = new THREE.Bone(); b.userData.heroBone = true; j.add(b); return b; });
  const mesh = new THREE.SkinnedMesh(geo, heroMaterial(h.material, hullHex, accentHex, false, key === 'medic' || key === 'ranger'));
  mesh.userData.noBake = true; // a later bake() leaves it alone
  root.add(mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  return h.file;
}
