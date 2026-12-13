import type { GridPosition } from '../core/GridPosition';
import { Maze, type MazeDefinition } from './Maze';
import { Tile } from './Tile';

export class MazeParser {
  static parse(rows: readonly string[]): Maze {
    if (rows.length === 0) {
      throw new Error('Maze cannot be empty.');
    }

    const width = rows[0]!.length;
    if (width === 0) {
      throw new Error('Maze rows cannot be empty.');
    }

    const tiles: Tile[][] = [];
    const ghostSpawns: GridPosition[] = [];
    let playerSpawn: GridPosition | undefined;

    rows.forEach((sourceRow, row) => {
      if (sourceRow.length !== width) {
        throw new Error(
          `Maze must be rectangular. Row ${row} has width ${sourceRow.length}; expected ${width}.`,
        );
      }

      const parsedRow: Tile[] = [];

      [...sourceRow].forEach((symbol, col) => {
        switch (symbol) {
          case '#': parsedRow.push(Tile.Wall); break;
          case 'T': parsedRow.push(Tile.Tunnel); break;
          case '.': parsedRow.push(Tile.Pellet); break;
          case 'o': parsedRow.push(Tile.PowerPellet); break;
          case 'P':
            if (playerSpawn) {
              throw new Error('Maze must contain exactly one player spawn.');
            }
            playerSpawn = { col, row };
            parsedRow.push(Tile.Floor);
            break;
          case 'G':
            ghostSpawns.push({ col, row });
            parsedRow.push(Tile.Floor);
            break;
          case ' ':
            parsedRow.push(Tile.Floor);
            break;
          default:
            throw new Error(`Unsupported maze symbol "${symbol}" at ${col},${row}.`);
        }
      });

      tiles.push(parsedRow);
    });

    if (!playerSpawn) {
      throw new Error('Maze must contain a player spawn (P).');
    }

    const definition: MazeDefinition = {
      width,
      height: rows.length,
      tiles,
      playerSpawn,
      ghostSpawns,
    };

    return new Maze(definition);
  }
}
