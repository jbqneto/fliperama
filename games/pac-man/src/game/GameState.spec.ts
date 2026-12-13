import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, ghostSpeedForLevel } from './config/gameConfig';
import { Direction } from './core/Direction';
import { DEFAULT_MAZE, LEVEL_ONE_BONUS_POWER_PELLET } from './data/maze';
import { GameState } from './GameState';
import { MazeParser } from './world/MazeParser';
import { Tile } from './world/Tile';

function createState(): GameState {
  return new GameState(MazeParser.parse(DEFAULT_MAZE));
}

function countPowerPellets(state: GameState): number {
  let total = 0;
  for (let row = 0; row < state.maze.height; row += 1) {
    for (let col = 0; col < state.maze.width; col += 1) {
      if (state.maze.getTile(col, row) === Tile.PowerPellet) total += 1;
    }
  }
  return total;
}

describe('GameState', () => {
  it('starts in ready with a full set of lives', () => {
    const state = createState();

    expect(state.phase).toBe('ready');
    expect(state.lives).toBe(GAME_CONFIG.startingLives);
    expect(state.phaseTimerSeconds).toBe(GAME_CONFIG.readyDurationSeconds);
  });

  it('gives each timed phase its configured duration', () => {
    const state = createState();

    state.enterPhase('life-lost');
    expect(state.phaseTimerSeconds).toBe(GAME_CONFIG.lifeLostDurationSeconds);

    state.enterPhase('level-complete');
    expect(state.phaseTimerSeconds).toBe(GAME_CONFIG.levelCompleteDurationSeconds);

    state.enterPhase('playing');
    expect(state.phaseTimerSeconds).toBe(0);
  });

  it('returns movers to their spawn without refunding eaten pellets', () => {
    const state = createState();
    state.maze.consumeCollectible(1, 1);
    const remaining = state.maze.remainingCollectibles;

    state.player.position = { col: 5, row: 5 };
    state.player.direction = Direction.Up;
    state.ghosts[0]!.mode = 'frightened';
    state.frightenedRemainingSeconds = 4;

    state.resetEntities();

    expect(state.player.position).toEqual(state.maze.playerSpawn);
    expect(state.player.direction).toBe(Direction.None);
    expect(state.ghosts[0]!.mode).toBe('scatter');
    expect(state.frightenedRemainingSeconds).toBe(0);
    expect(state.maze.remainingCollectibles).toBe(remaining);
  });

  it('records a high score when the game ends', () => {
    const state = createState();
    state.score = 1234;

    state.enterPhase('game-over');

    expect(state.highScore).toBe(1234);
  });

  it('restores every pellet and resets progress on a new game', () => {
    const state = createState();
    const total = state.maze.totalCollectibles;
    state.maze.consumeCollectible(1, 1);
    state.score = 500;
    state.lives = 0;
    state.level = 3;

    state.startNewGame();

    expect(state.maze.remainingCollectibles).toBe(total);
    expect(state.score).toBe(0);
    expect(state.lives).toBe(GAME_CONFIG.startingLives);
    expect(state.level).toBe(1);
    expect(state.phase).toBe('ready');
  });

  it('ramps ghost speed up to full only on level 3', () => {
    const full = GAME_CONFIG.ghostSpeedTilesPerSecond;

    expect(ghostSpeedForLevel(1, false)).toBeCloseTo(full * 0.75);
    expect(ghostSpeedForLevel(2, false)).toBeCloseTo(full * 0.95);
    expect(ghostSpeedForLevel(3, false)).toBeCloseTo(full);
    expect(ghostSpeedForLevel(9, false)).toBeCloseTo(full);
  });

  it('ramps frightened ghosts on the same curve', () => {
    const frightened = GAME_CONFIG.frightenedGhostSpeedTilesPerSecond;

    expect(ghostSpeedForLevel(1, true)).toBeCloseTo(frightened * 0.75);
    expect(ghostSpeedForLevel(3, true)).toBeCloseTo(frightened);
  });

  it('spawns ghosts at the level-1 speed', () => {
    const state = createState();

    for (const ghost of state.ghosts) {
      expect(ghost.speedTilesPerSecond).toBeCloseTo(
        GAME_CONFIG.ghostSpeedTilesPerSecond * 0.75,
      );
    }
  });

  it('keeps a fifth power pellet on level 1 and drops it on level 2', () => {
    const state = createState();
    const bonus = LEVEL_ONE_BONUS_POWER_PELLET;

    expect(countPowerPellets(state)).toBe(5);
    expect(state.maze.getTile(bonus.col, bonus.row)).toBe(Tile.PowerPellet);

    state.startNextLevel();

    expect(state.level).toBe(2);
    expect(countPowerPellets(state)).toBe(4);
    // Downgraded, not deleted: the tile still has to be cleared.
    expect(state.maze.getTile(bonus.col, bonus.row)).toBe(Tile.Pellet);
  });

  it('brings the bonus power pellet back when a new game starts', () => {
    const state = createState();
    state.startNextLevel();
    expect(countPowerPellets(state)).toBe(4);

    state.startNewGame();

    expect(countPowerPellets(state)).toBe(5);
  });

  it('refills the maze and keeps the score for the next level', () => {
    const state = createState();
    const total = state.maze.totalCollectibles;
    state.maze.consumeCollectible(1, 1);
    state.score = 500;

    state.startNextLevel();

    expect(state.level).toBe(2);
    expect(state.score).toBe(500);
    expect(state.maze.remainingCollectibles).toBe(total);
  });

  it('opens tunnels once the level reaches the configured threshold, and closes them again on a new game', () => {
    const state = createState();
    expect(state.maze.tunnelsOpen).toBe(false);

    while (state.level < GAME_CONFIG.tunnelsUnlockLevel) {
      state.startNextLevel();
    }
    expect(state.maze.tunnelsOpen).toBe(true);

    state.startNewGame();
    expect(state.maze.tunnelsOpen).toBe(false);
  });
});
