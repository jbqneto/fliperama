export enum Direction {
  None = 'none',
  Up = 'up',
  Down = 'down',
  Left = 'left',
  Right = 'right',
}

export interface DirectionVector {
  readonly col: number;
  readonly row: number;
}

export const DIRECTION_VECTOR: Readonly<Record<Direction, DirectionVector>> = {
  [Direction.None]: { col: 0, row: 0 },
  [Direction.Up]: { col: 0, row: -1 },
  [Direction.Down]: { col: 0, row: 1 },
  [Direction.Left]: { col: -1, row: 0 },
  [Direction.Right]: { col: 1, row: 0 },
};

export const CARDINAL_DIRECTIONS: readonly Direction[] = [
  Direction.Up,
  Direction.Left,
  Direction.Down,
  Direction.Right,
];

export function oppositeDirection(direction: Direction): Direction {
  switch (direction) {
    case Direction.Up: return Direction.Down;
    case Direction.Down: return Direction.Up;
    case Direction.Left: return Direction.Right;
    case Direction.Right: return Direction.Left;
    case Direction.None: return Direction.None;
  }
}
