import { BIOMES, HULL_CLASSES } from './data.js';
import { options, tracks, count, rank, stars, allowed, applyFinish, factory, finish, renown, title, TITLES, codex, codexEntries, codexGoal, codexDone, renownCredits, renownLuck } from './career.js';
import { preview } from './preview.js';

export function careerPage(p, home) {
  const log = p.career?.biomes || [];
  const cards = Object.entries(tracks).map(([id, track]) => {
    const n = count(p, id), r = rank(p, id), st = stars(p, id);
    const goal = r < 3 ? track.goals[r] : track.step ? track.goals[2] + (st + 1) * track.step : null;
    const milestones = track.goals.map((g, i) =>
      '<li class="' + (i < r ? 'up' : '') + '"><b>' + (i < r ? '✓' : g) + '</b>' + track.rewards[i] + '</li>');
    const next = r < 3 ? n + ' / ' + goal + ' to next rank' : goal ? n + ' / ' + goal + ' to renown ★' + (st + 1) : 'Mastered';
    return '<section><small>RANK ' + r + ' / 3' + (st ? ' · ★' + st : '') + '</small><h2>' + track.name + '</h2><p>' + track.task +
      '</p><progress value="' + n + '" max="' + (goal || n || 1) + '"></progress><div>' + next + '</div><ol>' + milestones.join('') + '</ol></section>';
  });
  const R = renown(p), nextTitle = TITLES.find(([k]) => k > R);
  const books = Object.entries(codex).map(([id, c]) => {
    const got = codexEntries(p, id), goal = codexGoal(p, id), done = codexDone(p, id);
    const all = c.of && !c.fixed ? c.of(p) : null;
    const chips = c.fixed || c.log ? '' : all ? all.map(x => '<span class="' + (got.includes(x) ? 'up">✓ ' : 'muted">○ ') + c.label(x) + '</span>').join('')
      : got.slice(-8).map(x => '<span class="up">' + String(c.label(x)).replace(/[<>&]/g, '') + '</span>').join('');
    return '<section><h4>' + (done ? '✓ ' : '') + c.name + ' <small class="muted">' + Math.min(got.length, goal) + ' / ' + goal + '</small></h4><div class="chips">' + chips + '</div></section>';
  });
  return '<h3>Captain’s career</h3><div class="renown"><b>' + R + '</b><div><div class="t">' + title(p) + '</div><div class="muted">Renown · +' +
    Math.round(renownCredits(p) * 100) + '% contract pay · +' + Math.round(renownLuck(p) * 1000) / 10 + '% loot quality' +
    (nextTitle ? ' · ' + nextTitle[1] + ' at ' + nextTitle[0] : '') + '</div></div><div class="muted small">Earn renown stars by going past rank 3 on any track and by completing codex collections. Every track keeps going.</div></div>' +
    '<div class="muted">Rewards unlock automatically and stay with you across ships.</div>' +
    '<div class="career cols3">' + cards.join('') + '</div><h3>Biome log · ' + log.length + ' / ' + BIOMES.length + '</h3>' +
    '<div class="biomelog">' + BIOMES.map(b => '<span class="' + (log.includes(b.id) ? 'up">✓ ' : 'muted">○ ') + b.name + '</span>').join('') +
    '</div><h3>Codex <small>each finished collection is worth two renown stars</small></h3><div class="codex">' + books.join('') + '</div>' +
    '<p>' + (home ? '<button data-a="studio">Hull paint &amp; cabin lights</button>' :
      'Use the fabricator in your cabin to try paint and lighting, including locked colors.') + '</p>';
}

function choices(key, p, draft) {
  return '<div class="swatches">' + Object.entries(options[key]).map(([id, [name, hex]]) => {
    const selected = draft[key] === id, locked = !allowed(p, key, id);
    const color = hex === null ? 'linear-gradient(130deg,#acc5cc,#253446)' : '#' + hex.toString(16).padStart(6, '0');
    return '<button data-a="style" data-v="' + key + '/' + id + '" aria-pressed="' + selected + '">' +
      (key === 'level' ? '' : '<i style="background:' + color + '"></i>') + name +
      (locked ? ' <small class="gold" aria-label="Locked">◆</small>' : '') + '</button>';
  }).join('') + '</div>';
}

export function studio(ui, action = 'open') {
  const game = ui.game, p = game.player, cls = p.ship.cls;
  if (!game.mode.env?.home) return;
  if (action === 'open') ui.design = { cls, draft: finish(p), tab: 'body', angle: -0.91 };
  else if (ui.modal !== 'studio' || ui.design?.cls !== cls) return;
  const state = ui.design, draft = state.draft;
  const [field, value] = action.split('/');
  if (field === 'apply') {
    if (!applyFinish(p, cls, draft)) return;
    game.mode.env.setLighting(draft);
    game.statsChanged();
    game.save(false);
    ui.close();
    ui.toast('Paint and lighting applied', '#7ee08a');
    return;
  }
  if (field === 'reset') Object.assign(draft, factory);
  if (field === 'angle') state.angle += Number(value) * Math.PI / 4;
  if (field === 'tab') state.tab = value;
  if (Object.hasOwn(options, field) && Object.hasOwn(options[field], value)) draft[field] = value;

  const cabin = state.tab === 'light';
  const hull = HULL_CLASSES.find(h => h.id === cls);
  const locked = Object.keys(factory).filter(k => !allowed(p, k, draft[k]));
  const needs = locked.map(k => {
    const [label, , id] = options[k][draft[k]];
    if (id === 'supplier') return 'Claim a Partner reward at a settlement supplier kiosk';
    return label + ' requires ' + tracks[id].name + ' ' + (k === 'light' ? 2 : 1);
  });
  const tabs = [['body', 'Hull'], ['trim', 'Trim'], ['light', 'Cabin']].map(([k, label]) =>
    '<button data-a="style" data-v="tab/' + k + '" aria-pressed="' + (k === state.tab) + '">' + label + '</button>');
  const caption = [options.body[draft.body][0], options.trim[draft.trim][0] + ' trim',
    options.light[draft.light][0] + ' lights', options.level[draft.level][0]].join(' · ');
  ui.open('studio', '<section class="panel studio"><header><strong>' + hull.name +
    ' <small>/ Appearance</small></strong><button data-a="close" aria-label="Close">×</button></header>' +
    '<div class="stylegrid"><div class="proof"><canvas width="840" height="560" aria-label="Appearance preview"></canvas>' +
    (cabin ? '' : '<button data-a="style" data-v="angle/-1" aria-label="Rotate left">‹</button><button data-a="style" data-v="angle/1" aria-label="Rotate right">›</button>') +
    '<div>' + caption + '</div></div><div class="picker"><nav>' + tabs.join('') + '</nav>' +
    choices(state.tab, p, draft) + (cabin ? '<h3>Brightness</h3>' + choices('level', p, draft) : '') +
    '<p class="' + (locked.length ? 'gold' : 'muted') + '">' + (locked.length ? [...new Set(needs)].join(' · ') :
      '◆ Preview locked colors. Check Career or earn Guild gold from a settlement partner reward.') + '</p></div></div>' +
    '<footer><button data-a="style" data-v="reset">Factory reset</button><button data-a="close">Cancel</button>' +
    '<button class="primary" data-a="style" data-v="apply" ' + (locked.length ? 'disabled' : '') + '>Apply to ' + hull.name + '</button></footer></section>');
  preview(game, ui.overlay.querySelector('canvas'), draft, cabin, state.angle);
}
