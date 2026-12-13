import type { StageId } from './types';

export type ReplayCommandType = 'move' | 'angle' | 'power' | 'weapon' | 'charge-start' | 'fire' | 'pass' | 'crew-action';
export interface ReplayCommand { timeMs: number; type: ReplayCommandType; value?: number | string; }
export interface ReplayTape { seed: number; stageId: StageId; commands: ReplayCommand[]; }

export class ReplayRecorder {
  private readonly commands: ReplayCommand[] = [];
  private timeMs = 0;
  advance(deltaSeconds: number): void { this.timeMs += Math.max(0, deltaSeconds) * 1000; }
  record(type: ReplayCommandType, value?: number | string): void { this.commands.push({ timeMs: Math.round(this.timeMs), type, value }); }
  snapshot(seed: number, stageId: StageId): ReplayTape { return { seed, stageId, commands: this.commands.map((command) => ({ ...command })) }; }
  reset(): void { this.commands.length = 0; this.timeMs = 0; }
}
