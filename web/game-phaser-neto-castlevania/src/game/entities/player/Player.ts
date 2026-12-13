import Phaser from 'phaser';

import { AssetKeys } from '../../config/asset-keys';
import { PlayerState } from './PlayerState';

const WALK_PRESENTATION_SCALE = 1.3;
const ACTION_PRESENTATION_SCALE = 1.15;
const HIT_RECOVERY_MS = 420;
const KNOCKBACK_SPEED = 230;

export class Player extends Phaser.Physics.Arcade.Sprite {
  public state = PlayerState.Idle;
  private isRecoveringFromHit = false;

  public constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, AssetKeys.Player, 0);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1);
    this.setCollideWorldBounds(false);
    this.setDepth(10);

    const body = this.body as Phaser.Physics.Arcade.Body;

    // O frame mede 224x160. O corpo físico fica centralizado no corpo
    // do personagem e ignora a área reservada ao chicote.
    body.setSize(44, 124);
    body.setOffset(90, 29);
    body.setMaxVelocity(340, 900);
  }

  public showIdle(force = false): void {
    if (!force && this.state === PlayerState.Attacking) {
      return;
    }

    this.state = PlayerState.Idle;
    this.setScale(1);
    this.stop();
    this.setFrame(0);
  }

  public showWalk(): void {
    this.state = PlayerState.Walking;
    this.setScale(WALK_PRESENTATION_SCALE);
    this.play('player-walk', true);
  }

  public showRun(): void {
    this.state = PlayerState.Running;
    this.setScale(WALK_PRESENTATION_SCALE);
    this.play('player-run', true);
  }

  public showAttack(): void {
    this.state = PlayerState.Attacking;
    this.setScale(ACTION_PRESENTATION_SCALE);
    this.play('player-attack', true);
  }

  public showJump(): void {
    if (this.state === PlayerState.Attacking) {
      return;
    }

    this.state = PlayerState.Jumping;
    this.setScale(ACTION_PRESENTATION_SCALE);
    this.stop();
    this.setFrame(8);
  }

  public showCrouch(): void {
    this.state = PlayerState.Crouching;
    this.setScale(ACTION_PRESENTATION_SCALE);
    this.stop();
    this.setFrame(9);
  }

  public isHitRecovering(): boolean {
    return this.isRecoveringFromHit;
  }

  public receiveHit(sourceX: number): void {
    if (this.isRecoveringFromHit) {
      return;
    }

    this.isRecoveringFromHit = true;
    this.state = PlayerState.Hurt;
    this.stop();
    this.setVelocityX(this.x < sourceX ? -KNOCKBACK_SPEED : KNOCKBACK_SPEED);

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
      this.setVelocityX(0);
      this.showIdle(true);
    });
  }

  public respawn(x: number, y: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;

    body.reset(x, y);
    body.setVelocity(0, 0);
    this.isRecoveringFromHit = false;
    this.setAlpha(1);
    this.showIdle(true);
  }
}
