import { describe, expect, it } from 'vitest';
import { createChariotState } from '../vehicle/ChariotState';
import { createRacerState } from './RacerState';
import { createRaceState, rankRacers } from './RaceState';

describe('RaceState', () => {
  it('ranks by completed laps, then arc distance', () => {
    const first = createRacerState('first', 'ai', createChariotState(0, 0, 0));
    const second = createRacerState('second', 'ai', createChariotState(0, 0, 0));
    first.progress.lap = 1;
    first.progress.distanceAlongLap = 5;
    second.progress.lap = 0;
    second.progress.distanceAlongLap = 99;
    expect(rankRacers([second, first])).toEqual(['first', 'second']);
    expect(createRaceState(3).laps).toBe(3);
  });
});
