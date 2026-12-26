// Captains with something to say. A minute or two after you arrive, and every few minutes after
// that, a ship flies up and hails you: refugees, customs, smugglers, a duellist, an AI that asks
// riddles. Each has a real choice, and people remember what you did: friends come back with
// gifts, and anyone you robbed comes back with company.
import * as THREE from 'three';
import { genItem, COMMODITIES } from './gen/items.js';
import { hostileToPlayer } from './gen/universe.js';
import { changeRep } from './player.js';
import { record } from './career.js';

export const ANSWER = 900, PATIENCE = 150;
export const RIDDLES = [
  ['I leave my home as it burns and reach you long after. I may be all that is left of it.', 'Starlight', ['A distress call', 'A comet']],
  ['The farther you fly, the longer I grow, until you turn around.', 'The way home', ['Your shadow', 'Your fuel line']],
  ['Everyone aboard shares me. Nobody notices me until they hear me hiss.', 'Air', ['Gossip', 'Coolant']],
  ['I hold every ship ever built and weigh nothing at all.', 'The void', ['A map', 'A dock']],
  ['Break me and nobody can hear it. Keep me and nobody can prove it.', 'A promise', ['A seal', 'Radio silence']],
];
const esc = s => String(s).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
const name = id => COMMODITIES.find(c => c.id === id).name;
const has = (P, id, n) => (P.cargo[id] || 0) >= n;
const take = (P, id, n) => { P.cargo[id] -= n; if (P.cargo[id] <= 0) delete P.cargo[id]; };
export const pay = (lvl, k = 1) => Math.round((90 + lvl * 45) * k);

export function folk(P) {
  const f = P.folk ??= { seen: [], owed: [], hot: false };
  f.seen ??= []; f.owed ??= [];
  return f;
}
// Someone will remember this. They turn up again after at least twenty minutes of play.
function remember(c, kind) {
  const f = folk(c.P), npc = { ...c.s.def.captain, weapon: null };
  f.owed.push({ kind, ship: c.s.name, cls: c.s.def.cls, npc, at: (c.P.time || 0) + 1200 });
  if (f.owed.length > 5) f.owed.shift();
}
const pirates = c => c.r.pick(c.U.factions.filter(f => f.ideology === 'pirate')).id;

// Each scene: who comes, what they say, and what you can do. `run` returns what happens next.
// c = { mode, g, P, U, s, r, lvl, owed }
export const SCENES = {
  refugees: { w: 3, title: 'Refugee ship', cls: 'freighter', color: '#7ee08a',
    text: () => 'We got out before the shelling started. Sixty people, two days of food. We’re not asking for much. Anything helps.',
    options: c => [
      { label: `Give them 3 ${name('food')}`, disabled: !has(c.P, 'food', 3), run() { take(c.P, 'food', 3); c.g.addXP(70 + c.lvl * 14, null); remember(c, 'friend'); return 'You hear cheering before the channel cuts. “We won’t forget your ship’s name.”'; } },
      { label: `Give them 1 ${name('med')}`, disabled: !has(c.P, 'med', 1), run() { take(c.P, 'med', 1); c.g.addXP(80 + c.lvl * 14, null); remember(c, 'friend'); return '“There’s a baby aboard who’ll live because of you. We’ll find a way to repay this.”'; } },
      { label: `Transfer ${pay(c.lvl)} cr`, disabled: c.P.credits < pay(c.lvl), run() { c.g.addCredits(-pay(c.lvl)); c.g.addXP(50 + c.lvl * 10, null); remember(c, 'friend'); return '“That’s fuel to the next port. Thank you, captain. Truly.”'; } },
      { label: 'Take what they have', run() { c.g.addCredits(pay(c.lvl, 1.4), 'robbed'); const o = c.mode.sys.owner; if (o !== null) changeRep(c.U, c.P, o, -6); remember(c, 'grudge'); return 'They hand it over in silence. Someone on the open channel is reading your hull number aloud, slowly, to be sure of it.'; } },
      { label: 'Wish them luck', run: () => '“And you, captain.”' },
    ] },
  peddler: { w: 2.2, title: 'Peddler', cls: 'scout', color: '#ffd34d',
    text: () => 'Best prices this side of anywhere! No station fees, no paperwork, no refunds. Have a look, looking’s free.',
    options: c => [
      { label: 'Show me what you’ve got', shop: true, run() { c.g.ui.openShop(`${c.s.name} — peddler’s hold`, c.g.ui.stock(`peddler:${c.s.def.seed}`, c.lvl + 1, c.s.def.seed, 8)); return null; } },
      { label: `Trade 6 parts for a mystery crate`, disabled: (c.P.parts || 0) < 6, run() { const it = genItem(c.r, { level: c.lvl + 1, luck: .28 }); if (!c.g.giveItem(it)) return '“Come back when you’ve got room, friend.”'; c.P.parts -= 6; return `“No peeking till I’m gone!” Inside: <b>${esc(it.name)}</b>.`; } },
      { label: 'Not today', run: () => '“Your loss! Well. Mine too.”' },
    ] },
  customs: { w: 1.8, title: 'Customs patrol', cls: 'corvette', color: '#9fd8ff', owner: true,
    when: c => c.mode.sys.owner !== null && c.U.factions[c.mode.sys.owner].ideology !== 'pirate' && !hostileToPlayer(c.U, c.P, c.mode.sys.owner),
    text: c => `Routine inspection by order of the ${esc(c.U.factions[c.mode.sys.owner].name)}. Cut your engines and open your manifest. Munitions, relics and unstamped luxury goods are restricted here.`,
    options(c) {
      const f = folk(c.P), bad = ['arms', 'relic', ...(f.hot ? ['lux'] : [])].filter(id => has(c.P, id, 1)), fee = pay(c.lvl, .8), fac = c.mode.sys.owner;
      const seize = () => { const lost = bad.map(id => { const n = c.P.cargo[id]; take(c.P, id, n); return `${n} ${name(id)}`; }); f.hot = false; return lost.join(', '); };
      return [
        { label: 'Open the hold', run() { if (!bad.length) { changeRep(c.U, c.P, fac, 3); c.g.addXP(25 + c.lvl * 5, null); return '“All in order. Safe flying, captain.” Your standing improves.'; } const l = seize(); changeRep(c.U, c.P, fac, 1); return `“This is all confiscated.” They take <b>${l}</b>. “Consider it a warning.”`; } },
        { label: `Offer a gift (${fee} cr)`, disabled: c.P.credits < fee, run() { if (c.r.chance(.75)) { c.g.addCredits(-fee); f.hot = false; return '“What a thoughtful donation to the officers’ fund. I see nothing here. Move along.”'; } changeRep(c.U, c.P, fac, -5); const l = bad.length ? seize() : ''; return `“Bribery. That goes on your record.”${l ? ` They board and take <b>${l}</b>.` : ''}`; } },
        { label: 'Lie about the manifest', run() { if (!bad.length) return '“Farm equipment. Right.” They scan you anyway, find nothing, and leave looking puzzled.'; if (c.r.chance(.45 + (c.P.skills.persuasion || c.P.skills.intimidate || 0) * .08)) { f.hot = false; c.g.addXP(40 + c.lvl * 8, null); return '“Farm equipment. Fine.” The patrol breaks off. You breathe out.'; } changeRep(c.U, c.P, fac, -7); return `“Farm equipment doesn’t tick.” They take <b>${seize()}</b> and add a note to your file.`; } },
      ];
    } },
  smuggler: { w: 2, title: 'Smuggler', cls: 'interceptor', color: '#ffb05a',
    text: () => 'Four crates of luxury goods. Unstamped, so not something you’d show to a uniform. Half price, because I’d like to stop owning them.',
    options: c => { const p = Math.round(COMMODITIES.find(x => x.id === 'lux').base * .5) * 4; return [
      { label: `Buy all four (${p} cr)`, disabled: c.P.credits < p, run() { const n = c.g.addCargo('lux', 4); if (!n) return '“You’ve no room? Then you’ve no deal.”'; c.g.addCredits(-Math.round(p * n / 4)); folk(c.P).hot = true; return `${n} crates change hands in the dark. “If customs stops you, we never met.” Sell them before an inspection.`; } },
      { label: 'Report them', run() { const o = c.mode.sys.owner; c.g.addCredits(pay(c.lvl, .7), 'tip-off'); if (o !== null) changeRep(c.U, c.P, o, 4); remember(c, 'grudge'); return '“Oh, that is low.” Their engines flare. The bounty office thanks you for your call.'; } },
      { label: 'I saw nothing', run: () => '“And that’s why I like you.”' },
    ]; } },
  toll: { w: 1.6, title: 'Toll collectors', cls: 'gunship', color: '#ff7a5a', n: c => 2 + (c.lvl > 6 ? 1 : 0), when: c => c.mode.sysId !== c.U.startSystem,
    text: c => `This lane has a maintenance fee. ${pay(c.lvl)} credits. We maintain it by not shooting people who pay.`,
    options: c => { const odds = Math.min(.85, .25 + (c.P.skills.intimidate || 0) * .15 + (c.P.level - c.lvl) * .05); return [
      { label: `Pay the toll (${pay(c.lvl)} cr)`, disabled: c.P.credits < pay(c.lvl), run() { c.g.addCredits(-pay(c.lvl)); return '“Pleasure doing business. Lane’s all yours.”'; } },
      { label: `Tell them who you are (${Math.round(odds * 100)}%)`, run() { if (c.r.chance(odds)) { c.g.addCredits(pay(c.lvl, .6), 'apology'); c.g.addXP(50 + c.lvl * 10, null); return '“Wait. <i>That</i> captain? Fee’s waived. Here, take something for the trouble.”'; } fight(c); return '“Never heard of you.” Their weapons come up.'; } },
      { label: 'Refuse', run() { fight(c); return '“Then we’ll take it out of your hull.”'; } },
    ]; } },
  defector: { w: 1.8, title: 'Defector', cls: 'scout', color: '#c792ff', when: c => c.mode.sysId !== c.U.startSystem,
    text: () => 'Please, I don’t have long. I walked out on my crew with their ledgers and they’re right behind me. Two minutes. Just get me two minutes.',
    options: c => [
      { label: 'Stay behind me', run() { chase(c); return '“Bless you.” New contacts light up behind them, closing fast.'; } },
      { label: `Turn them over (${pay(c.lvl, 1.5)} cr)`, run() { c.g.addCredits(pay(c.lvl, 1.5), 'finder’s fee'); remember(c, 'grudge'); return 'The reply comes at once: payment, no thanks. The scout runs for it. You doubt it will be the last you see of them.'; } },
      { label: 'I can’t get involved', run: () => 'The channel closes without a word.' },
    ] },
  duellist: { w: 1.7, title: 'Duellist', cls: 'fighter', color: '#ff9f6b',
    text: c => `I’ve beaten everyone on this side of the arm and I’m bored. You and me, to thirty percent hull. No killing. ${pay(c.lvl, 1.2)} credits says you can’t.`,
    options: c => [
      { label: `Accept (stake ${pay(c.lvl, 1.2)} cr)`, disabled: c.P.credits < pay(c.lvl, 1.2), run() { startDuel(c, pay(c.lvl, 1.2)); return '“Finally! First to yield. Weapons free when you close this channel.”'; } },
      { label: 'Just for the glory', run() { startDuel(c, 0); return '“Ha! Good. I don’t need your money anyway. Weapons free when you close this channel.”'; } },
      { label: 'No thanks', run: () => '“They always say that.”' },
    ] },
  riddler: { w: 1.6, title: 'Drifting mind', voice: true, cls: 'scout', color: '#7ff3ff',
    text: c => { c.riddle = c.r.pick(RIDDLES); return `This vessel has no crew. It has had a great deal of time to think. Answer, and be rewarded.<br><br><i>${c.riddle[0]}</i>`; },
    options: c => c.r.shuffle([c.riddle[1], ...c.riddle[2]]).map(a => ({ label: a, run() {
      if (a !== c.riddle[1]) { c.g.addXP(10 + c.lvl * 2, null); return `“No. ${c.riddle[1]}.” A pause of several thousand calculations. “It was a good guess.”`; }
      const it = genItem(c.r, { level: c.lvl + 1, luck: .35 }), got = c.g.giveItem(it, true);
      c.g.addXP(60 + c.lvl * 12, null); if (!got) c.g.addCredits(pay(c.lvl)); if (c.r.chance(.35)) c.g.precursorClue('The machine shares an old coordinate');
      return `“Yes.” Something like delight. ${got ? `A pod drifts across: <b>${esc(it.name)}</b>.` : `Your hold is full, so it sends ${pay(c.lvl)} cr instead.`}`;
    } })) },
  scholar: { w: 2, title: 'Survey ship', cls: 'corvette', color: '#9fe8b0',
    text: () => 'We’re mapping life between the stars and we’re hopelessly behind. If your scanner has logged any deep-space animals, we’d pay well for a copy.',
    options: c => { const n = Object.keys(c.P.xeno || {}).filter(k => k.includes('/space/')).length, f = folk(c.P), fresh = Math.max(0, n - (f.sold || 0)), cr = fresh * pay(c.lvl, .5); return [
      { label: `Share ${fresh} new space species (+${cr} cr)`, disabled: !fresh, run() { f.sold = n; c.g.addCredits(cr, 'survey data'); c.g.addXP(20 * fresh, null); return '“Look at the <i>fins</i> on that one! Captain, you’ve saved us a year.”'; } },
      { label: 'Ask what they’ve found', run() { for (const x of c.mode.curios || []) x.marked = true; const next = c.U.systems.filter(s => !c.P.discovered.includes(s.id)).sort((a, b) => Math.hypot(a.x - c.mode.sys.x, a.y - c.mode.sys.y) - Math.hypot(b.x - c.mode.sys.x, b.y - c.mode.sys.y))[0]; if (next) { c.P.discovered.push(next.id); c.g.progress('cartographer'); return `They send over their charts. Everything adrift in this system is marked, and <b>${esc(next.name)}</b> is on your map.`; } return 'They send over their charts. Everything adrift in this system is marked.'; } },
      { label: 'Good luck out there', run: () => '“Watch for shoals!”' },
    ]; } },
  mechanic: { w: 1.8, title: 'Travelling mechanic', cls: 'freighter', color: '#c8a07a',
    text: () => 'I heard your port engine from half a system away. Let me fix that before it embarrasses you in front of someone important.',
    options: c => { const p = c.mode.player, hurt = p.hull < p.st.hullMax - 1, cr = pay(c.lvl, .35); return [
      { label: hurt ? `Patch the hull (${cr} cr)` : 'Hull is already sound', disabled: !hurt || c.P.credits < cr, run() { c.g.addCredits(-cr); p.hull = p.st.hullMax; return '“There. She’ll hold. Try flying <i>around</i> things.”'; } },
      { label: 'Any spare parts?', run() { const n = 3 + c.r.int(0, 3); c.P.parts = (c.P.parts || 0) + n; return `“Always. Take these, they were rattling.” (+${n} parts)`; } },
      { label: 'She’s fine', run: () => '“That’s what the last one said.”' },
    ]; } },
  gambler: { w: 1.6, title: 'Gambler', cls: 'interceptor', color: '#ffd34d',
    text: c => `Three cargo pods. One has a prize in it. ${pay(c.lvl, .5)} credits to pick. I’ll even open an empty one first and let you change your mind.`,
    options: c => { const cost = pay(c.lvl, .5); return [
      { label: `Play (${cost} cr)`, disabled: c.P.credits < cost, run() { c.g.addCredits(-cost); return { text: 'You pick the left pod. She pops the middle one: empty. “Still happy with left? Or do you want right?”', options: [
        { label: 'Stay with left', run: () => pods(c, 1 / 3, cost) }, { label: 'Switch to right', run: () => pods(c, 2 / 3, cost) }] }; } },
      { label: 'I don’t gamble', run: () => '“You fly a spaceship, darling. Of course you do.”' },
    ]; } },
  pilgrims: { w: 1.7, title: 'Pilgrim ship', cls: 'freighter', color: '#7ff3ff',
    text: () => 'We carry a bell from the first station ever built. It is rung once in every system. Would you ring it for this one?',
    options: c => [
      { label: 'Ring the bell', run() { const a = c.g.audio; a.voice(523, 520, 3, .08); a.voice(1046, 1040, 2.4, .04); a.voice(1570, 1560, 1.6, .02); c.g.addXP(55 + c.lvl * 11, null); c.mode.player.shield = c.mode.player.st.shieldMax; if (c.r.chance(.4)) c.g.precursorClue('The bell answers something far away'); return 'One clear note, carried on every channel at once. For a moment nobody in the system says anything at all.'; } },
      { label: 'Ask them to ring it for someone', run() { c.g.addXP(55 + c.lvl * 11, null); return 'They don’t ask who. The note hangs for a long time.'; } },
      { label: 'Let them pass', run: () => '“Then we will ring it for you.”' },
    ] },
  friend: { title: 'An old friend', color: '#7ee08a',
    text: c => `It <i>is</i> you! It’s ${esc(c.owed.npc.name)}. You helped us when nobody else would. We’re on our feet now, and we don’t forget.`,
    options: c => [
      { label: 'Accept their gift', run() { const it = genItem(c.r, { level: c.lvl + 2, luck: .4 }); c.g.addCredits(pay(c.lvl, 2), 'gift'); const got = c.g.giveItem(it, true); return `“We all chipped in.”${got ? ` They send over <b>${esc(it.name)}</b>.` : ''}`; } },
      { label: 'Keep it. Help someone else', run() { c.g.addXP(150 + c.lvl * 30, null); const o = c.mode.sys.owner; if (o !== null) changeRep(c.U, c.P, o, 6); return '“That’s what we thought you’d say. We’re telling everyone about you.” Your standing here improves.'; } },
    ] },
  grudge: { title: 'Someone you wronged', color: '#ff5a8a', n: () => 3,
    text: c => `Remember me? ${esc(c.owed.npc.name)}. You cost me everything. I’ve brought some friends who’d like to discuss it.`,
    options: c => [
      { label: `Make it right (${pay(c.lvl, 2)} cr)`, disabled: c.P.credits < pay(c.lvl, 2), run() { c.g.addCredits(-pay(c.lvl, 2)); c.g.addXP(60 + c.lvl * 10, null); return 'A long silence. “…I didn’t expect that. We’re done here.”'; } },
      { label: 'Apologise', run() { if (c.r.chance(.4)) { c.g.addXP(80 + c.lvl * 12, null); return '“You know what? I’m tired of being angry.” They turn for home.'; } fight(c); return '“Sorry doesn’t buy a ship.”'; } },
      { label: 'You should have stayed away', run() { fight(c); return '“So should you.”'; } },
    ] },
};
export const SCENE_IDS = Object.keys(SCENES);

function pods(c, odds, cost) {
  if (!c.r.chance(odds)) return 'Empty. “Better luck next void.”';
  c.g.addCredits(cost * 2, 'pod prize');
  return `Inside: ${cost * 2} credits in old coin. “Always switch, darling. It’s just maths.”`;
}
function fight(c) {
  const e = c.mode.encounter, pir = pirates(c), p = c.mode.player;
  e.over = true;
  for (const s of e.ships) { if (!s.alive) continue; s.visitor = false; s.faction = pir; s.role = 'raid'; s.hunter = true; s.target = p; s.state = 'attack'; s.aggro.add(p); }
}
function chase(c) {
  const e = c.mode.encounter, m = c.mode, v = c.s;
  e.over = true;
  const at = v.pos.clone().add(v.pos.clone().sub(m.player.pos).setLength(1800));
  const foes = m.spawnGroup({ faction: pirates(c), n: 2 + (c.lvl > 5 ? 1 : 0), role: 'raid', at });
  for (const f of foes) { f.aggro.add(v); f.aggro.add(m.player); v.aggro.add(f); f.target = c.r.chance(.5) ? v : m.player; f.state = 'attack'; }
  m.guarding = { v, foes, name: v.name };
}
function startDuel(c, stake) {
  c.mode.encounter.over = true;
  // Start with a battered hull and your own line drops with it, so nobody loses on the first frame.
  const p = c.mode.player, yieldAt = Math.min(p.st.hullMax * .3, p.hull * .5);
  c.mode.duel = { s: c.s, stake, wait: 1.2, hull: p.hull, yieldAt, lvl: c.lvl };
}

// ---------------- In-system ----------------
function choose(mode) {
  const P = mode.game.player, f = folk(P), r = mode.rng, c = ctx(mode, null);
  const due = f.owed.findIndex(o => o.at <= (P.time || 0));
  if (due >= 0 && (f.owed[due].kind === 'friend' || mode.sysId !== mode.U.startSystem) && r.chance(.5)) return { id: f.owed[due].kind, owed: f.owed.splice(due, 1)[0] };
  const open = Object.entries(SCENES).filter(([id, S]) => S.w && !f.seen.includes(id) && (!S.when || S.when(c)));
  const id = r.weighted(open.map(([k, S]) => [k, k === 'customs' && f.hot ? S.w * 3 : S.w]));
  return { id };
}
function ctx(mode, s, owed) { return { mode, s, owed, g: mode.game, P: mode.game.player, U: mode.U, r: mode.rng, lvl: mode.sys.level }; }

export function startEncounter(mode, id, owed) {
  if (!id) ({ id, owed } = choose(mode));
  const S = SCENES[id], r = mode.rng, P = mode.game.player, f = folk(P);
  const dir = mode.player.forward().clone().add(new THREE.Vector3(r.range(-.7, .7), r.range(-.25, .25), r.range(-.7, .7))).normalize();
  const n = S.n ? S.n(ctx(mode)) : 1;
  const ships = mode.spawnGroup({ faction: S.owner ? mode.sys.owner : null, n, role: 'visitor', cls: owed ? owed.cls : S.cls, at: mode.player.pos.clone().addScaledVector(dir, 2600) });
  if (owed) { ships[0].def.captain = owed.npc; ships[0].name = ships[0].def.name = owed.ship; }
  ships.forEach((s, i) => { s.visitor = s.peaceful = true; s.slotAt = i; });
  mode.encounter = { id, S, ships, s: ships[0], owed, t: 0, over: false, told: false };
  if (!owed) { f.seen.push(id); if (f.seen.length > 7) f.seen.shift(); }
  return mode.encounter;
}
// Send visitors on their way. They become ordinary traffic.
function leave(mode, ships) {
  for (const s of ships) if (s.alive && s.visitor) { s.visitor = false; s.role = 'patrol'; s.state = 'patrol'; s.target = null; s.waypoint = s.pos.clone().sub(mode.player.pos).setLength(9000).add(s.pos); s.departing = 45; }
}
export const answerable = mode => { const e = mode.encounter; return e && !e.over && e.s.alive && !e.s.aggro.size && e.s.pos.distanceTo(mode.player.pos) < ANSWER ? e : null; };

export function answer(mode) {
  const e = answerable(mode);
  if (!e) return;
  const g = mode.game, c = e.ctx ??= ctx(mode, e.s, e.owed), S = e.S, npc = e.s.def.captain;
  const text = e.text ??= S.text(c), options = e.options ??= S.options(c);
  const settle = () => {
    if (e.settled) return; e.settled = true; e.over = true;
    g.orderProgress('meet'); g.codexNote(record(g.player, 'folk', e.id));
    if (!mode.duel) leave(mode, e.ships);
    g.statsChanged(); g.save(false);
  };
  const buttons = opts => opts.map(o => ({ label: o.label, disabled: o.disabled, fn: () => {
    if (e.settled || o.disabled) return;
    const res = o.run();
    if (res && typeof res === 'object') return show(res.text, buttons(e.options = res.options), e.text = res.text);
    settle();
    if (res !== null) show(res, [{ label: 'Close', fn: () => g.ui.close() }]);
  } }));
  const show = (t, b) => {
    g.ui.dialog(e.s.name, S.voice ? S.title + ' · no life signs' : `${S.title} · Captain ${esc(npc.name)} · ${esc(npc.speciesName)}`, t, b, S.voice ? undefined : npc, true);
    // Every choice looks alike: none of them is the recommended one.
    if (b.length > 1) g.ui.overlay.querySelector('.dlg').classList.add('choices');
  };
  show(text, buttons(options));
}

export function updateEncounter(mode, dt) {
  const g = mode.game, p = mode.player;
  for (const s of mode.ships) if (s.departing !== undefined && (s.departing -= dt) <= 0 && !s.aggro.size && s.pos.distanceTo(p.pos) > 2500) mode.removeShip(s);
  updateDuel(mode, dt); updateGuard(mode);
  const e = mode.encounter;
  if (e && !e.over) {
    e.t += dt;
    if (!e.s.alive || e.s.aggro.size) { // you opened fire: they answer in kind
      e.over = true;
      for (const s of e.ships) if (s.alive) { s.visitor = false; s.aggro.add(p); s.target = p; s.state = 'attack'; }
      return;
    }
    const d = e.s.pos.distanceTo(p.pos);
    if (!e.told && d < 2400) { e.told = true; g.ui.toast(`📡 ${e.s.name} is hailing you · E to answer within ${ANSWER} m`, e.S.color, { milestone: true }); g.audio.tone(880, .1, 'sine', .1); g.audio.voice(1175, 1175, .16, .06, 'sine', 0, .16); }
    if (e.t > PATIENCE || d > 9000) { e.over = true; leave(mode, e.ships); if (e.told) g.ui.toast(`${e.s.name} gave up waiting`, '#8fa6b8'); }
    return;
  }
  mode.encounterIn = (mode.encounterIn ?? mode.rng.range(75, 130)) - (busy(mode) ? 0 : dt);
  if (mode.encounterIn <= 0) { mode.encounterIn = mode.rng.range(190, 310); startEncounter(mode); }
}
const busy = m => !m.player.alive || m.descent || m.duel || m.guarding || m.jumpSpool || m.cruise > .1 || m.race?.at >= 0 || m.ark?.inside || m.enemiesNear(4000) || (m.event && !m.event.over) || m.stations.some(s => s.pos.distanceTo(m.player.pos) < s.radius + 500);

// A visitor flies up, matches your speed and waits a few hundred metres off.
const _t = new THREE.Vector3();
export function flyVisitor(mode, s, dt) {
  const p = mode.player, d = s.pos.distanceTo(p.pos), gap = 260 + s.slotAt * 90 + s.radius;
  s.steerToward(_t.copy(p.pos).sub(s.pos).normalize(), dt, .8);
  s.boosting = d > 1500;
  s.throttle = d > gap + 500 ? 1 : d > gap ? .15 + (d - gap) / 700 : 0;
}

// ---------------- Duels and bodyguard work ----------------
function updateDuel(mode, dt) {
  const D = mode.duel;
  if (!D) return;
  const g = mode.game, p = mode.player, s = D.s;
  if (!p.alive || !s.alive) { mode.duel = null; return; }
  if (D.wait > 0) {
    if ((D.wait -= dt) <= 0) { s.visitor = false; s.aggro.add(p); s.target = p; s.state = 'attack'; mode.target = s; D.on = true; g.ui.toast(`Duel! First to 30% hull yields`, '#ff9f6b', { milestone: true }); }
    return;
  }
  const won = s.hull <= s.st.hullMax * .3, lost = p.hull <= D.yieldAt || s.pos.distanceTo(p.pos) > 6000;
  if (!won && !lost) return;
  mode.duel = null;
  s.aggro.clear(); s.target = null; s.truce = p.truce = mode.time + 8; s.visitor = true; leave(mode, [s]);
  if (mode.target === s) mode.target = null;
  p.hull = Math.max(p.hull, D.hull); // the loser's yard pays for the paint
  if (won) {
    if (D.stake) g.addCredits(D.stake, 'duel');
    g.addXP((D.stake ? 90 : 140) + D.lvl * 24, `Beat ${s.name}`);
    g.ui.toast(`${s.name} yields · “Now that was worth the trip!”`, '#ffd34d', { milestone: true });
  } else {
    if (D.stake) g.addCredits(-D.stake);
    g.ui.toast(`You yield · ${D.stake ? `−${D.stake} cr · ` : ''}“Good fight. Come find me again.”`, '#ff9f6b', { milestone: true });
  }
}
function updateGuard(mode) {
  const G = mode.guarding;
  if (!G) return;
  const g = mode.game, lvl = mode.sys.level;
  if (!G.v.alive) { mode.guarding = null; g.ui.toast(`${G.name} was lost`, '#ff7a5a'); return; }
  if (G.foes.some(f => f.alive && !f.disabled)) return;
  mode.guarding = null;
  g.addCredits(pay(lvl, 2), 'the ledgers'); g.addXP(70 + lvl * 18, `Saved ${G.name}`);
  if (mode.rng.chance(.4)) g.precursorClue('The ledgers list a strange coordinate');
  remember({ P: g.player, s: G.v }, 'friend');
  g.ui.toast('“I owe you my life. I’ll find you when I can pay it back properly.”', '#7ee08a', { milestone: true });
  G.v.aggro.clear(); G.v.visitor = true; leave(mode, [G.v]);
}
