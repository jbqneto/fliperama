import { clamp, length, sub } from '../core/Math2D';
import type { ChariotInput, ChariotState } from '../vehicle/ChariotState';
import { ArcadeChariotController } from '../vehicle/ArcadeChariotController';
import type { AiDifficultyProfile, AiPersonality } from './AiDifficultyProfile';
import type { AiWorldSnapshot } from './AiWorldSnapshot';
import { DriftPlanner, type DriftPhase } from './planning/DriftPlanner';
import { ManeuverPlanner, type AiManeuverState } from './planning/ManeuverPlanner';
import { RacingLineTracker, type LookaheadConfig } from './tracking/RacingLineTracker';
import { SpeedController, getUpcomingTargetSpeed } from './tracking/SpeedController';
import { AiLearningMemory, type AiLearningSnapshot } from './AiLearningMemory';
import { getTrackSectionKnowledge, type TrackPhase } from '../track/TrackKnowledge';
import { getPreferredRacingLineVariant, type RacingLineVariant } from '../track/RacingLineVariants';

export interface AiRacerConfig {
  readonly lookahead: LookaheadConfig;
  readonly speed: { accelerationTolerance: number; brakingTolerance: number; throttleGain: number };
  readonly maneuver: {
    blockerRangeMeters: number;
    commitmentSeconds: number;
    safeLateralOffset: number;
    recoveryDistance: number;
    lineChangeRateMetersPerSecond: number;
    trajectory: {
      horizonMeters: number;
      sampleCount: number;
      maximumOffset: number;
      collisionRiskWeight: number;
      boundaryWeight: number;
      deviationWeight: number;
      progressWeight: number;
    };
  };
}

export interface AiDebugState {
  readonly id: string;
  readonly difficulty: string;
  readonly maneuverState: AiManeuverState;
  readonly currentSpeed: number;
  readonly targetSpeed: number;
  readonly progress: number;
  readonly lateralOffset: number;
  readonly lookaheadMeters: number;
  readonly upcomingCurvature: number;
  readonly trackPhase: TrackPhase;
  readonly racingLineVariant: RacingLineVariant;
  readonly driftPhase: DriftPhase;
  readonly overtakeTargetId?: string;
  readonly selectedLateralTrajectory: string;
  readonly recoveryReason?: string;
  readonly currentPosition: { x: number; z: number };
  readonly targetPoint: { x: number; z: number };
}

export class AiRacerController {
  private readonly tracker: RacingLineTracker;
  private readonly speedController: SpeedController;
  private readonly driftPlanner = new DriftPlanner();
  private readonly maneuverPlanner: ManeuverPlanner;
  private readonly vehicleController: ArcadeChariotController;
  private readonly learning = new AiLearningMemory();
  private planTimer = 0;
  private plannedSteering = 0;
  private plannedThrottle = 1;
  private plannedDrift = false;
  private plannedLineOffset = 0;
  private debugState: AiDebugState;

  constructor(
    private readonly id: string,
    private readonly profile: AiDifficultyProfile,
    private readonly personality: AiPersonality,
    private readonly config: AiRacerConfig,
    vehicleConfig: ConstructorParameters<typeof ArcadeChariotController>[0],
  ) {
    this.tracker = new RacingLineTracker(config.lookahead);
    this.speedController = new SpeedController(config.speed);
    this.maneuverPlanner = new ManeuverPlanner(config.maneuver, profile, personality);
    this.vehicleController = new ArcadeChariotController(vehicleConfig);
    this.debugState = {
      id,
      difficulty: profile.id,
      maneuverState: 'follow-racing-line',
      currentSpeed: 0,
      targetSpeed: 0,
      progress: 0,
      lateralOffset: 0,
      lookaheadMeters: 0,
      upcomingCurvature: 0,
      trackPhase: 'straight',
      racingLineVariant: 'center',
      driftPhase: 'none',
      selectedLateralTrajectory: 'center',
      currentPosition: { x: 0, z: 0 },
      targetPoint: { x: 0, z: 0 },
    };
  }

  update(state: ChariotState, snapshot: AiWorldSnapshot, deltaSeconds: number): void {
    this.planTimer -= deltaSeconds;
    const speed = length(state.velocity);
    const trackSection = getTrackSectionKnowledge(
      snapshot.racingLine,
      snapshot.self.progress.distanceAlongTrack,
    );
    const futureSample = snapshot.racingLine.sampleAtDistance(
      snapshot.self.progress.distanceAlongTrack + Math.max(8, speed * 0.75),
    );
    const currentCurvature = trackSection.currentCurvature;
    const upcomingCurvature = Math.max(
      Math.abs(trackSection.upcomingCurvature),
      Math.abs(futureSample.curvature),
    );
    if (this.planTimer <= 0) {
      this.planTimer = 1 / this.profile.planningHz;
      const tracking = this.tracker.update(
        state.position,
        state.headingRadians,
        speed,
        snapshot.racingLine,
        upcomingCurvature,
        this.learning.getLookaheadModifier(),
      );
      const maneuver = this.maneuverPlanner.plan(
        snapshot,
        snapshot.timeSeconds,
        tracking.projection.signedLateralOffset,
      );
      const targetSample = snapshot.racingLine.sampleAtDistance(
        tracking.projection.distanceAlongTrack + tracking.lookaheadMeters,
      );
      const preferredLine = getPreferredRacingLineVariant(
        trackSection,
        this.config.maneuver.trajectory.maximumOffset,
      );
      const lineOffset =
        maneuver.state === 'follow-racing-line'
          ? preferredLine.lateralOffset
          : maneuver.lateralOffset;
      this.plannedLineOffset = moveToward(
        this.plannedLineOffset,
        lineOffset,
        this.config.maneuver.lineChangeRateMetersPerSecond * deltaSeconds,
      );
      const targetPoint = {
        x: targetSample.position.x + targetSample.normal.x * this.plannedLineOffset,
        z: targetSample.position.z + targetSample.normal.z * this.plannedLineOffset,
      };
      const toTarget = sub(targetPoint, state.position);
      const desiredHeading = Math.atan2(toTarget.x, toTarget.z);
      const headingError = Math.atan2(
        Math.sin(desiredHeading - state.headingRadians),
        Math.cos(desiredHeading - state.headingRadians),
      );
      this.plannedSteering = clamp(
        (headingError * 1.8 +
          (tracking.projection.signedLateralOffset - this.plannedLineOffset) * 0.08) *
          this.profile.steeringPrecision,
        -1,
        1,
      );
      const targetSpeed =
        getUpcomingTargetSpeed(
          snapshot.racingLine,
          tracking.projection.distanceAlongTrack,
          tracking.lookaheadMeters * 1.6,
          6,
        ) *
        this.profile.speedTargetScale *
        this.learning.getSpeedTargetModifier();
      const strategicTargetSpeed =
        trackSection.phase === 'approach-corner'
          ? Math.min(targetSpeed, trackSection.upcomingRecommendedSpeed)
          : trackSection.phase === 'exit-corner'
            ? Math.max(targetSpeed, trackSection.recommendedSpeed)
            : targetSpeed;
      this.plannedThrottle =
        this.speedController.throttle(speed, strategicTargetSpeed) * this.profile.throttlePrecision;
      const drift = this.driftPlanner.decide(
        state,
        this.plannedSteering,
        currentCurvature,
        upcomingCurvature,
        this.profile.driftSkill + this.personality.driftPreference * 0.2,
        trackSection.phase,
      );
      this.plannedDrift = drift.drift;
      this.debugState = {
        id: this.id,
        difficulty: this.profile.id,
        maneuverState: maneuver.state,
        currentSpeed: speed,
        targetSpeed: strategicTargetSpeed,
        progress: tracking.projection.distanceAlongTrack / snapshot.racingLine.totalLength,
        lateralOffset: tracking.projection.signedLateralOffset,
        lookaheadMeters: tracking.lookaheadMeters,
        upcomingCurvature,
        trackPhase: trackSection.phase,
        racingLineVariant:
          maneuver.state === 'follow-racing-line' ? preferredLine.variant : 'center',
        driftPhase: drift.phase,
        selectedLateralTrajectory: maneuver.side,
        currentPosition: { ...state.position },
        targetPoint,
        ...(maneuver.targetOpponentId ? { overtakeTargetId: maneuver.targetOpponentId } : {}),
        ...(maneuver.recoveryReason ? { recoveryReason: maneuver.recoveryReason } : {}),
      };
    }
    const input: ChariotInput = {
      throttle: this.plannedThrottle,
      steer: this.plannedSteering,
      drift: this.plannedDrift,
      reset: false,
      speedUp: false,
      slowDown: false,
    };
    this.vehicleController.update(state, input, deltaSeconds);
  }

  getDebugState(): AiDebugState {
    return this.debugState;
  }

  recordBoundaryCollision(): void {
    this.learning.recordBoundaryCollision();
  }

  recordCompletedLap(timeSeconds: number): void {
    this.learning.recordLap(timeSeconds);
  }

  getLearningSnapshot(): AiLearningSnapshot {
    return this.learning.snapshot();
  }
}

function moveToward(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(target, value + maxDelta);
  return Math.max(target, value - maxDelta);
}
