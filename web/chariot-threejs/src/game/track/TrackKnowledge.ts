import type { RacingLine } from './RacingLine';

export type TrackPhase = 'straight' | 'approach-corner' | 'corner' | 'exit-corner';
export type TurnDirection = 'left' | 'right' | 'none';

export interface TrackSectionKnowledge {
  readonly phase: TrackPhase;
  readonly turnDirection: TurnDirection;
  readonly currentCurvature: number;
  readonly upcomingCurvature: number;
  readonly recommendedSpeed: number;
  readonly upcomingRecommendedSpeed: number;
  readonly distanceToCorner: number;
}

const CURVE_THRESHOLD = 0.008;
const CURVE_CHANGE_THRESHOLD = 0.0015;
const LOOKAHEAD_METERS = 8;
const FAR_LOOKAHEAD_METERS = 16;
const SEARCH_STEP_METERS = 2;
const MAX_CORNER_SEARCH_METERS = 32;

export function getTrackSectionKnowledge(
  line: RacingLine,
  distanceAlongTrack: number,
): TrackSectionKnowledge {
  const current = line.sampleAtDistance(distanceAlongTrack);
  const upcoming = line.sampleAtDistance(distanceAlongTrack + LOOKAHEAD_METERS);
  const far = line.sampleAtDistance(distanceAlongTrack + FAR_LOOKAHEAD_METERS);
  const currentMagnitude = Math.abs(current.curvature);
  const upcomingMagnitude = Math.max(Math.abs(upcoming.curvature), Math.abs(far.curvature));
  const phase = getPhase(currentMagnitude, upcomingMagnitude);
  const turnCurvature =
    upcomingMagnitude > currentMagnitude ? upcoming.curvature : current.curvature;

  return {
    phase,
    turnDirection:
      Math.abs(turnCurvature) < CURVE_THRESHOLD ? 'none' : turnCurvature > 0 ? 'left' : 'right',
    currentCurvature: current.curvature,
    upcomingCurvature: upcoming.curvature,
    recommendedSpeed: current.recommendedSpeed,
    upcomingRecommendedSpeed: Math.min(upcoming.recommendedSpeed, far.recommendedSpeed),
    distanceToCorner: findDistanceToCorner(line, distanceAlongTrack),
  };
}

function getPhase(currentMagnitude: number, upcomingMagnitude: number): TrackPhase {
  if (currentMagnitude < CURVE_THRESHOLD && upcomingMagnitude < CURVE_THRESHOLD) return 'straight';
  if (upcomingMagnitude > currentMagnitude + CURVE_CHANGE_THRESHOLD) return 'approach-corner';
  if (currentMagnitude > upcomingMagnitude + CURVE_CHANGE_THRESHOLD) return 'exit-corner';
  return 'corner';
}

function findDistanceToCorner(line: RacingLine, distanceAlongTrack: number): number {
  for (let offset = 0; offset <= MAX_CORNER_SEARCH_METERS; offset += SEARCH_STEP_METERS) {
    if (Math.abs(line.sampleAtDistance(distanceAlongTrack + offset).curvature) >= CURVE_THRESHOLD)
      return offset;
  }
  return Number.POSITIVE_INFINITY;
}
