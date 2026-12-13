import type { ImpactEvent } from '../game/GameModel';
import { summarizeImpact } from './impactSummary';

export function describeTurnResolution(activePlayer: 0 | 1, impact: ImpactEvent | null): string {
  if (!impact) return `PLAYER ${activePlayer + 1} TURN`;
  const summary = summarizeImpact(impact);
  return summary.totalDamage > 0
    ? `PLAYER ${activePlayer + 1} TURN  ·  HIT -${summary.totalDamage} HP`
    : `PLAYER ${activePlayer + 1} TURN  ·  MISS`;
}
