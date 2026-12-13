import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../config/GameConfig';
import { createChariotState } from '../vehicle/ChariotState';
import {
  getPrototypeTrackLayouts,
  getRandomPrototypeTrackLayout,
  PrototypeTrack,
} from './PrototypeTrack';

const layout = getPrototypeTrackLayouts()[0];
if (!layout) throw new Error('Missing prototype track layout.');

const track = new PrototypeTrack(GAME_CONFIG.track, layout);

describe('PrototypeTrack', () => {
  it('provides multiple layouts and selects them deterministically', () => {
    expect(getPrototypeTrackLayouts()).toHaveLength(3);
    expect(getRandomPrototypeTrackLayout(0).id).toBe('stadium');
    expect(getRandomPrototypeTrackLayout(0.4).id).toBe('sweep');
    expect(getRandomPrototypeTrackLayout(0.8).id).toBe('grand-oval');
  });

  it('accepts a point on the selected racing line', () => {
    expect(track.isDriveable(layout.spawn)).toBe(true);
  });

  it('rejects the central island', () => {
    expect(track.isDriveable({ x: 0, z: 0 })).toBe(false);
  });

  it('rejects a point outside the track ribbon', () => {
    expect(track.isDriveable({ x: 0, z: 100 })).toBe(false);
  });

  it('corrects an invalid position and penalizes velocity', () => {
    const state = createChariotState(0, 100, 0);
    state.velocity.x = 10;

    const result = track.resolve(state);

    expect(result.collided).toBe(true);
    expect(track.isDriveable(state.position)).toBe(true);
    expect(Math.abs(state.velocity.x)).toBeLessThan(10);
    expect(state.health).toBe(4);
  });

  it('marks the chariot destroyed after its final boundary impact', () => {
    const state = createChariotState(0, 100, 0);
    state.health = 1;

    const result = track.resolve(state);

    expect(result.damageApplied).toBe(1);
    expect(state.health).toBe(0);
    expect(state.isDestroyed).toBe(true);
  });
});
