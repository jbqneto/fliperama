import type { PlayerId, Vec2, WeaponId } from '../core/types';

export type GameEvent =
  | { type: 'TurnStarted'; playerId: PlayerId; turnNumber: number }
  | { type: 'WeaponSelected'; playerId: PlayerId; weaponId: WeaponId }
  | { type: 'ProjectileLaunched'; playerId: PlayerId; weaponId: WeaponId; origin: Vec2 }
  | { type: 'ProjectileSplit'; playerId: PlayerId; position: Vec2; count: number }
  | { type: 'ProjectileImpacted'; playerId: PlayerId; position: Vec2; radius: number }
  | { type: 'TerrainModified'; position: Vec2; radius: number }
  | { type: 'DamageApplied'; playerId: PlayerId; damage: number }
  | { type: 'UnitStartedFalling'; playerId: PlayerId }
  | { type: 'UnitBunged'; playerId: PlayerId }
  | { type: 'TurnEnded'; playerId: PlayerId; delay: number }
  | { type: 'InitiativeChanged'; activePlayer: PlayerId }
  | { type: 'MatchEnded'; winner: PlayerId };
