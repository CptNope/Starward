import * as T from 'three';
import { Q } from './quality.js';

// Track the local player in the sun's coordinate system, snapping sideways
// motion to whole shadow texels. Keep the sky's unit vector independent of
// the light's world position as the captain moves around the landing zone.
export function surfaceLight(scene,env) {
  const {sun,dir}=env.sun;
  const {shadow,target}=sun;
  const right=new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP,dir).normalize();
  const up=new T.Vector3().crossVectors(dir,right);
  scene.add(target);
  shadow.bias=-.00023;
  shadow.normalBias=.055;
  shadow.intensity=.79;
  let tier=-1;
  function release() {
    sun.castShadow=false;
    shadow.dispose();
    shadow.map=null;
  }
  function prepare(renderer,camera) {
    if(tier!==Q.tier) {
      release();
      tier=Q.tier;
      if(tier) {
        const size=tier===2?2048:1024, extent=tier===2?65:43;
        shadow.mapSize.set(size,size);
        Object.assign(shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.5,far:232});
        shadow.camera.updateProjectionMatrix();
        sun.castShadow=true;
      }
    }
    renderer.shadowMap.enabled=!!tier;
    if (!tier) return;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const step=shadow.camera.right*2/shadow.mapSize.x;
    const snap=axis=>Math.round(camera.position.dot(axis)/step)*step;
    target.position.copy(dir).multiplyScalar(camera.position.dot(dir))
      .addScaledVector(right,snap(right)).addScaledVector(up,snap(up));
    sun.position.copy(target.position).addScaledVector(dir,116);
    // Streaming models and crew swaps can arrive on any frame. Tag lit
    // surfaces once, leaving overlays, gun view models and glow passes alone.
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh || mesh.receiveShadow || mesh.material.transparent ||
         !(mesh.material.isMeshStandardMaterial || mesh.material.isMeshLambertMaterial)) return;
      for(let p=mesh.parent;p;p=p.parent) if(p.isCamera) return;
      mesh.receiveShadow=true;
      // The height field and dense low vegetation only receive. Do not
      // submit thousands of distant clumps for a second full geometry pass.
      if(mesh.material.name.startsWith('Strata') || mesh.name==='Talus' ||
         mesh.name.endsWith(' understory') || mesh.userData.groundCover) return;
      mesh.castShadow=true;
    });
  }
  return {prepare,release};
}
