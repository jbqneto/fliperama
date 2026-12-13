import type { RacingLineProjection, RacingLine } from '../track/RacingLine';
import type { RacerProgress } from './RacerProgress';

export class RaceProgressSystem {
  private readonly previousDistances = new Map<string, number>();

  constructor(private readonly checkpointCount = 0) {}

  update(
    racerId: string,
    progress: RacerProgress,
    projection: RacingLineProjection,
    line: RacingLine,
    raceLaps = Number.POSITIVE_INFINITY,
  ): void {
    const previous = this.previousDistances.get(racerId);
    if (previous !== undefined) {
      const forward = line.forwardDistance(previous, projection.distanceAlongTrack);
      const backward = line.forwardDistance(projection.distanceAlongTrack, previous);
      // A lap is only credited for a meaningful forward wrap, never for a
      // small reverse movement over the start line.
      if (
        forward < line.totalLength * 0.35 &&
        projection.distanceAlongTrack < previous &&
        backward > line.totalLength * 0.5
      ) {
        if (this.checkpointCount === 0 || progress.nextCheckpointIndex >= this.checkpointCount) {
          progress.lap += 1;
          progress.nextCheckpointIndex = 0;
        }
      }
      this.advanceCheckpoints(progress, previous, projection.distanceAlongTrack, forward, line);
      if (forward < line.totalLength * 0.35 && forward > 0) progress.totalRaceDistance += forward;
    }
    progress.distanceAlongLap = projection.distanceAlongTrack;
    progress.finished = progress.lap >= raceLaps;
    this.previousDistances.set(racerId, projection.distanceAlongTrack);
  }

  private advanceCheckpoints(
    progress: RacerProgress,
    previous: number,
    current: number,
    forward: number,
    line: RacingLine,
  ): void {
    if (this.checkpointCount === 0 || forward <= 0 || forward >= line.totalLength * 0.35) return;
    let remaining = forward;
    for (let count = 0; count < this.checkpointCount; count += 1) {
      if (progress.nextCheckpointIndex >= this.checkpointCount) return;
      const checkpointDistance =
        (line.totalLength * (progress.nextCheckpointIndex + 1)) / (this.checkpointCount + 1);
      const distanceToCheckpoint = line.forwardDistance(previous, checkpointDistance);
      if (distanceToCheckpoint > remaining + 1e-5) return;
      progress.nextCheckpointIndex += 1;
      remaining -= distanceToCheckpoint;
      previous = checkpointDistance;
      if (previous === current) return;
    }
  }

  reset(racerId?: string): void {
    if (racerId) this.previousDistances.delete(racerId);
    else this.previousDistances.clear();
  }
}
