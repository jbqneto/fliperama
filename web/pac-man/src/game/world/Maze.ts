import type { EntityKind } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
import { tileKey } from '../core/GridPosition';
import { Tile } from './Tile';

export interface MazeDefinition {
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly (readonly Tile[])[];
  readonly playerSpawn: GridPosition;
  readonly ghostSpawns: readonly GridPosition[];
}

export class Maze {
  readonly width: number;
  readonly height: number;
  readonly playerSpawn: GridPosition;
  readonly ghostSpawns: readonly GridPosition[];

  private readonly initialTiles: readonly (readonly Tile[])[];
  private tiles: Tile[][];
  private collectibleTiles = new Set<string>();
  private tunnelsOpenState = false;

  constructor(definition: MazeDefinition) {
    this.width = definition.width;
    this.height = definition.height;
    this.playerSpawn = definition.playerSpawn;
    this.ghostSpawns = definition.ghostSpawns;
    this.initialTiles = definition.tiles.map((row) => [...row]);
    this.tiles = [];
    this.reset();
  }

  /** Restores every collectible, for a new level or a new game. */
  reset(): void {
    this.tiles = this.initialTiles.map((row) => [...row]);
    this.collectibleTiles = new Set<string>();

    for (let row = 0; row < this.height; row += 1) {
      for (let col = 0; col < this.width; col += 1) {
        const tile = this.tiles[row]?.[col];
        if (tile === Tile.Pellet || tile === Tile.PowerPellet) {
          this.collectibleTiles.add(tileKey({ col, row }));
        }
      }
    }
  }

  /**
   * Turns a power pellet into an ordinary one, for per-level tuning. The tile
   * stays collectible, so clearing the level still requires eating it.
   * Returns false when the tile was not a power pellet.
   */
  downgradePowerPellet(col: number, row: number): boolean {
    if (this.getTile(col, row) !== Tile.PowerPellet) return false;

    this.tiles[row]![col] = Tile.Pellet;
    return true;
  }

  get totalCollectibles(): number {
    return this.initialTiles.reduce(
      (total, row) =>
        total + row.filter((t) => t === Tile.Pellet || t === Tile.PowerPellet).length,
      0,
    );
  }

  getTile(col: number, row: number): Tile {
    if (row < 0 || row >= this.height || col < 0 || col >= this.width) {
      return Tile.Wall;
    }

    return this.tiles[row]?.[col] ?? Tile.Wall;
  }

  get tunnelsOpen(): boolean {
    return this.tunnelsOpenState;
  }

  setTunnelsOpen(open: boolean): void {
    this.tunnelsOpenState = open;
  }

  isWalkable(col: number, row: number, kind: EntityKind = 'ghost'): boolean {
    const tile = this.getTile(col, row);
    if (tile === Tile.Wall) return false;
    if (tile === Tile.Tunnel) return this.tunnelsOpenState && kind === 'player';
    return true;
  }

  consumeCollectible(col: number, row: number): Tile.Pellet | Tile.PowerPellet | null {
    const tile = this.getTile(col, row);
    if (tile !== Tile.Pellet && tile !== Tile.PowerPellet) {
      return null;
    }

    const key = tileKey({ col, row });
    if (!this.collectibleTiles.delete(key)) {
      return null;
    }

    this.tiles[row]![col] = Tile.Floor;
    return tile;
  }

  get remainingCollectibles(): number {
    return this.collectibleTiles.size;
  }
}
