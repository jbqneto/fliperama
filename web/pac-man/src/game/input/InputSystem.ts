import { Direction } from '../core/Direction';

const KEY_TO_DIRECTION: Readonly<Record<string, Direction>> = {
  ArrowUp: Direction.Up,
  KeyW: Direction.Up,
  ArrowDown: Direction.Down,
  KeyS: Direction.Down,
  ArrowLeft: Direction.Left,
  KeyA: Direction.Left,
  ArrowRight: Direction.Right,
  KeyD: Direction.Right,
};

/** Discrete one-shot intents, consumed by the simulation exactly once. */
export type GameAction = 'pause' | 'confirm';

const KEY_TO_ACTION: Readonly<Record<string, GameAction>> = {
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'confirm',
  Space: 'confirm',
};

/**
 * How long a direction survives after its key is released. Without it a quick
 * tap just before an intersection would be forgotten before the player gets
 * there, which reads as "the key did not work".
 */
const RELEASE_GRACE_SECONDS = 0.35;

/**
 * Turns keyboard events into a single movement intent.
 *
 * The important part is that it tracks which keys are *currently held*, newest
 * first, rather than remembering the last key that happened to fire. A held
 * key auto-repeats, and a naive "last key wins" model lets the repeat of a key
 * you are still leaning on silently cancel the turn you just asked for.
 *
 * The event handlers are thin wrappers over `handleKeyDown`/`handleKeyUp`, so
 * the behaviour is testable without a DOM.
 */
export class InputSystem {
  /** Held direction keys, oldest first; the last entry wins. */
  private readonly heldDirections: Direction[] = [];
  private releasedDirection = Direction.None;
  private releaseGraceSeconds = 0;
  private pendingActions: GameAction[] = [];

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.handleKeyDown(event.code, event.repeat)) {
      event.preventDefault();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (this.handleKeyUp(event.code)) {
      event.preventDefault();
    }
  };

  /** A key held while the window loses focus never delivers keyup. */
  private readonly onBlur = (): void => {
    this.heldDirections.length = 0;
    this.releasedDirection = Direction.None;
    this.releaseGraceSeconds = 0;
  };

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.clearDirection();
    this.pendingActions = [];
  }

  /** Returns true when the key was one this system consumes. */
  handleKeyDown(code: string, repeat = false): boolean {
    const direction = KEY_TO_DIRECTION[code];
    if (direction) {
      // A repeat of a key already held must not reorder the stack, or it would
      // promote itself back over a newer key and cancel the requested turn.
      if (!this.heldDirections.includes(direction)) {
        this.heldDirections.push(direction);
      }
      this.releaseGraceSeconds = 0;
      this.releasedDirection = Direction.None;
      return true;
    }

    const action = KEY_TO_ACTION[code];
    if (action && !repeat) {
      this.pendingActions.push(action);
      return true;
    }

    return Boolean(action);
  }

  handleKeyUp(code: string): boolean {
    const direction = KEY_TO_DIRECTION[code];
    if (!direction) return false;

    const index = this.heldDirections.indexOf(direction);
    if (index >= 0) this.heldDirections.splice(index, 1);

    if (this.heldDirections.length === 0) {
      this.releasedDirection = direction;
      this.releaseGraceSeconds = RELEASE_GRACE_SECONDS;
    }

    return true;
  }

  /** Advances the release grace window from simulation time. */
  update(deltaSeconds: number): void {
    if (this.releaseGraceSeconds <= 0) return;

    this.releaseGraceSeconds -= deltaSeconds;
    if (this.releaseGraceSeconds <= 0) {
      this.releaseGraceSeconds = 0;
      this.releasedDirection = Direction.None;
    }
  }

  get direction(): Direction {
    const held = this.heldDirections[this.heldDirections.length - 1];
    if (held) return held;

    return this.releaseGraceSeconds > 0 ? this.releasedDirection : Direction.None;
  }

  /** Drops every intent, e.g. after a respawn. */
  clearDirection(): void {
    this.heldDirections.length = 0;
    this.releasedDirection = Direction.None;
    this.releaseGraceSeconds = 0;
  }

  /** Returns and clears the queued one-shot actions. */
  takeActions(): readonly GameAction[] {
    if (this.pendingActions.length === 0) return [];
    const actions = this.pendingActions;
    this.pendingActions = [];
    return actions;
  }

  /** Lets on-screen controls feed the same intent pipeline as the keyboard. */
  setDirection(direction: Direction): void {
    this.heldDirections.length = 0;
    this.releasedDirection = direction;
    this.releaseGraceSeconds = RELEASE_GRACE_SECONDS;
  }

  queueAction(action: GameAction): void {
    this.pendingActions.push(action);
  }
}
