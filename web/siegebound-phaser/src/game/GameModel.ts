import { FIXED_DT, stepProjectile, clamp } from '../core/ballistics';
import { InitiativeScheduler } from '../core/initiative';
import { TurnStateMachine, type TurnPhase } from '../core/turnStateMachine';
import { createWeaponProjectiles, splitAtApex } from '../core/weapons';
import type { GameEvent } from './events';
import { ReplayRecorder, type ReplayTape } from '../core/replay';
import { SeededRandom } from '../core/random';
import { HeightmapTerrain } from '../core/terrain';
import type { ConditionId, CrewActionId, EraId, MachineId, MachineState, PlayerId, ProjectileState, StageId, TurnState, WeaponDefinition, WeaponRole } from '../core/types';
import { ERAS, MACHINES, WEAPONS } from '../data/catalog';
import { CONDITION_ORDER, CONDITIONS } from '../data/conditions';
import { CREW_ACTIONS } from '../data/crewActions';
import { canUseCrewAction } from '../core/crewActions';
import { STAGES, STAGE_ORDER } from '../data/stages';

export interface ImpactEvent {
  x: number;
  y: number;
  radius: number;
  damage: number;
  damageByPlayer: [number, number];
  owner: PlayerId;
}

export class GameModel {
  static readonly TURN_DURATION_SECONDS = 20;
  static readonly RESOLVE_HOLD_SECONDS = 0.35;
  readonly width: number;
  readonly height: number;
  terrain: HeightmapTerrain;
  machines: [MachineState, MachineState];
  projectiles: ProjectileState[] = [];
  eraId: EraId = 'late-antiquity';
  stageId: StageId = 'open-field';
  activePlayer: PlayerId = 0;
  turnState: TurnState = 'ACTIVE';
  selectedWeaponRole: WeaponRole = 'primary';
  wind = 0;
  conditionId: ConditionId = 'normal';
  nextConditionId: ConditionId = 'strong-gust';
  turnNumber = 1;
  turnSecondsLeft = GameModel.TURN_DURATION_SECONDS;
  winner: PlayerId | null = null;
  lastImpact: ImpactEvent | null = null;
  private readonly eventQueue: GameEvent[] = [];
  crewSupply: [number, number] = [4, 4];
  crewUses: [Record<CrewActionId, number>, Record<CrewActionId, number>] = [this.createCrewUses(), this.createCrewUses()];
  private readonly initiative = new InitiativeScheduler();
  private readonly turnFlow = new TurnStateMachine();
  private pendingActionDelay = 0;
  private pendingDelayReduction = 0;
  private pendingBlastRadiusBonus = 0;
  private windCorrection = 0;
  private resolveSecondsLeft = 0;

  private accumulator = 0;
  private supportAccumulator = 0;
  private readonly random: SeededRandom;
  private readonly replay = new ReplayRecorder();
  readonly seed: number;

  constructor(width: number, height: number, seed = 0x5eed1234) {
    this.width = width;
    this.height = height;
    this.seed = seed >>> 0;
    this.random = new SeededRandom(this.seed);
    this.terrain = new HeightmapTerrain(width, height, STAGES['open-field'].terrainSeed);
    this.machines = [
      this.makeMachine(0, 'ballista', width * 0.17, 1),
      this.makeMachine(1, 'onager', width * 0.83, -1),
    ];
    this.setStage('open-field');
  }

  get projectile(): ProjectileState | null { return this.projectiles[0] ?? null; }
  consumeEvents(): GameEvent[] { return this.eventQueue.splice(0, this.eventQueue.length); }

  update(deltaSeconds: number): void {
    this.replay.advance(deltaSeconds);
    this.lastImpact = null;
    if (this.winner !== null) return;
    this.advanceSupport(deltaSeconds);

    if (this.turnState === 'PREPARE') {
      this.setTurnState('ACTIVE');
      return;
    }

    if (this.turnState === 'RESOLVE') {
      this.resolveSecondsLeft = Math.max(0, this.resolveSecondsLeft - Math.max(0, deltaSeconds));
      if (this.resolveSecondsLeft <= 0) this.endTurn();
      return;
    }

    if (this.projectiles.length === 0) {
      this.turnSecondsLeft = Math.max(0, this.turnSecondsLeft - Math.max(0, deltaSeconds));
      if (this.turnSecondsLeft <= 0.001) this.commitTimeoutPass();
      return;
    }

    this.accumulator += Math.min(deltaSeconds, 0.05);

    while (this.accumulator >= FIXED_DT && this.projectiles.length > 0) {
      for (const projectile of [...this.projectiles]) {
        if (!projectile.alive) continue;
        stepProjectile(projectile, FIXED_DT, this.effectiveWind, this.projectileGravityMultiplier);
        if (projectile.behavior === 'split-at-apex' && projectile.behaviorTriggered) {
          const children = splitAtApex(projectile);
          if (children.length > 1) {
            projectile.alive = false;
            this.projectiles.push(...children);
            this.eventQueue.push({ type: 'ProjectileSplit', playerId: projectile.owner, position: { ...projectile.position }, count: children.length });
          }
        }
        this.detectProjectileCollision(projectile);
      }
      this.projectiles = this.projectiles.filter((projectile) => projectile.alive);
      this.accumulator -= FIXED_DT;
    }
  }

  fire(): boolean {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('fire')) return false;
    this.replay.record('fire');

    const machine = this.currentMachine;
    const def = MACHINES[machine.machineId];
    const weapon = this.currentWeapon;
    const muzzle = this.getMuzzlePosition(machine);

    const profile = { ...weapon.profile, blastRadius: weapon.profile.blastRadius + this.pendingBlastRadiusBonus };
    this.projectiles = createWeaponProjectiles(machine.playerId, {
      origin: muzzle,
      angleDeg: machine.angleDeg,
      power: machine.power,
      direction: machine.facing,
      muzzleVelocity: def.muzzleVelocity * this.projectileVelocityMultiplier,
      profile,
      behavior: weapon.behavior,
    });
    this.eventQueue.push({ type: 'ProjectileLaunched', playerId: machine.playerId, weaponId: weapon.id, origin: muzzle });
    this.pendingActionDelay = Math.max(0, def.baseDelay + weapon.delay - this.pendingDelayReduction);
    this.pendingDelayReduction = 0;
    this.pendingBlastRadiusBonus = 0;
    this.setTurnState('PROJECTILE');

    return true;
  }

  beginCharge(): boolean {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('start-charge')) return false;
    this.setTurnState('CHARGING');
    this.replay.record('charge-start');
    return true;
  }

  cancelCharge(): void {
    if (this.turnState === 'CHARGING') this.setTurnState('ACTIVE');
  }

  pass(): boolean {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('pass')) return false;
    const machine = this.currentMachine;
    this.replay.record('pass');
    this.pendingActionDelay = MACHINES[machine.machineId].baseDelay + 180;
    this.endTurn();
    return true;
  }

  selectWeapon(role: WeaponRole): boolean {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('select-weapon')) return false;
    this.selectedWeaponRole = role;
    this.replay.record('weapon', role);
    this.eventQueue.push({ type: 'WeaponSelected', playerId: this.activePlayer, weaponId: this.currentWeapon.id });
    return true;
  }

  changeAngle(delta: number): void {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('aim')) return;
    const machine = this.currentMachine;
    const def = MACHINES[machine.machineId];
    machine.angleDeg = clamp(machine.angleDeg + delta, def.minAngle, def.maxAngle);
    this.replay.record('angle', delta);
  }

  changePower(delta: number): void {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('power')) return;
    this.currentMachine.power = clamp(this.currentMachine.power + delta, 0.15, 1);
    this.replay.record('power', delta);
  }

  setPower(power: number): void {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('power')) return;
    this.currentMachine.power = clamp(power, 0.15, 1);
  }

  useCrewAction(actionId: CrewActionId): boolean {
    const definition = CREW_ACTIONS[actionId];
    const player = this.activePlayer;
    const remainingUses = this.crewUses[player][actionId];
    if (!this.turnFlow.canAccept('use-item') || !canUseCrewAction(definition, { remainingUses, supply: this.crewSupply[player], turnState: this.turnState, hasProjectile: this.projectile !== null })) return false;

    this.crewUses[player][actionId] -= 1;
    this.crewSupply[player] -= definition.cost;
    this.pendingActionDelay += definition.delay;
    if (definition.effect === 'reduce-delay') this.pendingDelayReduction += definition.magnitude;
    if (definition.effect === 'repair-hp') {
      const machine = this.currentMachine;
      machine.hp = Math.min(MACHINES[machine.machineId].maxHp, machine.hp + definition.magnitude);
    }
    if (definition.effect === 'correct-wind') this.windCorrection += this.wind === 0 ? 0 : this.wind > 0 ? -definition.magnitude : definition.magnitude;
    if (definition.effect === 'increase-blast-radius') this.pendingBlastRadiusBonus += definition.magnitude;
    this.replay.record('crew-action', actionId);
    return true;
  }

  moveCurrent(deltaX: number): void {
    if (this.projectile || this.winner !== null || !this.turnFlow.canAccept('move')) return;
    const machine = this.currentMachine;
    const amount = clamp(deltaX, -machine.movementLeft, machine.movementLeft);
    const target = clamp(machine.x + amount, 55, this.width - 55);
    const actual = target - machine.x;
    machine.x = target;
    machine.movementLeft = Math.max(0, machine.movementLeft - Math.abs(actual));
    this.replay.record('move', actual);
    machine.y = this.terrain.getHeightAt(machine.x) - 18;
    machine.verticalVelocity = 0;
    machine.grounded = true;
  }

  cycleMachine(playerId: PlayerId, nextMachineId: MachineId): void {
    if (this.projectile || this.winner !== null) return;
    const machine = this.machines[playerId];
    const def = MACHINES[nextMachineId];
    machine.machineId = nextMachineId;
    machine.hp = Math.min(machine.hp, def.maxHp);
    machine.angleDeg = clamp(machine.angleDeg, def.minAngle, def.maxAngle);
    machine.movementLeft = def.movementPerTurn;
  }

  setEra(eraId: EraId): void {
    this.eraId = eraId;
  }

  setStage(stageId: StageId): void {
    const stage = STAGES[stageId];
    this.replay.reset();
    this.stageId = stageId;
    this.eraId = stage.eraId;
    this.terrain = new HeightmapTerrain(this.width, this.height, stage.terrainSeed);
    this.activePlayer = 0;
    this.setTurnState('ACTIVE');
    this.selectedWeaponRole = 'primary';
    this.turnNumber = 1;
    this.turnSecondsLeft = GameModel.TURN_DURATION_SECONDS;
    this.winner = null;
    this.projectiles = [];
    this.lastImpact = null;
    this.pendingActionDelay = 0;
    this.pendingDelayReduction = 0;
    this.pendingBlastRadiusBonus = 0;
    this.windCorrection = 0;
    this.resolveSecondsLeft = 0;
    this.supportAccumulator = 0;
    this.initiative.reset();
    this.crewSupply = [4, 4];
    this.crewUses = [this.createCrewUses(), this.createCrewUses()];
    this.conditionId = 'normal';
    this.nextConditionId = this.pickNextCondition();
    this.machines = [
      this.makeMachine(0, stage.machineIds[0] ?? 'onager', this.width * stage.spawnX[0], 1),
      this.makeMachine(1, stage.machineIds[stage.machineIds.length - 1] ?? 'onager', this.width * stage.spawnX[1], -1),
    ];
    this.rollWind();
    this.settleMachines();
  }

  nextStage(): void {
    const current = STAGE_ORDER.indexOf(this.stageId);
    const next = STAGE_ORDER[(current + 1) % STAGE_ORDER.length] ?? 'open-field';
    this.setStage(next);
  }

  resetCurrentStage(): void {
    this.random.reset();
    this.replay.reset();
    this.setStage(this.stageId);
  }

  get replayTape(): ReplayTape { return this.replay.snapshot(this.seed, this.stageId); }

  get currentMachine(): MachineState {
    return this.machines[this.activePlayer];
  }

  get currentWeapon(): WeaponDefinition {
    const machine = MACHINES[this.currentMachine.machineId];
    return WEAPONS[machine.weaponIds[this.selectedWeaponRole]];
  }

  get currentActionDelayEstimate(): number {
    const definition = MACHINES[this.currentMachine.machineId];
    return Math.max(0, definition.baseDelay + this.currentWeapon.delay + this.pendingActionDelay - this.pendingDelayReduction);
  }

  get condition() {
    return CONDITIONS[this.conditionId];
  }

  get nextCondition() {
    return CONDITIONS[this.nextConditionId];
  }

  get effectiveWind(): number {
    return this.wind * this.condition.windMultiplier + this.windCorrection;
  }

  get projectileGravityMultiplier(): number {
    return this.condition.gravityMultiplier;
  }

  get projectileVelocityMultiplier(): number {
    return this.condition.velocityMultiplier;
  }

  get initiativePreview(): PlayerId[] {
    return this.initiative.preview(6, (playerId) => {
      const machine = this.machines[playerId];
      const role = playerId === this.activePlayer ? this.selectedWeaponRole : 'primary';
      return MACHINES[machine.machineId].baseDelay + WEAPONS[MACHINES[machine.machineId].weaponIds[role]].delay;
    });
  }

  get era() {
    return ERAS[this.eraId];
  }

  get stage() {
    return STAGES[this.stageId];
  }

  hasVisualContact(): boolean {
    const left = this.machines[0];
    const right = this.machines[1];
    if (Math.abs(right.x - left.x) > this.stage.maxVisualContactDistance) return false;

    const from = Math.min(left.x, right.x);
    const to = Math.max(left.x, right.x);
    const steps = Math.max(1, Math.ceil((to - from) / 12));
    for (let index = 1; index < steps; index += 1) {
      const ratio = index / steps;
      const x = from + (to - from) * ratio;
      const lineY = left.y + (right.y - left.y) * ratio;
      if (this.terrain.getHeightAt(x) < lineY - 4) return false;
    }

    return true;
  }

  getMuzzlePosition(machine: MachineState) {
    const def = MACHINES[machine.machineId];
    const angle = (machine.angleDeg * Math.PI) / 180;
    const arm = def.silhouette === 'trebuchet' ? 42 : def.silhouette === 'crossbow' ? 34 : 36;
    return {
      x: machine.x + Math.cos(angle) * arm * machine.facing,
      y: machine.y - 18 - Math.sin(angle) * arm,
    };
  }

  private makeMachine(playerId: PlayerId, machineId: MachineId, x: number, facing: -1 | 1): MachineState {
    const def = MACHINES[machineId];
    return {
      playerId,
      machineId,
      x,
      y: this.terrain.getHeightAt(x) - 18,
      hp: def.maxHp,
      angleDeg: machineId === 'ballista' ? 34 : 52,
      power: 0.72,
      movementLeft: def.movementPerTurn,
      facing,
      verticalVelocity: 0,
      grounded: true,
    };
  }

  private detectProjectileCollision(projectile: ProjectileState): void {

    const p = projectile.position;
    const outOfBounds = p.x < -100 || p.x > this.width + 100 || p.y > this.height + 100;
    const directHit = this.machines.some((machine) => {
      if (machine.playerId === projectile.owner && projectile.ageSeconds < 0.25) return false;
      return Math.hypot(machine.x - p.x, machine.y - p.y) <= 24 + projectile.profile.radius;
    });
    const hitTerrain = this.terrain.isSolid(p);

    if (outOfBounds) {
      projectile.alive = false;
      if (this.projectiles.every((candidate) => !candidate.alive)) this.endTurn();
      return;
    }

    if (!hitTerrain && !directHit) return;

    if (hitTerrain && projectile.behavior === 'piercing' && projectile.terrainPiercesRemaining > 0) {
      projectile.terrainPiercesRemaining -= 1;
      this.terrain.carveCrater(p.x, p.y, Math.max(8, projectile.profile.blastRadius * 0.35));
      return;
    }

    projectile.alive = false;
    const impact: ImpactEvent = {
      x: clamp(p.x, 0, this.width - 1),
      y: clamp(p.y, 0, this.height - 1),
      radius: projectile.profile.blastRadius,
      damage: projectile.profile.damage,
      damageByPlayer: [0, 0],
      owner: projectile.owner,
    };
    this.eventQueue.push({ type: 'ProjectileImpacted', playerId: projectile.owner, position: { x: impact.x, y: impact.y }, radius: impact.radius });

    this.resolveImpact(impact);
    this.lastImpact = impact;
    if (this.winner !== null) {
      this.setTurnState('MATCH_END');
      this.projectiles = [];
    } else if (this.projectiles.every((candidate) => !candidate.alive)) {
      this.setTurnState('RESOLVE');
      this.resolveSecondsLeft = GameModel.RESOLVE_HOLD_SECONDS;
    }
  }

  private resolveImpact(impact: ImpactEvent): void {
    this.terrain.carveCrater(impact.x, impact.y, impact.radius);
    this.eventQueue.push({ type: 'TerrainModified', position: { x: impact.x, y: impact.y }, radius: impact.radius });

    for (const machine of this.machines) {
      const dx = machine.x - impact.x;
      const dy = machine.y - impact.y;
      const distance = Math.hypot(dx, dy);
      const damageRadius = impact.radius * 1.7;
      if (distance >= damageRadius) continue;

      const falloff = 1 - distance / damageRadius;
      const damage = impact.damage * falloff;
      impact.damageByPlayer[machine.playerId] = damage;
      machine.hp = Math.max(0, machine.hp - damage);
      this.eventQueue.push({ type: 'DamageApplied', playerId: machine.playerId, damage });
      if (machine.hp <= 0) this.winner = machine.playerId === 0 ? 1 : 0;
      if (machine.hp <= 0) this.initiative.removeActor(machine.playerId);
    }

  }

  private settleMachines(): void {
    for (const machine of this.machines) {
      machine.y = this.terrain.getHeightAt(machine.x) - 18;
      machine.verticalVelocity = 0;
      machine.grounded = true;
    }
  }

  private advanceSupport(deltaSeconds: number): void {
    this.supportAccumulator += Math.max(0, deltaSeconds);
    while (this.supportAccumulator >= FIXED_DT) {
      this.supportAccumulator -= FIXED_DT;
      this.stepSupport(FIXED_DT);
    }
  }

  private stepSupport(dt: number): void {
    for (const machine of this.machines) {
      if (machine.hp <= 0) continue;
      const surfaceY = this.terrain.findSurface(machine.x);
      const hasSupport = surfaceY < this.height;
      const supportY = surfaceY - 18;

      if (hasSupport && machine.y >= supportY - 0.5) {
        machine.y = supportY;
        machine.verticalVelocity = 0;
        machine.grounded = true;
        continue;
      }

      machine.grounded = false;
      machine.verticalVelocity += 560 * dt;
      machine.y += machine.verticalVelocity * dt;
      if (hasSupport && machine.y >= supportY) {
        machine.y = supportY;
        machine.verticalVelocity = 0;
        machine.grounded = true;
      } else if (machine.y > this.height + 60) {
        machine.hp = 0;
        this.initiative.removeActor(machine.playerId);
        this.eventQueue.push({ type: 'UnitBunged', playerId: machine.playerId });
        this.winner = machine.playerId === 0 ? 1 : 0;
        this.setTurnState('MATCH_END');
      }
    }
  }

  private endTurn(): void {
    if (this.winner !== null) {
      this.setTurnState('MATCH_END');
      return;
    }
    const actingPlayer = this.activePlayer;
    const actionDelay = this.pendingActionDelay;
    const elapsedTurnSeconds = GameModel.TURN_DURATION_SECONDS - this.turnSecondsLeft;
    this.initiative.commitAction(actingPlayer, actionDelay, elapsedTurnSeconds);
    this.activePlayer = this.initiative.activePlayer;
    this.turnNumber += 1;
    const def = MACHINES[this.currentMachine.machineId];
    this.currentMachine.movementLeft = def.movementPerTurn;
    this.turnSecondsLeft = GameModel.TURN_DURATION_SECONDS;
    this.selectedWeaponRole = 'primary';
    this.pendingActionDelay = 0;
    this.pendingDelayReduction = 0;
    this.pendingBlastRadiusBonus = 0;
    this.windCorrection = 0;
    this.resolveSecondsLeft = 0;
    this.conditionId = this.nextConditionId;
    this.nextConditionId = this.pickNextCondition();
    this.setTurnState('PREPARE');
    this.rollWind();
    this.eventQueue.push({ type: 'TurnEnded', playerId: actingPlayer, delay: actionDelay });
    this.eventQueue.push({ type: 'InitiativeChanged', activePlayer: this.activePlayer });
    this.eventQueue.push({ type: 'TurnStarted', playerId: this.activePlayer, turnNumber: this.turnNumber });
  }

  /** A timeout always cancels charging before committing the standard pass cost. */
  private commitTimeoutPass(): void {
    this.cancelCharge();
    this.pass();
  }

  get turnPhase(): TurnPhase { return this.turnFlow.state; }

  private setTurnState(state: TurnState): void {
    this.turnState = state;
    const phase: TurnPhase = state === 'PREPARE' ? 'TURN_START'
      : state === 'ACTIVE' ? 'AIMING'
      : state === 'PROJECTILE' ? 'PROJECTILE_FLYING'
      : state === 'RESOLVE' ? 'IMPACT_RESOLUTION'
      : state;
    this.turnFlow.sync(phase);
  }

  private pickNextCondition(): ConditionId {
    const index = Math.floor(this.random.next() * CONDITION_ORDER.length);
    return CONDITION_ORDER[index] ?? 'normal';
  }

  private createCrewUses(): Record<CrewActionId, number> {
    return {
      'rapid-reload': CREW_ACTIONS['rapid-reload'].maxUses,
      'field-repair': CREW_ACTIONS['field-repair'].maxUses,
      'wind-correction': CREW_ACTIONS['wind-correction'].maxUses,
      'demolition-charge': CREW_ACTIONS['demolition-charge'].maxUses,
    };
  }

  private rollWind(): void {
    // Gameplay acceleration in px/s². Kept intentionally modest for learnable trajectories.
    this.wind = Math.round(this.random.range(-48, 48) * 10) / 10;
  }
}
