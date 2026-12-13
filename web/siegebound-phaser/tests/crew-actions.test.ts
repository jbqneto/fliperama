import { describe, expect, it } from 'vitest';
import { canUseCrewAction } from '../src/core/crewActions';
import { CREW_ACTIONS } from '../src/data/crewActions';
import { GameModel } from '../src/game/GameModel';

describe('crew actions', () => {
  it('enforces cost, quantity and timing without presentation dependencies', () => {
    const action = CREW_ACTIONS['field-repair'];
    expect(canUseCrewAction(action, { remainingUses: 1, supply: 1, turnState: 'ACTIVE', hasProjectile: false })).toBe(true);
    expect(canUseCrewAction(action, { remainingUses: 0, supply: 1, turnState: 'ACTIVE', hasProjectile: false })).toBe(false);
    expect(canUseCrewAction(action, { remainingUses: 1, supply: 0, turnState: 'ACTIVE', hasProjectile: false })).toBe(false);
    expect(canUseCrewAction(action, { remainingUses: 1, supply: 1, turnState: 'CHARGING', hasProjectile: false })).toBe(false);
  });

  it('applies field repair once and never above machine maximum', () => {
    const model = new GameModel(1280, 720);
    model.currentMachine.hp = 500;
    expect(model.useCrewAction('field-repair')).toBe(true);
    expect(model.currentMachine.hp).toBe(620);
    expect(model.useCrewAction('field-repair')).toBe(false);
  });

  it('makes wind correction affect the effective wind for the shot', () => {
    const model = new GameModel(1280, 720);
    model.wind = 20;
    expect(model.useCrewAction('wind-correction')).toBe(true);
    expect(model.effectiveWind).toBe(8);
  });

  it('applies demolition charge to the next projectile profile', () => {
    const model = new GameModel(1280, 720);
    const baseRadius = model.currentWeapon.profile.blastRadius;
    expect(model.useCrewAction('demolition-charge')).toBe(true);
    expect(model.fire()).toBe(true);
    expect(model.projectile?.profile.blastRadius).toBe(baseRadius + CREW_ACTIONS['demolition-charge'].magnitude);
  });
});
