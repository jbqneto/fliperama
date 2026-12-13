import { describe, expect, it } from 'vitest';
import { Direction } from '../core/Direction';
import type { GhostState, PlayerState } from '../core/Entity';
import { MazeParser } from '../world/MazeParser';
import { MovementSystem } from './MovementSystem';

function createPlayer(): PlayerState {
  return {
    id: 'player',
    kind: 'player',
    tile: { col: 1, row: 1 },
    position: { col: 1, row: 1 },
    direction: Direction.Right,
    requestedDirection: Direction.Right,
    speedTilesPerSecond: 1,
  };
}

function createGhost(): GhostState {
  return {
    id: 'ghost-1',
    kind: 'ghost',
    personality: 'blinky',
    tile: { col: 0, row: 1 },
    position: { col: 0, row: 1 },
    spawn: { col: 0, row: 1 },
    direction: Direction.Left,
    requestedDirection: Direction.Left,
    speedTilesPerSecond: 1,
    mode: 'scatter',
  };
}

describe('MovementSystem', () => {
  it('moves through walkable tiles', () => {
    const maze = MazeParser.parse(['#####', '#P  #', '#####']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBeCloseTo(1.5);
    expect(player.position.row).toBeCloseTo(1);
  });

  it('does not move through a wall', () => {
    const maze = MazeParser.parse(['#####', '#P# #', '#####']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBe(1);
    expect(player.direction).toBe(Direction.None);
  });

  it('allows an immediate corridor reversal', () => {
    const maze = MazeParser.parse(['#####', '#P  #', '#####']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();

    movement.updateMover(player, 0.4);
    player.requestedDirection = Direction.Left;
    movement.updateMover(player, 0.2);

    expect(player.direction).toBe(Direction.Left);
    expect(player.position.col).toBeCloseTo(1.2);
  });

  it('reports every tile center crossed within a single update', () => {
    const maze = MazeParser.parse(['######', '#P   #', '######']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    const visited: number[] = [];

    // One update long enough to cross several centers at once.
    movement.updateMover(player, 3.5, (_mover, tile) => {
      visited.push(tile.col);
    });

    expect(visited).toEqual([1, 2, 3, 4]);
  });

  it('lets the tile-center handler steer at each intersection it crosses', () => {
    // A long corridor with a branch going down at column 3.
    const maze = MazeParser.parse([
      '######',
      '#P   #',
      '### ##',
      '### ##',
      '######',
    ]);
    const movement = new MovementSystem(maze);
    const player = createPlayer();

    // Handler asks to turn down the moment it is standing on column 3.
    movement.updateMover(player, 4, (mover, tile) => {
      mover.requestedDirection = tile.col === 3 ? Direction.Down : Direction.Right;
    });

    expect(player.tile.col).toBe(3);
    expect(player.direction).toBe(Direction.Down);
    expect(player.position.row).toBeGreaterThan(1);
  });

  it('keeps a closed tunnel blocked for the player', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    player.tile = { col: 0, row: 1 };
    player.position = { col: 0, row: 1 };
    player.direction = Direction.Left;
    player.requestedDirection = Direction.Left;

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBe(0);
    expect(player.direction).toBe(Direction.None);
  });

  it('wraps the player through an open tunnel to the opposite edge', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    maze.setTunnelsOpen(true);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    player.tile = { col: 0, row: 1 };
    player.position = { col: 0, row: 1 };
    player.direction = Direction.Left;
    player.requestedDirection = Direction.Left;

    movement.updateMover(player, 0.5);

    expect(player.position.col).toBeCloseTo(5.5);
    expect(player.position.row).toBeCloseTo(1);
    expect(player.direction).toBe(Direction.Left);
  });

  it('wraps the player through the right-edge tunnel', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    maze.setTunnelsOpen(true);
    const movement = new MovementSystem(maze);
    const player = createPlayer();
    player.tile = { col: 5, row: 1 };
    player.position = { col: 5, row: 1 };
    player.direction = Direction.Right;
    player.requestedDirection = Direction.Right;

    movement.updateMover(player, 1.0);

    expect(player.position.col).toBeCloseTo(0.0);
    expect(player.position.row).toBeCloseTo(1);
    expect(player.direction).toBe(Direction.Right);
  });

  it('never lets a ghost use an open tunnel', () => {
    const maze = MazeParser.parse(['######', 'TP   T', '######']);
    maze.setTunnelsOpen(true);
    const movement = new MovementSystem(maze);
    const ghost = createGhost();

    movement.updateMover(ghost, 0.5);

    expect(ghost.position.col).toBe(0);
    expect(ghost.direction).toBe(Direction.None);
  });
});
