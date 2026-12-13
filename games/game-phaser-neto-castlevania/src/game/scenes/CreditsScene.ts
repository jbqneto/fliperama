import Phaser from 'phaser';

import { AssetKeys } from '../config/asset-keys';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game-dimensions';
import { createMenuBackdrop } from '../ui/MenuBackdrop';
import { createMenuButton } from '../ui/MenuButton';

export class CreditsScene extends Phaser.Scene {
  public constructor() {
    super('CreditsScene');
  }

  public create(): void {
    createMenuBackdrop(this);

    this.add
      .text(GAME_WIDTH / 2, 82, 'CRÉDITOS', {
        color: '#f2e8d5',
        fontFamily: 'monospace',
        fontSize: '38px',
        fontStyle: 'bold',
        stroke: '#09140f',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 166, 'NETO: CAÇADOR DAS SOMBRAS', {
        color: '#c39354',
        fontFamily: 'monospace',
        fontSize: '20px',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 218, 'Desenvolvido com Phaser 4, TypeScript e Vite', {
        color: '#e2d8c2',
        fontFamily: 'monospace',
        fontSize: '16px',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 258, 'Arte de protótipo gerada por IA e sujeita a revisão manual', {
        color: '#bac8b1',
        fontFamily: 'monospace',
        fontSize: '14px',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 308, 'Projeto em desenvolvimento', {
        color: '#d5c9ae',
        fontFamily: 'monospace',
        fontSize: '14px',
      })
      .setOrigin(0.5);

    this.add
      .sprite(246, GAME_HEIGHT - 46, AssetKeys.Player, 0)
      .setOrigin(0.5, 1)
      .setDepth(2);
    this.add
      .sprite(705, GAME_HEIGHT - 38, AssetKeys.EnemyZoombie, 0)
      .setOrigin(0.5, 1)
      .setScale(0.58)
      .setFlipX(true)
      .setDepth(2);

    createMenuButton(this, GAME_WIDTH / 2, 386, {
      label: 'VOLTAR',
      onClick: this.returnToMenu,
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 24, 'Esc: voltar', {
        color: '#d5c9ae',
        fontFamily: 'monospace',
        fontSize: '13px',
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.input.keyboard?.once('keydown-ESC', this.returnToMenu, this);
  }

  private readonly returnToMenu = (): void => {
    this.scene.start('MenuScene');
  };
}
