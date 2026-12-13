import { describe, expect, it } from 'vitest';
import { applyGameCommand } from '../src/game/commands';
import { GameModel } from '../src/game/GameModel';

describe('commands and game events', () => {
  it('rejects commands from a non-active player', () => {
    const model = new GameModel(1280, 720);
    expect(applyGameCommand(model, { type: 'MoveCommand', playerId: 1, deltaX: 20 })).toBe(false);
    expect(model.machines[1].x).toBe(1280 * 0.83);
  });

  it('emits presentation-neutral launch and weapon events', () => {
    const model = new GameModel(1280, 720);
    applyGameCommand(model, { type: 'SelectWeaponCommand', playerId: 0, role: 'secondary' });
    applyGameCommand(model, { type: 'FireCommand', playerId: 0, weaponRole: 'secondary', angleDeg: 34, power: 0.72 });
    expect(model.consumeEvents().map((event) => event.type)).toEqual(['WeaponSelected', 'ProjectileLaunched']);
  });
});
