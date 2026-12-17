// rigToJoints.js: skin a static model (e.g. a TRELLIS.2 GLB) onto a procedural three.js rig made
// of plain joint Groups, so the game's existing animation drives it. Starward uses this for its
// creatures and characters (src/heroes.js).
//
//   import { skinToJoints } from './rigToJoints.js';
//   const mesh = skinToJoints(creatureRoot, gltfMesh.geometry, gltfMesh.material, { keep: o => o === gun });
//
// root: the procedural model, built and posed at rest. Every Mesh under it is a rigid body part,
// parented to the joint that moves it. The model is fitted over those parts (centred, each axis
// scaled to the parts' size within 25% of uniform), each vertex is weighted to the nearest part's
// joint (blended with the next joint near the seams), a Bone rides on every joint, and the parts are
// removed. Options:
//   keep(o)    true for meshes that stay as they are and win no vertices (a held gun)
//   absorb(o)  true for meshes that stay and swallow the triangles nearest them, which are dropped
//              (a species head that replaces the model's own head)
//   blend      how far (fraction of the body's size) the seam blend reaches, default 0.12
// The model should face the same way as the rig (three.js: -Z) and stand in a similar pose.
import * as THREE from 'three';

const _v = new THREE.Vector3(), _c = new THREE.Vector3();

export function skinToJoints(root, geometry, material, { keep = () => false, absorb = null, blend: blendFrac = 0.12 } = {}) {
  geometry.computeBoundingBox();
  const h = { geometry, size: geometry.boundingBox.getSize(new THREE.Vector3()) };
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
  // skin it: each vertex is weighted to its nearest joint, blended with the next-nearest joint
  // near the seams, so the surface bends at hips and shoulders instead of tearing
  const joints = [...new Set(pieces.map(p => p.owner))], jIndex = new Map(joints.map((j, i) => [j, i]));
  const G = h.geometry, PA = G.attributes.position, NA = G.attributes.normal, UA = G.attributes.uv, nV = PA.count;
  const nfit = new THREE.Matrix3().getNormalMatrix(fit), blend = blendFrac * bs.length();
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
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.userData.noBake = true;
  root.add(mesh); root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
  return mesh;
}
