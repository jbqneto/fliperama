import { clamp } from '../../core/Math2D';
import type { AiDifficultyProfile, AiPersonality } from '../AiDifficultyProfile';
import type { AiWorldSnapshot } from '../AiWorldSnapshot';
import { LocalTrajectoryPlanner } from './LocalTrajectoryPlanner';

export type AiManeuverState =
  'follow-racing-line' | 'prepare-overtake' | 'commit-overtake' | 'avoid-collision' | 'recover';
export type OvertakeSide = 'left' | 'right' | 'center';

export interface ManeuverDecision {
  readonly state: AiManeuverState;
  readonly lateralOffset: number;
  readonly targetOpponentId?: string;
  readonly side: OvertakeSide;
  readonly recoveryReason?: string;
}

export interface ManeuverConfig {
  readonly blockerRangeMeters: number;
  readonly commitmentSeconds: number;
  readonly safeLateralOffset: number;
  readonly recoveryDistance: number;
  readonly trajectory: ConstructorParameters<typeof LocalTrajectoryPlanner>[0];
}

export class ManeuverPlanner {
  private state: AiManeuverState = 'follow-racing-line';
  private side: OvertakeSide = 'center';
  private committedUntil = 0;
  private readonly trajectoryPlanner: LocalTrajectoryPlanner;

  constructor(
    private readonly config: ManeuverConfig,
    private readonly profile: AiDifficultyProfile,
    private readonly personality: AiPersonality,
  ) {
    this.trajectoryPlanner = new LocalTrajectoryPlanner(config.trajectory);
  }

  plan(snapshot: AiWorldSnapshot, nowSeconds: number, _currentOffset: number): ManeuverDecision {
    if (
      !snapshot.isDriveable(snapshot.self.position) ||
      Math.abs(snapshot.self.progress.signedLateralOffset) > this.config.recoveryDistance
    ) {
      this.state = 'recover';
      return {
        state: this.state,
        lateralOffset: 0,
        side: 'center',
        recoveryReason: 'off-racing-line',
      };
    }
    const ahead = snapshot.racers
      .filter((racer) => racer.id !== snapshot.self.id)
      .map((racer) => ({
        racer,
        distance: snapshot.racingLine.forwardDistance(
          snapshot.self.progress.distanceAlongTrack,
          racer.progress.distanceAlongTrack,
        ),
      }))
      .filter((entry) => entry.distance > 0.5 && entry.distance < this.config.blockerRangeMeters)
      .sort((a, b) => a.distance - b.distance)[0];
    if (!ahead) {
      this.state = nowSeconds < this.committedUntil ? this.state : 'follow-racing-line';
      return { state: this.state, lateralOffset: 0, side: this.side };
    }
    if (ahead.distance < 5) {
      this.state = 'avoid-collision';
      return {
        state: this.state,
        lateralOffset: clamp(
          -ahead.racer.progress.signedLateralOffset || this.personality.preferredLateralBias,
          -this.config.safeLateralOffset,
          this.config.safeLateralOffset,
        ),
        side: 'center',
        targetOpponentId: ahead.racer.id,
      };
    }
    if (this.state === 'commit-overtake' && nowSeconds < this.committedUntil)
      return {
        state: this.state,
        lateralOffset:
          this.side === 'left' ? -this.config.safeLateralOffset : this.config.safeLateralOffset,
        side: this.side,
        targetOpponentId: ahead.racer.id,
      };
    this.state = 'prepare-overtake';
    const chosen = this.trajectoryPlanner.choose(snapshot);
    this.side =
      chosen.side === 'center'
        ? ahead.racer.progress.signedLateralOffset >= 0
          ? 'left'
          : 'right'
        : chosen.side;
    if (!chosen.valid || chosen.collisionRisk > 2.5)
      return {
        state: this.state,
        lateralOffset: 0,
        side: 'center',
        targetOpponentId: ahead.racer.id,
      };
    if (this.profile.overtakeAggressiveness + this.personality.aggression > 0.7) {
      this.state = 'commit-overtake';
      this.committedUntil = nowSeconds + this.config.commitmentSeconds;
    }
    return {
      state: this.state,
      lateralOffset:
        this.side === 'left' ? -this.config.safeLateralOffset : this.config.safeLateralOffset,
      side: this.side,
      targetOpponentId: ahead.racer.id,
    };
  }
}
