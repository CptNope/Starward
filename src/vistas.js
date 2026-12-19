import * as T from 'three';
import { weathered } from './strata.js';
import { landforms } from './landforms.js';
import { RNG } from './rng.js';
import { litMat } from './models.js';

// The Blender export uses local centimetres. Decode only this biome, including
// on Low and offline. Split self-lit facets from the rock for two draws at most.
export function buildVista(scene, env) {
  const p = env.surface.vista;
  if (!p) return;
  const [names, data] = landforms[env.biome.id];
  const stream = new DataView(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer);
  const colors = names.map(name => new T.Color('#'+name.slice(-6)));
  const layers = [{xyz:[],rgb:[]},{xyz:[],rgb:[]}];
  const firstFace = 2 + stream.getUint16(0,true)*6;
  for (let i=firstFace; i<stream.byteLength; i+=7) {
    const slot = stream.getUint8(i+6);
    const layer = layers[names[slot][0]==='!' ? 1 : 0];
    for (let k=0; k<6; k+=2) {
      const offset = 2+stream.getUint16(i+k,true)*6;
      for (let j=0; j<6; j+=2) layer.xyz.push(stream.getInt16(offset+j,true)/100);
      colors[slot].toArray(layer.rgb,layer.rgb.length);
    }
  }
  const root = new T.Group();
  root.name = env.biome.id+' landmark';
  root.position.set(p.x,env.height(p.x,p.z),p.z);
  root.rotation.y = p.yaw;
  // Follow the actual slope with low wedges of scree, embedded buttresses
  // and scattered fragments. Append to the lit batch and keep paths clear.
  const r = new RNG(env.planet.seed).fork('talus');
  const rock = new T.DodecahedronGeometry(1);
  const local = new T.Vector3();
  const frame = new T.Object3D();
  const tint = new T.Color(env.profile.stone);
  const positions = rock.attributes.position;
  for (let i=0; i<90; i++) {
    const a=i*2.4, close=i<18;
    const d=close ? r.range(3.1,4.12) : r.range(4.3,10.5);
    const scale=close ? r.range(.81,1.75) : r.range(.13,.92)*(11-d)/6;
    const x=Math.sin(a)*d, z=Math.cos(a)*d;
    const y=env.height(p.x+Math.sin(a+p.yaw)*d,p.z+Math.cos(a+p.yaw)*d);
    frame.position.set(x,y-root.position.y-.08*scale,z);
    frame.scale.set(scale*1.34,scale*(close?r.range(.8,1.94):.56),scale*.88);
    frame.rotation.set(r.range(-.21,.21),a,r.range(-.47,.47),'YXZ');
    frame.updateMatrix();
    const color=colors[r.int(0,2)].clone().lerp(tint,r.range(.1,.62));
    for (let j=0;j<positions.count;j++) {
      local.fromBufferAttribute(positions,j).applyMatrix4(frame.matrix);
      local.toArray(layers[0].xyz,layers[0].xyz.length);
      color.toArray(layers[0].rgb,layers[0].rgb.length);
    }
  }
  rock.dispose();
  layers.forEach(({xyz,rgb},i)=>{
    if (!xyz.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.computeVertexNormals();
    const material = i ? new T.MeshBasicMaterial({vertexColors:true}) :
      litMat({vertexColors:true,roughness:.81,metalness:.06});
    if (!i && !['jungle','toxic'].includes(env.biome.id)) weathered(material);
    root.add(new T.Mesh(geo,material));
  });
  scene.add(root);
}
