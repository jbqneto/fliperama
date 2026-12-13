import { AiRacerController } from '../game/ai/AiRacerController';
import { AI_DIFFICULTY_PROFILES, type AiPersonality } from '../game/ai/AiDifficultyProfile';
import { observeRacer, type AiWorldSnapshot } from '../game/ai/AiWorldSnapshot';
import { RacerContactSystem } from '../game/collision/RacerContactSystem';
import { GameLoop } from '../game/GameLoop';
import { GAME_CONFIG } from '../game/config/GameConfig';
import { InputSystem } from '../game/input/InputSystem';
import { createRacerState, type RacerState } from '../game/race/RacerState';
import { RaceProgressSystem } from '../game/race/RaceProgressSystem';
import { createRaceState, rankRacers } from '../game/race/RaceState';
import { createPrototypeRacingLine } from '../game/track/PrototypeOvalRacingLineFactory';
import {
  getRandomPrototypeTrackLayout,
  PrototypeTrack,
  type PrototypeTrackLayout,
} from '../game/track/PrototypeTrack';
import { ArcadeChariotController } from '../game/vehicle/ArcadeChariotController';
import { createChariotState } from '../game/vehicle/ChariotState';
import { AiRacingDebugView } from '../rendering/debug/AiRacingDebugView';
import { ART_DIRECTION } from '../rendering/core/ArtDirection';
import { FollowCamera } from '../rendering/FollowCamera';
import { GrecoRomanEnvironmentView } from '../rendering/environment/GrecoRomanEnvironmentView';
import { RacerView } from '../rendering/racers/RacerView';
import { ThreeRenderer } from '../rendering/ThreeRenderer';
import { DebugHud } from '../ui/DebugHud';

const AI_PERSONALITIES: readonly AiPersonality[] = [
  {
    aggression: 0.25,
    riskTolerance: 0.2,
    preferredLateralBias: -1.2,
    overtakePatience: 0.8,
    driftPreference: 0.2,
  },
  {
    aggression: 0.5,
    riskTolerance: 0.4,
    preferredLateralBias: 1,
    overtakePatience: 0.5,
    driftPreference: 0.5,
  },
  {
    aggression: 0.72,
    riskTolerance: 0.55,
    preferredLateralBias: 0.5,
    overtakePatience: 0.3,
    driftPreference: 0.8,
  },
];
const AI_COLORS = [
  ART_DIRECTION.palette.factionRed,
  ART_DIRECTION.palette.factionBlue,
  ART_DIRECTION.palette.factionGreen,
] as const;

export class GameApp {
  private readonly shell = document.createElement('main');
  private readonly input = new InputSystem();
  private readonly renderer: ThreeRenderer;
  private readonly track: PrototypeTrack;
  private readonly trackLayout: PrototypeTrackLayout;
  private readonly environment: GrecoRomanEnvironmentView;
  private readonly racingLine;
  private readonly chariotController: ArcadeChariotController;
  private readonly cameraController: FollowCamera;
  private readonly hud: DebugHud;
  private readonly loop: GameLoop;
  private readonly contactSystem = new RacerContactSystem(GAME_CONFIG.ai.contact);
  private readonly progressSystem = new RaceProgressSystem(3);
  private readonly raceState = createRaceState(GAME_CONFIG.ai.race.laps);
  private readonly aiRacers: readonly RacerState[];
  private readonly aiControllers: readonly AiRacerController[];
  private readonly views: readonly RacerView[];
  private readonly debugView: AiRacingDebugView;
  private readonly aiLapCounts = [0, 0, 0];
  private player: RacerState;
  private disposed = false;
  private elapsedSeconds = 0;
  private lastRenderTimeSeconds = performance.now() / 1000;

  constructor(private readonly host: HTMLElement) {
    this.shell.className = 'game-shell';
    this.host.appendChild(this.shell);
    this.renderer = new ThreeRenderer(this.shell);
    this.trackLayout = getRandomPrototypeTrackLayout();
    this.track = new PrototypeTrack(GAME_CONFIG.track, this.trackLayout);
    this.racingLine = createPrototypeRacingLine(this.trackLayout, {
      maxSpeed: GAME_CONFIG.vehicle.maxForwardSpeed,
      lateralCapability: GAME_CONFIG.ai.racingLine.lateralCapability,
      acceleration: GAME_CONFIG.vehicle.acceleration,
      braking: GAME_CONFIG.vehicle.brakingDeceleration,
      samplesPerSegment: GAME_CONFIG.ai.racingLine.samplesPerSegment,
    });
    this.environment = new GrecoRomanEnvironmentView(GAME_CONFIG.track, this.trackLayout);
    this.renderer.scene.add(this.environment.root);
    this.debugView = new AiRacingDebugView(this.racingLine);
    this.renderer.scene.add(this.debugView.root);
    this.player = createRacerState('player', 'player', this.createSpawnState(0));
    this.chariotController = new ArcadeChariotController(GAME_CONFIG.vehicle);
    const aiDefinitions = [
      ['ai-red', 'novice', 2.4],
      ['ai-blue', 'standard', -2.4],
      ['ai-green', 'expert', 0],
    ] as const;
    this.aiRacers = aiDefinitions.map(([id, _difficulty, offset], index) =>
      createRacerState(id, 'ai', this.createSpawnState(offset, index + 1)),
    );
    this.aiControllers = this.aiRacers.map(
      (racer, index) =>
        new AiRacerController(
          racer.id,
          AI_DIFFICULTY_PROFILES[aiDefinitions[index]?.[1] ?? 'standard'],
          AI_PERSONALITIES[index] ?? AI_PERSONALITIES[0]!,
          {
            lookahead: GAME_CONFIG.ai.lookahead,
            speed: GAME_CONFIG.ai.speed,
            maneuver: { ...GAME_CONFIG.ai.maneuver, trajectory: GAME_CONFIG.ai.trajectory },
          },
          GAME_CONFIG.vehicle,
        ),
    );
    this.views = [
      new RacerView(ART_DIRECTION.palette.bronze),
      ...AI_COLORS.map((color) => new RacerView(color)),
    ];
    this.views.forEach((view) => this.renderer.scene.add(view.root));
    this.cameraController = new FollowCamera(this.renderer.camera, GAME_CONFIG.camera);
    this.cameraController.snapTo(this.player.chariot);
    this.hud = new DebugHud(this.shell);
    this.loop = new GameLoop(
      GAME_CONFIG.loop.fixedStepSeconds,
      GAME_CONFIG.loop.maxFrameDeltaSeconds,
      {
        update: (fixedDeltaSeconds) => this.update(fixedDeltaSeconds),
        render: () => this.render(),
      },
    );
  }

  start(): void {
    if (this.disposed) throw new Error('Cannot start a disposed GameApp.');
    this.input.attach();
    this.loop.start();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.stop();
    this.input.detach();
    this.renderer.scene.remove(this.environment.root, this.debugView.root);
    this.views.forEach((view) => {
      this.renderer.scene.remove(view.root);
      view.dispose();
    });
    this.environment.dispose();
    this.debugView.dispose();
    this.renderer.dispose();
    this.hud.dispose();
    this.shell.remove();
  }

  private update(deltaSeconds: number): void {
    this.elapsedSeconds += deltaSeconds;
    const input = this.input.read();
    if (input.reset) {
      this.player = createRacerState('player', 'player', this.createSpawnState(0));
      this.progressSystem.reset();
      this.raceState.phase = 'racing';
      this.raceState.winnerId = undefined;
      this.raceState.ranking = [];
      this.aiLapCounts.fill(0);
      this.aiRacers.forEach((racer, index) => {
        Object.assign(racer.chariot, this.createSpawnState([2.4, -2.4, 0][index] ?? 0, index + 1));
        racer.progress.lap = 0;
        racer.progress.distanceAlongLap = 0;
        racer.progress.totalRaceDistance = 0;
        racer.progress.finished = false;
        racer.progress.nextCheckpointIndex = 0;
      });
      this.cameraController.snapTo(this.player.chariot);
      return;
    }
    if (this.raceState.phase === 'finished') return;
    if (!this.player.progress.finished)
      this.chariotController.update(this.player.chariot, input, deltaSeconds);
    this.track.resolve(this.player.chariot);
    const racers = [this.player, ...this.aiRacers];
    this.aiControllers.forEach((controller, index) => {
      const racer = this.aiRacers[index];
      if (!racer) return;
      const observations = racers.map((entry) => observeRacer(entry, this.racingLine));
      const self = observations.find((observation) => observation.id === racer.id);
      if (!self) return;
      const snapshot: AiWorldSnapshot = {
        timeSeconds: this.elapsedSeconds,
        racingLine: this.racingLine,
        self,
        racers: observations,
        isDriveable: (position) => this.track.isDriveable(position),
      };
      if (!racer.progress.finished) controller.update(racer.chariot, snapshot, deltaSeconds);
      const resolution = this.track.resolve(racer.chariot);
      if (resolution.collided) controller.recordBoundaryCollision();
    });
    this.contactSystem.resolve(racers);
    racers.forEach((racer, index) => {
      this.progressSystem.update(
        racer.id,
        racer.progress,
        this.racingLine.project(racer.chariot.position),
        this.racingLine,
        this.raceState.laps,
      );
      if (racer.controlType === 'ai') {
        const aiIndex = index - 1;
        const controller = this.aiControllers[aiIndex];
        const previousLap = this.aiLapCounts[aiIndex] ?? 0;
        if (controller && racer.progress.lap > previousLap)
          controller.recordCompletedLap(this.elapsedSeconds);
        if (aiIndex >= 0) this.aiLapCounts[aiIndex] = racer.progress.lap;
      }
    });
    this.raceState.ranking = rankRacers(racers);
    const winner = racers.find((racer) => racer.progress.finished);
    if (winner) {
      this.raceState.phase = 'finished';
      this.raceState.winnerId = winner.id;
    }
  }

  private render(): void {
    const nowSeconds = performance.now() / 1000;
    const visualDeltaSeconds = Math.min(Math.max(nowSeconds - this.lastRenderTimeSeconds, 0), 0.1);
    this.lastRenderTimeSeconds = nowSeconds;
    this.views[0]?.update(this.player.chariot, visualDeltaSeconds);
    this.aiRacers.forEach((racer, index) =>
      this.views[index + 1]?.update(racer.chariot, visualDeltaSeconds),
    );
    this.cameraController.update(this.player.chariot, visualDeltaSeconds);
    this.environment.update(this.renderer.camera);
    const selectedDebug = this.aiControllers[1]?.getDebugState();
    this.debugView.update(selectedDebug);
    this.hud.update(
      this.player.chariot,
      this.track.isDriveable(this.player.chariot.position),
      this.trackLayout.id,
      selectedDebug,
      this.raceState,
      this.player.progress,
    );
    this.renderer.render();
    this.hud.updateRenderingMetrics(
      this.renderer.getDebugMetrics(this.environment.crowd.visibleInstanceCount),
    );
  }

  private createSpawnState(lateralOffset: number, gridIndex = 0) {
    const sample = this.racingLine.sampleAtDistance(gridIndex * 4);
    return createChariotState(
      sample.position.x + sample.normal.x * lateralOffset,
      sample.position.z + sample.normal.z * lateralOffset,
      Math.atan2(sample.tangent.x, sample.tangent.z),
    );
  }
}
