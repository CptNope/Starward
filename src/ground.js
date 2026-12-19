import * as THREE from 'three';
import { RNG, clamp } from './rng.js';
import { BIOMES } from './data.js';
import { genNPC, hostileToPlayer } from './gen/universe.js';
import { mat, glowSprite, starfield, litMat } from './models.js';
import { padYaw, deckHeight, parkedHeight, rampAt, rampLane } from './undercarriage.js';
import { playerHull } from './ships.js';
import { Q } from './quality.js';
import { HULL_CLASSES } from './data.js';
import { mineralCatalog } from './survey.js';
import { makeSurface, SIZE, SEGMENTS, PAD_LIMIT, PAD_CLEAR } from './surface.js';
import { addArch, dressCoast } from './landmarks.js';
import { ECOLOGY, formationSites } from './ecology.js';
import { addAtmosphere } from './atmosphere.js';
import { addFormations } from './formations.js';
import { nearTrail } from './trails.js';
import { townsFor } from './settlements.js';
import { buildTown } from './settlement-art.js';
import { baseAt, baseFloor, inside } from './bases.js';
import { baseWatch } from './base-watch.js';
import { buildShelter } from './base-art.js';
import { retire } from './loadout.js';
import { dressLanding, buildLedges } from './landing.js';
export { PAD_LIMIT, PAD_CLEAR };

export function makeGroundEnv(game, sys, planet, site = null) {
  const U = game.U, P = game.player, N = SEGMENTS;
  const biome = BIOMES.find(b => b.id === planet.biome);
  const base = baseAt(P, sys, planet);
  const surface = makeSurface(U, sys, planet, biome, base);
  const { sites, arch, amp, noise, waterY, resolvePad } = surface;
  const level = sys.level, pad = resolvePad(site || undefined);
  const terrain = surface.levelPad(pad), padY = terrain(pad.x, pad.z);
  // The pad sits above the terrain. Follow its 16-sided bevel so boots
  // touch the painted deck and descend smoothly over the outside edge.
  const height = (x,z) => {
    const dx = x-pad.x, dz = z-pad.z;
    if (dx*dx+dz*dz < 225) {
      const ramp=rampAt(dx,dz);
      if (ramp!==null) return padY+deckHeight+ramp;
      const sector = Math.PI/8;
      const a = (Math.floor(Math.atan2(dz,dx)/sector)+.5)*sector;
      const r = (dx*Math.cos(a)+dz*Math.sin(a))/Math.cos(sector/2);
      return padY + deckHeight * clamp(15-r, 0, 1);
    }
    return baseFloor(env.base,x,z,terrain(x,z));
  };
  const flats = [{ ...pad, r: 22 }, ...sites, ...(arch ? [arch] : [])];
  const stream = tag => new RNG(planet.seed).fork(tag);
  const profile = ECOLOGY[biome.id], zones = surface.zones;
  const formations = formationSites(surface, planet, pad)
    .filter(f => !base || Math.hypot(f.x-base.x,f.z-base.z) >= f.r+16);
  if (base) flats.push({ ...base, r: 15 });

  // ---- colliders ----
  const boxes = []; // {minX,maxX,minZ,maxZ,top}
  const circles = []; const grid = new Map();
  const addCircle = (x, z, rad) => { const c = { x, z, r: rad }; circles.push(c); const k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); };
  const collide = (pos, rad) => {
    for (const b of boxes) {
      if (b.ship && rampLane(pos,pad)) continue;
      if (pos.y > b.top || (b.ledge && pos.y >= b.top-.001) || b.bottom !== undefined) continue;
      const cx = clamp(pos.x, b.minX, b.maxX), cz = clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x = cx + dx / d * rad; pos.z = cz + dz / d * rad; }
        else { // inside: push out shortest axis
          const opts = [[b.minX - rad - pos.x, 0], [b.maxX + rad - pos.x, 0], [0, b.minZ - rad - pos.z], [0, b.maxZ + rad - pos.z]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]));
          pos.x += opts[0][0]; pos.z += opts[0][1];
        }
      }
    }
    const gx = Math.floor(pos.x / 20), gz = Math.floor(pos.z / 20);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const list = grid.get(`${gx + a},${gz + b}`); if (!list) continue;
      for (const c of list) { const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + rad; if (d < m && d > 1e-4) { pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; } }
    }
  };
  // Reuse the same core for projectiles and the camera on every quality preset.
  const shotGrid = new Map();
  for (const p of formations) {
    const cover = { x: p.x, z: p.z, r2: (p.r * 0.8) ** 2, top: terrain(p.x, p.z) + p.span * 0.52 };
    for (let i = Math.floor((p.x - p.r) / 20); i <= Math.floor((p.x + p.r) / 20); i++) {
      for (let j = Math.floor((p.z - p.r) / 20); j <= Math.floor((p.z + p.r) / 20); j++) {
        const key = i + ',' + j;
        if (!shotGrid.has(key)) shotGrid.set(key, []);
        shotGrid.get(key).push(cover);
      }
    }
  }
  const blocksShot = (pos) => {
    if (pos.y < height(pos.x, pos.z)) return true;
    if (env.watch?.blocksShot(pos)) return true;
    const cover = shotGrid.get(Math.floor(pos.x / 20) + ',' + Math.floor(pos.z / 20));
    if (cover) for (const p of cover) {
      if (pos.y < p.top && (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2 < p.r2) return true;
    }
    for (const b of boxes) if ((!b.ship || rampAt(pos.x-pad.x,pos.z-pad.z)===null) && pos.y < b.top && (b.bottom === undefined || pos.y >= b.bottom) && pos.x > b.minX && pos.x < b.maxX && pos.z > b.minZ && pos.z < b.maxZ) return true;
    return Math.abs(pos.x) > SIZE / 2 || Math.abs(pos.z) > SIZE / 2;
  };

  const env = {
    surface, base, ledges: [], scenery: [], sheltered: pos => inside(env.base,pos),
    type: 'ground', level, gravity: planet.gravity, hazard: biome.hazard, bound: SIZE / 2 - 30, height, collide, blocksShot,
    title: `${planet.name} — ${biome.name} world · Threat ${planet.hostility}`, actors: [], crates: [], deposits: [], planet, biome,
    onExit: mode => mode.startLaunch(() => game.leaveSurface(mode)),
    sites, pad, padY, size: SIZE, waterY, arch, resolvePad, profile, zones, formations, trails: surface.trails,
    mineralSites: mineralCatalog(surface.deposits, biome.id, stream('ore-content')),
  };
  env.sys = sys;
  env.towns = townsFor(sys, planet, sites, env.mineralSites);
  const [mid, low, high] = biome.ground.map(c => new THREE.Color(c));
  const tmp = new THREE.Color(), stone = new THREE.Color(0x77747a);
  const wet = new THREE.Color(biome.id === 'toxic' ? 0x94b82a : 0x118cad);
  const sand = new THREE.Color(0xf1d596), foam = new THREE.Color(0x89e6dc);
  function tint(x, z, h) {
    const slope = surface.slope(x, z);
    const grain = noise.n2(x * 0.041, z * 0.041);
    const t = clamp(0.5 + h / (amp * 2) + grain * 0.12, 0, 1);
    tmp.copy(low).lerp(mid, Math.min(1, t * 1.65)).lerp(high, clamp((t - 0.63) * 2.7, 0, 1));
    if (biome.id === 'ocean') {
      tmp.copy(high).lerp(mid, t).lerp(sand, clamp((4 + grain - h) / 2.6, 0, 1));
      tmp.lerp(foam, clamp((waterY + 0.9 - h) / 0.9, 0, 1));
    }
    if (biome.water && h < waterY) return tmp.copy(wet).multiplyScalar(0.8 + (h - waterY) * 0.22);
    tmp.lerp(stone, clamp((slope - 0.38) * 1.4, 0, 0.7));
    return tmp.multiplyScalar(0.96 + grain * 0.23);
  }
  // Survey the unmodified landscape. The only local change at touchdown is the pad.
  env.colorAt = (x, z) => tint(x, z, surface.baseHeight(x, z));

  env.build = (scene) => {
    scene.background = new THREE.Color(biome.sky);
    scene.fog = new THREE.Fog(biome.fog, Math.min(80, Q.drawDist * 0.35), Q.drawDist + 60);
    if (biome.id === 'barren' || biome.id === 'crystal') scene.add(starfield(Math.round(Q.stars / 2), Q.drawDist + 40));
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.0); sun.position.set(200, 300, 120); scene.add(sun);
    scene.add(new THREE.HemisphereLight(biome.sky, biome.ground[1], 0.9));
    scene.add(new THREE.AmbientLight(0xffffff, 0.15));
    // terrain mesh
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; const cols = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k), h = terrain(x, z);
      pos.setY(k, h);
      tint(x, z, h).toArray(cols, k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.computeVertexNormals();
    const updateTerrain = terrainWindow(geo, pad);
    scene.add(new THREE.Mesh(geo, litMat({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 })));
    if (biome.water) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 1.2, SIZE * 1.2), litMat({ color: biome.id === 'toxic' ? 0x7a9a20 : 0x17869b, transparent: true, depthWrite: false, opacity: 0.56, roughness: 0.15, metalness: 0.3 }));
      w.rotation.x = -Math.PI / 2; w.position.y = waterY; scene.add(w);
    }
    // Reserve identical physical footprints before choosing visible meshes.
    for (const p of formations) addCircle(p.x, p.z, p.r);
    const set = addFormations(scene, env, stream('edges'));
    const weather = addAtmosphere(scene, env, stream('weather'));
    env.update = (dt, mode) => { updateTerrain(mode.me.pos); set.update(mode.me.pos); weather(mode); env.watch.update(dt); for (const update of terminals) update(); };
    env.dispose = () => set.dispose();
    // props
    scatterProps(scene, stream('props'), biome, height, addCircle, [...flats, ...formations], surface, env.scenery);
    if (arch) {
      addArch(scene, arch, addCircle);
      dressCoast(scene, surface, pad, height, stream('tideline'));
    }
    // landing pad + ship
    const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 0.6, 16), mat(0x8a9098, { metal: 0.15, rough: 0.7 })); padMesh.position.set(pad.x, padY + 0.3, pad.z); scene.add(padMesh);
    const beacons = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.12, 0.34), mat(0xa0dce6, { emissive: 0x46e5ff, ei: 1.5 }), 16);
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) * Math.PI / 8;
      beacons.setMatrixAt(i, new THREE.Matrix4().makeRotationY(a).setPosition(pad.x + Math.sin(a) * 13, padY + 0.61, pad.z + Math.cos(a) * 13));
    }
    scene.add(beacons);
    dressLanding(scene, env);
    const hc = HULL_CLASSES.find(h => h.id === P.ship.cls);
    const ship = playerHull(P, hc.size * 1.4); ship.position.set(pad.x, padY + parkedHeight, pad.z); ship.rotation.y = padYaw; scene.add(ship);
    env.shipMesh = ship; env.shipRest = padY + parkedHeight;
    for (const e of ship.userData.engines) e.material.opacity = 0.12; // parked: engines idling
    boxes.push({ ship:true, minX: pad.x - 5, maxX: pad.x + 5, minZ: pad.z - 5, maxZ: pad.z + 5, top: padY + 4 });
    // outposts
    const terminals = env.towns.map(town => buildTown(scene, town, env, game, boxes));
    for (const [i, s] of sites.entries()) if (s.kind !== 'faction')
      buildSite(scene, s, env, stream(`site-${i}`), U, P, sys, boxes);
    buildLedges(scene,env,boxes);
    env.watch = baseWatch(scene,game,env);
    const permanent = boxes.length;
    env.refreshBase = () => {
      if (env.shelter) retire(env.shelter);
      boxes.length = permanent;
      env.shelter = env.base ? buildShelter(scene,env.base,boxes) : null;
      env.watch.sync();
    };
    env.refreshBase();
    // wildlife
    const r = stream('wildlife');
    const packs = Math.round(2 + planet.hostility * 0.8);
    for (let i = 0; i < packs; i++) {
      const habitat = stream('pack-' + i);
      let cx, cz;
      for (let attempt = 0; attempt < 60; attempt++) {
        cx = habitat.range(-395, 395); cz = habitat.range(-395, 395);
        if (surface.mainland(cx, cz) &&
            zones.every(z => Math.hypot(cx - z.x, cz - z.z) > z.r + 13) &&
            formations.every(p => Math.hypot(cx - p.x, cz - p.z) > p.r + 12) &&
            Math.hypot(cx - pad.x, cz - pad.z) >= 70 &&
            flats.every(f => Math.hypot(cx - f.x, cz - f.z) > f.r + 12)) break;
        cx = null;
      }
      if (cx === null) continue;
      const seed = r.int(1, 1e9), n = r.int(1, 4) + (planet.hostility >= 3 ? 1 : 0), lvl = Math.max(1, level + r.int(-1, 2));
      const aggressive = r.chance(0.4 + planet.hostility * 0.07);
      // the first animal of a pack of three or more is its alpha: bigger, tougher and worth more
      for (let k = 0; k < n; k++) env.actors.push({ kind: 'creature', seed, pack: seed, alpha: k === 0 && n >= 3, level: lvl, team: 'h', aggro: aggressive ? 30 : 9, name: 'Wildlife', pos: new THREE.Vector3(cx + r.range(-8, 8), 0, cz + r.range(-8, 8)) });
    }
    if (surface.trails) {
      const tide = surface.trails.tide;
      const watch = { x: tide.x * 1.29, z: tide.z * 1.29 };
      const pack = stream('tide-guard').int(1, 1e9);
      for (const side of [-1, 1]) env.actors.push({
        kind: 'creature', seed: pack, pack, level, team: 'h', aggro: 16, name: 'Tide hunter',
        pos: new THREE.Vector3(watch.x + side * 2, 0, watch.z - side * 2),
      });
    }
    // deposits & caches
    const loot = stream('cache-content');
    for (const { x, z, commodity, amount } of env.mineralSites) {
      const label = { ore: 'Raw Ore', crystal: 'Void Crystals', relic: 'Xeno Relic' }[commodity];
      env.deposits.push({ pos: new THREE.Vector3(x, 0, z), commodity, amount, label });
    }
    for (const p of surface.caches) {
      env.crates.push({ pos: new THREE.Vector3(p.x, 0, p.z), locked: loot.chance(0.3) ? Math.min(5, loot.int(1, 2 + Math.floor(sys.danger / 3))) : 0, level });
    }
    // missions targeting this planet
    for (const m of P.missions) if (!m.done && m.type === 'raid' && m.sysId === sys.id && m.planetId === planet.id) {
      const r = stream('raid-' + m.id);
      const { x: cx, z: cz } = surface.camp || surface.deposits[0];
      const pir = U.factions.find(f => f.id === m.faction) || U.factions.find(f => f.ideology === 'pirate');
      for (let k = 0; k < 4; k++) { const npc = genNPC(U, r, { faction: pir.id, role: 'soldier', level: m.level }); env.actors.push({ kind: 'npc', npc, level: npc.level, team: 'h', aggro: 40, pos: new THREE.Vector3(cx + r.range(-10, 10), 0, cz + r.range(-10, 10)) }); }
      const boss = genNPC(U, r, { faction: pir.id, role: 'soldier', level: m.level + 2 }); boss.name = m.targetName; boss.hp *= 3;
      env.actors.push({ kind: 'npc', npc: boss, level: boss.level, team: 'h', aggro: 45, boss: true, missionId: m.id, pos: new THREE.Vector3(cx, 0, cz) });
    }
    const spawn = new THREE.Vector3(pad.x + 10, height(pad.x+10,pad.z+10), pad.z + 10);
    const landmark = site?.home && base ? base : env.towns.find(t => t.siteIndex === site?.siteIndex)?.board || arch;
    const yaw = landmark ? Math.atan2(spawn.x - landmark.x, spawn.z - landmark.z) : 0.8;
    return { pos: spawn, yaw, exit: { pos: new THREE.Vector3(pad.x, padY, pad.z), r: 9, label: 'Board your ship (launch)' } };
  };
  return env;
}

// On small devices omit triangles beyond the far plane. Keep the original
// triangle order and every height sample, including after a graphics change.
function terrainWindow(geo, pad) {
  if (!geo.index) return () => {};
  const full = geo.index.array.slice(), stride = SIZE / SEGMENTS;
  let lastX, lastZ, lastTier;
  function update(p) {
    const i = Math.round(p.x / 24), j = Math.round(p.z / 24);
    if (i === lastX && j === lastZ && lastTier === Q.tier) return;
    lastX = i; lastZ = j; lastTier = Q.tier;
    let count = 0;
    if (Q.tier === 2) {
      geo.index.array.set(full);
      count = full.length;
    } else {
      // Allow 40 m for the touchdown camera plus the offset to the nearest update.
      const reach = Q.drawDist + 80 + 60;
      const start = Math.max(0, Math.floor((i * 24 + SIZE / 2 - reach) / stride));
      const end = Math.min(SEGMENTS, Math.ceil((i * 24 + SIZE / 2 + reach) / stride));
      for (let row = 0; row < SEGMENTS; row++) {
        if (Math.abs((row + 0.5) * stride - SIZE / 2 - j * 24) > reach + stride) continue;
        const from = 6 * (row * SEGMENTS + start), size = 6 * (end - start);
        geo.index.array.set(full.subarray(from, from + size), count);
        count += size;
      }
    }
    geo.index.needsUpdate = true;
    geo.setDrawRange(0, count);
  }
  update(pad);
  return update;
}

function scatterProps(scene, r, biome, height, addCircle, flats, surface, scenery) {
  const kinds = {
    desert: [['rock', 60], ['cactus', 50]], ice: [['spike', 70], ['rock', 40]], jungle: [['tree', 220], ['rock', 30], ['bush', 80]],
    volcanic: [['rock', 120], ['spike', 30]], toxic: [['shroom', 110], ['rock', 30]], barren: [['rock', 140]], ocean: [['tree', 165], ['bush', 60], ['rock', 30]], crystal: [['crystal', 120], ['rock', 40]],
  }[biome.id];
  const M = new THREE.Matrix4(), QQ = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3();
  const nearFlat = (x, z) => flats.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 6);
  for (const [kind, count0] of kinds) {
    // Only decorative foliage may vary by graphics preset.
    const count = kind === 'bush' ? Math.round(count0 * Q.props) : count0;
    const roll = r.fork(kind);
    let parts;
    const g2 = new THREE.Color(biome.ground[2]).getHex(), g1 = new THREE.Color(biome.ground[1]).getHex();
    if (kind === 'rock') parts = [[new THREE.DodecahedronGeometry(1, 0), mat(new THREE.Color(biome.ground[1]).multiplyScalar(0.8).getHex(), { metal: 0.1, rough: 0.95 }), 0]];
    if (kind === 'tree') {
      const coast = biome.id === 'ocean', width = coast ? 2.7 : 4;
      parts = [
        [new THREE.CylinderGeometry(0.26, 0.55, 6, 6).translate(0, 2.8, 0), mat(0x65472e, { metal: 0 })],
        [new THREE.IcosahedronGeometry(1, 0).scale(width, coast ? 1.1 : 2.6, width).translate(0, 5.3, 0), mat(coast ? 0x147757 : 0x245833, { metal: 0 })],
        [new THREE.IcosahedronGeometry(1, 0).scale(width * 0.82, coast ? 1 : 2.4, width * 0.7).translate(0.65, coast ? 6 : 7.3, -0.2), mat(coast ? 0x75c55b : 0x559c39, { metal: 0 })],
      ];
    }
    if (kind === 'bush') parts = [[new THREE.IcosahedronGeometry(1, 0).translate(0, 0.6, 0), mat(0x4a8a3a, { metal: 0 }), 0]];
    if (kind === 'cactus') parts = [[new THREE.CylinderGeometry(0.4, 0.45, 3.5, 6).translate(0, 1.75, 0), mat(0x5d8a4a, { metal: 0 }), 0]];
    if (kind === 'spike') parts = [[new THREE.ConeGeometry(1, 6, 5).translate(0, 3, 0), mat(biome.id === 'ice' ? 0xcfe8ff : 0x2a2020, { metal: 0.5, rough: 0.3 }), 0]];
    if (kind === 'shroom') parts = [[new THREE.CylinderGeometry(0.25, 0.35, 2.5, 6).translate(0, 1.25, 0), mat(0xd8d0b0, { metal: 0 }), 0], [new THREE.SphereGeometry(1.5, 8, 5, 0, 6.29, 0, 1.6).translate(0, 2.5, 0), mat(g2, { emissive: g2, ei: 0.35, metal: 0 }), 0]];
    if (kind === 'crystal') parts = [[new THREE.OctahedronGeometry(1, 0).scale(0.6, 2.5, 0.6).translate(0, 2, 0), mat(g2, { emissive: g2, ei: 0.7, metal: 0.8, rough: 0.15 }), 0]];
    const meshes = parts.map(([geo, m]) => new THREE.InstancedMesh(geo, m, count));
    let placed = 0;
    for (let attempt = 0; placed < count && attempt < count * 20; attempt++) {
      const x = roll.range(-440, 440), z = roll.range(-440, 440);
      if (surface.zones.some(field => Math.hypot(field.x - x, field.z - z) < field.r + 2)) continue;
      if (nearTrail(surface.trails, x, z, 7) || nearFlat(x, z) || !surface.dry(x, z) || (surface.camp && Math.hypot(x - surface.camp.x, z - surface.camp.z) < 16)) continue;
      if (surface.deposits.some(p => Math.hypot(x - p.x, z - p.z) < 6) ||
          surface.caches.some(p => Math.hypot(x - p.x, z - p.z) < 6)) continue;
      if (kind !== 'rock' && surface.noise.n2(x / 67, z / 67) < -0.13) continue;
      if (kind === 'tree' && (surface.slope(x, z) > 0.45 || (biome.id === 'ocean' && height(x, z) < 2))) continue;
      const i = placed++;
      const s = kind === 'rock' ? roll.range(0.6, 4) : roll.range(0.7, 1.6);
      Pv.set(x, height(x, z) - (kind === 'rock' ? s * 0.3 : 0), z); QQ.setFromEuler(new THREE.Euler(kind === 'rock' ? roll.next() * 3 : roll.range(-0.1, 0.1), roll.next() * 6.28, 0)); S.set(s, s * (kind === 'rock' ? roll.range(0.5, 1) : 1), s);
      M.compose(Pv, QQ, S); for (const mm of meshes) mm.setMatrixAt(i, M);
      const cr = kind === 'rock' ? s * 0.8 : kind === 'tree' || kind === 'cactus' || kind === 'shroom' ? 0.5 * s : kind === 'spike' || kind === 'crystal' ? 0.7 * s : 0;
      scenery.push({ x, z, r: kind === 'tree' ? 4*s : s });
      if (cr > 0.6) addCircle(x, z, cr);
    }
    for (const mm of meshes) { mm.count = placed; scene.add(mm); }
  }
}

function buildSite(scene, s, env, r, U, P, sys, boxes) {
  const fac = s.faction !== null ? U.factions[s.faction] : null;
  const hostile = s.kind === 'pirate' || (fac && hostileToPlayer(U, P, fac.id));
  const col = fac ? fac.color : 0x8a7a5a;
  const wallM = s.kind === 'ruins' ? mat(0x8a8070, { metal: 0, rough: 1 }) : mat(0xb8bec8, { metal: 0.5, rough: 0.4 });
  const trimM = mat(col, { emissive: col, ei: 0.8 });
  const nB = s.kind === 'ruins' ? 0 : r.int(2, 5);
  for (let i = 0; i < nB; i++) {
    const a = (i / nB) * Math.PI * 2 + r.range(-0.2, 0.2), d = r.range(18, 28);
    const w = r.range(8, 14), dpt = r.range(8, 14), h = r.range(5, 9);
    const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dpt), wallM); b.position.set(x, h / 2 - 0.2, z); scene.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.5, dpt + 0.6), trimM); roof.position.set(x, h, z); scene.add(roof);
    const lamp = glowSprite(col, 6, 0.8); lamp.position.set(x, h + 1, z); scene.add(lamp);
    boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - dpt / 2, maxZ: z + dpt / 2, top: h });
  }
  if (s.kind !== 'ruins') {
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 12, 8), trimM); beacon.position.set(s.x, 6, s.z); scene.add(beacon);
    const bl = glowSprite(col, 14); bl.position.set(s.x, 12.5, s.z); scene.add(bl);
    boxes.push({ minX: s.x - 0.6, maxX: s.x + 0.6, minZ: s.z - 0.6, maxZ: s.z + 0.6, top: 12 });
    // people
    const n = r.int(3, 7);
    for (let i = 0; i < n; i++) {
      const role = i === 0 && !hostile ? 'merchant' : i === 1 && !hostile && r.chance(0.6) ? r.pick(['engineer', 'scientist', 'medic']) : 'soldier';
      const npc = genNPC(U, r, { faction: s.faction, role, level: env.level });
      env.actors.push({ kind: 'npc', npc, level: npc.level, team: hostile ? 'h' : 'p', aggro: hostile ? 38 : 0, stationary: role === 'merchant', pos: new THREE.Vector3(s.x + r.range(-12, 12), 0, s.z + r.range(-12, 12)) });
    }
    env.crates.push({ pos: new THREE.Vector3(s.x + r.range(-6, 6), 0, s.z + r.range(-6, 6)), locked: hostile ? 0 : r.int(1, 3), level: env.level + 1 });
  } else {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, x = s.x + Math.cos(a) * 16, z = s.z + Math.sin(a) * 16, h = r.range(2, 9);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, h, 6), wallM); p.position.set(x, h / 2, z); p.rotation.z = r.range(-0.15, 0.15); scene.add(p);
      boxes.push({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1, top: h });
    }
    const glyph = glowSprite(0xb766ff, 10); glyph.position.set(s.x, 2, s.z); scene.add(glyph);
    env.crates.push({ pos: new THREE.Vector3(s.x, 0, s.z), relic: true, locked: r.chance(0.5) ? r.int(1, 3) : 0, level: env.level + 2 });
    const seed = r.int(1, 1e9);
    for (let k = 0; k < r.int(3, 6); k++) env.actors.push({ kind: 'creature', seed, level: env.level + 1, team: 'h', aggro: 30, name: 'Ruin Guardian', pos: new THREE.Vector3(s.x + r.range(-20, 20), 0, s.z + r.range(-20, 20)) });
  }
}
