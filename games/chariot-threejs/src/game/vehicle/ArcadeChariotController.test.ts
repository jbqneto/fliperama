import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../config/GameConfig';
import { ArcadeChariotController } from './ArcadeChariotController';
import { createChariotState, getSpeed } from './ChariotState';

const controller = new ArcadeChariotController(GAME_CONFIG.vehicle);

describe('ArcadeChariotController', () => {
  it('accelerates the chariot forward', () => {
    const state = createChariotState(0, 0, 0);

    for (let index = 0; index < 60; index += 1) {
      controller.update(
        state,
        { throttle: 1, steer: 0, drift: false, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
    }

    expect(state.position.z).toBeGreaterThan(0);
    expect(getSpeed(state)).toBeGreaterThan(5);
  });

  it('does not meaningfully rotate at zero speed', () => {
    const state = createChariotState(0, 0, 0);

    controller.update(
      state,
      { throttle: 0, steer: 1, drift: false, reset: false, speedUp: false, slowDown: false },
      1 / 60,
    );

    expect(state.headingRadians).toBeCloseTo(0, 8);
  });

  it('charges drift while steering above the drift speed threshold', () => {
    const state = createChariotState(0, 0, 0);
    state.velocity.z = GAME_CONFIG.vehicle.driftMinSpeed + 2;

    for (let index = 0; index < 30; index += 1) {
      controller.update(
        state,
        { throttle: 1, steer: 1, drift: true, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
    }

    expect(state.isDrifting).toBe(true);
    expect(state.driftCharge).toBeGreaterThan(0.2);
  });

  it('converts a sufficiently charged drift into a finite boost on release', () => {
    const state = createChariotState(0, 0, 0);
    state.velocity.z = GAME_CONFIG.vehicle.driftMinSpeed + 4;

    for (let index = 0; index < 72; index += 1) {
      controller.update(
        state,
        { throttle: 1, steer: 1, drift: true, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
    }

    controller.update(
      state,
      { throttle: 1, steer: 0, drift: false, reset: false, speedUp: false, slowDown: false },
      1 / 60,
    );

    expect(state.driftCharge).toBe(0);
    expect(state.boostSecondsRemaining).toBeGreaterThan(0);
    expect(state.boostSecondsRemaining).toBeLessThanOrEqual(
      GAME_CONFIG.vehicle.maxBoostDurationSeconds,
    );
  });

  it('brakes while drifting and only boosts after a full charge', () => {
    const state = createChariotState(0, 0, 0);
    state.velocity.z = 16;

    for (let index = 0; index < 30; index += 1) {
      controller.update(
        state,
        { throttle: 1, steer: 1, drift: true, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
    }

    expect(getSpeed(state)).toBeLessThan(16);
    expect(state.driftCharge).toBeLessThan(1);

    controller.update(
      state,
      { throttle: 1, steer: 1, drift: false, reset: false, speedUp: false, slowDown: false },
      1 / 60,
    );

    expect(state.boostSecondsRemaining).toBe(0);
  });

  it('changes speed level on a whip and briefly reduces control', () => {
    const state = createChariotState(0, 0, 0);
    state.velocity.z = 10;

    controller.update(
      state,
      { throttle: 1, steer: 0, drift: false, reset: false, speedUp: true, slowDown: false },
      1 / 60,
    );

    expect(state.speedLevel).toBe(3.25);
    expect(state.controlLevel).toBe(2.75);
    expect(state.velocity.x).not.toBe(0);

    for (let index = 0; index < 60; index += 1) {
      controller.update(
        state,
        { throttle: 0, steer: 0, drift: false, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
    }

    expect(state.controlLevel).toBe(2.75);

    controller.update(
      state,
      { throttle: 0, steer: 0, drift: false, reset: false, speedUp: false, slowDown: true },
      1 / 60,
    );

    expect(state.speedLevel).toBe(3);
    expect(state.controlLevel).toBe(3);
  });

  it('makes steering less effective at high speed', () => {
    const lowSpeed = createChariotState(0, 0, 0);
    const highSpeed = createChariotState(0, 0, 0);
    lowSpeed.velocity.z = 8;
    highSpeed.velocity.z = GAME_CONFIG.vehicle.maxForwardSpeed;

    controller.update(
      lowSpeed,
      { throttle: 0, steer: 1, drift: false, reset: false, speedUp: false, slowDown: false },
      1 / 60,
    );
    controller.update(
      highSpeed,
      { throttle: 0, steer: 1, drift: false, reset: false, speedUp: false, slowDown: false },
      1 / 60,
    );

    expect(highSpeed.headingRadians).toBeLessThan(lowSpeed.headingRadians);
  });

  it('reduces forward speed while drifting', () => {
    const normal = createChariotState(0, 0, 0);
    const drifting = createChariotState(0, 0, 0);
    normal.velocity.z = 15;
    drifting.velocity.z = 15;

    controller.update(
      normal,
      {
        throttle: 0,
        steer: 1,
        drift: false,
        reset: false,
        speedUp: false,
        slowDown: false,
      },
      1 / 60,
    );
    controller.update(
      drifting,
      {
        throttle: 0,
        steer: 1,
        drift: true,
        reset: false,
        speedUp: false,
        slowDown: false,
      },
      1 / 60,
    );

    expect(getSpeed(drifting)).toBeLessThan(getSpeed(normal));
  });

  it('makes braking less effective when control is low', () => {
    const precise = createChariotState(0, 0, 0);
    const unstable = createChariotState(0, 0, 0);
    precise.velocity.z = 15;
    unstable.velocity.z = 15;
    unstable.controlLevel = 1;

    const brakingInput = {
      throttle: -1,
      steer: 0,
      drift: false,
      reset: false,
      speedUp: false,
      slowDown: false,
    };
    controller.update(precise, brakingInput, 1 / 60);
    controller.update(unstable, brakingInput, 1 / 60);

    expect(getSpeed(unstable)).toBeGreaterThan(getSpeed(precise));
  });

  it('stops a destroyed chariot until it is reset', () => {
    const state = createChariotState(0, 0, 0);
    state.health = 0;
    state.isDestroyed = true;
    state.velocity.z = 12;

    controller.update(
      state,
      { throttle: 1, steer: 1, drift: true, reset: false, speedUp: true, slowDown: false },
      1 / 60,
    );

    expect(getSpeed(state)).toBe(0);
    expect(state.headingRadians).toBe(0);
  });

  it('keeps state finite during a long mixed-input simulation', () => {
    const state = createChariotState(0, 0, 0);

    for (let index = 0; index < 20_000; index += 1) {
      controller.update(
        state,
        {
          throttle: index % 500 < 420 ? 1 : -0.4,
          steer: Math.sin(index * 0.031),
          drift: index % 240 > 150,
          reset: false,
          speedUp: false,
          slowDown: false,
        },
        1 / 60,
      );
    }

    const values = [
      state.position.x,
      state.position.z,
      state.velocity.x,
      state.velocity.z,
      state.headingRadians,
      state.driftCharge,
      state.boostSecondsRemaining,
    ];

    expect(values.every(Number.isFinite)).toBe(true);
    expect(state.driftCharge).toBeGreaterThanOrEqual(0);
    expect(state.driftCharge).toBeLessThanOrEqual(1);
  });
});
