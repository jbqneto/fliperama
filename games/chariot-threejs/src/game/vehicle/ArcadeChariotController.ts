import type { ChariotInput, ChariotState, Vec2 } from './ChariotState';

export interface ArcadeChariotConfig {
  acceleration: number;
  reverseAcceleration: number;
  brakingDeceleration: number;
  rollingDrag: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  maxSteerRateRadiansPerSecond: number;
  minSteerSpeed: number;
  normalLateralGrip: number;
  driftLateralGrip: number;
  driftSteerMultiplier: number;
  highSpeedSteerReduction: number;
  driftBrakingDeceleration: number;
  driftMinSpeed: number;
  driftChargeSeconds: number;
  minBoostCharge: number;
  maxBoostDurationSeconds: number;
  boostAccelerationMultiplier: number;
  boostMaxSpeedMultiplier: number;
  maxRating: number;
  defaultSpeedLevel: number;
  speedLevelStep: number;
  speedLevelMultiplierStep: number;
  driftSpeedMultiplier: number;
  whipInstabilityImpulse: number;
}

const EPSILON = 1e-6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.z * b.z;
}

export class ArcadeChariotController {
  constructor(private readonly config: ArcadeChariotConfig) {}

  update(state: ChariotState, input: ChariotInput, deltaSeconds: number): void {
    if (deltaSeconds <= 0) return;

    if (state.isDestroyed) {
      state.velocity.x = 0;
      state.velocity.z = 0;
      state.isDrifting = false;
      return;
    }

    const throttle = clamp(input.throttle, -1, 1);
    const steer = clamp(input.steer, -1, 1);
    this.updateTimers(state, deltaSeconds);
    this.applySpeedChange(state, input);
    const speedBefore = Math.hypot(state.velocity.x, state.velocity.z);
    const wasDrifting = state.isDrifting;

    state.isDrifting = input.drift && (wasDrifting || speedBefore >= this.config.driftMinSpeed);

    if (wasDrifting && !state.isDrifting) {
      this.releaseDriftBoost(state);
    }

    const forwardBefore = this.forward(state.headingRadians);
    const longitudinalBefore = dot(state.velocity, forwardBefore);
    const controlMultiplier = clamp(
      state.controlLevel / Math.max(this.config.maxRating, EPSILON),
      0.25,
      1,
    );
    this.applyThrottle(state, throttle, longitudinalBefore, controlMultiplier, deltaSeconds);

    const speedForSteering = Math.hypot(state.velocity.x, state.velocity.z);
    const steerAvailability = clamp(
      speedForSteering / Math.max(this.config.minSteerSpeed, EPSILON),
      0,
      1,
    );
    const highSpeedSteerMultiplier =
      1 -
      clamp(speedForSteering / Math.max(this.config.maxForwardSpeed, EPSILON), 0, 1) *
        this.config.highSpeedSteerReduction;

    const steeringMultiplier = state.isDrifting ? this.config.driftSteerMultiplier : 1;
    state.headingRadians +=
      steer *
      this.config.maxSteerRateRadiansPerSecond *
      steeringMultiplier *
      controlMultiplier *
      highSpeedSteerMultiplier *
      steerAvailability *
      deltaSeconds;

    const forward = this.forward(state.headingRadians);
    const right = this.right(state.headingRadians);

    let longitudinal = dot(state.velocity, forward);
    let lateral = dot(state.velocity, right);

    const lateralGrip = state.isDrifting
      ? this.config.driftLateralGrip
      : this.config.normalLateralGrip;

    lateral *= Math.exp(-lateralGrip * deltaSeconds);

    if (Math.abs(throttle) < EPSILON) {
      longitudinal = this.moveToward(longitudinal, 0, this.config.rollingDrag * deltaSeconds);
    }

    if (state.isDrifting) {
      longitudinal = this.moveToward(
        longitudinal,
        0,
        this.config.driftBrakingDeceleration * deltaSeconds,
      );
    }

    if (state.isDrifting && Math.abs(steer) > 0.2) {
      state.driftCharge = clamp(
        state.driftCharge + deltaSeconds / Math.max(this.config.driftChargeSeconds, EPSILON),
        0,
        1,
      );
    }

    if (state.boostSecondsRemaining > 0) {
      state.boostSecondsRemaining = Math.max(0, state.boostSecondsRemaining - deltaSeconds);

      longitudinal +=
        this.config.acceleration * (this.config.boostAccelerationMultiplier - 1) * deltaSeconds;
    }

    const maxForward =
      this.config.maxForwardSpeed *
      (1 +
        (state.speedLevel - this.config.defaultSpeedLevel) * this.config.speedLevelMultiplierStep) *
      (state.boostSecondsRemaining > 0 ? this.config.boostMaxSpeedMultiplier : 1);

    if (state.isDrifting && longitudinal > 0) {
      longitudinal *= Math.pow(this.config.driftSpeedMultiplier, deltaSeconds);
    }

    longitudinal = clamp(longitudinal, -this.config.maxReverseSpeed, maxForward);

    state.velocity.x = forward.x * longitudinal + right.x * lateral;
    state.velocity.z = forward.z * longitudinal + right.z * lateral;

    state.position.x += state.velocity.x * deltaSeconds;
    state.position.z += state.velocity.z * deltaSeconds;

    this.assertFinite(state);
  }

  private applyThrottle(
    state: ChariotState,
    throttle: number,
    longitudinalSpeed: number,
    controlMultiplier: number,
    deltaSeconds: number,
  ): void {
    const forward = this.forward(state.headingRadians);
    let acceleration = 0;

    if (throttle > 0) {
      acceleration = this.config.acceleration * throttle;
    } else if (throttle < 0) {
      acceleration =
        longitudinalSpeed > 0.5
          ? this.config.brakingDeceleration * controlMultiplier * throttle
          : this.config.reverseAcceleration * throttle;
    }

    state.velocity.x += forward.x * acceleration * deltaSeconds;
    state.velocity.z += forward.z * acceleration * deltaSeconds;
  }

  private releaseDriftBoost(state: ChariotState): void {
    if (state.driftCharge >= this.config.minBoostCharge) {
      const normalizedCharge = clamp(
        (state.driftCharge - this.config.minBoostCharge) /
          Math.max(1 - this.config.minBoostCharge, EPSILON),
        0,
        1,
      );

      state.boostSecondsRemaining =
        this.config.maxBoostDurationSeconds * (0.35 + normalizedCharge * 0.65);
    }

    state.driftCharge = 0;
  }

  private forward(headingRadians: number): Vec2 {
    return {
      x: Math.sin(headingRadians),
      z: Math.cos(headingRadians),
    };
  }

  private right(headingRadians: number): Vec2 {
    return {
      x: Math.cos(headingRadians),
      z: -Math.sin(headingRadians),
    };
  }

  private moveToward(value: number, target: number, maxDelta: number): number {
    if (value < target) return Math.min(target, value + maxDelta);
    return Math.max(target, value - maxDelta);
  }

  private assertFinite(state: ChariotState): void {
    const values = [
      state.position.x,
      state.position.z,
      state.velocity.x,
      state.velocity.z,
      state.headingRadians,
      state.driftCharge,
      state.boostSecondsRemaining,
      state.speedLevel,
      state.controlLevel,
      state.health,
      state.collisionCooldownSeconds,
      state.instabilityDirection,
    ];

    if (values.some((value) => !Number.isFinite(value))) {
      throw new Error('Chariot simulation produced non-finite state.');
    }
  }

  private updateTimers(state: ChariotState, deltaSeconds: number): void {
    state.collisionCooldownSeconds = Math.max(0, state.collisionCooldownSeconds - deltaSeconds);
  }

  private applySpeedChange(state: ChariotState, input: ChariotInput): void {
    if (input.speedUp === input.slowDown) return;

    const direction = input.speedUp ? 1 : -1;
    const levelChange = direction * this.config.speedLevelStep;
    state.speedLevel = clamp(state.speedLevel + levelChange, 1, this.config.maxRating);
    state.controlLevel = clamp(state.controlLevel - levelChange, 1, this.config.maxRating);

    const forward = this.forward(state.headingRadians);
    const right = this.right(state.headingRadians);
    state.velocity.x += right.x * state.instabilityDirection * this.config.whipInstabilityImpulse;
    state.velocity.z += right.z * state.instabilityDirection * this.config.whipInstabilityImpulse;
    state.instabilityDirection *= -1;

    if (direction < 0) {
      state.velocity.x -= forward.x * this.config.whipInstabilityImpulse * 0.35;
      state.velocity.z -= forward.z * this.config.whipInstabilityImpulse * 0.35;
    }
  }
}
