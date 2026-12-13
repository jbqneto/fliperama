import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../config/GameConfig';
import { getPrototypeTrackLayouts, PrototypeTrack } from '../track/PrototypeTrack';
import { ArcadeChariotController } from './ArcadeChariotController';
import { createChariotState, getSpeed } from './ChariotState';

const fixedStep = GAME_CONFIG.loop.fixedStepSeconds;
const controller = new ArcadeChariotController(GAME_CONFIG.vehicle);
const layout = getPrototypeTrackLayouts()[0];
if (!layout) throw new Error('Missing prototype track layout.');

const track = new PrototypeTrack(GAME_CONFIG.track, layout);

function input(throttle: number, steer: number, drift = false) {
  return { throttle, steer, drift, reset: false, speedUp: false, slowDown: false };
}

describe('MVP 0 handling playtest scenarios', () => {
  it('builds speed, turns predictably and brakes back down', () => {
    const state = createChariotState(0, 0, 0);

    for (let index = 0; index < 120; index += 1) {
      controller.update(state, input(1, index >= 60 ? 1 : 0), fixedStep);
    }

    const cornerSpeed = getSpeed(state);
    expect(state.headingRadians).toBeGreaterThan(0);
    expect(cornerSpeed).toBeGreaterThan(5);

    for (let index = 0; index < 90; index += 1) {
      controller.update(state, input(-1, 0), fixedStep);
    }

    expect(getSpeed(state)).toBeLessThan(cornerSpeed);
  });

  it('charges a committed drift and converts the release into boost', () => {
    const state = createChariotState(0, 0, 0);
    state.velocity.z = 12;

    for (let index = 0; index < 72; index += 1) {
      controller.update(state, input(1, 1, true), fixedStep);
    }

    expect(state.isDrifting).toBe(true);
    expect(state.driftCharge).toBeGreaterThanOrEqual(GAME_CONFIG.vehicle.minBoostCharge);

    controller.update(state, input(1, 0), fixedStep);

    expect(state.driftCharge).toBe(0);
    expect(state.boostSecondsRemaining).toBeGreaterThan(0);
    expect(state.boostSecondsRemaining).toBeLessThanOrEqual(
      GAME_CONFIG.vehicle.maxBoostDurationSeconds,
    );
  });

  it('recovers from both track boundaries without leaving invalid state', () => {
    const positions = [
      { x: 0, z: 100 },
      { x: 0, z: 0 },
    ];

    for (const position of positions) {
      const state = createChariotState(position.x, position.z, 0);
      state.velocity.x = 12;
      const beforeSpeed = getSpeed(state);

      const result = track.resolve(state);

      expect(result.collided).toBe(true);
      expect(track.isDriveable(state.position)).toBe(true);
      expect(getSpeed(state)).toBeLessThan(beforeSpeed);
      expect(Number.isFinite(state.position.x)).toBe(true);
      expect(Number.isFinite(state.position.z)).toBe(true);
    }
  });
});
