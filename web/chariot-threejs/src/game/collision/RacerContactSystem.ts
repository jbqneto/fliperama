import { clamp, distance, normalize, sub } from '../core/Math2D';
import type { RacerState } from '../race/RacerState';

export interface RacerContactConfig {
  readonly radius: number;
  readonly separation: number;
  readonly velocityRetention: number;
}

export class RacerContactSystem {
  constructor(private readonly config: RacerContactConfig) {}

  resolve(racers: readonly RacerState[]): void {
    for (let firstIndex = 0; firstIndex < racers.length; firstIndex += 1) {
      const first = racers[firstIndex];
      if (!first) continue;
      for (let secondIndex = firstIndex + 1; secondIndex < racers.length; secondIndex += 1) {
        const second = racers[secondIndex];
        if (!second) continue;
        const delta = sub(second.chariot.position, first.chariot.position);
        const currentDistance = distance(first.chariot.position, second.chariot.position);
        const minimumDistance = this.config.radius * 2;
        if (currentDistance >= minimumDistance) continue;
        const normal = normalize(delta, { x: 1, z: 0 });
        const overlap = minimumDistance - currentDistance;
        const correction = overlap * this.config.separation;
        first.chariot.position.x -= normal.x * correction * 0.5;
        first.chariot.position.z -= normal.z * correction * 0.5;
        second.chariot.position.x += normal.x * correction * 0.5;
        second.chariot.position.z += normal.z * correction * 0.5;
        const retention = clamp(this.config.velocityRetention, 0, 1);
        first.chariot.velocity.x *= retention;
        first.chariot.velocity.z *= retention;
        second.chariot.velocity.x *= retention;
        second.chariot.velocity.z *= retention;
      }
    }
  }
}
