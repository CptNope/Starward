import * as THREE from 'three';
import { identity, sculpt } from './head-sculpt.js';
import { finishHead, sweep } from './head-style.js';

// Cache the clipped bind mesh per suit. Never change the original buffers
// or the material, skeleton or animation tracks shared by other actors.
const suits=new WeakMap();
export function openCollar(body) {
  const suit=body.getObjectByProperty('isSkinnedMesh',true);
  if (!suit) return;
  const source=suit.geometry;
  if (source.userData.openCollar) return;
  if (suits.has(source)) { suit.geometry=suits.get(source); return; }
  const geo=source.clone(), pos=geo.attributes.position, index=geo.index.array;
  geo.userData={shared:true,openCollar:true};
  // Tuck the cut edge inside the collar. Use the rest pose, so this
  // never depends on which frame of Talk is being sampled.
  const z0=body.userData.hips.position.z;
  const triangles=[];
  const pilot=body.userData.role==='pilot';
  const shoulder=x=>THREE.MathUtils.smoothstep(Math.abs(x),pilot ? .234 : .17,.33);
  const cut=i=>1.828+(pilot ? .015 : .14)*shoulder(pos.getX(i));
  for (let i=0;i<index.length;i+=3) {
    const a=index[i], b=index[i+1], c=index[i+2];
    if (pos.getY(a)<cut(a) || pos.getY(b)<cut(b) || pos.getY(c)<cut(c)) triangles.push(a,b,c);
  }
  for (let i=0;i<pos.count;i++) {
    const y=pos.getY(i);
    if (y<1.754) continue;
    const x=pos.getX(i), z=pos.getZ(i)-z0;
    const blend=1-shoulder(x);
    const r=Math.hypot(x,z);
    const k=blend*THREE.MathUtils.smoothstep(y,1.754,1.828);
    const scale=1-k*Math.max(0,1-.152/Math.max(.001,r));
    pos.setXYZ(i,x*scale,Math.min(y,cut(i)),z0+z*scale);
  }
  geo.setIndex(triangles);
  suits.set(source,geo);
  suit.geometry=geo;
}

function surface(rows,cols,wrap=false) {
  const geo=new THREE.BufferGeometry(), indices=[];
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rows*cols*3),3));
  for (let j=0;j<rows-1;j++) for (let i=0;i<cols-(wrap?0:1);i++) {
    const a=j*cols+i, b=j*cols+(i+1)%cols;
    indices.push(a,a+cols,b,b,a+cols,b+cols);
  }
  geo.setIndex(indices);
  return geo;
}

// Layers across a curved lip line. Keep a dark seam between the lips at
// rest. Teeth recede on rounded vowels and never appear through a seal.
function mouth(root,skin,depth) {
  const geo=surface(6,17);
  const colors=[skin.clone().multiplyScalar(.55),0x632e39,0xffefdf,0x200e22,0x9c4050,skin.clone().multiplyScalar(.8)];
  const rgb=[];
  for (const color of colors) for (let i=0;i<17;i++) rgb.push(...new THREE.Color(color).toArray());
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  const lips=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  lips.frustumCulled=false;
  root.add(lips);
  return ([jaw,width,round,teeth],smile) => {
    const p=geo.attributes.position;
    for (let i=0;i<17;i++) {
      const t=i/8-1, arc=1-t*t;
      const x=t*(.344*width+.056*smile);
      const y=-.485+smile*(.087*t*t-.018);
      const top=y+arc*(.01+.062*jaw);
      const bottom=y-arc*(.017+.185*jaw);
      const z=Math.min(depth(x,y),depth(x,y-.104))-.032-.047*round*arc;
      const point=(j,h,d)=>p.setXYZ(j*17+i,x,h,z+d*arc);
      point(0,top+.042*arc,.02);
      point(1,top,0);
      point(2,top-.075*arc*jaw*teeth,-.002);
      point(3,top-.076*arc*jaw*teeth,-.002);
      point(4,bottom,0);
      point(5,bottom-.05*arc,.012);
    }
    p.needsUpdate=true;
  };
}

export function portraitFace(body,sp,seed,coarse=false,look) {
  openCollar(body);
  const u=body.userData, id=identity(sp,seed,look);
  const {human,skin,hair,iris}=id;
  const shadow=skin.clone().multiplyScalar(.241);
  const mount=new THREE.Group(), head=new THREE.Group();
  u.head.add(mount);
  mount.scale.setScalar(u.motion?1:u.height/2.3);
  mount.add(head);
  const wide={dome:1.08,flat:1.18,long:.91}[sp.head] || 1;
  const tall={dome:1.1,flat:.84,long:1.15}[sp.head] || 1;
  head.position.set(0,.238+.128*(tall-1),-.05);
  head.scale.set(.186*wide,.186*tall,.197);
  const shade=skin.clone().multiplyScalar(.62);
  const ink=0x101324, gear=0x233447, light=0x76f3e6;
  function mesh(parent,geometry,color,x,y,z,glow=false) {
    const material=glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.79});
    const m=new THREE.Mesh(geometry,material);
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  function oval(parent,color,x,y,z,w,h,d,glow=false) {
    const m=mesh(parent,new THREE.SphereGeometry(1,coarse?8:24,coarse?6:16),color,x,y,z,glow);
    m.scale.set(w,h,d);
    return m;
  }
  const collar=new THREE.Group();
  u.spine.add(collar);
  collar.position.copy(u.head.position);
  collar.scale.copy(mount.scale);
  const pilot=u.hero==='character-pilot.glb';
  const neck=u.motion ? (pilot ? .236 : .205) : .18;
  const base=pilot ? -.165 : -.125;
  function band(color,y,top,bottom,h,lit=false) {
    mesh(collar,new THREE.CylinderGeometry(top,bottom,h,32),color,0,y,0,lit);
  }
  band(shade,.01,.108,.13,.26);
  band(ink,base+.025,neck*1.12,neck*1.11,.072);
  band(gear,base*.5,neck*.955,neck*1.16,-base);
  band(0x516779,base+.016,neck*1.14,neck*1.18,.023);
  band(ink,-.022,neck,neck*1.055,.044);
  band(light,-.023,neck*1.04,neck*1.053,.008,true);
  band(gear,.002,neck*.9,neck,.018);
  if (['merchant','smuggler','engineer'].includes(u.role)) {
    const inset=mesh(collar,new THREE.BoxGeometry(.106,.144,.052),ink,0,-.128,-.186);
    inset.rotation.x=.28;
  }
  // The clasp follows the chest while the jaw moves independently.
  const clasp=mesh(collar,new THREE.BoxGeometry(.115,.096,.033),gear,0,-.062,-neck*1.075);
  clasp.rotation.x=.28;
  for (const x of [-.028,0,.028]) mesh(clasp,new THREE.BoxGeometry(.014,.036,.007),light,x,0,-.018,true);
  const sculpted=sculpt(sp,id,coarse);
  const {geo,depth}=sculpted;
  const hull=mesh(head,geo,0xffffff,0,0,0);
  hull.material.vertexColors=true;
  const lips=mouth(head,skin,depth);
  const eyes=[];
  function eye(x,y,size) {
    const side=Math.sign(x), paired=sp.eyes===4 && y<.2;
    const socket=new THREE.Group(), blink=new THREE.Group();
    socket.position.set(x,y,depth(x,y)-.025);
    socket.rotation.y=-x*.94;
    socket.scale.setScalar(size);
    socket.add(blink);
    head.add(socket);
    const white=oval(blink,human?0xfff3df:0x201e36,0,0,-.014,.222,.123,.068);
    const pos=white.geometry.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const a=pos.getX(i);
      pos.setY(i,pos.getY(i)*(1-.42*a*a)+a*.18*side);
    }
    white.geometry.computeVertexNormals();
    const pupil=oval(blink,ink,0,0,-.074,.099,.116,.026);
    oval(pupil,iris,0,-.014,-.56,.874,.909,.72,!human);
    oval(pupil,ink,0,.042,-1.09,human ? .589 : .312,.655,.412);
    oval(pupil,0xffffff,.412,.419,-1.39,.205,.171,.213,true);
    if (!coarse) oval(pupil,0xc7effc,-.309,-.341,-1.423,.113,.09,.129,true);
    const s=side || 1;
    const upper=[[-.222*s,-.023,-.049],[-.104*s,.099,-.07],[.067*s,.124,-.068],[.196*s,.071,-.057],[.254*s,.058,-.046]];
    sweep(blink,ink,upper,human ? .021 : .024,.02,.07,coarse?5:14);
    sweep(blink,shadow,[[-.219*s,-.027,-.039],[-.112*s,-.098,-.057],[.051*s,-.117,-.061],[.211*s,.024,-.04]],.012,.019,.15,coarse?5:12);
    const browColor=human ? new THREE.Color(hair).multiplyScalar(.62) : shadow;
    const brow=sweep(socket,browColor,[[-.216*s,0,-.128],[-.074*s,.031,-.113],[.066*s,.05,-.105],[.233*s,-.032,-.066]],
      (paired ? .027 : .043)*id.arch,.039,.14);
    eyes.push({blink,pupil,brow,paired,side});
  }
  if (sp.eyes===1) eye(0,.09,1.68);
  else {
    for (const s of [-1,1]) eye(s*.37,.045,human ? .954 : 1.088);
    if (sp.eyes===3) eye(0,.48,.769);
    if (sp.eyes===4) for (const s of [-1,1]) eye(s*.315,.556,.74);
  }
  finishHead(head,sp,id,seed,depth,oval,coarse);
  // Matched communications earpieces.
  for (const side of [-1,1]) for (const [x,radius,color] of [[.986,.28,gear],[1.065,.217,ink],[1.117,.131,light]]) {
    mesh(head,new THREE.CylinderGeometry(radius,radius,.092,10),color,side*x,-.105,.073,color===light).rotation.z=Math.PI/2;
  }

  function animate(p,pose,beat,t,movement) {
    lips(pose,p.smile);
    sculpted.open(pose[0]);
    const since=(t+(seed%919)*.001)%(3.46+seed%107*.01);
    const blink=1-.96*Math.max(0,1-Math.abs(since-1.55)/.096);
    const look=movement*Math.tanh(4*Math.sin(t*2.33))*.024;
    for (const {blink:lid,pupil,brow,paired,side} of eyes) {
      lid.scale.y=blink*(p.eyes+.09*beat);
      pupil.position.x=.016+look-.02*side;
      const lift=p.lift+.078*beat+side*p.asymmetry;
      brow.position.y=.23+(paired ? Math.min(.041,lift*.42) : lift);
      brow.rotation.z=-side*(p.slant+.06*beat);
    }
  }
  return {animate,head,mount,collar,id};
}
