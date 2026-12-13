import { describe, expect, it } from 'vitest';
import { getPreferredRacingLineVariant, getRacingLineVariants } from './RacingLineVariants';
import type { TrackSectionKnowledge } from './TrackKnowledge';

function section(
  phase: TrackSectionKnowledge['phase'],
  turnDirection: TrackSectionKnowledge['turnDirection'],
): TrackSectionKnowledge {
  return {
    phase,
    turnDirection,
    currentCurvature: 0.02,
    upcomingCurvature: 0.02,
    recommendedSpeed: 12,
    upcomingRecommendedSpeed: 12,
    distanceToCorner: 0,
  };
}

describe('RacingLineVariants', () => {
  it('creates outside-entry, inside-apex and outside-exit options', () => {
    const variants = getRacingLineVariants(section('corner', 'left'), 5);

    expect(variants.map((variant) => variant.variant)).toEqual([
      'outside-entry',
      'inside-apex',
      'outside-exit',
    ]);
    expect(variants[0]!.lateralOffset).toBeLessThan(0);
    expect(variants[1]!.lateralOffset).toBeGreaterThan(0);
  });

  it('selects the appropriate variant for each curve phase', () => {
    expect(getPreferredRacingLineVariant(section('approach-corner', 'right'), 5).variant).toBe(
      'outside-entry',
    );
    expect(getPreferredRacingLineVariant(section('corner', 'right'), 5).variant).toBe(
      'inside-apex',
    );
    expect(getPreferredRacingLineVariant(section('exit-corner', 'right'), 5).variant).toBe(
      'outside-exit',
    );
  });

  it('stays centered on straights', () => {
    expect(getRacingLineVariants(section('straight', 'none'), 5)).toEqual([
      { variant: 'center', lateralOffset: 0 },
    ]);
  });
});
