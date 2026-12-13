import { GAME_CONFIG } from '../config/gameConfig';
import type { GhostState, PlayerState } from '../core/Entity';

export class CollisionSystem {
  playerTouchesGhost(player: PlayerState, ghost: GhostState): boolean {
    const dx = player.position.col - ghost.position.col;
    const dy = player.position.row - ghost.position.row;
    const distanceSquared = dx * dx + dy * dy;
    const radiusSquared = GAME_CONFIG.collisionRadiusTiles ** 2;

    return distanceSquared < radiusSquared;
  }
}
