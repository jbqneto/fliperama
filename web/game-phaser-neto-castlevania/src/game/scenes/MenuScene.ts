import Phaser from 'phaser';

import { AssetKeys } from '../config/asset-keys';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game-dimensions';
import { createMenuBackdrop } from '../ui/MenuBackdrop';
import { createMenuButton } from '../ui/MenuButton';

export class MenuScene extends Phaser.Scene {
  public constructor() {
    super('MenuScene');
  }

  public create(): void {
    createMenuBackdrop(this);

    this.add
      .text(GAME_WIDTH / 2, 106, 'NETO', {
        color: '#f2e8d5',
        fontFamily: 'monospace',
        fontSize: '58px',
        fontStyle: 'bold',
        stroke: '#09140f',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 158, 'CAÇADOR DAS SOMBRAS', {
        color: '#c39354',
        fontFamily: 'monospace',
        fontSize: '21px',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 195, 'Uma fortaleza. Uma noite. Nenhuma saída fácil.', {
        color: '#bac8b1',
        fontFamily: 'monospace',
        fontSize: '14px',
      })
      .setOrigin(0.5);

    createMenuButton(this, GAME_WIDTH / 2, 276, {
      label: 'INICIAR',
      onClick: this.startGame,
    });
    createMenuButton(this, GAME_WIDTH / 2, 338, {
      label: 'CRÉDITOS',
      onClick: this.openCredits,
    });

    this.add
      .sprite(218, GAME_HEIGHT - 44, AssetKeys.Player, 0)
      .setOrigin(0.5, 1)
      .setDepth(2);
    this.add
      .sprite(760, GAME_HEIGHT - 38, AssetKeys.EnemyZoombie, 0)
      .setOrigin(0.5, 1)
      .setScale(0.58)
      .setFlipX(true)
      .setDepth(2);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 24, 'Enter: iniciar  |  C: créditos', {
        color: '#d5c9ae',
        fontFamily: 'monospace',
        fontSize: '13px',
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.input.keyboard?.once('keydown-ENTER', this.startGame, this);
    this.input.keyboard?.once('keydown-C', this.openCredits, this);
  }

  private readonly startGame = (): void => {
    this.scene.start('LevelScene');
  };

  private readonly openCredits = (): void => {
    this.scene.start('CreditsScene');
  };
}
