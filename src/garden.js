// The grow beds inside a base: what stands in them, and what you can do with it.
import * as THREE from 'three';
import { mat, fuse } from './models.js';
import { socket, inside } from './bases.js';
import { baseKey, operator } from './base-duty.js';
import { retire } from './loadout.js';
import { record } from './career.js';
import { RARITY } from './fishing-rules.js';
import { BEDS, DISH_TIME, GROW, plantRoster, findSeed, addSeed, plant, growth, ripe, water, minutes, cross, worth, dish, plantArt } from './garden-rules.js';

export const bedAt = i => ({ x: i < 3 ? -4.15 : 4.15, z: -.45 + i % 3 * 1.7 });
const esc = s => String(s).replace(/[&<>"]/g, ''), rare = s => `<b style="color:${RARITY[s.rarity].color}">${RARITY[s.rarity].name}</b>`;

// ---------------- Seeds in the wild ----------------
export function wildSeed(mode, deep = false) {
  const g = mode.game, P = g.player, env = mode.env, list = env.plants ??= plantRoster(g.U, env.sys, env.planet, env.biome.id), s = findSeed(P, list, deep, mode.rng);
  if (!s) return '';
  if (!addSeed(P, s)) { g.ui.toast('Your seed pouch is full. Plant some at a base', '#ffd34d'); return ''; }
  if (!P.seedTip) { P.seedTip = true; g.ui.toast('Your first seed! Build grow beds in a base to plant it', '#9fe8b0', { milestone: true }); }
  return ` · ${s.name} seed`;
}

// ---------------- The plants ----------------
const q = h => Math.round(h * 24) / 24 % 1, hsl = (h, s, l) => new THREE.Color().setHSL(q(h), s, l).getHex();
const geo = {
  stem: () => new THREE.CylinderGeometry(.018, .03, 1, 5), bell: () => new THREE.CylinderGeometry(.035, .14, .2, 7, 1), cap: () => new THREE.SphereGeometry(.17, 9, 5, 0, 6.29, 0, 1.6),
  leaf: () => new THREE.ConeGeometry(.055, .34, 4), spike: () => new THREE.OctahedronGeometry(.1, 0), ball: () => new THREE.IcosahedronGeometry(.115, 1), coil: () => new THREE.TorusGeometry(.11, .028, 5, 10, 4.9), dot: () => new THREE.IcosahedronGeometry(.05, 0),
};
// Two fused parts: the green that grows, and the bloom that only opens when it's ripe.
export function buildPlant(s) {
  const L = s.look, root = new THREE.Group(), green = new THREE.Group(), bloom = new THREE.Group(); root.add(green, bloom);
  const leaf = mat(hsl(.26 + L.hue2 * .2, .42, .27), { rough: .9, metal: 0 }), main = mat(hsl(L.hue, .72, .52), { rough: .55, metal: 0, emissive: hsl(L.hue, .8, .4), ei: L.glow ? .8 : .22 }), lite = mat(hsl(L.hue2, .8, .68), { rough: .4, metal: 0, emissive: hsl(L.hue2, .9, .55), ei: L.glow ? 1.3 : .5 });
  const put = (to, g, m, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); to.add(o); return o; };
  for (let i = 0; i < L.n; i++) {
    const a = i / L.n * 6.283 + L.hue * 6, d = i ? .3 : .06, x = Math.cos(a) * d, z = Math.sin(a) * d * 1.25, h = (.62 + (i * 7 % 5) * .1) * L.tall * (i ? .85 : 1.15);
    put(green, geo.stem(), leaf, x, h / 2, z, 1, h, 1, z * .25, -x * .25);
    for (let k = 0; k < 2; k++) put(green, geo.leaf(), leaf, x + Math.cos(a + k * 2.6) * .1, h * (.25 + k * .24), z + Math.sin(a + k * 2.6) * .1, 1, 1, .5, Math.sin(a + k * 2.6) * 1.1, -Math.cos(a + k * 2.6) * 1.1);
    if (L.form === 0) { put(bloom, geo.bell(), main, x, h, z); put(bloom, geo.dot(), lite, x, h - .11, z); }
    if (L.form === 1) { put(bloom, geo.cap(), main, x, h - .05, z, .8 + (i % 3) * .22, .75); for (let k = 0; k < 3; k++) put(bloom, geo.dot(), lite, x + Math.cos(k * 2.1) * .1, h + .05, z + Math.sin(k * 2.1) * .1, .55); }
    if (L.form === 2) { for (let k = 0; k < 6; k++) { const s2 = k % 2 ? 1 : -1; put(bloom, geo.leaf(), main, x + s2 * .13 * (1.2 - k * .12), h * (.42 + k * .1), z, .8, 1 - k * .08, .4, 0, -s2 * 1.15); } put(bloom, geo.dot(), lite, x, h + .04, z, 1.1); }
    if (L.form === 3) { put(bloom, geo.spike(), main, x, h + .06, z, .95, 2.7, .95); put(bloom, geo.spike(), lite, x + .1, h - .06, z, .45, 1.5, .45, 0, -.5); }
    if (L.form === 4) { put(bloom, geo.ball(), main, x, h, z, 1 + (i % 2) * .25); put(bloom, geo.dot(), lite, x, h + .14, z, .9); }
    if (L.form === 5) { put(bloom, geo.coil(), main, x, h + .07, z, 1 + (i % 2) * .3, 1 + (i % 2) * .3, 1.2, 0, i, a); put(bloom, geo.dot(), lite, x, h + .07, z, .9); }
  }
  fuse(green); fuse(bloom);
  return Object.assign(root, { green, bloom });
}
export function gardenView(shelter, base, game) {
  const spots = Array.from({ length: BEDS }, (_, i) => { const g = new THREE.Group(), p = bedAt(i); g.position.set(p.x, .74, p.z); g.name = 'bed-' + i; shelter.add(g); return { g, bed: null, plant: null }; });
  const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xfff0b0, size: .045, transparent: true, opacity: .85, depthWrite: false })), at = new Float32Array(24 * 3).fill(-50);
  motes.geometry.setAttribute('position', new THREE.BufferAttribute(at, 3)); motes.frustumCulled = false; shelter.add(motes);
  let t = 0;
  function update(dt, b = base) {
    base = b; t += dt; const now = game.player.time || 0, open = [];
    for (const [i, S] of spots.entries()) {
      const bed = b.beds?.[i] || null;
      if (S.bed?.s !== bed?.s) { if (S.plant) retire(S.plant); S.plant = bed ? buildPlant(bed.s) : null; if (S.plant) S.g.add(S.plant); }
      S.bed = bed; if (!S.plant) continue;
      const k = growth(bed, now), done = k >= 1; S.plant.scale.setScalar((.22 + .78 * Math.sqrt(k)) * 1.35); S.plant.bloom.visible = k > .55;
      if (!done) S.plant.bloom.scale.setScalar(.35 + (k - .55)); else S.plant.bloom.scale.setScalar(1);
      S.plant.rotation.z = Math.sin(t * .9 + i * 1.7) * .025; if (done) open.push(i);
    }
    // Pollen drifts over whatever is ready to pick.
    motes.visible = open.length > 0; if (!open.length) return;
    for (let n = 0; n < 24; n++) { const p = bedAt(open[n % open.length]), u = (t * .13 + n * .618) % 1; at[n * 3] = p.x + Math.sin(n * 2.4 + t * .5) * .5; at[n * 3 + 1] = .9 + u * 1.5; at[n * 3 + 2] = p.z + Math.cos(n * 1.7 + t * .4) * .6; }
    motes.geometry.attributes.position.needsUpdate = true;
  }
  update(0);
  return { update, spots };
}

// ---------------- Tending them ----------------
export function nearBed(mode) {
  const b = mode.env.base, p = mode.me.pos; if (!b?.garden || !inside(b, p)) return -1;
  let best = -1, bd = 1.75;
  for (let i = 0; i < BEDS; i++) { const l = bedAt(i), w = socket(b, l.x, l.z), d = Math.hypot(w.x - p.x, w.z - p.z); if (d < bd) { bd = d; best = i; } }
  return best;
}
export function gardenPrompt(mode) {
  const i = nearBed(mode); if (i < 0) return null;
  const P = mode.game.player, bed = mode.env.base.beds?.[i], label = !bed ? P.seeds?.length ? 'Plant a seed' : 'Empty bed · harvest ❀ plants in the wild for seeds' : ripe(bed, P.time) ? `Harvest the ${bed.s.name}` : bed.wet ? `${bed.s.name} · ${minutes(bed, P.time)} min to go` : `Water the ${bed.s.name} · ${minutes(bed, P.time)} min to go`;
  return { type: 'bed', i, label };
}
// Every change saves with the base, or not at all.
export function tend(game, i, act, arg) {
  const P = game.player, env = game.mode.env, b = env.base, key = b && baseKey(b.system, b.planet), now = P.time || 0;
  if (!b?.garden || !inside(b, game.mode.me.pos)) return 'Step inside your base first';
  const beds = Array.from({ length: BEDS }, (_, k) => b.beds?.[k] || null), bed = beds[i], before = { bases: P.bases, seeds: P.seeds, garden: P.garden, meal: P.meal };
  let out = {};
  if (act === 'plant') {
    const s = P.seeds?.find(x => x.key === arg); if (!s || bed) return 'That bed or seed isn’t free';
    P.seeds = P.seeds.map(x => x === s ? { ...x, n: x.n - 1 } : x).filter(x => x.n > 0);
    beds[i] = plant(s, now, !!operator(P, b));
  } else if (act === 'water') {
    const w = water(bed, now); if (!w) return 'It doesn’t need water';
    beds[i] = w;
  } else if (act === 'clear') { if (!bed) return 'Nothing to clear'; addSeed(P, bed.s); beds[i] = null; }
  else {
    if (!ripe(bed, now)) return 'It isn’t ready yet';
    const s = bed.s;
    if (act === 'cross') {
      const other = beds[arg]; if (arg === i || !ripe(other, now)) return 'Both plants need to be in bloom';
      const h = cross(s, other.s); if (!h) return 'Two of the same plant can’t be crossed';
      if (!addSeed(P, h)) return 'Your seed pouch is full';
      out.hybrid = h;
    } else if (act === 'cook') P.meal = { ...dish(s), until: now + DISH_TIME };
    else if (act === 'sell') out.pay = worth(s, P.level || 1);
    else return 'Unknown job';
    // Harvesting always gives the seed back, so nothing you've grown is ever lost.
    if (act !== 'cross') addSeed(P, s);
    out.first = !P.garden?.[s.key]; P.garden = { ...P.garden, [s.key]: { name: s.name, rarity: s.rarity, n: (P.garden?.[s.key]?.n || 0) + 1 } };
    out.done = s; beds[i] = null;
  }
  const nb = { ...b, beds }; P.bases = { ...P.bases, [key]: nb };
  if (!game.save(false)) { Object.assign(P, before); return 'Could not save · changes cancelled'; }
  env.base = nb; env.garden?.update(0, nb);
  if (out.done) harvested(game, out);
  return out;
}
function harvested(g, { done: s, first, pay, hybrid }) {
  const P = g.player, lvl = P.level || 1;
  g.orderProgress('grow'); if (pay) g.addCredits(pay, 'harvest');
  g.addXP(first ? [20, 35, 60, 200][s.rarity] + lvl * [3, 5, 8, 20][s.rarity] : 6 + lvl, null);
  if (first) { g.progress('xeno'); g.codexNote(record(P, 'blooms', s.name)); if (s.gen) g.codexNote(record(P, 'hybrids', s.name)); if (s.rarity === 3) g.audio.level(); }
  g.audio.loot(s.rarity + 1); g.statsChanged(); g.save(false);
}

export function useBed(mode, i) {
  const g = mode.game, P = g.player, ui = g.ui, b = mode.env.base, bed = b.beds?.[i], now = P.time || 0;
  const run = (act, arg, say) => { const r = tend(g, i, act, arg); if (typeof r === 'string') return ui.toast(r, '#ff7a5a'); say?.(r); }, close = { label: 'Leave it', fn: () => ui.close() };
  if (!bed) {
    if (!P.seeds?.length) return ui.toast('Harvest ❀ plants in the wild and cave blooms below ground to find seeds', '#9fe8b0');
    const list = [...P.seeds].sort((x, y) => !!P.garden?.[x.key] - !!P.garden?.[y.key] || y.rarity - x.rarity), helped = !!operator(P, b);
    return ui.dialog('Plant a seed', helped ? 'Your base crew will water it for you' : 'It keeps growing while you travel', `<p class="muted">${list.length} kind${list.length > 1 ? 's' : ''} in your pouch. Seeds you’ve never grown come first.</p>`, [
      ...list.map(s => ({ label: `${s.name} × ${s.n} · ${RARITY[s.rarity].name} · ${Math.round(GROW[s.rarity] / 60)} min${P.garden?.[s.key] ? '' : ' · new'}`, fn: () => { ui.close(); run('plant', s.key, () => ui.toast(`${s.name} planted`, '#9fe8b0')); } })), close]);
  }
  if (!ripe(bed, now)) {
    if (!bed.wet) return run('water', null, () => { g.audio.loot(0); ui.toast(`Watered · ${minutes(mode.env.base.beds[i], now)} min to go`, '#6ad5ff'); });
    return ui.dialog(bed.s.name, `${rare(bed.s)} · ${minutes(bed, now)} min to go`, `${plantArt(bed.s)}<p class="muted">It keeps growing while you travel.</p>`, [{ label: 'Dig it up and keep the seed', fn: () => { ui.close(); run('clear'); } }, close]);
  }
  const s = bed.s, d = dish(s), others = (b.beds || []).map((x, k) => [x, k]).filter(([x, k]) => k !== i && ripe(x, now) && x.s.key !== s.key), then = fn => () => { ui.close(); fn(); };
  const seen = new Set(), mates = others.filter(([x]) => !seen.has(x.s.key) && seen.add(x.s.key));
  ui.dialog(s.name, `${rare(s)}${s.gen ? ` · generation ${s.gen} hybrid` : ''}${P.garden?.[s.key] ? '' : ' · first bloom!'}`, `${plantArt(s)}<p class="muted">${mates.length ? 'Cook or sell it and you keep the seed. Cross it to breed something new; the other plant stays in its bed.' : 'You keep the seed. Grow a second kind beside it to cross them.'}</p>`, [
    { label: `Cook it · ${d.label}, 30 min`, fn: then(() => run('cook', null, () => { mode.me.hp = mode.ps.hpMax; ui.toast('Fresh from the garden · health restored', '#ffd98a'); })) },
    { label: `Sell it · ${worth(s, P.level || 1)} cr`, fn: then(() => run('sell')) },
    ...mates.map(([x, k]) => ({ label: `Cross with ${x.s.name}`, fn: then(() => run('cross', k, r => born(g, r.hybrid, [s, x.s]))) })),
    close,
  ]);
}
function born(g, h, [a, b]) {
  g.ui.dialog(h.name, `${rare(h)} · generation ${h.gen} hybrid`, `${plantArt(h)}<p class="muted">${esc(a.name)} crossed with ${esc(b.name)}. The seed is in your pouch${g.player.garden?.[h.key] ? '' : ', and nobody has ever grown one'}.</p>`, [{ label: 'Wonderful', fn: () => g.ui.close() }]);
}

// A few lines for the Bases page.
export function gardenHTML(P, b, clean) {
  if (!b.garden) return '';
  const now = P.time || 0, row = (x, i) => `<div class="base-row"><span>Bed ${i + 1} · ${x ? clean(x.s.name) : '<span class="muted">empty</span>'}</span><span class="${x && ripe(x, now) ? 'up' : 'muted'}">${!x ? '' : ripe(x, now) ? 'Ready' : minutes(x, now) + ' min' + (x.wet ? '' : ' · needs water')}</span></div>`;
  return `<h3>Garden</h3>${Array.from({ length: BEDS }, (_, i) => row(b.beds?.[i], i)).join('')}<p class="muted small">Walk up to a bed and press E to plant, water or harvest.</p>${P.seeds?.length ? `<p class="small">Seed pouch · ${P.seeds.map(s => `<span style="color:${RARITY[s.rarity].color}">${clean(s.name)}</span> × ${s.n}`).join(', ')}</p>` : '<p class="muted small">No seeds yet. Harvest ❀ plants in the wild.</p>'}`;
}
