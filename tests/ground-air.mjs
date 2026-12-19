import assert from 'node:assert/strict';
import { groundAir } from '../src/ground-air.js';
import { ECOLOGY } from '../src/ecology.js';
import { Q, PRESETS } from '../src/quality.js';
import { Vector3 } from 'three';

for (const [id,profile] of Object.entries(ECOLOGY)) {
  const env={planet:{seed:147},profile,biome:{id,water:id==='ocean'},waterY:0,
    height:(x,z)=>8*Math.sin(x/26)+3*Math.cos(z/13),sun:{dir:new Vector3(1,1,1).normalize()}};
  let anchors;
  for (const [tier,preset] of PRESETS.entries()) {
    Object.assign(Q,preset,{tier});
    const clock={value:0},gust={value:.75};
    const layer=groundAir(env,clock,gust);
    const {geometry:g,material:m}=layer.mesh;
    const a=g.attributes.anchor;
    assert(a.count>0 && a.count===g.instanceCount && a.count===g.attributes.variation.count);
    if (tier) assert.deepEqual(a.array,anchors);
    else anchors=a.array;
    for(let i=0;i<a.count;i++){
      const y=env.height(a.getX(i),a.getZ(i));
      if(env.biome.water) assert(Math.abs(y)<3.401);
      assert(Math.abs(a.getY(i)-(env.biome.water?Math.max(0,y):y))<.001);
    }
    assert.equal(m.uniforms.clock,clock);
    assert.equal(m.uniforms.gust,gust);
    layer.update(102);
    assert(m.uniforms.reach.value<102);
    let disposed=false;
    m.uniforms.floorMap.value.addEventListener('dispose',()=>disposed=true);
    m.dispose();g.dispose();
    assert(disposed);
  }
}
console.log('PASS terrain placement, seeded weather, shoreline, fog limits and disposal on all presets');
