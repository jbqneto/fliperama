import { createRacingLine, type RacingLine } from './RacingLine';
import type { PrototypeTrackLayout } from './PrototypeTrack';

export interface PrototypeRacingLineConfig {
  maxSpeed: number;
  lateralCapability: number;
  acceleration: number;
  braking: number;
  samplesPerSegment: number;
}

export function createPrototypeRacingLine(
  layout: PrototypeTrackLayout,
  config: PrototypeRacingLineConfig,
): RacingLine {
  return createRacingLine(layout.centerline, config);
}
