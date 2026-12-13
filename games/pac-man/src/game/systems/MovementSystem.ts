import { DIRECTION_VECTOR, Direction, oppositeDirection } from '../core/Direction';
import type { EntityKind, MoverState } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
import type { Maze } from '../world/Maze';

const CENTER_EPSILON = 0.0001;

/**
 * Called every time a mover stands exactly on a tile center, including centers
 * crossed part-way through a single update.
 *
 * This is the hook an AI (or pellet consumption) must use: a mover travelling
 * fast enough crosses several centers per fixed step, and a decision taken once
 * per frame would be applied to a stale position and miss every intersection in
 * between. Handlers may write `mover.requestedDirection`; it is consumed
 * immediately below.
 */
export type TileCenterHandler = (mover: MoverState, tile: GridPosition) => void;

export class MovementSystem {
  constructor(private readonly maze: Maze) {}

  updateMover(
    mover: MoverState,
    deltaSeconds: number,
    onTileCenter?: TileCenterHandler,
  ): void {
    if (
      mover.requestedDirection !== Direction.None &&
      mover.requestedDirection === oppositeDirection(mover.direction)
    ) {
      mover.direction = mover.requestedDirection;
    }

    let remainingDistance = mover.speedTilesPerSecond * deltaSeconds;
    let safety = 0;

    while (remainingDistance > CENTER_EPSILON && safety < 64) {
      safety += 1;
      this.snapNearCenter(mover);

      if (this.isAtTileCenter(mover)) {
        mover.tile.col = Math.round(mover.position.col);
        mover.tile.row = Math.round(mover.position.row);

        onTileCenter?.(mover, mover.tile);

        if (
          mover.requestedDirection !== Direction.None &&
          this.canMoveFrom(mover.tile.col, mover.tile.row, mover.requestedDirection, mover.kind)
        ) {
          mover.direction = mover.requestedDirection;
        }

        if (
          mover.direction === Direction.None ||
          !this.canMoveFrom(mover.tile.col, mover.tile.row, mover.direction, mover.kind)
        ) {
          mover.direction = Direction.None;
          return;
        }
      }

      const vector = DIRECTION_VECTOR[mover.direction];
      const targetCol =
        vector.col > 0
          ? Math.floor(mover.position.col) + 1
          : vector.col < 0
            ? Math.ceil(mover.position.col) - 1
            : mover.position.col;
      const targetRow =
        vector.row > 0
          ? Math.floor(mover.position.row) + 1
          : vector.row < 0
            ? Math.ceil(mover.position.row) - 1
            : mover.position.row;

      const distanceToNextCenter =
        vector.col !== 0
          ? Math.abs(targetCol - mover.position.col)
          : Math.abs(targetRow - mover.position.row);

      const step = Math.min(remainingDistance, distanceToNextCenter);
      mover.position.col += vector.col * step;
      mover.position.row += vector.row * step;

      if (mover.position.col < 0) {
        mover.position.col += this.maze.width;
      } else if (mover.position.col >= this.maze.width) {
        mover.position.col -= this.maze.width;
      }

      remainingDistance -= step;

      this.snapNearCenter(mover);

      if (step <= CENTER_EPSILON && !this.isAtTileCenter(mover)) {
        return;
      }
    }
  }

  private canMoveFrom(col: number, row: number, direction: Direction, kind: EntityKind): boolean {
    const vector = DIRECTION_VECTOR[direction];
    const nextCol = col + vector.col;
    const nextRow = row + vector.row;
    if (this.maze.isWalkable(nextCol, nextRow, kind)) return true;

    const outOfBounds = nextCol < 0 || nextCol >= this.maze.width;
    return outOfBounds && this.maze.isWalkable(col, row, kind);
  }

  private isAtTileCenter(mover: MoverState): boolean {
    return (
      Math.abs(mover.position.col - Math.round(mover.position.col)) <= CENTER_EPSILON &&
      Math.abs(mover.position.row - Math.round(mover.position.row)) <= CENTER_EPSILON
    );
  }

  private snapNearCenter(mover: MoverState): void {
    const roundedCol = Math.round(mover.position.col);
    const roundedRow = Math.round(mover.position.row);

    if (Math.abs(mover.position.col - roundedCol) <= CENTER_EPSILON) {
      mover.position.col = roundedCol;
    }
    if (Math.abs(mover.position.row - roundedRow) <= CENTER_EPSILON) {
      mover.position.row = roundedRow;
    }
  }
}
