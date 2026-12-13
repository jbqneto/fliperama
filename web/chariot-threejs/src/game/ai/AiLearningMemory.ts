export interface AiLearningSnapshot {
  readonly boundaryCollisions: number;
  readonly completedLaps: number;
  readonly averageLapSeconds: number;
}

/**
 * Deterministic online adaptation, not machine learning: mistakes make the
 * driver more conservative for the remainder of this race. It is bounded so
 * the AI cannot acquire hidden physics advantages or become permanently slow.
 */
export class AiLearningMemory {
  private boundaryCollisions = 0;
  private completedLaps = 0;
  private lapStartedAt = 0;
  private lapTimes: number[] = [];

  recordBoundaryCollision(): void {
    this.boundaryCollisions += 1;
  }

  recordLap(completedAtSeconds: number): void {
    if (this.lapStartedAt > 0)
      this.lapTimes.push(Math.max(0, completedAtSeconds - this.lapStartedAt));
    this.lapStartedAt = completedAtSeconds;
    this.completedLaps += 1;
  }

  getSpeedTargetModifier(): number {
    return Math.max(0.86, 1 - Math.min(0.14, this.boundaryCollisions * 0.015));
  }

  getLookaheadModifier(): number {
    return Math.min(1.25, 1 + Math.min(0.25, this.boundaryCollisions * 0.025));
  }

  snapshot(): AiLearningSnapshot {
    const averageLapSeconds =
      this.lapTimes.length > 0
        ? this.lapTimes.reduce((sum, value) => sum + value, 0) / this.lapTimes.length
        : 0;
    return {
      boundaryCollisions: this.boundaryCollisions,
      completedLaps: this.completedLaps,
      averageLapSeconds,
    };
  }
}
