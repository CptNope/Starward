import * as THREE from 'three';
import { RNG } from './rng.js';

// Only the conversation copy wears an open collar. The original helmet,
// vertex buffers, skeleton and material of the actor on duty stay intact.
function openCollar(body) {
  const suit=body.getObjectByProperty('isSkinnedMesh',true);
  if (!suit) return;
  const geo=suit.geometry.clone(), pos=geo.attributes.position, index=geo.index.array;
  geo.userData.shared=false;
  // Tuck the cut edge inside the collar. Use the rest pose, so this
  // never depends on which frame of Talk is being sampled.
  const z0=body.userData.hips.position.z;
  const triangles=[];
  const shoulder=x=>THREE.MathUtils.smoothstep(Math.abs(x),.17,.33);
  const cut=i=>1.828+.14*shoulder(pos.getX(i));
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
function mouth(root,skin) {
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
      const z=-.987+.55*x*x-.058*round*arc;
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

export function portraitFace(body,sp,seed) {
  openCollar(body);
  const u=body.userData, r=new RNG(seed), human=sp.id===0;
  const mount=new THREE.Group(), head=new THREE.Group();
  u.head.add(mount);
  mount.scale.setScalar(u.motion?1:u.height/2.3);
  mount.add(head);
  const wide={dome:1.08,flat:1.18,long:.91}[sp.head] || 1;
  const tall={dome:1.1,flat:.84,long:1.15}[sp.head] || 1;
  head.position.set(0,.238+.128*(tall-1),-.05);
  head.scale.set(.186*wide,.186*tall,.197);
  const skin=new THREE.Color().setHSL(sp.skin[0],sp.skin[1],sp.skin[2]*r.range(.85,1.1));
  const shade=skin.clone().multiplyScalar(.62);
  const ink=0x101324, gear=0x233447, light=0x76f3e6;
  const hair=r.pick([0x342239,0x733c27,0x151a2b,0x764333,0x293243,0xb98e65]);
  const accent=human?hair:new THREE.Color(sp.color2).lerp(skin,.32);
  function mesh(parent,geometry,color,x,y,z,glow=false) {
    const material=glow?new THREE.MeshBasicMaterial({color}):new THREE.MeshStandardMaterial({color,roughness:.79});
    const m=new THREE.Mesh(geometry,material);
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  function oval(parent,color,x,y,z,w,h,d,glow=false) {
    const m=mesh(parent,new THREE.SphereGeometry(1,16,12),color,x,y,z,glow);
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
  // Horizontal sections from chin to crown. A moving jaw pulls down
  // the lower three rings while the nose and temples stay planted.
  const rows=[[-1.04,.09,.12,-.5],[-.98,.38,.41,-.44],[-.81,.625,.659,-.239],
    [-.59,.756,.816,-.118],[-.34,.855,.896,-.043],[-.13,.95,.956,.013],
    [.15,.956,.946,.04],[.41,.968,.986,.05],[.7,.896,.92,.094],
    [.94,.693,.736,.134],[1.1,.388,.452,.12],[1.16,.001,.001,.12]];
  const hull=surface(rows.length,24,true), vertices=hull.attributes.position;
  rows.forEach(([y,w,d,z],j)=>{
    const crown=sp.head==='dome'&&j>=8 ? 1+(j-7)*.066 : 1;
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12;
      vertices.setXYZ(24*j+i,w*Math.sin(a)*crown,y*crown,z-d*Math.cos(a));
    }
  });
  hull.computeVertexNormals();
  mesh(head,hull,skin,0,0,0);
  const lips=mouth(head,skin);
  const eyes=[];
  const iris=human?r.pick([0x3f8184,0x965539,0x5f865d,0x5376b4]):new THREE.Color().setHSL((sp.skin[0]+.45)%1,.86,.66);
  function eye(x,y,z,size) {
    const socket=new THREE.Group(), blink=new THREE.Group();
    socket.position.set(x,y,z);
    socket.rotation.y=-x*.87;
    socket.scale.setScalar(size);
    socket.add(blink);
    head.add(socket);
    oval(blink,ink,0,.012,0,.239,.156,.074);
    oval(blink,human?0xfff3e9:0x1d2038,0,0,-.027,.217,.131,.072);
    const pupil=oval(blink,iris,0,0,-.096,.092,.116,.023,!human);
    oval(pupil,ink,0,0,-.87,human ? .66 : .43,.79,.43);
    oval(pupil,0xffffff,.42,.45,-1.16,.25,.21,.35,true);
    // Reserve the gap between the two rows for the upper lids.
    const paired=sp.eyes===4 && y<.2;
    const browColor=human?new THREE.Color(hair).multiplyScalar(.46):shade.clone().multiplyScalar(.45);
    const brow=oval(socket,browColor,0,.237,-.04,.237,paired ? .033 : .051,.053);
    eyes.push({blink,pupil,brow,paired,side:Math.sign(x)});
  }
  if (sp.eyes===1) eye(0,.09,-.922,1.64);
  else {
    for (const s of [-1,1]) eye(s*.38,.045,-.835,human ? .88 : 1.08);
    if (sp.eyes===3) eye(0,.484,-.935,.74);
    if (sp.eyes===4) for (const s of [-1,1]) eye(s*.315,.563,-.86,.71);
  }

  if (human) {
    oval(head,skin,0,-.103,-.919,.089,.2,.085).rotation.x=.28;
    oval(head,skin,0,-.245,-.994,.135,.096,.113);
    for (const s of [-1,1]) oval(head,shade,s*.076,-.298,-1.062,.027,.017,.02);
    // Swept forelock over a close crop with tapered sideburns.
    oval(head,hair,0,.398,.238,1.016,.907,.997);
    const part=r.pick([-1,1]), style=r.int(0,2);
    for (const s of [-1,1]) {
      oval(head,hair,s*.88,.329,-.212,.125,.451,.305).rotation.x=.39;
      oval(head,skin,s*.94,-.13,0,.147,.236,.119);
    }
    if (style===0) {
      oval(head,hair,0,.79,-.257,.976,.437,.73);
      oval(head,hair,0,1.017,.59,.56,.54,.51);
    } else {
      for (let i=0;i<4;i++) {
        const t=i/3;
        oval(head,hair,part*(.44-t*.91),.904-.085*t,-.38-.19*t,
          .51,.314+.077*style,.478).rotation.z=part*(.73-.41*t);
      }
      oval(head,hair,-part*.232,.772,-.753,.608,.194,.264).rotation.z=part*.355;
    }
  } else {
    if (sp.head==='crest') for (let i=-2;i<=2;i++) {
      oval(head,accent,i*.26,.94-.085*Math.abs(i),.375,.214,.736-.14*Math.abs(i),.386).rotation.x=.47;
    }
    for (let i=0;i<sp.horns;i++) {
      const side=sp.horns===1?0:i?1:-1;
      const horn=mesh(head,new THREE.ConeGeometry(.194,.84,9),accent,side*.669,1.125,.083);
      horn.rotation.set(.33,0,-.38*side);
    }
    for (const s of [-1,1]) {
      oval(head,shade,s*.071,-.248,-.932,.027,.057,.017).rotation.z=s*.39;
      for (let i=0;i<3;i++) {
        const x=.468+i*.09;
        oval(head,iris,s*x,-.245+i*.036,-.968+x*x*.59,.032,.029,.03,true);
      }
      oval(head,accent,s*.945,.214,.23,.179,.44,.242).rotation.z=-s*.54;
    }
  }
  // Matched communications earpieces.
  for (const side of [-1,1]) for (const [x,radius,color] of [[.986,.28,gear],[1.065,.217,ink],[1.117,.131,light]]) {
    mesh(head,new THREE.CylinderGeometry(radius,radius,.092,10),color,side*x,-.105,.073,color===light).rotation.z=Math.PI/2;
  }

  return (p,pose,beat,t,movement) => {
    lips(pose,p.smile);
    for (let j=0;j<4;j++) for (let i=0;i<24;i++)
      vertices.setY(24*j+i,rows[j][0]-pose[0]*(.147-.042*j));
    vertices.needsUpdate=true;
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
  };
}
