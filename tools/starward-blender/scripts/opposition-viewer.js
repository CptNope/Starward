import * as T from 'three';
import { genUniverse } from '../../../src/gen/universe.js';
import { loadHeroes } from '../../../src/heroes.js';
import { buildCharacter, animateCharacter, disposeTree, muzzleWorld } from '../../../src/models.js';
import { PERSONAL_WEAPONS } from '../../../src/data.js';
import { dressArmor, showDamage } from '../../../src/armor.js';
import { tactics, regiment, fireInterval } from '../../../src/opposition.js';
import { commandLance, charge } from '../../../src/commander.js';
import { Projectiles, fireWeapon } from '../../../src/projectiles.js';
import { magazine } from '../../../src/combat.js';
import { trail } from '../../../src/fire-effects.js';

const $=id=>document.getElementById(id);
const U=genUniverse('STARWARD');
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.03,60);
scene.background=new T.Color(0x071424);
scene.fog=new T.Fog(0x071424,9.3,21);
scene.add(new T.HemisphereLight(0xccefff,0x8a9ec1,1.8));
for (const [x,y,z,c,p] of [[-3,4,-4,0xffe4bf,3],[2,3,3,0x73eaff,5],[4,2,-3,0xc3d5ff,1.7]]) {
  const lamp=new T.DirectionalLight(c,p);
  lamp.position.set(x,y,z);
  scene.add(lamp);
}
scene.add(new T.GridHelper(32,64,0x315166,0x112f47));
function disc(inner,outer,y,color) {
  const obj=new T.Mesh(new T.RingGeometry(inner,outer,128),new T.MeshBasicMaterial({color}));
  obj.rotation.x=-Math.PI/2;
  obj.position.y=y;
  scene.add(obj);
}
disc(0,1.28,.002,0x11273c);
disc(0,.54,.004,0x081421);
disc(1.23,1.24,.005,0x54cfc4);
disc(1.36,1.38,.005,0x37607c);
const target={pos:new T.Vector3(0,0,-12),center:new T.Vector3(0,1.39,-12)};
const blocksShot=()=>false;
const proj=new Projectiles(scene,{collideWorld:blocksShot,onTravel:p=>trail(proj,p),
  onFire:(item,pos)=>proj.flash(pos,0xffc077,.83,.134,1.13)});
const mode={env:{blocksShot},proj};
let angle=.77,actor,paused=false,slow=false;
function frame() {
  const w=innerWidth,h=innerHeight,mobile=w<=720 && h>w;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(w,h);
  const r=mobile?8.75:Math.max(4.1,4.9*h/w);
  camera.position.set(Math.sin(angle)*r,1.68,-Math.cos(angle)*r);
  camera.lookAt(0,1.19,0);
  camera.setViewOffset(w,h,mobile?0:w*.228,mobile?h*.28:0,w,h);
  proj.setCamera(camera,renderer);
}
const advice={
  human:'Holds medium range. Take cover when the muzzle brightens and return fire during the reload.',
  round:'Circles across your sights. Keep a wall on one side and aim ahead of the next crossing.',
  crest:'Cuts sideways and fires short bursts with fast weapons. Strike during the pause.',
  flat:'Closes quickly and fires faster up close. Back away before the next rush.',
  long:'Retreats to take a slower, more accurate shot. Break sight during the long wind-up.',
  dome:'Holds ground and backs off to reload. Watch for pairs of shots from rapid-fire weapons.',
};
function select() {
  if (actor) {
    actor.mesh.removeFromParent();
    disposeTree(actor.mesh);
    proj.clear();
  }
  const faction=+$('faction').value,style=$('style').value,key=$('loadout').value;
  const cmd=key==='full' || key==='half';
  const npc={faction,seed:7255};
  // Include a representative of every head shape, even in seeds missing one.
  const sp=style==='human'?U.species[0]:{...(U.species.find(s=>s.id && s.head===style)||U.species[1]),head:style};
  const mesh=buildCharacter(sp,npc.seed,U.factions[faction].color,
    {role:cmd?'captain':'soldier',jointed:true,fieldHead:true,traits:[]});
  mesh.scale.multiplyScalar(2.3/mesh.userData.height);
  scene.add(mesh);
  dressArmor(mesh,regiment(U,npc,cmd));
  const lance=cmd?commandLance(mesh,1):null;
  const item=lance?.item || {kind:'pweapon',base:key,weapon:PERSONAL_WEAPONS.find(w=>w.base===key)};
  actor={mesh,pos:mesh.position,npc,style,team:'h',target,lance,item,alive:true,cool:0,hpMax:100,hp:key==='half'?45:100};
  showDamage(mesh,actor.hp/100);
  animateCharacter(mesh,.2,{aim:1,weapon:item});
  $('name').textContent=cmd?'Commander':tactics[style].name;
  const armor=mesh.userData.armor.style;
  $('kit').textContent=[armor.finish,armor.family,item.base].join('  ·  ');
  $('tip').textContent=cmd?(key==='half'?'At half health the lance splits into three lanes beyond six metres. Sidestep after the red lock.':
    'Amber tracks you. Red locks the shot. Step aside, break sight or interrupt the charge with a heavy hit.'):advice[style];
  update(.01);
}
function update(dt) {
  const a=actor,w=a.item.weapon;
  a.cool-=dt;
  const reload=magazine(a,w,dt);
  if (a.lance) charge(mode,a,target,dt);
  else if (!reload && a.cool<=0) {
    const origin=muzzleWorld(a.mesh);
    fireWeapon(proj,a.item,origin,target.center.clone().sub(origin).normalize(),a);
    a.kick=1;
    a.cool=fireInterval(a,w,.5);
    a.rounds--;
  }
  animateCharacter(a.mesh,dt,{weapon:a.item,aim:1,reload,kick:a.kick||0});
  a.kick=0;
  proj.update(dt,[]);
  const phase=reload?'Reloading':a.lance?.phase || 'Firing';
  if ($('phase').textContent!==phase) {
    $('phase').textContent=phase;
    $('phase').parentNode.style.color=phase==='locked'?'#ff7662':'#ffc470';
  }
}
async function boot() {
  const {characters,assets}=window.bank;
  const fetchFile=window.fetch.bind(window);
  window.fetch=async input=>{
    const url=input.url || input;
    if (url.startsWith('blob:')) return fetchFile(input);
    const file=url.split('/').pop();
    if (file==='manifest.json') return new Response(JSON.stringify({characters}));
    if (!assets[file]) return new Response(null,{status:404});
    return new Response(Uint8Array.from(atob(assets[file]),s=>s.charCodeAt(0)));
  };
  await loadHeroes();
  for (const f of U.factions) $('faction').add(new Option(f.name+' · '+f.ideoName,f.id));
  $('faction').value='1';
  for (const [key,plan] of Object.entries(tactics)) $('style').add(new Option(plan.name,key));
  $('style').value='crest';
  for (const {base} of PERSONAL_WEAPONS) $('loadout').add(new Option(base,base));
  for (const id of ['style','loadout','faction']) $(id).onchange=select;
  $('pause').onclick=()=>{ paused=!paused; $('pause').textContent=paused?'Resume':'Pause'; };
  $('turn').onclick=()=>{ angle+=Math.PI/4; frame(); };
  $('slow').onclick=()=>{
    slow=!slow;
    $('slow').setAttribute('aria-pressed',slow);
    $('slow').textContent=slow?'Normal speed':'Slow motion';
  };
  window.addEventListener('resize',frame);
  frame();
  select();
  const clock=new T.Clock();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(.06,clock.getDelta());
    if (!paused) update(dt*(slow?.24:1));
    renderer.render(scene,camera);
  });
}
boot();
