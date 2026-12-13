import { Direction } from '../game/core/Direction';
import type { GameState, GamePhase } from '../game/GameState';
import type { InputSystem } from '../game/input/InputSystem';

interface Overlay {
  readonly title: string;
  readonly hint: string;
}

const TOUCH_BUTTONS: readonly { readonly direction: Direction; readonly label: string }[] = [
  { direction: Direction.Up, label: '▲' },
  { direction: Direction.Left, label: '◀' },
  { direction: Direction.Down, label: '▼' },
  { direction: Direction.Right, label: '▶' },
];

export class Hud {
  private readonly root: HTMLDivElement;
  private readonly scoreElement: HTMLElement;
  private readonly highScoreElement: HTMLElement;
  private readonly levelElement: HTMLElement;
  private readonly livesElement: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly overlayTitle: HTMLElement;
  private readonly overlayHint: HTMLElement;
  private readonly listeners: (() => void)[] = [];

  private renderedLives = -1;
  private renderedOverlay = '';

  constructor(container: HTMLElement, private readonly input: InputSystem) {
    this.root = document.createElement('div');
    this.root.className = 'hud-layer';
    this.root.innerHTML = `
      <div class="hud">
        <div class="hud-stat"><span>Score</span><strong data-score>0</strong></div>
        <div class="hud-stat"><span>High</span><strong data-high>0</strong></div>
        <div class="hud-stat"><span>Level</span><strong data-level>1</strong></div>
        <div class="hud-stat hud-lives"><span>Lives</span><span data-lives></span></div>
      </div>
      <div class="overlay" data-overlay hidden>
        <p class="overlay-title" data-overlay-title></p>
        <p class="overlay-hint" data-overlay-hint></p>
      </div>
      <div class="touch-pad" data-touch></div>
    `;

    this.scoreElement = this.requireElement('[data-score]');
    this.highScoreElement = this.requireElement('[data-high]');
    this.levelElement = this.requireElement('[data-level]');
    this.livesElement = this.requireElement('[data-lives]');
    this.overlay = this.requireElement('[data-overlay]');
    this.overlayTitle = this.requireElement('[data-overlay-title]');
    this.overlayHint = this.requireElement('[data-overlay-hint]');

    this.buildTouchControls();
    container.appendChild(this.root);
  }

  update(state: GameState): void {
    this.scoreElement.textContent = String(state.score);
    this.highScoreElement.textContent = String(Math.max(state.highScore, state.score));
    this.levelElement.textContent = String(state.level);

    if (state.lives !== this.renderedLives) {
      this.renderedLives = state.lives;
      this.livesElement.replaceChildren(
        ...Array.from({ length: Math.max(0, state.lives) }, () => {
          const life = document.createElement('i');
          life.className = 'life';
          return life;
        }),
      );
    }

    this.updateOverlay(state);
  }

  dispose(): void {
    for (const remove of this.listeners) remove();
    this.listeners.length = 0;
    this.root.remove();
  }

  private updateOverlay(state: GameState): void {
    const overlay = Hud.overlayFor(state);
    const signature = overlay ? `${overlay.title}|${overlay.hint}` : '';
    if (signature === this.renderedOverlay) return;

    this.renderedOverlay = signature;
    this.overlay.hidden = overlay === null;

    if (overlay) {
      this.overlayTitle.textContent = overlay.title;
      this.overlayHint.textContent = overlay.hint;
    }
  }

  private static overlayFor(state: GameState): Overlay | null {
    const phase: GamePhase = state.phase;

    switch (phase) {
      case 'ready':
        return { title: 'READY!', hint: 'Arrows or WASD to move' };
      case 'paused':
        return { title: 'PAUSED', hint: 'P or Esc to resume' };
      case 'level-complete':
        return { title: `LEVEL ${state.level} CLEARED`, hint: 'Get ready…' };
      case 'game-over':
        return { title: 'GAME OVER', hint: 'Enter or Space to play again' };
      default:
        return null;
    }
  }

  private buildTouchControls(): void {
    const pad = this.requireElement('[data-touch]');

    for (const { direction, label } of TOUCH_BUTTONS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `touch-button touch-${direction}`;
      button.textContent = label;
      button.setAttribute('aria-label', `Move ${direction}`);

      const onPress = (event: Event): void => {
        event.preventDefault();
        this.input.setDirection(direction);
      };

      button.addEventListener('pointerdown', onPress);
      this.listeners.push(() => button.removeEventListener('pointerdown', onPress));
      pad.appendChild(button);
    }

    // Tapping the world area is the natural "confirm" on a phone.
    const onTap = (): void => this.input.queueAction('confirm');
    this.overlay.addEventListener('pointerdown', onTap);
    this.listeners.push(() => this.overlay.removeEventListener('pointerdown', onTap));
  }

  private requireElement(selector: string): HTMLElement {
    const element = this.root.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`HUD element not found: ${selector}`);
    return element;
  }
}
