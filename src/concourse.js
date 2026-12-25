// The station concourse: step off the ship and walk the deck. Every shop in the station menu has
// a counter here with someone behind it, and there are locals to meet, odd jobs, an arcade
// cabinet, a busker, the station's pet and a very large window.
import * as THREE from 'three';
import { RNG, hashInts } from './rng.js';
import { planConcourse, HALF, END, DEPTH } from './concourse-plan.js';
import { errandFor, errandKey, pitch, line, thanks, ready, pay, ASK } from './errands.js';
import { playArcade, newGame, step, draw, W, H } from './arcade.js';
import { genNPC } from './gen/universe.js';
import { NPC_ROLES } from './data.js';
import { buildCharacter, bake, glowSprite, litMat, mat } from './models.js';
import { buildCreature, animateCreature } from './creatures.js';
import { crewPose, mealAt } from './crew-poses.js';
import { face, travel } from './motion.js';
import { signs } from './deck-art.js';
import { beam } from './helm.js';
import { record } from './career.js';
import { Q } from './quality.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const esc = s => String(s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
const title = id => NPC_ROLES.find(r => r.id === id)?.name || 'Local';
const TUNES = [[0, 4, 7, 12, 7, 4, 5, 9, 12, 9, 7], [0, 3, 7, 10, 12, 10, 7, 5, 3, 2, 0], [0, 2, 4, 7, 9, 7, 4, 2, 7, 4, 0]];

// The people. Shopkeepers belong to the station; the crowd changes every ten minutes of play.
export function concourseFolk(U, P, sys, station) {
  const day = Math.floor((P.time || 0) / 600), staff = new RNG(hashInts(station.seed, 41)), crowd = new RNG(hashInts(station.seed, day, 43));
  const used = new Set(), one = (r, role, own, speciesId = null) => { let n; for (let i = 0; i < 6; i++) { n = genNPC(U, r, { faction: r.chance(own) ? station.faction : null, role, level: sys.level, speciesId }); if (!used.has(n.name)) break; } used.add(n.name); return n; };
  // Travellers come from everywhere: deal them from every species in the galaxy in turn.
  const deal = crowd.shuffle(U.species.map(s => s.id)), next = () => { const id = deal.shift(); deal.push(id); return id; };
  const pirate = U.factions[station.faction].ideology === 'pirate', plan = planConcourse(station, pirate);
  return { plan, pirate, keepers: plan.shops.map(s => ({ shop: s, npc: one(staff, s.role, .9) })), giver: one(crowd, null, .5), busker: one(staff, 'merchant', .4),
    walkers: Array.from({ length: 7 }, () => one(crowd, null, .45, next())), sitters: Array.from({ length: 3 }, () => one(crowd, null, .45, next())) };
}

// What the window looks out on: the real system, drawn once from just outside the station.
function outlook(game, space, station) {
  const site = space.stations.find(s => s.id === station.id || s.data?.id === station.id) || space.stations[0], world = space.planets.slice().sort((a, b) => a.pos.distanceTo(site.pos) - b.pos.distanceTo(site.pos))[0];
  const cam = new THREE.PerspectiveCamera(52, 17 / 8.4, 1, space.camera.far), to = (world ? world.pos.clone() : V(0, 0, 0)).sub(site.pos).normalize();
  cam.position.copy(site.pos).addScaledVector(to, site.radius * 1.4 + 60); cam.lookAt(world ? world.pos.clone().add(V(0, world.radius * .3, 0)) : V(0, 0, 0));
  const w = Q.lambert ? 768 : 1536, target = new THREE.WebGLRenderTarget(w, Math.round(w * 8.4 / 17)), r = game.renderer, old = r.getRenderTarget();
  target.texture.userData.keep = true;
  const ship = space.player.mesh, was = ship.visible;
  try { ship.visible = false; r.setRenderTarget(target); r.render(space.scene, cam); } finally { r.setRenderTarget(old); ship.visible = was; }
  return target;
}

export function makeConcourse(game, space, station) {
  const P = game.player, U = game.U, sys = U.systems[P.systemId], folk = concourseFolk(U, P, sys, station), { plan } = folk, fac = U.factions[station.faction], lvl = sys.level;
  const errand = errandFor(P, P.systemId, station), key = errandKey(P.systemId, station), champ = new RNG(hashInts(station.seed, 99));
  const record0 = 240 + champ.int(0, 7) * 40, champion = champ.pick(['KRZ', 'OSSA', 'VEX', 'M.M.', 'TOLLY', 'ZED', 'NAN', 'PIP']);
  const people = []; let view, art, critter, looked = false, tipped = 0;
  const cabinetScore = () => Math.max(record0, P.arcade?.[key] || 0);
  const receiver = () => people.filter(m => m.kind === 'walker')[errand.to % folk.walkers.length];

  const env = {
    type: 'concourse', home: true, peaceful: true, station, space, plan, errand, people, folk, title: station.name + ' · Concourse',
    actors: [], crates: [], gravity: 1, hazard: 0, ceiling: 9, height: () => 0, room: z => env.objective() || plan.room(z), collide: plan.collide, blocksShot: plan.blocksShot,
    objective: () => errand.on && !errand.paid ? line(errand, receiver()?.npc.name) : null,
    interaction(p) {
      const list = [], put = (d, range, it) => { if (d < range) list.push([d, it]); }, to = (o, y) => Math.hypot(o.x - p.x, o.z - p.z);
      if (p.z > END - 3.4) return { type: 'gate', id: 'gate', label: 'Return to your ship' };
      if (errand.on && errand.type === 'lost' && !errand.got) { const h = plan.hides[errand.spot]; if (to(h) < 1.9) return { type: 'found', id: 'found', label: 'Pick up ' + errand.what }; }
      for (const s of plan.shops) if (Math.abs(p.z - s.z) < 3.7 && Math.abs(p.x - s.x) < 2.6) put(Math.abs(p.x - s.x) < 1.9 ? -1 : Math.abs(p.x - s.x), 9, { type: 'shop', id: s.id, shop: s, label: s.shut ? s.title + ' · closed' : s.id === 'shipyard' ? 'Shipyard · back to your berth' : s.title });
      for (const m of people) if (m.npc && m.kind !== 'keeper') put(to(m.pos), 2.3, { type: 'person', id: m.npc.id, m, label: (m.kind === 'giver' && !errand.paid ? '! ' : '') + (m.kind === 'crew' ? 'Talk to ' + m.npc.name + ' · off duty' : `Talk to ${m.npc.name} (${title(m.npc.role)})`) });
      const names = { arcade: 'Play Rockfall · record ' + cabinetScore(), vending: `Vending machine · medkit ${60 + lvl * 10} cr`, notice: 'Read the notice board', memorial: 'Read the plaque' };
      for (const f of plan.fixtures) if (names[f.id]) put(Math.hypot(f.stand.x - p.x, f.stand.z - p.z) - .6, 1.1, { type: f.id, id: f.id, label: names[f.id] });
      put(to(plan.stage) - .6, 2.3, { type: 'busker', id: 'busker', label: `Tip the musician · 10 cr` });
      if (critter) put(to(critter.position), 1.9, { type: 'critter', id: 'critter', label: 'Pet the station’s mascot' });
      put(Math.max(0, p.z + END - 1.6), 1.6, { type: 'look', id: 'look', label: 'Look out of the window' });
      return list.sort((a, b) => a[0] - b[0])[0]?.[1] || null;
    },
    use(mode, it) {
      const g = game, now = env.interaction(mode.me.pos);
      if (g.mode !== mode || now?.id !== it.id) return;
      if (it.type === 'gate') return g.leaveConcourse(mode);
      if (it.type === 'shop') return it.shop.shut ? g.ui.toast(it.shop.id === 'command' ? 'Nobody here takes commissions' : 'Shuttered. This station has no berths for sale', '#8fa6b8') : (g.ui.sel = null, g.ui.openStation(station, space, it.shop.id));
      if (it.type === 'person') return meet(mode, it.m);
      if (it.type === 'found') { errand.got = 1; if (art.glint) art.glint.visible = false; g.audio.loot(1); return g.ui.toast(`Found ${errand.what} · take it back to ${folk.giver.name}`, '#ffd34d'); }
      if (it.type === 'arcade') return playArcade(g, { target: cabinetScore(), champion: P.arcade?.[key] > record0 ? 'you' : champion, onScore: n => scored(mode, n) });
      if (it.type === 'vending') return g.ui.handlers.buymed.call(g.ui);
      if (it.type === 'notice') return notice();
      if (it.type === 'memorial') return g.ui.dialog(fac.name, 'Set in the deck when the station was commissioned', `<p><i>“${esc(fac.motto)}”</i></p><p>${esc(station.name)}, ${esc(sys.name)} system. Under the names of the builders, someone has scratched a heart and tomorrow’s date.</p>`, [{ label: 'Close', fn: () => g.ui.close() }]);
      if (it.type === 'busker') return tip();
      if (it.type === 'critter') { critter.userData.happy = 2.5; g.audio.voice(210, 260, .5, .07, 'sine'); g.audio.voice(180, 170, .9, .05, 'sine', 0, .3); if (!env.petted) { env.petted = true; g.addXP(8, null); } return g.ui.toast('It leans into your hand and makes a sound like a small engine', '#ffb8e0'); }
      if (it.type === 'look') {
        const world = space.planets[0]?.data?.name; g.ui.toast(world ? `${world} turns slowly below. Nobody at the rail is in a hurry` : 'Stars, all the way down', '#9fd8ff');
        if (!looked) { looked = true; const first = record(P, 'concourses', station.name); if (first) { g.addXP(30 + lvl * 6, null); g.codexNote(first); } }
      }
    },
    update(dt, mode) { crowd(dt, mode); },
    scored,
    dispose() { view?.dispose(); },
  };

  function notice() {
    const near = U.systems.filter(s => s.id !== sys.id).sort((a, b) => Math.hypot(a.x - sys.x, a.y - sys.y) - Math.hypot(b.x - sys.x, b.y - sys.y)).slice(0, 5), r = new RNG(hashInts(station.seed, Math.floor(P.time / 600), 7));
    const bits = r.shuffle(['Lost: one glove. Found: a different glove.', 'Choir practice moved to cargo bay 3. The echo is better.', 'Will the owner of the green shuttle please stop.', 'Rockfall champion ' + champion + ' accepts all challengers.', 'Free to good home: eleven kittens? (species unclear)', 'Do not feed the mascot. It is lying to you.', 'Wanted: someone tall.']).slice(0, 3);
    const tips = near.map(s => `<li><b>${esc(s.name)}</b> · level ${s.level} · ${s.owner === null ? 'unclaimed' : esc(U.factions[s.owner].name)}</li>`).join('');
    if (!env.noticed) { env.noticed = true; const add = near.filter(s => !P.discovered.includes(s.id))[0]; if (add) { P.discovered.push(add.id); game.progress('cartographer'); game.ui.toast(`${add.name} added to your map`, '#9fd8ff'); } }
    game.ui.dialog('Notice board', station.name, `<p>${bits.map(esc).join('<br>')}</p><p><b>Nearby systems</b></p><ul>${tips}</ul>`, [{ label: 'Close', fn: () => game.ui.close() }]);
  }
  function tip() {
    if (P.credits < 10) return game.ui.toast('You need 10 cr', '#ff7a5a');
    if (game.mode.time < tipped) return;
    game.addCredits(-10); tipped = game.mode.time + 5;
    const tune = TUNES[(station.seed + Math.floor(P.time / 60)) % TUNES.length], root = 262 * 2 ** ((station.seed % 5) / 12);
    tune.forEach((n, i) => { const f = root * 2 ** (n / 12); game.audio.voice(f, f, .42, .09, 'triangle', 0, i * .24); if (i % 3 === 0) game.audio.voice(f / 2, f / 2, .8, .05, 'sine', 0, i * .24); });
    if (!env.tipped) { env.tipped = true; game.addXP(12 + lvl * 2, null); }
    game.ui.toast(`${folk.busker.name} nods and plays one for you`, '#ffd98a');
  }
  function scored(mode, n) {
    const before = cabinetScore(), beat = n > before, first = beat && !(P.arcade?.[key] > record0);
    if (beat) (P.arcade ??= {})[key] = n;
    const cr = first ? 150 + lvl * 60 : 0;
    if (first) { game.addCredits(cr, 'arcade prize'); game.addXP(40 + lvl * 8, null); game.audio.level(); game.codexNote(record(P, 'arcade', station.name)); }
    if (beat) game.save(false);
    // Leave the last frame up for a moment before the result.
    setTimeout(() => {
      if (game.mode !== mode || !game.ui.overlay.querySelector('.arcade')) return;
      game.ui.dialog('Rockfall', `You scored ${n}`, `<p>${first ? `A new station record! ${esc(champion)} will be furious. The cabinet pays out <b>${cr} cr</b>.` : beat ? 'You beat your own record.' : `The record is ${before}. ${before - n < 60 ? 'So close.' : 'It gets faster the longer you last.'}`}</p>`,
        [{ label: 'Play again', fn: () => playArcade(game, { target: cabinetScore(), champion: P.arcade?.[key] > record0 ? 'you' : champion, onScore: s => scored(mode, s) }) }, { label: 'Walk away', fn: () => game.ui.close() }]);
    }, 700);
  }

  // Everyone you can talk to. The errand decides whether they have something particular to say.
  function meet(mode, m) {
    const g = game, close = { label: 'Close', fn: () => g.ui.close() }, sub = `${esc(m.npc.speciesName)} ${esc(title(m.npc.role))}`;
    if (m.kind === 'crew') return g.ui.crewTalk(m.npc);
    if (m.kind === 'giver' && !errand.paid) {
      if (ready(errand)) {
        const cr = pay(lvl); errand.paid = true; g.addCredits(cr, 'errand'); g.addXP(35 + lvl * 9, null); g.progress('jobs'); g.orderProgress('errand'); g.audio.loot(2); g.save(false);
        return g.ui.dialog(m.npc.name, sub, `<p>${thanks(errand)}</p><p class="gold">+${cr} cr</p>`, [close], m.npc);
      }
      if (errand.on) return g.ui.dialog(m.npc.name, sub, `<p>“${pitch(errand, esc(receiver().npc.name))}”</p><p class="muted">${esc(line(errand, receiver().npc.name))}</p>`, [close], m.npc);
      return g.ui.dialog(m.npc.name, sub, `<p>“${pitch(errand, esc(receiver().npc.name))}”</p>`, [{ label: `Happy to help (${pay(lvl)} cr)`, fn: () => { errand.on = true; if (art.glint && errand.type === 'lost') art.glint.visible = true; g.ui.close(); g.ui.toast(line(errand, receiver().npc.name), '#ffd34d'); } }, { label: 'Not right now', fn: () => g.ui.close() }], m.npc);
    }
    if (errand.on && !errand.paid && errand.type === 'parcel' && !errand.got && m === receiver()) {
      errand.got = 1; g.audio.loot(1);
      return g.ui.dialog(m.npc.name, sub, `<p>“For me? Oh, it’s ${errand.what}. About time. Tell ${esc(folk.giver.name)} we’re <i>nearly</i> even.”</p><p class="muted">Go back to ${esc(folk.giver.name)}.</p>`, [close], m.npc);
    }
    if (errand.on && !errand.paid && errand.type === 'ask' && errand.got < errand.need && !errand.met.includes(m.npc.id)) {
      const a = ASK[errand.ask].a[errand.got]; errand.met.push(m.npc.id); errand.got++;
      return g.ui.dialog(m.npc.name, sub, `<p>${a}</p><p class="muted">${esc(line(errand))}</p>`, [close], m.npc);
    }
    g.ui.talk(m.npc, mode, m);
  }

  // ---------------- People ----------------
  function person(npc, kind, at, yaw, opts = {}) {
    const tint = npc.faction !== null ? U.factions[npc.faction].color : 0x5a6474, mesh = buildCharacter(U.species[npc.species], npc.seed, kind === 'crew' ? 0x397999 : tint, { role: npc.role, unarmed: true, jointed: true, traits: npc.traits, ...(kind === 'crew' ? { companion: true, fieldHead: true } : {}) });
    mesh.position.set(at.x, 0, at.z); mesh.rotation.y = yaw; env.scene.add(mesh);
    // `alive` and `mesh` are what hiring someone from the talk menu expects to find.
    const m = { npc, kind, mesh, pos: mesh.position, home: { ...at }, yaw, path: [], wait: 2 + (npc.seed % 70) / 10, t: npc.seed % 13, alive: true, ...opts };
    people.push(m); return m;
  }
  const spots = r => { const s = r.pick([...plan.shops.map(o => ({ ...o.stand, yaw: -o.side * Math.PI / 2 })), { x: r.range(-5, 5), z: -26.8, yaw: 0 }, { x: r.range(4.6, 6), z: r.range(-24, 24), yaw: r.range(0, 6) }, { x: r.range(-6, -4.6), z: r.range(-22, 24), yaw: r.range(0, 6) }]); return { ...s, z: s.z + r.range(-1.6, 1.6) }; };
  function crowd(dt, mode) {
    const me = mode?.me?.pos, t = mode?.time || 0, r = mode?.rng;
    for (let i = people.length - 1; i >= 0; i--) if (!people[i].alive) people.splice(i, 1);
    for (const m of people) {
      const p = m.pos, d = me ? p.distanceTo(me) : 20; m.t += dt;
      const talk = me && d < 2.6 && !m.path.length;
      if (m.kind === 'walker' && r) {
        if (!m.path.length && !talk && (m.wait -= dt) <= 0) { const s = spots(r); m.path = plan.route(p, s); m.yaw = s.yaw; m.wait = r.range(5, 16); m.t = r.range(0, 5); }
        if (m.path.length) {
          const x = p.x, z = p.z, dx = m.path[0].x - x, dz = m.path[0].z - z, l = Math.hypot(dx, dz), ahead = me && d < 1.5 && (me.x - x) * dx + (me.z - z) * dz > 0;
          const k = ahead ? 0 : Math.min(1, 1.75 * dt / Math.max(.001, l));
          if (l > .05) face(m.mesh, Math.atan2(-dx, -dz), dt);
          p.x += dx * k; p.z += dz * k; if (k >= 1 || l < .05) m.path.shift();
          if (d < 34) crewPose(m.mesh, dt, travel(m.mesh, dt, p.x - x, p.z - z));
          continue;
        }
      }
      if (d > 34) continue; // too far to see them move
      if (m.kind === 'sitter' || m.kind === 'crew') { const [a, s] = mealAt(m.t); face(m.mesh, m.yaw, dt); crewPose(m.mesh, dt, {}, m.kind === 'sitter' && m.t % 40 > 22 ? 'Sit' : a, s, 1); continue; }
      face(m.mesh, talk || (m.kind === 'keeper' && d < 5) ? Math.atan2(p.x - me.x, p.z - me.z) : m.yaw, dt);
      const act = m.kind === 'busker' ? 'Console' : talk || (m.kind === 'keeper' && d < 5) ? (m.t % 6 < 3 ? 'Talk' : 'Listen') : m.kind === 'keeper' ? (m.npc.seed % 2 ? 'Console' : 'Inspect') : m.npc.seed % 3 ? 'Listen' : 'Talk';
      if (m.act !== act) { m.act = act; m.at = 0; } m.at = (m.at || 0) + dt;
      crewPose(m.mesh, dt, {}, act, m.at, Math.min(1, m.at * 3));
    }
    if (!art) return;
    art.globe.rotation.y += dt * .25; art.halo.rotation.z += dt * .12;
    const giver = people.find(m => m.kind === 'giver'), to = errand.on && errand.type === 'parcel' && !errand.got ? receiver() : ready(errand) || !errand.on ? giver : null;
    art.mark.visible = !!to && !errand.paid;
    if (to) art.mark.position.set(to.pos.x, (to.mesh.userData.height || 2.3) + .75 + Math.sin(t * 3) * .1, to.pos.z);
    if (art.glint) { art.glint.visible = errand.on && errand.type === 'lost' && !errand.got; art.glint.material.opacity = .55 + Math.sin(t * 5) * .4; }
    if (critter) {
      const u = critter.userData; u.happy = Math.max(0, (u.happy || 0) - dt); u.rest = (u.rest || 0) - dt;
      const near = me && critter.position.distanceTo(me) < 2.2, to2 = u.to;
      let sp = 0;
      if (!near && !u.happy && to2 && u.rest <= 0) { const dx = to2.x - critter.position.x, dz = to2.z - critter.position.z, l = Math.hypot(dx, dz); if (l < .2) { u.to = null; u.rest = 2 + Math.random() * 6; } else { sp = 1.3; critter.position.x += dx / l * sp * dt; critter.position.z += dz / l * sp * dt; critter.rotation.y = Math.atan2(-dx, -dz); } }
      else if (!to2) u.to = { x: (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 1.6), z: critter.position.z + (Math.random() - .5) * 16 };
      if (u.to) u.to.z = Math.max(-26, Math.min(26, u.to.z));
      if (me && near) critter.rotation.y = Math.atan2(critter.position.x - me.x, critter.position.z - me.z);
      critter.position.y = u.happy ? Math.abs(Math.sin(t * 9)) * .16 : 0;
      animateCreature(critter, dt, { speed: sp * 2 });
    }
  }

  // ---------------- The hall ----------------
  env.build = scene => {
    env.scene = scene; art = {};
    const accent = new THREE.Color(fac.color), hot = '#' + accent.clone().lerp(new THREE.Color(0xffffff), .35).getHexString(), tone = folk.pirate ? { wall: 0x7a5c50, trim: 0x4a3a34, floor: 0x4a403a, warm: 0xff8a4a } : { wall: 0xb9c4d0, trim: 0x46546a, floor: 0x5c687a, warm: 0xffd9a8 };
    const r = new RNG(hashInts(station.seed, 17)), shell = new THREE.Group(); scene.add(shell);
    const block = (c, ...a) => beam(shell, c, ...a), light = (c, x, y, z, w, h, d) => beam(shell, c, x, y, z, w, h, d, 0, true);
    scene.background = new THREE.Color(0x05080f);
    scene.add(new THREE.HemisphereLight(0xdfeaff, folk.pirate ? 0x5a3a2a : 0x4a5262, folk.pirate ? 2.1 : 2.9));
    const sun = new THREE.DirectionalLight(tone.warm, folk.pirate ? 1.5 : 2.1); sun.position.set(6, 12, 8); scene.add(sun);
    // Floor, runner and inlays.
    block(tone.floor, 0, -.12, 0, HALF * 2 + DEPTH * 2 + 1, .24, END * 2 + 1);
    for (let z = -END + 2; z < END; z += 4) for (const s of [-1, 1]) { block(tone.trim, s * 6.7, .005, z, 3.4, .02, 3.7); block(folk.pirate ? 0x5c5048 : 0x7b8899, s * 3.1, .005, z, 2.5, .02, 3.7); }
    for (const s of [-1, 1]) { light(accent.getHex(), s * 4.62, .02, 0, .07, .02, END * 2); light(accent.getHex(), s * (HALF - .12), .06, 0, .05, .06, END * 2); }
    // Walls above the shops, piers between them, and a ribbed vault.
    for (const s of [-1, 1]) {
      block(tone.wall, s * (HALF + .3), 7.7, 0, .6, 4.4, END * 2);
      block(tone.trim, s * (HALF + .02), 5.62, 0, .3, .34, END * 2); light(tone.warm, s * (HALF - .12), 5.42, 0, .06, .05, END * 2);
      for (const z of [28, 14.5, 1.5, -11.5, -26.2]) { const w = Math.abs(z) > 20 ? (z > 0 ? 5 : 7.4) : 3.4; block(tone.wall, s * (HALF + .5), 2.8, z, 1, 5.6, w); block(tone.trim, s * (HALF - .02), .5, z, .1, 1, w); light(accent.getHex(), s * (HALF - .04), 3.6, z, .08, 2, .1); }
      for (let z = -27; z <= 27; z += 6) { block(tone.trim, s * (HALF - 1.2), 9.1, z, 3.8, .3, .5, s * -.42); block(0x9fc4e8, s * (HALF + .02), 8, z + 3, .1, 1.7, 3.6); }
    }
    block(tone.trim, 0, 10.05, 0, HALF * 2 + 2, .3, END * 2);
    for (let z = -27; z <= 27; z += 6) { block(tone.wall, 0, 9.78, z, 12, .3, .6); light(0xeaf4ff, 0, 9.6, z + 3, 7.5, .06, .5); }
    // Shops.
    for (const { shop: S, npc } of folk.keepers) {
      const { side: s, z } = S, cx = s * (HALF + DEPTH / 2 + .6), back = s * (HALF + DEPTH), c = new THREE.Color(S.color).getHex();
      block(tone.trim, back, 2.8, z, .3, 5.6, 9.6); block(tone.trim, cx, 5.55, z, DEPTH, .2, 9.6);
      for (const e of [-1, 1]) block(tone.trim, cx, 2.8, z + e * 4.75, DEPTH, 5.6, .2);
      block(tone.trim, s * (HALF - .02), 4.72, z, .34, 1.3, 9.4);
      signs(scene, S.title, V(s * (HALF - .22), 4.74, z), -s * Math.PI / 2, 5.4, 1.02, S.color);
      if (S.shut) { for (let k = 0; k < 9; k++) block(k % 2 ? 0x56606e : 0x47515f, s * (HALF + .12), .25 + k * .47, z, .14, .45, 9.2); signs(scene, 'Closed', V(s * (HALF - .02), 2.1, z), -s * Math.PI / 2, 2.4, .5, '#8fa6b8'); continue; }
      light(c, s * (HALF + .3), 4, z, .08, .06, 9); light(c, s * (HALF + 1.2), 5.4, z, .8, .06, 7);
      // Counter.
      block(tone.wall, s * (HALF + .95), .55, z, .9, 1.1, 7.4); block(0x1c2430, s * (HALF + .9), 1.13, z, 1.15, .08, 7.7); light(c, s * (HALF + .48), .2, z, .05, .07, 7.2);
      block(0x1c2430, s * (HALF + .95), 1.36, z + 2.2, .12, .4, .7); light(0x7ff3ff, s * (HALF + 1.03), 1.38, z + 2.2, .02, .3, .58);
      stock(S.id, s, z, back, c);
      person(npc, 'keeper', S.keeper, s * Math.PI / 2, { shop: S });
    }
    function stock(id, s, z, back, c) {
      const X = back - s * .45, cols = [0xd8623f, 0x4fa8c8, 0xe0b84a, 0x6fae6a, 0x9a78c8, 0xc8ccd2];
      if (['market', 'bar', 'services', 'commodities'].includes(id)) for (let k = 0; k < 3; k++) {
        const y = 1.35 + k * 1.15; block(0x3a4656, X, y, z, .7, .07, 8.4); light(c, X - s * .33, y - .05, z, .03, .03, 8.2);
        for (let i = 0; i < 15; i++) {
          const w = z - 3.9 + i * .56, col = cols[r.int(0, 5)];
          if (id === 'bar') { const b = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, r.range(.36, .62), 8), mat(col, { emissive: col, ei: .35, rough: .25 })); b.position.set(X, y + .28, w); shell.add(b); }
          else if (id === 'market') { const L = r.range(.35, .52); block(0x2b323c, X, y + .3, w, .12, .14, L); block(col, X - s * .05, y + .3, w + .08, .1, .16, .14); block(0x59636f, X, y + .2, w - .06, .08, .2, .08); }
          else block(id === 'services' ? [0xe8eef2, 0x7ff3ff, 0xd8626a][i % 3] : col, X, y + .2, w, .4, r.range(.22, .42), r.range(.28, .46));
        }
      }
      if (id === 'services') { block(0xe8eef2, s * (HALF + 2), .5, z - 3.2, 1, .5, 2); light(0xff5a6a, X - s * .4, 4.7, z, .05, .8, .22); light(0xff5a6a, X - s * .4, 4.7, z, .05, .22, .8); }
      if (id === 'missions' || id === 'command') for (const k of [-1, 0, 1]) signs(scene, id === 'missions' ? ['Bounties', 'Deliveries', 'Surveys'][k + 1] : ['Rank', fac.name.slice(0, 16), 'Front'][k + 1], V(back - s * .2, 3, z + k * 2.9), -s * Math.PI / 2, 2.6, 1.5, S0(id), true);
      if (id === 'workshop') { block(0x424c58, X - s * .5, 1, z - 2.6, 1.4, 2, 1.8); light(0xff9d4f, X - s * 1.22, 1.3, z - 2.6, .04, .5, 1); for (let i = 0; i < 11; i++) block([0x9aa6b4, 0xd8903f][i % 2], X, 2.6 + (i % 3) * .5, z - .8 + i * .42, .08, r.range(.3, .7), .1); block(0x5a3f2c, X - s * .3, .9, z + 2.4, 1.2, .1, 2.6); }
      if (id === 'shipyard') { const h = new THREE.Group(); h.position.set(s * (HALF + 3.2), 2.5, z); const m = new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: .75 }); for (const [g, x, y, w] of [[new THREE.ConeGeometry(.5, 2.2, 7), 0, 0, 0], [new THREE.BoxGeometry(2.2, .8, .06), 0, -.5, 0]]) { const o = new THREE.Mesh(g, m); o.position.set(x, y, w); h.add(o); } h.rotation.set(.3, .4, 1.57); scene.add(h); art.ship = h; }
    }
    function S0(id) { return id === 'missions' ? '#ff8f6b' : hot; }
    // Planters, benches, the hologram and stage.
    const leaf = [0x4f9a5a, 0x6fbf6a, 0x3f8a72].map(c => litMat({ color: c, side: THREE.DoubleSide, roughness: .8 }));
    for (const z of [15, -12]) {
      block(tone.wall, 0, .45, z, 2.5, .9, 5); block(0x3a2c22, 0, .88, z, 2.2, .08, 4.7); light(accent.getHex(), 0, .1, z, 2.56, .06, 5.06);
      for (let i = 0; i < 16; i++) { const h = r.range(.7, 1.9), g = i % 3 ? new THREE.DodecahedronGeometry(r.range(.34, .62), 0) : new THREE.ConeGeometry(r.range(.16, .36), h, 5, 1, true), o = new THREE.Mesh(g, leaf[i % 3]); o.position.set(r.range(-.8, .8), i % 3 ? r.range(1.05, 1.7) : .9 + h / 2, z + r.range(-2, 2)); o.rotation.set(r.range(-.3, .3), r.next() * 6, r.range(-.3, .3)); shell.add(o); }
      for (const s of [-1, 1]) { block(0x5b6675, s * 1.95, .44, z, .7, .1, 3.5); for (const k of [-1.4, 1.4]) block(tone.trim, s * 1.95, .2, z + k, .5, .4, .12); }
    }
    const holo = plan.boxes.find(b => b.tag === 'holo'), hz = (holo.minZ + holo.maxZ) / 2, ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, 1, 24), mat(tone.wall, { rough: .5 })); ped.position.set(0, .5, hz); scene.add(ped);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, .05, 6, 40), mat(accent.getHex(), { emissive: accent.getHex(), ei: 1.6 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.03, hz); scene.add(rim);
    art.globe = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), new THREE.MeshBasicMaterial({ color: accent.clone().lerp(new THREE.Color(0x9fe8ff), .5), wireframe: true, transparent: true, opacity: .55 })); art.globe.position.set(0, 3.3, hz); scene.add(art.globe);
    art.halo = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.15, 48), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false })); art.halo.rotation.x = 1.25; art.halo.position.copy(art.globe.position); scene.add(art.halo);
    const gl = glowSprite(accent.getHex(), 6, .28); gl.position.copy(art.globe.position); scene.add(gl);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, .12, 20), mat(0x5a4632, { rough: .7 })); st.position.set(plan.stage.x, .06, plan.stage.z); scene.add(st);
    // Fixtures on the piers.
    for (const f of plan.fixtures) {
      const x = f.x, z = f.z, s = f.side, front = x - s * .62;
      if (f.id === 'arcade') {
        block(0x5a2f8a, x, 1.05, z, 1, 2.1, 1.3); block(0x2a1740, x - s * .3, 1.02, z, .8, .12, 1.2, s * .2); light(0xff5ad0, front + s * .1, 2, z, .1, .26, 1.24);
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const G = newGame(station.seed); for (let i = 0; i < 260; i++) { step(G, .03, 0); if (G.over) { G.over = false; } } draw(cv.getContext('2d'), G, cabinetScore());
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const scr = new THREE.Mesh(new THREE.PlaneGeometry(.92, .74), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(front + s * .09, 1.5, z); scr.rotation.y = -s * Math.PI / 2; scene.add(scr);
      } else if (f.id === 'vending') { block(0x2f6f8f, x, 1.1, z, 1, 2.2, 1.4); light(0xbff4ff, front + s * .1, 1.3, z - .15, .04, 1.4, .9); for (let i = 0; i < 12; i++) block([0xd8623f, 0xe0b84a, 0x6fae6a][i % 3], front + s * .06, .8 + Math.floor(i / 4) * .42, z - .48 + (i % 4) * .22, .05, .26, .15); light(0xff5a6a, front + s * .08, 1.5, z + .52, .04, .2, .12); }
      else if (f.id === 'notice') signs(scene, 'Notices', V(x - s * .2, 2, z), -s * Math.PI / 2, 2.3, 1.4, '#ffd34d', true);
      else if (f.id === 'memorial') { block(tone.wall, x, .5, z, 1.3, 1, 1.7); const o = new THREE.Mesh(new THREE.OctahedronGeometry(.62, 0), mat(accent.getHex(), { metal: .7, rough: .3 })); o.position.set(x, 1.9, z); o.scale.y = 1.6; scene.add(o); block(0xd9b36a, x - s * .67, .6, z, .03, .4, 1); }
      else for (const [a, b, c, w] of [[-.35, .45, -.5, .9], [.2, .4, .5, .8], [-.1, 1.2, -.2, .7]]) block([0x6a5236, 0x46606a, 0x7a4632][Math.floor(r.next() * 3)], x + s * a * .5, b, z + c, w, w, w);
    }
    // Dock gate.
    block(tone.wall, 0, 5, END + .3, HALF * 2 + 1, 10, .5);
    for (const s of [-1, 1]) { block(0x59636f, s * 1.5, 2.1, END - .02, 2.9, 4.2, .2); for (let k = 0; k < 4; k++) block(k % 2 ? 0x22262c : 0xe0a030, s * (.45 + k * .68), .45, END - .14, .6, .3, .04); }
    light(0x7ee08a, 0, 4.4, END - .1, 6.2, .1, .1); signs(scene, 'Your ship', V(0, 5.1, END - .1), Math.PI, 4.4, .82, '#7ee08a');
    // The great window.
    view = outlook(game, space, station);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 8.4), new THREE.MeshBasicMaterial({ map: view.texture, color: new THREE.Color(1.9, 1.9, 1.9) })); glass.position.set(0, 5, -END - .35); scene.add(glass);
    for (let k = -2; k <= 2; k++) block(tone.trim, k * 4.2, 5, -END - .1, .2, 9.6, .3);
    block(tone.trim, 0, .4, -END - .05, HALF * 2, .8, .5); block(tone.trim, 0, 9.5, -END - .05, HALF * 2, .8, .5); block(0x9aa6b4, 0, 1.12, -END + .75, HALF * 2, .07, .07); for (let k = -4; k <= 4; k++) block(0x59636f, k * 2, .55, -END + .75, .06, 1.1, .06);
    // Coloured light from the shopfronts, as many as the graphics preset allows.
    folk.keepers.filter(k => !k.shop.shut).sort((a, b) => Math.abs(a.shop.z - 8) - Math.abs(b.shop.z - 8)).slice(0, Q.lights).forEach(({ shop: S }) => { const l = new THREE.PointLight(new THREE.Color(S.color).lerp(new THREE.Color(0xffffff), .4), 34, 15, 1.3); l.position.set(S.side * (HALF + .9), 3.6, S.z); scene.add(l); });
    bake(shell);

    folk.walkers.forEach((n, i) => { const s = spots(r); person(n, 'walker', s, s.yaw, { wait: i * 1.7 }); });
    person(folk.giver, 'giver', { x: 3.4, z: 23.4 }, Math.PI * .8);
    folk.sitters.forEach((n, i) => { const b = plan.benches[i]; person(n, 'sitter', { x: b.x, z: b.z + (i % 2 ? .9 : -.7) }, b.yaw); });
    const b = person(folk.busker, 'busker', plan.stage, Math.PI * .85); b.pos.y = .12;
    // Crew with nothing to do come along and take the last bench.
    P.crew.filter(c => !c.posting && !c.injured && !space.ships.some(s => s.alive && s.crew === c)).slice(0, 2).forEach((c, i) => person(c, 'crew', { x: plan.benches[3].x, z: plan.benches[3].z + (i ? 1 : -.8) }, plan.benches[3].yaw));
    critter = buildCreature(hashInts(station.seed, 5), 1, 'beast'); critter.scale.multiplyScalar(.3); critter.position.set(-5, 0, 17); scene.add(critter);
    art.mark = new THREE.Group(); const mk = mat(0xffd34d, { emissive: 0xffc020, ei: 1.6 }), bar = new THREE.Mesh(new THREE.CylinderGeometry(.075, .045, .34, 8), mk), dot = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), mk); bar.position.y = .16; dot.position.y = -.12; art.mark.add(bar, dot); scene.add(art.mark);
    if (errand.type === 'lost') { const h = plan.hides[errand.spot]; art.glint = glowSprite(0xffe08a, .9, .8); art.glint.position.set(h.x, .35, h.z); scene.add(art.glint); }
    crowd(0, null);
    return { pos: V(0, 0, END - 5), yaw: 0 };
  };
  return env;
}
