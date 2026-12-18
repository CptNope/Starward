---
name: starward-blender
description: Rig Starward humanoid GLBs, edit Blender skin weights, locomotion, combat, death and living crew actions, bake game-ready character files and verify them in Three.js. Use for crew, player or NPC animation work on the Starward repository.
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

The exporter writes upper-body rotations only for grip, recoil, reload and bash. Hit supplies relative spine and head rotation. Falls use full-body rotations and pelvis translation, including a floor correction sampled from the skinned mesh. Inspect heel contact and rigid pack clearance in both directions. After editing a fall manually, check the final height again before sampling. Keep Down distinct from terminal deaths for companion rescue. A full bake includes 33 actions per role.

From the repository root, run `node tools/starward-blender/scripts/preview.mjs dist/combat-preview.html` with dist present. Open that self-contained file and scrub the combat clips. The preview reads the shipped GLBs from models and uses a plain weapon. Check the actual equipped weapon, reload timer and first-person camera in the game as well.

## Living crew

[living.py](scripts/living.py) defines the nine looping crew actions. Sit, Eat, Drink and Sleep drive the full body. Console, Repair, Inspect, Talk and Listen override the upper body. The slow loops are keyed at 30 fps in Blender and exported at every third frame. Keep the interval count divisible by three. Check both endpoints after editing.

- Sit, Eat and Drink should agree at the lap. Keep the hand sockets aligned with the props in src/crew-poses.js. The tablet goes on the left wrist and the cup, food and tool on the right.
- For Sleep, inspect the evaluated skinned mesh from the side, including coat, heels and pack. The builder fits it to a flat mattress. Test short and stacked berths with the runtime height and clearance adjustments in src/watch.js and src/cabin-bays.js.
- For dialogue, inspect both Talk and Listen from the front. Verify a reply restarts the gesture without advancing the ship or base worker’s path.

Run `node tools/starward-blender/scripts/preview.mjs --crew dist/crew-preview.html` for the unarmed viewer with props. Run `python tests/living-test.py` on the served game to check the real furniture, prop transitions, dialogue and pause behavior.

## Review in game

Copy only the reviewed GLBs into models, then run `node tests/motion.mjs`. Rebuild the game and serve dist on port 8766. Run `python tests/motion-test.py`, `python tests/combat-test.py` and `python tests/crew-test.py` with Playwright. Set CHROME_PATH for a local Chrome install and MOTION_SHOTS for a gameplay capture. Inspect moving models from the front and side, including transitions, a wall stop, a raised weapon and an unarmed crew task. Verify Low and failed downloads retain procedural characters. Keep names for both wrists, spine, weapon and muzzle attachments stable. Avoid putting the static optimizer after the rig bake as it can discard the skeleton.
