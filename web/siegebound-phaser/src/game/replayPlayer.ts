import type { ReplayCommand, ReplayTape } from '../core/replay';
import type { WeaponRole } from '../core/types';
import { GameModel } from './GameModel';

export class ReplayPlayer {
  readonly model: GameModel;
  private elapsedMs = 0;
  private commandIndex = 0;

  constructor(tape: ReplayTape, width: number, height: number) {
    this.model = new GameModel(width, height, tape.seed);
    if (this.model.stageId !== tape.stageId) this.model.setStage(tape.stageId);
    this.commands = tape.commands.map((command) => ({ ...command }));
  }

  private readonly commands: ReplayCommand[];

  step(deltaSeconds: number): void {
    const nextTime = this.elapsedMs + Math.max(0, deltaSeconds) * 1000;
    while (this.commandIndex < this.commands.length && this.commands[this.commandIndex]!.timeMs <= nextTime) {
      this.apply(this.commands[this.commandIndex]!);
      this.commandIndex += 1;
    }
    this.model.update(deltaSeconds);
    this.elapsedMs = nextTime;
  }

  get finished(): boolean { return this.commandIndex >= this.commands.length; }

  private apply(command: ReplayCommand): void {
    switch (command.type) {
      case 'move': this.model.moveCurrent(Number(command.value ?? 0)); break;
      case 'angle': this.model.changeAngle(Number(command.value ?? 0)); break;
      case 'power': this.model.changePower(Number(command.value ?? 0)); break;
      case 'weapon': this.model.selectWeapon(command.value as WeaponRole); break;
      case 'charge-start': this.model.beginCharge(); break;
      case 'fire': this.model.fire(); break;
      case 'pass': this.model.pass(); break;
      case 'crew-action': this.model.useCrewAction(command.value as Parameters<GameModel['useCrewAction']>[0]); break;
    }
  }
}
