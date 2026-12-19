import { Vector3 } from 'three';
import { openLine, route } from './crew-path.js';
import { coverEntry } from './projectiles.js';

export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const floorPoint=(env,x,z)=>new Vector3(x,env.height(x,z),z);

export function safeGround(env,x,z) {
  if (env.deck) return true;
  return Math.abs(x)<env.bound && Math.abs(z)<env.bound && env.surface.dry(x,z) &&
    !env.zones?.some(h=>Math.hypot(x-h.x,z-h.z)<h.r+1);
}

// Use the same collision responses as the player and crew. Reject unsafe
// ground during the path search as well as at the destination.
export function navigation(env) {
  if (env.deck) return env;
  return {height:env.height,collide(p,r) {
    if (!safeGround(env,p.x,p.z)) p.x+=1;
    else env.collide(p,r);
  }};
}

function free(nav,p,r) {
  const test=p.clone();
  nav.collide(test,r);
  return gap(test,p)<.001;
}

export function patrol(env,a) {
  const nav=a.squad.nav, stops=[a.home];
  const bearing=(a.npc.seed%360)*Math.PI/180;
  for (let i=0;i<10 && stops.length<3;i++) {
    const angle=bearing+i*2.4, length=(env.deck?5:8)+(i%3)*1.4;
    const p=floorPoint(env,a.home.x+Math.cos(angle)*length,a.home.z+Math.sin(angle)*length);
    if (env.deck && env.deck.roomAt(p.x,p.z)!==env.deck.roomAt(a.home.x,a.home.z)) continue;
    if (openLine(nav,a.home,p,a.radius+.04) &&
        openLine(nav,stops.at(-1),p,a.radius+.04)) stops.push(p);
  }
  return stops;
}

// The central aisle is clear on every hull. Use it to connect rooms
// rather than flooding a capital ship's entire floor on each order.
function aisle(env,p,radius) {
  const room=env.deck.roomAt(p.x,p.z);
  for (const x of [p.x,env.deck.world(room.cx,0).x,p.x-2.5,p.x+2.5]) {
    const door=floorPoint(env,x,0);
    if (openLine(env,p,door,radius)) return [door];
    const corner=floorPoint(env,x,p.z);
    if (openLine(env,p,corner,radius) && openLine(env,corner,door,radius)) return [corner,door];
  }
  return route(env,p,env.deck.world(room.cx,0),radius,.82,900);
}

export function detour(env,nav,start,goal,radius) {
  if (env.deck && env.deck.roomAt(start.x,start.z)!==env.deck.roomAt(goal.x,goal.z)) {
    const from=aisle(env,start,radius), to=aisle(env,goal,radius);
    if (from.length && to.length) return [...from,...to.reverse(),goal];
  }
  return route(nav,start,goal,radius,env.deck ? .85 : 1.08,760);
}

// Reuse the path until it expires, orders change or the contact moves.
export function sendTo(m,a,p,order) {
  const nav=a.squad.nav;
  const prev=a.plan;
  if (prev && prev.order===order && gap(prev.goal,p)<2 && prev.expires>m.time) return;
  const goal=p.clone();
  goal.y=m.env.height(goal.x,goal.z);
  m.env.collide(goal,a.radius+.06);
  const plan=a.plan={order,goal,points:[],expires:m.time+.84};
  if (!free(nav,goal,a.radius)) { plan.failed=true; return; }
  if (openLine(nav,a.pos,goal,a.radius)) plan.points=[goal];
  else {
    // Only one expensive detour per frame, even during a mass alarm.
    if (m.detourAt===m.time) { a.plan=prev; return; }
    m.detourAt=m.time;
    plan.points=detour(m.env,nav,a.pos,goal,a.radius);
  }
  plan.failed=!plan.points.length;
  if (plan.points.length) plan.expires=m.time+Math.max(3.6,gap(a.pos,goal)/3);
}

export function nextStep(a) {
  const path=a.plan?.points;
  if (!path?.length) return null;
  while (path.length && gap(a.pos,path[0])<.24) path.shift();
  if (!path.length) return null;
  const p=path[0];
  return (a.step ??= new Vector3()).set(p.x,a.pos.y,p.z);
}

export function visible(env,from,to) {
  return coverEntry(from,to,env.blocksShot,.28)===Infinity;
}

// Test the actual line of fire. A nearby prop is useful only if it hides
// the torso and has an open edge from which the defender can shoot again.
export function coverPosition(env,a,eye) {
  const {nav,members}=a.squad;
  const objects=env.deck?.fixtures || (env.naturalCover ? env.boxes.concat(env.naturalCover) : env.boxes);
  const slots=[];
  for (const b of objects) {
    if (b.bottom!==undefined || b.ship) continue;
    const x=b.x??(b.minX+b.maxX)/2,z=b.z??(b.minZ+b.maxZ)/2;
    const rx=b.rx??(b.maxX-b.minX)/2,rz=b.rz??(b.maxZ-b.minZ)/2;
    if (gap(a.pos,{x,z})>14+Math.max(rx,rz)) continue;
    const horizontal=Math.abs(x-eye.x)/rx>Math.abs(z-eye.z)/rz;
    const away=horizontal?Math.sign(x-eye.x):Math.sign(z-eye.z);
    const depth=((horizontal?rx:rz)+a.radius+.22)*away;
    const width=horizontal?rz:rx;
    const at=t=>floorPoint(env,x+(horizontal?depth:t),z+(horizontal?t:depth));
    for (const sign of [-1,1]) {
      const hide=at(sign*Math.max(0,width-.85));
      const peek=at(sign*(width+1.18));
      const cost=gap(a.pos,hide);
      if (cost>12 || (b.h??b.top)<hide.y+a.height*.57 ||
          members.some(o=>o!==a && o.alive && o.cover && gap(o.cover.hide,hide)<1.65)) continue;
      slots.push({hide,peek,cost});
      // A rounded boulder may flare out enough to hide the first peek,
      // especially when the attacker is close to its opposite face.
      if (b.natural) slots.push({hide,peek:at(sign*(width+2.6)),cost:cost+.35});
    }
  }
  const chest=p=>p.clone().setY(p.y+a.height*.56);
  for (const slot of slots.sort((a,b)=>a.cost-b.cost).slice(0,10)) {
    const {hide,peek}=slot;
    if (free(nav,hide,a.radius) && openLine(nav,hide,peek,a.radius) &&
        !visible(env,chest(hide),eye) && visible(env,chest(peek),eye)) return slot;
  }
  return null;
}
