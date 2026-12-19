import * as THREE from 'three';
import { RNG } from './rng.js';

const tint=(color,k)=>new THREE.Color(color).multiplyScalar(k);

// A tapered, swept section with a raised ridge. Reuse the same section
// for locks, brows, lashes, cheek paint, quills and horn fluting.
export function sweep(parent,color,path,width,depth,taper=.08,segments=12) {
  const curve=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)));
  const points=[], faces=[], sides=8;
  for (let j=0;j<=segments;j++) {
    const t=j/segments, p=curve.getPoint(t), v=curve.getTangent(t);
    const span=Math.hypot(v.y,v.x) || 1;
    const scale=taper+(1-taper)*Math.sin(t*Math.PI)**.66;
    for (let i=0;i<sides;i++) {
      const a=i*2*Math.PI/sides, w=Math.cos(a)*width*scale;
      points.push(p.x-v.y/span*w,p.y+v.x/span*w,p.z+Math.sin(a)*depth*scale);
      const k=j*sides+i,b=j*sides+(i+1)%sides;
      if (j<segments) faces.push(k,k+sides,b,b,k+sides,b+sides);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.66,side:THREE.DoubleSide}));
  parent.add(mesh);
  return mesh;
}

export function finishHead(head,sp,id,seed,depth,oval,coarse) {
  const {skin,human,hair,cut,side,iris,mark}=id;
  const r=new RNG(seed+5432), shadow=tint(skin,.36);
  const accent=human ? hair : new THREE.Color(sp.color2).lerp(skin,.3);
  const draw=(x,y,size,color,height=size,angle=0,lit=false)=>{
    const dot=oval(head,color,x,y,depth(x,y)-.011,size,height,.015,lit);
    dot.rotation.set(0,-x,angle,'YXZ');
    return dot;
  };
  // Tint the underside of the bridge where the sculpt turns inward.
  for (const s of [-1,1]) {
    draw(s*(human ? .09:.128),human ? -.282:-.243,human ? .034:.021,shadow,human ? .015:.051,s*.37);
    if (human) {
      oval(head,skin,s*.9,-.111,.008,.123,.229,.116);
      oval(head,tint(skin,.59),s*.937,-.101,-.076,.079,.148,.042);
    }
  }
  const pigment=human ? tint(skin,.38) : tint(iris,.82);
  for (const s of [-1,1]) {
    const stroke=(xy,w,color=pigment)=>{
      const path=xy.map(([x,y])=>[x*s,y,depth(x,y)-.013]);
      sweep(head,color,path,w,.012,.25,coarse?4:10);
    };
    if (mark==='freckles') {
      for (let i=0;i<13;i++) {
        const x=r.range(.26,.628),y=r.range(-.29,-.154);
        draw(s*x,y,r.range(.007,.018),pigment);
      }
    } else if (mark==='slash' && s===side) {
      stroke([[.587,-.133],[.513,-.234],[.389,-.392]],.024,human ? skin.clone().lerp(new THREE.Color(0xffcb9a),.48):pigment);
      stroke([[.617,-.141],[.562,-.228],[.455,-.38]],.008,shadow);
    } else if (mark==='chevrons') {
      for (let i=0;i<2;i++) stroke([[.483,-.207-i*.061],[.571,-.214-i*.061],[.726,-.11-i*.061]],.016);
    } else if (mark==='stars') {
      for (const [x,y,k] of [[.429,-.22,.022],[.524,-.255,.014],[.57,-.189,.03],[.662,-.159,.012]])
        draw(s*x,y,k,pigment,k,0,!human);
    } else if (mark==='stripes') {
      for (let i=0;i<3;i++) stroke([[.52+.065*i,-.158+.028*i],[.46+.069*i,-.264+.034*i],[.42+.076*i,-.316+.029*i]],.018);
    }
  }

  if (!human) {
    for (const s of [-1,1]) {
      for (let i=0;i<3;i++) {
        const x=.76+i*.026,y=.22-i*.21;
        const path=[[s*x,y-.094,.06],[s*1.014,y+.08,.14],[s*(1.29-i*.092),y+.429,.387]];
        sweep(head,tint(accent,1-.12*i),path,.155,.162,.022);
        if (!coarse) sweep(head,tint(iris,.58),path.map(([x,y,z])=>[x,y,z-.14]),.027,.032,.02);
      }
      if (sp.head==='crest' || sp.head==='long') for (let i=0;i<3;i++)
        sweep(head,tint(accent,1-i*.142),[[s*(.15+i*.19),.67,-.38],[s*(.18+i*.225),1.138-i*.129,-.205],[s*(.312+i*.205),(sp.head==='crest'?1.68:1.445)-i*.135,.29]],.185,.28,.054);
      if (sp.eyes<3) for (let i=0;i<3;i++) {
        const x=.12+i*.136, y=.57+i*.067;
        draw(s*x,y,.045,tint(accent,.82),.132,s*.45);
      }
    }
    for (let i=0;i<sp.horns;i++) {
      const s=sp.horns===1?0:i?1:-1;
      const horn=[[s*.48,.687,-.032],[s*.65,1.077,-.023],[s*.856,1.393,.175],[s*.812,1.663,.47]];
      sweep(head,accent,horn,.178,.216,.028);
      sweep(head,tint(iris,.6),horn.map(([x,y,z])=>[x,y,z-.17]),.036,.035,.009);
    }
    return;
  }

  // Hair follows the head, with a swept fringe, sides and nape. The
  // highlights use a second, narrower section on the same centreline.
  const root=new THREE.Group();
  root.scale.x=side;
  root.name='hair-'+cut;
  head.add(root);
  oval(root,hair,0,.448,.198,.938,.858,.948);
  oval(root,hair,0,.822,-.081,.858,.502,.816);
  function lock(path,w,d,k) {
    sweep(root,tint(hair,k),path,w,d,.043,coarse?6:14);
    if (!coarse) sweep(root,tint(hair,k*1.48),path.map(([x,y,z])=>[x,y+.03,z-d*.91]),w*.19,d*.127,.017);
  }
  for (const s of [-1,1]) {
    lock([[s*.47,1.15,-.37],[s*.79,.686,-.413],[s*.829,.246,-.285],[s*.87,-.041,-.212]],.136,.207,.78);
    if (cut==='bob') for (let i=0;i<4;i++) {
      const x=.975+i*.038;
      lock([[s*.41,1.231,.055],[s*x,.65,i*.129-.1],[s*(x+.034),-.16,i*.1],[s*(x-.091),-.698+i*.037,.1]],.206,.353,1.12-i*.073);
    }
  }
  if (cut==='curls') {
    for (let j=0;j<3;j++) for (let i=0;i<11;i++) {
      const a=(i-5)*.276+j*.117;
      const size=r.range(.196,.277);
      oval(root,tint(hair,r.range(.71,1.38)),.798*Math.sin(a),.661+.249*j+.089*Math.cos(2*a)+r.range(-.064,.064),
        .068-(.86-.128*j)*Math.cos(a),size,size*1.12,size);
    }
  } else if (cut==='braid') {
    for (let i=0;i<10;i++) {
      const x=(i-4.5)*.151;
      lock([[x*1.09,.684-.31*x*x,-.822+.56*x*x],[x,1.072,-.578],[x*.71,1.264,-.05],[x*.38,1.253,.459]],.107,.154,.77+i%3*.183);
    }
    for (let j=0;j<8;j++) oval(root,tint(hair,.84+.23*(j%2)),.287*Math.cos(j*.785),1.266+.291*Math.sin(j*.785),.54,.237,.242,.336);
    oval(root,hair,0,1.267,.506,.312,.312,.354);
  } else if (cut==='crop') {
    for (let i=0;i<9;i++) {
      const x=(i-4)*.166;
      lock([[x,.677-.265*x*x,-.847+.54*x*x],[x+.085,1.024,-.62],[x+.189,1.272-.24*x*x,-.197],[x+.21,1.168,.427]],.132,.155,.68+i%3*.219);
    }
  } else {
    for (let i=0;i<6;i++) {
      const t=i/5;
      lock([[-.611,1.02,.11],[-.297,1.218-t*.301,-.417-t*.302],[.386,1.085-t*.477,-.717-t*.122],[.946-.298*t,.523-.226*t,-.28-.478*t]],.178-.057*t,.236-.134*t,1.23-t*.48);
    }
    lock([[-.333,1.148,-.392],[-.68,.831,-.652],[-.843,.353,-.397]],.178,.178,.86);
  }
}
