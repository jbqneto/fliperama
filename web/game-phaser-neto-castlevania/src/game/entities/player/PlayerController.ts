import Phaser from 'phaser';

import { Player } from './Player';

const WALK_SPEED = 190;
const RUN_SPEED = 300;
const JUMP_SPEED = 500;
const ATTACK_DURATION_MS = 360;

export class PlayerController {
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private readonly keys: {
    jump: Phaser.Input.Keyboard.Key;
    run: Phaser.Input.Keyboard.Key;
    attack: Phaser.Input.Keyboard.Key;
    crouch: Phaser.Input.Keyboard.Key;
  };

  private isAttacking = false;

  public constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
  ) {
    if (!scene.input.keyboard) {
      throw new Error('Teclado não disponível neste ambiente.');
    }

    this.cursors = scene.input.keyboard.createCursorKeys();

    this.keys = scene.input.keyboard.addKeys({
      jump: Phaser.Input.Keyboard.KeyCodes.SPACE,
      run: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      attack: Phaser.Input.Keyboard.KeyCodes.A,
      crouch: Phaser.Input.Keyboard.KeyCodes.S,
    }) as typeof this.keys;
  }

  public update(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;

    if (this.player.isHitRecovering()) {
      return;
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keys.attack)
      && !this.isAttacking
    ) {
      this.startAttack();
      return;
    }

    if (this.isAttacking) {
      this.player.setVelocityX(0);
      return;
    }

    const movingLeft = this.cursors.left.isDown;
    const movingRight = this.cursors.right.isDown;
    const wantsToRun = this.keys.run.isDown;
    const wantsToCrouch =
      onGround
      && (this.cursors.down.isDown || this.keys.crouch.isDown);

    if (
      onGround
      && Phaser.Input.Keyboard.JustDown(this.keys.jump)
    ) {
      this.player.setVelocityY(-JUMP_SPEED);
      this.player.showJump();
      return;
    }

    if (
      onGround
      && Phaser.Input.Keyboard.JustDown(this.cursors.up)
    ) {
      this.player.setVelocityY(-JUMP_SPEED);
      this.player.showJump();
      return;
    }

    if (wantsToCrouch) {
      this.player.setVelocityX(0);
      this.player.showCrouch();
      return;
    }

    if (movingLeft === movingRight) {
      this.player.setVelocityX(0);

      if (onGround) {
        this.player.showIdle();
      } else {
        this.player.showJump();
      }

      return;
    }

    const direction = movingLeft ? -1 : 1;
    const speed = wantsToRun ? RUN_SPEED : WALK_SPEED;

    this.player.setVelocityX(direction * speed);
    this.player.setFlipX(direction < 0);

    if (!onGround) {
      this.player.showJump();
      return;
    }

    if (wantsToRun) {
      this.player.showRun();
    } else {
      this.player.showWalk();
    }
  }

  public isAttackActive(): boolean {
    return this.isAttacking;
  }

  public reset(): void {
    this.isAttacking = false;
  }

  private startAttack(): void {
    this.isAttacking = true;
    this.player.setVelocityX(0);
    this.player.showAttack();

    this.scene.time.delayedCall(ATTACK_DURATION_MS, () => {
      this.isAttacking = false;
      this.player.showIdle(true);
    });
  }
}
