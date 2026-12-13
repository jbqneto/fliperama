import { describe, expect, it } from 'vitest';
import { createChariotState } from '../../vehicle/ChariotState';
import { DriftPlanner } from './DriftPlanner';

describe('DriftPlanner', () => {
  it('holds a committed drift through a corner and releases after full charge on exit', () => {
    const planner = new DriftPlanner();
    const state = createChariotState(0, 0, 0);
    state.velocity.z = 12;

    expect(planner.decide(state, 0.8, 0.02, 0.02, 1, 'corner').drift).toBe(true);
    state.driftCharge = 1;
    const decision = planner.decide(state, 0.8, 0.02, 0.01, 1, 'exit-corner');

    expect(decision.drift).toBe(false);
    expect(decision.phase).toBe('none');
  });
});
