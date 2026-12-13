import Phaser from 'phaser';

import { GAME_HEIGHT, GAME_WIDTH } from '../config/game-dimensions';

export function createMenuBackdrop(scene: Phaser.Scene): void {
  scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x071a13)
    .setDepth(-10);

  scene.add
    .circle(750, 130, 82, 0xd9c39b, 0.85)
    .setDepth(-9);

  for (let index = 0; index < 14; index += 1) {
    const height = 120 + (index % 4) * 38;

    scene.add
      .rectangle(40 + index * 76, GAME_HEIGHT - 74, 70, height, 0x10271d)
      .setOrigin(0.5, 1)
      .setDepth(-8);
  }

  scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 30, GAME_WIDTH, 60, 0x132a20)
    .setDepth(-7);

  scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 57, GAME_WIDTH, 4, 0x76522e)
    .setDepth(-6);
}
