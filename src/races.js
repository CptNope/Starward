// Ring races: most systems have one course of gates around a world. Fly through the first gate to
// start the clock. Times are judged against your own hull, so any ship can win gold.
import * as THREE from 'three';
import { RNG, hashStr } from './rng.js';
import { clearOf } from './spacefeatures.js';
import { record } from './career.js';

export const GATE_R = 150, MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const COL = { wait: 0x3a7fae, next: 0x7dffb0, after: 0x3f8fd0, done: 0x24384a };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export const hasRace = (U, sysId) => sysId === U.startSystem || new RNG(hashStr(`race:${U.seed}:${sysId}`)).chance(.65);
// Average speed needed for each medal, as a share of the hull's full throttle.
export const limits = (length, speed) => ({ gold: length / (speed * 1.12) + 3, silver: length / (speed * .88) + 4, bronze: length / (speed * .62) + 6 });
export const medalFor = (t, L) => t <= L.gold ? 3 : t <= L.silver ? 2 : t <= L.bronze ? 1 : 0;
export const purse = (level, medal) => [0, 1, 2, 3.5][medal] * (120 + level * 45);

export function placeRace(mode) {
  mode.race = null;
  if (!hasRace(mode.U, mode.sysId) || !mode.planets.length) return;
  const r = new RNG(hashStr(`course:${mode.U.seed}:${mode.sysId}`)), pl = mode.planets[0], n = r.int(9, 12);
  const R = pl.radius + r.range(1500, 2100), dir = r.chance(.5) ? 1 : -1, a0 = r.range(0, 6.28), span = Math.min(5.4, (n - 1) * 850 / R), f = r.int(2, 4), lift = r.range(240, 420);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-.25, .25), 0, r.range(-.25, .25)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = a0 + dir * u * span, rad = R * (1 + Math.sin(u * 6.28 * f) * .1);
    pts.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(u * 6.28 * (f - 1)) * lift, Math.sin(a) * rad).applyQuaternion(tilt).add(pl.pos));
    clearOf(mode, pts[i], 420);
  }
  const geo = new THREE.TorusGeometry(GATE_R, 7, 8, 48), root = new THREE.Group(); mode.scene.add(root);
  const gates = pts.map((pos, i) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COL.wait, transparent: true, opacity: .8, toneMapped: false }));
    m.position.copy(pos); m.lookAt(_v.copy(pts[Math.min(n - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).add(pos)); root.add(m);
    return m;
  });
  let length = 0; for (let i = 1; i < n; i++) length += pts[i].distanceTo(pts[i - 1]);
  mode.race = { root, gates, pts, length, name: pl.data.name + ' Ring Run', at: -1, t: 0, prev: mode.player.pos.clone() };
  paint(mode.race);
}
function paint(R) {
  R.gates.forEach((m, i) => {
    const c = R.at < 0 ? (i ? COL.wait : COL.next) : i < R.at ? COL.done : i === R.at ? COL.next : i === R.at + 1 ? COL.after : COL.wait;
    m.material.color.set(c).multiplyScalar(c === COL.next ? 1.9 : 1); m.material.opacity = R.at < 0 ? (i ? .22 : .95) : i < R.at ? .15 : i === R.at ? 1 : .5;
  });
}
// Did the ship cross this gate's disc between two frames?
export function crossed(from, to, gate) {
  _v.set(0, 0, 1).applyQuaternion(gate.quaternion);
  const a = _w.copy(from).sub(gate.position).dot(_v), b = _w.copy(to).sub(gate.position).dot(_v);
  if (a * b > 0 || a === b) return false;
  return _w.copy(from).lerp(to, a / (a - b)).distanceTo(gate.position) < GATE_R;
}
function stop(mode, why) { const R = mode.race; R.at = -1; R.t = 0; paint(R); mode.game.ui.toast(why, '#ff7a5a'); }

export function updateRace(mode, dt) {
  const R = mode.race, p = mode.player, g = mode.game;
  if (!R) return;
  R.root.visible = !mode.rift;
  if (mode.rift || !p.alive || mode.descent) { if (R.at >= 0) stop(mode, 'Race abandoned'); R.prev.copy(p.pos); return; }
  const next = R.gates[Math.max(0, R.at)];
  next.scale.setScalar(1 + Math.sin(mode.time * 5) * .025);
  if (R.at >= 0) {
    R.t += dt;
    if (mode.cruise > .15) stop(mode, 'Cruise drive engaged. Race over');
    else if (R.t > limits(R.length, p.st.speed).bronze * 1.6) stop(mode, 'Out of time. Fly through the first gate to try again');
  }
  if (R.prev.distanceTo(p.pos) < 1200 && mode.cruise < .15 && crossed(R.prev, p.pos, next)) {
    next.scale.setScalar(1);
    if (R.at < 0) {
      R.at = 1; R.t = 0;
      const L = limits(R.length, p.st.speed);
      g.ui.toast(`${R.name} · ${R.gates.length} gates · Gold ${L.gold.toFixed(0)} s, Silver ${L.silver.toFixed(0)} s, Bronze ${L.bronze.toFixed(0)} s`, '#7dffb0', { milestone: true });
    } else R.at++;
    g.audio.tone(600 + Math.max(0, R.at) * 45, .14, 'triangle', .12, 1.3);
    if (R.at >= R.gates.length) finish(mode); else paint(R);
  }
  R.prev.copy(p.pos);
}
function finish(mode) {
  const R = mode.race, g = mode.game, P = g.player, t = R.t, medal = medalFor(t, limits(R.length, mode.player.st.speed));
  const book = P.races ??= {}, old = book[mode.sysId] || { best: Infinity, medal: 0 };
  // A medal pays once. Winning a better one pays the difference, so a course can't be farmed.
  const cr = Math.max(0, Math.round(purse(mode.sys.level, medal) - purse(mode.sys.level, old.medal)));
  const pb = old.medal > 0 && t < old.best;
  if (medal) book[mode.sysId] = { best: +Math.min(old.best, t).toFixed(2), medal: Math.max(old.medal, medal) };
  R.at = -1; R.t = 0; paint(R);
  if (!medal) return g.ui.toast(`Finished in ${t.toFixed(1)} s · too slow for a medal`, '#ffb05a', { milestone: true });
  g.ui.toast(`${MEDALS[medal]} · ${t.toFixed(1)} s${pb ? ' · new best' : ''}${cr ? ` · +${cr} cr` : ''}`, ['', '#d79b6a', '#dfe8f0', '#ffd34d'][medal], { milestone: true });
  if (cr) { g.addCredits(cr); g.addXP(30 * medal + mode.sys.level * 5 * medal, null); }
  g.audio.level();
  g.orderProgress('race');
  if (medal === 3) g.codexNote(record(P, 'races', mode.U.systems[mode.sysId].name));
}
