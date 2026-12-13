import Phaser from 'phaser';

import { AnimationKeys, AssetKeys } from './asset-keys';

export function createEnemyAnimations(scene: Phaser.Scene): void {
  if (scene.anims.exists(AnimationKeys.EnemyZoombieWalk)) {
    return;
  }

  scene.anims.create({
    key: AnimationKeys.EnemyZoombieWalk,
    frames: scene.anims.generateFrameNumbers(AssetKeys.EnemyZoombie, {
      frames: [0, 1, 2, 3],
    }),
    frameRate: 6,
    repeat: -1,
  });
}
