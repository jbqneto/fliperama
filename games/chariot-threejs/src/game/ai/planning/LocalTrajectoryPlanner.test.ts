import { describe, expect, it } from 'vitest';
import { createRacingLine } from '../../track/RacingLine';
import { createRacerState } from '../../race/RacerState';
import { createChariotState } from '../../vehicle/ChariotState';
import { observeRacer } from '../AiWorldSnapshot';
import { LocalTrajectoryPlanner } from './LocalTrajectoryPlanner';

const line = createRacingLine(
  [
    { x: -30, z: 0 },
    { x: 30, z: 0 },
    { x: 30, z: 20 },
    { x: -30, z: 20 },
  ],
  { maxSpeed: 20, lateralCapability: 120, acceleration: 13, braking: 20, samplesPerSegment: 12 },
);

function snapshot(blockedSide: 'left' | 'right') {
  const self = createRacerState('self', 'ai', createChariotState(0, 0, Math.PI / 2));
  const blocker = createRacerState('blocker', 'ai', createChariotState(8, 0, Math.PI / 2));
  const selfObservation = observeRacer(self, line);
  const blockerObservation = observeRacer(blocker, line);
  const sideOffset = blockedSide === 'left' ? -5.5 : 5.5;
  return {
    timeSeconds: 0,
    racingLine: line,
    self: selfObservation,
    racers: [
      selfObservation,
      {
        ...blockerObservation,
        progress: { ...blockerObservation.progress, signedLateralOffset: sideOffset },
      },
    ],
    isDriveable: () => true,
  };
}

describe('LocalTrajectoryPlanner', () => {
  it('chooses the free side when the other side is blocked', () => {
    const planner = new LocalTrajectoryPlanner({
      horizonMeters: 18,
      sampleCount: 5,
      maximumOffset: 5.5,
      collisionRiskWeight: 8,
      boundaryWeight: 20,
      deviationWeight: 1,
      progressWeight: 20,
    });
    expect(planner.choose(snapshot('left')).side).toBe('right');
    expect(planner.choose(snapshot('right')).side).toBe('left');
  });
});
