import { GAME_CONFIG, ghostSpeedForLevel } from './config/gameConfig';
import { Direction } from './core/Direction';
import type { GhostPersonality, GhostState, PlayerState } from './core/Entity';
import { LEVEL_ONE_BONUS_POWER_PELLET } from './data/maze';
import type { Maze } from './world/Maze';

/**
 * Mutually exclusive phases. Valid transitions:
 *
 *   ready            -> playing
 *   playing          -> paused | life-lost | level-complete
 *   paused           -> playing
 *   life-lost        -> ready (lives remain) | game-over
 *   level-complete   -> ready (next level)
 *   game-over        -> ready (new game, on confirm)
 */
export type GamePhase =
  | 'ready'
  | 'playing'
  | 'paused'
  | 'life-lost'
  | 'level-complete'
  | 'game-over';

/** Spawn order decides personality; matches the classic release order. */
const PERSONALITY_ORDER: readonly GhostPersonality[] = [
  'blinky',
  'pinky',
  'inky',
  'clyde',
];

export class GameState {
  readonly player: PlayerState;
  readonly ghosts: GhostState[];

  phase: GamePhase = 'ready';
  /** Counts down in fixed-step seconds; drives ready/life-lost/level-complete. */
  phaseTimerSeconds: number = GAME_CONFIG.readyDurationSeconds;
  score = 0;
  highScore = 0;
  lives: number = GAME_CONFIG.startingLives;
  level = 1;

  /** Seconds left of the current frightened window; 0 when not frightened. */
  frightenedRemainingSeconds = 0;
  /** How many ghosts were eaten during the current frightened window. */
  ghostsEatenThisFright = 0;

  constructor(readonly maze: Maze) {
    this.player = {
      id: 'player',
      kind: 'player',
      tile: { ...maze.playerSpawn },
      position: { ...maze.playerSpawn },
      direction: Direction.None,
      requestedDirection: Direction.None,
      speedTilesPerSecond: GAME_CONFIG.playerSpeedTilesPerSecond,
    };

    this.ghosts = maze.ghostSpawns.map((spawn, index) => ({
      id: `ghost-${index + 1}`,
      kind: 'ghost' as const,
      personality: PERSONALITY_ORDER[index % PERSONALITY_ORDER.length]!,
      tile: { ...spawn },
      position: { ...spawn },
      spawn: { ...spawn },
      direction: index % 2 === 0 ? Direction.Left : Direction.Right,
      requestedDirection: Direction.None,
      speedTilesPerSecond: ghostSpeedForLevel(1, false),
      mode: 'scatter' as const,
    }));

    this.applyLevelRules();
  }

  /** Puts every mover back on its spawn tile without touching score or pellets. */
  resetEntities(): void {
    this.player.tile = { ...this.maze.playerSpawn };
    this.player.position = { ...this.maze.playerSpawn };
    this.player.direction = Direction.None;
    this.player.requestedDirection = Direction.None;
    this.player.speedTilesPerSecond = GAME_CONFIG.playerSpeedTilesPerSecond;

    this.ghosts.forEach((ghost, index) => {
      ghost.tile = { ...ghost.spawn };
      ghost.position = { ...ghost.spawn };
      ghost.direction = index % 2 === 0 ? Direction.Left : Direction.Right;
      ghost.requestedDirection = Direction.None;
      ghost.mode = 'scatter';
      ghost.speedTilesPerSecond = ghostSpeedForLevel(this.level, false);
    });

    this.frightenedRemainingSeconds = 0;
    this.ghostsEatenThisFright = 0;
  }

  startNewGame(): void {
    this.maze.reset();
    this.score = 0;
    this.lives = GAME_CONFIG.startingLives;
    this.level = 1;
    this.applyLevelRules();
    this.resetEntities();
    this.enterPhase('ready');
  }

  startNextLevel(): void {
    this.maze.reset();
    this.level += 1;
    this.applyLevelRules();
    this.resetEntities();
    this.enterPhase('ready');
  }

  /**
   * Per-level maze tuning, applied on top of a freshly reset maze.
   *
   * Level 1 keeps a fifth power pellet as a training wheel; from level 2 it
   * drops back to an ordinary pellet, so the tile still has to be cleared.
   */
  private applyLevelRules(): void {
    if (this.level >= 2) {
      this.maze.downgradePowerPellet(
        LEVEL_ONE_BONUS_POWER_PELLET.col,
        LEVEL_ONE_BONUS_POWER_PELLET.row,
      );
    }

    this.maze.setTunnelsOpen(this.level >= GAME_CONFIG.tunnelsUnlockLevel);
  }

  enterPhase(phase: GamePhase): void {
    this.phase = phase;
    this.phaseTimerSeconds = GameState.phaseDuration(phase);

    if (phase === 'game-over') {
      this.highScore = Math.max(this.highScore, this.score);
    }
  }

  private static phaseDuration(phase: GamePhase): number {
    switch (phase) {
      case 'ready': return GAME_CONFIG.readyDurationSeconds;
      case 'life-lost': return GAME_CONFIG.lifeLostDurationSeconds;
      case 'level-complete': return GAME_CONFIG.levelCompleteDurationSeconds;
      default: return 0;
    }
  }
}
