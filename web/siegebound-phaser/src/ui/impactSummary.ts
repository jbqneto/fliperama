import type { ImpactEvent } from '../game/GameModel';

export interface ImpactSummary {
  title: string;
  detail: string;
  totalDamage: number;
}

export function summarizeImpact(impact: Pick<ImpactEvent, 'damageByPlayer' | 'radius'>): ImpactSummary {
  const damageLines = impact.damageByPlayer
    .map((damage, playerId) => damage > 0 ? `P${playerId + 1}  -${Math.round(damage)} HP` : '')
    .filter(Boolean);
  const totalDamage = Math.round(impact.damageByPlayer.reduce((sum, damage) => sum + damage, 0));
  return {
    title: damageLines.length > 0 ? damageLines.join('   ') : 'MISS',
    detail: `CRATER  ${Math.round(impact.radius)}m`,
    totalDamage,
  };
}
