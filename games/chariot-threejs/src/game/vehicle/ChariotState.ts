export interface Vec2 {
  x: number;
  z: number;
}

export interface ChariotState {
  position: Vec2;
  velocity: Vec2;
  headingRadians: number;
  driftCharge: number;
  isDrifting: boolean;
  boostSecondsRemaining: number;
  speedLevel: number;
  controlLevel: number;
  health: number;
  collisionCooldownSeconds: number;
  instabilityDirection: number;
  isDestroyed: boolean;
}

export interface ChariotInput {
  throttle: number;
  steer: number;
  drift: boolean;
  reset: boolean;
  speedUp: boolean;
  slowDown: boolean;
}

export function createChariotState(x: number, z: number, headingRadians: number): ChariotState {
  return {
    position: { x, z },
    velocity: { x: 0, z: 0 },
    headingRadians,
    driftCharge: 0,
    isDrifting: false,
    boostSecondsRemaining: 0,
    speedLevel: 3,
    controlLevel: 3,
    health: 5,
    collisionCooldownSeconds: 0,
    instabilityDirection: 1,
    isDestroyed: false,
  };
}

export function getSpeed(state: ChariotState): number {
  return Math.hypot(state.velocity.x, state.velocity.z);
}
