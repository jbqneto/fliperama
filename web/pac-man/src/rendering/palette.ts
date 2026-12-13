import type { GhostPersonality } from '../game/core/Entity';

/** Classic arcade identity: yellow player, blue maze, four coloured ghosts. */
export const PALETTE = {
  background: 0x05050c,
  floor: 0x0a0a18,
  wall: 0x1636e0,
  wallEmissive: 0x0b1f8a,
  pellet: 0xffe3ae,
  pelletEmissive: 0xff9f2e,
  powerPellet: 0xfff4d6,
  player: 0xffd400,
  playerEmissive: 0x8a6b00,
  eyeWhite: 0xfdfdff,
  pupil: 0x1b2a8f,
  frightened: 0x2036f0,
  frightenedFlash: 0xf0f2ff,
} as const;

export const GHOST_COLORS: Readonly<Record<GhostPersonality, number>> = {
  blinky: 0xff2a1c,
  pinky: 0xffa7dd,
  inky: 0x2ae4ff,
  clyde: 0xffa63d,
};
