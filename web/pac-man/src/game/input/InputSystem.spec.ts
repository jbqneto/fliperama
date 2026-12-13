import { beforeEach, describe, expect, it } from 'vitest';
import { Direction } from '../core/Direction';
import { InputSystem } from './InputSystem';

describe('InputSystem', () => {
  let input: InputSystem;

  beforeEach(() => {
    input = new InputSystem();
  });

  it('reports the direction of the key being held', () => {
    input.handleKeyDown('ArrowRight');

    expect(input.direction).toBe(Direction.Right);
  });

  it('prefers the most recently pressed key while both are held', () => {
    input.handleKeyDown('ArrowRight');
    input.handleKeyDown('ArrowUp');

    expect(input.direction).toBe(Direction.Up);
  });

  it('ignores auto-repeat of an older key that is still held', () => {
    // The player leans on right, then asks for up. The OS keeps repeating
    // right because it is still physically down; that must not cancel the
    // requested turn. This is the bug that made turns feel unresponsive.
    input.handleKeyDown('ArrowRight');
    input.handleKeyDown('ArrowUp');
    input.handleKeyDown('ArrowRight', true);
    input.handleKeyDown('ArrowRight', true);

    expect(input.direction).toBe(Direction.Up);
  });

  it('survives a non-repeat re-press of a key that is already held', () => {
    input.handleKeyDown('ArrowRight');
    input.handleKeyDown('ArrowUp');
    input.handleKeyDown('ArrowRight');

    expect(input.direction).toBe(Direction.Up);
  });

  it('treats WASD the same as the arrows', () => {
    input.handleKeyDown('KeyD');
    input.handleKeyDown('KeyW');

    expect(input.direction).toBe(Direction.Up);
  });

  it('falls back to the other held key when the newest is released', () => {
    input.handleKeyDown('ArrowRight');
    input.handleKeyDown('ArrowUp');
    input.handleKeyUp('ArrowUp');

    expect(input.direction).toBe(Direction.Right);
  });

  it('keeps a released direction briefly so a quick tap still turns', () => {
    input.handleKeyDown('ArrowUp');
    input.handleKeyUp('ArrowUp');

    expect(input.direction).toBe(Direction.Up);

    input.update(0.2);
    expect(input.direction).toBe(Direction.Up);
  });

  it('drops the released direction once its grace window expires', () => {
    input.handleKeyDown('ArrowUp');
    input.handleKeyUp('ArrowUp');

    input.update(1);

    expect(input.direction).toBe(Direction.None);
  });

  it('does not expire a direction that is still held', () => {
    input.handleKeyDown('ArrowUp');

    input.update(10);

    expect(input.direction).toBe(Direction.Up);
  });

  it('clears everything on demand, for respawns', () => {
    input.handleKeyDown('ArrowLeft');
    input.clearDirection();

    expect(input.direction).toBe(Direction.None);
  });

  it('queues pause and confirm as one-shot actions', () => {
    input.handleKeyDown('KeyP');
    input.handleKeyDown('Enter');

    expect(input.takeActions()).toEqual(['pause', 'confirm']);
    expect(input.takeActions()).toEqual([]);
  });

  it('does not repeat a held pause key', () => {
    input.handleKeyDown('KeyP');
    input.handleKeyDown('KeyP', true);

    expect(input.takeActions()).toEqual(['pause']);
  });

  it('ignores keys it does not own', () => {
    expect(input.handleKeyDown('KeyZ')).toBe(false);
    expect(input.handleKeyUp('KeyZ')).toBe(false);
    expect(input.direction).toBe(Direction.None);
  });
});
