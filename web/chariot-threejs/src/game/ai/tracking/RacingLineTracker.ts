import { clamp, sub, wrapAngle } from '../../core/Math2D';
import type { RacingLine, RacingLineProjection } from '../../track/RacingLine';
import type { Vec2 } from '../../vehicle/ChariotState';

export interface TrackingTarget {
  readonly target: Vec2;
  readonly projection: RacingLineProjection;
  readonly lookaheadMeters: number;
  readonly steering: number;
}

export interface LookaheadConfig {
  readonly minLookaheadMeters: number;
  readonly maxLookaheadMeters: number;
  readonly lookaheadSpeedGain: number;
  readonly lookaheadCurvatureGain: number;
}

export function computeAdaptiveLookahead(
  speed: number,
  upcomingCurvature: number,
  config: LookaheadConfig,
): number {
  return clamp(
    config.minLookaheadMeters +
      speed * config.lookaheadSpeedGain -
      Math.abs(upcomingCurvature) * config.lookaheadCurvatureGain,
    config.minLookaheadMeters,
    config.maxLookaheadMeters,
  );
}

export class RacingLineTracker {
  private projection: RacingLineProjection | undefined;

  constructor(private readonly config: LookaheadConfig) {}

  update(
    position: Vec2,
    headingRadians: number,
    speed: number,
    line: RacingLine,
    curvature: number,
    lookaheadModifier = 1,
  ): TrackingTarget {
    this.projection = line.project(
      position,
      this.projection ? { sampleIndex: this.projection.sampleIndex, window: 48 } : undefined,
    );
    const lookaheadMeters = clamp(
      computeAdaptiveLookahead(speed, curvature, this.config) * lookaheadModifier,
      this.config.minLookaheadMeters,
      this.config.maxLookaheadMeters,
    );
    const targetProjection = line.sampleAtDistance(
      this.projection.distanceAlongTrack + lookaheadMeters,
    );
    const toTarget = sub(targetProjection.position, position);
    const desiredHeading = Math.atan2(toTarget.x, toTarget.z);
    const headingError = wrapAngle(desiredHeading - headingRadians);
    const lateralCorrection = this.projection.signedLateralOffset / Math.max(lookaheadMeters, 1);
    const steering = clamp(headingError * 1.8 + lateralCorrection * 0.72, -1, 1);
    return {
      target: targetProjection.position,
      projection: this.projection,
      lookaheadMeters,
      steering,
    };
  }
}
