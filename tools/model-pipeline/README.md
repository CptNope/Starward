# Model pipeline: ComfyUI → TRELLIS.2 → Blender → game

The tools that made Starward's ships, stations, creatures and characters. They work for any
game: a text idea becomes a concept picture, the picture becomes a textured 3D model, and the
model is shrunk, optionally rigged and animated, and compressed for the web.

This folder is also a Claude skill (`SKILL.md`, named `comfyui-3d-models`). Add it to Claude and
ask for a model in plain words; the skill drives the same scripts.

```
text prompt ──MOSS-Image──▶ concept.png ──TRELLIS.2──▶ raw.glb (60k faces, 4K texture)
   ──game_ready.mjs──▶ static model (2k-12k faces, WebP, meshopt)
   ──auto_rig.py / rig_to_skeleton.py──▶ rigged + animated ──game_ready.mjs --keep-geometry──▶ game GLB
   ──rigToJoints.js──▶ skinned at runtime onto a three.js joint rig (what Starward does)
```

## Dependencies

| What | Version | Get it |
|---|---|---|
| ComfyUI | 0.47 or newer (TRELLIS.2 and MOSS-Image are built in, no custom node packs) | [comfy.org/download](https://www.comfy.org/download) · [GitHub](https://github.com/comfyanonymous/ComfyUI) · [TRELLIS.2 guide](https://docs.comfy.org/tutorials/3d/trellis2) |
| GPU | NVIDIA with 8 GB VRAM or more (made on an RTX 3070 Ti laptop, 8 GB) | |
| Python | 3.10+ (standard library only for `comfy3d.py`; `numpy pillow trimesh` for `render_views.py`) | [python.org](https://www.python.org/downloads/) |
| Node.js | 18+ (22 used) for `game_ready.mjs` | [nodejs.org](https://nodejs.org/) |
| npm packages | `@gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp gl-matrix` (already in Starward's devDependencies) | [glTF-Transform](https://gltf-transform.dev/) · [meshoptimizer](https://github.com/zeux/meshoptimizer) · [sharp](https://sharp.pixelplumbing.com/) |
| Blender | 5.x, only for rigging, animation and edits | [blender.org/download](https://www.blender.org/download/) · or headless: `pip install bpy` ([PyPI](https://pypi.org/project/bpy/)) |
| three.js | r160+ for `rigToJoints.js` and `clip_sheet.js` | [threejs.org](https://threejs.org/) |

### Models (about 16 GB)

`python scripts/comfy3d.py download --models-dir <ComfyUI>/models` fetches all of them into the
right folders (resumable). Or download by hand:

| File | Folder | Size | Used for | Licence | Link |
|---|---|---|---|---|---|
| `moss_image_sft_int8_convrot.safetensors` | `diffusion_models` | 5.4 GB | concept | Apache-2.0 | [Comfy-Org/MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/diffusion_models/moss_image_sft_int8_convrot.safetensors) |
| `qwen3.5_9b_w4a8_gptq.safetensors` | `text_encoders` | | concept | Apache-2.0 | [Comfy-Org/MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/text_encoders/qwen3.5_9b_w4a8_gptq.safetensors) |
| `flux2-vae_small.safetensors` | `vae` | | concept | Apache-2.0 | [Comfy-Org/MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image/resolve/main/vae/flux2-vae_small.safetensors) |
| `trellis_2_int8_convrot.safetensors` | `diffusion_models` | 5.3 GB | 3D | MIT | [Comfy-Org/TRELLIS.2](https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/diffusion_models/trellis_2_int8_convrot.safetensors) |
| `trellis_2_shape_vae_bf16.safetensors` | `vae` | 1.1 GB | 3D | MIT | [Comfy-Org/TRELLIS.2](https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/vae/trellis_2_shape_vae_bf16.safetensors) |
| `trellis_2_texture_vae_bf16.safetensors` | `vae` | 0.95 GB | 3D | MIT | [Comfy-Org/TRELLIS.2](https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/vae/trellis_2_texture_vae_bf16.safetensors) |
| `dino_v3_L_naf_fp32.safetensors` | `clip_vision` | 1.2 GB | 3D | see repo | [Comfy-Org/Pixal3D](https://huggingface.co/Comfy-Org/Pixal3D/resolve/main/clip_vision/dino_v3_L_naf_fp32.safetensors) |
| `birefnet.safetensors` | `background_removal` | 0.44 GB | 3D | MIT | [Comfy-Org/BiRefNet](https://huggingface.co/Comfy-Org/BiRefNet/resolve/main/background_removal/birefnet.safetensors) |

Model sources: [OpenMOSS MOSS-Image](https://huggingface.co/OpenMOSS-Team/MOSS-Image-SFT),
[Microsoft TRELLIS.2](https://github.com/microsoft/TRELLIS.2). Check each model's licence before
shipping commercial work. The same list is in `workflows/models.json`.

## Files

| File | What it does |
|---|---|
| `workflows/concept_moss_image_api.json` | ComfyUI API workflow: prompt → 1024² concept (MOSS-Image SFT, 25 steps, er_sde, cfg 2.5, skip-layer guidance on layer 22) |
| `workflows/trellis2_image_to_3d_api.json` | ComfyUI API workflow: image → background removal (BiRefNet) → TRELLIS.2 shape (1024 upsample) → remesh 512 → decimate 60k → UV unwrap → texture bake 4096 → GLB. Tuned for 8 GB. Drag it into ComfyUI to see and edit the graph. |
| `scripts/comfy3d.py` | ComfyUI client: `check`, `download`, `concept`, `model`, `watch` (folder queue). Standard library only. |
| `comfy3d_queue/` | Optional ComfyUI add-on that runs the folder queue inside ComfyUI (for assistants that can write files on the PC but can't reach its port). Copy into `custom_nodes`. |
| `scripts/game_ready.mjs` | Simplify, orient, centre, level dark textures, WebP, meshopt. `--keep-geometry` for rigged models. Starward's copy is `scripts/game-ready-model.mjs`. |
| `scripts/render_views.py` | Five-view turntable of a GLB with numpy, no GPU. |
| `blender/auto_rig.py` | Build a skeleton fitted to the mesh (biped, quadruped, flyer, multileg, floater), skin it, key idle/walk/run/fly/swim/attack/hit/death clips, export a GLB. |
| `blender/rig_to_skeleton.py` | Fit a mesh onto an existing skeleton and reuse its clips. |
| `blender/edit_model.py` | Clean-up and edits as a list of steps (weld, decimate, rotate, scale, floor, cut a stand off, shade, shrink textures, export GLB/FBX/OBJ/blend). |
| `three/rigToJoints.js` | Skin a static model onto a procedural three.js joint rig (Starward's creatures and characters). |
| `three/clip_sheet.js` | Render a grid of animation frames from a rigged GLB to check clips. |

## Quick start

```sh
# on the PC running ComfyUI
python scripts/comfy3d.py check
python scripts/comfy3d.py concept --prompt "stylized 3D game asset of a rugged mining shuttle, three-quarter view from slightly above, whole ship in frame, plain light grey background" --name shuttle --count 4
python scripts/comfy3d.py model --image concepts/shuttle_2_1.png --name shuttle
python scripts/render_views.py raw3d/shuttle_1.glb views.jpg

# static model for the game
node scripts/game_ready.mjs raw3d/shuttle_1.glb shuttle.glb --tris 4000 --tex 1024

# or a creature that walks
blender -b -P blender/auto_rig.py -- beast.json        # {"mesh": ".../beast_1.glb", "out_glb": ".../beast_rigged.glb", "body": "quadruped", "height": 2, "faces": 6000, "texture": 1024}
node scripts/game_ready.mjs beast_rigged.glb beast.glb --keep-geometry --tex 1024
```

How Starward uses the results: [docs/MODELS.md](../../docs/MODELS.md).
