// Nomad camps: a few tents around a fire, a family of one species, and an elder with a job for
// you. Rest by the fire any time. One camp per landing, quests reset when you come back.
import * as THREE from 'three';
import { mat, glowSprite as glow } from './models.js';
import { genNPC } from './gen/universe.js';

const glowSprite = (c, s, o) => typeof document === 'undefined' ? new THREE.Object3D() : glow(c, s, o);
const CLOTH = [0xb8643a, 0x3a7ab8, 0x8a3ab8, 0x3ab87a, 0xb8a23a, 0x7a2a2a];

export function campSpecs(U, r, level, at, height) {
  const sp = r.int(0, U.species.length - 1), out = [];
  const n = r.int(3, 5);
  for (let i = 0; i < n; i++) {
    const role = i === 0 ? 'scientist' : i === 1 ? 'merchant' : r.pick(['pilot', 'engineer', 'medic', 'soldier']);
    const npc = genNPC(U, r, { faction: null, role, level, speciesId: sp });
    const a = (i / n) * Math.PI * 2;
    out.push({ kind: 'npc', npc, level: npc.level, team: 'p', aggro: 0, roam: 6, camper: i === 0 ? 'elder' : 'nomad', traveler: i === 1 ? 'trader' : null,
      pos: new THREE.Vector3(at.x + Math.cos(a) * 5, 0, at.z + Math.sin(a) * 5) });
  }
  return { species: sp, specs: out };
}

export function buildCamp(scene, camp, y, boxes, r) {
  const g = new THREE.Group(); g.position.set(camp.x, y, camp.z);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4, x = Math.cos(a) * 9, z = Math.sin(a) * 9;
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.4, 6), mat(r.pick(CLOTH), { rough: 0.95 }));
    tent.position.set(x, 1.7, z); g.add(tent);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.1, 5), mat(0x5a4632, { rough: 0.9 }));
    pole.position.set(x, 2.05, z); g.add(pole);
    boxes.push({ minX: camp.x + x - 1.9, maxX: camp.x + x + 1.9, minZ: camp.z + z - 1.9, maxZ: camp.z + z + 1.9, top: y + 3.4 });
  }
  const stone = mat(0x55524c, { rough: 0.9 });
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stone); s.position.set(Math.cos(i * 0.785) * 1.1, 0.15, Math.sin(i * 0.785) * 1.1); g.add(s); }
  const logs = mat(0x4a3220, { rough: 1 });
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.4, 6), logs); l.rotation.z = Math.PI / 2; l.rotation.y = i * 2.1; l.position.set(Math.cos(i * 2.1 + 1) * 3.2, 0.22, Math.sin(i * 2.1 + 1) * 3.2); g.add(l); }
  const fire = glowSprite(0xff8a3a, 3.8, 0.95); fire.position.y = 0.8; g.add(fire);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 6), mat(0xffa040, { emissive: 0xff6a20, ei: 2 }));
  flame.position.y = 0.6; g.add(flame);
  scene.add(g);
  camp.mesh = g; camp.fire = fire; camp.flame = flame;
  camp.pos = new THREE.Vector3(camp.x, y + 1, camp.z);
}

export function flicker(camp, t) {
  if (!camp?.flame) return;
  const k = 0.85 + 0.25 * Math.sin(t * 13) * Math.sin(t * 7.3);
  camp.flame.scale.set(1, k, 1); camp.fire.scale.setScalar(3.8 * k);
}

// ---------------- The elder's job ----------------
// Picks a job this world can support. Progress comes from hunting, harvesting and cataloguing.
export function makeQuest(env, p, r) {
  const roster = env.roster || [], opts = [];
  const pred = roster.find(s => s.temper === 'predator');
  if (pred) opts.push({ type: 'hunt', species: pred.key, name: pred.name, need: 3, text: `Our herds are being picked off. Bring down three ${pred.name}s.` });
  const giant = roster.find(s => s.temper === 'giant');
  if (giant) opts.push({ type: 'hunt', species: giant.key, name: giant.name, need: 1, text: `A ${giant.name} has gone mad and trampled our stores. Put it down.` });
  const flora = (env.pois || []).filter(o => o.kind === 'forage' && !o.used);
  if (flora.length >= 2) opts.push({ type: 'gather', name: flora[0].name, need: Math.min(3, flora.length), text: `We're short of ${flora[0].name}. Harvest ${Math.min(3, flora.length)} patches for us.` });
  const unknown = roster.find(s => !p.xeno?.[s.key]);
  if (unknown) opts.push({ type: 'log', species: unknown.key, name: unknown.name, need: 1, text: `No one here has ever studied the ${unknown.name}. Get close enough to log it.` });
  opts.push({ type: 'scout', need: 1, text: 'Our scout went out three days ago and never came back. Find them.' });
  const q = r.pick(opts);
  return { ...q, got: 0, done: false, paid: false };
}

export function questLine(q) {
  if (!q) return '';
  if (q.done) return 'Return to the camp elder';
  return { hunt: `Hunt ${q.name} ${q.got}/${q.need}`, gather: `Harvest ${q.name} ${q.got}/${q.need}`, log: `Catalogue the ${q.name}`, scout: 'Find the missing scout' }[q.type];
}
