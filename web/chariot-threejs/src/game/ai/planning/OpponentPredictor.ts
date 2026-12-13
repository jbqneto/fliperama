import { add, scale, dot } from '../../core/Math2D';
import type { RacerObservation } from '../AiWorldSnapshot';
import type { RacingLine } from '../../track/RacingLine';

export interface PredictedOpponentState {
  readonly time: number;
  readonly position: { x: number; z: number };
  readonly distanceAlongTrack: number;
  readonly lateralOffset: number;
}

export function predictOpponent(
  opponent: RacerObservation,
  line: RacingLine,
  horizonSeconds = 2,
  stepSeconds = 0.15,
): PredictedOpponentState[] {
  const tangent = line.sampleAtDistance(opponent.progress.distanceAlongTrack).tangent;
  const longitudinalSpeed = dot(opponent.velocity, tangent);
  const result: PredictedOpponentState[] = [];
  for (let time = stepSeconds; time <= horizonSeconds + 1e-6; time += stepSeconds) {
    const distanceAlongTrack = line.wrapDistance(
      opponent.progress.distanceAlongTrack + longitudinalSpeed * time,
    );
    const sample = line.sampleAtDistance(distanceAlongTrack);
    result.push({
      time,
      position: add(sample.position, scale(sample.normal, opponent.progress.signedLateralOffset)),
      distanceAlongTrack,
      lateralOffset: opponent.progress.signedLateralOffset,
    });
  }
  return result;
}
