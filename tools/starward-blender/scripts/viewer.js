import * as T from 'three';
import { buildCreature } from '../../../src/creatures.js';
import { sampleWild, wildlifeClips } from '../../../src/wildlife.js';
import { loadHeroes } from '../../../src/heroes.js';
import { buildCharacter, animateCharacter } from '../../../src/models.js';
import { genUniverse } from '../../../src/gen/universe.js';
import { lifeClips } from '../../../src/motion.js';
import { crewPose, seated } from '../../../src/crew-poses.js';
import { combatClips, samplePose } from '../../../src/combat.js';
import { buildLedges } from '../../../src/landing.js';
import { climbPosition, edgeAt, climbDuration } from '../../../src/climb.js';
import { startFall, fallPose, resetFall } from '../../../src/falls.js';

const $ = id => document.getElementById(id);
const {characters,assets,crew,wildlife,terrain} = window.models;
const labels = terrain ? ['Climb','Uphill','Downhill','Cross slope','Fall forward','Fall backward','Downed'] : crew ? ['Sitting','Eating','Drinking','Sleeping','Console duty','Repairs','Inventory','Talking','Listening'] : ['Compact grip','Rifle grip','Heavy grip','Compact recoil','Rifle recoil','Heavy recoil',
  'Magazine reload','Power cell reload','Weapon bash','Hit reaction','Backward fall','Forward fall','Crew down'];
const roles = wildlife ? Object.keys(characters) : ['captain','engineer','soldier','pilot','scientist','smuggler','medic','ranger'];
for (const k of roles) $('role').add(new Option(k[0].toUpperCase()+k.slice(1),k));
function selectActions() {
  const role = $('role').value, selected = $('action').value;
  const names = terrain ? ['Mantle','Uphill','Downhill','Cross','DeathFront','DeathBack','Down'] : wildlife ? wildlifeClips(role) : crew ? lifeClips : combatClips;
  const wildLabels = {Walk:role==='flyer'?'Flight':role==='floater'?'Drift':'Patrol',
    Hunt:'Pursuit', Attack:({beast:'Charge',raptor:'Bite',crawler:'Sting',spider:'Pounce',
      golem:'Slam',floater:'Tendril strike',flyer:'Dive'})[role]};
  $('action').replaceChildren();
  names.forEach((k,i)=>$('action').add(new Option(wildlife ? wildLabels[k] || k : labels[i],k)));
  $('action').value=names.includes(selected) ? selected : terrain ? 'Mantle' : wildlife ? 'Hunt' : crew ? 'Drink' : 'ReloadMag';
}
selectActions();

async function boot() {
  const fetch = window.fetch.bind(window);
  window.fetch = async input => {
    if ((input.url || input).startsWith('blob:')) return fetch(input);
    const key = (input.url || input).split('/').pop();
    if (key==='manifest.json') return Response.json(wildlife ? {creatures:characters} : {characters});
    if (!assets[key]) throw Error('Missing '+key);
    return fetch('data:model/gltf-binary;base64,'+assets[key]);
  };
  await loadHeroes('https://offline.invalid/');
  window.fetch = fetch;
  const U=genUniverse('STARWARD');
  const canvas=document.querySelector('canvas');
  const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene(), cam=new T.OrthographicCamera(-2,2,2,-2,.1,20);
  scene.background=new T.Color(0x152331);
  scene.fog=new T.Fog(0x152331,6.7,11);
  scene.add(new T.HemisphereLight(0xe1f6ff,0x9395a8,1.84));
  for (const [color,k,x,y,z] of [[0xffedd4,2.15,3,5,-4],[0x8fdcff,2.6,-2,3,3]]) {
    const light=new T.DirectionalLight(color,k);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const grid=new T.GridHelper(16,32,0x53738c,0x30475b);
  scene.add(grid);
  const actors = new Map();
  const rest = new T.Group();
  if (crew) {
    for (const [height,w,h,d,color] of [[.17,.67,.34,.6,0x273443],[.36,1.15,.11,.82,0x416080],[.46,1.08,.1,.78,0x46748a]]) {
      const part=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
      part.position.y=height;
      rest.add(part);
    }
    scene.add(rest);
  }
  const ground={type:'ground',ledges:[],sites:[],pad:{x:10,z:-1.6},height:()=>0,blocksShot:()=>false};
  let climb;
  if (terrain) {
    buildLedges(rest,ground,[]);
    climb=edgeAt(ground,new T.Vector3(0,0,.55),0);
    scene.add(rest);
  }
  let actor, clip, duration, time, fall, angle=terrain ? -2.06 : -1, drag=null, playing=false;
  function toggle(on) { playing=on; $('toggle').textContent=on?'Pause':'Play'; }
  function pick() {
    const role=$('role').value;
    if (fall) resetFall(fall);
    if (actor) scene.remove(actor);
    if (!actors.has(role)) {
      const c=wildlife ? buildCreature(7,1,role) : buildCharacter(U.species[role==='ranger'?1:0],7,0x47768f,{
        role:role==='ranger'?'scientist':role,companion:true,unarmed:crew || terrain});
      c.scale.setScalar(2.3/c.userData.height);
      actors.set(role,c);
    }
    actor=actors.get(role);
    scene.add(actor);
    clip=$('action').value;
    const u=actor.userData;
    if (terrain) {
      actor.position.set(0,0,0);
      rest.visible=clip==='Mantle';
      const grade=clip==='Uphill'?-.32:clip==='Downhill' ? .32 : 0;
      const bank=rest.visible || grade ? 0 : .36;
      ground.height=(x,z)=>x*bank+z*grade;
      grid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-bank,1,-grade).normalize());
    } else if (crew) {
      rest.visible=seated(clip) || clip==='Sleep';
      rest.scale.z=clip==='Sleep' ? 3.65 : 1;
      rest.position.z=clip==='Sleep' ? 0 : .085;
      actor.position.y=clip==='Sleep' ? .51 : 0;
      if (clip==='Sleep') angle=-1.33;
    } else if (!wildlife) u.gun.visible=true;
    if (!wildlife) for (let i=0;i<35;i++) animateCharacter(actor,1/30,terrain ? {} : {aim:1});
    duration=terrain && !u.motion.combat[clip] ? (clip==='Mantle' ? climbDuration : 22/30) : wildlife ? u.wild.actions[clip].getClip().duration : (crew ? u.motion.life : u.motion.combat)[clip].duration;
    time=0;
    fall=['DeathFront','DeathBack','Down'].includes(clip) ? startFall(actor,clip,terrain ? ground : null) : null;
    $('label').textContent=$('role').selectedOptions[0].text+' · '+$('action').selectedOptions[0].text;
    draw();
  }
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (r.domElement.width!==Math.floor(w*r.getPixelRatio()) || r.domElement.height!==Math.floor(h*r.getPixelRatio())) r.setSize(w,h,false);
    const role=actor.userData.plan;
    const climbing=terrain && clip==='Mantle';
    const top=climbing ? Math.max(2.15,1.93*h/w) : wildlife ? Math.max(role==='flyer'?1.48:1.94, (role==='beast'?3.2:2.64)*h/w) : Math.max(1.62,1.65*h/w);
    cam.top=top; cam.bottom=-top; cam.right=top*w/h; cam.left=-cam.right;
    cam.updateProjectionMatrix();
    cam.position.set(6*Math.sin(angle),2.34,-6*Math.cos(angle));
    if (climbing) cam.position.y=3.45;
    cam.lookAt(0,climbing ? 1.76 : 1.09,0);
    const t=Math.min(1,time/duration), u=actor.userData;
    if (climbing) {
      climbPosition(actor.position,climb,t);
      animateCharacter(actor,0,{climb});
    } else if (terrain && !fall) {
      for (const a of Object.values(u.motion.actions)) a.weight=0;
      u.motion.actions.Walk.weight=1;
      u.motion.phase=t;
      animateCharacter(actor,0,{speed:2.28,terrain:ground.height});
    } else if (wildlife) sampleWild(u.wild,clip,t);
    else if (crew) crewPose(actor,0,{},clip,t*duration);
    else if (fall) { fall.age=0; fallPose(fall,t*duration); }
    else if (clip==='Hit') {
      samplePose(u,'AimRifle',0);
      samplePose(u,clip,t,1,true);
    } else samplePose(u,clip,t);
    r.render(scene,cam);
    $('counter').textContent='FRAME '+String(1+Math.round(t*duration*30)).padStart(2,'0')+' / '+(1+Math.round(duration*30));
    $('timeline').value=t;
  }
  $('toggle').onclick=()=>toggle(!playing);
  $('timeline').oninput=e=>{ toggle(false); time=duration*Number(e.target.value); draw(); };
  $('action').onchange=pick;
  $('role').onchange=()=>{selectActions();pick();};
  $('view').onclick=()=>{angle=-Math.PI/2;draw();};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onpointermove=e=>{if(drag!==null){angle+=(e.clientX-drag)*.012;drag=e.clientX;draw();}};
  window.onresize=draw;
  toggle(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  pick();
  let last=performance.now();
  function tick(now) {
    if (playing) {
      time=(time+Math.min(.1,(now-last)/1000)*Number($('rate').value))%(duration+(wildlife ? (clip==='Death' ? .8 : 0) : crew ? 0 : fall ? .65 : .18));
      draw();
    }
    last=now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
boot().catch(e=>{$('label').textContent=e.message;console.error(e);});
