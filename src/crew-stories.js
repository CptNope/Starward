// Crew stories: everyone who signs on is carrying something. Earn their trust and they'll tell
// you, a chapter at a time. The last chapter is a showdown; see it through and they're loyal
// for good, with twice the ship bonus.
import { RNG, hashInts } from './rng.js';
import { dist } from './gen/universe.js';
import { personName, shipName } from './gen/names.js';
import { trust } from './crew.js';

export const TRUST = [10, 25, 40];
const G = {
  pirates: n => `Destroy ${n} pirate ships`, kills: n => `Destroy or disable ${n} hostile ships`, trade: n => `Sell ${n} units of commodities`,
  land: n => `Land on ${n} different planets`, board: n => `Board ${n} ships or wrecks`, event: n => `Resolve ${n} galaxy event${n > 1 ? 's' : ''}`,
  contract: n => `Complete ${n} contracts`, mine: n => `Break ${n} asteroids`, jump: n => `Visit ${n} different star systems`,
  hunt: n => `Hunt ${n} alien creatures`, forage: n => `Explore ${n} points of interest on planets`,
};
// Two chapters of [kind, need, what they tell you, what they say after], then the showdown.
export const STORIES = {
  merchant: { title: 'The Ledger', a: ['trade', 25, 'I didn’t leave my trading house. It was taken, one forged signature at a time. Let me work a few deals and see who still answers my calls.', 'Three old partners picked up. One of them was frightened.'],
    b: ['contract', 2, 'Someone is buying up everyone who remembers my name. Keep us visible. Let them hear we’re doing honest work.', 'It worked. They’ve stopped buying people and started sending ships.'],
    foe: 'The one who forged my name is flying my own flagship. I want it off the lanes.', end: 'It’s only a ledger, in the end. But the last line balances.' },
  soldier: { title: 'The Ninth Squad', a: ['kills', 8, 'There were nine of us. The order to hold came from someone who had already left. I need to know I can still do this with people I trust.', 'Steady hands. I’d forgotten that feeling.'],
    b: ['board', 2, 'Our old transport’s logs were scattered through the wrecks of this sector. Get me aboard a few.', 'Found it. The order, and the name on it.'],
    foe: 'He sold our position and bought a warship with it. I’d like to return the order.', end: 'Nine names. I read them all out on an open channel. Thank you for waiting.' },
  pilot: { title: 'The Long Lane', a: ['jump', 4, 'My sister flew a lane nobody else would chart. I’ve been checking the ends of it ever since. Take me past a few more stars?', 'Her transponder code is in a beacon log. She made it further than they told me.'],
    b: ['land', 3, 'She’d have put down somewhere to patch the hull. She always did. Let’s look.', 'A landing scar, a stripped panel and her initials. Then a second set of tracks.'],
    foe: 'A pirate is flying with her callsign painted on the nose. It isn’t theirs.', end: 'I’ve got her flight recorder. She was laughing on it. The lane has a name now.' },
  engineer: { title: 'The Flaw', a: ['mine', 10, 'I designed a reactor that killed eleven people. The board said operator error. I need the raw ore to prove it was the casing.', 'The alloy cracks exactly where I said it would.'],
    b: ['board', 2, 'They kept building it. Get me aboard ships of that generation and I’ll pull the serial plates.', 'Every plate is filed off. Someone knows exactly what they sold.'],
    foe: 'The contractor who signed off the casing is running. In a ship with a safe reactor, naturally.', end: 'Eleven families got the report this morning. I put my name at the top of it.' },
  gunner: { title: 'One Good Shot', a: ['pirates', 6, 'I froze once. One second. I still count it. Point me at something that deserves it.', 'No second lost. Not one.'],
    b: ['event', 1, 'I want to be there when somebody’s calling for help this time. Take us to one.', 'They’re alive because we came. That’s a better number to count.'],
    foe: 'The raider I froze in front of is still out there. Same hull, new paint.', end: 'I had the shot, and I took it. I think I’ll sleep now.' },
  scientist: { title: 'The Wrong Hypothesis', a: ['forage', 4, 'My paper said the monoliths were natural. I was paid to write that. Let me take some honest samples.', 'They’re not natural. I knew it when I wrote it.'],
    b: ['land', 3, 'I need the same reading from more than one world, or they’ll call it noise.', 'Every world. The same note. It’s a warning.'],
    foe: 'My old sponsor is stripping a site and burning the records behind them. Stop that ship.', end: 'I’ve retracted the paper and published the truth. Nobody’s clapping. I’ve never been happier.' },
  medic: { title: 'Triage', a: ['forage', 4, 'There was an outbreak and forty doses. I chose who got them. I’d like to never run out again. Help me gather what grows out there.', 'Enough for a thousand. It would have been enough.'],
    b: ['contract', 2, 'The rest of that shipment was reported lost. It wasn’t lost. Take some work near the docks and let me ask around.', 'Sold. Three hundred doses, sold, while I was choosing.'],
    foe: 'The hauler who sold them has a new ship and a clean licence.', end: 'He asked me to treat him. I did. That’s the difference between us.' },
  smuggler: { title: 'Paid in Full', a: ['trade', 25, 'I owe a very patient person a very large sum. Move some cargo with me and I can start being boring.', 'First instalment paid. They sent flowers. That’s bad.'],
    b: ['jump', 4, 'The flowers had a tracker in them. Let’s give it an interesting tour.', 'They followed every jump. So now I know who they’ve sent.'],
    foe: 'The collector is waiting, and doesn’t want money any more.', end: 'Debt’s cleared. I keep reaching for the exits and there’s nothing behind me.' },
};

export const storyOf = c => STORIES[c.role] || STORIES.pilot;
export const goalText = (kind, n) => G[kind](n);
export const loyal = c => !!c.story?.done;

// 'locked' (needs trust), 'offer', 'active', 'ready' (come and talk), 'hunt', 'lost' (hunt dropped) or 'done'.
export function stage(p, c) {
  const s = c.story;
  if (s?.done) return 'done';
  const ch = s?.ch || 0;
  if (s?.open) {
    if (ch < 2) return s.got >= s.need ? 'ready' : 'active';
    return p.missions.some(m => m.story === c.id && !m.done) ? 'hunt' : 'lost';
  }
  return trust(c) >= TRUST[ch] ? 'offer' : 'locked';
}

// Begin the next chapter. The showdown adds a contract of its own, on top of the usual five.
export function begin(U, p, c) {
  const st = stage(p, c);
  if (st !== 'offer' && st !== 'lost') return null;
  const s = c.story ??= { ch: 0, got: 0, need: 0, seen: [], open: false, done: false }, S = storyOf(c);
  s.open = true;
  if (s.ch < 2) {
    const [kind, need, text] = s.ch ? S.b : S.a;
    Object.assign(s, { kind, need, got: 0, seen: [] });
    return { text, goal: goalText(kind, need) };
  }
  const m = showdown(U, p, c);
  p.missions.push(m);
  return { text: S.foe, goal: `${m.targetName} in ${m.sysName}`, mission: m };
}

function showdown(U, p, c) {
  const r = new RNG(hashInts(c.seed, 808)), here = U.systems[p.systemId];
  const near = U.systems.filter(s => s.id !== here.id && dist(s, here) < 14).sort((a, b) => dist(a, here) - dist(b, here)).slice(0, 8);
  const t = near.length ? r.pick(near) : here, foe = r.pick(U.factions.filter(f => f.ideology === 'pirate')) || U.factions[0];
  const giver = c.faction ?? U.factions.find(f => f.ideology !== 'pirate').id, level = Math.max(t.level, p.level);
  return { id: `s${Date.now().toString(36)}${c.id}`, type: 'bounty', story: c.id, sysId: t.id, sysName: t.name, level, giver, giverName: U.factions[giver].name, done: false, faction: foe.id,
    targetName: `${personName(foe.culture, r)}'s ${shipName(r, foe.culture)}`, cls: r.pick(['gunship', 'corvette']), escorts: 2,
    title: `${c.name}: ${storyOf(c).title}`, desc: `${c.name}’s past is waiting in ${t.name}. End it.`,
    reward: { credits: 600 + level * 200, xp: 100 + level * 30, rep: 0, item: true } };
}

// Count something the crew did. Returns the members whose chapter was just finished.
export function progressStories(p, kind, n = 1, key) {
  const out = [];
  for (const c of p.crew) {
    const s = c.story;
    if (!s?.open || s.done || s.ch > 1 || s.kind !== kind || s.got >= s.need) continue;
    if (key !== undefined) { if (s.seen.includes(key)) continue; s.seen.push(key); }
    s.got = Math.min(s.need, s.got + n);
    if (s.got >= s.need) out.push(c);
  }
  return out;
}

// Hear them out after a chapter. Returns what they say.
export function closeChapter(p, c) {
  if (stage(p, c) !== 'ready') return null;
  const s = c.story, text = (s.ch ? storyOf(c).b : storyOf(c).a)[3];
  s.ch++; s.open = false; s.seen = [];
  c.trust = Math.min(100, trust(c) + 8);
  return text;
}

export function finishStory(p, id) {
  const c = p.crew.find(x => x.id === id);
  if (!c?.story || c.story.done) return null;
  c.story.done = true; c.story.open = false;
  c.trust = 100;
  return c;
}
