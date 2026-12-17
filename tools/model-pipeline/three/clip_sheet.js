// clip_sheet.js: render a grid of animation frames from a rigged GLB, to check clips without a GPU.
// Bundle: npm i three esbuild && npx esbuild clip_sheet.js --bundle --format=iife --outfile=clip_sheet.bundle.js
// Page: <script src="clip_sheet.bundle.js"></script>, served next to the GLB; open
//   clip_sheet.html?f=model.glb&clips=walk,attack&n=6&az=1.2   (n frames per clip, az camera angle)
// Headless: chrome --use-angle=swiftshader; the page sets document.title to 'done ...' when drawn.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const q = new URLSearchParams(location.search);
const file = q.get('f'), clips = (q.get('clips') || '').split(',').filter(Boolean), n = +(q.get('n') || 4), az = +(q.get('az') || 0.7);
const cw = 260, ch = 260;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.appendChild(r.domElement);
r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b2230);
sc.add(new THREE.HemisphereLight(0xbcd0ff, 0x30281e, 1.4)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 4, 3); sc.add(dl);
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(file).then((g) => {
  const root = g.scene; sc.add(root);
  const mixer = new THREE.AnimationMixer(root);
  const list = clips.length ? clips : g.animations.map(a => a.name);
  r.setSize(cw * n, ch * list.length);
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
  const cam = new THREE.PerspectiveCamera(35, cw / ch, 0.01, 100);
  cam.position.set(c.x + Math.sin(az) * size * 1.5, c.y + size * 0.45, c.z + Math.cos(az) * size * 1.5); cam.lookAt(c);
  list.forEach((name, row) => {
    const clip = g.animations.find(a => a.name === name); if (!clip) return;
    for (let i = 0; i < n; i++) {
      mixer.stopAllAction(); const act = mixer.clipAction(clip); act.reset().play(); mixer.setTime(clip.duration * i / n);
      root.updateMatrixWorld(true);
      const x = i * cw, y = (list.length - 1 - row) * ch; r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); r.render(sc, cam);
    }
  });
  document.title = 'done ' + list.join(',');
}).catch(e => { console.error(e); document.title = 'done error ' + e.message; });
