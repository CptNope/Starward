// The Void Rift: an endless ladder of tiers behind the gate the Precursors left. Each tier is a
// few waves of Voidborn with stacking modifiers. Kills and clears build void essence, which is
// only banked when you leave alive. Die inside and it's gone.
import * as THREE from 'three';
import { RNG } from './rng.js';
import { genItem } from './gen/items.js';
import { glowSprite, disposeTree } from './models.js';

export const MODS = {
  shielded: { name: 'Shielded', desc: '+60% shields' },
  armored: { name: 'Armored', desc: '+50% hull' },
  swift: { name: 'Swift', desc: '+35% speed and turning' },
  deadly: { name: 'Deadly', desc: '+30% damage' },
  regen: { name: 'Mending', desc: 'shields recover twice as fast' },
  swarm: { name: 'Swarm', desc: '50% more ships, a little frailer' },
  elite: { name: 'Elite', desc: 'every wave has a heavy leader' },
};
const RADIUS = 5200, OFFSET = new THREE.Vector3(0, 46000, 0);

export function riftState(p) { return p.rift ??= { best: 0, runs: 0, banked: 0 }; }

// Which modifiers a tier rolls. Deeper tiers stack more of them.
export function tierMods(depth, seed) {
  const r = new RNG(seed * 31 + depth * 977);
  return r.shuffle(Object.keys(MODS)).slice(0, Math.min(5, 1 + Math.floor(depth / 3)));
}
export const waves = depth => 2 + Math.floor(depth / 4);
export const tierEssence = depth => 8 + depth * 4;

// Essence converts into credits, parts and gear when banked. The Precursor key adds 25%.
export function bankValue(essence, depth, level, key) {
  const k = key ? 1.25 : 1;
  return { credits: Math.round(essence * 22 * k), parts: Math.round(essence / 4 * k), items: Math.min(4, Math.floor(essence * k / 45)),
    luck: Math.min(0.9, 0.3 + depth * 0.04), level: level + Math.floor(depth / 3) };
}

// ---------------- In-system ----------------
export function placeGate(mode, pos) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(260, 18, 10, 80), new THREE.MeshBasicMaterial({ color: 0x8a5cff }));
  const inner = new THREE.Mesh(new THREE.CircleGeometry(250, 48), new THREE.MeshBasicMaterial({ color: 0x1a0638, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  g.add(ring, inner, glowSprite(0xb766ff, 1400, 0.7));
  g.position.copy(pos); g.lookAt(0, pos.y, 0);
  mode.scene.add(g);
  mode.riftGate = { mesh: g, pos: g.position, ring };
}

export function enterRift(mode, depth, essence = 0) {
  const g = mode.game, P = g.player, seed = P.seed || 1;
  const center = mode.riftGate.pos.clone().add(OFFSET);
  if (!mode.rift) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 16), new THREE.MeshBasicMaterial({ color: 0x2a0b55, transparent: true, opacity: 0.55, side: THREE.BackSide, depthWrite: false }));
    shell.position.copy(center);
    const motes = new THREE.Group();
    const r = new RNG(seed + depth);
    for (let i = 0; i < 40; i++) { const s = glowSprite(r.chance(0.5) ? 0xb766ff : 0x5fe0ff, r.range(60, 220), 0.6); s.position.copy(center).add(new THREE.Vector3(r.gauss(), r.gauss() * 0.6, r.gauss()).multiplyScalar(RADIUS * 0.45)); motes.add(s); }
    mode.scene.add(shell, motes);
    mode.rift = { center, shell, motes };
  }
  Object.assign(mode.rift, { depth, essence, wave: 0, ships: [], mods: tierMods(depth, seed), next: 4, cleared: false });
  const p = mode.player;
  p.pos.copy(center).add(new THREE.Vector3(0, 0, RADIUS * 0.55)); p.vel.set(0, 0, 0);
  p.mesh.lookAt(center); p.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  mode.camPos.copy(p.pos);
  for (const s of mode.ships) if (s.ally) { s.pos.copy(p.pos); s.vel.set(0, 0, 0); }
  mode.cruise = 0; mode.cruiseOn = false; mode.target = null;
  g.ui.toast(`Void Rift · tier ${depth} · ${mode.rift.mods.map(m => MODS[m].name).join(', ')}`, '#b98bff', { milestone: true });
}

function wave(mode) {
  const R = mode.rift, P = mode.game.player, r = mode.rng, mods = R.mods, d = R.depth;
  let n = 3 + Math.floor(d / 2);
  if (mods.includes('swarm')) n = Math.ceil(n * 1.5);
  n = Math.min(n, 12);
  const at = R.center.clone().add(new THREE.Vector3(r.range(-1, 1), r.range(-0.3, 0.3), r.range(-1, 1)).normalize().multiplyScalar(RADIUS * 0.4));
  const level = P.level + d;
  const ships = mode.spawnGroup({ faction: null, n, role: 'raid', level, at });
  if (mods.includes('elite') || R.wave === waves(d)) ships.push(...mode.spawnGroup({ faction: null, n: 1, role: 'raid', cls: r.pick(['gunship', 'corvette', 'frigate']), level: level + 2, bounty: true, at }));
  for (const s of ships) {
    s.void = true; s.name = s.def.name = 'Voidborn ' + s.def.clsName;
    const st = s.st;
    if (mods.includes('shielded')) st.shieldMax *= 1.6;
    if (mods.includes('armored')) st.hullMax *= 1.5;
    if (mods.includes('swarm')) st.hullMax *= 0.8;
    if (mods.includes('swift')) { st.speed *= 1.35; st.turn *= 1.35; }
    if (mods.includes('regen')) st.shieldRegen *= 2;
    if (mods.includes('deadly')) st.weaponMods = { ...(st.weaponMods || { dmg: 1, rate: 1, crit: 0, vel: 1 }), dmg: (st.weaponMods?.dmg || 1) * 1.3 };
    s.hull = st.hullMax; s.shield = st.shieldMax;
    s.target = mode.player; s.state = 'attack'; s.aggro.add(mode.player);
  }
  return ships;
}

// Returns 'cleared' the moment a tier is beaten, so the game can ask what's next.
export function updateRift(mode, dt) {
  const R = mode.rift;
  if (!R || R.cleared) return null;
  const p = mode.player;
  // The pocket has walls: drifting out is the way home.
  if (p.pos.distanceTo(R.center) > RADIUS * 0.97) return 'exit';
  const alive = R.ships.filter(s => s.alive && !s.disabled);
  for (const s of R.ships) if (!s.counted && (!s.alive || s.disabled)) { s.counted = true; R.essence += 1 + Math.floor(R.depth / 3); }
  if (R.wave === 0 || !alive.length) {
    if (R.wave >= waves(R.depth)) { R.cleared = true; R.essence += tierEssence(R.depth); return 'cleared'; }
    R.next -= dt;
    if (R.next <= 0) { R.wave++; R.next = 5; R.ships = wave(mode); mode.game.ui.toast(`Wave ${R.wave} of ${waves(R.depth)}`, '#b98bff'); }
  }
  R.label = `Tier ${R.depth} · wave ${Math.max(1, R.wave)}/${waves(R.depth)} · ${R.essence} essence`;
  return null;
}

export function leaveRift(mode) {
  const R = mode.rift;
  if (!R) return;
  for (const s of mode.ships) if (s.void && s.alive) mode.removeShip(s);
  mode.scene.remove(R.shell, R.motes); disposeTree(R.shell); disposeTree(R.motes);
  mode.rift = null;
  const p = mode.player, gate = mode.riftGate.pos;
  p.pos.copy(gate).add(new THREE.Vector3(0, 0, 700)); p.vel.set(0, 0, 0);
  mode.camPos.copy(p.pos);
  for (const s of mode.ships) if (s.ally) s.pos.copy(p.pos);
}

export function bank(game, depth, essence, key) {
  const P = game.player, v = bankValue(essence, depth, P.level, key), r = new RNG(Date.now());
  P.credits += v.credits; P.parts = (P.parts || 0) + v.parts;
  for (let i = 0; i < v.items; i++) game.giveItem(genItem(r, { level: v.level, luck: v.luck }), true);
  return v;
}
