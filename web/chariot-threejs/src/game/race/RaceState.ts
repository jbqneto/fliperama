import type { RacerId, RacerState } from './RacerState';

export type RacePhase = 'racing' | 'finished';

export interface RaceState {
  phase: RacePhase;
  readonly laps: number;
  winnerId: RacerId | undefined;
  ranking: readonly RacerId[];
}

export function createRaceState(laps: number): RaceState {
  return { phase: 'racing', laps, winnerId: undefined, ranking: [] };
}

export function rankRacers(racers: readonly RacerState[]): RacerId[] {
  return [...racers]
    .sort((first, second) => {
      if (second.progress.lap !== first.progress.lap)
        return second.progress.lap - first.progress.lap;
      return second.progress.distanceAlongLap - first.progress.distanceAlongLap;
    })
    .map((racer) => racer.id);
}
