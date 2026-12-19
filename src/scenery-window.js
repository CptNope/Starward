import { Q } from './quality.js';

// Preserve every placement, including its collision footprint. Compact the
// GPU draw list only when crossing a cell or changing the quality preset.
// This is for static, uncoloured instances in world coordinates.
export function sceneryWindow(batches,origin,small=false) {
  const groups=batches.filter(b=>b.isInstancedMesh).map(mesh=>{
    const source=mesh.instanceMatrix.array.slice(0,16*mesh.count);
    mesh.frustumCulled=false;
    return {mesh,source};
  });
  let prevX,prevZ,tier;
  function update(pos) {
    const x=Math.round(pos.x/16)*16,z=Math.round(pos.z/16)*16;
    if(x===prevX && z===prevZ && tier===Q.tier) return;
    prevX=x;prevZ=z;tier=Q.tier;
    const radius=small?[92,135,190][tier]:Q.drawDist+84;
    for(const {mesh,source} of groups) {
      const target=mesh.instanceMatrix.array;
      let size=0;
      for(let i=0;i<source.length;i+=16) {
        if((source[i+12]-x)**2+(source[i+14]-z)**2>radius**2)continue;
        for(let k=0;k<16;k++) target[size++]=source[i+k];
      }
      mesh.count=size/16;
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(origin);
  return update;
}
