export interface AiDifficultyProfile {
  readonly id: 'novice' | 'standard' | 'expert';
  readonly speedTargetScale: number;
  readonly planningHz: number;
  readonly steeringPrecision: number;
  readonly throttlePrecision: number;
  readonly reactionDelaySeconds: number;
  readonly lookaheadNoise: number;
  readonly racingLineOffsetNoise: number;
  readonly overtakeAggressiveness: number;
  readonly collisionRiskTolerance: number;
  readonly driftSkill: number;
}

export const AI_DIFFICULTY_PROFILES: Readonly<
  Record<AiDifficultyProfile['id'], AiDifficultyProfile>
> = {
  novice: {
    id: 'novice',
    speedTargetScale: 0.78,
    planningHz: 8,
    steeringPrecision: 0.72,
    throttlePrecision: 0.72,
    reactionDelaySeconds: 0.22,
    lookaheadNoise: 0.2,
    racingLineOffsetNoise: 1.5,
    overtakeAggressiveness: 0.25,
    collisionRiskTolerance: 0.15,
    driftSkill: 0.35,
  },
  standard: {
    id: 'standard',
    speedTargetScale: 0.9,
    planningHz: 12,
    steeringPrecision: 0.88,
    throttlePrecision: 0.88,
    reactionDelaySeconds: 0.12,
    lookaheadNoise: 0.08,
    racingLineOffsetNoise: 0.7,
    overtakeAggressiveness: 0.55,
    collisionRiskTolerance: 0.35,
    driftSkill: 0.68,
  },
  expert: {
    id: 'expert',
    speedTargetScale: 0.98,
    planningHz: 16,
    steeringPrecision: 0.97,
    throttlePrecision: 0.97,
    reactionDelaySeconds: 0.05,
    lookaheadNoise: 0.03,
    racingLineOffsetNoise: 0.25,
    overtakeAggressiveness: 0.8,
    collisionRiskTolerance: 0.5,
    driftSkill: 0.9,
  },
};

export interface AiPersonality {
  readonly aggression: number;
  readonly riskTolerance: number;
  readonly preferredLateralBias: number;
  readonly overtakePatience: number;
  readonly driftPreference: number;
}
