import type { AiWorldSnapshot } from '../AiWorldSnapshot';
import { predictOpponent } from './OpponentPredictor';

export type TrajectorySide = 'left' | 'center' | 'right';

export interface LocalTrajectoryCandidate {
  readonly side: TrajectorySide;
  readonly lateralOffset: number;
  readonly cost: number;
  readonly valid: boolean;
  readonly collisionRisk: number;
  readonly expectedProgress: number;
}

export interface LocalTrajectoryConfig {
  readonly horizonMeters: number;
  readonly sampleCount: number;
  readonly maximumOffset: number;
  readonly collisionRiskWeight: number;
  readonly boundaryWeight: number;
  readonly deviationWeight: number;
  readonly progressWeight: number;
}

export class LocalTrajectoryPlanner {
  constructor(private readonly config: LocalTrajectoryConfig) {}

  evaluate(snapshot: AiWorldSnapshot): readonly LocalTrajectoryCandidate[] {
    const candidates: LocalTrajectoryCandidate[] = [];
    for (const [side, offset] of [
      ['left', -this.config.maximumOffset],
      ['center', 0],
      ['right', this.config.maximumOffset],
    ] as const) {
      let boundaryPenalty = 0;
      let collisionRisk = 0;
      for (let index = 0; index <= this.config.sampleCount; index += 1) {
        const amount = index / Math.max(this.config.sampleCount, 1);
        const sample = snapshot.racingLine.sampleAtDistance(
          snapshot.self.progress.distanceAlongTrack + this.config.horizonMeters * amount,
        );
        const position = {
          x: sample.position.x + sample.normal.x * offset * amount,
          z: sample.position.z + sample.normal.z * offset * amount,
        };
        if (!snapshot.isDriveable(position)) boundaryPenalty += 1;
        for (const opponent of snapshot.racers) {
          if (opponent.id === snapshot.self.id) continue;
          const progress = snapshot.racingLine.forwardDistance(
            snapshot.self.progress.distanceAlongTrack,
            opponent.progress.distanceAlongTrack,
          );
          const lateralGap = Math.abs(offset * amount - opponent.progress.signedLateralOffset);
          if (progress < this.config.horizonMeters && lateralGap < 3.2)
            collisionRisk += 1 - progress / this.config.horizonMeters;
          const prediction = predictOpponent(opponent, snapshot.racingLine, 1.8, 0.3)[
            Math.min(index, 5)
          ];
          if (prediction && Math.abs(offset * amount - prediction.lateralOffset) < 3.2) {
            const predictedProgress = snapshot.racingLine.forwardDistance(
              snapshot.self.progress.distanceAlongTrack,
              prediction.distanceAlongTrack,
            );
            if (predictedProgress < this.config.horizonMeters) collisionRisk += 0.35;
          }
        }
      }
      const deviation = Math.abs(offset) / Math.max(this.config.maximumOffset, 1);
      // When a blocker is present this planner is explicitly evaluating a pass;
      // center therefore pays a small opportunity cost to prevent queueing from
      // winning every tie against a legal lateral candidate.
      const expectedProgress = side === 'center' ? -0.15 : 0.2;
      const cost =
        this.config.collisionRiskWeight * collisionRisk +
        this.config.boundaryWeight * boundaryPenalty +
        this.config.deviationWeight * deviation -
        this.config.progressWeight * expectedProgress;
      candidates.push({
        side,
        lateralOffset: offset,
        cost,
        valid: boundaryPenalty === 0,
        collisionRisk,
        expectedProgress,
      });
    }
    return candidates;
  }

  choose(snapshot: AiWorldSnapshot): LocalTrajectoryCandidate {
    const candidates = this.evaluate(snapshot).filter((candidate) => candidate.valid);
    return (
      candidates.sort((a, b) => a.cost - b.cost)[0] ?? {
        side: 'center',
        lateralOffset: 0,
        cost: Number.POSITIVE_INFINITY,
        valid: false,
        collisionRisk: 1,
        expectedProgress: 0,
      }
    );
  }
}
