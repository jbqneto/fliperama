import type { RacingLineProjection, RacingLine } from '../track/RacingLine';
import type { RacerId, RacerState } from '../race/RacerState';
import type { Vec2 } from '../vehicle/ChariotState';

export interface RacerObservation {
  readonly id: RacerId;
  readonly position: Vec2;
  readonly velocity: Vec2;
  readonly headingRadians: number;
  readonly progress: RacingLineProjection;
  readonly approximateRadius: number;
}

export interface AiWorldSnapshot {
  readonly timeSeconds: number;
  readonly racingLine: RacingLine;
  readonly self: RacerObservation;
  readonly racers: readonly RacerObservation[];
  readonly isDriveable: (position: Vec2) => boolean;
}

export function observeRacer(
  racer: RacerState,
  line: RacingLine,
  previousSampleIndex?: number,
): RacerObservation {
  const projection = line.project(
    racer.chariot.position,
    previousSampleIndex === undefined
      ? undefined
      : { sampleIndex: previousSampleIndex, window: 48 },
  );
  return {
    id: racer.id,
    position: { ...racer.chariot.position },
    velocity: { ...racer.chariot.velocity },
    headingRadians: racer.chariot.headingRadians,
    progress: projection,
    approximateRadius: 1.8,
  };
}
