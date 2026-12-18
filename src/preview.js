import * as THREE from 'three';
import { playerHull } from './ships.js';
import { retire, syncHull } from './loadout.js';
import { finish } from './career.js';

// Render only on edits, using the game's renderer. A draft never enters the
// save, affects a shared material or changes the camera used to walk the deck.
export function preview(game, canvas, draft, cabin, angle) {
  const mode = game.mode, player = game.player, renderer = game.renderer;
  const camera = new THREE.PerspectiveCamera(cabin ? 73 : 36, canvas.width / canvas.height, 0.05, 250);
  let scene = mode.scene, ship;
  if (cabin) {
    camera.position.set(0.35, 2.18, -4.35);
    camera.lookAt(0, 1.83, 1);
  } else {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c192a);
    scene.add(new THREE.HemisphereLight(0xf3fcff, 0x7ca0d9, 1.84));
    const key = new THREE.DirectionalLight(0xffefd9, 2.65);
    key.position.set(4, 5, -3); scene.add(key);
    const rim = new THREE.DirectionalLight(0x85cfff, 3.4);
    rim.position.set(-4, 1, 4); scene.add(rim);
    ship = playerHull(player, 1, draft);
    syncHull(ship, player, draft);
    for (const flare of ship.userData.engines) flare.visible = false;
    scene.add(ship);
    const box = ship.userData.hullBounds, center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const distance = Math.max(size.x, size.z, size.y * 1.45) * 1.71;
    camera.position.set(Math.sin(angle), 0.69, -Math.cos(angle)).normalize().multiplyScalar(distance).add(center);
    camera.lookAt(center);
  }
  // Give cached GLBs a chance to attach before drawing.
  requestAnimationFrame(() => {
    if (!canvas.isConnected || game.mode !== mode) { if (ship) retire(ship); return; }
    const w = canvas.width, h = canvas.height;
    const target = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace });
    const previous = renderer.getRenderTarget(), visible = mode.pmesh.visible;
    try {
      if (cabin) { mode.pmesh.visible = false; mode.env.setLighting(draft); }
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), w, h), 0, 0);
    } finally {
      renderer.setRenderTarget(previous);
      target.dispose();
      if (ship) retire(ship);
      if (cabin) { mode.pmesh.visible = visible; mode.env.setLighting(finish(player)); }
    }
  });
}
