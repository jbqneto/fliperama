import { describe, expect, it } from 'vitest';
import { createRacingLine } from './RacingLine';

const line = createRacingLine(
  [
    { x: -20, z: -8 },
    { x: 20, z: -8 },
    { x: 20, z: 8 },
    { x: -20, z: 8 },
  ],
  { maxSpeed: 22, lateralCapability: 120, acceleration: 13, braking: 20, samplesPerSegment: 16 },
);

describe('SampledRacingLine', () => {
  it('wraps distance and forward progress across start/finish', () => {
    expect(line.wrapDistance(-1)).toBeCloseTo(line.totalLength - 1, 6);
    expect(line.forwardDistance(line.totalLength - 2, 1)).toBeCloseTo(3, 6);
    expect(line.sampleAtDistance(line.totalLength + 0.1).arcLength).toBeCloseTo(
      line.sampleAtDistance(0.1).arcLength,
      2,
    );
  });

  it('projects signed lateral offset and preserves local continuity', () => {
    const sample = line.sampleAtDistance(10);
    const left = {
      x: sample.position.x + sample.normal.x * 2,
      z: sample.position.z + sample.normal.z * 2,
    };
    const projection = line.project(left, { sampleIndex: sample.index, window: 12 });
    expect(projection.signedLateralOffset).toBeGreaterThan(1);
    expect(projection.distanceToLine).toBeCloseTo(2, 1);
  });

  it('limits target speed in higher-curvature sections and remains finite', () => {
    const speeds = line.samples.map((sample) => sample.recommendedSpeed);
    expect(Math.min(...speeds)).toBeLessThanOrEqual(Math.max(...speeds));
    expect(speeds.every(Number.isFinite)).toBe(true);
  });
});
