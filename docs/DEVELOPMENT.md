# Starward Developer Guide

How the game is put together, and how to extend it. For playing, see the [Player Guide](PLAYER_GUIDE.md).

Starward is plain JavaScript (ES modules) bundled by [esbuild](https://esbuild.github.io/) into one file, with [three.js](https://threejs.org/) for rendering. There's no framework, no server and no build-time assets: everything visual and every piece of content is generated at runtime.

## Setup

```bash
npm install
npm run build   # dist/index.html + dist/game.js + dist/og.jpg
npm run dev     # rebuilds on save and serves dist/ (run `npm run build` once first)
npm run docs    # regenerates docs/PLAYER_GUIDE.md from the game data
```

Open the URL esbuild prints (or serve `dist/` with any static server). In the browser console, `window.game` is the running `Game` instance, which is handy for debugging: `game.player`, `game.mode`, `game.U` (the universe), `game.getSystem(id)`.

## Project layout

```
index.html            page shell, all CSS, meta/share tags
src/
  main.js             Game: renderer, loop, mode stack, transitions, progression, save/load
  quality.js          device detection, Low/Medium/High presets (Q), frame-rate governor
  rng.js              seeded RNG (mulberry32), hashing, Perlin noise
  data.js             static tables: tiers, damage types, weapon bases, affixes, specials,
                      skills, biomes, ideologies, NPC roles, hull classes
  gen/
    names.js          phonetic "cultures" → names for people, stars, factions, ships, brands
    universe.js       galaxy, species, factions, relations, territory, systems, NPCs, ship defs
    items.js          item generator (tiers, affixes, specials, naming), loot, commodities
  player.js           player state, derived ship/personal stats, skill math, reputation
  space.js            SpaceMode: flight, ship AI (incl. capital-ship turrets), combat, loot crates, docking, interactions
  spacefeatures.js    asteroid mining, wingmen (ally ships + formation), signals/random events
  onfoot.js           OnFootMode: third-person controller, actors, AI, crates, deposits
  surface.js          deterministic landforms, site rolls, safe landing and resource positions
  ground.js           planet surface environment, props, settlements and wildlife
  strata.js           terrain relief, projected surface grain, water and shadows
  outcrops.js         seeded variants of exposed rock and fractured stone
  compound.js         pirate buildings and the beacon apron
  understory.js       seeded plant and stone batches near the player
  ruins.js            three ruin plans, cover and collision
  vistas.js           landmark geometry and terrain dressing from landforms.js
  plaza.js            market displays and ambient pedestrian routes
  caches.js           container models, reward projections and partial loot transfers
  deposits.js         slope fitting, extraction visuals and remaining mineral yield
  surface-light.js    local solar shadows, tier changes and render target cleanup
  scenery-window.js   distance filtering for static instanced geometry
  wind.js             shared foliage deformation for colour and depth passes
  bases.js            site checks, construction, play-clock production and storage transactions
  routes.js           route schedule, sourcing, budget and saved flight transitions
  routes-panel.js     setup, remote controls and delivery filters
  delivery-log.js     bounded history of automatic and manual supply jobs
  base-duty.js        posting, drill timing, freight reservations and dispatch
  base-watch.js       base worker animation and courier flight
  rewards.js          stage contract handoffs and apply rewards to live crew
  base-art.js         walk-in shelter, collisions and upgrade sockets
  base-panel.js       placement camera, base directory and storage controls
  standing.js         settlement tiers, points and supplier pricing
  supplier.js         legacy receipt import, kiosk access and saved claims
  supplier-panel.js   standing directory, kiosk navigation and services
  settlements.js      seeded layouts, local jobs, requirements and payment receipts
  settlement-art.js   walk-in service buildings, kit placement and collision
  dispatch.js         settlement terminal, field interactions and objective guidance
  landmarks.js        coastal arch, lazy GLB and decorative shoreline clusters
  ecology.js          biome definitions, seeded hazard zones, exposure and formation sites
  formations.js       nearby detailed models, procedural silhouettes and small surface details
  atmosphere.js       sky, wind particles, hazard boundaries and plumes
  trails.js           Oceanic route selection, tide and arch coordinates
  landing.js          batched apron markings and trail beacons
  kit.js              shared loader for seam and interior GLBs
  helm.js             instrument surfaces, canopy and live flight data
  cabin.js            crew deck, parent view and station actions
  cabin-plan.js       player hull layouts, collision, crew sockets and use ranges
  cabin-bays.js       fixtures, cargo, charts and equipment displays
  cabin-light.js      instanced Prism housings, light strips and cabin illumination
  watch.js            crew movement, duties, meals, rest and proximity aboard
  crew-path.js        collision-aware station and field routes
  crew.js             assignments, equipment ownership, field stats and recovery
  crew-panel.js       roster, loadout controls and check-ins
  away.js             field actors, support, squad orders and rescue
  career.js           progress, reward thresholds and saved hull finishes
  studio.js           Career tab and appearance controls
  preview.js          on-demand renders of the hull and cabin
  loadout.js          exterior mounts, racks, held weapons and suit modules
  deck.js             room layouts, doors, occupancy and cover
  deck-art.js         wall and floor batches, fixtures, signs and emergency lighting
  interior.js         boarding environment, crew and loot
  projectiles.js      shared projectile + particle FX system (instanced, one draw for FX)
  models.js           materials, geometry baking, characters (rig + role kits), time-sliced textures
  heroes.js           hero models: manifest loader, faction-tint shader, hero hulls/stations, heroRig skinning
  geo.js              modelling kit: lofted hulls, tapered wings, mirroring, outward-facing fix
  ships.js            one recipe per hull class (turrets, cockpit camera point, muzzles)
  stations.js         seven station kinds chosen by the station's name
  creatures.js        wildlife body plans, ruin guardians and procedural fallback
  climb.js            ledge eligibility, clearance, support and mantle trajectory
  machinery.js        shared rigid links, helm controls and crew door sensors
  machinery-data.js   generated Blender mesh and transform samples
  undercarriage.js    parked hull fit, landing gear and ramp surface
  contacts.js         foot and hand placement, slope alignment and two-bone IK
  wildlife.js         patrol routines, pursuit, attack contact and Blender action blending
  missions.js         contract generator
  ui.js               HUD + every menu (event delegation via data-a="handler")
  guide.js            in-game Field Guide + About (built from data.js), version, links
  touch.js            on-screen controls → synthetic gamepad
  input.js            keyboard, mouse/pointer lock, gamepad, touch merge
  audio.js            spatial effects, ComfyUI bank and Web Audio fallback
  feedback.js         personal weapon feel, hit response and footstep timing
  field-hud.js        compass, reticle, reload strip and directional damage
scripts/build-docs.js generates docs/PLAYER_GUIDE.md
scripts/game-ready-model.mjs  shrinks a raw TRELLIS.2 GLB into a hero model (see docs/MODELS.md)
models/               hero model GLBs and manifest.json (copied into dist/ by the build)
tools/model-pipeline/ ComfyUI workflows, ComfyUI client, Blender rig/edit scripts (also a Claude skill)
tests/hero-compare.js procedural vs hero models side by side
docs/                 guides and screenshots
.github/workflows/    GitHub Pages deploy
```

## Core ideas

### Everything comes from seeds

`genUniverse(seed)` builds species, the galaxy layout, factions, relations, territory and system levels. A system's details (planets, stations, belts, market) come from `getSystem(U, id)`, generated lazily and cached. Planets, stations, NPCs and ships carry their own `seed`, so the same object always rebuilds identically. Saves only store the universe seed plus the player, never the world.

`RNG.fork(tag)` derives an independent stream, so adding a new random call in one generator doesn't shift everything else.

### Modes

`Game.modes` is a stack:

- `SpaceMode`: one star system.
- `OnFootMode`: either a `ground` environment (planet) or an `interior` environment (boarded ship).

Landing or boarding **pushes** an `OnFootMode` on top of the space mode, which stays alive (paused) underneath. Leaving **pops** it and calls `resume()`. Jumping or respawning clears the stack and builds a fresh `SpaceMode`.

Every mode exposes `scene`, `camera`, `update(dt)`, `resume()` and `dispose()`. An `OnFootMode` environment object exposes `build(scene)`, `height(x, z)`, `collide(pos, radius)`, `blocksShot(pos)`, `actors`, `crates`, `deposits` and `onExit()`. To add a new on-foot place (a station concourse, a cave), write a new environment maker in that shape.

### Teams in space

`SpaceMode.canHit(owner, target)` holds all the friend-or-foe rules:

- The player hits anything except wingmen and rocks they don't mean to. Attacking a non-hostile ship costs reputation.
- Wingmen (`ship.ally`) hit anything except the player and other allies.
- NPCs hit the player and wingmen only when they're hostile to the player (by reputation, pirate ideology, or being attacked).
- NPCs fight each other when `factionsAtWar` or when one has the other in its `aggro` set.

Rocks (`target.rock`) can only be hit by the player and allies.

### Signals

`spawnSignal(mode, nearPlayer)` places an unresolved signal. `updateSignals` resolves it when the player comes within about 2.5 km, by spawning the encounter through `mode.spawnGroup({ ..., at })`, and tracks win conditions (for example, a distress call's `watch` of the victim and its attackers). To add a signal type, add it to `SIGNAL_TYPES` and handle it in `resolveSignal`.

### Crafting

Every generated item keeps a `core` snapshot (its stats before bonuses). `rebuild(item)` reapplies affixes and specials on top of the core, which is what makes `upgradeItem` and `reforgeItem` exact. `ensureCore` reconstructs a core for items saved before v0.3.

### Stats

`shipStats(player)` and `personalStats(player)` recompute everything from: hull class → equipped gear stats → skill modifiers (`skillMods`) → crew bonuses. After changing equipment, skills or crew, call `game.statsChanged()`.

### Combat

`Projectiles` is shared by both modes. Targets are any objects with `{ pos, radius, alive, hit(dmg, dtype, projectile) }`. `canHit(owner, target)` decides friendly fire. `fireWeapon(proj, item, origin, dir, owner, mods, inheritVel, target)` turns an item's `weapon` block into projectiles, handling count, spread, homing, area damage, piercing, chain and crits.

Damage resolves shields first, using the per-type multipliers in `DAMAGE_TYPES`, then hull reduced by armor.

### Rendering and performance

- **Quality presets** live in `quality.js`. `Q` is the live preset object every module reads (`Q.planetRes`, `Q.npcCap`, `Q.lambert`, …). `FrameGovernor` scales resolution and can drop a tier at runtime.
- **`bake(group)`** in `models.js` merges every mesh in a procedural model into vertex-coloured geometry: one lit draw plus one glow draw. Ships, stations, characters and creatures are all baked (animated limbs and legs stay separate).
- **New models** are built from `geo.js`: `loft(sections, profile)` skins a hull through cross-sections, `wing()` makes tapered wings and fins, `mirrorX()` copies a part to the other side. Add as many parts as you like; they all merge into the same two draws. On the Low preset, characters drop small plates, limbs use four sides instead of eight, and crawler legs move as two rigid sets.
- **Textures** (planets, nebulae) are generated by generators queued in `texJobs`, a few rows per frame within a time budget, with a low-res preview first. They're cached in a small LRU.
- **Projectiles** are two `InstancedMesh`es. All flashes and explosions are one `Points` draw with a custom shader.
- No logarithmic depth buffer; the space camera uses near 1, far 210000.
- The HUD caches DOM writes, so unchanged values are never re-rendered, and the radar redraws at about 20 Hz.

- **Hero models** (`heroes.js`, `models/`) replace the baked procedural meshes with detailed GLBs made in ComfyUI, on Medium and High only. The procedural model is still built first: it supplies the fit, guns, engines, docking, collision and (for creatures and characters) the joints the hero model is skinned to. See **[MODELS.md](MODELS.md)**.

When adding visuals, prefer `mat()` (cached, tier-aware) or `litMat()` over new `MeshStandardMaterial`s, and run `bake()` on new multi-part models.

## Adding content

All of these only need edits in `src/data.js` (plus the docs regenerate themselves).

**A ship weapon base.** Add an entry to `SHIP_WEAPONS`:

```js
{ base: 'Gauss Driver', dtype: 'kinetic', dmg: 30, rate: 1.8, speed: 2600, spread: 0.002, energy: 7, range: 2200 }
```

Optional fields: `count` (projectiles per shot), `aoe`, `homing`. Personal weapons (`PERSONAL_WEAPONS`) also use `mag` and `reload`, plus `gravity` for lobbed shots.

**An affix.** Add to `AFFIXES` with the stat it modifies, its base value, which item categories can roll it (`cats`), and the prefix/suffix used in item names. Weapon stats are applied in `applyAffix` in `gen/items.js`; gear stats are summed in `player.js`.

**A legendary special.** Add to `SPECIALS`, apply it in `genItem` (`gen/items.js`), and handle the behavior in `projectiles.js` if it's new.

**A skill.** Add to `SKILLS`:

```js
{ id: 'overclock', tree: 'Engineering', name: 'Overclock', max: 3, desc: '+5% energy regen', fx: { energyPct: 0.05 }, req: ['capacitor', 2] }
```

`fx` keys are summed per rank into `skillMods()`. Use an existing key or read your new key in `shipStats` / `personalStats`.

**A biome.** Add to `BIOMES` (ground palette, sky, fog, hazard, water), add a relief profile in `surface.js`, then add its prop mix to the `kinds` table in `ground.js` `scatterProps`. Add the matching ECOLOGY profile, fallback shape and static models/biome-ID.glb. Keep collision-bearing objects independent of graphics quality.

**A hull class.** Add to `HULL_CLASSES` and select a deck family in `src/deck.js`. Unlisted hulls use the patrol layout. Keep the return aisle and spawn cells clear.

**A faction ideology.** Add to `IDEOLOGIES`, and naming words to `BY_IDEOLOGY` in `gen/names.js`. `genUniverse` assigns ideologies from the `ideos` list.

**A contract type.** Add a branch in `missions.js` `genMissions`, spawn its target where it belongs (`SpaceMode.spawnMissionTargets`, or the planet build in `ground.js`), and call `game.missionProgress(id, event)` when it's done.

## Testing

For the biome browser tests install Python Playwright and Chromium, then serve the built dist/ directory on port 8766. Run `python tests/biome-test.py` or pass biome IDs such as `ice volcanic`. Set STARWARD_URL or CHROME_PATH to override the server and browser, BIOME_TIERS to a comma-separated list of preset indices, and BIOME_SHOTS to a directory for optional screenshots.

Run `node tests/refit.mjs` for hull comparisons, transfer checks and scanner costs. Run `python tests/refit-test.py` with the built game on port 8766 for the cabin purchase, filter controls, shipyard and airlock. Set REFIT_SHOTS to an existing folder to save screenshots. The test places the captain near the fabricator and clears enemies programmatically.

Run `node tests/suppliers.mjs` to check isolated town records, claim receipts, shift services, legacy saves, pricing and shipment retries. Serve dist on port 8766 and run `python tests/supplier-test.py` with Playwright and Chrome. Set `SUPPLIER_TIERS` to a subset of `0,1,2,missing` and `SUPPLIER_SHOTS` for captures. This test supplies cargo and advances shifts for repeated Restock handoffs.

The player’s standings table is keyed by the existing port ID. Award points on a draft before committing a local payment or automatic receipt. The table survives delivery log truncation. Legacy saves without that table import non-cancelled handoffs by world and town name, plus non-delivery work from the latest paid shift. Kiosk operations validate the current settlement, facing side, distance, faction, inventory capacity and service receipts on every click.

Run `node tests/routes.mjs` for route timing, stock priorities, credit caps, failed saves, repeat payments and history retention. Serve dist on port 8766 and run `python tests/route-test.py` with Playwright and Chrome. Use `ROUTE_TIERS=0,1,2,missing` and optionally `ROUTE_SHOTS` for captures.

The scheduler checks player time on whole game seconds and after jumps. Manual resupply reserves goods in the locker. A recurring flight consumes stock and debits authorized purchases at departure. Its saved load records each source. Arrival commits the payout, operator training and receipt together. The scene keeps its original base and crew object references. Tests advance the play clock and seed resources.

Run `node tests/resupply.mjs` to check role changes, ship bonuses, timed production, treatment, manifest reservations and payment. Serve dist on port 8766 and run `python tests/resupply-test.py` with Playwright and Chrome. `RESUPPLY_TIERS` defaults to `0,1,2,missing`. Set `RESUPPLY_SHOTS` to capture the board, crew, courier, locker and delivery.

Each posted crew member owns a posting with a system/planet key and job. The locker holds the actual cargo. A launched mission reserves its manifest in place until payment. Abandoning the mission releases the goods by removing that reservation. Use `freeStock` for withdrawals. Local rewards are calculated on a draft, written with the receipt, then published to the original crew objects held by the live scene. Older saves have no postings or flights.

Run `node tests/bases.mjs` for placement across biomes, capacity limits, upgrades, failed saves and drill timing. Serve dist on port 8766 and run `python tests/base-test.py` with Playwright and Chrome. Use `BASE_TIERS=0,1,2,missing` and optional `BASE_SHOTS` for captures. The browser test supplies materials, positions the captain along the entrance path, drives touch controls and reloads the page. The optional player.bases dictionary uses system/planet keys. Save the player before rebuilding scene objects and roll back if local storage refuses the write.

Run `node tests/settlements.mjs` for starter systems and local contract transactions. Run `node tests/terrain-audit.mjs STARWARD` to test routes to terminals, breakers, relays and residents across quality presets. Serve dist on port 8766 and run `python tests/settlement-test.py` with Playwright and Chrome. Set `SETTLEMENT_TIERS` to a comma-separated subset of 0, 1, 2 and missing. Set `SETTLEMENT_SHOTS` for captures. The browser test uses a seeded colony, moves the captain to interaction points and supplies an engineer and cargo.

Town IDs use the system ID, planet ID and original site index. Local offers use 600-second shifts. Only accepted jobs and payment receipts belong in the save. Request the next step at the correct site and check distance again at interaction time. Use `turnIn` at the issuing board before `game.completeMission` to debit cargo and protect against a second payment.

See the [Starward Blender skill](../tools/starward-blender/SKILL.md) for rigging, manual edits and export. Run `node tests/motion.mjs` to check the actual GLBs and locomotion controller. Serve the rebuilt dist on port 8766 and run `python tests/motion-test.py` with Playwright and Chrome. Set `MOTION_SHOTS` to a directory to capture the sprint. Test the gear and crew flows after a skeleton change.

Run `node tests/feedback.mjs` for the combat math. Serve dist and run `python tests/field-test.py` and `python tests/combat-test.py`. Set FIELD_SHOTS for HUD captures. The field test deliberately blocks the MP3 on its second run.

The local ComfyUI sprite-tools audio workflow uses Stable Audio 3 Small SFX with the T5Gemma encoder. [combat-audio.json](../tools/combat-audio.json) records the exact prompts and seeds. For each entry pass its seed and ID to `audio.sfx_prompt(config,entry,entry['seed'],entry['id'])` and execute the resulting graph in ComfyUI. Save the first take as `<id>_00001.mp3`. With NumPy and PyAV available, run `python tools/combat-audio.py path/to/sprite-tools path/to/takes` from the repository root. Commit the regenerated field.mp3 and sound-cues.js together. Serve the bank at sfx/field.mp3 in both game packages.

For environmental audio use the same ComfyUI graph with [soundscapes.json](../tools/soundscapes.json). The packer also accepts a selected take in `<id>/take-01.mp3`. Run `python tools/soundscapes.py path/to/sprite-tools path/to/takes` to generate the five banks in `sfx/`, the sample offsets in `src/ambience-cues.js` and individual previews under `picked/` in the takes folder. Keep the banks and cue table together. The packer trims tails, crossfades loops, includes a circular guard on each side and checks decoded levels and boundaries. Raw takes stay outside the game.

Run `node tests/soundscapes.mjs` and, with the rebuilt game served on port 8766, `python tests/soundscape-test.py`. For a listening pass, hold boost, change view, coast to a stop and then land. Check for a single impact at strut contact. Walk under cover and turn toward the ship. Enter the cabin, approach a fabricator and launch. A missing bank silences only its own layers for that session. Music and combat use separate playback paths.

For creature, boot and projectile sounds, generate the entries in [wild-audio.json](../tools/wild-audio.json) with the same local SFX workflow. Run `python tools/soundscapes.py path/to/sprite-tools path/to/takes wild-audio`. Keep `src/wild-cues.js` together with `sfx/boots.mp3`, `sfx/calls.mp3` and `sfx/fangs.mp3`. Boot samples are trimmed to at most 390 ms. A missing boot bank falls back to synthesized steps. Missing voices and projectile accents are skipped.

Run `node tests/wild-audio.mjs` and `python tests/wild-audio-test.py` on the served build. Also run the soundscape and field tests. Check the stereo image with headphones by turning during a call, crossing a shallow pool and listening to a shooter around a corner. Distant calls use the ambience level. Threat cues and movement go through the main sound effects level.

### Action sound production

Use the same ComfyUI sprite-tools SFX graph with [action-audio.json](../tools/action-audio.json). The brief contains the selected prompts and seeds from 28 takes. Render into a clean takes directory and run `python tools/soundscapes.py path/to/sprite-tools path/to/takes action-audio`. The packer softens unusually sharp transients before gain matching. Ship `sfx/recovery.mp3`, `sfx/counterplay.mp3`, `sfx/transit.mp3` and `src/action-cues.js` together.

Run `node tests/action-audio.mjs`, rebuild the game and run `python tests/action-audio-test.py` against port 8766. Check the latch against the 0.86 second lid motion, the charge against its 1.46 second windup and the entry rush against the last 0.9 seconds of descent. Playback rates compensate for the trimmed take lengths. Listen on headphones while turning away from a caller and moving behind cover. Pause during a call and check that no audio resumes from the paused action.

### Settlement and voice production

Generate the [settlement effects](../tools/settlement-audio.json) with the same local sprite-tools ComfyUI graph. Pack them using `python tools/soundscapes.py path/to/sprite-tools path/to/takes settlement-audio`. Commit `plaza.mp3`, `services.mp3` and `src/settlement-cues.js` together.

#### Local Kokoro speech

Starward renders its dialogue offline with the [Kokoro 82M v1.0 ONNX export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). The model card lists Apache 2.0. Downloaded weights and Python dependencies stay outside the game and the repository. The custom [Starward speech node](../tools/starward_speech) runs on the CPU. It uses ONNX Runtime and eSpeak NG for English pronunciation. No voice cloning or online synthesis is involved.

From the repository root, use the following with the Comfy Desktop installation. The defaults use a sibling directory named `speech36`. Pass `-Stage`, `-Core` or `-Sprites` to choose different paths. The setup installs dependencies into the stage directory only. For a local install add `-Downloads` with a directory containing both wheels, model, tokenizer and all five voice files. [The downloader](../tools/kokoro-model.py) checks the SHA-256 of each model asset.

```powershell
./tools/voices.ps1 -Setup
./tools/voices.ps1 -Studio
```

The second command starts a separate ComfyUI instance at `http://127.0.0.1:8196`. Drop [Starward-Speech.json](../tools/Starward-Speech.json) onto the canvas, choose a voice and delivery, then queue the line. The model directory is `models/kokoro` under the stage directory. To use an existing ComfyUI profile, install the node requirements in that environment, place the starward_speech folder under custom_nodes, and supply the same model directory via `STARWARD_KOKORO` or the profile's models folder.

For the full cast, run `./tools/voices.ps1` without switches. It renders [the script](../tools/voices.json) into `render` then packs the FLAC takes. Existing filenames are skipped. Use a fresh stage or move the affected takes aside when changing a line. For targeted auditions call `python tools/render-speech.py COMFY_ROOT OUT a b --only cheerful0 gruff2` with the model and dependencies available. Run `python tools/voices.py SPRITE_TOOLS OUT` on a complete set of 386 takes. Commit all 21 MP3 banks with `src/voice-cues.js` and the matching `src/mouth-cues.js`. Numbered greetings and rumors follow the templates in `src/gen/universe.js`. Generated names remain in the written text.

Run `node tests/comms.mjs` and `python tests/comms-test.py` against a served build. Check that replacing a line cancels the earlier recording, leaving a conversation stops speech, and missing speech files leave the text usable.

#### Dialogue animation

The last step of `tools/voices.ps1` runs `python tools/mouth-cues.py OUT`. To rebuild only the animation, point OUT at the original untrimmed FLAC directory. Use the same Python environment, model directory, script, voices and delivery settings as the render. The pinned quantized ONNX graph contains an intermediate frame count for each token. The exporter exposes it as a second output in memory, checks it against the take and writes one mouth shape per 600 samples at 24 kHz. Uppercase vowels mark emphasis. If you change the ONNX export, verify the duration tensor and sample rate before regenerating.

Run `node tools/starward-blender/scripts/dialogue-preview.mjs dist/dialogue.html` after creating dist. Open the file directly in Chrome and press **Play line**. Compare a captain's surrender and threat, change speakers mid-line, then mute and replay. The page embeds its own recordings and model files.

Run `node tests/expression.mjs` and rebuild the game. Serve dist on port 8766 and run `python tests/expression-test.py`, `python tests/living-test.py` and `python tests/comms-test.py`. Check the shoulder seam, closed lips during rests, eye spacing and return to listening. The portrait owns its head and suit copy. A portrait opened before its model arrives keeps the procedural suit until the next conversation.

### Surface checks

Run `node tests/surface-light.mjs` when changing sun tracking, instance lists, gust uniforms or mineral yields. Shadow maps use 1024² on Medium and 2048² on High. Low uses only the ground shading pass. Keep sceneryWindow limited to static batches with no per-instance colour or other auxiliary buffers. Run `python tests/coast-touch.py` on the served game to exercise mining with a nearly full hold and record frame statistics.

Run `node tests/weathering.mjs` for rock geometry, weather curves, roof bounds and pirate camp batches. Keep environmental effects on the gameplay clock in atmosphere.js. The gradient in strata.js changes only the shading normal. Alter surface.js for changes to the actual terrain. Pirate decoration receives the original building dimensions from ground.js and consumes no gameplay rolls.

Run `node tests/caches.mjs` to check item quality and retries. With dist served on port 8766, run `python tests/surface-test.py` to exercise the three ruin layouts, landmark meshes, cases and eight biome materials on Medium and Low. Set SURFACE_SHOTS to a directory for captures from staged game cameras. SURFACE_TIERS accepts comma-separated tier numbers.

Run `node tests/machinery.mjs` to sample footpad height, ramp access, control travel, recoil and hatch sensors. Use `python tests/machinery-test.py` on the served game for full landing and launch cycles. The [Blender workflow](../tools/starward-blender/SKILL.md#ship-machinery) includes rebuild, hand editing and preview commands.

Run `node tests/contacts.mjs` for limb placement, fall alignment and skinned mesh clearance. Run `python tests/contacts-test.py` on the served game for real climbs, weapon handling and interruption. Use `node tools/starward-blender/scripts/preview.mjs --terrain dist/terrain.html` to inspect slopes and the climb. After changing platform positions, rerun `node tests/terrain-audit.mjs STARWARD` to check trail and site access.

Run `node tests/wildlife.mjs` for all seven skeletons, contact timing and pose checks. Run `python tests/wildlife-test.py` against the served game to check live attacks on all presets and with creature downloads blocked. Use `node tools/starward-blender/scripts/preview.mjs --wildlife dist/wildlife.html` for an offline viewer with a timeline.

Run `python tests/combat-test.py` against the same build for Medium and Low. The test stages a hostile at melee range, interrupts a reload, checks a single reward, fast-forwards body cleanup and verifies first-person defeat and respawn. Build the local action viewer with `node tools/starward-blender/scripts/preview.mjs dist/combat-preview.html` after creating dist.

Run `python tests/living-test.py` with Playwright and Chrome against dist on port 8766. Set `LIVING_TIERS=0,1,2,missing` for all presets and blocked GLBs. Set `LIVING_SHOTS` for in-game activity captures, desktop dialogue and a phone-sized viewport. Build the self-contained animation review with `node tools/starward-blender/scripts/preview.mjs --crew dist/crew-preview.html`.

Run `node tests/crew.mjs` for crew routes and rules. Serve dist on port 8766, then run `python tests/crew-test.py` in Playwright with Chrome. Set `CREW_TIERS` to a comma-separated selection of 0, 1, 2 and missing. Set `CREW_SHOTS` to a directory for gameplay captures. The test controls crew professions, resources and encounter placement.

The crew record owns its issued items and health fraction. Keep actor references, orders, previews and route state in the current mode. A downed companion remains in the party for rescue after leaving the combat actor list. Passive ship perks still use the original profession and level. Field assignments and grades govern expedition abilities.

Run `node tests/career.mjs` to check legacy defaults, tiers, ship bonuses and ownership changes. Serve dist on port 8766 and run `python tests/studio-test.py` with Playwright and Chrome. `STUDIO_TIERS` defaults to `0,1,2,missing`. Set `STUDIO_SHOTS` to a directory to capture previews, career and touch layouts. The test supplies a contract, credits, parts and a landing site.

Profiles live in `player.finishes[classId]`. Keep the draft in the UI until Apply validates every choice. The temporary ship can preview locked colors. It shares geometry and material caches with the live ship. The cabin preview restores the saved lights and player visibility in a finally block. The career log stores distinct biome IDs and counts of equipment upgrades and contracts. Derive rewards from the log in `shipStats` so repeated loads never add a second bonus.

Run `node tests/cabin-plan.mjs` to verify access to every station from the flight deck. With dist served on port 8766, run `python tests/cabin-test.py` in Playwright with Chrome. Set `CABIN_TIERS=0,1,2,missing` for all quality levels and blocked kit requests. Set `CABIN_SHOTS` to a directory for interior and loadout screenshots. The test buys each hull, fills the hold, moves the player to stations and tests equipment changes while in orbit and landed.

The room list in `cabin-plan.js` drives both navigation and rendering. Keep loadout visuals under their own groups. When swapping equipment, retire the previous group before a pending kit download can attach. Weapon visuals use the original firing anchors. Tier marks, mounts and bins derive from the existing save data.

Run `node tests/flight.mjs` to check hull outlets, traffic detail, instruments and automatic quality. With the built game on port 8766, run `python tests/flight-test.py` to measure a 16-ship flyby and check cockpit controls at desktop and phone sizes. Set `FLIGHT_SHOTS` to a capture folder, `FLIGHT_TIERS=1` for Medium only and `FLIGHT_PROFILE=1` to sample 36 animation-frame intervals after warmup. The timing sample runs the renderer and HUD with a stationary camera, simulated speed changes and no AI updates. Compare builds on the same hardware with the same Chrome flags.

Run `node tests/helm.mjs` for telemetry and access rules. Serve the built game on port 8766 and run `python tests/helm-test.py` with Playwright and Chromium. The script drives touch, keyboard and simulated gamepad input, checks twenty Low cabin round trips and tests missing models. Set HELM_TIERS to a comma-separated subset of 0, 1, 2 and missing. It places the test captain near fixtures and uses a reduced device scale for software rendering.

The cabin is a separate mode above paused flight or ground. The forward window uses one render target per visit. Release it in env.dispose. The flight dashboard renders after bloom and before output, or after the direct world draw with depth cleared. Never attach cabin state to the serialized player.

Run `node tests/deck.mjs` to flood-test deck layouts. With the same local server, run `python tests/deck-test.py` to exercise the Low, detailed and failed-download paths. Use DECK_SHOTS to save room images. Run `python tests/coast-touch.py` to check the landscape touch layout, partial mining and relative draw cost in software Chrome. This test does not measure phone hardware.

See [terrain checks](ROADMAP.md#run-the-terrain-checks) for the deterministic world tests. Changes are checked by driving the real game in headless Chrome with Playwright: starting a game, flying, docking, landing, boarding, claiming, jumping, dying and continuing, while watching for page errors. Draw calls are read from `renderer.info`. When you change generators, it also helps to fuzz them in Node across several seeds.

## Deploying

Pushing to `main` runs `.github/workflows/pages.yml`, which runs `npm ci && npm run build` and publishes `dist/` to GitHub Pages. In the repo settings, set **Pages → Source** to **GitHub Actions**.

## Versioning

Bump `VERSION` in `src/guide.js` and `version` in `package.json`, and add an entry to `CHANGELOG.md`.
