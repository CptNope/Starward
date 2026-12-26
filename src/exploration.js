// Keep only changes to generated sites. No meshes, actor references or
// world positions with pad-dependent heights enter the flight record.
export const recoverySeconds=600;
const planetKey=(sys,planet)=>sys.id+'/'+planet.id;
const location=p=>Math.round(p.x*100)+','+Math.round(p.z*100);

export function discovery(p,sys,planet) {
  const key=planetKey(sys,planet);
  const worlds=p.explored ??= {};
  if (worlds[key]) return false;
  worlds[key]={};
  return true;
}

function history(p,env,write) {
  // A disabled hull is a live entity in the current space simulation. Never
  // use its class or name as identity for another vessel after a jump.
  if (env.type==='interior') {
    if (write) return env.ship.boarding ??= {};
    return env.ship.boarding;
  }
  if (env.type==='cavern' || env.type==='reef' || env.type==='sky' || env.type==='temple') return env.log;
  if (env.type==='ground') {
    const key=planetKey(env.sys,env.planet);
    if (write) return (p.explored ??= {})[key] ??= {};
    return p.explored?.[key];
  }
}

export function mineralState(p,env,point) {
  const entry=history(p,env,false)?.veins?.[location(point)];
  if (!entry || (entry.ready!=null && p.time>=entry.ready)) return null;
  return entry;
}

export function recordMining(p,env,d,before) {
  const veins=history(p,env,true).veins ??= {};
  const key=location(d.pos);
  const entry=veins[key]={total:d.total??before,remaining:d.remaining};
  d.total=entry.total;
  if (!entry.remaining && d.commodity!=='relic') entry.ready=p.time+recoverySeconds;
}

const cacheKey=c=>c.missionId?'mission/'+c.missionId:location(c.pos);
export function restoreCache(p,env,c) {
  if (c.drop) return;
  const saved=history(p,env,false)?.caches?.[cacheKey(c)];
  if (!saved) return;
  c.opened=true;
  c.empty=saved===1;
  c.items=saved.items?.slice() || [];
  c.relicPending=!!saved.relicPending;
}

export function recordCache(p,env,c) {
  if (!c.opened || c.drop) return;
  const caches=history(p,env,true).caches ??= {};
  caches[cacheKey(c)]=c.empty ? 1 : {items:c.items.slice(),relicPending:c.relicPending};
}

// Populate every socket before applying casualties. Otherwise removing one
// sentry also moves all subsequent sentries and their containers.
export function restoreDeck(env) {
  const log=env.ship.boarding;
  for (const [i,a] of env.actors.entries()) a.berth=a.captain?'captain':'crew/'+i;
  if (!log) return;
  env.actors=env.actors.filter(a=>!log.fallen?.[a.berth]);
  for (const drop of log.drops || []) env.crates.push(drop);
}

export function recordDefeat(env,a) {
  if (!a.berth || env.type!=='interior') return;
  const log=env.ship.boarding ??= {};
  (log.fallen ??= {})[a.berth]=true;
}

export function leaveDeck(m) {
  const log=m.env.ship.boarding ??= {};
  log.drops=m.crates.filter(c=>c.drop && !c.empty).map(c=>({
    pos:c.pos.clone().setY(0),drop:true,items:c.items.slice(),credits:c.opened?0:c.credits,
    opened:c.opened,
  }));
}
