import { sceneryWindow } from './scenery-window.js';
import { surfaceLight } from './surface-light.js';
import { windField } from './wind.js';
import { campKit, raidCover } from './compound.js';
import { propTransform, rockCover, stemCover, columnCover, coverGrid } from './cover.js';
import { outcrop } from './outcrops.js';
import { specimen, understory } from './understory.js';
import { buildLift, hasSky } from './sky.js';
import { buildBlueHole, hasReef } from './reef.js';
import { buildGate } from './temple.js';
import { hasTemple } from './temple-plan.js';
import { placePools, buildPool, water as poolColor } from './fishing.js';
import { groundMaterial, waterSurface, surfaceShadows } from './strata.js';
import { buildVista } from './vistas.js';
import { buildRuin } from './ruins.js';
import * as THREE from 'three';
import { RNG, clamp } from './rng.js';
import { BIOMES } from './data.js';
import { genNPC, hostileToPlayer } from './gen/universe.js';
import { mat, glowSprite, starfield } from './models.js';
import { padYaw, deckHeight, parkedHeight, rampAt, rampLane } from './undercarriage.js';
import { playerHull } from './ships.js';
import { Q } from './quality.js';
import { HULL_CLASSES } from './data.js';
import { mineralState } from './exploration.js';
import { mineralCatalog } from './survey.js';
import { makeSurface, SIZE, SEGMENTS, PAD_LIMIT, PAD_CLEAR } from './surface.js';
import { addArch, dressCoast } from './landmarks.js';
import { ECOLOGY, formationSites } from './ecology.js';
import { addAtmosphere, lightSurface } from './atmosphere.js';
import { addFormations } from './formations.js';
import { nearTrail } from './trails.js';
import { townsFor } from './settlements.js';
import { buildTown } from './settlement-art.js';
import { baseAt, baseFloor, inside } from './bases.js';
import { baseWatch } from './base-watch.js';
import { gardenView } from './garden.js';
import { buildShelter } from './base-art.js';
import { retire } from './loadout.js';
import { dressLanding, buildLedges } from './landing.js';
import { roster, TEMPERS } from './fauna.js';
import { planPois, buildPoi } from './pois.js';
import { travelerSpecs } from './travelers.js';
import { campSpecs, buildCamp } from './camps.js';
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
  if (surface.vista) flats.push(surface.vista);
  if (base) flats.push({ ...base, r: 15 });

  // A free spot on the mainland, clear of camps, towns, formations and the pad.
  const occupied = [];
  const freeSpot = (rr, fromPad = 40, clear = 10) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const x = rr.range(-395, 395), z = rr.range(-395, 395);
      if (surface.mainland(x, z) && zones.every(o => Math.hypot(x - o.x, z - o.z) > o.r + clear) &&
          formations.every(o => Math.hypot(x - o.x, z - o.z) > o.r + clear) && Math.hypot(x - pad.x, z - pad.z) >= fromPad &&
          flats.every(o => Math.hypot(x - o.x, z - o.z) > o.r + clear) && occupied.every(o => Math.hypot(x - o.x, z - o.z) > o.r + clear)) return { x, z };
    }
    return null;
  };
  // ---- colliders ----
  const boxes = []; // {minX,maxX,minZ,maxZ,top}
  const grid=new Map(),shotGrid=coverGrid(),naturalCover=[];
  const addCircle=(x,z,r,shape)=>{
    const k=Math.floor(x/20)+','+Math.floor(z/20);
    if (!grid.has(k)) grid.set(k,[]);
    grid.get(k).push({x,z,r,top:shape.top});
    shotGrid.add(shape);
    // Only substantial silhouettes make useful slots. The squad still
    // checks the actual ray to the threat and an unobstructed peek.
    if (r>=1.3 && shape.top>height(x,z)+1.3)
      naturalCover.push({x,z,rx:r,rz:r,top:shape.top,natural:true});
  };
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
      for (const c of list) {
        if (pos.y>c.top) continue;
        const dx=pos.x-c.x,dz=pos.z-c.z,d=Math.hypot(dx,dz),m=c.r+rad;
        if (d>=m) continue;
        pos.x=c.x+(d>1e-6 ? dx/d : 1)*m;
        pos.z=c.z+(d>1e-6 ? dz/d : 0)*m;
      }
    }
  };
  const blocksShot = (pos) => {
    if (pos.y < height(pos.x, pos.z)) return true;
    if (env.watch?.blocksShot(pos)) return true;
    if (shotGrid.blocks(pos)) return true;
    for (const b of boxes) if ((!b.ship || rampAt(pos.x-pad.x,pos.z-pad.z)===null) && pos.y < b.top && (b.bottom === undefined || pos.y >= b.bottom) && pos.x > b.minX && pos.x < b.maxX && pos.z > b.minZ && pos.z < b.maxZ) return true;
    return Math.abs(pos.x) > SIZE / 2 || Math.abs(pos.z) > SIZE / 2;
  };

  const env = {
    surface, base, boxes, naturalCover, ledges: [], scenery: [], sheltered: pos => inside(env.base,pos),
    type: 'ground', level, gravity: planet.gravity, hazard: biome.hazard, bound: SIZE / 2 - 30, height, collide, blocksShot,
    title: `${planet.name} — ${biome.name} world · Threat ${planet.hostility}`, actors: [], crates: [], deposits: [], planet, biome,
    onExit: mode => mode.startLaunch(() => game.leaveSurface(mode)),
    sites, pad, padY, size: SIZE, waterY, arch, resolvePad, profile, zones, formations, trails: surface.trails,
    mineralSites: mineralCatalog(surface.deposits, biome.id, stream('ore-content')),
  };
  env.sys = sys;
  // Keep the complete catalogue for local survey missions. The lens
  // only points to deposits which still have something to extract.
  env.towns = townsFor(sys, planet, sites, env.mineralSites);
  for (const point of env.mineralSites) {
    const state=mineralState(P,env,point);
    if (state) Object.assign(point,state);
  }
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
    if (biome.id === 'barren' || biome.id === 'crystal') {
      // Distant stars stay at infinity as the camera crosses the map.
      // Ordinary scene fog used to obscure them or turn them into dark dots.
      const stars=starfield(Math.round(Q.stars/2),1);
      stars.name='Night sky';
      stars.frustumCulled=false;
      stars.renderOrder=-999;
      stars.material.fog=false;
      stars.material.transparent=true;
      stars.material.blending=THREE.AdditiveBlending;
      stars.material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
          vec4 mvPosition=vec4(mat3(viewMatrix)*position,1.);
          gl_Position=(projectionMatrix*mvPosition).xyww;
          vColor.rgb*=smoothstep(.04,.38,position.y);
        `);
      };
      scene.add(stars);
    }
    env.sun=lightSurface(scene,env,stream('sunlight'));
    env.daylight=surfaceLight(scene,env);
    env.wind=windField(profile);
    env.piers=[];
    env.buildings=[];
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
    scene.add(new THREE.Mesh(geo, groundMaterial(biome.id,planet.seed,waterY,env.wind)));
    const water=biome.water ? waterSurface(terrain,env) : null;
    if (water) scene.add(water.mesh);
    // Reserve identical physical footprints before choosing visible meshes.
    for (const p of surface.vista ? [...formations,surface.vista] : formations) {
      addCircle(p.x,p.z,p.r,columnCover(p.x,p.z,p.r*.8,terrain(p.x,p.z)+p.span*.52));
    }
    if (surface.vista) {
      buildVista(scene,env);
    }
    const detail=understory(scene,env);
    const set = addFormations(scene, env, stream('edges'));
    const weather = addAtmosphere(scene, env, stream('weather'));
    env.update = (dt, mode) => {
      const pos=mode.me.pos;
      updateTerrain(pos);
      nearby(pos);
      set.update(pos);
      detail(pos);
      weather(mode);
      water?.update(mode.time);
      env.watch.update(dt);
      if (env.garden && Math.hypot(pos.x-env.base.x,pos.z-env.base.z)<60) env.garden.update(dt,env.base);
      for (const update of terminals) update(dt,pos);
    };
    env.dispose = () => {
      set.dispose();
      env.daylight.release();
      env.wind.dispose();
    };
    // props
    const props=scatterProps(scene,stream('props'),biome,height,addCircle,
      [...flats,...formations],surface,env.scenery,env.wind);
    const nearby=sceneryWindow(props,pad);
    if (arch) {
      addArch(scene,arch,(x,z,r)=>addCircle(x,z,r,columnCover(x,z,r,17)));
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
    env.roofs=boxes.filter(b=>b.bottom!==undefined && !b.ship);
    for (const [i, s] of sites.entries()) if (s.kind !== 'faction')
      buildSite(scene, s, env, stream(`site-${i}`), U, P, sys, boxes);
    buildLedges(scene,env,boxes);
    surfaceShadows(scene,env,terrain);
    env.watch = baseWatch(scene,game,env);
    const raids = P.missions.filter(m=>!m.done && m.type==='raid' && m.sysId===sys.id && m.planetId===planet.id);
    const rally = surface.camp || surface.deposits[0];
    if (raids.length) raidCover(scene,env,rally);
    // A nomad camp somewhere out in the wilds.
    const campRng = stream('camp'), campAt = freeSpot(campRng, 60, 25);
    if (campAt) {
      env.camp = { x: campAt.x, z: campAt.z };
      occupied.push({ x: campAt.x, z: campAt.z, r: 16 });
      buildCamp(scene, env.camp, height(campAt.x, campAt.z), boxes, campRng);
      const { species, specs } = campSpecs(U, campRng, level, campAt, height);
      env.camp.species = species;
      env.actors.push(...specs);
    }
    // Points of interest out in the wilds.
    const poiRng = stream('pois');
    env.pois = planPois(poiRng, biome, 12, () => freeSpot(poiRng, 40, 10));
    const survivors = stream('survivors');
    for (const p of env.pois) {
      occupied.push({ x: p.x, z: p.z, r: 3 });
      buildPoi(scene, p, height(p.x, p.z), boxes);
      p.survivor = p.kind === 'pod' && survivors.chance(0.4);
    }
    // The way down: one cave mouth, a walk from the pad and always on the scanner.
    const caveRng = stream('cavern'), mouths = [];
    for (let i = 0; i < 6; i++) { const s = freeSpot(caveRng, 55, 9); if (s) mouths.push(s); }
    mouths.sort((a, b) => Math.hypot(a.x - pad.x, a.z - pad.z) - Math.hypot(b.x - pad.x, b.z - pad.z));
    if (mouths[0]) {
      const p = { kind: 'cave', x: mouths[0].x, z: mouths[0].z, seed: caveRng.int(1, 1e9), revealed: true };
      occupied.push({ x: p.x, z: p.z, r: 6 });
      buildPoi(scene, p, height(p.x, p.z), boxes);
      env.pois.push(p);
    }
    // Still water, somewhere level.
    const poolRng = stream('pools');
    for (const p of placePools(poolRng, 3, () => freeSpot(poolRng, 35, 8), height)) {
      occupied.push({ x: p.x, z: p.z, r: 6 });
      buildPool(scene, p, height, poolColor(env));
      env.pois.push(p);
    }
    // A blue hole, on worlds with a sea below them. Near the pad and always marked.
    if (hasReef(biome)) {
      const holeRng = stream('hole'), found = [];
      for (let i = 0; i < 6; i++) { const s = freeSpot(holeRng, 50, 10); if (s) found.push(s); }
      found.sort((a, b) => Math.hypot(a.x - pad.x, a.z - pad.z) - Math.hypot(b.x - pad.x, b.z - pad.z));
      if (found[0]) {
        const p = { kind: 'hole', x: found[0].x, z: found[0].z, seed: holeRng.int(1, 1e9), revealed: true };
        occupied.push({ x: p.x, z: p.z, r: 8 }); buildBlueHole(scene, p, height, biome); env.pois.push(p);
      }
    }
    // An updraft, on worlds with isles above the clouds.
    if (hasSky(biome)) {
      const liftRng = stream('lift'), found = [];
      for (let i = 0; i < 6; i++) { const s = freeSpot(liftRng, 50, 9); if (s) found.push(s); }
      found.sort((a, b) => Math.hypot(a.x - pad.x, a.z - pad.z) - Math.hypot(b.x - pad.x, b.z - pad.z));
      if (found[0]) {
        const p = { kind: 'lift', x: found[0].x, z: found[0].z, seed: liftRng.int(1, 1e9), revealed: true };
        occupied.push({ x: p.x, z: p.z, r: 7 }); buildLift(scene, p, height, biome); env.pois.push(p);
      }
    }
    // A Precursor temple, on about half of all worlds.
    if (hasTemple(planet)) {
      const gateRng = stream('temple'), found = [];
      for (let i = 0; i < 8; i++) { const s = freeSpot(gateRng, 60, 11); if (s) found.push(s); }
      const tilt = s => { const h = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].map(([x, z]) => height(s.x + x, s.z + z)); return Math.max(...h) - Math.min(...h); };
      found.sort((a, b) => tilt(a) - tilt(b));
      if (found[0]) {
        const p = { kind: 'temple', x: found[0].x, z: found[0].z, seed: gateRng.int(1, 1e9), revealed: true };
        occupied.push({ x: p.x, z: p.z, r: 9 }); buildGate(scene, p, height, biome, boxes); env.pois.push(p);
      }
    }
    const permanent = boxes.length;
    env.refreshBase = () => {
      if (env.shelter) retire(env.shelter);
      boxes.length = permanent;
      env.shelter = env.base ? buildShelter(scene,env.base,boxes) : null;
      env.garden = env.base?.garden ? gardenView(env.shelter,env.base,game) : null;
      env.watch.sync();
    };
    env.refreshBase();
    // wildlife: every world has its own roster of species, from grazing herds to pack hunters
    const r = stream('wildlife');
    env.roster = roster(U, sys, planet);
    // The same animals on every graphics preset: the world never depends on the device.
    const groups = Math.min(9, env.roster.length + 1 + Math.round(planet.hostility * 0.4)), cap = 28;
    let animals = 0;
    for (let i = 0; i < groups && animals < cap; i++) {
      const sp = env.roster[i % env.roster.length], T = TEMPERS[sp.temper];
      const at = freeSpot(stream('pack-' + i), sp.temper === 'predator' ? 70 : 45, 12);
      if (!at) continue;
      const lvl = Math.max(1, level + r.int(-1, 2) + (sp.temper === 'giant' ? 2 : 0));
      const n = Math.min(cap - animals, r.int(...sp.herd) + (sp.temper === 'predator' && planet.hostility >= 3 ? 1 : 0));
      const spread = sp.temper === 'giant' ? 0 : sp.temper === 'grazer' ? 11 : 7;
      const pack = sp.seed + i;
      for (let k = 0; k < n; k++) env.actors.push({ kind: 'creature', seed: sp.seed, plan: sp.plan, pack, alpha: sp.temper === 'predator' && k === 0 && n >= 3,
        level: lvl, team: T.team, aggro: sp.temper === 'predator' ? 30 : 0, name: sp.name, species: sp.key, temper: sp.temper, scale: sp.scale * r.range(0.92, 1.08),
        pos: new THREE.Vector3(at.x + r.range(-spread, spread), 0, at.z + r.range(-spread, spread)) });
      animals += n;
    }
    // Travelers of every species roam between the sites.
    const tr = stream('travelers');
    env.actors.push(...travelerSpecs(U, tr, level, 3 + (env.towns.length ? 0 : 1), () => freeSpot(tr, 35, 8),
      id => hostileToPlayer(U, P, id)));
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
    for (const { x, z, commodity, amount, remaining, total } of env.mineralSites) {
      const label = { ore: 'Raw Ore', crystal: 'Void Crystals', relic: 'Xeno Relic' }[commodity];
      env.deposits.push({ pos: new THREE.Vector3(x, 0, z), commodity, amount, remaining, total, label });
    }
    for (const p of surface.caches) {
      env.crates.push({ pos: new THREE.Vector3(p.x, 0, p.z), locked: loot.chance(0.3) ? Math.min(5, loot.int(1, 2 + Math.floor(sys.danger / 3))) : 0, level });
    }
    // missions targeting this planet
    for (const m of raids) {
      const r = stream('raid-' + m.id);
      const { x: cx, z: cz } = rally;
      const squadId='raid-'+m.id;
      const pir = U.factions.find(f => f.id === m.faction) || U.factions.find(f => f.ideology === 'pirate');
      for (let k = 0; k < 4; k++) { const npc = genNPC(U, r, { faction: pir.id, role: 'soldier', level: m.level }); env.actors.push({ kind: 'npc', squadId, npc, level: npc.level, team: 'h', aggro: 40, pos: new THREE.Vector3(cx + r.range(-10, 10), 0, cz + r.range(-10, 10)) }); }
      const boss = genNPC(U, r, { faction: pir.id, role: 'soldier', level: m.level + 2 }); boss.name = m.targetName; boss.hp *= 3;
      env.actors.push({ kind: 'npc', squadId, npc: boss, level: boss.level, team: 'h', aggro: 45, boss: true, missionId: m.id, pos: new THREE.Vector3(cx, 0, cz) });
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

function scatterProps(scene, r, biome, height, addCircle, flats, surface, scenery, wind) {
  const kinds = {
    desert: [['rock', 60], ['cactus', 50]], ice: [['spike', 70], ['rock', 40]], jungle: [['tree', 220], ['rock', 30], ['bush', 80]],
    volcanic: [['rock', 120], ['spike', 30]], toxic: [['shroom', 110], ['rock', 30]], barren: [['rock', 140]], ocean: [['tree', 165], ['bush', 60], ['rock', 30]], crystal: [['crystal', 120], ['rock', 40]],
  }[biome.id];
  const transform=propTransform();
  const all=[];
  const nearFlat = (x, z) => flats.some(f => Math.hypot(x - f.x, z - f.z) < f.r + 6);
  for (const [kind, count0] of kinds) {
    // Only decorative foliage may vary by graphics preset.
    const count = kind === 'bush' ? Math.round(count0 * Q.props) : count0;
    const roll = r.fork(kind);
    const rock=kind==='rock';
    const variants=rock?3:1;
    const geometry=[];
    const batches=Array.from({length:variants},(_,j)=>{
      const model=rock?outcrop(biome.id,j):specimen(biome.id,kind);
      geometry.push(model.geometry);
      const batch=new THREE.InstancedMesh(model.geometry,model.material,Math.ceil(count/variants));
      batch.name=biome.id+' '+kind+(j?' '+j:'');
      if (batch.isInstancedMesh && kind==='tree') wind.bend(batch,biome.id==='ocean'?6:9,.58);
      if (batch.isInstancedMesh && kind==='bush') wind.bend(batch,1.9,.26);
      batch.count=0;
      return batch;
    });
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
      // Keep the historic size, tilt and yaw draws in their original order.
      const pitch=rock ? roll.range(-.11,.11) : roll.range(-.1,.1);
      const yaw=roll.next()*6.28;
      const m=transform(x,height(x,z)-(rock?s*.3:0),z,pitch,yaw,s,s*(rock?roll.range(.5,1):1));
      const props=batches[i%variants];
      props.setMatrixAt(props.count++,m);
      const cr = kind === 'rock' ? s * 0.8 : kind === 'tree' || kind === 'cactus' || kind === 'shroom' ? 0.5 * s : kind === 'spike' || kind === 'crystal' ? 0.7 * s : 0;
      scenery.push({ x, z, r: kind === 'tree' ? 4*s : s, kind });
      if (cr > .6) addCircle(x,z,cr,rock?rockCover(geometry[i%variants],m):stemCover(kind,biome.id,m));
    }
    all.push(...batches);
  }
  scene.add(...all);
  return all;
}

function buildSite(scene, s, env, r, U, P, sys, boxes) {
  const fac = s.faction !== null ? U.factions[s.faction] : null;
  const hostile = s.kind === 'pirate' || (fac && hostileToPlayer(U, P, fac.id));
  const col = fac ? fac.color : 0x8a7a5a;
  const kit=s.kind==='ruins'?null:campKit(scene,s,col);
  const nB = s.kind === 'ruins' ? 0 : r.int(2, 5);
  for (let i = 0; i < nB; i++) {
    const a = (i / nB) * Math.PI * 2 + r.range(-0.2, 0.2), d = r.range(18, 28);
    const w = r.range(8, 14), dpt = r.range(8, 14), h = r.range(5, 9);
    const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
    kit.bunker(x,z,w,h,dpt,i);
    env.buildings.push({x,z,r:.78*Math.max(w,dpt),h});
    const lamp = glowSprite(col, 6, 0.8); lamp.position.set(x, h + 1, z); scene.add(lamp);
    boxes.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - dpt / 2, maxZ: z + dpt / 2, top: h });
  }
  if (s.kind !== 'ruins') {
    kit.finish();
    const bl = glowSprite(col, 14); bl.position.set(s.x, 12.5, s.z); scene.add(bl);
    boxes.push({ minX: s.x - 0.6, maxX: s.x + 0.6, minZ: s.z - 0.6, maxZ: s.z + 0.6, top: 12 });
    // people
    const n = r.int(3, 7);
    for (let i = 0; i < n; i++) {
      const role = i === 0 && !hostile ? 'merchant' : i === 1 && !hostile && r.chance(0.6) ? r.pick(['engineer', 'scientist', 'medic']) : 'soldier';
      const npc = genNPC(U, r, { faction: s.faction, role, level: env.level });
      env.actors.push({ kind: 'npc', squadId:'camp-'+s.x+','+s.z, npc, level: npc.level, team: hostile ? 'h' : 'p', aggro: hostile ? 38 : 0, stationary: role === 'merchant', pos: new THREE.Vector3(s.x + r.range(-12, 12), 0, s.z + r.range(-12, 12)) });
    }
    env.crates.push({ pos: new THREE.Vector3(s.x + r.range(-6, 6), 0, s.z + r.range(-6, 6)), locked: hostile ? 0 : r.int(1, 3), level: env.level + 1 });
  } else {
    buildRuin(scene,s,env,r,boxes);
    env.crates.push({ pos: new THREE.Vector3(s.x, 0, s.z), relic: true, locked: r.chance(0.5) ? r.int(1, 3) : 0, level: env.level + 2 });
    const seed = r.int(1, 1e9);
    for (let k = 0; k < r.int(3, 6); k++) env.actors.push({ kind: 'creature', seed, level: env.level + 1, team: 'h', aggro: 30, name: 'Ruin Guardian', pos: new THREE.Vector3(s.x + r.range(-20, 20), 0, s.z + r.range(-20, 20)) });
  }
}
