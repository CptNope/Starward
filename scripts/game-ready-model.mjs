// game-ready-model.mjs: turn a raw TRELLIS.2 GLB (or a rigged one) into a small game model.
//   node scripts/game-ready-model.mjs in.glb models/out.glb [--tris 3600] [--tex 1024] [--mr 512] [--forward +z|-z|+x|-x|degrees] [--face -z|+z] [--level 0.8] [--normal] [--keep-geometry]
// Needs: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp gl-matrix
// --keep-geometry is for rigged/animated models (auto_rig.py, rig_to_skeleton.py): it leaves the
// mesh, skin and pose alone and only compresses (WebP textures, resampled animation, meshopt).
// Welds and simplifies to about --tris triangles, centres the model, scales its longest side
// to 1 unit and turns it so the front points along --face (default -Z, three.js/Starward forward). The colour texture is
// resized to --tex and stored as WebP. Metal/roughness goes to --mr (0 drops it). The normal
// map is dropped unless --normal is given. Geometry gets meshopt compression.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, dedup, prune, textureCompress, meshopt, flatten, join, center, transformMesh, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { mat4, quat } from 'gl-matrix';

const [input, output, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : (rest[i + 1] ?? true); };
const targetTris = +opt('tris', 3600), texSize = +opt('tex', 1024), mrSize = +opt('mr', 512);
const forward = opt('forward', '+z'), keepNormal = rest.includes('--normal'), levelTo = +opt('level', 0.8), face = opt('face', '-z'), keepGeo = rest.includes('--keep-geometry');

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);
const root = doc.getRoot();
const triCount = () => root.listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0);

const before = triCount();
let bbox = null;
if (!keepGeo) {
await doc.transform(flatten(), join(), weld());
await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, targetTris / before), error: 0.01 }));

// orient (nose to -Z), centre, unit length
// --forward is where the nose points in the raw file: +z, -z, +x, -x, or an angle in degrees
// measured from +z towards +x (TRELLIS sometimes leaves a ship at a slant)
const noseDeg = { '+z': 0, '-z': 180, '+x': 90, '-x': -90 }[forward] ?? +forward;
const turn = (face === '+z' ? 0 : Math.PI) - noseDeg * Math.PI / 180;
for (const mesh of root.listMeshes()) {
  const m = mat4.fromQuat(mat4.create(), quat.setAxisAngle(quat.create(), [0, 1, 0], turn));
  transformMesh(mesh, m);
}
for (const node of root.listNodes()) { node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]); }
let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
for (const p of root.listMeshes().flatMap(m => m.listPrimitives())) {
  const a = p.getAttribute('POSITION'), v = [0, 0, 0];
  for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); } }
}
const c = min.map((v, k) => (v + max[k]) / 2), s = 1 / Math.max(...max.map((v, k) => v - min[k]));
const fit = mat4.create(); mat4.scale(fit, fit, [s, s, s]); mat4.translate(fit, fit, c.map(v => -v));
for (const mesh of root.listMeshes()) transformMesh(mesh, fit);
bbox = max.map((v, k) => +((v - min[k]) * s).toFixed(3));
} // keepGeo

// textures: TRELLIS tends to paint light hulls a dark grey, so lift the colour map until its
// bright end (90th percentile of painted texels) reaches --level (0 skips this)
for (const m of root.listMaterials()) {
  const t = m.getBaseColorTexture(); if (!t || !levelTo) continue;
  const { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const lum = []; for (let i = 0; i < data.length; i += 3 * 7) { const l = (data[i] + data[i + 1] + data[i + 2]) / 765; if (l > 0.03) lum.push(l); }
  lum.sort((a, b) => a - b); const p90 = lum[Math.floor(lum.length * 0.9)] || 1;
  const gain = Math.min(2.6, Math.max(1, levelTo / p90));
  t.setImage(await sharp(Buffer.from(t.getImage())).linear(gain, 0).png().toBuffer()).setMimeType('image/png');
  console.error(`level: p90 ${p90.toFixed(3)} gain ${gain.toFixed(2)}`);
}
// textures
for (const m of root.listMaterials()) {
  if (!keepNormal && m.getNormalTexture()) m.setNormalTexture(null);
  if (!mrSize && m.getMetallicRoughnessTexture()) m.setMetallicRoughnessTexture(null);
  m.setDoubleSided(false);
}
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor|emissive/, resize: [texSize, texSize], quality: 82 }),
  ...(mrSize ? [textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /metallicRoughness/, resize: [mrSize, mrSize], quality: 80 })] : []),
  ...(keepNormal ? [textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, resize: [texSize / 2, texSize / 2], quality: 85 })] : []),
  ...(root.listAnimations().length ? [resample()] : []),
  dedup(), prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(output, doc);
const size = (await import('fs')).statSync(output).size;
console.log(JSON.stringify({ input, output, trisBefore: before, trisAfter: triCount(), bytes: size, bbox }));
