import * as T from 'three';
import { bake } from './models.js';
import { beam } from './helm.js';
import { floorPoint, gap, patrol, safeGround, visible } from './squad-path.js';
import { openLine } from './crew-path.js';
import { actionSound } from './field-sound.js';
import { canHear, muffledRange, noise } from './stealth.js';

const colors={relay:0xffb436,decoy:0xbd91ff};
const action={relay:'Jam relay',decoy:'Arm decoy'};
const duration=1.25, decoyRange=32;
// Hearing at spawn outranks location bonuses. Full coverage outranks
// occasional reception, with extra credit for a clear margin at corners.
const audible=100, fullRoute=60, clearance=21;
const bestReception=audible+fullRoute+clearance;

// Compact service posts marked with a radio mast or a speaker grille.
// Their narrow bases stay outside the central aisle and other interactions.
function post(scene,device) {
  const root=new T.Group(),ink=0x162233,steel=0x6a8398;
  root.name='Field '+device.kind;
  root.position.copy(device.pos);
  root.rotation.y=device.yaw;
  const radio=device.kind==='relay';
  beam(root,ink,0,.06,0,.56,.26,.52);
  beam(root,steel,0,.52,0,.21,.89,.23);
  beam(root,ink,0,1,0,.55,.57,.39);
  for (const side of [-1,1]) {
    beam(root,steel,.29*side,1,0,.064,.59,.42);
    if (radio) {
      beam(root,steel,.2*side,1.54,0,.043,.57,.05,-side*.26);
      beam(root,ink,.266*side,1.82,0,.084,.11,.09);
    } else {
      for (let i=-1;i<=1;i++) beam(root,steel,0,1+i*.124,side*.202,.37,.054,.03);
    }
  }
  for (const side of [-1,1]) {
    beam(root,ink,side*.317,1,0,.022,.41,.31);
    for (let i=0;i<3;i++) beam(root,steel,side*.331,1.08-i*.08,0,.021,.028,.22);
    beam(root,ink,side*.137,.475,0,.06,.32,.26);
    beam(root,steel,side*.216,.162,0,.092,.109,.58);
  }
  if (radio) for (let i=0;i<4;i++) beam(root,steel,-.161+i*.106,.94+i*.035,0,.063,.105+i*.07,.43);
  scene.add(bake(root));
  const light=new T.MeshBasicMaterial({color:colors[device.kind],toneMapped:false});
  for (const y of [.73,1.32]) {
    const ring=new T.Mesh(new T.BoxGeometry(.68,.074,.45),light);
    ring.position.y=y;
    root.add(ring);
  }
  device.light=light;
}

// Sample both stops and the walks between them. Prefer a speaker that
// works throughout one guard's circuit, then the shortest approach.
function circuits(env,s) {
  return s.members.filter(a=>a.alive && !a.stationary && !a.lance).map(a=>{
    const stops=a.patrol ??= patrol(env,a);
    const samples=[];
    for (const [i,p] of stops.entries()) {
      const next=stops[(i+1)%stops.length];
      const steps=Math.max(1,Math.ceil(p.distanceTo(next)/(env.deck ? .5 : 2)));
      for (let k=0;k<steps;k++) samples.push(p.clone().lerp(next,k/steps));
    }
    return {a,samples};
  });
}

function scoreSpeaker(env,pos,routes,threshold) {
  let best=0;
  for (const {a,samples} of routes) {
    const margin=Math.min(a.pos.distanceTo(pos)-6,0);
    if (bestReception+margin<=Math.max(best,threshold)) continue;
    const heard=p=>canHear(env,a,pos,decoyRange,p);
    if (!heard(a.pos)) continue;
    const reliable=samples.every(p=>p.distanceTo(pos)<=muffledRange(decoyRange));
    const coverage=reliable || samples.every(heard);
    // Patrols cut corners when changing waypoints. Avoid counting a
    // grazing line through a doorway as reliable coverage.
    const clear=reliable || (env.deck && coverage && samples.every(p=>{
      const edge=p.clone();
      return heard(edge.setZ(p.z-.25)) && heard(edge.setZ(p.z+.25));
    }));
    best=Math.max(best,audible+(coverage?fullRoute:0)+(clear?clearance:0)+margin);
  }
  return best;
}

function* sites(deck,anchor,bearing,relay) {
  if (!deck) {
    for (let i=0;i<12;i++) {
      const angle=bearing+(relay?1:-1)*(.65+i*.44),r=i%2?12:15;
      yield [anchor.x+Math.cos(angle)*r,anchor.z+Math.sin(angle)*r];
    }
    return;
  }
  const room=deck.rooms[1],forward=deck.world(room.start,0).x;
  if (relay) {
    for (let i=0;i<8;i++) yield [forward+Math.floor(i/2)*1.6,(i%2?-1:1)*2.42];
  }
  for (let i=0;i<8;i++) yield [deck.air.x+3.3+i*.55,(relay?1:-1)*(i%2?1.48:2.1)];
  if (!relay) {
    // Tuck the post against the hatch or just inside a side passage.
    for (let x=forward-7.5;x<forward;x+=1.5)
      for (const z of [-1.52,1.52]) yield [x,z];
    for (let x=forward;x<=deck.world(room.end,0).x;x+=2.5)
      for (const z of [-2.4,2.4,-5,5]) yield [x,z];
  }
}

function place(m,s,kind,anchor,bearing) {
  const env=m.env,deck=env.deck,relay=kind==='relay';
  const routes=relay?[]:circuits(env,s);
  const hatch=deck && deck.world(deck.rooms[1].start,0).x-4;
  let best=-Infinity,site=null;
  for (const [x,z] of sites(deck,anchor,bearing,relay)) {
    if (!safeGround(env,x,z)) continue;
    const pos=floorPoint(env,x,z);
    const check=pos.clone();
    env.collide(check,.88);
    if (gap(check,pos)>.01 || env.blocksShot(pos.clone().setY(pos.y+1)) ||
        [...m.actors,...env.crates,...m.devices].some(o=>gap(o.pos,pos)<2.4)) continue;
    if (deck && !openLine(env,{x,z:0},pos,.6)) continue;
    const close=m.devices.some(o=>gap(o.pos,pos)<5.1);
    // Prefer arming from the airlock side, even if the first guard is
    // further away. Never trade a working speaker for a silent one.
    const approach=deck && x<hatch;
    const location=(approach?9:0)-(close?12:0)-gap(pos,m.me.pos)*.5;
    if (location+bestReception<=best) continue;
    const score=relay?0:location+scoreSpeaker(env,pos,routes,best-location);
    if (score>best) { site=pos; best=score; }
    if (relay) break;
  }
  if (!site) return;
  const yaw=Math.atan2(m.me.pos.x-site.x,m.me.pos.z-site.z);
  const device={kind,pos:site,radio:s.radio,used:false,yaw};
  post(m.scene,device);
  m.devices.push(device);
}

export function placeDevices(m) {
  m.devices=[];
  const channels=new Set();
  for (const s of m.squads) {
    if (channels.has(s.radio) || m.env.ship?.derelict) continue;
    channels.add(s.radio);
    const center=s.members.reduce((p,a)=>p.add(a.home),new T.Vector3()).divideScalar(s.members.length);
    const bearing=Math.atan2(m.me.pos.z-center.z,m.me.pos.x-center.x);
    const channel=m.squads.filter(g=>g.radio===s.radio);
    if (channel.some(g=>g.members.some(a=>a.reserve)) ||
        channel.filter(g=>g.members.some(a=>!a.stationary)).length>1)
      place(m,s,'relay',center,bearing);
    place(m,s,'decoy',center,bearing);
  }
}

function spent(m,d) {
  return d.used || (d.kind==='relay' && d.radio.used && !m.squads.some(s=>s.radio===d.radio && s.call));
}

function accessible(m,d) {
  if (spent(m,d) || !m.sneaking || m.bashTime || m.reloading || m.lastFire===m.time) return false;
  if (m.me.pos.distanceTo(d.pos)>2.55) return false;
  const from=m.me.pos.clone(),to=d.pos.clone();
  from.y+=1.22; to.y+=1.06;
  return visible(m.env,from,to);
}

export function devicePrompt(m) {
  if (!m.sneaking) return null;
  const d=m.devices.find(d=>accessible(m,d));
  return d?{type:'sabotage',device:d,label:action[d.kind]+' · stay close'}:null;
}

export function beginSabotage(m,d) {
  if (m.operation || !accessible(m,d)) return;
  m.operation={device:d,start:m.time,hit:m.me.lastHit};
}

export function updateDevices(m) {
  for (const d of m.devices) {
    if (d.fireAt) {
      d.light.color.setHex(Math.floor(m.time*7)%2?colors.decoy:0x342046);
      if (m.time>=d.fireAt) {
        d.fireAt=0;
        m.decoyResult={until:m.time+2.4};
        noise(m,d.pos,decoyRange,false,m.decoyResult);
        actionSound(m,'decoyBurst',d.pos,.37,decoyRange,.92);
      }
    }
    if (!d.fireAt && spent(m,d)) d.light.color.setHex(0x283d4b);
  }
  const op=m.operation;
  if (!op) return;
  const d=op.device;
  if (!accessible(m,d) || m.me.lastHit!==op.hit) {
    m.operation=null;
    m.enemySignal={text:'Sabotage interrupted',until:m.time+1.5};
    return;
  }
  if (m.time-op.start<duration) return;
  m.operation=null;
  d.used=true;
  const relay=d.kind==='relay';
  if (relay) {
    d.radio.jammed=true;
    d.radio.used=true;
    for (const squad of m.squads) if (squad.radio===d.radio && squad.call) {
      squad.call.cancel?.();
      squad.call=null;
    }
    m.enemySignal={text:'Relay offline · backup blocked',until:m.time+2.6};
  } else d.fireAt=m.time+3;
  if (relay) actionSound(m,'relayDown',d.pos,.47,16);
  else m.game.audio.tone(620,.21,'triangle',.21,1.58);
}

export function deviceStatus(m) {
  if (m.operation) {
    const progress=Math.min(100,Math.floor(100*(m.time-m.operation.start)/duration));
    return action[m.operation.device.kind]+' · '+progress+'%';
  }
}

export function decoyStatus(m) {
  const pending=m.devices.find(d=>d.fireAt);
  if (pending) return 'Decoy · '+Math.max(0,pending.fireAt-m.time).toFixed(1)+'s';
  const result=m.decoyResult;
  if (result?.until>m.time) return result.investigating?'Patrol investigating':
    result.heard?'Sentry listening':'Decoy · No response';
}

export function deviceBlips(m,blips,scale) {
  for (const d of m.devices) {
    if (!d.fireAt && spent(m,d)) continue;
    const relative=d.pos.clone().sub(m.me.pos);
    if (relative.length()>scale) continue;
    relative.applyAxisAngle(new T.Vector3(0,1,0),-m.yaw);
    blips.push({x:relative.x/scale,z:relative.z/scale,c:d.kind==='relay'?'#ffb436':'#bd91ff',t:true});
  }
}
