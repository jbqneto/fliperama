import { describe, expect, it } from 'vitest';
import { TurnStateMachine } from '../src/core/turnStateMachine';

describe('turn state machine', () => {
  it('accepts the deterministic firing flow', () => {
    const machine = new TurnStateMachine();
    expect(machine.transition('prepare')).toBe(true);
    expect(machine.canAccept('move')).toBe(true);
    expect(machine.transition('begin-charge')).toBe(true);
    expect(machine.canAccept('move')).toBe(false);
    expect(machine.transition('fire')).toBe(true);
    expect(machine.canAccept('fire')).toBe(false);
    expect(machine.transition('impact')).toBe(true);
    expect(machine.transition('post-impact')).toBe(true);
    expect(machine.transition('end-turn')).toBe(true);
    expect(machine.transition('next-turn')).toBe(true);
    expect(machine.transition('prepare')).toBe(true);
    expect(machine.transition('prepare')).toBe(true);
    expect(machine.state).toBe('AIMING');
  });

  it('rejects invalid transitions and commands', () => {
    const machine = new TurnStateMachine();
    expect(machine.canAccept('fire')).toBe(false);
    expect(machine.transition('fire')).toBe(false);
    expect(machine.transition('prepare')).toBe(true);
    expect(machine.transition('impact')).toBe(false);
  });
});
