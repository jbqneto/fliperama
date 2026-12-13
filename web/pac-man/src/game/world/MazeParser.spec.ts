import { describe, expect, it } from 'vitest';
import { MazeParser } from './MazeParser';
import { Tile } from './Tile';

describe('MazeParser', () => {
  it('parses a rectangular maze and extracts spawns', () => {
    const maze = MazeParser.parse([
      '#####',
      '#P.G#',
      '#####',
    ]);

    expect(maze.width).toBe(5);
    expect(maze.height).toBe(3);
    expect(maze.playerSpawn).toEqual({ col: 1, row: 1 });
    expect(maze.ghostSpawns).toEqual([{ col: 3, row: 1 }]);
    expect(maze.getTile(2, 1)).toBe(Tile.Pellet);
  });

  it('rejects non-rectangular maps', () => {
    expect(() => MazeParser.parse(['#####', '#P#'])).toThrow(/rectangular/i);
  });

  it('parses the tunnel symbol', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);

    expect(maze.getTile(0, 1)).toBe(Tile.Tunnel);
    expect(maze.getTile(4, 1)).toBe(Tile.Tunnel);
  });

  it('keeps a tunnel cell blocked for everyone until it is opened', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);

    expect(maze.isWalkable(0, 1, 'player')).toBe(false);
    expect(maze.isWalkable(0, 1, 'ghost')).toBe(false);
  });

  it('opens a tunnel cell for the player only, once enabled', () => {
    const maze = MazeParser.parse(['#####', 'T P T', '#####']);
    maze.setTunnelsOpen(true);

    expect(maze.isWalkable(0, 1, 'player')).toBe(true);
    expect(maze.isWalkable(4, 1, 'player')).toBe(true);
    expect(maze.isWalkable(0, 1, 'ghost')).toBe(false);
  });
});
