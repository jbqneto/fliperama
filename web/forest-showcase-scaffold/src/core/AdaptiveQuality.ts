import type { ForestQualityPreset } from '../world/Forest.ts';

const STORAGE_KEY = 'forest_showcase_q_v1';

interface StoredQualityState {
  preset: ForestQualityPreset;
  pixelScale: number;
  detailScale: number;
  pendingLoad?: boolean;
}

export interface AdaptiveQualityChange {
  pixelScale: number;
  detailScale: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Adaptive resolution & foliage-detail controller adapted for Three.js WebGL2:
 * - Persists user/adaptive state in localStorage.
 * - Detects incomplete previous boot (`pendingLoad`) and steps down one safety tier.
 * - Tunes `pixelScale` [0.55..1.0] and `detailScale` [0.55..1.0] in 1 s windows with hysteresis.
 * - Can be locked during deterministic benchmarks (`B`) or fixed-resolution captures.
 */
export class AdaptiveQuality {
  preset: ForestQualityPreset = 'recommended';
  pixelScale = 1.0;
  detailScale = 1.0;
  locked = false;
  bootCrashFallbackTriggered = false;

  private bootFrames = 0;
  private bootMarkedComplete = false;
  private windowMs = 0;
  private windowFrames = 0;
  private slowStreak = 0;
  private fastStreak = 0;
  private recoverWaitWindows = 3;

  constructor(urlPreset?: string | null, adaptiveDisabled = false) {
    this.locked = adaptiveDisabled;
    const saved = this.loadState();
    if (saved) {
      this.preset = saved.preset;
      this.pixelScale = clamp(saved.pixelScale, 0.55, 1.0);
      this.detailScale = clamp(saved.detailScale, 0.55, 1.0);
      if (saved.pendingLoad) {
        this.bootCrashFallbackTriggered = true;
        if (this.preset === 'high') {
          this.preset = 'recommended';
        } else {
          this.pixelScale = Math.min(this.pixelScale, 0.78);
          this.detailScale = Math.min(this.detailScale, 0.75);
        }
      }
    }
    if (urlPreset === 'high' || urlPreset === 'recommended') {
      this.preset = urlPreset;
    }
    if (adaptiveDisabled) {
      this.pixelScale = 1.0;
      this.detailScale = 1.0;
    }
    this.saveState(true);
  }

  markFrameRendered(): void {
    if (this.bootMarkedComplete) return;
    this.bootFrames++;
    if (this.bootFrames >= 3) {
      this.bootMarkedComplete = true;
      this.saveState(false);
    }
  }

  setPreset(preset: ForestQualityPreset): void {
    this.preset = preset;
    this.pixelScale = 1.0;
    this.detailScale = 1.0;
    this.resetWindow();
    this.saveState(!this.bootMarkedComplete);
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    this.resetWindow();
  }

  resetWindow(): void {
    this.windowMs = 0;
    this.windowFrames = 0;
    this.slowStreak = 0;
    this.fastStreak = 0;
  }

  sampleFrame(rawDtMs: number): AdaptiveQualityChange | null {
    if (this.locked || rawDtMs <= 0 || rawDtMs >= 1000) return null;

    this.windowMs += rawDtMs;
    this.windowFrames++;
    if (this.windowMs < 1000 || this.windowFrames < 4) return null;

    const avgMs = this.windowMs / this.windowFrames;
    this.windowMs = 0;
    this.windowFrames = 0;

    let factor = 1.0;
    if (avgMs > 34.0) {
      // Below ~29.4 FPS: step down immediately
      this.fastStreak = 0;
      this.slowStreak = 0;
      this.recoverWaitWindows = Math.min(this.recoverWaitWindows * 2, 32);
      factor = clamp(24.0 / avgMs, 0.78, 0.9);
    } else if (avgMs > 18.8) {
      // Between ~29.4 and 53 FPS: require 2 consecutive slow windows before stepping down
      this.fastStreak = 0;
      if (++this.slowStreak >= 2) {
        this.slowStreak = 0;
        this.recoverWaitWindows = Math.min(this.recoverWaitWindows * 2, 32);
        factor = clamp(16.6 / avgMs, 0.84, 0.94);
      }
    } else {
      this.slowStreak = 0;
      if (avgMs < 13.5 && ++this.fastStreak >= this.recoverWaitWindows) {
        this.fastStreak = 0;
        factor = 1.07;
      }
    }

    if (factor === 1.0) return null;

    const prevPix = this.pixelScale;
    const prevDet = this.detailScale;
    const midPix = 0.72;

    if (factor < 1.0) {
      if (this.pixelScale > midPix || this.detailScale <= 0.55) {
        const floor = this.detailScale > 0.55 ? midPix : 0.55;
        this.pixelScale = Math.max(floor, this.pixelScale * factor);
      } else {
        this.detailScale = Math.max(0.55, this.detailScale * Math.sqrt(factor));
      }
    } else {
      if (this.detailScale < 1.0) {
        this.detailScale = Math.min(1.0, this.detailScale * factor);
      } else if (this.pixelScale < 1.0) {
        this.pixelScale = Math.min(1.0, this.pixelScale * factor);
      }
    }

    if (
      Math.abs(this.pixelScale - prevPix) < 0.015 &&
      Math.abs(this.detailScale - prevDet) < 0.015
    ) {
      return null;
    }

    this.saveState(!this.bootMarkedComplete);
    return { pixelScale: this.pixelScale, detailScale: this.detailScale };
  }

  private loadState(): StoredQualityState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredQualityState>;
      if (parsed.preset !== 'recommended' && parsed.preset !== 'high') return null;
      return {
        preset: parsed.preset,
        pixelScale: typeof parsed.pixelScale === 'number' ? parsed.pixelScale : 1.0,
        detailScale: typeof parsed.detailScale === 'number' ? parsed.detailScale : 1.0,
        pendingLoad: Boolean(parsed.pendingLoad),
      };
    } catch {
      return null;
    }
  }

  private saveState(pendingLoad: boolean): void {
    try {
      const payload: StoredQualityState = {
        preset: this.preset,
        pixelScale: Number(this.pixelScale.toFixed(3)),
        detailScale: Number(this.detailScale.toFixed(3)),
        pendingLoad,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / private-mode restrictions
    }
  }
}
