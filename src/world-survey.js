// World surveys: what each planet has, and what you've done there. A finished line stays finished,
// even after the caverns, reefs and titans come back. Finish them all and the world is mastered.
import { caught, fishRoster } from './fishing-rules.js';
import { caveLog, caveKey, caveRoster } from './cavern.js';
import { reefLog, reefKey, reefTally } from './reef.js';
import { skyLog, skyKey } from './sky.js';
import { templeLog, templeKey } from './temple.js';
import { planSky } from './sky-plan.js';
import { hashInts } from './rng.js';
import { genItem } from './gen/items.js';
import { record } from './career.js';

export const surveyKey = env => env.sys.id + '/' + env.planet.id;
const FISH = 3;
// Every line for this world: [id, label, done now?, have, of]. `g` is the ground mode, `at` the one you're in.
export function surveyLines(game, g, at = g) {
  const P = game.player, env = g.env, poi = k => (env.pois || []).some(p => p.kind === k), lines = [];
  const add = (id, label, have, of = 1) => lines.push({ id, label, have: Math.min(have, of), of });
  if (env.roster?.length) add('life', 'Catalogue the wildlife', env.roster.filter(s => P.xeno?.[s.key]).length, env.roster.length);
  if (poi('cave')) {
    g.deepLife ??= caveRoster(game.U, env.sys, env.planet);
    add('deep', 'Catalogue what lives underground', g.deepLife.filter(s => P.xeno?.[s.key]).length, g.deepLife.length);
    add('heart', 'Take the cavern’s heartstone', Number(!!caveLog(P, caveKey(env.sys, env.planet)).heart));
  }
  if (poi('hole')) {
    add('pearl', 'Bring up the great pearl', Number(!!reefLog(P, reefKey(env.sys, env.planet)).pearl));
    const saved = P.worlds?.[surveyKey(env)]?.reefSeen || [0, 9], [have, of] = at.kind === 'reef' ? reefTally(P, at.env) : saved;
    add('reef', 'Meet everything in the reef', have, of);
  }
  if (poi('lift')) { const s = skyLog(P, skyKey(env.sys, env.planet)); add('crown', 'Take the skystone', Number(!!s.crown)); add('rings', 'Fly every wind ring', s.rings.length, g.skyRings ??= planSky(hashInts(env.planet.seed, 4176)).rings.length); }
  if (poi('temple')) add('temple', 'Open the temple’s star vault', Number(!!templeLog(P, templeKey(env.sys, env.planet)).vault));
  if (poi('pool')) { g.fishes ??= fishRoster(game.U, env.sys, env.planet, env.biome.id); add('fish', `Land ${FISH} kinds of its fish`, g.fishes.filter(f => caught(P, f)).length, FISH); }
  if (g.titan) add('titan', `Study ${P.titans?.[g.titan.spec.key]?.seen ? g.titan.spec.name : 'the titan'}`, Number(!!P.titans?.[g.titan.spec.key]?.seen));
  if (g.run) add('run', 'Win a dust run medal', Number((P.runs?.[g.run.key]?.medal || 0) > 0));
  if (g.glass?.list?.length) add('glass', 'Collect all the starglass', g.glass.list.filter(o => o.got).length, g.glass.list.length);
  if (env.camp?.pos) add('camp', 'Help the nomad camp', Number(!!g.campQuest?.paid));
  const done = P.worlds?.[surveyKey(env)]?.done || [];
  for (const l of lines) { l.done = done.includes(l.id) || l.have >= l.of; if (l.done) l.have = l.of; }
  return lines;
}
const groundOf = game => game.modes.find(m => m.kind === 'ground');
export function surveyNow(game) {
  const g = groundOf(game), at = game.mode; if (!g || !['ground', 'cavern', 'reef', 'sky', 'temple'].includes(at?.kind)) return null;
  const lines = surveyLines(game, g, at), n = lines.filter(l => l.done).length;
  return { lines, n, of: lines.length, name: g.env.planet.name, mastered: !!game.player.worlds?.[surveyKey(g.env)]?.mastered, next: lines.find(l => !l.done) };
}
// Checked about once a second: tick off what's newly done, and pay out.
export function surveyTick(mode, dt) {
  if ((mode.surveyT = (mode.surveyT ?? 2) - dt) > 0) return; mode.surveyT = 1;
  const game = mode.game, g = groundOf(game); if (!g || !['ground', 'cavern', 'reef', 'sky', 'temple'].includes(mode.kind) || !mode.me.alive) return;
  const P = game.player, key = surveyKey(g.env), lvl = g.env.level, book = P.worlds ??= {}, old = book[key], lines = surveyLines(game, g, mode);
  const fresh = lines.filter(l => l.done && !(old?.done || []).includes(l.id)), tally = mode.kind === 'reef' ? reefTally(P, mode.env) : null;
  if (!fresh.length && !(tally && tally[0] !== (old?.reefSeen?.[0] || 0))) return;
  const w = book[key] ??= { done: [] }; if (tally) w.reefSeen = tally;
  if (!fresh.length) return;
  for (const l of fresh) w.done.push(l.id);
  const n = lines.filter(l => l.done).length;
  for (const l of fresh) { game.addCredits(60 + lvl * 16, null); game.addXP(12 + lvl * 4, null); }
  if (n < lines.length || w.mastered) { game.ui.toast(`✓ ${fresh.map(l => l.label).join(' · ')} · survey ${n}/${lines.length}`, '#9fe8b0'); return game.save(false); }
  w.mastered = true;
  game.addCredits(1200 + lvl * 260, 'world mastered'); game.addXP(220 + lvl * 50, null);
  const it = genItem(mode.rng, { level: lvl + 3, tier: mode.rng.chance(.25) ? 6 : 5 }); if (!game.giveItem(it)) mode.addCrate({ pos: mode.me.pos.clone(), items: [it], drop: true, level: lvl });
  game.codexNote(record(P, 'worlds', g.env.planet.name)); game.ui.toast(`★ ${g.env.planet.name} mastered. There’s nothing here you haven’t done`, '#ffd34d', { milestone: true }); game.audio.level(); game.save(false);
}
export const mastered = P => Object.values(P.worlds || {}).filter(w => w.mastered).length;
export function surveyHTML(game, esc) {
  const S = surveyNow(game), n = mastered(game.player);
  if (!S) return '';
  return `<h3>World survey <small>${esc(S.name)} · ${S.mastered ? '★ mastered' : `${S.n}/${S.of}`}</small></h3><div class="survey">${S.lines.map(l => `<div class="${l.done ? 'done' : ''}"><span>${l.done ? '✓' : '○'}</span>${esc(l.label)}${l.of > 1 && !l.done ? ` <small>${l.have}/${l.of}</small>` : ''}</div>`).join('')}</div><div class="muted small">Finish every line to master this world.${n ? ` Mastered so far: ${n}.` : ''}</div>`;
}
