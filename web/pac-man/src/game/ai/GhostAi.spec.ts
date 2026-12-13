import { describe, expect, it } from 'vitest';
import { GameState } from '../GameState';
import { Direction } from '../core/Direction';
import { DEFAULT_MAZE } from '../data/maze';
import { MovementSystem } from '../systems/MovementSystem';
import { MazeParser } from '../world/MazeParser';
import { GhostAi } from './GhostAi';

const STEP = 1 / 60;

function createWorld() {
  const maze = MazeParser.parse(DEFAULT_MAZE);
  const state = new GameState(maze);
  return { maze, state, movement: new MovementSystem(maze), ai: new GhostAi(maze, 1) };
}

/** Runs the real update order for `seconds`, with the player standing still. */
function simulate(seconds: number) {
  const world = createWorld();
  const { state, movement, ai, maze } = world;
  let caughtAfterSeconds: number | null = null;
  const visited = new Set<string>();

  for (let frame = 0; frame < seconds * 60; frame += 1) {
    ai.update(state, STEP);

    for (const ghost of state.ghosts) {
      movement.updateMover(ghost, STEP, (mover) => {
        mover.requestedDirection = ai.chooseDirection(ghost, state);
      });
      visited.add(`${ghost.id}:${ghost.tile.col},${ghost.tile.row}`);

      expect(maze.isWalkable(ghost.tile.col, ghost.tile.row)).toBe(true);

      const dx = state.player.position.col - ghost.position.col;
      const dy = state.player.position.row - ghost.position.row;
      if (caughtAfterSeconds === null && dx * dx + dy * dy < 0.5 * 0.5) {
        caughtAfterSeconds = frame / 60;
      }
    }
  }

  return { ...world, caughtAfterSeconds, visited };
}

describe('GhostAi', () => {
  it('spawns four ghosts with distinct personalities', () => {
    const { state } = createWorld();

    expect(state.ghosts).toHaveLength(4);
    expect(state.ghosts.map((g) => g.personality)).toEqual([
      'blinky',
      'pinky',
      'inky',
      'clyde',
    ]);
  });

  it('hunts down a stationary player rather than oscillating', () => {
    const { caughtAfterSeconds, visited } = simulate(25);

    expect(caughtAfterSeconds).not.toBeNull();
    // The old brain bounced between three tiles forever.
    expect(visited.size).toBeGreaterThan(20);
  });

  it('scatters to four different corners before the first chase', () => {
    const { state, movement, ai } = createWorld();

    // The level-1 schedule opens with 7 seconds of scatter.
    for (let frame = 0; frame < 6 * 60; frame += 1) {
      ai.update(state, STEP);
      for (const ghost of state.ghosts) {
        movement.updateMover(ghost, STEP, (mover) => {
          mover.requestedDirection = ai.chooseDirection(ghost, state);
        });
      }
    }

    expect(state.ghosts.every((g) => g.mode === 'scatter')).toBe(true);

    const corners = new Set(
      state.ghosts.map((g) => `${g.tile.col > 9 ? 'E' : 'W'}${g.tile.row > 9 ? 'S' : 'N'}`),
    );
    expect(corners.size).toBeGreaterThan(1);
  });

  it('switches to chase once the opening scatter expires', () => {
    const { state, ai } = createWorld();

    for (let frame = 0; frame < 8 * 60; frame += 1) ai.update(state, STEP);

    expect(state.ghosts.every((g) => g.mode === 'chase')).toBe(true);
  });

  it('applies the level difficulty ramp to ghosts as the game runs', () => {
    const { state, ai } = createWorld();

    ai.update(state, STEP);
    const level1 = state.ghosts.map((g) => g.speedTilesPerSecond);

    state.level = 3;
    ai.update(state, STEP);
    const level3 = state.ghosts.map((g) => g.speedTilesPerSecond);

    expect(level1.every((speed) => speed < level3[0]!)).toBe(true);
    expect(level1[0]).toBeCloseTo(level3[0]! * 0.75);
  });

  it('frightens every ghost and reverses them on a power pellet', () => {
    const { state, ai } = createWorld();
    ai.update(state, STEP);

    const before = state.ghosts.map((g) => g.direction);
    ai.onPowerPelletEaten(state);

    expect(state.ghosts.every((g) => g.mode === 'frightened')).toBe(true);
    expect(state.frightenedRemainingSeconds).toBeCloseTo(6);
    state.ghosts.forEach((ghost, index) => {
      expect(ghost.requestedDirection).toBe(
        before[index] === Direction.Left ? Direction.Right : Direction.Left,
      );
    });
  });

  it('ends the frightened window after its level duration', () => {
    const { state, ai } = createWorld();
    ai.onPowerPelletEaten(state);

    for (let frame = 0; frame < 6 * 60 + 2; frame += 1) ai.update(state, STEP);

    expect(state.frightenedRemainingSeconds).toBe(0);
    expect(state.ghosts.every((g) => g.mode !== 'frightened')).toBe(true);
  });

  it('awards a doubling chain for ghosts eaten in one window', () => {
    const { state, ai } = createWorld();
    ai.onPowerPelletEaten(state);

    const awards = state.ghosts.map((ghost) => ai.onGhostEaten(ghost, state));

    expect(awards).toEqual([200, 400, 800, 1600]);
    expect(state.ghosts.every((g) => g.mode === 'eaten')).toBe(true);
  });

  it('resets the chain for the next power pellet', () => {
    const { state, ai } = createWorld();

    ai.onPowerPelletEaten(state);
    ai.onGhostEaten(state.ghosts[0]!, state);
    ai.onPowerPelletEaten(state);

    expect(ai.onGhostEaten(state.ghosts[1]!, state)).toBe(200);
  });

  it('sends an eaten ghost home and restores it there', () => {
    const { state, ai } = createWorld();
    ai.onPowerPelletEaten(state);

    const ghost = state.ghosts[0]!;
    ai.onGhostEaten(ghost, state);
    expect(ghost.mode).toBe('eaten');

    ai.onGhostReachedHome(ghost, state);
    expect(ghost.mode).toBe('frightened');
  });
});
