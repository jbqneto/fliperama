export interface GameLoopCallbacks {
  update(fixedDeltaSeconds: number): void;
  render(interpolationAlpha: number): void;
}

export class GameLoop {
  private frameId: number | null = null;
  private lastTimestampMs: number | null = null;
  private accumulatorSeconds = 0;

  constructor(
    private readonly fixedStepSeconds: number,
    private readonly maxFrameDeltaSeconds: number,
    private readonly callbacks: GameLoopCallbacks,
  ) {}

  start(): void {
    if (this.frameId !== null) return;
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);

    this.frameId = null;
    this.lastTimestampMs = null;
    this.accumulatorSeconds = 0;
  }

  private readonly tick = (timestampMs: number): void => {
    if (this.lastTimestampMs === null) this.lastTimestampMs = timestampMs;

    const rawDeltaSeconds = (timestampMs - this.lastTimestampMs) / 1000;
    this.lastTimestampMs = timestampMs;

    const frameDeltaSeconds = Math.min(Math.max(rawDeltaSeconds, 0), this.maxFrameDeltaSeconds);

    this.accumulatorSeconds += frameDeltaSeconds;

    while (this.accumulatorSeconds >= this.fixedStepSeconds) {
      this.callbacks.update(this.fixedStepSeconds);
      this.accumulatorSeconds -= this.fixedStepSeconds;
    }

    this.callbacks.render(this.accumulatorSeconds / this.fixedStepSeconds);
    this.frameId = requestAnimationFrame(this.tick);
  };
}
