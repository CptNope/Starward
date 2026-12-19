---
name: starward-blender
description: Rig Starward humanoid and wildlife GLBs, edit Blender skin weights, locomotion, combat, death, living crew and terrain-aware climbing actions, bake game-ready character files and verify them in Three.js. Use for ship machinery, landing gear, ramps, helm controls, wildlife, crew, player or NPC animation work on the Starward repository.
---

# Starward Blender

Work from the repository root with Node 24, npm ci dependencies and Blender 4.2 LTS. Set BLENDER to the executable path if it isn't on PATH. Use a separate headless process. The scene builder resets Blender to factory settings within that process.

## Choose a source

- For existing roles, use the compressed A-pose mesh in models/manifest.json. The builder reads its rest vertices and preserves UV order, material maps and normals.
- For new concepts, follow [the ComfyUI pipeline](../model-pipeline/SKILL.md) through the static GLB step first. Use one upright, centered Y-up mesh facing −Z with separate legs and empty hands in an A-pose. Add one file for its role to the character manifest, a measured profile in [rig.py](scripts/rig.py) and a runtime role mapping. Other body plans need different joints and gaits.
- If an edited .blend already exists, keep the original and stage a copy under the role name. Use the action sampling command below to preserve edits. A fresh build regenerates weights and actions from the scripts.

## Fit and bake

Use [build.mjs](scripts/build.mjs) with a fresh stage outside models. Omit the role arguments for all roles.

```sh
node tools/starward-blender/scripts/build.mjs dist/crew-pass engineer captain
```

Inspect the staged .blend in Blender. Enable overlays and select Crew in Pose Mode. Scrub Walk at frames 1, 6, 12 and 17. The duplicate end key is outside the loop. Check the other actions in the Action Editor. Pay attention to cuffs, coat seams, rigid packs, knees and the soles. The standardized height is 2.3 units before the species scale. The script maps game coordinates to Blender as (−x, z, y).

- For repeatable fitting changes, adjust PROFILES, skin or motion in rig.py and rebuild in a fresh stage. Keep stride distances consistent with src/motion.js.
- For hand edits, retain object names, rest axes, mesh topology, action names and timing. Normalize weights to four influences or fewer. Sampling reads vertex groups, rotations and hips translation. It ignores mesh edits, scale, other joint translations and rest changes. Keep edited source files with the deliverable if the scripts cannot reproduce them.
- To resample a staged engineer.blend in PowerShell, run the following. The command rewrites the staging intermediates and staged GLB.

```powershell
$env:SAMPLE_BLEND = '1'
try { node tools/starward-blender/scripts/build.mjs dist/crew-pass engineer }
finally { Remove-Item Env:SAMPLE_BLEND }
```

## Combat and falls

[combat.py](scripts/combat.py) solves the elbows and wrists using each role’s A-pose lengths. It defines three Aim and three Fire actions, ReloadMag, ReloadCell, Bash, Hit, DeathFront, DeathBack and Down. The 30 fps timelines start at frame 1. Bash makes contact at frame 9. Keep that contact aligned with bashImpact in src/combat.js.

The exporter writes upper-body rotations only for grip, recoil, reload and bash. Hit supplies relative spine and head rotation. Falls use full-body rotations and pelvis translation, including a floor correction sampled from the skinned mesh. Inspect heel contact and rigid pack clearance in both directions. After editing a fall manually, check the final height again before sampling. Keep Down distinct from terminal deaths for companion rescue. A full bake includes 34 actions per role.

From the repository root, run `node tools/starward-blender/scripts/preview.mjs dist/combat-preview.html` with dist present. Open that self-contained file and scrub the combat clips. The preview reads the shipped GLBs from models and uses a plain weapon. Check the actual equipped weapon, reload timer and first-person camera in the game as well.

## Living crew

[living.py](scripts/living.py) defines the nine looping crew actions. Sit, Eat, Drink and Sleep drive the full body. Console, Repair, Inspect, Talk and Listen override the upper body. The slow loops are keyed at 30 fps in Blender and exported at every third frame. Keep the interval count divisible by three. Check both endpoints after editing.

- Sit, Eat and Drink should agree at the lap. Keep the hand sockets aligned with the props in src/crew-poses.js. The tablet goes on the left wrist and the cup, food and tool on the right.
- For Sleep, inspect the evaluated skinned mesh from the side, including coat, heels and pack. The builder fits it to a flat mattress. Test short and stacked berths with the runtime height and clearance adjustments in src/watch.js and src/cabin-bays.js.
- For dialogue, inspect both Talk and Listen from the front. Verify a reply restarts the gesture without advancing the ship or base worker’s path.

Run `node tools/starward-blender/scripts/preview.mjs --crew dist/crew-preview.html` for the unarmed viewer with props. Run `python tests/living-test.py` on the served game to check the real furniture, prop transitions, dialogue and pause behavior.

### Conversation close-ups

Build an offline check with `node tools/starward-blender/scripts/dialogue-preview.mjs dist/dialogue.html`. Use the line selector to compare expressions. Review the neck at 1.87 in the rest pose and keep the crown clear of the camera through Talk and Listen. The game attaches an expressive head to a separate portrait instance and fits the collar to the spine. Recheck the cut in [portrait-face.js](../../src/portrait-face.js) when changing suit topology. Rebuild the mouth cues after recording changes using the [dialogue instructions](../../docs/DEVELOPMENT.md#dialogue-animation).

### Heads and helmets

[heads.py](scripts/heads.py) builds the face grids and the right half of each helmet fitting. Use a fresh stage for generation. To edit, copy [heads.blend](assets/heads.blend) into that stage, work in Edit Mode, save the copy and use the second command. Keep the grid indices, object names, triangular fittings and material slots intact. The exporter reads local coordinates and mirrors the positive game X half. Game coordinates map to Blender as (−x, z, y).

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/heads.py -- dist/heads
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/heads.py -- dist/heads --sample
```

Copy reviewed heads-data.js into src. Keep the scene and sampled data together. The [ComfyUI shell](../../docs/MODELS.md#faces-and-field-helmets) fits the two-unit local frame in src/headgear.js. Rebuild the dialogue preview above, try each suit and turn it around. Check the cheeks, brows, hairline and mouth on human and alien speakers. Run `node tests/appearance.mjs` and `python tests/appearance-test.py` on the rebuilt game served on port 8766.

### Field armor

Use [armor.py](scripts/armor.py) with a fresh stage. To edit [armor.blend](assets/armor.blend), copy it into the stage, edit in Edit Mode and run the second command. Keep the Base and family object names, material slot order and local axes. The generator displays right-side sections next to the torso. Runtime mirrors the limbs. The source uses Blender coordinates (−x, z, y) and exports joint-local millimeters. Keep faces convex.

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/armor.py -- dist/armor
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/armor.py -- dist/armor --sample
```

Copy armor-data.js to src and keep the matching editable scene. Use [the studio](../../docs/MODELS.md#field-armor-and-equipment-packs) to check the cuffs, shoulders, pack mounts and boot soles. Run `node tests/armor.mjs` and the served game's `python tests/appearance-test.py`, `python tests/cabin-test.py` and `python tests/crew-test.py` to check upgrades, late rig attachment, shield damage and healing.

### Faction armor

Generate the faction and commander fittings in a fresh stage with the first command. To adjust the existing [regalia.blend](assets/regalia.blend), copy it to the stage, edit the local mesh in Edit Mode and use the second command. Preserve the object names and slot order. The shoulder is mirrored in the game. Both halves of the chest are authored in Blender.

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/armor.py -- dist/regalia --regalia
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/armor.py -- dist/regalia --regalia --sample
```

Keep the reviewed scene and src/regalia-data.js together. Rebuild the [offline viewer](../../docs/MODELS.md#faction-armor-and-command-lance) and inspect shoulders, badge clearance, muzzle alignment and the split standard during reload. Run `node tests/opposition.mjs` and, with the game served on port 8766, `python tests/opposition-test.py`.

## Wildlife

Use the creatures section of models/manifest.json. Start with a fresh stage. Omit the creature names to build all seven.

```sh
node tools/starward-blender/scripts/build.mjs --wildlife dist/fauna-pass crawler flyer
```

[Wildlife.py](scripts/wildlife.py) fits joints to each mesh in its normalized rest pose. Measure x and z as fractions of half the width and depth, and y as a fraction of the full height. Edit layout and the skin masks together if the silhouette changes. Inspect the Wildlife armature in Pose Mode, especially stingers, wing membranes, toes, tentacles and weight transitions across seams.

- Keep the body root and the animation names. The sampler reads body translation and joint rotations. To resample hand edits, set SAMPLE_BLEND as in the engineer example and use the same wildlife command and stage.
- Attack starts at frame 1 and makes contact on frame 13 at 30 fps. Keep the one-second duration and contact aligned with src/wildlife.js. Check the tell and recovery from the player's side.
- Match both ends of Idle, Walk, Hunt and Feed. The golem uses Guard in place of Feed. The flyer also has Glide. Check the end of Death on a flat floor and the clearance under a diving flyer. Manual edits need a new contact check.

Copy the reviewed GLBs to models. Run `node tests/wildlife.mjs` and `node tools/starward-blender/scripts/preview.mjs --wildlife dist/wildlife.html`. Open the local viewer and scrub each action. Rebuild the game, serve dist on port 8766 and run `python tests/wildlife-test.py` with Chrome and Playwright.

## Terrain contacts

[traversal.py](scripts/traversal.py) keys Mantle from frame 1 to 37 at 30 fps. Keep the character in place. The game supplies vertical travel and movement over the rim in src/climb.js. Keep the hip, knee, boot, shoulder, elbow and wrist names intact. The two-bone solver in src/contacts.js reads their rest lengths after applying the clip.

- Build the humanoid rigs in a fresh stage. Check the crouch, torso lean, staggered knee lift and recovery in the Action Editor. Preserve the full-body tracks. This action plays once.
- Review the exported GLBs with `node tools/starward-blender/scripts/preview.mjs --terrain dist/terrain.html`. Inspect both palms from frames 8 through 16, leg clearance around frame 19 and lead boot contact near frame 26. Check the side view and orbit around the backpack. The viewer also samples uphill, downhill and cross-slope movement and three falls.
- Run `node tests/contacts.mjs` and `node tests/motion.mjs`. Serve the rebuilt game and run `python tests/contacts-test.py`. Verify that stepping off returns to ground movement, a normal jump still works, and the weapon returns after climbing. Keep platform collisions, input and duration identical across presets.

## Ship machinery

Use [machinery.py](scripts/machinery.py) for rigid moving parts. It creates a separate editable scene with named objects, reopens it and samples their local transforms. Use a fresh staging folder. The following PowerShell commands run from the repository root.

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/machinery.py -- dist/mechanisms
```

For hand edits, copy the [shipped project](assets/machinery.blend) to a separate stage or inspect the freshly generated machinery.blend there. Frame 1 is stowed and frame 31 is deployed. The gear and ramp each have their own timeline mapped to part of the touchdown in src/undercarriage.js. The stick and roll indicator centre on frame 16. The rotor turns once. Select a link and scrub its Action Editor keys. For hand edits, keep the object names, origins, local axes, parent relationships, convex faces, unit scales and palette slots. Edit location and rotation keys. To resample without replacing the blend, append `--sample` after the stage path.

Copy the reviewed machinery-data.js from the stage to src. It contains the indexed geometry and 31 transform samples per link. Keep the fully deployed shoe, ramp and hinge dimensions synchronized with the ground sampler. Run the following checks.

```sh
node tests/machinery.mjs
node tools/starward-blender/scripts/preview.mjs --machinery dist/machinery.html
```

Inspect Landing, Launch, Struts, Ramp and Helm in the viewer. Check the stern and both sides. Rebuild and serve dist on port 8766. Run `python tests/machinery-test.py`, `python tests/helm-test.py` and `python tests/cabin-test.py` in Chrome with Playwright. Confirm repainting leaves one landing assembly and weapons return to their rest positions after firing.

## Loot containers

Use the rigid assembly workflow with `--caches` to generate a field case and a relic vault. Use a fresh stage or put a copy of [caches.blend](assets/caches.blend) there and append `--sample` to resample hand edits.

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/machinery.py -- dist/loot --caches
```

Frame 1 is closed. Frame 31 is open. Preserve the hinge, base origins and palette shared with machinery. Keep Case and Reliquary stationary. Scrub Lid, WestSeal and EastSeal to check travel and tray clearance. Copy the reviewed caches-data.js to src and keep the matching source scene under assets. Run `node tests/caches.mjs` and the served game’s `python tests/surface-test.py` before shipping.

## Planetary landmarks

[landmarks.py](scripts/landmarks.py) builds all eight static meshes in one scene. Use a fresh stage for regeneration. To export hand edits, first copy [landmarks.blend](assets/landmarks.blend) into that stage, edit the copy and append `--sample` to the command.

```powershell
& $env:BLENDER -b --factory-startup --python-exit-code 1 -P tools/starward-blender/scripts/landmarks.py -- dist/landmark-stage
```

Keep one mesh per biome ID. The exporter samples mesh-local vertices, ignores object transforms and reads six-digit hex material names. Prefix luminous slots with `!`. Apply modifiers before sampling and preserve the buried base, the 4.2 m solid footprint and overhead clearance. Copy the reviewed landforms.js to src and the matching .blend to assets. Rebuild and run `python tests/surface-test.py` on the served game. Set SURFACE_SHOTS to inspect scale, contact and illumination.

## Review in game

Copy only the reviewed GLBs into models, then run `node tests/motion.mjs`. Rebuild the game and serve dist on port 8766. Run `python tests/motion-test.py`, `python tests/combat-test.py` and `python tests/crew-test.py` with Playwright. Set CHROME_PATH for a local Chrome install and MOTION_SHOTS for a gameplay capture. Inspect moving models from the front and side, including transitions, a wall stop, a raised weapon and an unarmed crew task. Verify Low and failed downloads retain procedural characters. Keep names for both wrists, spine, weapon and muzzle attachments stable. Avoid putting the static optimizer after the rig bake as it can discard the skeleton.
