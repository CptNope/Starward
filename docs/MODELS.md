# Hero models

Starward builds every ship from code. Hero models are hand-picked GLB hulls, made with a local
ComfyUI pipeline, that replace the procedural hull of a ship class while keeping everything else
procedural: the seed still picks the model variant, the hull tone and the faction colour, and the
guns, engines, turrets, cockpit camera and collision radius come from the class recipe.

Ships fall back to their procedural hull when no model is listed for the class, a model fails to
load, a ship was built before the models arrived, or the Low quality preset is on.

## Budget

| Kind | Triangles | Colour texture | File |
|---|---|---|---|
| Small ship (scout to gunship) | 3,000–4,000 | 1024 WebP | ~200–260 KB |
| Large ship (corvette to frigate) | 5,000–8,000 | 1024 WebP | ~300–450 KB |
| Dreadnought | 12,000 | 2048 WebP | ~620 KB |

Metal/roughness is kept at 512; the normal map is dropped (the game's look is flat panels). The
geometry uses meshopt compression, decoded by three.js's `MeshoptDecoder`.

## Making one

1. **Concept** (ComfyUI, FLUX.2 klein through the sprite queue): one image of the ship,
   three-quarter view from slightly above, whole ship in frame, plain light grey background.
   Paint the hull light grey/off-white with **teal** accent stripes and a cyan canopy: the game
   swaps teal and cyan for the faction colour.
2. **3D** (ComfyUI, TRELLIS.2 image-to-3D, about 4 minutes on an 8 GB GPU): gives a ~60k-triangle
   GLB with a 4K texture.
3. **Game-ready**:

   ```sh
   node scripts/game-ready-model.mjs raw.glb models/fighter-a.glb --tris 3600
   ```

   It simplifies to the target triangle count, turns the nose to -Z (`--forward` says where the
   nose points in the raw file; TRELLIS gives `+z`), centres the model, scales its longest side
   to 1, lifts a dark-painted hull to a light one (`--level`), and compresses everything.
4. **List it** in `models/manifest.json` under its hull class:

   ```json
   { "hulls": { "fighter": ["fighter-a.glb", "fighter-b.glb"] } }
   ```

5. **Check it** with `tests/hero-compare.js`, which draws the procedural and hero versions of a
   class side by side in three faction colours:

   ```sh
   npm run build
   npx esbuild tests/hero-compare.js --bundle --format=iife --outfile=dist/compare.js
   # serve dist/ and open compare.html?cls=fighter
   ```

## Stations, creatures and characters

The manifest has four sets: `hulls` (by hull class), `stations` (by station kind: wheel, spire,
citadel, yard, hub, outpost, rock), `creatures` (by body plan: beast, raptor, crawler, spider,
floater, flyer, golem) and `characters`.

- Stations are scaled so their largest side matches the procedural station, keeping docking and
  collision as they were. Beacons that would float outside the model are dropped.
- Creatures and characters go through `heroRig`: the model is fitted over the procedural body and
  skinned to it. Each joint gets a bone; each vertex is weighted to the nearest body part's joint,
  blended with the next joint near the seams. The existing walk, flap, lunge and aim animation then
  bends the model. Characters keep the procedural gun, and bare-headed roles keep the species head. Concepts must match
  the body plan (a four-legged beast for `beast`, legs apart) so the parts line up.

## Code

- `src/heroes.js` loads the manifest and models in the background (`loadHeroes`) and hands
  `buildShip` a hull for a class and seed (`heroHull`). The shader recolours accents and tints the
  hull per seed.
- `src/ships.js` swaps the baked procedural meshes for the hero mesh and moves engine flares to
  its stern.
- `npm run build` copies `models/` into `dist/` and both itch.io zips.
