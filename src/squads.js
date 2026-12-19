import { actionSound } from './field-sound.js';
import { detectPlayer, sees } from './stealth.js';
import { Vector3 } from 'three';
import { navigation, gap, floorPoint, patrol, sendTo, coverPosition } from './squad-path.js';

const mobile=a=>a.alive && !a.stationary && !a.lance;
const active=a=>mobile(a) && !a.reserve;
const chest=a=>a.pos.clone().setY(a.pos.y+(a.isPlayer?1.3:a.height*.55));

// Keep radio traffic local. Linking by faction alone would wake every camp
// on a planet. Ships have one group per room and a shared reserve channel.
export function formSquads(m) {
  const {env}=m, groups=new Map(), shipRadio={};
  m.squads=[];
  if (env.home || env.peaceful) return;
  const nav=navigation(env);
  for (const a of m.actors) {
    if (!a.npc || a.team!=='h' || a.companion || a.kind==='creature') continue;
    const room=env.deck?.roomAt(a.pos.x,a.pos.z);
    const id=room?.index ?? a.squadId ?? a.townId;
    if (id==null) continue;
    const key=id+'/'+a.npc.faction;
    if (!groups.has(key)) {
      const squad={members:[],nav,room,radio:room?shipRadio:{},nextScan:0,last:new Vector3()};
      groups.set(key,squad);
      m.squads.push(squad);
    }
    const s=a.squad=groups.get(key);
    s.members.push(a);
    // Old camp spawns can overlap a bunker or a newly placed barricade.
    env.collide(a.pos,a.radius+.08);
    a.pos.y=env.height(a.pos.x,a.pos.z);
    a.home.copy(a.pos);
    a.order='Patrol';
    a.pauseUntil=0;
    a.patrolIndex=0;
  }
  for (const s of m.squads) {
    const line=s.members.filter(mobile);
    if (line.length>=4) {
      // A rear patrol exists from the start. It can be found and fought
      // separately. A radio call never generates actors, loot or kill credit.
      const rear=line.slice(line.length>=7?-2:-1);
      for (const [i,a] of rear.entries()) {
        a.reserve=true;
        if (!env.pad) continue;
        // Post the reserve on the far side of the approach at load time.
        const center=line.reduce((sum,o)=>sum.add(o.home),new Vector3()).divideScalar(line.length);
        const bearing=Math.atan2(center.z-env.pad.z,center.x-env.pad.x)+(i?-.42:.42);
        for (const delta of [0,.45,-.45,1,-1]) {
          const x=center.x+15*Math.cos(bearing+delta),z=center.z+15*Math.sin(bearing+delta);
          const post=floorPoint(env,x,z);
          if (s.members.some(o=>o!==a && gap(o.pos,post)<2)) continue;
          const check=post.clone();
          nav.collide(check,a.radius+.2);
          if (gap(check,post)>.001) continue;
          a.home.copy(post);
          a.pos.copy(post);
          break;
        }
      }
    }
  }
}

function message(m,text,time=2) {
  m.enemySignal={text,until:m.time+time};
}

function interrupt(m,s) {
  if (!s.call) return;
  s.call.cancel?.();
  s.call=null;
  message(m,'Reinforcement call stopped');
}

export function squadHit(m,a,owner) {
  const s=a.squad;
  if (!s || !owner || owner.team===a.team) return;
  if (s.call?.caller===a) interrupt(m,s);
  a.hurtUntil=m.time+1.25;
  a.reserve=false;
  // A hit from beyond sight gives one place to investigate, never the
  // shooter's live position. Normalize the player's projectile proxy.
  s.report=(owner.isPlayer?m.me:owner).pos.clone();
  s.nextScan=m.time;
}

function patrolStep(m,a) {
  a.target=null;
  a.cover=null;
  a.order=a.reserve?'Reserve':'Patrol';
  if (!mobile(a)) { a.plan=null; return; }
  const points=a.patrol ??= patrol(m.env,a);
  if (gap(a.pos,points[a.patrolIndex])<.42) {
    a.patrolIndex=(a.patrolIndex+1)%points.length;
    a.pauseUntil=m.time+.75+(a.npc.seed%9)*.15;
    a.plan=null;
  }
  if (m.time>=a.pauseUntil) sendTo(m,a,points[a.patrolIndex],a.order);
}

function backup(m,s) {
  const pool=s.members.filter(a=>mobile(a) && a.reserve);
  if (!s.room || pool.length) return pool;
  // Request an adjacent watch only. The bridge captain never leaves post.
  for (const other of m.squads) {
    if (other===s || other.engaged || Math.abs(s.room.index-other.room.index)!==1) continue;
    const eligible=other.members.filter(a=>mobile(a) && a.npc.faction===s.members[0].npc.faction);
    if (eligible.length) return eligible.slice(0,2);
  }
  return [];
}

function radio(m,s,line,seen) {
  if (s.radio.jammed) return interrupt(m,s);
  if (s.call) {
    const {caller,end}=s.call;
    if (!caller.alive || !caller.target || !seen) return interrupt(m,s);
    if (m.time<end) return;
    s.call=null;
    const responders=backup(m,s);
    for (const a of responders) {
      if (a.squad!==s) {
        const old=a.squad;
        old.members.splice(old.members.indexOf(a),1);
        a.squad=s;
        s.members.push(a);
      }
      a.reserve=false;
      a.responding=true;
      a.order='Reinforcing';
      a.target=null;
      a.plan=null;
    }
    message(m,responders.length?'Reinforcements moving in':'No response');
  } else if (!s.radio.used && seen && m.time>=s.opened+3.1 && line.length && backup(m,s).length) {
    const caller=line.find(a=>a.target && !a.reload && !(a.hurtUntil>m.time));
    if (!caller) return;
    s.radio.used=true;
    s.call={caller,end:m.time+2.8,cancel:actionSound(m,'radioCall',caller.pos,.87,58,1,1.65)};
  }
}

function takeCover(m,a,eye) {
  const now=m.time;
  if (a.cover && (now>a.cover.until || gap(eye,a.cover.eye)>5)) {
    a.cover=null;
    a.plan=null;
  }
  if (!a.cover && now>=(a.tryCover||0) && (a.reload || now<a.hurtUntil || a.hp<a.hpMax*.4)) {
    a.tryCover=now+2.6;
    const slot=coverPosition(m.env,a,eye);
    if (slot) a.cover={...slot,eye,until:now+slot.cost/3+2};
  }
  if (!a.cover) return false;
  if (!a.cover.peekAt && gap(a.pos,a.cover.hide)<.58) {
    a.cover.peekAt=now+.55;
    a.cover.until=now+Math.max(a.reload||0,.55)+2;
    a.tryCover=a.cover.until+1.8;
  }
  const hide=!!a.reload || !a.cover.peekAt || now<a.cover.peekAt;
  a.order=hide?'Cover':'Peek';
  sendTo(m,a,hide?a.cover.hide:a.cover.peek,a.order);
  if (a.plan?.failed) {
    a.cover=null;
    a.plan=null;
    return false;
  }
  return true;
}

// Aim for opposite shoulders of the reported approach, never for a hidden
// target's current position. The point defender pins while the wings split.
function wings(m,s,line) {
  const lead=line[0];
  if (!lead) return;
  const dx=s.last.x-lead.pos.x,dz=s.last.z-lead.pos.z,d=Math.hypot(dx,dz)||1;
  for (let i=1;i<line.length;i++) {
    const side=i%2?1:-1, reach=Math.min(d*.68,12+2*Math.floor(i/2));
    const width=side*(m.env.deck?4.6:7.6);
    line[i].wing=floorPoint(m.env,s.last.x-(dx*reach+dz*width)/d,s.last.z-(dz*reach-dx*width)/d);
  }
}

function direct(m,s,a,line,ambush) {
  const now=m.time;
  if (!a.alive) return;
  if (a.reserve) return patrolStep(m,a);
  if (s.investigator) {
    a.cover=null;
    if (a.plan?.order!=='Investigate') a.plan=null;
    if (a!==s.investigator || !mobile(a)) { a.order='Watch'; a.plan=null; return; }
    a.order='Investigate';
    if (gap(a.pos,s.last)>2.5) sendTo(m,a,s.last,a.order);
    else a.plan=null;
    return;
  }
  if (a.stationary) { a.plan=null; return; }
  if (s.call?.caller===a) { a.order='Calling'; a.plan=null; a.cover=null; return; }
  if (a.responding && gap(a.pos,s.last)>11) {
    a.order='Reinforcing';
    return sendTo(m,a,s.last,a.order);
  }
  a.responding=false;
  if (!a.lance && takeCover(m,a,s.eye)) return;
  if (!s.seen) {
    a.order='Search';
    if (gap(a.pos,s.last)>3.6) {
      const dest=s.last.clone(),angle=2.4*line.indexOf(a);
      dest.x+=Math.cos(angle)*2;
      dest.z+=Math.sin(angle)*2;
      sendTo(m,a,dest,a.order);
    }
    else a.plan=null;
    return;
  }
  const i=line.indexOf(a);
  const advance=i>0 && (ambush || !a.target || Math.floor((now-s.opened)/3)%2===i%2);
  if (advance && a.wing && gap(a.pos,s.last)>6 && gap(a.pos,a.wing)>1.1) {
    a.order='Flank';
    return sendTo(m,a,a.wing,a.order);
  }
  if (!a.target) {
    a.order='Closing';
    return sendTo(m,a,s.last,a.order);
  }
  const pin=i===0 && line.length>1 && gap(a.pos,s.last)>8 && gap(a.pos,s.last)<22;
  a.order=ambush?'Ambush':pin?'Pin':'Engage';
  a.plan=null;
}

function scan(m,s) {
  const now=m.time, live=s.members.filter(a=>a.alive);
  if (!live.length) { interrupt(m,s); return; }
  const targets=[m.me,...m.actors.filter(a=>a.team==='p' && a.alive && !(a.companion && m.sneaking && !s.seen))];
  const dt=Math.min(.3,now-(s.scannedAt??(now-.23)));
  s.scannedAt=now;
  const sightings=new Map();
  let best=Infinity,contact=null;
  for (const a of live) {
    a.target=null;
    for (const t of targets) {
      if (!t.alive) continue;
      const d=gap(a.pos,t.pos);
      if (t.isPlayer ? !detectPlayer(m,a,dt) : !sees(m.env,a,chest(t))) continue;
      a.reserve=false;
      if (!sightings.has(t)) sightings.set(t,[]);
      sightings.get(t).push(a);
      const score=d+(t===s.focus?0:4)+(t.isPlayer?0:t.companion?2:10);
      if (score<best) { best=score; contact=t; }
    }
  }
  // Only acknowledge the lure after scanning. A real sighting, hit or
  // witnessed takedown wins over a speaker in the same frame.
  // Losing the investigator silently mustn't summon the whole squad.
  if (s.investigator && !s.investigator.alive && !contact && !s.report) s.engaged=false;
  if (contact || s.report || !s.engaged) s.investigator=null;
  if (!contact && !s.report && s.heard?.listener.alive) {
    const {point,listener,decoy}=s.heard;
    listener.reserve=false;
    s.report=point;
    s.investigator=decoy?listener:null;
    if (decoy) {
      decoy.heard=true;
      if (mobile(listener)) decoy.investigating=true;
    }
  }
  s.heard=null;
  if (contact || s.report) {
    const point=contact?.pos || s.report;
    const fresh=!s.engaged;
    if (fresh) {
      s.formation=null;
      s.engaged=true;
      s.opened=now;
      const ambush=contact && !s.report && live.filter(active).length>=2 && live.every(a=>gap(a.pos,point)>=9);
      s.release=ambush?now+2.25:now;
      if (ambush && contact.isPlayer) message(m,'Ambush · watch both flanks',2.25);
    }
    if (now<s.release && (s.report || (contact && live.some(a=>gap(a.pos,point)<7)))) {
      s.release=now;
      if (contact?.isPlayer) message(m,'Ambush broken',1.25);
    }
    s.focus=contact;
    s.last.copy(point);
    s.eye=contact?chest(contact):point.clone().setY(point.y+1.25);
    s.until=now+6;
    s.report=null;
    if (contact) for (const a of sightings.get(contact)) a.target=contact;
  }
  s.seen=!!contact;
  if (!s.engaged || now>s.until) {
    interrupt(m,s);
    s.engaged=false;
    s.investigator=null;
    s.focus=null;
    for (const a of live) {
      a.responding=false;
      if (a.order!=='Patrol' && a.order!=='Reserve') { a.patrolIndex=0; a.plan=null; }
      patrolStep(m,a);
    }
    return;
  }
  if (!contact && now<s.release) {
    s.release=now;
    if (s.focus?.isPlayer) message(m,'Contact lost',1.25);
  }
  const line=live.filter(active);
  radio(m,s,line,contact);
  if (contact && (!s.formation || gap(s.last,s.formation)>4 || s.lead!==line[0] || line.length!==s.count)) {
    s.formation=s.last.clone();
    s.lead=line[0];
    s.count=line.length;
    wings(m,s,line);
  }
  for (const a of live) direct(m,s,a,line,now<s.release);
}

export function updateSquads(m) {
  for (const s of m.squads) {
    if (m.time<s.nextScan) continue;
    s.nextScan=m.time+.23;
    if (!s.engaged && !s.report && !s.heard && !s.members.some(a=>a.alive && gap(a.pos,m.me.pos)<78)) continue;
    scan(m,s);
  }
}

export function holdFire(a,time) {
  const s=a.squad;
  return !!s && !a.lance && (s.call?.caller===a || time<s.release || a.order==='Cover');
}

export function squadWarning(m) {
  const call=m.squads.find(s=>s.call)?.call;
  if (call) return 'Hit the caller · '+Math.max(0,call.end-m.time).toFixed(1)+'s';
  if (m.enemySignal?.until>m.time) return m.enemySignal.text;
}
