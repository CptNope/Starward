import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { telemetry } from '../src/helm.js';
import { cabinBlock } from '../src/cabin.js';

const player = {
  alive: true, pos: new Vector3(10, 0, 0), vel: new Vector3(3, 0, 4),
  hull: 80, shield: 20, energy: 125, throttle: 0.35, missiles: 4,
  st: { hullMax: 100, shieldMax: 80, energyMax: 250 },
};
const mode = {
  kind: 'space', player, planets: [
    { pos: new Vector3(50, 0, 0), radius: 10, data: { name: 'Luna', biome: 'ice' } },
    { pos: new Vector3(100, 0, 0), radius: 75, data: { name: 'Nacre', biome: 'ocean' } },
  ],
};
assert.deepEqual(telemetry(mode), {
  hull: 80, shield: 25, throttle: 35, speed: 5, energy: 50, missiles: 4,
  drive: 'IMPULSE', focus: 'Nacre', kind: 'ocean', range: '15 m',
});
mode.target = { name: 'Swift', alive: true, pos: new Vector3(13010, 0, 0) };
mode.cruiseOn = true;
assert.equal(telemetry(mode).range, '13.0 km');
assert.equal(telemetry(mode).drive, 'CRUISE');
mode.target.alive = false;
assert.equal(telemetry(mode).focus, 'Nacre');
assert.ok(cabinBlock(mode, false));
assert.ok(cabinBlock({ kind: 'interior' }, false));
assert.ok(cabinBlock({ kind: 'cabin' }, false));
console.log('Flight readings and cabin access checks passed');
