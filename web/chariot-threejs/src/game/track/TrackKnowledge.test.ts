import { describe, expect, it } from 'vitest';
import { createRacingLine } from './RacingLine';
import { getTrackSectionKnowledge } from './TrackKnowledge';

const line = createRacingLine(
  [
    { x: -30, z: -10 },
    { x: 30, z: -10 },
    { x: 30, z: 10 },
    { x: -30, z: 10 },
  ],
  { maxSpeed: 22, lateralCapability: 120, acceleration: 13, braking: 20, samplesPerSegment: 16 },
);

describe('TrackKnowledge', () => {
  it('classifies a closed racing line into usable driving phases', () => {
    const phases = new Set(
      line.samples.map((sample) => getTrackSectionKnowledge(line, sample.arcLength).phase),
    );

    expect(phases).toContain('straight');
    expect(phases).toContain('approach-corner');
    expect(phases).toContain('exit-corner');
  });

  it('reports turn direction and a finite speed target', () => {
    const knowledge = line.samples
      .map((sample) => getTrackSectionKnowledge(line, sample.arcLength))
      .find((section) => section.turnDirection !== 'none');

    expect(knowledge).toBeDefined();
    expect(['left', 'right']).toContain(knowledge?.turnDirection);
    expect(Number.isFinite(knowledge?.recommendedSpeed)).toBe(true);
    expect(Number.isFinite(knowledge?.upcomingRecommendedSpeed)).toBe(true);
  });
});
