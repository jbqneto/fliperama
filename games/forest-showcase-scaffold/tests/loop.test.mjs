import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOOP_LENGTH, LOOP_RADIUS, sampleLoop, wrapDistance } from '../src/world/LoopPath.ts';
import { ThirdPersonCamera } from '../src/camera/ThirdPersonCamera.ts';

const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('closed path repeats position and tangent at the seam', () => {
  const start = sampleLoop(0);
  for (const d of [LOOP_LENGTH, -LOOP_LENGTH, 2 * LOOP_LENGTH]) {
    const end = sampleLoop(d);
    for (const k of ['x', 'z', 'dx', 'dz']) near(start[k], end[k]);
  }
});
test('wrapping works in both directions and across several laps', () => {
  near(wrapDistance(LOOP_LENGTH + 2), 2);
  near(wrapDistance(-2), LOOP_LENGTH - 2);
  near(wrapDistance(3 * LOOP_LENGTH + 4), 4);
});
test('route has constant radius and a unit tangent', () => {
  for (let i = 0; i < 64; i++) {
    const p = sampleLoop(i * LOOP_LENGTH / 64);
    near(Math.hypot(p.x, p.z), LOOP_RADIUS);
    near(Math.hypot(p.dx, p.dz), 1);
    near(p.x * p.dx + p.z * p.dz, 0);
  }
});
test('seam has continuous position and forward tangent', () => {
  const a = sampleLoop(LOOP_LENGTH - 0.001), b = sampleLoop(LOOP_LENGTH + 0.001);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.003);
  assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) < 0.001);
});
test('rejects invalid distance or length', () => {
  assert.throws(() => wrapDistance(Infinity), RangeError);
  assert.throws(() => wrapDistance(0, 0), RangeError);
});
test('default camera frames the full body (feet to head) inside the view', () => {
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 160);
  new ThirdPersonCamera(cam).update(0, new THREE.Vector3(12, 0, 0), new THREE.Vector3(0, 0, 1), true);
  cam.updateMatrixWorld(true);
  const ndcY = (y) => new THREE.Vector3(12, y, 0).project(cam).y;
  const feet = ndcY(0), head = ndcY(1.8);
  assert.ok(feet > -0.92 && feet < -0.4, `feet NDC ${feet}`);
  assert.ok(head > -0.15 && head < 0.75, `head NDC ${head}`);
  assert.ok(head - feet > 0.55, `body span ${head - feet}`);
});
