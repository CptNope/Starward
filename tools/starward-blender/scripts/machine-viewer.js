// Offline fixture using the same rigid parts, controls and hull meshes as play.
import * as T from 'three';
import { loadHeroes } from '../../../src/heroes.js';
import { playerHull } from '../../../src/ships.js';
import { HULL_CLASSES } from '../../../src/data.js';
import { Cockpit } from '../../../src/helm.js';
import { dockPose, deckHeight, parkedHeight } from '../../../src/undercarriage.js';

const $=id=>document.getElementById(id);
const {characters,assets}=window.models;
const paths={Landing:3.4,Launch:2.65,Struts:1.62,Ramp:1.09,Helm:4};
for (const k of HULL_CLASSES) $('role').add(new Option(k.name,k.id));
$('role').value='fighter';
for (const k of Object.keys(paths)) $('action').add(new Option(k,k));

async function boot() {
  const fetch=window.fetch.bind(window);
  window.fetch=async input=>{
    const url=input.url || input;
    if (url.startsWith('blob:')) return fetch(input);
    const key=url.split('/').pop();
    if (key==='manifest.json') return Response.json({hulls:characters});
    if (!assets[key]) throw Error('Missing '+key);
    return fetch('data:model/gltf-binary;base64,'+assets[key]);
  };
  await loadHeroes('https://offline.invalid/');
  const canvas=document.querySelector('canvas');
  const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-12,12,6,-6,.1,180);
  scene.background=new T.Color(0x152331);
  scene.fog=new T.Fog(0x152331,56,89);
  scene.add(new T.HemisphereLight(0xd4eaff,0xb4b5bf,1.95));
  for (const [color,k,x,y,z] of [[0xffedd4,2.35,4,6,3],[0x8fdcff,3.6,-3,3,-2]]) {
    const light=new T.DirectionalLight(color,k);
    light.position.set(x,y,z);scene.add(light);
  }
  const grid=new T.GridHelper(90,60,0x527b94,0x334b5e);
  scene.add(grid);
  const pad=new T.Mesh(new T.CylinderGeometry(14,15,.6,32),new T.MeshStandardMaterial({color:0x31445a}));
  pad.position.y=-.31;scene.add(pad);
  for (const [radius,color] of [[8.96,0xee9a40],[12.86,0x54dbea]]) {
    const o=new T.Mesh(new T.RingGeometry(radius,radius+.1,64),new T.MeshBasicMaterial({color}));
    o.rotation.x=-Math.PI/2;scene.add(o);
  }
  const ships=new Map();
  const shadow=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x030710,transparent:true}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.011;scene.add(shadow);
  const pilot={pos:new T.Vector3(),vel:new T.Vector3(),hull:100,shield:80,energy:90,
    missiles:4,st:{hullMax:100,shieldMax:100,energyMax:100}};
  const space={player:pilot,game:{player:{equip:{}},touch:{}},sys:{name:'WAYFARER'},planets:[]};
  let ship,clip,helm,time,duration,drag,playing,angle=.89;
  function toggle(on) { playing=on; $('toggle').textContent=on?'Pause':'Play'; }
  function select() {
    const cls=$('role').value;
    if (ship) scene.remove(ship);
    if (!ships.has(cls)) {
      const def=HULL_CLASSES.find(c=>c.id===cls);
      ships.set(cls,playerHull({ship:{cls,name:'Wayfarer'}},def.size*1.4));
    }
    ship=ships.get(cls);
    scene.add(ship);
    clip=$('action').value;
    if (helm?.cls!==cls) {
      helm?.dispose();
      helm=new Cockpit(cls);
      helm.scene.background=scene.background;
    }
    duration=paths[clip]; time=0;
    $('label').textContent=$('role').selectedOptions[0].text+' · '+clip;
    $('view').disabled=clip==='Helm';
    draw();
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (r.domElement.width!==Math.floor(w*r.getPixelRatio()) || r.domElement.height!==Math.floor(h*r.getPixelRatio())) r.setSize(w,h,false);
    const t=Math.min(1,time/duration);
    if (clip==='Helm') {
      const a=t*Math.PI*2;
      pilot.throttle=.5-.5*Math.cos(a);
      pilot.vel.z=230*pilot.throttle;
      space.stickYaw=Math.sin(a);space.stickPitch=Math.sin(2*a);space.stickRoll=Math.sin(3*a);
      helm.update(space);r.render(helm.scene,helm.camera);
    } else {
      const progress=clip==='Struts' ? .13+.59*t:clip==='Ramp' ? .68+.32*t:clip==='Launch'?1-t:t;
      const kit=dockPose(ship,parkedHeight-deckHeight,progress);
      const detail=clip==='Struts'||clip==='Ramp';
      const z=clip==='Ramp'?5.38:clip==='Struts'?1.1:0;
      const y=ship.position.y+(detail?-.92:.6+kit.height*.36);
      const top=detail?Math.max(3.7,6.9*h/w):Math.max(5.9,kit.height*.55+3.4,kit.span*.76*h/w);
      cam.top=top;cam.bottom=-top;cam.right=top*w/h;cam.left=-cam.right;
      cam.updateProjectionMatrix();
      cam.position.set(Math.sin(angle)*49,y+(detail?10:13),z+Math.cos(angle)*49);
      cam.lookAt(0,y,z);
      shadow.scale.set(kit.span*.36,kit.span*.45,1);
      shadow.material.opacity=.51*Math.max(0,1-ship.position.y/19);
      r.render(scene,cam);
    }
    $('counter').textContent='FRAME '+String(1+Math.round(t*duration*30)).padStart(2,'0')+' / '+(1+Math.round(duration*30));
    $('timeline').value=t;
  }
  $('toggle').onclick=()=>toggle(!playing);
  $('timeline').oninput=e=>{toggle(false);time=duration*Number(e.target.value);draw();};
  $('action').onchange=$('role').onchange=select;
  $('view').onclick=()=>{angle=Math.PI/2;draw();};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.012;drag=e.clientX;draw();}};
  window.onresize=draw;
  toggle(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  select();
  let last=performance.now();
  function tick(now) {
    if (playing) {
      time=(time+Math.min(.1,(now-last)/1000)*Number($('rate').value))%(duration+.48);
      draw();
    }
    last=now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
boot().catch(e=>{$('label').textContent=e.message;console.error(e);});
