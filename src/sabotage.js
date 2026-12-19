import * as T from 'three';
import { bake } from './models.js';
import { beam } from './helm.js';
import { floorPoint, gap, safeGround, visible } from './squad-path.js';
import { noise } from './stealth.js';

const colors={relay:0xffb436,decoy:0xbd91ff};
const action={relay:'Jam relay',decoy:'Arm decoy'};
const duration=1.25;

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

function place(m,s,kind,anchor,bearing) {
  const env=m.env,deck=env.deck,side=kind==='relay'?1:-1;
  // The decoy is on the approach. The relay is past the first hatch,
  // at the edge of a defended room. Try both sides before falling back.
  const forward=deck?.world(deck.rooms[1].start,0).x;
  for (let i=0;i<12;i++) {
    const angle=bearing+side*(.65+i*.44);
    const radius=i%2?12:15;
    let x=anchor.x+Math.cos(angle)*radius,z=anchor.z+Math.sin(angle)*radius;
    if (deck) {
      if (kind==='relay' && i<8) {
        x=forward+Math.floor(i/2)*1.6;
        z=(i%2?-1:1)*2.42;
      } else {
        x=deck.air.x+3.3+(i%8)*.55;
        z=side*(i%2?1.48:2.1);
      }
    }
    if (!safeGround(env,x,z)) continue;
    const pos=floorPoint(env,x,z);
    const check=pos.clone();
    env.collide(check,.88);
    if (gap(check,pos)>.01 || env.blocksShot(pos.clone().setY(pos.y+1)) ||
        [...m.actors,...env.crates,...m.devices].some(o=>gap(o.pos,pos)<2.4)) continue;
    const yaw=Math.atan2(m.me.pos.x-x,m.me.pos.z-z);
    const device={kind,pos,radio:s.radio,used:false,yaw};
    post(m.scene,device);
    m.devices.push(device);
    return;
  }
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
        noise(m,d.pos,32,false);
        m.game.audio.tone(930,.58,'sawtooth',.14,.4);
        m.enemySignal={text:'Decoy sounded',until:m.time+1.5};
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
    for (const squad of m.squads) if (squad.radio===d.radio) squad.call=null;
  } else d.fireAt=m.time+3;
  m.enemySignal={text:relay?'Relay offline · backup blocked':'Decoy armed · 3s',until:m.time+2.6};
  m.game.audio.tone(relay?430:620,.21,'triangle',.21,relay ? .33 : 1.58);
}

export function deviceStatus(m) {
  if (m.operation) {
    const progress=Math.min(100,Math.floor(100*(m.time-m.operation.start)/duration));
    return action[m.operation.device.kind]+' · '+progress+'%';
  }
  const pending=m.devices.find(d=>d.fireAt);
  if (pending) return 'Decoy · '+Math.max(0,pending.fireAt-m.time).toFixed(1)+'s';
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
