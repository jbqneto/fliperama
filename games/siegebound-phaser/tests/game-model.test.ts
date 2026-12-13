import { describe, expect, it } from 'vitest';
import { GameModel } from '../src/game/GameModel';
import { summarizeImpact } from '../src/ui/impactSummary';
import { describeTurnResolution } from '../src/ui/turnSummary';

describe('game stages', () => {
  it('keeps restart and next-stage navigation distinct', () => {
    const model = new GameModel(1280, 720);

    expect(model.stageId).toBe('open-field');
    model.machines[0].hp = 1;
    model.machines[0].movementLeft = 0;
    model.selectedWeaponRole = 'signature';
    model.resetCurrentStage();
    expect(model.stageId).toBe('open-field');
    expect(model.machines[0].hp).toBeGreaterThan(1);
    expect(model.machines[0].movementLeft).toBeGreaterThan(0);
    expect(model.selectedWeaponRole).toBe('primary');
    expect(model.activePlayer).toBe(0);
    expect(model.turnSecondsLeft).toBe(20);

    model.nextStage();
    expect(model.stageId).toBe('long-ridge');
    model.nextStage();
    expect(model.stageId).toBe('hidden-basin');
    model.nextStage();
    expect(model.stageId).toBe('open-field');
  });

  it('cancels a charge and commits a pass when its timer expires', () => {
    const model = new GameModel(1280, 720);
    expect(model.beginCharge()).toBe(true);

    model.update(20);

    expect(model.activePlayer).toBe(1);
    expect(model.turnNumber).toBe(2);
    expect(model.turnState).toBe('PREPARE');
    expect(model.projectile).toBeNull();
    expect(model.turnSecondsLeft).toBe(GameModel.TURN_DURATION_SECONDS);
    model.update(0);
    expect(model.turnState).toBe('ACTIVE');
  });

  it('ends an idle turn after twenty seconds', () => {
    const model = new GameModel(1280, 720);

    model.update(19.9);
    expect(model.activePlayer).toBe(0);
    expect(model.turnSecondsLeft).toBeCloseTo(0.1);

    model.update(0.1);
    expect(model.activePlayer).toBe(1);
    expect(model.turnNumber).toBe(2);
    expect(model.turnSecondsLeft).toBe(20);
  });

  it('clamps movement to the per-turn allowance and field bounds', () => {
    const model = new GameModel(1280, 720);
    const allowance = model.currentMachine.movementLeft;

    model.moveCurrent(allowance + 500);

    expect(model.currentMachine.movementLeft).toBe(0);
    expect(model.currentMachine.x).toBeLessThanOrEqual(model.width - 55);
    expect(model.currentMachine.x).toBeGreaterThan(model.width * model.stage.spawnX[0]);
  });

  it('moves through explicit charge and projectile states', () => {
    const model = new GameModel(1280, 720);

    expect(model.turnState).toBe('ACTIVE');
    expect(model.beginCharge()).toBe(true);
    expect(model.turnState).toBe('CHARGING');
    expect(model.selectWeapon('secondary')).toBe(false);
    expect(model.fire()).toBe(true);
    expect(model.turnState).toBe('PROJECTILE');
    expect(model.turnPhase).toBe('PROJECTILE_FLYING');
    model.moveCurrent(20);
    expect(model.currentMachine.x).toBe(model.machines[0].x);
  });

  it('advances the public condition cycle after a committed turn', () => {
    const model = new GameModel(1280, 720);
    const nextCondition = model.nextConditionId;

    model.pass();
    expect(model.turnState).toBe('PREPARE');
    model.update(0);
    expect(model.turnState).toBe('ACTIVE');
    expect(model.conditionId).toBe(nextCondition);
  });

  it('projects the selected weapon delay from core data', () => {
    const model = new GameModel(1280, 720);
    const primaryDelay = model.currentActionDelayEstimate;
    model.selectWeapon('signature');
    expect(model.currentActionDelayEstimate).toBeGreaterThan(primaryDelay);
  });

  it('applies condition modifiers without changing the base wind value', () => {
    const model = new GameModel(1280, 720);
    model.conditionId = 'strong-gust';
    model.wind = 20;
    expect(model.effectiveWind).toBe(36);

    model.conditionId = 'wind-shift';
    expect(model.effectiveWind).toBe(-20);
    expect(model.projectileGravityMultiplier).toBe(1);
  });

  it('publishes actual damage dealt with an impact event', () => {
    const model = new GameModel(1280, 720);
    const target = model.machines[1];

    expect(model.fire()).toBe(true);
    model.projectile!.position = { x: target.x, y: model.terrain.getHeightAt(target.x) };
    model.projectile!.velocity = { x: 0, y: 0 };
    model.update(1 / 120);

    expect(model.lastImpact).not.toBeNull();
    expect(model.lastImpact!.damageByPlayer[1]).toBeGreaterThan(0);
    expect(model.machines[1].hp).toBeLessThan(1000);
    expect(model.turnState).toBe('RESOLVE');

    model.update(GameModel.RESOLVE_HOLD_SECONDS);
    expect(model.turnState).toBe('PREPARE');
  });

  it('formats impact results consistently for presentation layers', () => {
    expect(summarizeImpact({ damageByPlayer: [0, 42.6], radius: 51.8 })).toEqual({
      title: 'P2  -43 HP',
      detail: 'CRATER  52m',
      totalDamage: 43,
    });
    expect(summarizeImpact({ damageByPlayer: [0, 0], radius: 20 })).toEqual({
      title: 'MISS',
      detail: 'CRATER  20m',
      totalDamage: 0,
    });
  });

  it('keeps the next-turn resolution message explicit', () => {
    expect(describeTurnResolution(1, { damageByPlayer: [0, 42.6], radius: 51.8, x: 0, y: 0, damage: 100, owner: 0 })).toBe('PLAYER 2 TURN  ·  HIT -43 HP');
    expect(describeTurnResolution(0, { damageByPlayer: [0, 0], radius: 20, x: 0, y: 0, damage: 100, owner: 0 })).toBe('PLAYER 1 TURN  ·  MISS');
    expect(describeTurnResolution(0, null)).toBe('PLAYER 1 TURN');
  });

  it('ends the match immediately after a lethal impact', () => {
    const model = new GameModel(1280, 720);
    const target = model.machines[1];
    target.hp = 1;

    expect(model.fire()).toBe(true);
    model.projectile!.position = { x: target.x, y: model.terrain.getHeightAt(target.x) };
    model.projectile!.velocity = { x: 0, y: 0 };
    model.update(1 / 120);

    expect(model.winner).toBe(0);
    expect(model.turnState).toBe('MATCH_END');
  });

  it('makes a machine fall when occupancy beneath it is removed', () => {
    const model = new GameModel(1280, 720);
    const machine = model.currentMachine;
    const originalY = machine.y;
    model.terrain.subtractCircle(machine.x, machine.y + 18, 90);
    model.update(0.25);
    expect(machine.grounded).toBe(false);
    expect(machine.y).toBeGreaterThan(originalY);
  });

  it('bunges a machine that falls beyond the death boundary', () => {
    const model = new GameModel(1280, 720);
    const machine = model.currentMachine;
    model.terrain.subtractCircle(machine.x, machine.y + 18, 400);
    model.update(2);
    expect(machine.hp).toBe(0);
    expect(model.winner).toBe(1);
    expect(model.turnState).toBe('MATCH_END');
  });

  it('launches multi-shot weapons as deterministic projectile groups', () => {
    const model = new GameModel(1280, 720);
    model.setStage('hidden-basin');
    model.selectWeapon('secondary');
    expect(model.currentWeapon.behavior).toBe('multi-shot');
    expect(model.fire()).toBe(true);
    expect(model.projectiles).toHaveLength(3);
    expect(model.projectiles.map((projectile) => projectile.velocity.x)).toEqual(
      expect.arrayContaining([expect.any(Number), expect.any(Number), expect.any(Number)]),
    );
  });
});
