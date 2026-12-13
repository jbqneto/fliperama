export interface GridPosition {
  readonly col: number;
  readonly row: number;
}

export interface MutableGridPosition {
  col: number;
  row: number;
}

export function tileKey(tile: GridPosition): string {
  return `${tile.col},${tile.row}`;
}
