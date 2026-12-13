import { SceneRenderer } from '../rendering/SceneRenderer';
import { Hud } from '../ui/Hud';
import { GhostAi } from './ai/GhostAi';
import { GAME_CONFIG } from './config/gameConfig';
import type { GhostState } from './core/Entity';
import { DEFAULT_MAZE } from './data/maze';
import { GameLoop } from './GameLoop';
import { GameState } from './GameState';
import { InputSystem } from './input/InputSystem';
import { CollisionSystem } from './systems/CollisionSystem';
import { MovementSystem } from './systems/MovementSystem';
import { PelletSystem } from './systems/PelletSystem';
import { MazeParser } from './world/MazeParser';

export class Game {
  private readonly shell: HTMLDivElement;
  private readonly state: GameState;
  private readonly input = new InputSystem();
  private readonly movement: MovementSystem;
  private readonly pelletSystem: PelletSystem;
  private readonly collisionSystem = new CollisionSystem();
  private readonly ghostAi: GhostAi;
  private readonly sceneRenderer: SceneRenderer;
  private readonly hud: Hud;
  private readonly loop: GameLoop;
  private disposed = false;

  constructor(private readonly host: HTMLElement) {
    const maze = MazeParser.parse(DEFAULT_MAZE);
    this.state = new GameState(maze);

    this.shell = document.createElement('div');
    this.shell.className = 'game-shell';
    this.host.appendChild(this.shell);

    this.movement = new MovementSystem(maze);
    this.pelletSystem = new PelletSystem(maze);
    this.ghostAi = new GhostAi(maze, this.state.level);
    this.sceneRenderer = new SceneRenderer(this.shell, this.state);
    this.hud = new Hud(this.shell, this.input);

    this.loop = new GameLoop(
      GAME_CONFIG.fixedStepSeconds,
      GAME_CONFIG.maxFrameDeltaSeconds,
      {
        update: (deltaSeconds) => this.update(deltaSeconds),
        render: (alpha) => this.render(alpha),
      },
    );
  }

  start(): void {
    if (this.disposed) throw new Error('Cannot start a disposed game.');

    this.state.enterPhase('ready');
    this.input.attach();
    this.loop.start();
  }

  dispose(): void {
    if (this.disposed) return;

    this.disposed = true;
    this.loop.stop();
    this.input.detach();
    this.sceneRenderer.dispose();
    this.hud.dispose();
    this.shell.remove();
  }

  private update(deltaSeconds: number): void {
    // Snapshot before anything moves, so rendering can interpolate between steps.
    this.sceneRenderer.captureSnapshot();

    // 1. read input intent
    this.input.update(deltaSeconds);
    this.applyActions();

    switch (this.state.phase) {
      case 'playing':
        this.updatePlaying(deltaSeconds);
        break;
      case 'ready':
      case 'life-lost':
      case 'level-complete':
        this.advancePhaseTimer(deltaSeconds);
        break;
      case 'paused':
      case 'game-over':
        break;
    }
  }

  private updatePlaying(deltaSeconds: number): void {
    // 2. advance global mode schedule and frightened timer
    this.ghostAi.update(this.state, deltaSeconds);

    // 3-4. player movement, eating pellets at every center it crosses
    this.state.player.requestedDirection = this.input.direction;
    this.movement.updateMover(this.state.player, deltaSeconds, (_mover, tile) => {
      this.consumePelletAt(tile.col, tile.row);
    });

    // 5-6. ghost decisions taken at each center, then movement
    for (const ghost of this.state.ghosts) {
      this.movement.updateMover(ghost, deltaSeconds, (mover) => {
        mover.requestedDirection = this.ghostAi.chooseDirection(ghost, this.state);
      });

      if (ghost.mode === 'eaten' && this.reachedHome(ghost)) {
        this.ghostAi.onGhostReachedHome(ghost, this.state);
      }
    }

    // 7. player/ghost interactions
    for (const ghost of this.state.ghosts) {
      if (!this.collisionSystem.playerTouchesGhost(this.state.player, ghost)) {
        continue;
      }

      if (ghost.mode === 'frightened') {
        this.state.score += this.ghostAi.onGhostEaten(ghost, this.state);
        this.sceneRenderer.onGhostEaten(ghost);
        continue;
      }

      if (ghost.mode !== 'eaten') {
        this.loseLife();
        return;
      }
    }

    // 8. level state transition
    if (this.state.maze.remainingCollectibles === 0) {
      this.state.enterPhase('level-complete');
    }
  }

  private consumePelletAt(col: number, row: number): void {
    const result = this.pelletSystem.consumeAt(col, row);
    if (result.scoreDelta === 0) return;

    this.state.score += result.scoreDelta;

    if (result.consumedAt) {
      this.sceneRenderer.removeCollectible(
        result.consumedAt.col,
        result.consumedAt.row,
      );
    }

    if (result.powerPelletConsumed) {
      this.ghostAi.onPowerPelletEaten(this.state);
    }
  }

  private reachedHome(ghost: GhostState): boolean {
    return (
      Math.abs(ghost.position.col - ghost.spawn.col) < 0.1 &&
      Math.abs(ghost.position.row - ghost.spawn.row) < 0.1
    );
  }

  private loseLife(): void {
    this.state.lives -= 1;
    this.state.enterPhase('life-lost');
    this.sceneRenderer.onPlayerDied();
  }

  /** Drives the timed phases; every duration comes from the fixed step. */
  private advancePhaseTimer(deltaSeconds: number): void {
    this.state.phaseTimerSeconds -= deltaSeconds;
    if (this.state.phaseTimerSeconds > 0) return;

    switch (this.state.phase) {
      case 'ready':
        this.state.enterPhase('playing');
        break;

      case 'life-lost':
        if (this.state.lives > 0) {
          this.respawn();
        } else {
          this.state.enterPhase('game-over');
        }
        break;

      case 'level-complete':
        this.state.startNextLevel();
        this.ghostAi.reset(this.state.level);
        this.input.clearDirection();
        this.sceneRenderer.restoreAllCollectibles();
        this.sceneRenderer.onRespawn();
        break;

      default:
        break;
    }
  }

  private respawn(): void {
    this.state.resetEntities();
    this.ghostAi.reset(this.state.level);
    this.input.clearDirection();
    this.sceneRenderer.onRespawn();
    this.state.enterPhase('ready');
  }

  private applyActions(): void {
    for (const action of this.input.takeActions()) {
      if (action === 'pause') this.togglePause();
      if (action === 'confirm') this.confirm();
    }
  }

  private togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
    }
  }

  private confirm(): void {
    if (this.state.phase !== 'game-over') return;

    this.state.startNewGame();
    this.ghostAi.reset(this.state.level);
    this.input.clearDirection();
    this.sceneRenderer.restoreAllCollectibles();
    this.sceneRenderer.onRespawn();
  }

  private render(interpolationAlpha: number): void {
    this.sceneRenderer.render(interpolationAlpha);
    this.hud.update(this.state);
  }
}
