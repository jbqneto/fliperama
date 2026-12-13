import type { ChariotInput } from '../vehicle/ChariotState';

const CONTROL_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Space',
  'KeyR',
]);

const DOUBLE_TAP_WINDOW_MS = 300;

export function getSteerIntent(leftPressed: boolean, rightPressed: boolean): number {
  return (leftPressed ? 1 : 0) - (rightPressed ? 1 : 0);
}

export class InputSystem {
  private readonly pressed = new Set<string>();
  private resetRequested = false;
  private speedUpRequested = false;
  private slowDownRequested = false;
  private lastSpeedUpTapAtMs: number | null = null;
  private attached = false;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (CONTROL_CODES.has(event.code)) event.preventDefault();

    if (event.code === 'KeyR' && !event.repeat) {
      this.resetRequested = true;
    }

    if ((event.code === 'ArrowUp' || event.code === 'KeyW') && !event.repeat) {
      const timestampMs = performance.now();
      this.speedUpRequested = this.isDoubleTap(timestampMs, this.lastSpeedUpTapAtMs);
      this.lastSpeedUpTapAtMs = timestampMs;
    }

    if ((event.code === 'ArrowDown' || event.code === 'KeyS') && !event.repeat) {
      this.slowDownRequested = true;
    }

    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (CONTROL_CODES.has(event.code)) event.preventDefault();
    this.pressed.delete(event.code);
  };

  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.speedUpRequested = false;
    this.slowDownRequested = false;
    this.lastSpeedUpTapAtMs = null;
  };

  attach(): void {
    if (this.attached) return;

    this.attached = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.attached) return;

    this.attached = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.pressed.clear();
  }

  read(): ChariotInput {
    const throttle =
      (this.isPressed('ArrowUp', 'KeyW') ? 1 : 0) - (this.isPressed('ArrowDown', 'KeyS') ? 1 : 0);

    const steer = getSteerIntent(
      this.isPressed('ArrowLeft', 'KeyA'),
      this.isPressed('ArrowRight', 'KeyD'),
    );

    const snapshot: ChariotInput = {
      throttle,
      steer,
      drift: this.pressed.has('Space'),
      reset: this.resetRequested,
      speedUp: this.speedUpRequested,
      slowDown: this.slowDownRequested,
    };

    this.resetRequested = false;
    this.speedUpRequested = false;
    this.slowDownRequested = false;
    return snapshot;
  }

  private isDoubleTap(timestampMs: number, previousTimestampMs: number | null): boolean {
    return (
      previousTimestampMs !== null &&
      timestampMs - previousTimestampMs >= 0 &&
      timestampMs - previousTimestampMs <= DOUBLE_TAP_WINDOW_MS
    );
  }

  private isPressed(...codes: string[]): boolean {
    return codes.some((code) => this.pressed.has(code));
  }
}
