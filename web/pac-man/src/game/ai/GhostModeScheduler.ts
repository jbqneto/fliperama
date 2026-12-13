export type ScheduledMode = 'scatter' | 'chase';

interface SchedulePhase {
  readonly mode: ScheduledMode;
  readonly seconds: number;
}

/**
 * Scatter/chase phase lengths from the arcade tables. After the listed phases
 * run out the ghosts chase indefinitely, which is what makes late levels tense.
 */
function buildSchedule(level: number): readonly SchedulePhase[] {
  const durations = level === 1
    ? [7, 20, 7, 20, 5, 20, 5]
    : level <= 4
      ? [7, 20, 7, 20, 5, 1033]
      : [5, 20, 5, 20, 5, 1037];

  return durations.map((seconds, index) => ({
    mode: index % 2 === 0 ? 'scatter' : 'chase',
    seconds,
  }));
}

/** Frightened duration per level, from the arcade table; 0 means power pellets
 *  stop frightening ghosts at all. */
const FRIGHTENED_SECONDS_BY_LEVEL: readonly number[] = [
  6, 5, 4, 3, 2, 5, 2, 2, 1, 5, 2, 1, 1, 3, 1, 1, 0, 1,
];

export function frightenedDurationForLevel(level: number): number {
  if (level < 1) return 0;
  return FRIGHTENED_SECONDS_BY_LEVEL[level - 1] ?? 0;
}

/**
 * Owns the global scatter/chase clock. It knows nothing about individual
 * ghosts, targets, or the maze.
 */
export class GhostModeScheduler {
  private phases: readonly SchedulePhase[];
  private phaseIndex = 0;
  private elapsedInPhaseSeconds = 0;

  constructor(level: number) {
    this.phases = buildSchedule(level);
  }

  get currentMode(): ScheduledMode {
    return this.phases[this.phaseIndex]?.mode ?? 'chase';
  }

  reset(level: number): void {
    this.phases = buildSchedule(level);
    this.phaseIndex = 0;
    this.elapsedInPhaseSeconds = 0;
  }

  /** Advances the clock. Returns true on the step the mode actually flips. */
  update(deltaSeconds: number): boolean {
    const phase = this.phases[this.phaseIndex];
    if (!phase) return false;

    this.elapsedInPhaseSeconds += deltaSeconds;
    if (this.elapsedInPhaseSeconds < phase.seconds) return false;

    const previousMode = phase.mode;
    this.elapsedInPhaseSeconds = 0;
    this.phaseIndex += 1;

    return this.currentMode !== previousMode;
  }
}
