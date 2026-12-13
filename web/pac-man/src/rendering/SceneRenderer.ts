import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GAME_CONFIG } from '../game/config/gameConfig';
import type { GhostState, MoverState } from '../game/core/Entity';
import type { GameState } from '../game/GameState';
import type { Maze } from '../game/world/Maze';
import { GhostModel } from './models/GhostModel';
import { MazeView } from './models/MazeView';
import { PlayerModel } from './models/PlayerModel';
import { PALETTE } from './palette';
import { ResourceBin } from './ResourceBin';

const ENTITY_Y = 0.12;
const CAMERA_TILT_RADIANS = 0.62;
const CAMERA_FIT_MARGIN = 0.9;

interface Snapshot {
  col: number;
  row: number;
}

export class SceneRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null;
  private readonly bin = new ResourceBin();
  private readonly mazeView: MazeView;
  private readonly playerModel: PlayerModel;
  private readonly ghostModels = new Map<string, GhostModel>();
  private readonly resizeObserver: ResizeObserver;

  /** Positions at the end of the previous fixed step, for interpolation. */
  private readonly previous = new Map<string, Snapshot>();
  private lastRenderMs: number | null = null;
  private deathSeconds = 0;

  constructor(
    private readonly container: HTMLElement,
    private readonly state: GameState,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.className = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(PALETTE.background);
    this.scene.fog = new THREE.Fog(PALETTE.background, 26, 48);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);

    this.addLights();

    this.mazeView = new MazeView(this.bin, state.maze);
    this.scene.add(this.mazeView.object);

    this.playerModel = new PlayerModel(this.bin);
    this.scene.add(this.playerModel.object);

    for (const ghost of state.ghosts) {
      const model = new GhostModel(this.bin, ghost.personality);
      this.ghostModels.set(ghost.id, model);
      this.scene.add(model.object);
    }

    this.composer = this.createComposer();
    this.captureSnapshot();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  /**
   * Records where everything is before the simulation advances, so `render`
   * can interpolate between two fixed steps instead of snapping. Called by the
   * game immediately before each fixed update.
   */
  captureSnapshot(): void {
    this.remember(this.state.player);
    for (const ghost of this.state.ghosts) this.remember(ghost);
  }

  private remember(mover: MoverState): void {
    const snapshot = this.previous.get(mover.id);
    if (snapshot) {
      snapshot.col = mover.position.col;
      snapshot.row = mover.position.row;
      return;
    }

    this.previous.set(mover.id, { col: mover.position.col, row: mover.position.row });
  }

  render(interpolationAlpha: number): void {
    const nowMs = performance.now();
    const deltaSeconds = this.lastRenderMs === null
      ? 0
      : Math.min(0.1, (nowMs - this.lastRenderMs) / 1000);
    this.lastRenderMs = nowMs;

    const alpha = Math.min(1, Math.max(0, interpolationAlpha));

    this.syncPlayer(alpha, deltaSeconds);
    this.syncGhosts(alpha, deltaSeconds);
    this.mazeView.update(deltaSeconds);

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private syncPlayer(alpha: number, deltaSeconds: number): void {
    const player = this.state.player;
    const position = this.interpolate(player, alpha);
    this.playerModel.object.position.set(position.col, ENTITY_Y, position.row);

    if (this.state.phase === 'life-lost') {
      this.deathSeconds += deltaSeconds;
      this.playerModel.playDeath(this.deathSeconds / GAME_CONFIG.lifeLostDurationSeconds);
      return;
    }

    if (this.deathSeconds > 0) {
      this.deathSeconds = 0;
      this.playerModel.resetDeath();
    }

    const isMoving = this.state.phase === 'playing' && player.direction !== 'none';
    this.playerModel.update(player.direction, isMoving, deltaSeconds);
  }

  private syncGhosts(alpha: number, deltaSeconds: number): void {
    for (const ghost of this.state.ghosts) {
      const model = this.ghostModels.get(ghost.id);
      if (!model) continue;

      const position = this.interpolate(ghost, alpha);
      model.object.position.set(position.col, ENTITY_Y, position.row);
      model.object.visible = this.state.phase !== 'life-lost';
      model.update(
        ghost.direction,
        ghost.mode,
        this.state.frightenedRemainingSeconds,
        deltaSeconds,
      );
    }
  }

  private interpolate(mover: MoverState, alpha: number): Snapshot {
    const previous = this.previous.get(mover.id);
    if (!previous) return { col: mover.position.col, row: mover.position.row };

    const wrapped = Math.abs(mover.position.col - previous.col) > this.state.maze.width / 2;
    if (wrapped) return { col: mover.position.col, row: mover.position.row };

    return {
      col: previous.col + (mover.position.col - previous.col) * alpha,
      row: previous.row + (mover.position.row - previous.row) * alpha,
    };
  }

  removeCollectible(col: number, row: number): void {
    this.mazeView.remove(col, row);
  }

  restoreAllCollectibles(): void {
    this.mazeView.syncWithMaze();
    this.mazeView.setTunnelGatesOpen(this.state.maze.tunnelsOpen);
  }

  onPlayerDied(): void {
    this.deathSeconds = 0;
  }

  onRespawn(): void {
    this.deathSeconds = 0;
    this.playerModel.resetDeath();
    this.previous.clear();
    this.captureSnapshot();
  }

  onGhostEaten(_ghost: GhostState): void {
    // Visual state follows `ghost.mode`, which the simulation already changed.
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.composer?.dispose();
    this.mazeView.dispose();
    this.bin.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private addLights(): void {
    const ambient = new THREE.AmbientLight(0xa9c4ff, 0.85);

    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(6, 18, 10);

    // A warm bounce from below keeps the walls from going flat black.
    const fill = new THREE.DirectionalLight(0x4d6bff, 0.9);
    fill.position.set(-8, 6, -6);

    this.scene.add(ambient, key, fill);
  }

  private createComposer(): EffectComposer | null {
    try {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      composer.addPass(new UnrealBloomPass(
        new THREE.Vector2(1, 1),
        0.5, // strength
        0.7, // radius
        // A high threshold keeps the glow on pellets and lets the pale ghosts
        // (Pinky especially) keep their own colour instead of blowing to white.
        0.62,
      ));

      return composer;
    } catch {
      // Bloom is a nice-to-have; a device that cannot build the composer still plays.
      return null;
    }
  }

  private resize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.frameCamera(this.state.maze);
  }

  /**
   * Fits the whole maze on screen for the current aspect ratio, so a portrait
   * phone shows the same level a desktop does rather than cropping it.
   */
  private frameCamera(maze: Maze): void {
    const centerX = (maze.width - 1) / 2;
    const centerZ = (maze.height - 1) / 2;

    const halfWidth = maze.width / 2 + CAMERA_FIT_MARGIN;
    const halfHeight = maze.height / 2 + CAMERA_FIT_MARGIN;
    const halfFov = (this.camera.fov * Math.PI) / 180 / 2;

    const distanceForHeight = halfHeight / Math.tan(halfFov);
    const distanceForWidth = halfWidth / (Math.tan(halfFov) * this.camera.aspect);
    const distance = Math.max(distanceForHeight, distanceForWidth);

    this.camera.position.set(
      centerX,
      distance * Math.cos(CAMERA_TILT_RADIANS),
      centerZ + distance * Math.sin(CAMERA_TILT_RADIANS),
    );
    this.camera.lookAt(centerX, 0, centerZ);
  }
}
