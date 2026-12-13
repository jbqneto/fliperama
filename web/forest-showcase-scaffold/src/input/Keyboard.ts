const HANDLED = new Set([
  'KeyW', 'KeyS', 'ShiftLeft', 'ShiftRight',
  'KeyP', 'KeyR', 'KeyH', 'KeyM', 'KeyQ', 'KeyF', 'KeyB',
]);

/**
 * Keys are held state (W/S/Shift). P/R/H/M/Q/F/B and walkPressRequested are one-shot:
 * the owner reads them and sets them back to false (BenchmarkTool consumes F/B/walkPress itself;
 * resetRequested is only read there, so the host must consume it after BenchmarkTool.handleInput).
 */
export class Keyboard {
  private keys = new Set<string>();
  autoWalk = false;
  resetRequested = false;
  hudToggleRequested = false;
  muteToggleRequested = false;
  qualityToggleRequested = false;
  flyTourToggleRequested = false;
  benchmarkToggleRequested = false;
  walkPressRequested = false;
  private readonly onDown = (event: KeyboardEvent) => {
    if (!HANDLED.has(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyP') this.autoWalk = !this.autoWalk;
    if (event.code === 'KeyR') this.resetRequested = true;
    if (event.code === 'KeyH') this.hudToggleRequested = true;
    if (event.code === 'KeyM') this.muteToggleRequested = true;
    if (event.code === 'KeyQ') this.qualityToggleRequested = true;
    if (event.code === 'KeyF') this.flyTourToggleRequested = true;
    if (event.code === 'KeyB') this.benchmarkToggleRequested = true;
    if (event.code === 'KeyW' || event.code === 'KeyS') this.walkPressRequested = true;
  };
  private readonly onUp = (event: KeyboardEvent) => this.keys.delete(event.code);
  private readonly onBlur = () => { this.keys.clear(); this.autoWalk = false; };

  constructor() {
    window.addEventListener('keydown', this.onDown);
    window.addEventListener('keyup', this.onUp);
    window.addEventListener('blur', this.onBlur);
  }

  get direction(): number {
    if (this.keys.has('KeyS')) return -1;
    if (this.keys.has('KeyW') || this.autoWalk) return 1;
    return 0;
  }
  get running(): boolean { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  dispose(): void {
    window.removeEventListener('keydown', this.onDown);
    window.removeEventListener('keyup', this.onUp);
    window.removeEventListener('blur', this.onBlur);
    this.keys.clear();
  }
}
