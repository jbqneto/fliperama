import type { TrackSectionKnowledge } from './TrackKnowledge';

export type RacingLineVariant = 'center' | 'outside-entry' | 'inside-apex' | 'outside-exit';

export interface RacingLineVariantTarget {
  readonly variant: RacingLineVariant;
  readonly lateralOffset: number;
}

/**
 * Produces the classic outside-in-out options relative to the authored base
 * line. Offsets are track-relative, so the same strategy works for either
 * turn direction and for any closed layout.
 */
export function getRacingLineVariants(
  section: TrackSectionKnowledge,
  maximumOffset: number,
): readonly RacingLineVariantTarget[] {
  if (section.turnDirection === 'none' || section.phase === 'straight') {
    return [{ variant: 'center', lateralOffset: 0 }];
  }

  const turnSign = section.turnDirection === 'left' ? 1 : -1;
  const outsideOffset = -turnSign * maximumOffset;
  return [
    { variant: 'outside-entry', lateralOffset: outsideOffset },
    { variant: 'inside-apex', lateralOffset: turnSign * maximumOffset * 0.72 },
    { variant: 'outside-exit', lateralOffset: -turnSign * maximumOffset * 0.45 },
  ];
}

export function getPreferredRacingLineVariant(
  section: TrackSectionKnowledge,
  maximumOffset: number,
): RacingLineVariantTarget {
  const variants = getRacingLineVariants(section, maximumOffset);
  if (variants.length === 1) return variants[0]!;

  const preferredVariant: RacingLineVariant =
    section.phase === 'approach-corner'
      ? 'outside-entry'
      : section.phase === 'exit-corner'
        ? 'outside-exit'
        : 'inside-apex';
  return variants.find((variant) => variant.variant === preferredVariant) ?? variants[0]!;
}
