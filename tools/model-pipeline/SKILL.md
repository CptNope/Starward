---
name: comfyui-3d-models
description: Make game-ready 3D models (ships, vehicles, buildings, props, creatures, characters) from a text idea with a local ComfyUI (MOSS-Image concept, TRELLIS.2 image-to-3D), then shrink, rig, animate and edit them in Blender and ship them to three.js or another engine. Use for any request to generate, rig, animate, fix or optimise 3D game assets with ComfyUI or Blender, even without the word ComfyUI.
---

# ComfyUI 3D models

Text idea → concept picture (MOSS-Image) → textured mesh (TRELLIS.2) → game-ready GLB, and when
it has to move: a skeleton and clips (Blender) or skinning onto the game's own joint rig (three.js).
Self-contained: it brings its own ComfyUI client and queue, and needs no other skill or add-on.
First used for Starward (github.com/CptNope/Starward, docs/MODELS.md): 8 ship classes, 7
stations, 7 creatures and every character role, Dec 2026.

## What runs where

| Step | Tool | Where |
|---|---|---|
| Concept, image-to-3D | `scripts/comfy3d.py` + `workflows/*.json` | the PC running ComfyUI |
| Shrink, compress | `scripts/game_ready.mjs` (Node) | anywhere with Node 18+ |
| Turntable check | `scripts/render_views.py` (numpy, no GPU) | anywhere |
| Rig, animate, edit | `blender/*.py` | Blender (MCP or `blender -b`) or the `bpy` module |
| Runtime skinning | `three/rigToJoints.js` | the game (three.js) |
| Clip check | `three/clip_sheet.js` | headless Chrome |

### Reaching ComfyUI
1. **Direct** (Claude Code or a shell on the PC, anything that can open `http://127.0.0.1:8188`):
   `python scripts/comfy3d.py check`, then `concept` and `model` (see below).
2. **Folder queue** (Claude can write files on the PC but can't reach its ports, e.g. a cloud
   session with the PC's Documents folder connected): install `comfy3d_queue/` once (it carries
   its own copy of comfy3d.py and the workflows). Copy the folder into the custom_nodes folder
   ComfyUI loads (ComfyUI Desktop:
   `%LOCALAPPDATA%\Comfy-Desktop\ComfyUI-Installs\ComfyUI\ComfyUI\custom_nodes`, not
   `Documents\ComfyUI\custom_nodes`) and restart ComfyUI. Ask the user before installing. Then write
   `Documents\ComfyUI\comfy3d\queue\<name>.job.json`; paths in a job are relative to
   `Documents\ComfyUI\comfy3d`:
   ```json
   {"cmd": "concept", "prompt": "...", "name": "fighter", "out": "concepts", "count": 4, "seed": 3000}
   {"cmd": "model", "image": "concepts/fighter_3001_1.png", "name": "fighter", "out": "raw3d", "seed": 1}
   ```
   Wait for `<name>.done` or `.failed`; `<name>.result.json` lists the files and the log.
   `_watcher.json` shows the watcher is alive. If neither way works, `comfy3d.py watch --queue
   PATH` in a terminal on the PC does the same without installing anything.
3. **Models**: `comfy3d.py check` lists what's missing; `comfy3d.py download --models-dir
   <ComfyUI>/models` fetches them (resumable; tell the user it's ~16 GB and get a yes first).
   ComfyUI 0.47+ has TRELLIS.2 and MOSS-Image built in: no custom node packs.

### Reaching Blender
- **Blender MCP** (`execute_blender_code`): exec the script's text, set `CONFIG = {...}`, call
  `print(run(CONFIG)["log"])`. Scripts work in a new scene and export only that scene.
- **Headless**: `blender -b -P blender/auto_rig.py -- config.json` on the PC, or in a cloud
  workspace `pip install bpy` (bpy 5.3 = Blender 5.3) and `python blender/auto_rig.py config.json`.
  Stage the GLB in, run, send the result back. Paths in configs are absolute.

## Steps

### 1. Concept
`comfy3d.py concept --prompt "..." --count 4` (MOSS-Image, ~45-90 s each on 8 GB). Show the user
a contact sheet and let them pick. Prompt rules that decide whether the 3D works:
- "stylized 3D game asset of a ..., whole thing in frame with margin, plain light grey background,
  soft even studio lighting, no ground, no shadow", plus "floating, no stand, no base" for ships
  and buildings: TRELLIS builds a display stand or ground disc into the model.
- View: vehicles and buildings three-quarter from slightly above; characters front view in an
  A-pose, arms clear of the body, empty hands; creatures three-quarter side, legs apart; flying
  creatures **in flight**, wings spread flat (a perched flyer looks wrong in the air).
- Thick shapes over thin ones: solar panels, cables, membranes and translucency (glass jellyfish)
  come out broken or solid. Pick the concept with chunkier parts.
- If the game recolours per faction, paint one accent colour (teal/cyan) and a light neutral hull
  so a shader can swap it (see Starward's `src/heroes.js`).

### 2. Image to 3D
`comfy3d.py model --image <concept> --name <n>` → `<n>_1.glb` (~60k faces, 4K texture, 15-35 MB)
and the base-colour PNG. 3-25 minutes each on an 8 GB laptop GPU: big or busy shapes are slower,
and a hot laptop slows down; queue a batch and check back. `--seed` changes the shape.

### 3. Check and orient
`python scripts/render_views.py model.glb views.jpg` (front, 3/4, side, back). TRELLIS faces the
camera's front along +Z, but long ships and spires often come out at about 45° or sideways: find
the heading from a top-down point plot or the principal axis of the X/Z positions, and pass it as
`--forward` (+z, -z, +x, -x or degrees) below.

### 4. Static models: game_ready.mjs
`node scripts/game_ready.mjs raw.glb out.glb --tris 4000 --tex 1024 --forward +z`
(`npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp gl-matrix`).
Simplifies, turns the front to `--face` (-z default, three.js), centres, scales the longest side to
1, lifts dark paint (`--level 0.8`; TRELLIS often paints a white hull mid-grey, use 0.7 for
creatures), WebP textures, meshopt. Budgets that worked: small ship 3.6k tris, ~200-260 KB; large
ship 6-8k; capital ship 12k with `--tex 2048`, ~600 KB; station 10k, 2048, 0.5-0.9 MB; creature
5k, 1024, ~200-300 KB; character 4k.

### 5. Making it move: pick one

For Starward humanoids, continue with [starward-blender](../starward-blender/SKILL.md) after step 4. Preserve the optimized rest mesh and texture maps when baking crew rigs and movement clips.

- **The game already animates a joint rig** (procedural three.js characters made of Groups):
  `three/rigToJoints.js` `skinToJoints(root, geometry, material, {keep, absorb})`. Fit over the
  procedural body, one Bone per joint, weights blended at the seams, existing animation untouched.
  `keep` leaves a held gun alone; `absorb` keeps e.g. a species head and drops the model's own.
- **A skeleton with clips exists** (another character's GLB): `blender/rig_to_skeleton.py`. Moves
  bone heads to fit (never re-aims bones shared clips animate), distance weights, cloth/rigid/colour
  rules, exports every NLA track as a clip. See its docstring for the config.
- **Nothing exists**: `blender/auto_rig.py` with `"body"`: biped, quadruped, flyer, multileg
  (`"legs": 6|8`, `"tail"`), floater. It fits the skeleton to the mesh (hand tips, lowest points
  for feet, wing tips, tentacles), skins it, keys looping clips (idle, walk, run, fly, glide, swim,
  attack, hit, death by body plan) and exports one GLB. Then
  `game_ready.mjs rigged.glb out.glb --keep-geometry --tex 1024` (3-5 MB → ~300 KB with clips).
  Bones use `.L/.R` names (+X is the creature's left; it faces -Y in Blender).

### 6. Editing in Blender
`blender/edit_model.py` takes a list of steps: join, merge, remove_loose, keep_largest, decimate,
rotate, mirror_x, scale_to, floor, normals, shade (smooth/flat/auto), texture, delete_below (cut a
stand off), export (.glb .gltf .fbx .obj .blend). Anything else: write bpy against the same
scene through the MCP or headless. Ask before overwriting a user's .blend.

### 7. Check the motion
Render clip frames, don't trust the log: load the GLB in three.js, `AnimationMixer.setTime` at a
few times per clip, render a grid (headless Chrome with `--use-angle=swiftshader` works). Sample at
times that aren't multiples of the cycle (four frames of a two-flap clip all land on zero).

## Lessons from Starward
- Raw TRELLIS GLBs read as dark next to flat-shaded game art: level the texture, and drop metalness
  to ~0.35 when the game has no environment map.
- meshopt-quantized attributes must be read through `getComponent()`/`getX()`, not `.array`.
- Fit stations and buildings along the model's own longest axis (a ring's width, a spire's
  height), not the bounding box's largest side.
- Shared GLB geometry: mark it so the game's dispose code doesn't free it under other instances.
- Headless `bpy` loads Blender's default scene on the first operator; start from
  `read_factory_settings(use_empty=True)` and export with `use_active_scene=True`.
- Tell the user the download size: Starward's full set is ~11 MB; skip loading on low presets.
