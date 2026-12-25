// Rockfall, the arcade cabinet on every station concourse. Dodge the rocks, grab the sparks. The
// rules live here without any drawing, so tests can play it.
export const W = 300, H = 340;
export function newGame(seed = 1) {
  return { x: W / 2, t: 0, score: 0, rocks: [], sparks: [], over: false, next: .5, spark: 1.4, combo: 0, seed: (seed >>> 0) || 1 };
}
function rnd(G) { G.seed = (G.seed * 1664525 + 1013904223) >>> 0; return G.seed / 4294967296; }
export const fall = G => 95 + Math.min(210, G.t * 4.2);
// steer: -1 to 1, or give `to` to slide towards a point.
export function step(G, dt, steer = 0, to = null) {
  if (G.over) return G;
  dt = Math.min(dt, .05); G.t += dt;
  const v = 270, want = to === null ? steer : Math.max(-1, Math.min(1, (to - G.x) / 12));
  G.x = Math.max(11, Math.min(W - 11, G.x + want * v * dt));
  const y = H - 34, f = fall(G);
  if ((G.next -= dt) <= 0) { G.next = Math.max(.2, .62 - G.t * .008); const r = 9 + rnd(G) * 13; G.rocks.push({ x: r + rnd(G) * (W - 2 * r), y: -r, r, v: f * (.85 + rnd(G) * .4), a: rnd(G) * 6, s: rnd(G) * 4 - 2 }); }
  if ((G.spark -= dt) <= 0) { G.spark = 1.1 + rnd(G) * .8; G.sparks.push({ x: 14 + rnd(G) * (W - 28), y: -8, v: f * .8 }); }
  for (const o of G.rocks) { o.y += o.v * dt; o.a += o.s * dt; if (Math.hypot(o.x - G.x, o.y - y) < o.r + 7) G.over = true; }
  for (const o of G.sparks) { o.y += o.v * dt; if (Math.hypot(o.x - G.x, o.y - y) < 19) { o.got = true; G.combo++; G.score += 10 + Math.min(20, G.combo * 2); } else if (o.y > H + 10) G.combo = 0; }
  G.rocks = G.rocks.filter(o => o.y < H + 30); G.sparks = G.sparks.filter(o => !o.got && o.y < H + 12);
  G.score += dt * 6;
  return G;
}
export const score = G => Math.floor(G.score);

const shape = [1, .8, 1.05, .75, .95, .85, 1.1];
export function draw(c, G, best) {
  c.fillStyle = '#050a16'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const y = (i * 53 + G.t * (20 + i % 3 * 18)) % H; c.fillStyle = i % 3 ? '#23385c' : '#5d86c4'; c.fillRect((i * 97) % W, y, 1.5, 1.5 + i % 3); }
  for (const o of G.sparks) { c.save(); c.translate(o.x, o.y); c.rotate(G.t * 3); c.fillStyle = '#ffd34d'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 8; c.lineTo(Math.cos(i * .785) * r, Math.sin(i * .785) * r); } c.fill(); c.restore(); }
  for (const o of G.rocks) { c.save(); c.translate(o.x, o.y); c.rotate(o.a); c.beginPath(); shape.forEach((k, i) => c.lineTo(Math.cos(i * .8976) * o.r * k, Math.sin(i * .8976) * o.r * k)); c.closePath(); c.fillStyle = '#6a4f49'; c.fill(); c.strokeStyle = '#c08a72'; c.lineWidth = 1.5; c.stroke(); c.restore(); }
  const y = H - 34; c.fillStyle = G.over ? '#ff5a5a' : '#7ff3ff'; c.beginPath(); c.moveTo(G.x, y - 13); c.lineTo(G.x + 10, y + 9); c.lineTo(G.x, y + 4); c.lineTo(G.x - 10, y + 9); c.fill();
  if (!G.over) { c.fillStyle = '#ffb05a'; c.beginPath(); c.moveTo(G.x - 4, y + 7); c.lineTo(G.x + 4, y + 7); c.lineTo(G.x, y + 14 + Math.sin(G.t * 40) * 4); c.fill(); }
  c.font = '700 15px Inter, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#e7f9ff'; c.fillText(score(G), 10, 21); c.textAlign = 'right'; c.fillStyle = '#ffd34d'; c.fillText('TO BEAT ' + best, W - 10, 21);
}

// The cabinet's screen: runs inside a dialog until it closes.
export function playArcade(game, { target, champion, onScore }) {
  const ui = game.ui, keys = new Set(), G = newGame(Date.now()); let to = null, last = performance.now(), done = false;
  ui.dialog('Rockfall', `Station record: ${champion} · ${target}`, `<canvas class="arcade" width="${W * 2}" height="${H * 2}" aria-label="Rockfall arcade game"></canvas><p class="muted">A and D, the arrow keys, a stick or your finger. Dodge rocks, catch sparks.</p>`, [{ label: 'Walk away', fn: () => ui.close() }]);
  const cv = ui.overlay.querySelector('.arcade'), c = cv.getContext('2d'); c.scale(2, 2);
  const down = e => { if (/^(Arrow(Left|Right)|Key[AD])$/.test(e.code)) { keys.add(e.code); to = null; e.preventDefault(); } }, up = e => keys.delete(e.code);
  const touch = e => { const r = cv.getBoundingClientRect(); to = (e.clientX - r.left) / r.width * W; e.preventDefault(); };
  addEventListener('keydown', down); addEventListener('keyup', up); cv.addEventListener('pointerdown', touch); cv.addEventListener('pointermove', touch);
  const stop = () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  const frame = now => {
    if (!cv.isConnected) return stop();
    const stick = game.input.gp && !game.input.gp.touch ? game.input.gp.lx : 0;
    const steer = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) || stick;
    if (stick) to = null;
    const had = G.combo; step(G, (now - last) / 1000, steer, to); last = now; draw(c, G, target);
    if (G.combo > had) game.audio.tone(700 + Math.min(8, G.combo) * 70, .07, 'square', .05);
    if (!G.over) return requestAnimationFrame(frame);
    if (done) return; done = true; stop();
    game.audio.tone(130, .3, 'sawtooth', .08, .4);
    onScore(score(G));
  };
  requestAnimationFrame(frame);
  return G;
}
