import { Direction } from './Direction';
import type { GridPosition, MutableGridPosition } from './GridPosition';

export type EntityKind = 'player' | 'ghost';

export interface MoverState {
  readonly id: string;
  readonly kind: EntityKind;
  tile: MutableGridPosition;
  position: MutableGridPosition;
  direction: Direction;
  requestedDirection: Direction;
  speedTilesPerSecond: number;
}

export interface PlayerState extends MoverState {
  readonly kind: 'player';
}

export type GhostPersonality = 'blinky' | 'pinky' | 'inky' | 'clyde';

/**
 * `eaten` ghosts are eyes returning to their spawn tile; they ignore the
 * scatter/chase schedule and cannot hurt or be eaten until they get home.
 */
export type GhostMode = 'scatter' | 'chase' | 'frightened' | 'eaten';

export interface GhostState extends MoverState {
  readonly kind: 'ghost';
  readonly personality: GhostPersonality;
  readonly spawn: GridPosition;
  mode: GhostMode;
}
