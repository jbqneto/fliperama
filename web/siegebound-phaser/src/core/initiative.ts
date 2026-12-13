import type { PlayerId } from './types';

export interface InitiativeEntry {
  playerId: PlayerId;
  nextActionAt: number;
  eligible?: boolean;
}

/** Deterministic timeline scheduler. Lower timestamps act first; player 0 wins ties. */
export class InitiativeScheduler {
  static readonly TIME_DELAY_FACTOR = 12;

  private entries: InitiativeEntry[] = [
    { playerId: 0, nextActionAt: 0, eligible: true },
    { playerId: 1, nextActionAt: 0, eligible: true },
  ];

  reset(): void {
    this.entries = [{ playerId: 0, nextActionAt: 0, eligible: true }, { playerId: 1, nextActionAt: 0, eligible: true }];
  }

  register(playerId: PlayerId, nextActionAt = 0): void {
    const existing = this.entries.find((entry) => entry.playerId === playerId);
    if (existing) { existing.nextActionAt = nextActionAt; existing.eligible = true; return; }
    this.entries.push({ playerId, nextActionAt, eligible: true });
  }

  removeActor(playerId: PlayerId): void {
    const entry = this.entries.find((candidate) => candidate.playerId === playerId);
    if (entry) entry.eligible = false;
  }

  get activePlayer(): PlayerId {
    return this.sortedEntries()[0]?.playerId ?? 0;
  }

  commitAction(playerId: PlayerId, actionDelay: number, elapsedTurnSeconds: number): void {
    const entry = this.entries.find((candidate) => candidate.playerId === playerId);
    if (!entry || entry.eligible === false) return;
    entry.nextActionAt += Math.max(0, actionDelay) + Math.max(0, elapsedTurnSeconds) * InitiativeScheduler.TIME_DELAY_FACTOR;
  }

  preview(count: number, projectedDelay?: (playerId: PlayerId) => number): PlayerId[] {
    const entries = this.entries.filter((entry) => entry.eligible !== false).map((entry) => ({ ...entry }));
    const result: PlayerId[] = [];
    for (let index = 0; index < count; index += 1) {
      entries.sort((left, right) => left.nextActionAt - right.nextActionAt || left.playerId - right.playerId);
      const next = entries[0]!;
      result.push(next.playerId);
      next.nextActionAt += projectedDelay?.(next.playerId) ?? 1;
    }
    return result;
  }

  snapshot(): InitiativeEntry[] {
    return this.entries.filter((entry) => entry.eligible !== false).map((entry) => ({ ...entry }));
  }

  private sortedEntries(): InitiativeEntry[] {
    return this.entries.filter((entry) => entry.eligible !== false).sort((left, right) => left.nextActionAt - right.nextActionAt || left.playerId - right.playerId);
  }
}
