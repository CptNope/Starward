import * as THREE from 'three';

// Attach these fittings to uniforms only. A captain wearing a decorative
// faction badge keeps their own suit family and silhouette.
export const uniforms={
  mercantile: ['Exo-Rig','Ceramic'],
  militarist: ['Combat Armor','Titanium'],
  pirate: ['Combat Armor','Carbon weave'],
  scientific: ['Flight Suit','Ceramic'],
  zealot: ['Flight Suit','Enamel'],
  isolationist: ['Vanguard Plate','Carbon weave'],
};

export function regiment(universe,npc,commander=false) {
  const faction=npc.faction, insignia=universe.factions[faction]?.ideology;
  const [base,finish]=uniforms[insignia] || ['Combat Armor','Titanium'];
  return {gear:{suit:{base:commander?'Vanguard Plate':base}},universe,faction,
    look:{finish:commander?'Titanium':finish},regiment:insignia,commander,pack:false};
}

// Distances are in metres. Keep a readable opening wind-up, then move
// in short intervals so a player can anticipate a change of direction.
export const tactics={
  human: {name:'Rifleman',range:16,pace:1,period:3,side:0},
  round: {name:'Flanker',range:12,pace:1.06,period:2.6,side:.83},
  flat:  {name:'Breacher',range:6,pace:1.22,period:3.3,side:0},
  crest: {name:'Skirmisher',range:14,pace:1.18,period:2.1,side:1},
  long:  {name:'Marksman',range:24,pace:.88,period:4.1,side:.54},
  dome:  {name:'Sentinel',range:19,pace:.81,period:4,side:.28},
};

export function combatStyle(species) {
  return !species?.id ? 'human' : Object.hasOwn(tactics,species.head)?species.head:'round';
}

// Reuse a local waypoint. Only movement requests change. All paths still
// go through the settlement avoidance, terrain and collision code.
export function maneuver(a,target,time,reloading=false) {
  if (a.stationary) return null;
  const style=a.style, plan=tactics[style];
  const dx=target.pos.x-a.pos.x,dz=target.pos.z-a.pos.z;
  const d=Math.hypot(dx,dz);
  if (d<.001) return null;
  const range=Math.min(plan.range,(a.lance?.item || a.npc.weapon).weapon.range*.55);
  const seed=a.npc.seed>>>0, beat=time/plan.period+seed%17/17;
  const cycle=beat%1, side=(Math.floor(beat)+seed)%2 ? 1 : -1;
  let forward=d>range*1.12?1:d<range*.57?-1:0;
  let lateral=0;
  if (a.blocked) {
    // Step around the near edge of cover instead of pushing straight
    // against it. Reverse direction on the next beat if still blocked.
    forward=.56;
    lateral=.79*side;
  } else if (style==='round') {
    lateral=cycle<.7?plan.side*side:0;
  } else if (style==='flat') {
    if (cycle<.45 && d>3.5) forward=1;
    else if (d<range*1.45) forward=0;
  } else if (style==='crest') {
    lateral=cycle<.54?plan.side*side:0;
    if (cycle<.28 && d<range) forward=-.51;
  } else if (style==='long') {
    if (d<range*.8) forward=-1;
    if (reloading) lateral=plan.side*side;
  } else if (style==='dome') {
    if (d<range*1.35 && !reloading) forward=0;
    if (reloading) { forward=-.68; lateral=plan.side*side; }
  }
  if (!forward && !lateral) return null;
  const out=a.waypoint ??= new THREE.Vector3();
  return out.set(a.pos.x+(dx*forward-dz*lateral)/d*3,a.pos.y,
    a.pos.z+(dz*forward+dx*lateral)/d*3);
}

// Keep long-run fire rates near the original interval. Burst weapons spend
// their saved time on recovery. Single-shot and explosive weapons never burst.
export function fireInterval(a,w,roll) {
  const base=(1.4+roll)/w.rate;
  if (a.team!=='h') return base;
  if (a.style==='long') return base*1.28;
  if (a.style==='flat') return base*(a.target.pos.distanceTo(a.pos)<7 ? .92 : 1.17);
  if (w.rate<4 || w.aoe || (w.count||1)>1) return base;
  const size=a.style==='crest'?3:a.style==='dome'?2:1;
  if (size===1) return base;
  a.salvo=((a.salvo||0)+1)%size;
  return a.salvo && a.rounds>1 ? 1/w.rate : (size*1.9-size+1)/w.rate;
}
