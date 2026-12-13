import type { ChariotState } from '../../vehicle/ChariotState';
import type { TrackPhase } from '../../track/TrackKnowledge';

export type DriftPhase = 'none' | 'prepare' | 'drifting' | 'release';

export interface DriftDecision {
  readonly drift: boolean;
  readonly phase: DriftPhase;
}

export class DriftPlanner {
  private phase: DriftPhase = 'none';

  decide(
    state: ChariotState,
    steering: number,
    currentCurvature: number,
    upcomingCurvature: number,
    skill: number,
    trackPhase: TrackPhase = 'corner',
  ): DriftDecision {
    const speed = Math.hypot(state.velocity.x, state.velocity.z);
    const significantCorner =
      trackPhase !== 'straight' &&
      Math.max(Math.abs(currentCurvature), Math.abs(upcomingCurvature)) > 0.012;
    if (
      this.phase === 'none' &&
      speed > 8 &&
      significantCorner &&
      Math.abs(steering) > 0.28 &&
      skill > 0.3
    )
      this.phase = 'prepare';
    const wasPreparing = this.phase === 'prepare';
    if (wasPreparing) this.phase = significantCorner ? 'drifting' : 'none';
    const fullyCharged = state.driftCharge >= 1;
    if (
      this.phase === 'drifting' &&
      (!significantCorner ||
        Math.abs(steering) < 0.15 ||
        (fullyCharged && trackPhase === 'exit-corner'))
    )
      this.phase = 'release';
    if (this.phase === 'release') this.phase = 'none';
    return { drift: this.phase === 'prepare' || this.phase === 'drifting', phase: this.phase };
  }
}
