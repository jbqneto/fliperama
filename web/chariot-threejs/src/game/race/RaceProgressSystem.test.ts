import { describe, expect, it } from 'vitest';
import { createRacingLine } from '../track/RacingLine';
import { createRacerProgress } from './RacerProgress';
import { RaceProgressSystem } from './RaceProgressSystem';

const line = createRacingLine(
  [
    { x: -20, z: 0 },
    { x: 20, z: 0 },
    { x: 20, z: 10 },
    { x: -20, z: 10 },
  ],
  { maxSpeed: 20, lateralCapability: 120, acceleration: 13, braking: 20, samplesPerSegment: 8 },
);

describe('RaceProgressSystem', () => {
  it('credits a forward start/finish wrap but not a small backward crossing', () => {
    const system = new RaceProgressSystem();
    const progress = createRacerProgress();
    system.update(
      'racer',
      progress,
      {
        sampleIndex: 0,
        distanceAlongTrack: line.totalLength - 1,
        signedLateralOffset: 0,
        distanceToLine: 0,
      },
      line,
    );
    system.update(
      'racer',
      progress,
      { sampleIndex: 0, distanceAlongTrack: 1, signedLateralOffset: 0, distanceToLine: 0 },
      line,
    );
    expect(progress.lap).toBe(1);
    system.update(
      'racer',
      progress,
      { sampleIndex: 0, distanceAlongTrack: 0.2, signedLateralOffset: 0, distanceToLine: 0 },
      line,
    );
    expect(progress.lap).toBe(1);
  });

  it('requires ordered checkpoints before validating a lap', () => {
    const system = new RaceProgressSystem(3);
    const progress = createRacerProgress();
    const checkpoint = line.totalLength / 4;
    system.update(
      'racer',
      progress,
      { sampleIndex: 0, distanceAlongTrack: 0, signedLateralOffset: 0, distanceToLine: 0 },
      line,
      3,
    );
    system.update(
      'racer',
      progress,
      {
        sampleIndex: 0,
        distanceAlongTrack: line.totalLength - 1,
        signedLateralOffset: 0,
        distanceToLine: 0,
      },
      line,
      3,
    );
    system.update(
      'racer',
      progress,
      { sampleIndex: 0, distanceAlongTrack: 1, signedLateralOffset: 0, distanceToLine: 0 },
      line,
      3,
    );
    expect(progress.lap).toBe(0);
    expect(progress.nextCheckpointIndex).toBe(0);
    system.update(
      'racer',
      progress,
      {
        sampleIndex: 0,
        distanceAlongTrack: checkpoint + 1,
        signedLateralOffset: 0,
        distanceToLine: 0,
      },
      line,
      3,
    );
    expect(progress.nextCheckpointIndex).toBe(1);
  });
});
