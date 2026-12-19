# Hero models

![Every hero model next to its procedural original](images/hero-models.jpg)

Starward builds every ship, station, creature and character from code. Hero models are detailed
GLBs made with a local ComfyUI pipeline that replace those procedural meshes while the procedural
systems keep running underneath: the seed still picks the model variant, the hull tone and the
faction colour; guns, engines, turrets, cockpit camera, docking and collision still come from the
procedural recipes. Characters and creatures use embedded Blender actions on Medium and High.

Everything falls back to procedural when a model isn't listed, fails to load, or the Low quality
preset is on (which also skips the download).

The tools that made them, with every dependency linked, are in
[`tools/model-pipeline/`](../tools/model-pipeline/README.md). That folder is also a Claude skill.

## What's in the game

| Set (manifest key) | Keys | Models |
|---|---|---|
| `hulls` | scout, fighter, interceptor, gunship, corvette, freighter, frigate, dreadnought | 10 (two fighter and two dreadnought designs) |
| `stations` | wheel, spire, citadel, yard, hub, outpost, rock | 7 |
| `creatures` | beast, raptor, crawler, spider, floater, flyer, golem | 7 |
| `characters` | soldier (also gunner), pilot, engineer, scientist (also medic), smuggler (also merchant), captain, ranger, medic | 8 |

About 11 MB in total, loaded in the background after the title screen appears.

## Supplier kiosk

The [local ComfyUI skill](../tools/model-pipeline/SKILL.md) produced four 640 px MOSS-Image concepts from the [kiosk prompt](../tools/model-pipeline/supplier-prompts.json). Kiosk 1 used seed 17920. TRELLIS.2 used seed 1, a 12,000-face target and a 1024 px texture. The turnaround confirmed a +Z front. Game export used 2,450 triangles, 768 px, level 0.82 and MR 0.

`kit-kiosk.glb` adds **127,712 bytes** on demand, shared across settlements. The runtime draws the five-point star over the tilted display so it can change with reward availability. The low-detail model shares the display and collision volume.

## Route beacon

The [ComfyUI pipeline](../tools/model-pipeline/SKILL.md) produced four 640 px MOSS-Image concepts from the [beacon prompt](../tools/model-pipeline/route-prompts.json). Beacon 2 used seed 16811. TRELLIS.2 used seed 1, a 12,000-face target and a 1024 px texture. The turnaround faces +Z. Export used a 1,800-triangle target, 512 px texture, level 0.82 and MR 0.

The resulting `kit-beacon.glb` has **2,696 triangles** and adds **121,432 bytes** when a route is active on Medium or High. A procedural model covers Low and missing requests. The status light changes color independently of the model.

## Settlement resupply

The [ComfyUI pipeline](../tools/model-pipeline/SKILL.md) made four 640 px MOSS-Image variants for each [prompt](../tools/model-pipeline/resupply-prompts.json). TRELLIS.2 used seed 1, a 12,000-face target and 1024 px textures. Turntable checks confirmed +Z as the front for both meshes. Export used level 0.82 and MR 0.

| File | Pick | Seed | Texture | Triangle target | Final triangles | Bytes |
|---|---:|---:|---:|---:|---:|---:|
| kit-freight.glb | 4 | 15713 | 512 | 2000 | 2272 | 110880 |
| kit-courier.glb | 3 | 15722 | 512 | 2850 | 2850 | 109144 |

A staffed base loads **220,024 bytes** of new models on demand. Low and failed downloads use procedural stand-ins. [Base watch](../src/base-watch.js) reuses the existing crew rig and derives flight and pallet positions from the saved departure and arrival times.

## Base modules

[Concepts and selected seeds](../tools/model-pipeline/base-prompts.json) for the [ComfyUI workflow](../tools/model-pipeline/SKILL.md). Four 640 px MOSS-Image concepts per module. TRELLIS.2 used seed 1, a 12,000-face target and 1024 px textures, then game_ready used level 0.82 and MR 0.

| File | Pick | Seed | Raw front | Texture | Triangle target | Final triangles | Bytes |
|---|---:|---:|---|---:|---:|---:|---:|
| kit-vault.glb | 3 | 14612 | −Z | 512 | 2050 | 2158 | 117076 |
| kit-solar.glb | 3 | 14622 | +Z | 512 | 2400 | 2400 | 107284 |
| kit-drill.glb | 1 | 14630 | +Z | 768 | 3100 | 4458 | 240248 |

All three add **464,608 bytes** on demand. The roof pair shares one solar asset. The shelter shell, open doorway, stairs and collision volumes are built in [base-art.js](../src/base-art.js). Low uses procedural equipment, also visible during loading and when requests fail.

## Planetary settlements

The [local ComfyUI skill](../tools/model-pipeline/SKILL.md) produced four 640 px MOSS-Image concepts per object. See [prompts and picks](../tools/model-pipeline/settlement-prompts.json). TRELLIS.2 used seed 1, a 12,000-face target and 1024 px textures. All three models face +Z before export. The optimizer used level 0.82 and MR 0.

| File | Pick | Seed | Texture | Triangle target | Final triangles | Bytes |
|---|---:|---:|---:|---:|---:|---:|
| kit-hab.glb | 2 | 13511 | 1024 | 3200 | 4440 | 309048 |
| kit-bazaar.glb | 4 | 13523 | 768 | 2800 | 3086 | 166552 |
| kit-relay.glb | 3 | 13532 | 512 | 1900 | 1900 | 105984 |

The three files add **581,584 bytes** on demand. Repeated objects share geometry and textures. Low skips the requests and uses the same procedural proxies that cover missing downloads. The contract hall, workshop and clinic use code-built walls with real openings. Habitats and bazaar stalls are exterior models.

## Crew specialists

The [local ComfyUI workflow](../tools/model-pipeline/SKILL.md) produced four 640 px MOSS-Image concepts per asset. See the [prompts and seeds](../tools/model-pipeline/crew-prompts.json). TRELLIS.2 used seed 1 and a 12,000-face target with 1024 px base color. The optimized assets add **451,880 bytes** in total.

| GLB | Pick | Seed | Triangles | Bytes |
|---|---:|---:|---:|---:|
| character-ranger | 3 | 12412 | 4000 | 179580 |
| character-medic | 2 | 12421 | 4000 | 168104 |
| kit-fieldpack | 3 | 12432 | 2354 | 104196 |

All use +Z source forward and MR 0. The characters use level 0.72 and 1024 px textures. The pack uses level 0.8 and 512 px. The manifest loads the ranger for nonhuman crew scientists and the medic for human crew medics. Their original profession selects the model, independent of field assignment. The runtime skins them to the existing joints. The field pack attaches to the spine on demand, with separate rank markings. Low and failed downloads use procedural geometry.

## Prism cabin lamp

[Prism 3](../tools/model-pipeline/prism-prompts.json) came from four local MOSS-Image concepts at 640 px. The selected seed was 11312. TRELLIS.2 used seed 1, 12,000 faces and a 1024 px texture. The game-ready export used +Z forward, level 0.8, MR 0, a 1100-triangle target and a 512 px texture. The final `kit-prism.glb` has **1,420 triangles and 72,096 bytes**.

The cabin instances the same octagonal housing on both sides of each bulkhead. A separate emissive lens follows the selected lighting and brightness. Low and missing downloads use a two-layer octagonal proxy. Existing hull textures supply the paint masks.

## Player equipment

The [ComfyUI skill](../tools/model-pipeline/SKILL.md) produced four 640 px MOSS-Image concepts per part. [Prompts and selected seeds](../tools/model-pipeline/loadout-prompts.json) reproduce the concept choices. The three models add **309,688 bytes**. The cannon serves hull mounts and weapon racks, the carbine fits both player cameras and the capacitor appears in engine pods, equipment racks and the magazine.

| File | Pick | Seed | Export forward | Texture | Triangles | Bytes |
|---|---:|---:|---|---:|---:|---:|
| kit-cannon.glb | 4 | 10213 | +x | 512 | 1792 | 110888 |
| kit-carbine.glb | 4 | 10223 | -x | 768 | 2100 | 101248 |
| kit-capacitor.glb | 1 | 10230 | +z | 512 | 1662 | 97552 |

TRELLIS.2 used seed 1, a 12,000-face target and 1024 px textures. The game-ready export used level 0.8, MR 0 and triangle targets of 1750, 2100 and 1200 respectively. The runtime adds sights, barrel bands, damage colors and tier markers. The detailed models share geometry and materials. Low uses the same sockets with procedural parts.

## Wayfarer cockpit and living quarters

The [local model skill](../tools/model-pipeline/SKILL.md) generated four 768 px MOSS-Image concepts per fixture. The [prompt record](../tools/model-pipeline/helm-prompts.json) includes the chosen seeds. The three files add **375,868 bytes** on demand. Low uses procedural proxies. The dashboard, instrument surfaces, canopy and cabin collision use code-defined dimensions.

| File | Concept seed | Triangles | Bytes |
|---|---:|---:|---:|
| kit-seat.glb | 9813 | 3000 | 148544 |
| kit-stick.glb | 9823 | 2198 | 114736 |
| kit-bunk.glb | 9831 | 2100 | 112588 |

TRELLIS.2 used the same first-pass settings as the expedition kit with mesh seed 1, 12,000 source faces and 1024 px color. After checking the textured turnarounds, we ran game_ready.mjs with +Z input facing, 768 px WebP, level 0.75, no metal/roughness map and meshopt. The seat faces the forward window. The stick pivots with steering. Bunks face the center aisle.

## Expedition and boarding kit

Each file lives in `models/kit-<id>.glb`. The [shared loader](../src/kit.js) decodes each type on demand,
fits the mesh to its floor socket and instances duplicates. A missing model leaves its procedural proxy
in place. The entire batch is 619,656 bytes. All seven files were made locally with the repository's
[ComfyUI skill](../tools/model-pipeline/SKILL.md). See the [concept prompts](../tools/model-pipeline/kit-prompts.json).

| ID | Concept seed | Triangles | Bytes |
|---|---:|---:|---:|
| seam | 9600 | 900 | 87936 |
| bulkhead | 9601 | 1200 | 51832 |
| console | 9602 | 2700 | 95344 |
| cargo | 9603 | 2004 | 114424 |
| fabricator | 9604 | 2000 | 74700 |
| reactor | 9605 | 2400 | 120268 |
| locker | 9606 | 1350 | 75152 |

We used the same first-pass TRELLIS.2 settings as the biome models, then used +Z input facing,
512 WebP color maps, level 0.7 and a local simplification tolerance of 0.045. The cargo rack retained
2,004 triangles at that tolerance. Inspect the [in-game views](images/ship-interiors.jpg).

## Biome formations

Each model combines a rock formation and its plant life into one mesh. [formations.js](../src/formations.js)
loads `models/biome-<id>.glb` on first use on Medium and High. It instances nearby meshes within
100 or 145 world units respectively. Low, distant objects and unavailable assets use baked procedural
silhouettes. The full set adds 942,896 bytes to the downloadable archive.

| ID | Vegetation | Formation | Concept seed | Triangles | Bytes |
|---|---|---|---:|---:|---:|
| desert | Barrel cactus | Sandstone hoodoo | 9300 | 1450 | 90708 |
| ice | Frost rosette | Glacial fins | 9301 | 1584 | 116920 |
| jungle | Canopy fig | Mossy outcrop | 9302 | 3880 | 170692 |
| volcanic | Fire lily | Basalt chimney | 9303 | 1882 | 113712 |
| toxic | Sulfur cap | Porous tuff | 9304 | 1774 | 118472 |
| barren | Rust lichen | Iron meteorite | 9305 | 1450 | 114512 |
| ocean | Fan palm | Coral limestone | 9306 | 2124 | 107396 |
| crystal | Prism bloom | Amethyst geode | 9307 | 1622 | 110484 |

The [project skill](../tools/model-pipeline/SKILL.md) supplied the concept workflow and the TRELLIS.2 graph.
For repeated props we used 768 × 768 MOSS-Image concepts, seed 1 for shape, the first 512 shape pass
directly into shape decode and texture conditioning, 256 remesh, 12,000 faces and a 1024 base-color bake.
We omitted normal and ambient occlusion baking. The static optimizer used +Z forward, a 1,450 triangle
target, simplification error 0.035, 512 WebP, no material maps and level 0.7. The error limit preserves
more triangles when silhouettes are complex, particularly the fig tree.

[In-game views](images/biome-fieldwork.jpg) · [Concept prompts](../tools/model-pipeline/biome-prompts.json)

## Coastal landmark

The Oceanic basalt arch loads separately on first use in [landmarks.js](../src/landmarks.js).
The same opening and ore location are available with the procedural columns on Low or while loading.
The selected tall, rounded MOSS-Image concept used seed 8100. TRELLIS.2 used seed 1 and a 2048 texture.
The static optimizer used +Z forward, a 3500 triangle target, simplification error 0.055, a 1024 WebP color map,
256 material map and level 0.58. The result is 4,720 triangles and 322,428 bytes, above the initial
4,000-triangle estimate. It appears once per Oceanic map.

## Budget

| Kind | Triangles | Colour texture | File |
|---|---|---|---|
| Small ship (scout to gunship) | 3,600–4,000 | 1024 WebP | ~190–260 KB |
| Large ship (corvette to frigate) | 6,000–8,000 | 1024 WebP | ~240–330 KB |
| Dreadnought | 12,000 | 2048 WebP | ~620–730 KB |
| Station | 10,000 (shipyard 15,000) | 2048 WebP | ~0.5–0.9 MB |
| Creature | 4,000–5,000 | 1024 WebP | ~260–450 KB |
| Character | 4,000 | 1024 WebP | ~180–280 KB |

Metal/roughness is kept at 512; the normal map is dropped (the game's look is flat panels). The
geometry uses meshopt compression, decoded by three.js's `MeshoptDecoder`.

## The pipeline

![Concept art from MOSS-Image, the TRELLIS.2 model made from it, and the result in the game](images/pipeline.jpg)

```
prompt ──MOSS-Image──▶ concept ──TRELLIS.2──▶ raw GLB (60k faces, 4K) ──game-ready-model.mjs──▶ models/*.glb
```

Everything below runs on a PC with [ComfyUI](https://www.comfy.org/download) 0.47+ and an 8 GB
NVIDIA GPU. The models (about 16 GB, links and licences in
[`tools/model-pipeline/README.md`](../tools/model-pipeline/README.md#models-about-16-gb)) download with
`python tools/model-pipeline/scripts/comfy3d.py download --models-dir <ComfyUI>/models`.

1. **Concept** ([MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image),
   `tools/model-pipeline/workflows/concept_moss_image_api.json`, ~1 minute each):

   ```sh
   python tools/model-pipeline/scripts/comfy3d.py concept --name fighter --count 4 --prompt "..."
   ```

   Pick the cleanest of four. The prompts that worked (fill in the subject):

   - **Ships:** "stylized 3D game asset of a *sleek arrowhead starfighter with swept wings and
     two wingtip cannons*, for a low-poly space combat game, three-quarter view from slightly
     above and in front, entire ship in frame with margin, chunky readable silhouette, clean
     hard-surface panels, light grey and off-white hull with dark grey machinery and teal accent
     stripes, glowing cyan cockpit canopy, rear engine nozzles, simple large shapes, soft even
     studio lighting, plain light grey background". Capital ships add "floating in empty space
     with nothing underneath, no stand, no base".
   - **Stations:** the same, "*classic rotating space station: a big flat ring habitat connected
     by spokes to a central hub*, ... rows of small glowing warm windows, glowing cyan docking bay
     openings".
   - **Creatures:** "stylized 3D game asset of an alien *four-legged grazing beast with curved
     horns*, full body, standing in a neutral pose with all legs clearly visible and apart,
     three-quarter side view, ... bold flat colour blocks with a few glowing teal spots, plain light
     grey background, no ground, no shadow". Flyers: "in mid flight, ... wings spread wide and
     flat".
   - **Characters:** "stylized 3D game character of a *space marine soldier in heavy armor with a
     full closed helmet*, full body, front view, standing straight in a neutral A-pose with arms
     held away from the body, empty hands, chunky stylized proportions, ... teal accent stripes".

   Teal accents matter: the game swaps teal and cyan for the faction or creature colour.

2. **3D** ([TRELLIS.2](https://docs.comfy.org/tutorials/3d/trellis2),
   `tools/model-pipeline/workflows/trellis2_image_to_3d_api.json`, 3–25 minutes each on 8 GB):

   ```sh
   python tools/model-pipeline/scripts/comfy3d.py model --image concepts/fighter_3_1.png --name fighter
   python tools/model-pipeline/scripts/render_views.py raw3d/fighter_1.glb views.jpg
   ```

   TRELLIS usually faces the model along +Z, but long ships often come out at about 45° (the
   frigate and both dreadnoughts did) and some sideways: check the views.

3. **Game-ready**:

   ```sh
   node scripts/game-ready-model.mjs raw3d/fighter_1.glb models/fighter-a.glb --tris 3600 --forward +z
   ```

   It simplifies, turns the nose to -Z (`--forward` is where the nose points in the raw file: an
   axis or an angle in degrees), centres the model, scales its longest side to 1, lifts the dark
   grey TRELLIS paint to the concept's light hull (`--level`, 0.7 for creatures), and compresses.

4. **List it** in `models/manifest.json` under its set and key:

   ```json
   { "hulls": { "fighter": ["fighter-a.glb", "fighter-b.glb"] }, "creatures": { "beast": ["creature-beast.glb"] } }
   ```

5. **Check it** with `tests/hero-compare.js`, which draws procedural (top) and hero (bottom)
   versions side by side in three colours, mid-walk for creatures and characters:

   ```sh
   npm run build
   npx esbuild tests/hero-compare.js --bundle --format=iife --outfile=dist/compare.js
   cp tests/compare.html dist/
   # serve dist/ and open compare.html?cls=fighter, ?station=wheel, ?creature=beast&walk=0.25 or ?character=pilot&walk=0.3
   ```

For other games, `tools/model-pipeline/blender/auto_rig.py` rigs and animates a model from
scratch, `rig_to_skeleton.py` reuses an existing skeleton's clips, and `edit_model.py` cleans
models up in Blender.

For Starward humanoids, use the [Blender skill](../tools/starward-blender/SKILL.md) after the static optimization step. It builds a role-specific armature, bakes eleven movement, thirteen combat, nine living crew and one climbing action, and reuses the existing PBR textures. In Three.js, `heroCharacter` clones the rig and `src/motion.js` blends clips using resolved movement, yaw and vertical velocity. Preserve the rest pose, joint names and independent weapon and pack attachments when editing.

The [terrain workflow](../tools/starward-blender/SKILL.md#terrain-contacts) keeps the Mantle pose in Blender. In the game, `src/climb.js` moves the actor and `src/contacts.js` sets wrist and foot targets. Keep displacement out of the clip to avoid double travel.

The [ship machinery](../tools/starward-blender/SKILL.md#ship-machinery) uses rigid Blender links. Their indexed faces, palette and local transforms ship in the game bundle. Instances share geometry and have independent pivots. Each parked hull and its equipment sit inside a fitted group above the landing gear. The flight mesh keeps its original scale.

## How each set fits in

- **Ships:** fitted to the procedural hull's length, never much wider than it. Engine flares move
  to the model's stern. Guns, turrets and the collision radius stay where the recipe put them.
- **Stations:** fitted along the model's own longest axis (a ring's width, a spire's height), so
  docking and collision feel the same. Warm window paint glows; beacons that would float outside
  the model are dropped.
- **Wildlife** uses seven distinct skeletons from [the Blender workflow](../tools/starward-blender/SKILL.md#wildlife). Each creature has a private skeleton and mixer. The geometry, textures and clips are shared. A procedural creature can switch to its loaded model in place without changing position, health or collision radius.
- **Legacy static creatures and characters** go through `heroRig` (the same code as
  `tools/model-pipeline/three/rigToJoints.js`): the model is fitted over the procedural body and
  skinned to it. Each joint gets a bone; each vertex is weighted to the nearest body part's joint,
  blended with the next joint near the seams. The existing walk, flap, lunge and aim animation
  bends the model. NPCs keep the procedural gun. The player carries swappable gear. Characters use the model's own head (an
  `absorb` test can instead keep a procedural part, such as a species head, and drop the
  model's triangles nearest it). Concepts must match the body plan (four legs apart for
  `beast`, an A-pose for characters) so the parts line up.

## Faces and field helmets

[The Blender scene](../tools/starward-blender/assets/heads.blend) contains two symmetric head grids and the four sets of fittings. The current on-foot and dialogue rigs hide the source head by using a cached, clipped copy of the bind geometry. They attach the new face at the existing head bone and the collar to the spine. The original GLB remains usable by the animation tools. [Head building instructions](../tools/starward-blender/SKILL.md#heads-and-helmets) cover resampling.

The [ComfyUI concept](../tools/model-pipeline/helmet-prompts.json) used MOSS-Image at 640 px, seed 18942, the third of four candidates. TRELLIS.2 used seed 1, the initial shape pass, a 256 grid, 12,000 target faces and a 1024 px texture. The [helmet](../models/kit-helmet.glb) adds 131,444 bytes on demand and 3,194 triangles per detailed shell. Low and failed downloads use a local shell with the same fittings. The kit loader normalizes the mesh, and the helmet mount faces it toward −Z. The visor shader uses the teal tint from the texture.

```sh
node tools/model-pipeline/scripts/game_ready.mjs helmet_00001_.glb models/kit-helmet.glb --forward +z --tris 3200 --tex 768 --level 0.85
```

## Field armor and equipment packs

The [armor generator](../tools/starward-blender/scripts/armor.py) builds a segmented base suit and four sets of extra fittings. [The Blender skill](../tools/starward-blender/SKILL.md#field-armor) covers the editable source and sampling commands. Each joint carries a fitted section. Actor geometry and suit geometry stay separate so unequipping restores the original body. Per-wearer materials use object coordinates to hold wear in place during motion.

The captain's [pack](../models/kit-pack.glb) uses the [Pack 3 prompt and seed](../tools/model-pipeline/pack-prompts.json). Four 640 px MOSS-Image concepts preceded the TRELLIS.2 mesh. Use seed 1, the initial shape pass, a 256 grid, 12,000 target faces and a 1024 px texture. The compressed pack adds 145,876 bytes on demand and 3,400 triangles. Low and missing downloads use local geometry.

```sh
node tools/model-pipeline/scripts/game_ready.mjs pack_00001_.glb models/kit-pack.glb --forward +z --tris 3400 --tex 768 --level 0.85
node tools/starward-blender/scripts/dialogue-preview.mjs dist/dialogue.html
```

Open the offline studio and switch suits, finishes, faction, helmet and damage. Check both sides in **Full body** and play a line to inspect elbows and shoulders in motion.

## Faction armor and Command Lance

The [Blender file](../tools/starward-blender/assets/regalia.blend) contains six pairs of chest and shoulder fittings plus a commander's split standard and rank tabs. The game merges them into the corresponding suit geometry and caches each combination. They use the existing suit materials, insignia and wear. See the [Blender workflow](../tools/starward-blender/SKILL.md#faction-armor).

The [Command Lance](../models/kit-lance.glb) uses [Lance 4](../tools/model-pipeline/lance-prompts.json), seed 19873 from four 640 px MOSS-Image concepts. Use the TRELLIS.2 initial shape pass with seed 1, grid 256, 12,000 target faces and a 1024 px texture. The optimized shell has 3,600 triangles and adds 149,056 bytes on demand. The grip, muzzle, light and targeting lanes stay on the actor when Low quality or an unavailable file leaves the fallback rifle in place.

```sh
node tools/model-pipeline/scripts/game_ready.mjs lance_00001_.glb models/kit-lance.glb --forward +z --tris 3600 --tex 768 --level 0.86
node tools/starward-blender/scripts/opposition-preview.mjs dist/opposition.html
```

Open the generated file directly. Rotate the model, select a faction, try the two commander health states and pause at lock. Choose a regular weapon to inspect the other firing rhythms and trails in slow motion. The viewer keeps the shooter in place for inspection. Use a live encounter to evaluate movement.

## Code

- `src/heroes.js` loads the manifest in the background (`loadHeroes`, skipped on Low), and builds
  hero hulls (`heroHull`), stations (`heroStation`) and rigged creatures and characters
  (`heroRig`, `heroCreature` and `heroCharacter`). Its shader swaps the teal accent paint for the faction colour, tints the hull per
  seed and makes warm windows glow. Hero materials are shared by nearby hull tones.
- `src/ships.js`, `src/stations.js`, `src/creatures.js` and `buildCharacter` in `src/models.js`
  call it after building the procedural version.
- `npm run build` copies `models/` into `dist/` and both itch.io zips.

## Lessons

- Raw TRELLIS output reads dark next to flat-shaded art: level the texture, and keep metalness
  around 0.35 when there's no environment map.
- meshopt-quantized attributes must be read through `getComponent()`, not `.array`.
- Shared GLB geometry is marked `userData.shared` so `disposeTree` doesn't free it under other
  ships.
- What didn't work: a dreadnought concept on a display stand (TRELLIS built the stand in), a
  standing bat for the flyer (it looked wrong in flight), a glass jellyfish (no translucency), thin
  solar panels (they come out broken).
