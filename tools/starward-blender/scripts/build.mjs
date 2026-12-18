// Run from Starward's project root. Keep compressed maps, vertex order and UV seams intact.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const wildlife = process.argv.includes('--wildlife');
const args = process.argv.slice(2).filter(s=>s!=='--wildlife');
const stage = resolve(args[0] || 'dist/animation');
const roles = JSON.parse(readFileSync('models/manifest.json'))[wildlife ? 'creatures' : 'characters'];
const names = args.length > 1 ? args.slice(1) : Object.keys(roles);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});
const models = new Map();
mkdirSync(stage, { recursive: true });
for (const name of names) {
  if (!Object.hasOwn(roles, name) || roles[name].length !== 1) throw Error('Expected one mesh for ' + name);
  if (!process.env.SAMPLE_BLEND && existsSync(resolve(stage, name + '.blend'))) throw Error('Choose a fresh output folder for ' + name);
  if (process.env.SAMPLE_BLEND && !existsSync(resolve(stage, name + '.blend'))) throw Error('No Blender file for ' + name);
  const file = roles[name][0];
  const doc = await io.read('models/' + file);
  const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0];
  const points = prim.getAttribute('POSITION'), uv = prim.getAttribute('TEXCOORD_0');
  const lo = points.getMinNormalized([]), hi = points.getMaxNormalized([]);
  const vertices = [], coords = [];
  for (let i = 0; i < points.getCount(); i++) {
    const [x,y,z] = points.getElement(i, []);
    const scale = 2.3 / (hi[1] - lo[1]);
    vertices.push([(x-(lo[0]+hi[0])/2)*scale, (y-lo[1])*scale, (z-(lo[2]+hi[2])/2)*scale]);
    coords.push(uv.getElement(i, []));
  }
  const data = { vertices, uv: coords, indices: Array.from(prim.getIndices().getArray()) };
  writeFileSync(resolve(stage, name + '.json'), JSON.stringify(data));
  writeFileSync(resolve(stage, name + '.webp'), prim.getMaterial().getBaseColorTexture().getImage());
  models.set(name, { doc, file, prim, vertices });
}

execFileSync(process.env.BLENDER || 'blender', [
  '-b', '--factory-startup', '--python-exit-code', '1', '-P',
  fileURLToPath(new URL('./rig.py',import.meta.url)), '--', stage, ...(wildlife ? ['--wildlife'] : []), ...names,
], { stdio:'inherit' });

for (const [name, {doc,file,prim,vertices}] of models) {
  const rig = JSON.parse(readFileSync(resolve(stage, name+'.rig.json')));
  const root = doc.getRoot(), mesh = root.listNodes().find(n=>n.getMesh());
  if (vertices.length !== rig.weights.length) throw Error('Vertex order changed for '+name);
  // Replace the previous bake, keeping the source mesh and PBR textures.
  for (const a of root.listAnimations()) {
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  for (const s of root.listSkins()) {
    for (const joint of s.listJoints()) joint.dispose();
    s.dispose();
  }
  mesh.setScale([1,1,1]).setName(name).setExtras(wildlife ? {plan:name} : {release:rig.release});
  prim.getAttribute('POSITION').setArray(new Float32Array(vertices.flat())).setNormalized(false);
  const attr = (type,array)=>doc.createAccessor().setBuffer(root.listBuffers()[0]).setType(type).setArray(array);
  const skin = doc.createSkin(wildlife ? 'Wildlife' : 'Crew');
  const nodes = {}, inverses = [];
  for (const [id,[parent,point]] of Object.entries(rig.bones)) {
    const origin = parent ? rig.bones[parent][1] : [0,0,0];
    const joint = nodes[id] = doc.createNode(id).setTranslation(point.map((x,i)=>x-origin[i]));
    (parent ? nodes[parent] : root.listScenes()[0]).addChild(joint);
    skin.addJoint(joint);
    inverses.push(1,0,0,0, 0,1,0,0, 0,0,1,0, -point[0],-point[1],-point[2],1);
  }
  const pivot = wildlife ? nodes.body : nodes.hips;
  skin.setSkeleton(pivot).setInverseBindMatrices(attr('MAT4',new Float32Array(inverses)));
  mesh.setSkin(skin);
  const indices = new Uint8Array(vertices.length*4), weights = new Uint8Array(indices.length);
  rig.weights.forEach((row,i)=>{
    let rest=255;
    row.sort((a,b)=>b[1]-a[1]).forEach(([index,w],j)=>{
      indices[4*i+j]=index;
      if (j) rest -= weights[4*i+j]=Math.round(255*w);
    });
    weights[4*i]=rest;
  });
  prim.setAttribute('JOINTS_0',attr('VEC4',indices));
  prim.setAttribute('WEIGHTS_0',attr('VEC4',weights).setNormalized(true));
  for (const [clip,{step,keys}] of Object.entries(rig.clips)) {
    const anim=doc.createAnimation(clip);
    const times=attr('SCALAR',Float32Array.from(keys.spine || keys.body,(_,i)=>i*step/30));
    for (const [id,values] of Object.entries(keys)) {
      const pos=id==='position';
      const output=attr(pos?'VEC3':'VEC4',new Float32Array(values.flat()));
      const sampler=doc.createAnimationSampler().setInput(times).setOutput(output);
      const channel=doc.createAnimationChannel().setSampler(sampler)
        .setTargetNode(pos?pivot:nodes[id]).setTargetPath(pos?'translation':'rotation');
      anim.addSampler(sampler).addChannel(channel);
    }
  }
  for (const acc of root.listAccessors()) if (acc.listParents().length===1) acc.dispose();
  const dest = resolve(stage,file);
  await io.write(dest,doc);
  const check = (await io.read(dest)).getRoot();
  const actions = wildlife ? (name==='flyer' ? 8 : 7) : 33;
  if (check.listSkins()[0].listJoints().length!==Object.keys(nodes).length || check.listAnimations().length!==actions)
    throw Error('Rig readback failed for '+name);
  console.log('Checked',file);
}
