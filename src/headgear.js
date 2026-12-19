import * as THREE from 'three';
import { Flight, Combat, Exo, Vanguard } from './heads-data.js';
import { portraitFace, openCollar } from './portrait-face.js';
import { performance } from './expression.js';
import { fitKit, placement } from './kit.js';
import { Q } from './quality.js';
import { TIERS } from './data.js';

const shells={
  'Flight Suit':[Flight,0xa1c9e2,0x62ecff],
  'Combat Armor':[Combat,0x727e91,0xff8057],
  'Exo-Rig':[Exo,0xf4a73d,0x8affcc],
  'Vanguard Plate':[Vanguard,0xc9c5dc,0xe7b6ff],
};

export const helmets=Object.keys(shells);

// Index the static field version once per actor. Preserve the painted
// vertex colours and mirrored hair, with one draw each for head and collar.
function flatten(root) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(), pos=[], rgb=[], indices=[];
  const point=new THREE.Vector3(), color=new THREE.Color();
  root.traverse(o=>{
    if (!o.isMesh) return;
    const matrix=inverse.clone().multiply(o.matrixWorld), flip=matrix.determinant()<0;
    const {position:p,color:tint}=o.geometry.attributes, offset=pos.length/3;
    for (let j=0;j<p.count;j++) {
      point.fromBufferAttribute(p,j).applyMatrix4(matrix);
      pos.push(point.x,point.y,point.z);
      if (tint) color.fromBufferAttribute(tint,j);
      else color.copy(o.material.color);
      rgb.push(color.r,color.g,color.b);
    }
    const index=o.geometry.index.array;
    for (let j=0;j<index.length;j+=3) indices.push(offset+index[j],
      offset+index[j+(flip?2:1)],offset+index[j+(flip?1:2)]);
    o.geometry.dispose();
    o.material.dispose();
  });
  root.clear();
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  root.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,side:THREE.DoubleSide})));
}

// Blender fittings are stored as a half shell with per-triangle palette
// indices. The trim at the rear stays visible from the follow camera.
function fittings(data,metal,light) {
  const palette=[0x172333,metal,light,0x34788c].map(c=>new THREE.Color(c));
  const points=[], colors=[];
  for (const side of [-1,1]) {
    for (let i=0;i<data.faces.length;i+=4) {
      const color=palette[data.faces[i+3]];
      for (const n of side<0?[2,1,0]:[0,1,2]) {
        const j=3*data.faces[i+n];
        points.push(side*data.points[j]*.001,data.points[j+1]*.001,data.points[j+2]*.001);
        colors.push(color.r,color.g,color.b);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.31}));
}

export function syncHelmet(actor,suit) {
  const state=actor.userData.appearance;
  if (!state) return;
  const type=suit && (Object.hasOwn(shells,suit.base) ? suit.base : helmets[0]);
  const key=type ? [type,suit.tier,Q.lambert].join('/') : '';
  if (state.key===key) return;
  state.key=key;
  const old=state.helmet;
  if (old) {
    old.userData.retired=true;
    old.removeFromParent();
    old.traverse(o=>{
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material && !o.material.userData.shared) o.material.dispose();
    });
    state.helmet=null;
  }
  state.head.visible=!type;
  if (!type) return;
  const [data,metal,light]=shells[type];
  const grade=TIERS[suit.tier]?.color || '#d1dfed';
  const shell=state.helmet=new THREE.Group();
  shell.name='helmet-'+type;
  shell.userData.helmet=true;
  state.mount.add(shell);
  shell.position.set(0,.211,-.042);
  shell.scale.set(.246,.239,.277);
  shell.add(fittings(data,metal,light));
  const simple=new THREE.Group();
  const visor=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),
    new THREE.MeshStandardMaterial({color:0x13354a,metalness:.45,roughness:.25}));
  visor.scale.set(.845,.59,.76);
  visor.position.set(0,.034,-.347);
  simple.add(visor,new THREE.Mesh(new THREE.SphereGeometry(.946,16,12),new THREE.MeshStandardMaterial({color:metal})));
  function panel(parent,color,x,y,z,w,h,d) {
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color}));
    part.position.set(x,y,z);
    parent.add(part);
  }
  panel(simple,light,0,.255,-1.055,1.04,.045,.064);
  panel(shell,0x1b2434,0,-.14,.973,.816,.268,.115);
  panel(shell,light,0,-.08,1.035,.643,.046,.028);
  for (let j=0;j<=(suit.tier||0);j++) panel(shell,grade,(j-(suit.tier||0)/2)*.089,-.198,1.037,.055,.059,.02);
  shell.add(simple);
  fitKit(shell,'helmet',[placement(0,-1,0,2,2,2,Math.PI)],simple);
}

export function fieldHead(actor,sp,seed,traits,suit,look) {
  const face=portraitFace(actor,sp,seed,true,look);
  face.animate(performance({traits}),[0,1,0,0],0,0,0);
  const {head,collar,mount,id}=face;
  flatten(head);
  flatten(collar);
  head.name='field-head';
  actor.userData.appearance={head,collar,mount,id};
  syncHelmet(actor,suit);
}

export function rebindHead(actor) {
  const u=actor.userData, face=u.appearance;
  if (!face) return;
  openCollar(actor);
  u.head.add(face.mount);
  face.mount.scale.setScalar(1);
  u.spine.add(face.collar);
  face.collar.position.copy(u.head.position);
  face.collar.scale.setScalar(1);
}
