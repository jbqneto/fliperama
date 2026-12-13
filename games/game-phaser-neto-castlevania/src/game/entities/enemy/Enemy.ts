import Phaser from 'phaser';

import { AnimationKeys, AssetKeys } from '../../config/asset-keys';

const PATROL_SPEED = 55;
const KNOCKBACK_SPEED = 190;
const HIT_RECOVERY_MS = 420;

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  private direction = -1;
  private isRecoveringFromHit = false;

  public constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly patrolCenter: number,
    private readonly patrolDistance: number,
  ) {
    super(scene, x, y, AssetKeys.EnemyZoombie, 0);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1);
    this.setScale(0.46);
    this.setDepth(8);
    this.play(AnimationKeys.EnemyZoombieWalk);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(88, 224);
    body.setOffset(148, 78);
    body.setMaxVelocity(PATROL_SPEED, 900);
  }

  public updatePatrol(): void {
    if (this.isRecoveringFromHit) {
      return;
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    const reachedPatrolLimit =
      this.x <= this.patrolCenter - this.patrolDistance
      || this.x >= this.patrolCenter + this.patrolDistance;

    if (body.blocked.left || body.blocked.right || reachedPatrolLimit) {
      this.direction *= -1;
    }

    this.setVelocityX(this.direction * PATROL_SPEED);
    this.setFlipX(this.direction < 0);
  }

  public receiveAttack(sourceX: number): void {
    if (this.isRecoveringFromHit) {
      return;
    }

    this.isRecoveringFromHit = true;
    const knockbackDirection = this.x < sourceX ? -1 : 1;

    this.setVelocityX(knockbackDirection * KNOCKBACK_SPEED);
    this.scene.tweens.add({
      targets: this,
      alpha: 0.5,
      duration: 70,
      yoyo: true,
      repeat: 2,
    });

    this.scene.time.delayedCall(HIT_RECOVERY_MS, () => {
      this.isRecoveringFromHit = false;
      this.setAlpha(1);
    });
  }
}
