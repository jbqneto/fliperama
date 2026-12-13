import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from './GameLoop';

describe('GameLoop', () => {
  let nextFrame: ((timestampMs: number) => void) | undefined;
  let cancelledFrame: number | undefined;

  beforeEach(() => {
    nextFrame = undefined;
    cancelledFrame = undefined;

    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: (timestampMs: number) => void) => {
        nextFrame = callback;
        return 1;
      }),
    );
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((frameId: number) => {
        cancelledFrame = frameId;
      }),
    );
  });

  it('runs fixed updates from elapsed time and renders the remainder', () => {
    const updates: number[] = [];
    const alphas: number[] = [];
    const loop = new GameLoop(1 / 60, 0.25, {
      update: (delta) => updates.push(delta),
      render: (alpha) => alphas.push(alpha),
    });

    loop.start();
    nextFrame?.(1000);
    nextFrame?.(1050);

    expect(updates).toHaveLength(3);
    expect(updates.every((delta) => delta === 1 / 60)).toBe(true);
    expect(alphas.at(-1)).toBeCloseTo(0, 8);
  });

  it('clamps a giant frame before adding it to the accumulator', () => {
    const update = vi.fn();
    const loop = new GameLoop(1 / 60, 0.25, {
      update,
      render: vi.fn(),
    });

    loop.start();
    nextFrame?.(0);
    nextFrame?.(1000);

    expect(update).toHaveBeenCalledTimes(15);
  });

  it('cancels the scheduled frame and can be stopped repeatedly', () => {
    const loop = new GameLoop(1 / 60, 0.25, {
      update: vi.fn(),
      render: vi.fn(),
    });

    loop.start();
    loop.stop();
    loop.stop();

    expect(cancelledFrame).toBe(1);
  });
});
