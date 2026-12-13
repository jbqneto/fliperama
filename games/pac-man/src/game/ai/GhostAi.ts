import { GAME_CONFIG, ghostSpeedForLevel } from '../config/gameConfig';
import { Direction, oppositeDirection } from '../core/Direction';
import type { GhostState } from '../core/Entity';
import type { GridPosition } from '../core/GridPosition';
import type { GameState } from '../GameState';
import type { Maze } from '../world/Maze';
import { GhostDecisionSystem } from './GhostDecisionSystem';
import { GhostModeScheduler, frightenedDurationForLevel } from './GhostModeScheduler';
import { chaseTargetFor, scatterTarget } from './GhostTargetStrategy';

/**
 * Composition root for ghost behaviour. It owns the global mode schedule and
 * delegates targeting and intersection choice, so a personality can change
 * without touching movement, and the schedule can change without touching
 * personalities.
 */
export class GhostAi {
  private readonly scheduler: GhostModeScheduler;
  private readonly decisions: GhostDecisionSystem;

  constructor(private readonly maze: Maze, level = 1) {
    this.scheduler = new GhostModeScheduler(level);
    this.decisions = new GhostDecisionSystem(maze);
  }

  reset(level: number): void {
    this.scheduler.reset(level);
    this.decisions.reset();
  }

  /** Advances mode timers and keeps every ghost's mode and speed in sync. */
  update(state: GameState, deltaSeconds: number): void {
    let forceReversal = false;

    if (state.frightenedRemainingSeconds > 0) {
      state.frightenedRemainingSeconds -= deltaSeconds;
      if (state.frightenedRemainingSeconds <= 0) {
        state.frightenedRemainingSeconds = 0;
        state.ghostsEatenThisFright = 0;
      }
    } else if (this.scheduler.update(deltaSeconds)) {
      // Ghosts turn around whenever the global mode flips.
      forceReversal = true;
    }

    const scheduled = this.scheduler.currentMode;
    const frightened = state.frightenedRemainingSeconds > 0;

    for (const ghost of state.ghosts) {
      if (ghost.mode === 'eaten') {
        ghost.speedTilesPerSecond = GAME_CONFIG.eatenGhostSpeedTilesPerSecond;
        continue;
      }

      ghost.mode = frightened ? 'frightened' : scheduled;
      ghost.speedTilesPerSecond = ghostSpeedForLevel(state.level, frightened);

      if (forceReversal) this.reverse(ghost);
    }
  }

  /** Called by the movement system at every tile center a ghost stands on. */
  chooseDirection(ghost: GhostState, state: GameState): Direction {
    return this.decisions.decide(ghost, this.targetFor(ghost, state));
  }

  /** Null target means "wander", used while frightened. */
  private targetFor(ghost: GhostState, state: GameState): GridPosition | null {
    if (ghost.mode === 'eaten') return ghost.spawn;
    if (ghost.mode === 'frightened') return null;
    if (ghost.mode === 'scatter') return scatterTarget(ghost.personality, this.maze);

    return chaseTargetFor({
      ghost,
      player: state.player,
      blinky: state.ghosts.find((g) => g.personality === 'blinky'),
      maze: this.maze,
    });
  }

  onPowerPelletEaten(state: GameState): void {
    const duration = frightenedDurationForLevel(state.level);
    if (duration <= 0) return;

    state.frightenedRemainingSeconds = duration;
    state.ghostsEatenThisFright = 0;

    for (const ghost of state.ghosts) {
      if (ghost.mode === 'eaten') continue;
      ghost.mode = 'frightened';
      ghost.speedTilesPerSecond = ghostSpeedForLevel(state.level, true);
      this.reverse(ghost);
    }
  }

  /** Returns the score awarded for this ghost: 200, 400, 800, then 1600. */
  onGhostEaten(ghost: GhostState, state: GameState): number {
    ghost.mode = 'eaten';
    ghost.speedTilesPerSecond = GAME_CONFIG.eatenGhostSpeedTilesPerSecond;

    const award =
      GAME_CONFIG.ghostEatenBaseScore * 2 ** state.ghostsEatenThisFright;
    state.ghostsEatenThisFright += 1;

    return award;
  }

  /** An eaten ghost that reached its spawn rejoins the normal schedule. */
  onGhostReachedHome(ghost: GhostState, state: GameState): void {
    const frightened = state.frightenedRemainingSeconds > 0;
    ghost.mode = frightened ? 'frightened' : this.scheduler.currentMode;
    ghost.speedTilesPerSecond = ghostSpeedForLevel(state.level, frightened);
  }

  private reverse(ghost: GhostState): void {
    if (ghost.direction === Direction.None) return;
    ghost.requestedDirection = oppositeDirection(ghost.direction);
  }
}
