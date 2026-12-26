import * as THREE from 'three';
import { discovery, leaveDeck } from './exploration.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { genUniverse, getSystem, dist } from './gen/universe.js';
import { genItem } from './gen/items.js';
import { newPlayer, gainXP, shipStats, changeRep, cargoUsed, SHIP_SLOTS, PERSONAL_SLOTS, slotAccepts } from './player.js';
import { Comms } from './comms.js';
import { announcePromotion } from './away.js';
import { restoreStanding } from './supplier.js';
import { tickRoutes } from './routes.js';
import { prepareRewards } from './rewards.js';
import { recover } from './crew.js';
import { advance, record } from './career.js';
import { ensureWar, tickWar, pushFront, killPush, warDay, frontAt } from './war.js';
import { ensureEvents, tickEvents, EVENTS, startEvent, shortageHere, deliver, PREMIUM } from './events.js';
import { ensureOrders, progressOrder, orderText, orderReward } from './orders.js';
import { serving, addMerit, killMerit, requisition, warBonus, rankOf, resign } from './commission.js';
import { makeRival, rivalDown } from './rivals.js';
import { progressStories, finishStory, storyOf } from './crew-stories.js';
import { soberUp } from './cantina.js';
import { trail, addClue, nextBeacon, LORE, BEACONS, RIFT_AT, riftSystem, hasKey, removeBeacon } from './precursor.js';
import { riftState, enterRift, leaveRift, bank, bankValue, tierMods, MODS, waves } from './rift.js';
import { previewHull, transferHull } from './refit.js';
import { HULL_CLASSES, TIERS } from './data.js';
import { COMMODITIES } from './gen/items.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { Music } from './music.js';
import { SpaceMode } from './space.js';
import { OnFootMode } from './onfoot.js';
import { makeCabin, cabinBlock } from './cabin.js';
import { makeGroundEnv } from './ground.js';
import { makeTempleEnv } from './temple.js';
import { digest } from './fishing.js';
import { makeConcourse } from './concourse.js';
import { makeCavernEnv } from './cavern.js';
import { makeReefEnv } from './reef.js';
import { makeSkyEnv } from './sky.js';
import { makeInteriorEnv } from './interior.js';
import { planetTexture, nebulaTexture, starfield, glowSprite, litMat, texJobs } from './models.js';
import { Q, PRESETS, detectTier, FrameGovernor, applyPreset } from './quality.js';
import { Touch } from './touch.js';
import { loadHeroes } from './heroes.js';
import { RNG } from './rng.js';

const SAVE_KEY = 'starward-save-v1';
// Seconds the jump drive takes to spool up when hostiles are close.
const JUMP_SPOOL = 4;

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.settings = { bloom: true, quality: 'auto', autoQuality: true, showFps: false };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('starward-settings') || '{}')); } catch (e) {}
    const coarse = matchMedia('(pointer: coarse)').matches;
    const aa = !coarse && devicePixelRatio < 1.5 && this.settings.quality !== 0;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: aa, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    let tier = this.settings.quality === 'auto' ? detectTier(this.renderer) : +this.settings.quality;
    if (this.settings.quality === 'auto' && this.settings.autoTier !== undefined) tier = Math.min(tier, this.settings.autoTier);
    this.tier = tier; applyPreset(tier);
    if (!Q.lambert) loadHeroes(); // hero models load in the background (not on Low, which never shows them); crew can switch rigs after spawn
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.5, 0.82);
    const bloomSize = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w, h) => bloomSize(Math.max(64, Math.round(w * Q.bloomRes * 2)), Math.max(64, Math.round(h * Q.bloomRes * 2)));
    this.composer.addPass(this.renderPass); this.composer.addPass(this.bloom);
    // The bloom pass changes targets. Bind its result before clearing depth.
    this.helmPass = {
      enabled: false, needsSwap: false, setSize() {},
      render: (renderer, write, read) => {
        renderer.setRenderTarget(read);
        this.drawHelm();
      },
    };
    this.composer.addPass(this.helmPass);
    this.composer.addPass(new OutputPass());
    this.governor = new FrameGovernor(this);
    this.applyResolution();
    this.modes = [];
    this.input = new Input(this.canvas);
    this.input.canLock = () => !!this.mode && !this.mode.death && !this.ui.modal && !this.touch.active;
    this.touch = new Touch(this); this.input.touchSource = this.touch;
    // Esc (or alt-tab) frees the mouse without a key event reaching the page: pause instead of
    // letting the cursor take over steering.
    this.input.onLockLost = () => { if (this.mode && !this.ui.modal && !this.jumping && !this.touch.active) { this.lockLostAt = performance.now(); this.ui.pause(); } };
    this.input.onKey = () => { if (this.touch.active) { this.touch.active = false; this.input.touchActive = false; document.body.classList.remove('is-touch'); this.touch.refreshVisible(); } };
    this.audio = new Audio();
    this.comms = new Comms(this);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.audio.ambience?.update(null,0); this.comms.stop(); }
    });
    this.music = new Music(this);
    if (this.settings.sfxVol !== undefined) this.audio.vol = 0.35 * this.settings.sfxVol;
    this.ui = new UI(this);
    this.clock = new THREE.Clock();
    addEventListener('resize', () => this.resize());
    // Browsers only allow sound after a user gesture: any click, key or tap unlocks music and effects.
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { this.audio.ensure(); this.music.unlock(); }, { passive: true });
    this.canvas.addEventListener('click', () => { this.audio.ensure(); if (!this.ui.modal && this.mode && !this.touch.active) this.input.requestLock(); });
    addEventListener('keydown', () => this.audio.ensure(), { once: true });
    addEventListener('touchend', () => this.audio.ensure(), { once: true });
    this.fpsEl = document.getElementById('fps');
    this.texJobs = texJobs; this.getSystem = (id) => getSystem(this.U, id);
    this.buildTitleScene();
    this.ui.title();
    this.saveTimer = 60;
    this.loop();
  }
  get mode() { return this.modes[this.modes.length - 1]; }
  applyResolution() {
    const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, Q.maxDpr) * this.governor.scale);
    const width=Math.floor(innerWidth*dpr), height=Math.floor(innerHeight*dpr);
    if (this.resWidth===innerWidth && this.resHeight===innerHeight && this.resDpr===dpr && this.resTier===this.tier) return;
    this.resWidth=innerWidth; this.resHeight=innerHeight; this.resDpr=dpr; this.resTier=this.tier;
    // CSS sizes the canvas. Resize the back buffer once and give the
    // compositor physical pixels at its original 1:1 pixel ratio.
    this.renderer.setDrawingBufferSize(innerWidth,innerHeight,dpr);
    this.composer.setSize(width,height);
  }
  setTier(t, auto) {
    if (t === this.tier) return;
    this.tier = t; applyPreset(t);
    for (const mode of this.modes) mode.syncVisuals();
    if (!Q.lambert) loadHeroes(); // raised from Low: fetch the hero models now (no-op if already loaded)
    if (auto) { this.settings.autoTier = t; this.ui.toast(`Graphics set to ${PRESETS[t].name} to keep things smooth`, '#9fd8ff'); }
    this.persistSettings();
    this.applyResolution();
  }
  persistSettings() { try { localStorage.setItem('starward-settings', JSON.stringify(this.settings)); } catch (e) {} }
  drawHelm() {
    const { scene, camera } = this.mode.cockpit, r = this.renderer;
    const auto = r.autoClear;
    r.autoClear = false;
    try { r.clearDepth(); r.render(scene, camera); }
    finally { r.autoClear = auto; }
  }
  renderFrame(scene, camera) {
    const info=this.renderer.info, measure=this.settings.showFps && info.autoReset;
    if (measure) { info.autoReset=false; info.reset(); }
    const surface=this.mode?.scene===scene && this.mode.env?.daylight;
    if (surface) surface.prepare(this.renderer,camera);
    else this.renderer.shadowMap.enabled=false;
    this.helmPass.enabled = !!this.mode?.prepareCockpit?.(camera);
    this.ui.hud.classList.toggle('seated', this.helmPass.enabled);
    if (this.mode && this.mode.proj) this.mode.proj.setCamera(camera, this.renderer), this.mode.proj.fxBudget = Q.fx;
    const useBloom = this.settings.bloom && Q.bloom;
    this.bloom.strength = this.mode?.env?.home ? 0.19 : 0.75;
    try {
      if (useBloom) { this.renderPass.scene = scene; this.renderPass.camera = camera; this.composer.render(); }
      else { this.renderer.render(scene, camera); if (this.helmPass.enabled) this.drawHelm(); }
    } finally {
      if (measure) info.autoReset=true;
    }
  }
  resize() {
    this.applyResolution();
    for (const m of this.modes) { m.camera.aspect = innerWidth / innerHeight; m.camera.updateProjectionMatrix(); }
    if (this.title) { this.title.camera.aspect = innerWidth / innerHeight; this.title.camera.updateProjectionMatrix(); }
    if (this.ui.draft) {
      const c = this.ui.draft.camera;
      c.aspect = innerWidth/innerHeight; c.updateProjectionMatrix();
    }
    if (this.ui.modal === 'menu' && this.ui.tab === 'galaxy') this.ui.drawMap();
  }
  buildTitleScene() {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 1, 300000);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(200000, 24, 12), new THREE.MeshBasicMaterial({ map: nebulaTexture(11, 0.62), side: THREE.BackSide })));
    scene.add(starfield());
    const pl = new THREE.Mesh(new THREE.SphereGeometry(900, 64, 32), litMat({ map: planetTexture({ biome: 'ocean', seed: 1234 }, Math.max(256, Q.planetRes)), roughness: 0.9 }));
    pl.position.set(700, -300, -3000); scene.add(pl); pl.add(glowSprite(0x8fc8ff, 2500, 0.5));
    const sun = new THREE.DirectionalLight(0xffeedd, 2.5); sun.position.set(-1, 0.4, 0.6); scene.add(sun); scene.add(new THREE.AmbientLight(0x404060, 0.4));
    this.title = { scene, camera, pl };
  }
  previewUniverse(seed) { if (!this._prev || this._prev.seed !== seed) this._prev = genUniverse(seed); return this._prev; }

  // ---------------- Lifecycle ----------------
  newGame(seed, name, species) {
    this.U = this.previewUniverse(seed);
    this.player = newPlayer(this.U, name);
    this.player.species = species; this.player.seed = Math.floor(Math.random() * 1e9);
    this.player.lastDock = { sysId: this.U.startSystem, stationId: 0 };
    this.player.systemId = this.U.startSystem;
    this.stockCache = {}; this.boardCache = {}; this.barCache = {};
    this.setupWorld();
    this.startSpace(this.U.startSystem, { type: 'undock', stationId: 0 });
    this.welcome = setTimeout(() => { const t = this.touch.active; this.ui.toast(t ? 'Welcome, captain. Left thumb steers, right thumb drags for throttle and roll.' : 'Welcome, captain. Click the view to capture the mouse. Press I for inventory, M for the galaxy map.', '#ffd34d'); this.ui.toast(t ? 'Fly close to the station and tap USE to dock for contracts, gear and crew.' : 'Dock at the station (fly close, press E) to find contracts, gear and crew.', '#9fd8ff'); }, 600);
    this.save(false);
  }
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  save(announce, patch) {
    if (!this.player) return;
    const m = this.mode;
    if (m && m.kind === 'space') m.savePlayerShip();
    if (m && m.savePlayer) m.savePlayer();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ seed: this.U.seed, player: patch ? { ...this.player, ...patch } : this.player }));
      this.persistSettings();
      if (announce) this.ui.toast('Game saved', '#7ee08a');
      return true;
    } catch (e) { if (announce) this.ui.toast('Could not save in this browser', '#ff7a5a'); return false; }
  }
  loadGame() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      this.U = genUniverse(d.seed); this.player = d.player;
      restoreStanding(this.U,this.player);
      this.setupWorld();
      this.player.surveyLens ??= false;
      this.player.mineralFilter ??= false;
      this.ui.modal = null; this.ui.overlay.style.display = 'none';
      this.stockCache = {}; this.boardCache = {}; this.barCache = {};
      const ld = this.player.lastDock || { sysId: this.player.systemId, stationId: 0 };
      const sys = getSystem(this.U, this.player.systemId);
      this.startSpace(this.player.systemId, sys.stations.length && ld.sysId === this.player.systemId ? { type: 'undock', stationId: ld.stationId } : { type: 'warp' });
      this.ui.toast('Flight record restored', '#7ee08a');
    } catch (e) { console.error(e); this.ui.toast('Save could not be loaded', '#ff7a5a'); }
  }
  // The living galaxy: war fronts and timed events. Both are saved on the player.
  setupWorld() {
    const P = this.player;
    P.codex ??= {};
    ensureWar(this.U, P);
    ensureEvents(this.U, P);
    ensureOrders(P, this.U.seed);
    P.rivals ??= [];
    this.worldDay = warDay(P);
  }
  // A new set of captain's orders every hour of play.
  ordersTick() {
    if (this.player && ensureOrders(this.player, this.U.seed)) this.ui.toast("New captain's orders · see Missions (J)", '#ffd34d');
  }
  orderProgress(kind, n = 1, key) {
    const P = this.player;
    if (P) for (const c of progressStories(P, kind, n, key)) this.ui.toast(`${c.name} wants a word · open Crew`, '#ffd34d', { milestone: true });
    if (!P?.orders) return;
    const res = progressOrder(P, kind, n, key);
    for (const it of res.done) {
      const cr = orderReward(P, it);
      P.credits += cr;
      this.ui.toast(`Order complete · ${orderText(it)} · +${cr} cr`, '#ffd34d', { reward: { credits: cr } });
      this.addXP(40 + P.level * 8, null);
    }
    if (res.all) {
      const r = new RNG(Date.now()), parts = 10 + P.level * 2;
      P.parts = (P.parts || 0) + parts;
      this.giveItem(genItem(r, { level: P.level + 1, tier: r.int(3, 5) }), true);
      this.ui.toast(`All orders complete · +${parts} parts and a requisitioned item`, '#ffd34d', { milestone: true });
      this.audio.level();
    }
  }
  merit(n, why) {
    const P = this.player, c = serving(P);
    if (!c || !n) return;
    const up = addMerit(P, n);
    if (!up) return;
    const cr = requisition(up, P.level), r = new RNG(Date.now());
    this.addCredits(cr, 'requisition');
    this.giveItem(genItem(r, { level: P.level + 1, tier: Math.min(6, 2 + Math.min(up.i, 4)) }));
    this.ui.toast(`Promoted to ${up.name} in the ${this.U.factions[c.fac].name}${why ? ' · ' + why : ''}`, '#ffd34d', { milestone: true });
    this.audio.level();
  }
  checkCommission() {
    const P = this.player, c = serving(P);
    if (c && (P.rep[c.fac] ?? 0) < 0) {
      const f = this.U.factions[c.fac];
      resign(P);
      this.ui.toast(`Discharged · the ${f.name} no longer trusts you`, '#ff7a5a', { milestone: true });
    }
  }
  worldTick() {
    const P = this.player, U = this.U;
    if (!P || warDay(P) === this.worldDay) return;
    this.worldDay = warDay(P);
    const here = U.systems[P.systemId];
    for (const e of P.events || []) if (e.type === 'ace' && !e.done && !e.failed && e.until < this.worldDay) {
      const r = makeRival(P, { name: e.ace, faction: e.faction, level: e.level + 3, def: { name: e.ship, cls: e.cls, captain: { name: e.ace } } }, 'escaped', e.sysId);
      if (r) this.ui.toast(`☠ ${e.ace} got away from ${e.sysName}. They'll remember you.`, '#ff5a8a');
    }
    this.checkCommission();
    const lines = tickWar(U, P);
    const near = lines.filter(l => l.you || Math.hypot(U.systems[l.sys].x - here.x, U.systems[l.sys].y - here.y) < 20);
    for (const l of near.slice(0, 2)) this.ui.toast('War news · ' + l.text, '#ffb05a');
    for (const l of lines) if (l.you && l.done !== 'stalemate') {
      this.codexNote(record(P, 'fronts', U.systems[l.sys].name));
      const c = serving(P);
      if (c && ((l.done === 'captured' && l.front.att === c.fac) || (l.done === 'held' && l.front.def === c.fac))) this.merit(15, 'front decided');
    }
    const fresh = tickEvents(U, P);
    if (fresh.length) {
      const e = fresh.reduce((a, b) => Math.hypot(U.systems[a.sysId].x - here.x, U.systems[a.sysId].y - here.y) <= Math.hypot(U.systems[b.sysId].x - here.x, U.systems[b.sysId].y - here.y) ? a : b);
      const T = EVENTS[e.type];
      this.ui.toast(`${T.mark} New event · ${e.title}${fresh.length > 1 ? ` (+${fresh.length - 1} more on the map)` : ''}`, T.color);
    }
    const space = this.modes[0];
    if (space?.kind === 'space' && space.sysId === P.systemId) {
      space.frontChanged?.();
      // An event that rolled in right where you are starts now, not on your next visit.
      if (!space.event || space.event.over) startEvent(space);
    }
  }
  // ---------------- Precursor trail and the Void Rift ----------------
  precursorClue(why) {
    const P = this.player;
    if (nextBeacon(this.U, P) === null || !addClue(P)) return;
    const n = trail(P).clues;
    this.ui.toast(`◬ ${why} · the search ring for the next beacon ${n >= 3 ? 'now points to one system' : 'tightens'} (map)`, '#7ff3ff');
  }
  attuneBeacon(mode, sig) {
    const P = this.player, t = trail(P), i = t.found.length;
    if (nextBeacon(this.U, P) !== mode.sysId) return;
    t.found.push(mode.sysId); t.clues = 0;
    removeBeacon(mode, sig);
    const r = new RNG(Date.now());
    this.addXP(120 + i * 60 + P.level * 10, `Precursor beacon ${i + 1} of ${BEACONS} attuned`);
    this.addCredits(500 + i * 400, 'Precursor cache');
    this.giveItem(genItem(r, { level: P.level + 1 + i, tier: Math.min(6, 3 + Math.floor(i / 2)) }));
    const extra = i + 1 === RIFT_AT ? `<p class="gold">The Void Rift has opened at <b>${this.U.systems[riftSystem(this.U)].name}</b>. Fly to its gate and press E.</p>` :
      i + 1 === BEACONS ? '<p class="gold">You hold the Precursor key: everything you bank from the Rift is worth 25% more.</p>' :
      '<p class="muted">The next beacon is marked as a search ring on the galaxy map. Scanning anomalies and resolving events narrows it down.</p>';
    this.ui.dialog(`Beacon ${i + 1} of ${BEACONS}`, 'Precursor trail', `<p>${LORE[i]}</p>${extra}`, [{ label: 'Continue', fn: () => this.ui.close() }]);
    this.save(false);
  }
  riftGateDialog(mode) {
    const R = riftState(this.player), start = Math.max(1, Math.floor(R.best / 2));
    const mods = d => tierMods(d, this.player.seed || 1).map(m => MODS[m].name).join(', ');
    const btns = [{ label: 'Enter at tier 1', fn: () => { this.ui.close(); enterRift(mode, 1); this.afterMenu(); } }];
    if (start > 1) btns.push({ label: `Enter at tier ${start} (half your best)`, fn: () => { this.ui.close(); enterRift(mode, start); this.afterMenu(); } });
    btns.push({ label: 'Not now', fn: () => this.ui.close() });
    this.ui.dialog('The Void Rift', `Best tier ${R.best} · ${R.runs} runs`, `<p>Each tier is ${waves(1)} or more waves of Voidborn with stacking modifiers. Kills and cleared tiers build <b>void essence</b>, banked as credits, parts and gear only when you leave alive. Fly to the edge of the pocket to leave. Die inside and the essence is lost.</p><p class="muted">Tier 1: ${mods(1)}${start > 1 ? ` · Tier ${start}: ${mods(start)}` : ''}</p>`, btns);
  }
  riftCleared(mode) {
    const R = mode.rift, P = this.player, S = riftState(P);
    if (R.depth > S.best) { S.best = R.depth; this.ui.toast(`New best: Void Rift tier ${R.depth}`, '#ffd34d', { milestone: true }); }
    this.progress('delver');
    const v = bankValue(R.essence, R.depth, P.level, hasKey(P)), next = R.depth + 1;
    this.ui.dialog(`Tier ${R.depth} cleared`, `${R.essence} void essence held`, `<p>Banked now, that's about <b>${v.credits} cr</b>, ${v.parts} parts and ${v.items} item${v.items === 1 ? '' : 's'}.</p><p>Tier ${next}: ${tierMods(next, P.seed || 1).map(m => `<b>${MODS[m].name}</b> (${MODS[m].desc})`).join(', ')}.</p><p class="down">Die deeper in and all the essence is lost.</p>`, [
      { label: `Go deeper · tier ${next}`, fn: () => { this.ui.close(); enterRift(mode, next, R.essence); this.afterMenu(); } },
      { label: 'Leave and bank', fn: () => { this.ui.close(); this.riftExit(mode); this.afterMenu(); } },
    ]);
  }
  riftExit(mode) {
    const R = mode.rift, P = this.player;
    if (!R) return;
    const S = riftState(P), depth = R.cleared ? R.depth : R.depth - 1, essence = R.essence;
    leaveRift(mode);
    S.runs++;
    if (essence > 0) {
      const v = bank(this, Math.max(1, depth), essence, hasKey(P));
      S.banked += essence;
      this.ui.toast(`Left the Rift · banked ${essence} essence: +${v.credits} cr, +${v.parts} parts${v.items ? `, ${v.items} item${v.items > 1 ? 's' : ''}` : ''}`, '#ffd34d', { milestone: true });
      this.audio.level();
    } else this.ui.toast('Left the Rift', '#b98bff');
    this.save(false);
  }
  recordCodex(id, entry) { return record(this.player, id, entry); }
  codexNote(line) { if (line) { this.statsChanged(); this.ui.toast(line, '#ffd34d', { milestone: true }); } }
  // Every ship the player destroys or disables.
  onKill(s, hostile) {
    const P = this.player, U = this.U;
    if (hostile) { this.progress('ace'); this.orderProgress('kills'); }
    if (s.faction !== null && U.factions[s.faction]?.ideology === 'pirate') this.orderProgress('pirates');
    const front = frontAt(P, P.systemId);
    if (front) this.orderProgress('front');
    this.merit(killMerit(U, P, s.faction, front));
    this.checkCommission();
    if (s.rivalId) {
      const res = rivalDown(P, s.rivalId, Math.random());
      if (res?.out === 'escaped') this.ui.toast(`☠ ${res.r.name} ejects and swears revenge. They'll be back, stronger.`, '#ff5a8a', { milestone: true });
      else if (res) {
        const r = new RNG(Date.now()), cr = 800 + res.r.level * 250 * (1 + res.r.grudge * 0.5);
        this.addCredits(Math.round(cr), 'rival bounty');
        this.giveItem(genItem(r, { level: res.r.level, tier: res.r.grudge >= 2 ? 6 : 5 }));
        this.ui.toast(`☠ ${res.r.name} ${res.r.epithet} is finished for good`, '#ffd34d', { milestone: true });
        this.codexNote(record(P, 'aces', res.r.name));
      }
    }
    this.codexNote(record(P, 'hulls', s.def.cls));
    if (s.ace) this.codexNote(record(P, 'aces', s.name));
    for (const m of P.missions) if (!m.done && m.type === 'war' && m.sysId === P.systemId && s.faction === m.faction) {
      m.count = (m.count || 0) + 1;
      if (m.count >= m.need) this.completeMission(m);
      else this.ui.toast(`${m.title} · ${m.count}/${m.need}`, '#ffd34d');
    }
    const push = killPush(P, P.systemId, s.faction);
    if (push) {
      const out = pushFront(U, P, P.systemId, push);
      if (out) this.frontSettled(out);
      else if (!(this.pushNote > performance.now())) {
        this.pushNote = performance.now() + 20000;
        const f = frontAt(P, P.systemId);
        if (f) this.ui.toast(`You're tipping the front at ${U.systems[P.systemId].name} · ${U.factions[f.att].name} ${Math.max(0, Math.round(f.p))}%`, '#ffb05a');
      }
    }
  }
  frontSettled(out) {
    this.ui.toast('War news · ' + out.text, '#ffb05a', { milestone: true });
    const c = serving(this.player);
    if (c && out.front && ((out.done === 'captured' && out.front.att === c.fac) || (out.done === 'held' && out.front.def === c.fac))) this.merit(15, 'front decided');
    if (out.done !== 'stalemate') this.codexNote(record(this.player, 'fronts', this.U.systems[out.front?.sys ?? this.player.systemId].name));
    if (this.mode?.kind === 'space') this.mode.frontChanged?.();
  }
  eventResolved(ev) {
    this.progress('warden');
    if (Math.random() < 0.3) this.precursorClue('A survivor shared a Precursor signal');
    this.orderProgress('event');
    const c = serving(this.player);
    if (c && (ev.giver === c.fac || this.U.systems[ev.sysId].owner === c.fac)) this.merit(5, 'event resolved');
    this.codexNote(record(this.player, 'events', ev.type));
    this.save(false);
  }
  clearModes() { while (this.modes.length) { const m = this.modes.pop(); m.dispose(); } }
  startSpace(sysId, arrival) {
    this.clearModes();
    this.player.systemId = sysId;
    if (!this.player.discovered.includes(sysId)) { this.player.discovered.push(sysId); this.progress('cartographer'); }
    if (this.U.systems[sysId].owner !== null) this.codexNote(record(this.player, 'factions', this.U.systems[sysId].owner));
    if (arrival?.type === 'warp') this.orderProgress('jump', 1, sysId);
    this.U.systems[sysId].visited = true;
    texJobs.clear();
    const s = new SpaceMode(this, sysId, arrival);
    this.modes.push(s); this.ui.setMode('space'); s.init();
  }

  // ---------------- Transitions ----------------
  jump(sysId) {
    const m = this.mode;
    if (!m || m.kind !== 'space') return this.ui.toast('Return to your ship to jump', '#ff7a5a');
    if (m.rift) return this.ui.toast('The jump drive won’t spool inside the Rift. Clear the tier or fly to its edge.', '#ff7a5a');
    const here = this.U.systems[this.player.systemId], there = this.U.systems[sysId];
    if (dist(here, there) > shipStats(this.player).jumpRange) return this.ui.toast('Out of jump range — upgrade your engine or learn Astrogation', '#ff7a5a');
    // With hostiles close the drive needs a few seconds to spool up: you can run, but you have to survive the countdown.
    if (m.enemiesNear(1500)) {
      if (m.jumpSpool) return;
      if (this.ui.modal) this.ui.close();
      m.jumpSpool = { sysId, t: JUMP_SPOOL };
      this.comms.computer('spool');
      return this.ui.toast(`Hostiles close — emergency jump in ${JUMP_SPOOL} seconds. Hold on!`, '#ffd34d');
    }
    this.doJump(sysId);
  }
  doJump(sysId) {
    const m = this.mode;
    if (!m || m.kind !== 'space') return;
    if (this.ui.modal) this.ui.close();
    m.savePlayerShip();
    this.ui.warpFx(true);
    if (!this.audio.ambience?.start('jumpRelease',{gain:.52,effect:true,carry:'jump'})) this.audio.warp();
    this.comms.computer('jump');
    this.jumping = true;
    setTimeout(() => {
      this.player.time += 60;
      this.worldTick();
      this.startSpace(sysId, { type: 'warp' });
      tickRoutes(this);
      this.ui.warpFx(false); this.jumping = false;
      this.save(false);
    }, 1300);
  }
  dock(space, station) {
    space.savePlayerShip();
    this.player.lastDock = { sysId: this.player.systemId, stationId: station.id };
    for (const m of this.player.missions) if (!m.done && m.type === 'delivery' && m.sysId === this.player.systemId && m.stationId === station.id) this.completeMission(m);
    space.player.vel.set(0, 0, 0); space.player.throttle = 0;
    let healed = 0, relaunch = false;
    for (const c of this.player.crew) if (c.injured || c.condition < 1) {
      if (c.wing && c.injured) relaunch = true;
      recover(c); healed++;
    }
    if (relaunch) this.wingmenChanged();
    if (healed) this.ui.toast(healed + ' crew treated at the station', '#7ee08a');
    this.ui.sel = null;
    this.ui.openStation(station, space, 'market');
    if (!this.audio.ambience?.start('clamps',{gain:.42,effect:true,carry:'station'})) {
      this.audio.voice(125,50,.23,.15);
      this.audio.voice(85,36,.32,.13,'sine',0,.18);
    }
    this.comms.computer('dock');
    this.save(false);
  }
  land(space, planet, site = null) {
    space.savePlayerShip();
    this.player.landed++;
    this.progress('survey', planet.biome);
    this.orderProgress('land', 1, this.player.systemId + '/' + planet.id);
    const sys = getSystem(this.U, this.player.systemId);
    for (const m of this.player.missions) if (!m.done && m.type === 'survey' && m.sysId === sys.id && m.planetId === planet.id) this.completeMission(m);
    this.landedPlanet = planet;
    const env = makeGroundEnv(this, sys, planet, site);
    this.pushFoot(env);
    this.mode.trackBase = !!site?.home;
    setTimeout(() => this.ui.entryFx(false), 250);
    if (discovery(this.player,sys,planet)) {
      this.addXP(Object.keys(this.player.explored).length<=50 ? 10 : 2,null);
    }
  }
  enterCabin() {
    const m = this.mode, ui = this.ui;
    const dock = ui.modal === 'station' && ui.stationMode === m;
    if ((ui.modal && !dock) || !m || this.jumping) return;
    const denied = cabinBlock(m, dock);
    if (denied) return ui.toast(denied, '#ffb05a');
    const origin = dock ? { station: ui.station, tab: ui.stab } : {};
    if (dock) ui.close();
    if (m.kind === 'ground') m.savePlayer();
    else {
      m.savePlayerShip();
      m.player.vel.set(0, 0, 0); m.player.throttle = 0;
      m.player.boosting = m.cruiseOn = false; m.cruise = 0;
      m.aimDir = null; m.stickPitch = m.stickYaw = m.stickRoll = 0;
    }
    this.pushFoot(makeCabin(this, m, origin));
    this.fadeSeat();
  }
  fadeSeat() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      this.canvas.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 230, easing: 'ease-out' });
  }
  leaveCabin(f, helm) {
    if (this.mode !== f || !f.env.home) return;
    const { station, tab } = f.env.origin;
    this.fadeSeat();
    const parent = this.popFoot(f);
    if (parent.kind === 'ground') {
      if (!helm) return;
      return parent.startLaunch(()=>{
        this.leaveSurface(parent);
        this.returnToHelm(this.mode,true);
      });
    }
    if (station && !helm) {
      this.ui.sel = null;
      this.ui.openStation(station, parent, tab);
      return;
    }
    this.returnToHelm(parent,helm);
  }
  returnToHelm(parent,helm) {
    if (helm) {
      parent.viewMode = this.settings.spaceView = 1;
      this.persistSettings();
    }
    parent.player.throttle = 0; parent.player.vel.set(0, 0, 0);
    parent.aimDir = null;
    this.input.vc.x = this.input.vc.y = 0;
    parent.updateCamera(0);
    if (helm) this.comms.computer('helm');
    this.ui.toast('Helm controls online', '#7ee08a');
  }
  board(space, ship, peaceful) {
    space.savePlayerShip();
    this.boardingShip = ship;
    const env = makeInteriorEnv(this, space, ship, peaceful);
    this.pushFoot(env);
    if (!this.audio.ambience?.start('door',{gain:.31,rate:.8,effect:true,carry:this.mode})) {
      this.audio.voice(1900,420,.44,.15,'noise');
    }
    this.comms.computer('interior');
  }
  // Down through a cave mouth and back. The surface waits underneath, just as you left it.
  enterCavern(f) {
    if (this.mode !== f || f.kind !== 'ground' || !f.me.alive) return;
    f.savePlayer();
    this.pushFoot(makeCavernEnv(this, f));
    this.fadeSeat();
    this.audio.voice(72, 40, 1.6, .12);
  }
  leaveCavern(f) {
    if (this.mode !== f || f.kind !== 'cavern') return;
    this.fadeSeat();
    this.popFoot(f);
    this.save(false);
  }
  // Through a blue hole into the sea below. You go alone: the crew keeps watch at the edge.
  enterReef(f) {
    if (this.mode !== f || f.kind !== 'ground' || !f.me.alive) return;
    f.savePlayer();
    this.pushFoot(makeReefEnv(this, f));
    this.fadeSeat();
    this.audio.voice(900, 120, .9, .16, 'noise');
  }
  // Up through the clouds and back.
  enterSky(f) {
    if (this.mode !== f || f.kind !== 'ground' || !f.me.alive) return;
    f.savePlayer();
    this.pushFoot(makeSkyEnv(this, f));
    this.fadeSeat();
    this.audio.voice(160, 900, 1.2, .14, 'noise');
  }
  leaveSky(f) {
    if (this.mode !== f || f.kind !== 'sky') return;
    this.fadeSeat();
    this.popFoot(f);
    this.save(false);
  }
  // Into a Precursor temple and out again.
  enterTemple(f) {
    if (this.mode !== f || f.kind !== 'ground' || !f.me.alive) return;
    f.savePlayer();
    this.pushFoot(makeTempleEnv(this, f));
    this.fadeSeat();
    this.audio.voice(60, 38, 2, .16);
  }
  leaveTemple(f) {
    if (this.mode !== f || f.kind !== 'temple') return;
    this.fadeSeat();
    this.popFoot(f);
    this.save(false);
  }
  leaveReef(f) {
    if (this.mode !== f || f.kind !== 'reef') return;
    this.fadeSeat();
    this.popFoot(f);
    this.save(false);
  }
  // Off the ship and onto the station deck. The station menu is the way in and the way back.
  walkStation() {
    const ui = this.ui, m = this.mode;
    if (ui.modal !== 'station' || !m || m.kind !== 'space' || ui.stationMode !== m || this.jumping) return;
    const station = ui.station;
    ui.close();
    m.savePlayerShip();
    m.player.vel.set(0, 0, 0); m.player.throttle = 0;
    this.pushFoot(makeConcourse(this, m, station));
    this.fadeSeat();
  }
  leaveConcourse(f, tab = 'market') {
    if (this.mode !== f || f.kind !== 'concourse') return;
    const { station } = f.env;
    this.ui.close();
    this.fadeSeat();
    const space = this.popFoot(f);
    this.ui.sel = null;
    this.ui.openStation(station, space, tab);
    this.save(false);
  }
  pushFoot(env) {
    const f = new OnFootMode(this, env);
    this.modes.push(f); f.init();
    if (!this.touch.active && !this.input.padActive) this.input.requestLock();
    f.updateCamera(0);
  }
  popFoot(f) {
    f.savePlayer();
    this.modes.pop(); f.dispose();
    const s = this.mode; s.resume();
    return s;
  }
  leaveSurface(f) {
    const s = this.popFoot(f);
    const pl = s.planets[this.landedPlanet.id];
    const out = pl.pos.clone().normalize();
    s.player.pos.copy(pl.pos).addScaledVector(out, pl.radius + 450);
    s.player.mesh.lookAt(pl.pos.clone().addScaledVector(out, pl.radius * 4)); s.player.quat.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    s.player.mesh.lookAt(s.player.pos.clone().addScaledVector(out, 10)); s.player.mesh.rotateY(Math.PI);
    s.camPos.copy(s.player.pos).addScaledVector(out, -40);
    this.save(false);
    this.ui.toast(`Launched from ${this.landedPlanet.name}`, '#9fd8ff');
  }
  leaveInterior(f) {
    const ship = this.boardingShip, env = f.env;
    const hostiles = f.actors.filter(a => a.alive && a.team === 'h').length;
    const btns = [];
    let preview = '';
    if (!env.peaceful && hostiles === 0) {
      const plan = previewHull(this.player, ship.def.cls, ship.def.loadout.weapons || []);
      preview = this.ui.hullSummary(plan, true);
      btns.push({ label: `Claim the ${ship.def.clsName} as your ship`, disabled: !!plan.issues.length, fn: () => this.finishBoarding(f, 'claim') });
      btns.push({ label: 'Strip it for salvage and scuttle', fn: () => { this.ui.close(); this.finishBoarding(f, 'scuttle'); } });
    }
    btns.push({ label: 'Leave', fn: () => { this.ui.close(); this.finishBoarding(f, 'leave'); } });
    btns.push({ label: 'Stay aboard', fn: () => this.ui.close() });
    const text = env.peaceful ? 'Return to your ship?' : hostiles ? `${hostiles} hostile crew still aboard. Leave anyway?` : 'The ship is yours. What now?';
    this.ui.interiorExit({ text: text + preview, buttons: btns });
  }
  finishBoarding(f, how) {
    if (this.mode !== f || f.kind !== 'interior') return;
    const ship = this.boardingShip, env = f.env, P = this.player, old = P.ship.cls;
    if (how === 'claim') {
      if (env.peaceful || f.actors.some(a => a.alive && a.team === 'h')) return;
      if (!transferHull(P, ship.def.cls, ship.def)) return this.leaveInterior(f);
      this.ui.close();
    }
    if (how==='leave') leaveDeck(f);
    if (!env.peaceful && !ship.countedBoarding) {
      ship.countedBoarding=true;
      P.boarded++;
      this.progress('salvager');
      this.orderProgress('board');
    }
    const s = this.popFoot(f);
    this.boardingShip = null;
    if (how === 'claim') {
      s.removeShip(ship);
      s.replacePlayerHull();
      this.addXP(60 + ship.level * 20, `Captured the ${ship.def.name}`);
      this.ui.toast(`Your old ${HULL_CLASSES.find(h => h.id === old).name} was left adrift. Repair your new ship at a station.`, '#ffd34d');
      if (ship.faction !== null) changeRep(this.U, P, ship.faction, -5);
    } else if (how === 'scuttle') {
      const r = new RNG(Date.now());
      for (let i = 0; i < 2; i++) this.giveItem(genItem(r, { level: ship.level, luck: 0.2 }));
      this.addCredits(80 + ship.level * 50, 'salvage'); this.addXP(30 + ship.level * 8, 'Ship scuttled');
      const parts = 6 + ship.level * 2 + Math.round(ship.hc.size * 4); this.player.parts = (this.player.parts || 0) + parts; this.ui.toast(`+${parts} parts salvaged`, '#9fd8ff');
      s.proj.explosion(ship.pos.clone(), 60); s.removeShip(ship);
    }
    this.save(false);
  }
  buyShip(id) {
    const s = this.mode;
    if (s?.kind !== 'space' || !transferHull(this.player, id)) return false;
    s.replacePlayerHull();
    this.save(false);
    this.ui.toast('Purchased a ' + s.player.hc.name + '!', '#ffd34d');
    return true;
  }
  onPlayerDeath(where, killer) {
    this.input.releaseLock();
    const rift = this.modes[0]?.rift;
    if (rift) { riftState(this.player).runs++; setTimeout(() => this.ui.toast(`The Rift keeps your ${rift.essence} essence`, '#b98bff', { milestone: true }), 1600); killer = null; }
    if (killer && !killer.isPlayer && !killer.ally && killer.def && !killer.rivalId && (killer.bounty || killer.ace || Math.random() < 0.5)) {
      const r = makeRival(this.player, killer, 'killed you', this.player.systemId);
      if (r) setTimeout(() => this.ui.toast(`☠ ${r.name} ${r.epithet} will be looking for you again`, '#ff5a8a', { milestone: true }), 1600);
    }
    setTimeout(() => this.ui.showDeath(where === 'space' ? 'Ship destroyed' : 'You were killed', () => this.respawn()), 1200);
  }
  respawn() {
    const P = this.player;
    P.credits = Math.round(P.credits * 0.85); P.cargo = {};
    P.hp = 1; P.pshield = 1; P.ship.hull = 1; P.ship.shield = 1; P.ship.energy = 1;
    const ld = P.lastDock || { sysId: this.U.startSystem, stationId: 0 };
    this.startSpace(ld.sysId, { type: 'undock', stationId: ld.stationId });
    this.save(false);
  }
  // Re-sync wingman ships with the crew roster without waiting for a jump.
  wingmenChanged() {
    const s = this.modes[0]; if (!s || s.kind !== 'space') return;
    for (const w of s.ships.filter(x => x.ally)) s.removeShip(w);
    s.ships = s.ships.filter(x => x.alive);
    s.spawnWingmenNow();
    this.mode.env?.syncCrew?.();
  }
  afterMenu() { if (this.mode && !this.ui.modal && !this.touch.active && this.input.lastDevice === 'kbm' && (this.mode.kind !== 'space' || this.settings.flight !== 'classic')) this.input.requestLock(); }

  // ---------------- Progression ----------------
  addXP(n, why) {
    const before = this.player.level;
    gainXP(this.player,n);
    this.announceXP(n,why,before);
  }
  announceXP(n,why,before) {
    if (why) this.ui.toast(`${why} · +${n} XP`, '#b8e0ff', {reward:{xp:n}});
    for (let level=before+1; level<=this.player.level; level++) {
      const pts = 1 + (level % 5 === 0 ? 1 : 0);
      this.ui.toast(`LEVEL ${level}! +${pts} skill point${pts > 1 ? 's' : ''} (press K)`, '#ffd34d', {milestone:true}); this.audio.level();
    }
  }
  addCredits(n, why) { this.player.credits = Math.max(0, this.player.credits + n); if (why && n > 0) this.ui.toast(`+${Math.round(n)} cr (${why})`, '#ffd34d', {reward:{credits:Math.round(n)}}); }
  giveItem(item, quiet, chime = true) {
    const P = this.player;
    if (P.inventory.length >= 40) { this.ui.toast('Inventory full! Sell or discard items (I)', '#ff7a5a'); return false; }
    P.inventory.push(item);
    if (item.tier !== undefined && !['skillchip', 'medkit'].includes(item.kind)) this.codexNote(record(P, 'tiers', item.tier));
    if (!quiet) { this.ui.toast(`Looted: ${item.name}`, TIERS[item.tier].color, {reward:{items:1}}); if (chime) this.audio.loot(item.tier); }
    return true;
  }
  addCargo(id, n) {
    const P = this.player, cap = shipStats(P).cargo;
    const room = Math.max(0, cap - cargoUsed(P)); const k = Math.min(room, n);
    if (k <= 0) { this.ui.toast('Cargo hold full', '#ff7a5a'); return 0; }
    P.cargo[id] = (P.cargo[id] || 0) + k; return k;
  }
  tradeCommodity(id, n) {
    const P = this.player, det = getSystem(this.U, P.systemId), price = det.market[id], tr = (P.skills.commerce || 0) * 0.02;
    const short = shortageHere(P, P.systemId, id);
    if (n > 0 && short) return this.ui.toast('Sold out here: the shortage is on', '#ff7a5a');
    if (n < 0 && short && (P.cargo[id] || 0) > 0) {
      const k = Math.min(-n, P.cargo[id], short.need - (short.got || 0));
      if (k > 0) {
        P.cargo[id] -= k;
        this.addCredits(k * Math.round(price * (0.92 + tr) * PREMIUM), 'shortage premium');
        this.progress('trader', null, k); this.orderProgress('trade', k);
        deliver(this, short, k);
        n += k;
        if (n >= 0) return;
      }
    }
    if (n > 0) { const buy = Math.round(price * (1.05 - tr)); const afford = Math.min(n, Math.floor(P.credits / buy)); const got = afford > 0 ? this.addCargo(id, afford) : 0; this.addCredits(-got * buy); }
    else if (n < 0) { const k = Math.min(-n, P.cargo[id] || 0); P.cargo[id] -= k; this.addCredits(k * Math.round(price * (0.92 + tr))); if (k) { this.progress('trader', null, k); this.orderProgress('trade', k); } }
  }
  equip(item, slot) {
    const P = this.player;
    const isShip = SHIP_SLOTS.includes(slot);
    const bag = isShip ? P.equip : P.pequip;
    if (slotAccepts(slot) !== item.kind) return this.ui.toast('Wrong slot', '#ff7a5a');
    if (slot.startsWith('weapon') && +slot.slice(6) > shipStats(P).slots) return this.ui.toast('Your hull lacks that gun slot', '#ff7a5a');
    P.inventory = P.inventory.filter(i => i !== item);
    if (bag[slot]) P.inventory.push(bag[slot]);
    bag[slot] = item;
    this.statsChanged();
  }
  unequip(slot) {
    const P = this.player; const bag = SHIP_SLOTS.includes(slot) ? P.equip : P.pequip;
    if (!bag[slot]) return;
    if (P.inventory.length >= 40) return this.ui.toast('Inventory full', '#ff7a5a');
    P.inventory.push(bag[slot]); delete bag[slot];
    this.statsChanged();
  }
  statsChanged(fromPlayerData) {
    const s = this.modes[0];
    if (s && s.kind === 'space') {
      if (fromPlayerData) { const P = this.player; s.player.refreshPlayerStats(true); }
      else s.player.refreshPlayerStats(false);
    }
    const f = this.mode; if (f && f.refreshStats) f.refreshStats();
    // A landed ship can be visible again immediately after leaving the bench.
    if (f?.env?.home) this.modes.at(-2).syncVisuals();
  }
  missionProgress(id, ev) {
    const m = this.player.missions.find(x => x.id === id); if (!m || m.done) return;
    if ((m.type === 'bounty' || m.type === 'raid') && ev === 'kill') this.completeMission(m);
    if (m.type === 'derelict' && ev === 'loot') this.completeMission(m);
  }
  progress(track, biome, n) {
    const award = advance(this.player, track, biome, n);
    if (!award) return;
    this.statsChanged();
    this.ui.toast(award, '#ffd34d', {milestone:true});
  }
  completeMission(m,local) {
    const p = this.player, level = p.level;
    const result = prepareRewards(this.U,p,m,local);
    if (!result) return;
    if (local && !this.save(false,result.patch)) return this.ui.toast('Could not save · payment cancelled','#ff7a5a');
    result.commit();
    if (m.job === 'resupply') this.mode.env.base = result.base;
    if (result.milestone) {
      this.statsChanged();
      this.ui.toast(result.milestone,'#ffd34d',{milestone:true});
    }
    for (const c of result.promotions) announcePromotion(this,c,this.mode.party?.find(a=>a.npc===c));
    if (result.standing) this.ui.toast(result.standing,'#7eedd3');
    if (local?.bonus) this.ui.toast('Specialist bonus · +1 part','#96ffbf');
    this.ui.toast(m.title+' · +'+result.credits+' cr','#ffd34d',{milestone:true});
    this.announceXP(m.reward.xp,'Contract complete: '+m.title,level);
    if (m.reward.item) { const r = new RNG(Date.now()); this.giveItem(genItem(r, { level: m.level + 1, luck: 0.35 })); }
    this.orderProgress('contract');
    if (m.story) {
      const c = finishStory(p, m.story);
      if (c) {
        this.statsChanged();
        this.ui.toast(`${c.name} · “${storyOf(c).end}”`, '#ffd34d', { milestone: true });
        this.ui.toast(`${c.name} is loyal for good · ship bonus doubled`, '#7ee08a');
        this.codexNote(record(p, 'crew', c.name));
      }
    }
    if (m.type === 'war') {
      const extra = Math.round(result.credits * warBonus(p, m.giver));
      if (extra) this.addCredits(extra, 'service bonus');
      if (serving(p)?.fac === m.giver) this.merit(10, 'war contract');
      this.progress('warden');
      const out = pushFront(this.U, p, m.sysId, m.side * 30);
      if (out) this.frontSettled(out);
    }
    this.audio.level();
  }

  // ---------------- Loop ----------------
  loop() {
    requestAnimationFrame(() => this.loop());
    const raw = this.clock.getDelta(), dt = Math.min(0.05, raw);
    const inp = this.input, ui = this.ui;
    this.governor.sample(raw,!!this.mode && !ui.modal && !this.jumping && !document.hidden);
    texJobs.run(Q.tier === 0 ? 3 : 5);
    this.touch.refreshVisible();
    if (this.settings.showFps) {
      this.fpsT=(this.fpsT||0)-raw;
      if (this.fpsT<=0) {
        this.fpsT=.5;
        const {render,memory}=this.renderer.info;
        this.fpsEl.style.display='';
        this.fpsEl.textContent=[this.governor.fps+' fps',PRESETS[this.tier].name,
          this.renderer.getPixelRatio().toFixed(2)+'×',render.calls+' draws',
          Math.round(render.triangles/1000)+'k tris',memory.textures+' tex'].join(' · ');
      }
    } else if (this.fpsEl.style.display!=='none') this.fpsEl.style.display='none';
    inp.pollGamepad();
    if (ui.modal) ui.gamepadNav(inp, raw);
    ui.refreshHint();
    if (this.mode?.death) {
      if (!ui.modal) this.mode.updateDeath(Math.min(.1,raw));
      this.renderFrame(this.mode.scene,this.mode.camera);
    } else if (this.mode && !this.jumping) {
      // global hotkeys
      if (!ui.modal || ['menu'].includes(ui.modal)) {
        const map = { KeyN: 'bases', KeyI: 'inventory', Tab: 'inventory', KeyK: 'skills', KeyM: 'galaxy', KeyJ: 'missions', KeyG: 'guide' };
        for (const [k, tab] of Object.entries(map)) if (inp.pressed(k)) { if (ui.modal === 'menu' && ui.tab === tab) ui.close(); else { ui.sel = null; ui.openMenu(tab); } }
        if (inp.gpPressed(8)) ui.modal === 'menu' ? ui.close() : ui.openMenu('inventory');
        if (!ui.modal && inp.pressed('KeyO')) {
          this.settings.nextUp = this.settings.nextUp === false;
          this.persistSettings(); ui.nextUpCache = null; ui.nextUp();
          ui.toast(this.settings.nextUp ? 'Next up list shown (O to hide)' : 'Next up list hidden (O to show)', '#9fd8ff');
        }
      }
      // Esc that just freed the mouse already paused the game; don't let it unpause straight away
      const escFresh = performance.now() - (this.lockLostAt || 0) < 400;
      if ((inp.pressed('Escape') && !escFresh) || inp.pressed('KeyP') || inp.gpPressed(9)) ui.back();
      // on the landing map, the same keys that opened it confirm the marked spot
      else if (ui.modal === 'landing' && (inp.pressed('Enter') || inp.pressed('KeyL') || inp.pressed('KeyE'))) ui.handlers.landgo.call(ui, 'sel');
      if (!ui.modal) {
        const current = this.mode;
        if ((inp.pressed('KeyB') || inp.gpPressed(12)) && (current.kind === 'space' || current.kind === 'ground')) this.enterCabin();
        if (current === this.mode) current.update(dt);
        const second = Math.floor(this.player.time);
        this.player.time += dt;
        if (Math.floor(this.player.time)!==second && !this.jumping && !ui.modal) { tickRoutes(this); this.worldTick(); this.ordersTick(); if (digest(this.player)) { this.statsChanged(); ui.toast('Your meal has worn off', '#9fd8ff'); } if (soberUp(this.player)) { this.statsChanged(); ui.toast('Your drink has worn off', '#9fd8ff'); } ui.nextUp(); }
        this.saveTimer -= dt; if (this.saveTimer <= 0) { this.saveTimer = 90; this.save(false); }
      }
      if (ui.crewView) ui.crewView.draw(dt);
      else this.renderFrame(this.mode.scene, ui.draft?.camera || this.mode.camera);
    } else if (this.title && !this.mode) {
      const t = performance.now() * 0.00003; this.title.pl.rotation.y += dt * 0.03;
      this.title.camera.position.set(Math.sin(t) * 300, 100, 1200); this.title.camera.lookAt(this.title.pl.position);
      this.renderFrame(this.title.scene, this.title.camera);
    } else if (this.mode) this.renderFrame(this.mode.scene, this.mode.camera);
    const quiet = document.hidden || this.jumping || ui.modal || !this.audio.vol;
    const transfer=document.hidden || !this.audio.vol ? undefined :
      this.jumping ? 'jump' : ui.modal==='station' ? 'station' : undefined;
    this.audio.ambience?.update(quiet ? null : this.mode, this.settings.ambienceVol ?? 1,transfer);
    this.comms.update();
    this.music.update(raw > 0.25 ? 0.05 : raw);
    inp.endFrame();
  }
}

window.addEventListener('DOMContentLoaded', () => { window.game = new Game(); });
