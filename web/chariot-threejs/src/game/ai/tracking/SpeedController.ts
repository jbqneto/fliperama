import { clamp } from '../../core/Math2D';

export interface SpeedControllerConfig {
  readonly accelerationTolerance: number;
  readonly brakingTolerance: number;
  readonly throttleGain: number;
}

export function getUpcomingTargetSpeed(
  line: { sampleAtDistance(distance: number): { recommendedSpeed: number } },
  distance: number,
  horizon: number,
  samples: number,
): number {
  let target = Number.POSITIVE_INFINITY;
  for (let index = 0; index <= samples; index += 1)
    target = Math.min(
      target,
      line.sampleAtDistance(distance + (horizon * index) / Math.max(samples, 1)).recommendedSpeed,
    );
  return target;
}

export class SpeedController {
  constructor(private readonly config: SpeedControllerConfig) {}

  throttle(currentSpeed: number, targetSpeed: number): number {
    const error = targetSpeed - currentSpeed;
    if (error > this.config.accelerationTolerance)
      return clamp(error * this.config.throttleGain, 0.1, 1);
    if (error < -this.config.brakingTolerance)
      return clamp(error * this.config.throttleGain, -1, -0.12);
    return error > 0 ? 0.18 : 0;
  }
}
