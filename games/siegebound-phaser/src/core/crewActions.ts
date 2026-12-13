import type { CrewActionDefinition, CrewActionTiming, TurnState } from './types';

export interface CrewActionAvailability {
  remainingUses: number;
  supply: number;
  turnState: TurnState;
  hasProjectile: boolean;
}

export function canUseCrewAction(definition: CrewActionDefinition, state: CrewActionAvailability): boolean {
  if (state.remainingUses <= 0 || state.supply < definition.cost || state.hasProjectile) return false;
  return timingAllows(definition.timing, state.turnState);
}

function timingAllows(timing: CrewActionTiming, turnState: TurnState): boolean {
  if (timing === 'before-shot') return turnState === 'ACTIVE' || turnState === 'CHARGING';
  if (timing === 'during-turn') return turnState === 'ACTIVE';
  return turnState === 'RESOLVE';
}
