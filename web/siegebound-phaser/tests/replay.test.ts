import { describe, expect, it } from 'vitest';
import { GameModel } from '../src/game/GameModel';
import { ReplayRecorder } from '../src/core/replay';
import { ReplayPlayer } from '../src/game/replayPlayer';

describe('deterministic replay foundation', () => {
  it('records ordered commands with simulation time', () => {
    const recorder = new ReplayRecorder();
    recorder.advance(0.125);
    recorder.record('move', 24);
    recorder.record('weapon', 'secondary');
    expect(recorder.snapshot(7, 'open-field')).toEqual({
      seed: 7,
      stageId: 'open-field',
      commands: [
        { timeMs: 125, type: 'move', value: 24 },
        { timeMs: 125, type: 'weapon', value: 'secondary' },
      ],
    });
  });

  it('exposes the seed and command tape from the model', () => {
    const model = new GameModel(1280, 720, 123);
    model.moveCurrent(10);
    const tape = model.replayTape;
    expect(tape.seed).toBe(123);
    expect(tape.stageId).toBe('open-field');
    expect(tape.commands.at(-1)).toMatchObject({ type: 'move', value: 10 });
  });

  it('replays a tape against a fresh model with the same seed and stage', () => {
    const source = new GameModel(1280, 720, 123);
    source.moveCurrent(10);
    source.selectWeapon('secondary');
    const player = new ReplayPlayer(source.replayTape, 1280, 720);
    player.step(0.1);
    expect(player.finished).toBe(true);
    expect(player.model.currentMachine.x).toBe(source.currentMachine.x);
    expect(player.model.selectedWeaponRole).toBe('secondary');
    expect(player.model.wind).toBe(source.wind);
    expect(player.model.nextConditionId).toBe(source.nextConditionId);
  });
});
