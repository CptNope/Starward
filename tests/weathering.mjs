import assert from 'node:assert/strict';
import * as T from 'three';
import { front, underRoof } from '../src/atmosphere.js';
import { outcrop } from '../src/outcrops.js';
import { BIOMES } from '../src/data.js';
import { PRESETS,Q } from '../src/quality.js';
import { campKit } from '../src/compound.js';

for (const seed of [0,1,173,-1027,0xffffffff]) {
  const values=Array.from({length:2400},(_,i)=>front(seed,i/10));
  assert(Math.min(...values)>=0 && Math.max(...values)<=1);
  assert(Math.max(...values)-Math.min(...values)>.9);
  for(const [i,v] of values.entries()){
    assert.equal(v,front(seed,i/10));
    if(i)assert(Math.abs(v-values[i-1])<.013);
  }
}
const roof=[{minX:1,maxX:6,minZ:-7,maxZ:3,bottom:4.2}];
assert(underRoof({x:3,y:1,z:-3},roof));
assert(!underRoof({x:3,y:5,z:-3},roof));
assert(!underRoof({x:7,y:1,z:-3},roof));

const initial = new Map();
for (const [tier,preset] of PRESETS.entries()) {
  Object.assign(Q,preset,{tier});
  for(const b of BIOMES) for(let i=0;i<3;i++) {
    const {geometry:g,material:m}=outcrop(b.id,i);
    const {position,normal,color}=g.attributes;
    for(const a of [position,normal,color])assert(a.array.every(Number.isFinite));
    assert.equal(position.count,color.count);
    assert(position.count/3<400);
    for(let j=0;j<normal.count;j+=3)
      assert(Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j))>.99);
    g.computeBoundingBox();
    assert(g.boundingBox.min.y<-.2 && g.boundingBox.max.y>.65);
    const key=b.id+i;
    if (!tier) initial.set(key,position.array);
    else assert.deepEqual(position.array,initial.get(key));
    assert.equal(!!m.isMeshLambertMaterial,!!preset.lambert);
    g.dispose();m.dispose();
  }
  const scene=new T.Scene(), camp=campKit(scene,{x:18,z:-27},0x0080ff);
  for(let i=0;i<5;i++)camp.bunker(18+22*Math.cos(i),-27+22*Math.sin(i),10,6,11,i);
  camp.finish();
  const kit=scene.getObjectByName('Raider compound');
  assert.equal(kit.children.length,2);
  for(const layer of kit.children) assert(layer.geometry.attributes.position.array.every(Number.isFinite));
}
console.log('PASS weather continuity, roofs, 24 rock meshes on three presets and two-batch camps');
