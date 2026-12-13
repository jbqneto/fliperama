import type { CrewActionId, PlayerId, WeaponRole } from '../core/types';
import type { GameModel } from './GameModel';

export type GameCommand =
  | { type: 'MoveCommand'; playerId: PlayerId; deltaX: number }
  | { type: 'AimCommand'; playerId: PlayerId; delta: number }
  | { type: 'PowerCommand'; playerId: PlayerId; delta: number }
  | { type: 'SelectWeaponCommand'; playerId: PlayerId; role: WeaponRole }
  | { type: 'StartChargeCommand'; playerId: PlayerId }
  | { type: 'FireCommand'; playerId: PlayerId; weaponRole: WeaponRole; angleDeg: number; power: number }
  | { type: 'PassCommand'; playerId: PlayerId }
  | { type: 'CrewActionCommand'; playerId: PlayerId; actionId: CrewActionId };

export function applyGameCommand(model: GameModel, command: GameCommand): boolean {
  if (model.activePlayer !== command.playerId || model.winner !== null) return false;
  switch (command.type) {
    case 'MoveCommand': model.moveCurrent(command.deltaX); return true;
    case 'AimCommand': model.changeAngle(command.delta); return true;
    case 'PowerCommand': model.changePower(command.delta); return true;
    case 'SelectWeaponCommand': return model.selectWeapon(command.role);
    case 'StartChargeCommand': return model.beginCharge();
    case 'FireCommand': model.setPower(command.power); return model.fire();
    case 'PassCommand': return model.pass();
    case 'CrewActionCommand': return model.useCrewAction(command.actionId);
  }
}
