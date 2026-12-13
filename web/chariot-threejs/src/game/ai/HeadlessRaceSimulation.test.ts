import { describe, expect, it } from 'vitest';
import { AiRacerController } from './AiRacerController';
import { AI_DIFFICULTY_PROFILES } from './AiDifficultyProfile';
import { observeRacer } from './AiWorldSnapshot';
import { RacerContactSystem } from '../collision/RacerContactSystem';
import { GAME_CONFIG } from '../config/GameConfig';
import { createRacerState, type RacerState } from '../race/RacerState';
import { createPrototypeRacingLine } from '../track/PrototypeOvalRacingLineFactory';
import { getPrototypeTrackLayouts, PrototypeTrack } from '../track/PrototypeTrack';
import { ArcadeChariotController } from '../vehicle/ArcadeChariotController';
import { createChariotState } from '../vehicle/ChariotState';

describe('headless AI race stability', () => {
  it('keeps four racers finite over 50,000 fixed ticks', () => {
    const layout = getPrototypeTrackLayouts()[0]!;
    const track = new PrototypeTrack(GAME_CONFIG.track, layout);
    const line = createPrototypeRacingLine(layout, {
      maxSpeed: GAME_CONFIG.vehicle.maxForwardSpeed,
      lateralCapability: GAME_CONFIG.ai.racingLine.lateralCapability,
      acceleration: GAME_CONFIG.vehicle.acceleration,
      braking: GAME_CONFIG.vehicle.brakingDeceleration,
      samplesPerSegment: GAME_CONFIG.ai.racingLine.samplesPerSegment,
    });
    const racers: RacerState[] = [0, 1, 2, 3].map((index) => {
      const sample = line.sampleAtDistance(index * 3.5);
      return createRacerState(
        `racer-${index}`,
        index === 0 ? 'player' : 'ai',
        createChariotState(
          sample.position.x + sample.normal.x * (index - 1.5) * 2,
          sample.position.z + sample.normal.z * (index - 1.5) * 2,
          Math.atan2(sample.tangent.x, sample.tangent.z),
        ),
      );
    });
    const playerController = new ArcadeChariotController(GAME_CONFIG.vehicle);
    const aiControllers = racers.slice(1).map(
      (racer, index) =>
        new AiRacerController(
          racer.id,
          [
            AI_DIFFICULTY_PROFILES.novice,
            AI_DIFFICULTY_PROFILES.standard,
            AI_DIFFICULTY_PROFILES.expert,
          ][index]!,
          {
            aggression: index * 0.2,
            riskTolerance: 0.2 + index * 0.1,
            preferredLateralBias: index - 1,
            overtakePatience: 0.6,
            driftPreference: 0.4 + index * 0.2,
          },
          {
            lookahead: GAME_CONFIG.ai.lookahead,
            speed: GAME_CONFIG.ai.speed,
            maneuver: { ...GAME_CONFIG.ai.maneuver, trajectory: GAME_CONFIG.ai.trajectory },
          },
          GAME_CONFIG.vehicle,
        ),
    );
    const contacts = new RacerContactSystem(GAME_CONFIG.ai.contact);
    for (let tick = 0; tick < 50_000; tick += 1) {
      playerController.update(
        racers[0]!.chariot,
        { throttle: 1, steer: 0, drift: false, reset: false, speedUp: false, slowDown: false },
        1 / 60,
      );
      track.resolve(racers[0]!.chariot);
      const observations = racers.map((racer) => observeRacer(racer, line));
      racers.slice(1).forEach((racer, index) => {
        const self = observations.find((observation) => observation.id === racer.id)!;
        aiControllers[index]!.update(
          racer.chariot,
          {
            timeSeconds: tick / 60,
            racingLine: line,
            self,
            racers: observations,
            isDriveable: (position) => track.isDriveable(position),
          },
          1 / 60,
        );
        track.resolve(racer.chariot);
      });
      contacts.resolve(racers);
    }
    for (const racer of racers) {
      const values = [
        racer.chariot.position.x,
        racer.chariot.position.z,
        racer.chariot.velocity.x,
        racer.chariot.velocity.z,
        racer.chariot.headingRadians,
        racer.chariot.driftCharge,
        racer.chariot.boostSecondsRemaining,
      ];
      expect(values.every(Number.isFinite)).toBe(true);
      expect(racer.chariot.driftCharge).toBeGreaterThanOrEqual(0);
      expect(racer.chariot.driftCharge).toBeLessThanOrEqual(1);
    }
  }, 60_000);
});
