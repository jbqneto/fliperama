import {
  CARDINAL_DIRECTIONS,
  DIRECTION_VECTOR,
  Direction,
  oppositeDirection,
} from '../core/Direction';
import type { GhostState } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
import type { Maze } from '../world/Maze';

/**
 * Chooses which way a ghost leaves the tile it is standing on.
 *
 * Rules, matching the arcade:
 * - a ghost may not reverse unless the tile is a dead end;
 * - it picks the legal exit whose neighbour tile is closest to its target,
 *   measured as straight-line (Euclidean) distance;
 * - ties break in the fixed order up, left, down, right.
 *
 * Frightened ghosts ignore the target and wander with a seeded generator, so
 * runs stay reproducible in tests.
 */
export class GhostDecisionSystem {
  private randomState: number;

  constructor(private readonly maze: Maze, seed = 0x2545f491) {
    this.randomState = seed >>> 0;
  }

  reset(seed = 0x2545f491): void {
    this.randomState = seed >>> 0;
  }

  decide(ghost: GhostState, target: GridPosition | null): Direction {
    const candidates = this.legalExits(ghost);
    if (candidates.length === 0) return Direction.None;
    if (candidates.length === 1) return candidates[0]!;

    if (target === null) {
      return candidates[this.nextRandomIndex(candidates.length)]!;
    }

    let best = candidates[0]!;
    let bestDistance = Number.POSITIVE_INFINITY;

    // CARDINAL_DIRECTIONS is ordered up, left, down, right, and `legalExits`
    // preserves that order, so a strict `<` keeps the classic tie-break.
    for (const direction of candidates) {
      const vector = DIRECTION_VECTOR[direction];
      const dx = ghost.tile.col + vector.col - target.col;
      const dy = ghost.tile.row + vector.row - target.row;
      const distance = dx * dx + dy * dy;

      if (distance < bestDistance) {
        bestDistance = distance;
        best = direction;
      }
    }

    return best;
  }

  private legalExits(ghost: GhostState): Direction[] {
    const walkable = CARDINAL_DIRECTIONS.filter((direction) => {
      const vector = DIRECTION_VECTOR[direction];
      return this.maze.isWalkable(
        ghost.tile.col + vector.col,
        ghost.tile.row + vector.row,
        'ghost',
      );
    });

    const reverse = oppositeDirection(ghost.direction);
    const forward = walkable.filter((direction) => direction !== reverse);

    // Only a dead end justifies turning around.
    return forward.length > 0 ? forward : walkable;
  }

  /** Deterministic 32-bit xorshift; gameplay must never depend on Math.random. */
  private nextRandomIndex(length: number): number {
    let x = this.randomState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.randomState = x >>> 0;

    return this.randomState % length;
  }
}
