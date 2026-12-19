import * as THREE from 'three';
import { DAMAGE_TYPES, HULL_CLASSES, TIERS } from './data.js';
import { bake, disposeTree, mat } from './models.js';
import { link, mount as pivot, sample } from './machinery.js';
import { fixture, beam } from './helm.js';
import { placement } from './kit.js';
import { signs } from './deck-art.js';
import { playerHull } from './ships.js';
import { finish } from './career.js';
import { dressArmor } from './armor.js';
import { syncHelmet } from './headgear.js';
import { Q } from './quality.js';

const ink = 0x162235, alloy = 0x83919e;
// Keep pale trim below the bloom threshold, particularly on the view model.
const grade = item => new THREE.Color(TIERS[item.tier].color).multiplyScalar(0.48).getHex();
const energy = item => DAMAGE_TYPES[item.weapon?.dtype]?.color ?? grade(item);
const key = item => item ? [item.id, item.tier, item.base, item.weapon?.dtype].join('/') : '-';
export const gearKey = p => [p.ship.cls, Q.lambert, ...Object.entries(p.equip).map(([slot, item]) => slot + ':' + key(item))].join('|');

export function retire(root) {
  root.traverse(o => { if (o.isGroup) o.userData.retired = true; });
  root.removeFromParent();
  disposeTree(root);
}

function group(parent, name, x = 0, y = 0, z = 0) {
  const root = new THREE.Group();
  root.name = name; root.position.set(x, y, z); parent.add(root);
  return root;
}

// A fixed socket plus a modular sight, barrel shroud and illuminated tier marks.
// Local forward is -Z. The same assembly fits hands, wall cradles and hull mounts.
export function weapon(parent, item, personal = false) {
  const root = group(parent, item.base + ' · ' + TIERS[item.tier].name);
  const compact = ['Sidearm', 'SMG'].includes(item.base);
  const long = ['Railgun', 'Longrifle', 'Plasma Lance'].includes(item.base);
  const wide = item.weapon.count > 1 || item.weapon.aoe > 0;
  const h = personal ? 0.35 : 0.265, w = personal ? (wide ? 0.19 : 0.135) : (wide ? 0.49 : 0.4);
  const length = compact ? 0.66 : long ? 1.14 : 0.96;
  const tint = grade(item), glow = energy(item);
  fixture(root, personal ? 'carbine' : 'cannon', placement(0, -h * (personal ? 0.67 : 0.5), 0, length, h, w, Math.PI / 2));
  const details = group(root, 'Upgrade trim');
  const top = h * (personal ? 0.32 : 0.5);
  beam(details, ink, 0, top - 0.034, 0.055, w * 0.68, 0.105, 0.44);
  beam(details, alloy, 0, top + 0.016, 0.055, w * 0.84, 0.019, 0.44);
  beam(details, tint, 0, top + 0.028, 0.06, w * 0.31, 0.018, 0.34, 0, true);
  for (const s of [-1, 1]) {
    beam(details, ink, s * w * 0.46, 0.017, 0.04, 0.045, 0.116, 0.44);
    for (let i = 0; i <= item.tier; i++)
      beam(details, tint, s * (w * 0.46 + 0.025), 0.021, 0.21 - i * 0.056, 0.014, 0.08, 0.028, 0, true);
  }
  if (long || item.tier >= 2) {
    beam(details, alloy, 0, top + 0.074, 0.135, 0.108, 0.09, long ? 0.31 : 0.155);
    beam(details, glow, 0, top + 0.075, long ? 0.293 : 0.216, 0.075, 0.045, 0.018, 0, true);
  }
  const tube = (x, r, d, z, color, lit) => {
    const geo = new THREE.CylinderGeometry(r, r, d, 10).rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat(color, lit ? { emissive: color, ei: 1.25 } : {}));
    mesh.position.set(x, 0, z); details.add(mesh);
  };
  const end = -length / 2, radius = w * (personal ? 0.42 : 0.197) + item.tier * 0.003;
  for (const x of personal ? [0] : [-w * 0.25, w * 0.25]) {
    tube(x, radius, 0.165, end + 0.035, ink);
    tube(x, radius * 1.1, 0.045, end - 0.045, alloy);
    tube(x, radius * 0.79, 0.012, end - 0.071, glow, true);
    for (let i = 0; i < Math.floor((item.tier + 1) / 2); i++)
      tube(x, radius * 1.1, 0.024, end + i * 0.055, tint, true);
  }
  bake(details);
  if (personal) root.userData.tip=end-.077;
  return root;
}

// Both rigs retain the same muzzle object through equipment swaps and
// late skeleton loads. Measure the bore in the mounted weapon's frame.
function alignMuzzle(root,socket) {
  root.updateMatrix();
  socket.position.set(0,0,root.userData.tip).applyMatrix4(root.matrix);
}

export function heldWeapon(body,item) {
  const hand=weapon(body.gun,item,true);
  hand.rotation.x=-Math.PI/2;
  hand.position.set(0,-.19,-.035);
  alignMuzzle(hand,body.muzzle);
  return hand;
}

// Fit a gloved grip and sleeve to the view model. Short barrels and stocks
// can end well inside the frame, especially at wide aspect ratios.
function grip(view, weapon, item) {
  const wrist = group(view, 'Glove');
  const x = 0.056, z = ['Sidearm', 'SMG'].includes(weapon.base) ? 0.12 : 0.18;
  beam(wrist, ink, x, -0.141, z, 0.17, 0.166, 0.166, 0.17);
  for (let i = 0; i < 3; i++)
    beam(wrist, 0x36465b, -0.012, -0.103 - i * 0.045, z - 0.045, 0.135, 0.041, 0.079, 0.16);
  beam(wrist, 0x415674, 0.128, -0.117, z - 0.078, 0.067, 0.078, 0.158, -0.35);
  const cuff = group(wrist, 'Cuff', x + 0.045, -0.206, z + 0.073);
  cuff.rotation.set(0.58, 0.49, 0);
  beam(cuff, 0x25435e, 0, 0, 0.23, 0.21, 0.21, 0.36);
  beam(cuff, ink, 0, 0, 0.073, 0.233, 0.233, 0.088);
  beam(cuff, alloy, 0, 0, 0.12, 0.221, 0.221, 0.018);
  if (item) beam(cuff, grade(item), 0, 0.118, 0.073, 0.131, 0.012, 0.037, 0, true);
  bake(wrist);
  if (!item) return;
  const geometry=new THREE.BoxGeometry(.222,.219,.224);
  const slots=new Float32Array(geometry.attributes.position.count);
  geometry.setAttribute('panel',new THREE.Float32BufferAttribute(slots.fill(2),1));
  const shell=new THREE.Mesh(geometry,mat(alloy));
  shell.name='Suit cuff';
  shell.position.set(0,0,.264);
  cuff.add(shell);
  return shell;
}

// Both display cradles fit within 2.8 x 2.45. The item and its empty socket
// share one transform so removing equipment never leaves a floating label.
export function equipmentRack(parent, p, { id, x, z, yaw }) {
  const rack = group(parent, 'rack-' + id, x, 0, z);
  rack.rotation.y = yaw;
  const housing = group(rack, 'Socket rails');
  beam(housing, ink, 0, 1.72, -0.16, 2.75, 2.45, 0.18);
  const guns = id === 'guns';
  const slots = guns ? Array.from({ length: HULL_CLASSES.find(h => h.id === p.ship.cls).slots }, (_, i) => 'weapon' + (i + 1))
    : ['reactor', 'engine', 'shield', 'plating'];
  const rows = guns ? [...slots, 'missile'] : slots;
  rows.forEach((slot, i) => {
    const spacing = rows.length === 5 ? 0.47 : 0.57;
    const item = p.equip[slot], y = 1.74 + ((rows.length - 1) / 2 - i) * spacing;
    beam(housing, alloy, 0, y - 0.235, 0, 2.62, 0.035, 0.34);
    const tier = item ? TIERS[item.tier] : null;
    const name = slot.replace('weapon', 'Gun ');
    const caption = name + '  /  ' + (item ? tier.name : 'empty');
    signs(rack, caption, new THREE.Vector3(0.66, y, 0.08), 0, 1.28, 0.27, tier?.color || '#6a8699');
    if (!item) return;
    beam(housing, grade(item), 0.65, y - 0.172, 0.11, 1.2, 0.025, 0.045, 0, true);
    if (item.kind === 'sweapon') {
      const model = weapon(rack, item); model.position.set(-0.66, y, 0.18); model.rotation.y = Math.PI / 2;
    } else {
      const cell = fixture(rack, 'capacitor', placement(0, 0, 0, 0.38, 0.96, 0.35));
      cell.rotation.z = -Math.PI / 2; cell.position.set(-1.1, y, 0.1);
      for (let j = 0; j <= item.tier; j++)
        beam(housing, grade(item), -1.02 + j * 0.12, y, 0.295, 0.044, 0.24, 0.02, 0, true);
    }
  });
  bake(housing);
}

// Build once per equip, swap or tier change. Leave the animation rig and the
// two existing projectile anchors intact, even while a detailed mesh decodes.
export function syncPersonal(mode) {
  const p = mode.game.player, body = mode.pmesh.userData;
  const current = mode.ps.weapons[mode.wIdx];
  const token = [key(current), key(p.pequip.suit), key(p.pequip.shieldgen), key(p.pequip.implant), p.look?.badge, p.look?.finish, Q.lambert].join('|');
  if (mode.equipmentKey === token) return;
  mode.equipmentKey = token;
  syncHelmet(mode.pmesh,mode.env?.home ? null : p.pequip.suit);
  for (const o of mode.worn || []) retire(o);
  mode.worn = [];
  let cuff;
  if (current && body.gun) {
    const hand = heldWeapon(body,current);
    const view = weapon(mode.viewGun, current, true);
    view.position.set(0, -0.022, -0.035);
    view.scale.setScalar(0.84);
    alignMuzzle(view,mode.viewGun.userData.muzzle);
    cuff=grip(view, current, p.pequip.suit);
    mode.worn.push(hand, view);
  }
  dressArmor(mode.pmesh,{gear:p.pequip,look:p.look,universe:mode.game.U,cuff,
    hp:mode.me ? mode.me.hp/mode.ps.hpMax : p.hp});
}

// Move the visual carriage only. Damage and projectile origins are unchanged.
export function recoil(mesh,dt) {
  for (const gun of mesh.userData.guns || []) {
    if (gun.elapsed>=.2) continue;
    gun.elapsed=Math.min(.2,gun.elapsed+dt);
    sample(gun.slide,gun.elapsed/.2);
  }
}

// Use the hull's local bounds before engine flares and accessories are added.
// A saddle crosses the spine under the outer guns on narrow hulls.
export function syncHull(mesh, player, style = finish(player)) {
  // Preserve object identity, flight transforms and the parked engine state.
  if (mesh.userData.paint !== style.body + '/' + style.trim) {
    const replacement = playerHull(player, mesh.userData.size, style);
    replacement.userData.engines[0].material.opacity = mesh.userData.engines[0].material.opacity;
    for (const child of [...mesh.children]) retire(child);
    mesh.add(...replacement.children);
    mesh.userData = replacement.userData;
  }
  const token = gearKey(player);
  const data = mesh.userData;
  if (data.equipmentKey === token) return;
  data.equipmentKey = token;
  const prior = mesh.getObjectByName('External equipment');
  if (prior) retire(prior);
  const root = group(data.parking?.hull || mesh, 'External equipment');
  data.guns = [];
  const trim = group(root, 'Mounts');
  const bounds = data.hullBounds, size = bounds.getSize(new THREE.Vector3());
  const unit = size.z / 10;
  const cx = bounds.getCenter(new THREE.Vector3());
  root.position.copy(cx);
  root.scale.setScalar(unit);
  const top = size.y * 0.5 / unit, width = size.x / unit;
  const slots = HULL_CLASSES.find(h => h.id === data.cls).slots;
  const equip = player.equip;
  for (let i = 0; i < slots; i++) {
    const item = equip['weapon' + (i + 1)];
    if (!item) continue;
    const side = i % 2 ? 1 : -1;
    const x = slots === 1 ? 0 : side * (i < 2 ? Math.min(width * 0.29, 1.75) : 0.51);
    const z = i < 2 ? -1.02 : 0.58;
    const y = top * (i < 2 ? 0.51 : 0.88);
    const slide = link(pivot(root,x,y+.21,z),'Kick');
    data.guns.push({slide,elapsed:.2});
    const mount = weapon(slide, item);
    mount.scale.set(1.72, 2, 2.13);
    beam(trim, alloy, x * 0.5, y * 0.43, z + 0.29, Math.abs(x) + 0.42, 0.18, 0.66);
    beam(trim, ink, x, y * 0.63, z + 0.29, 0.42, y * 0.78, 0.68);
  }
  for (const s of [-1, 1]) {
    const x = s * Math.min(width * 0.19, 1.25);
    if (equip.plating) {
      const item = equip.plating;
      for (let i = 0; i <= item.tier; i++) {
        const z = 0.91 + 0.32 * i;
        beam(trim, alloy, x, top * 0.56, z, 1.14, 0.32, 0.31, -s * 0.27);
        beam(trim, grade(item), x, top * 0.56 + 0.18, z, 0.86, 0.04, 0.075, -s * 0.27, true);
      }
    }
    if (equip.engine) {
      const item = equip.engine;
      const drive = group(root, 'Engine ' + item.tier, x * 0.65, top * 0.41, 3.72);
      const cell = fixture(drive, 'capacitor', placement(0, 0, 0, 0.66, 1.75, 0.66));
      cell.rotation.x = Math.PI / 2; cell.position.z = -0.98;
      beam(trim, ink, x * 0.65, top * 0.22, 3.26, 0.74, top * 0.46, 1.39);
      for (let i = 0; i <= item.tier; i++)
        beam(trim, grade(item), x * 0.65, top * 0.41 + 0.34, 4.26 - i * 0.15, 0.39, 0.06, 0.073, 0, true);
    }
  }
  for (const [i, id] of ['missile', 'reactor', 'shield'].entries()) {
    const item = equip[id];
    if (!item) continue;
    const z = 1.24 + i * 0.76, y = top * (i === 1 ? 0.86 : 0.75);
    beam(trim, ink, 0, y / 2, z, 0.88, y, 0.72);
    beam(trim, alloy, 0, y, z, 0.94, 0.1, 0.69);
    const n = 1 + item.tier, tint = grade(item);
    if (id === 'missile') {
      for (let j = 0; j < n; j++) {
        const x = (j - (n - 1) / 2) * 0.125;
        beam(trim, ink, x, y + 0.1, z, 0.115, 0.15, 0.7);
        beam(trim, tint, x, y + 0.18, z - 0.19, 0.09, 0.04, 0.23, 0, true);
      }
    } else if (id === 'reactor') {
      for (let j = 0; j < n; j++)
        beam(trim, tint, 0, y + 0.08, z + (j - (n - 1) / 2) * 0.09, 0.64, 0.08, 0.05, 0, true);
    } else {
      for (const s of [-1, 1]) {
        beam(trim, ink, s * 0.27, y + 0.09, z, 0.22, 0.28, 0.62, -s * 0.4);
        beam(trim, tint, s * 0.33, y + 0.22, z, 0.13, 0.055, 0.12 + n * 0.07, -s * 0.4, true);
      }
    }
  }
  bake(trim);
}
