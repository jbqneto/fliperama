import { DIRECTION_VECTOR, Direction } from '../core/Direction';
import type { GhostPersonality, GhostState, PlayerState } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
import type { Maze } from '../world/Maze';

export interface GhostTargetContext {
  readonly ghost: GhostState;
  readonly player: PlayerState;
  /** Inky's target depends on Blinky's position; undefined if Blinky is absent. */
  readonly blinky: GhostState | undefined;
  readonly maze: Maze;
}

export interface GhostTargetStrategy {
  getTarget(context: GhostTargetContext): GridPosition;
}

/** Each ghost retreats to its own corner during scatter, which is what breaks up
 *  the pack and gives the player breathing room. */
export function scatterTarget(
  personality: GhostPersonality,
  maze: Maze,
): GridPosition {
  switch (personality) {
    case 'blinky': return { col: maze.width - 2, row: 1 };
    case 'pinky': return { col: 1, row: 1 };
    case 'inky': return { col: maze.width - 2, row: maze.height - 2 };
    case 'clyde': return { col: 1, row: maze.height - 2 };
  }
}

/**
 * The tile `steps` ahead of the player.
 *
 * Reproduces the original's overflow quirk: when the player faces up, the
 * offset is applied up *and* left. It is a bug in the arcade ROM, but it is
 * load-bearing for how Pinky and Inky feel, so it is kept deliberately.
 */
function tileAhead(player: PlayerState, steps: number): GridPosition {
  const vector = DIRECTION_VECTOR[player.direction];
  const col = player.tile.col + vector.col * steps;
  const row = player.tile.row + vector.row * steps;

  return player.direction === Direction.Up
    ? { col: col - steps, row }
    : { col, row };
}

const blinkyStrategy: GhostTargetStrategy = {
  getTarget: ({ player }) => ({ ...player.tile }),
};

const pinkyStrategy: GhostTargetStrategy = {
  getTarget: ({ player }) => tileAhead(player, 4),
};

const inkyStrategy: GhostTargetStrategy = {
  getTarget: ({ player, blinky }) => {
    const pivot = tileAhead(player, 2);
    if (!blinky) return pivot;

    // Vector from Blinky to the pivot, doubled.
    return {
      col: pivot.col * 2 - blinky.tile.col,
      row: pivot.row * 2 - blinky.tile.row,
    };
  },
};

const CLYDE_SHY_RADIUS_TILES = 8;

const clydeStrategy: GhostTargetStrategy = {
  getTarget: ({ ghost, player, maze }) => {
    const dx = ghost.tile.col - player.tile.col;
    const dy = ghost.tile.row - player.tile.row;
    const isFarAway =
      dx * dx + dy * dy >= CLYDE_SHY_RADIUS_TILES * CLYDE_SHY_RADIUS_TILES;

    return isFarAway ? { ...player.tile } : scatterTarget('clyde', maze);
  },
};

const STRATEGIES: Readonly<Record<GhostPersonality, GhostTargetStrategy>> = {
  blinky: blinkyStrategy,
  pinky: pinkyStrategy,
  inky: inkyStrategy,
  clyde: clydeStrategy,
};

export function chaseTargetFor(context: GhostTargetContext): GridPosition {
  return STRATEGIES[context.ghost.personality].getTarget(context);
}
