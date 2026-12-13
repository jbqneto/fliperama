import type { CrewActionDefinition, CrewActionId } from '../core/types';

export const CREW_ACTIONS: Record<CrewActionId, CrewActionDefinition> = {
  'rapid-reload': { id: 'rapid-reload', name: 'Rapid Reload', description: 'Reduz o atraso da próxima ação de fogo.', cost: 1, delay: 90, maxUses: 2, timing: 'before-shot', effect: 'reduce-delay', magnitude: 180 },
  'field-repair': { id: 'field-repair', name: 'Field Repair', description: 'Recupera HP da máquina ativa.', cost: 1, delay: 240, maxUses: 1, timing: 'during-turn', effect: 'repair-hp', magnitude: 120 },
  'wind-correction': { id: 'wind-correction', name: 'Wind Correction', description: 'Compensa parte do vento no próximo disparo.', cost: 1, delay: 120, maxUses: 2, timing: 'before-shot', effect: 'correct-wind', magnitude: 12 },
  'demolition-charge': { id: 'demolition-charge', name: 'Demolition Charge', description: 'Amplia o raio da próxima explosão.', cost: 2, delay: 300, maxUses: 1, timing: 'before-shot', effect: 'increase-blast-radius', magnitude: 18 },
};

export const CREW_ACTION_ORDER: CrewActionId[] = ['rapid-reload', 'field-repair', 'wind-correction', 'demolition-charge'];
