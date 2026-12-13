import Phaser from 'phaser';

import { AnimationKeys, AssetKeys } from './asset-keys';

export function createPlayerAnimations(scene: Phaser.Scene): void {
  if (!scene.anims.exists(AnimationKeys.PlayerWalk)) {
    scene.anims.create({
      key: AnimationKeys.PlayerWalk,
      frames: scene.anims.generateFrameNumbers(AssetKeys.Player, {
        frames: [1, 2, 3, 2],
      }),
      frameRate: 8,
      repeat: -1,
    });
  }

  if (!scene.anims.exists(AnimationKeys.PlayerRun)) {
    scene.anims.create({
      key: AnimationKeys.PlayerRun,
      frames: scene.anims.generateFrameNumbers(AssetKeys.Player, {
        frames: [4, 5, 6, 7],
      }),
      frameRate: 11,
      repeat: -1,
    });
  }

  if (!scene.anims.exists(AnimationKeys.PlayerAttack)) {
    scene.anims.create({
      key: AnimationKeys.PlayerAttack,
      frames: scene.anims.generateFrameNumbers(AssetKeys.Player, {
        frames: [10, 11, 12],
      }),
      frameRate: 10,
      repeat: 0,
    });
  }
}
