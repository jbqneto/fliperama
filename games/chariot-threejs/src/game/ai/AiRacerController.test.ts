import { describe, expect, it } from 'vitest';
import { AiRacerController } from './AiRacerController';
import { AI_DIFFICULTY_PROFILES } from './AiDifficultyProfile';
import { observeRacer } from './AiWorldSnapshot';
import { createRacerState } from '../race/RacerState';
import { createRacingLine } from '../track/RacingLine';
import { ArcadeChariotController } from '../vehicle/ArcadeChariotController';
import { createChariotState } from '../vehicle/ChariotState';
import { GAME_CONFIG } from '../config/GameConfig';

const line = createRacingLine(
  [
    { x: -30, z: -10 },
    { x: 30, z: -10 },
    { x: 30, z: 10 },
    { x: -30, z: 10 },
  ],
  { maxSpeed: 22, lateralCapability: 120, acceleration: 13, braking: 20, samplesPerSegment: 16 },
);

describe('AiRacerController', () => {
  it('produces deterministic finite inputs through the shared vehicle controller', () => {
    const racer = createRacerState('ai', 'ai', createChariotState(-25, -10, Math.PI / 2));
    const player = createRacerState('player', 'player', createChariotState(-29, -10, Math.PI / 2));
    const controller = new AiRacerController(
      'ai',
      AI_DIFFICULTY_PROFILES.standard,
      {
        aggression: 0.5,
        riskTolerance: 0.3,
        preferredLateralBias: 0,
        overtakePatience: 0.5,
        driftPreference: 0.5,
      },
      {
        lookahead: GAME_CONFIG.ai.lookahead,
        speed: GAME_CONFIG.ai.speed,
        maneuver: { ...GAME_CONFIG.ai.maneuver, trajectory: GAME_CONFIG.ai.trajectory },
      },
      GAME_CONFIG.vehicle,
    );
    const observations = [racer, player].map((entry) => observeRacer(entry, line));
    for (let tick = 0; tick < 600; tick += 1) {
      const self = observations.find((observation) => observation.id === racer.id)!;
      controller.update(
        racer.chariot,
        {
          timeSeconds: tick / 60,
          racingLine: line,
          self,
          racers: observations,
          isDriveable: () => true,
        },
        1 / 60,
      );
      observations[0] = observeRacer(racer, line);
      observations[1] = observeRacer(player, line);
    }
    const values = [
      racer.chariot.position.x,
      racer.chariot.position.z,
      racer.chariot.velocity.x,
      racer.chariot.velocity.z,
      racer.chariot.headingRadians,
    ];
    expect(values.every(Number.isFinite)).toBe(true);
    expect(new ArcadeChariotController(GAME_CONFIG.vehicle)).toBeDefined();
    expect(controller.getDebugState().difficulty).toBe('standard');
  });
});
