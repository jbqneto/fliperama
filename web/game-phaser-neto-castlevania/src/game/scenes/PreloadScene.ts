import Phaser from 'phaser';

import { AssetKeys } from '../config/asset-keys';

export class PreloadScene extends Phaser.Scene {
  public constructor() {
    super('PreloadScene');
  }

  public preload(): void {
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;

    const track = this.add
      .rectangle(centerX, centerY, 360, 18, 0x10271d)
      .setStrokeStyle(2, 0x9b6b36);

    const bar = this.add
      .rectangle(centerX - 178, centerY, 0, 12, 0xc39354)
      .setOrigin(0, 0.5);

    const label = this.add
      .text(centerX, centerY - 40, 'Carregando...', {
        color: '#f2e8d5',
        fontFamily: 'monospace',
        fontSize: '20px',
      })
      .setOrigin(0.5);

    this.load.on('progress', (progress: number) => {
      bar.width = 356 * progress;
    });

    this.load.once('complete', () => {
      track.destroy();
      bar.destroy();
      label.destroy();
    });

    this.load.spritesheet(
      AssetKeys.Player,
      'assets/characters/player/player-spritesheet.png',
      {
        frameWidth: 224,
        frameHeight: 160,
      },
    );

    this.load.spritesheet(
      AssetKeys.EnemyZoombie,
      'assets/characters/enemies/enemy-zoombie-spritesheet.png',
      {
        frameWidth: 384,
        frameHeight: 320,
      },
    );

    this.load.image(
      AssetKeys.LevelTwoBackground,
      'assets/backgrounds/ruined-sanctuary.png',
    );
    this.load.image(
      AssetKeys.TerrainGothicStone,
      'assets/terrain/gothic-stone-platform.png',
    );
  }

  public create(): void {
    this.scene.start('MenuScene');
  }
}
