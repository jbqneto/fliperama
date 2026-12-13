import type { ChariotState } from '../vehicle/ChariotState';
import { createRacerProgress, type RacerProgress } from './RacerProgress';

export type RacerId = string;
export type RacerControlType = 'player' | 'ai';

export interface RacerState {
  readonly id: RacerId;
  readonly controlType: RacerControlType;
  readonly chariot: ChariotState;
  readonly progress: RacerProgress;
}

export function createRacerState(
  id: RacerId,
  controlType: RacerControlType,
  chariot: ChariotState,
): RacerState {
  return { id, controlType, chariot, progress: createRacerProgress() };
}
