export const GAME_CONFIG = {
  fixedStepSeconds: 1 / 60,
  maxFrameDeltaSeconds: 0.25,
  playerSpeedTilesPerSecond: 5.25,
  ghostSpeedTilesPerSecond: 4.6,
  frightenedGhostSpeedTilesPerSecond: 2.9,
  eatenGhostSpeedTilesPerSecond: 9,
  pelletScore: 10,
  powerPelletScore: 50,
  /** Eating ghosts during one frightened window scores 200, 400, 800, 1600. */
  ghostEatenBaseScore: 200,
  collisionRadiusTiles: 0.5,
  backgroundColor: 0x05050c,
  startingLives: 3,
  readyDurationSeconds: 2,
  lifeLostDurationSeconds: 1.7,
  levelCompleteDurationSeconds: 2.2,
  /** Same milestone where ghosts reach full speed — see ghostSpeedMultiplierForLevel. */
  tunnelsUnlockLevel: 3,
} as const;

/**
 * Difficulty ramp. Ghosts start well below their full speed so a new player has
 * room to learn the maze, and only reach it on level 3. Index 0 is level 1.
 *
 * Applies to hunting and frightened ghosts. Eaten ghosts are eyes in transit,
 * not a threat, so they always return home at full speed.
 */
const GHOST_SPEED_MULTIPLIER_BY_LEVEL: readonly number[] = [0.75, 0.95];

export function ghostSpeedMultiplierForLevel(level: number): number {
  if (level < 1) return GHOST_SPEED_MULTIPLIER_BY_LEVEL[0]!;
  return GHOST_SPEED_MULTIPLIER_BY_LEVEL[level - 1] ?? 1;
}

export function ghostSpeedForLevel(level: number, frightened: boolean): number {
  const base = frightened
    ? GAME_CONFIG.frightenedGhostSpeedTilesPerSecond
    : GAME_CONFIG.ghostSpeedTilesPerSecond;

  return base * ghostSpeedMultiplierForLevel(level);
}
