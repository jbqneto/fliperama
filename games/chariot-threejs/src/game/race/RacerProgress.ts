export interface RacerProgress {
  lap: number;
  distanceAlongLap: number;
  totalRaceDistance: number;
  finished: boolean;
  nextCheckpointIndex: number;
}

export function createRacerProgress(): RacerProgress {
  return {
    lap: 0,
    distanceAlongLap: 0,
    totalRaceDistance: 0,
    finished: false,
    nextCheckpointIndex: 0,
  };
}
