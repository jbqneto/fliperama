import Phaser from 'phaser';

import { createEnemyAnimations } from '../config/enemy-animations';
import { GAME_HEIGHT } from '../config/game-dimensions';
import { createPlayerAnimations } from '../config/player-animations';
import { Enemy } from '../entities/enemy/Enemy';
import { Player } from '../entities/player/Player';
import { PlayerController } from '../entities/player/PlayerController';
import { getLevelDefinition } from '../levels/levels';
import type { LevelDefinition, LevelId } from '../levels/level.types';
import { LevelBuilder } from '../world/LevelBuilder';

const ATTACK_REACH = 180;
const ATTACK_VERTICAL_TOLERANCE = 120;

interface LevelSceneData {
  levelId?: LevelId;
}

export class LevelScene extends Phaser.Scene {
  private player!: Player;
  private controller!: PlayerController;
  private solids!: Phaser.GameObjects.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private level: LevelDefinition = getLevelDefinition('level-one');
  private isTransitioning = false;

  public constructor() {
    super('LevelScene');
  }

  public init(data: LevelSceneData = {}): void {
    this.level = getLevelDefinition(data.levelId ?? 'level-one');
    this.isTransitioning = false;
  }

  public create(): void {
    this.physics.world.setBounds(0, 0, this.level.width, this.level.physicsHeight);
    this.cameras.main.setBounds(0, 0, this.level.width, GAME_HEIGHT);

    const levelBuilder = new LevelBuilder(this);
    levelBuilder.createBackground(
      this.level.width,
      GAME_HEIGHT,
      this.level.backgroundLayers,
    );
    this.solids = levelBuilder.createSolids(this.level.solids);

    createPlayerAnimations(this);
    createEnemyAnimations(this);

    this.player = new Player(
      this,
      this.level.playerSpawn.x,
      this.level.playerSpawn.y,
    );
    this.controller = new PlayerController(this, this.player);
    this.enemies = this.createEnemies();

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.enemies, this.solids);
    this.physics.add.overlap(
      this.player,
      this.enemies,
      this.handlePlayerEnemyContact,
      undefined,
      this,
    );
    this.createExit();

    this.cameras.main.startFollow(this.player, true, 0.09, 0.09);
    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.createHud();
  }

  public update(): void {
    if (this.isTransitioning) {
      return;
    }

    this.controller.update();
    this.applyAttackHits();

    for (const gameObject of this.enemies.getChildren()) {
      if (gameObject instanceof Enemy) {
        if (gameObject.y > this.level.fallLimit) {
          gameObject.destroy();
        } else {
          gameObject.updatePatrol();
        }
      }
    }

    if (this.player.y > this.level.fallLimit) {
      this.controller.reset();
      this.player.respawn(this.level.playerSpawn.x, this.level.playerSpawn.y);
    }
  }

  private applyAttackHits(): void {
    if (!this.controller.isAttackActive()) {
      return;
    }

    const facingDirection = this.player.flipX ? -1 : 1;

    for (const gameObject of this.enemies.getChildren()) {
      if (!(gameObject instanceof Enemy)) {
        continue;
      }

      const horizontalDistance = gameObject.x - this.player.x;
      const enemyIsInFront = horizontalDistance * facingDirection > 0;
      const isWithinReach = Math.abs(horizontalDistance) <= ATTACK_REACH;
      const isAtAttackHeight = Math.abs(gameObject.y - this.player.y)
        <= ATTACK_VERTICAL_TOLERANCE;

      if (enemyIsInFront && isWithinReach && isAtAttackHeight) {
        gameObject.receiveAttack(this.player.x);
      }
    }
  }

  private handlePlayerEnemyContact(
    playerObject: unknown,
    enemyObject: unknown,
  ): void {
    if (!(playerObject instanceof Player) || !(enemyObject instanceof Enemy)) {
      return;
    }

    if (this.controller.isAttackActive()) {
      enemyObject.receiveAttack(playerObject.x);
      return;
    }

    playerObject.receiveHit(enemyObject.x);
  }

  private createEnemies(): Phaser.Physics.Arcade.Group {
    const enemies = this.physics.add.group();

    for (const spawn of this.level.enemySpawns) {
      enemies.add(
        new Enemy(
          this,
          spawn.x,
          spawn.y,
          spawn.x,
          spawn.patrolDistance,
        ),
      );
    }

    return enemies;
  }

  private createExit(): void {
    if (!this.level.exit || !this.level.nextLevelId) {
      return;
    }

    const exit = this.add
      .rectangle(
        this.level.exit.x,
        this.level.exit.y,
        this.level.exit.width,
        this.level.exit.height,
        0x6d529d,
        0.75,
      )
      .setStrokeStyle(3, 0xd9c39b)
      .setDepth(5);

    this.physics.add.existing(exit, true);
    this.physics.add.overlap(this.player, exit, this.advanceLevel, undefined, this);

    this.add
      .text(this.level.exit.x, this.level.exit.y - this.level.exit.height / 2 - 18, this.level.exit.label, {
        color: '#f2e8d5',
        fontFamily: 'monospace',
        fontSize: '12px',
        backgroundColor: '#06110ccc',
        padding: {
          x: 5,
          y: 3,
        },
      })
      .setOrigin(0.5)
      .setDepth(6);
  }

  private advanceLevel = (): void => {
    if (this.isTransitioning || !this.level.nextLevelId) {
      return;
    }

    this.isTransitioning = true;
    this.player.setVelocity(0, 0);
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(350, () => {
      this.scene.restart({ levelId: this.level.nextLevelId });
    });
  };

  private createHud(): void {
    this.add
      .text(24, 20, `Setas: mover  |  Shift: correr  |  Espaço: pular  |  A: atacar`, {
        color: '#f2e8d5',
        fontFamily: 'monospace',
        fontSize: '15px',
        backgroundColor: '#06110ccc',
        padding: {
          x: 10,
          y: 7,
        },
      })
      .setScrollFactor(0)
      .setDepth(50);

    this.add
      .text(24, 58, this.level.title, {
        color: '#c39354',
        fontFamily: 'monospace',
        fontSize: '14px',
      })
      .setScrollFactor(0)
      .setDepth(50);
  }
}
