import { describe, expect, it } from 'vitest';
import { getSteerIntent } from './InputSystem';

describe('getSteerIntent', () => {
  it('maps left and right input to the vehicle steering convention', () => {
    expect(getSteerIntent(true, false)).toBe(1);
    expect(getSteerIntent(false, true)).toBe(-1);
    expect(getSteerIntent(false, false)).toBe(0);
    expect(getSteerIntent(true, true)).toBe(0);
  });
});
