import Phaser from 'phaser';

interface MenuButtonOptions {
  label: string;
  onClick: () => void;
}

export function createMenuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  options: MenuButtonOptions,
): Phaser.GameObjects.Container {
  const width = 260;
  const height = 48;
  const background = scene.add
    .rectangle(0, 0, width, height, 0x173329, 0.96)
    .setStrokeStyle(2, 0x9b6b36);
  const label = scene.add
    .text(0, 0, options.label, {
      color: '#f2e8d5',
      fontFamily: 'monospace',
      fontSize: '20px',
    })
    .setOrigin(0.5);

  const button = scene.add.container(x, y, [background, label]);
  button.setSize(width, height);
  button.setInteractive({ useHandCursor: true });

  button.on('pointerover', () => {
    background.setFillStyle(0x2c513e, 1);
    label.setColor('#fff4d5');
  });
  button.on('pointerout', () => {
    background.setFillStyle(0x173329, 0.96);
    label.setColor('#f2e8d5');
  });
  button.on('pointerup', options.onClick);

  return button;
}
