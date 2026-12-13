import Phaser from 'phaser';
import { MACHINES } from '../data/catalog';
import type { GameModel } from '../game/GameModel';
import { BattleDepth } from '../render/BattleDepth';
import { summarizeImpact } from './impactSummary';

const PLAYER_COLORS = [0xb64d3b, 0x3c6ea8] as const;

export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly chrome: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly info: Phaser.GameObjects.Text;
  private readonly help: Phaser.GameObjects.Text;
  private readonly chargeBar: Phaser.GameObjects.Graphics;
  private readonly movementBar: Phaser.GameObjects.Graphics;
  private readonly chargeLabel: Phaser.GameObjects.Text;
  private readonly turnLabel: Phaser.GameObjects.Text;
  private readonly conditionLabel: Phaser.GameObjects.Text;
  private readonly machineReadout: Phaser.GameObjects.Text;
  private readonly stateReadout: Phaser.GameObjects.Text;
  private readonly debugReadout: Phaser.GameObjects.Text;
  private readonly queueReadout: Phaser.GameObjects.Text;
  private readonly windDial: Phaser.GameObjects.Graphics;
  private readonly radar: Phaser.GameObjects.Graphics;
  private readonly resultLabel: Phaser.GameObjects.Text;
  private readonly impactResultLabel: Phaser.GameObjects.Text;
  private impactResultSeconds = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.chrome = scene.add.graphics().setDepth(18).setScrollFactor(0);

    this.title = scene.add.text(34, 22, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '23px',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 4,
    }).setDepth(20).setScrollFactor(0);

    this.info = scene.add.text(34, 53, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#dce9f2',
      stroke: '#111820',
      strokeThickness: 3,
      lineSpacing: 2,
    }).setDepth(20).setScrollFactor(0);

    this.turnLabel = scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 4,
    }).setOrigin(1, 0).setDepth(20).setScrollFactor(0);

    this.conditionLabel = scene.add.text(330, 74, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#dce9f2',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(20).setScrollFactor(0);

    this.chargeLabel = scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(20).setScrollFactor(0);

    this.machineReadout = scene.add.text(34, 0, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(BattleDepth.Hud).setScrollFactor(0);
    this.stateReadout = scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#8bd4ff',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(BattleDepth.Hud).setScrollFactor(0);
    this.debugReadout = scene.add.text(34, 106, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#9affad',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(BattleDepth.Hud).setScrollFactor(0).setVisible(false);

    this.queueReadout = scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#dce9f2',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(20).setScrollFactor(0);

    this.chargeBar = scene.add.graphics().setDepth(20).setScrollFactor(0);
    this.movementBar = scene.add.graphics().setDepth(BattleDepth.Hud).setScrollFactor(0);
    this.windDial = scene.add.graphics().setDepth(20).setScrollFactor(0);
    this.radar = scene.add.graphics().setDepth(BattleDepth.HudOverlay).setScrollFactor(0);
    this.resultLabel = scene.add.text(0, 0, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 6,
      align: 'center',
      backgroundColor: '#101820ee',
      padding: { x: 22, y: 14 },
    }).setOrigin(0.5).setDepth(BattleDepth.Hud + 20).setScrollFactor(0).setVisible(false);
    this.impactResultLabel = scene.add.text(0, 0, '', {
      fontFamily: 'monospace',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#fff4d6',
      stroke: '#111820',
      strokeThickness: 5,
      align: 'center',
      backgroundColor: '#101820dd',
      padding: { x: 14, y: 8 },
    }).setOrigin(0.5).setDepth(BattleDepth.Hud + 19).setScrollFactor(0).setVisible(false);

    this.help = scene.add.text(34, 690, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      color: '#dce9f2',
      stroke: '#111820',
      strokeThickness: 3,
    }).setDepth(20).setScrollFactor(0);
  }

  update(model: GameModel, predictionEnabled: boolean, visualContact: boolean, deltaSeconds = 0): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    const machine = model.currentMachine;
    const def = MACHINES[machine.machineId];
    const weapon = model.currentWeapon;
    const activeColor = PLAYER_COLORS[model.activePlayer];
    const chargePercent = Math.round(machine.power * 100);
    const charging = model.turnState === 'CHARGING';
    const touchLayout = (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touchUi') === '1') && innerWidth >= innerHeight;

    this.chrome.clear();
    this.chrome.fillStyle(0x101820, 0.9);
    this.chrome.fillRoundedRect(18, 12, width - 36, 86, 8);
    this.chrome.fillStyle(activeColor, 0.95);
    this.chrome.fillRect(18, 12, 7, 86);
    this.chrome.lineStyle(2, 0xdbe7ed, 0.28);
    this.chrome.strokeRoundedRect(18, 12, width - 36, 86, 8);

    const bottomY = height - 132;
    if (!touchLayout) {
    this.chrome.fillStyle(0x101820, 0.94);
    this.chrome.fillRoundedRect(18, bottomY, width - 36, 114, 8);
    this.chrome.lineStyle(2, 0xdbe7ed, 0.28);
    this.chrome.strokeRoundedRect(18, bottomY, width - 36, 114, 8);
    this.chrome.lineStyle(1, 0xdbe7ed, 0.18);
    this.chrome.lineBetween(260, bottomY + 12, 260, height - 30);
    this.chrome.lineBetween(width - 270, bottomY + 12, width - 270, height - 30);
    }

    this.title.setText(`${model.stage.name}  ·  ${model.era.name}`);
    this.info.setText([
      `P1  ${Math.ceil(model.machines[0].hp).toString().padStart(4, ' ')} / ${MACHINES[model.machines[0].machineId].maxHp}`,
      `P2  ${Math.ceil(model.machines[1].hp).toString().padStart(4, ' ')} / ${MACHINES[model.machines[1].machineId].maxHp}`,
    ]);
    this.drawHpBar(180, 45, 125, model.machines[0].hp / MACHINES[model.machines[0].machineId].maxHp, 0x67d17b);
    this.drawHpBar(180, 70, 125, model.machines[1].hp / MACHINES[model.machines[1].machineId].maxHp, 0x4aa1ff);

    const effectiveWind = model.effectiveWind;
    const windArrow = effectiveWind > 0 ? '→' : effectiveWind < 0 ? '←' : '·';
    this.turnLabel.setPosition(width - 34, 22);
    this.turnLabel.setText(`P${model.activePlayer + 1}  ·  ${model.turnSecondsLeft.toFixed(1)}s  ·  WIND ${windArrow}${Math.abs(effectiveWind).toFixed(1)}`);
    this.turnLabel.setColor(model.turnSecondsLeft <= 5 ? '#ff806d' : '#fff4d6');

    this.conditionLabel.setVisible(!touchLayout).setPosition(330, 74);
    this.conditionLabel.setText(`FIELD  ${model.condition.name}  →  NEXT  ${model.nextCondition.name}`);
    this.conditionLabel.setColor(model.conditionId === 'normal' ? '#dce9f2' : '#ffd47d');

    this.chargeLabel.setPosition(width - 235, 54);
    this.chargeLabel.setText(`${charging ? 'CHARGING' : 'POWER'}  ${chargePercent}%`);
    this.chargeBar.clear();
    this.chargeBar.fillStyle(0x060b0f, 1);
    this.chargeBar.fillRoundedRect(width - 120, 56, 86, 16, 3);
    this.chargeBar.fillStyle(charging ? 0xffd47d : 0xe8b25d, 1);
    this.chargeBar.fillRoundedRect(width - 118, 58, 82 * machine.power, 12, 2);
    this.chargeBar.lineStyle(charging ? 2 : 1, charging ? 0xfff4d6 : 0xfff4d6, charging ? 1 : 0.75);
    this.chargeBar.strokeRoundedRect(width - 120, 56, 86, 16, 3);

    this.drawWindDial(width - 335, 55, effectiveWind);

    const movementRatio = Math.max(0, Math.min(1, machine.movementLeft / def.movementPerTurn));
    this.movementBar.clear();
    const movementX = touchLayout ? width / 2 - 110 : 278;
    const movementY = touchLayout ? Math.max(126, height - 190) : bottomY + 75;
    const movementWidth = touchLayout ? 220 : 210;
    this.movementBar.fillStyle(0x070b0e, 1).fillRoundedRect(movementX, movementY, movementWidth, 13, 3);
    this.movementBar.fillStyle(activeColor, 1).fillRoundedRect(movementX + 2, movementY + 2, (movementWidth - 4) * movementRatio, 9, 2);
    this.movementBar.lineStyle(1, 0xfff4d6, 0.8).strokeRoundedRect(movementX, movementY, movementWidth, 13, 3);

    const powerX = 340;
    const powerY = bottomY + 51;
    if (!touchLayout) {
    this.chrome.fillStyle(0x070b0e, 1);
    this.chrome.fillRoundedRect(powerX, powerY, width - 650, 30, 4);
    this.chrome.fillStyle(0xe8b25d, 1);
    this.chrome.fillRoundedRect(powerX + 3, powerY + 3, (width - 656) * machine.power, 24, 3);
    this.chrome.lineStyle(1, 0xfff4d6, 0.8);
    this.chrome.strokeRoundedRect(powerX, powerY, width - 650, 30, 4);
    for (let tick = 0; tick <= 20; tick += 1) {
      const tickX = powerX + (width - 650) * (tick / 20);
      const tickHeight = tick % 5 === 0 ? 10 : 5;
      this.chrome.lineStyle(1, 0xffffff, tick % 5 === 0 ? 0.8 : 0.35);
      this.chrome.lineBetween(tickX, powerY - tickHeight - 2, tickX, powerY - 2);
    }

    this.chrome.fillStyle(activeColor, 1);
    this.chrome.fillRoundedRect(34, bottomY + 18, 196, 26, 4);
    this.chrome.fillStyle(0x101820, 0.9);
    this.chrome.fillRoundedRect(38, bottomY + 22, 188, 18, 3);
    this.chrome.fillStyle(0xfff4d6, 0.9);
    this.chrome.fillCircle(54, bottomY + 31, 6);
    this.chrome.fillCircle(76, bottomY + 31, 6);
    }

    this.machineReadout.setPosition(touchLayout ? width / 2 - 185 : 278, touchLayout ? Math.max(112, height - 220) : bottomY + 20);
    this.machineReadout.setFontSize(touchLayout ? '16px' : '13px');
    const weaponKey = model.selectedWeaponRole === 'primary' ? '1' : model.selectedWeaponRole === 'secondary' ? '2' : '3';
    this.machineReadout.setText(touchLayout
      ? `${weapon.name.toUpperCase()}  ·  ANGLE ${machine.angleDeg.toFixed(0)}°  ·  MOVE ${Math.round(machine.movementLeft)}m  ·  DELAY +${Math.round(model.currentActionDelayEstimate)}`
      : `${def.name.toUpperCase()}  ·  [${weaponKey}] ${weapon.role.toUpperCase()} ${weapon.name.toUpperCase()}  ·  ANGLE ${machine.angleDeg.toFixed(0)}°  ·  MOVE ${Math.round(machine.movementLeft)}m  ·  DELAY +${Math.round(model.currentActionDelayEstimate)}`);
    this.stateReadout.setPosition(touchLayout ? width / 2 - 185 : 278, touchLayout ? Math.max(128, height - 204) : bottomY + 42);
    this.stateReadout.setText(`STATE  ${model.turnState}  ·  TURN ${model.turnNumber}`);
    const debugEnabled = new URLSearchParams(location.search).get('debug') === '1';
    const projectile = model.projectile;
    this.debugReadout.setVisible(debugEnabled).setText(debugEnabled ? [
      `DEBUG  FPS ${deltaSeconds > 0 ? Math.round(1 / deltaSeconds) : 0}  DT ${deltaSeconds.toFixed(4)}  FIXED 0.0083`,
      `MACHINE x${machine.x.toFixed(1)} y${machine.y.toFixed(1)}  WIND ${model.effectiveWind.toFixed(1)}  TRAJECTORY ${predictionEnabled ? 'ON' : 'OFF'}`,
      projectile ? `PROJECTILE x${projectile.position.x.toFixed(1)} y${projectile.position.y.toFixed(1)} vx${projectile.velocity.x.toFixed(1)} vy${projectile.velocity.y.toFixed(1)}` : 'PROJECTILE --',
    ] : '');

    this.queueReadout.setPosition(touchLayout ? width / 2 - 100 : width - 255, touchLayout ? 75 : bottomY + 20);
    this.queueReadout.setText(`NEXT  ${model.initiativePreview.map((player) => `P${player + 1}`).join(' › ')}`);

    this.help.setVisible(!touchLayout).setPosition(34, height - 28);
    this.help.setText(
      `←/→ MOVE   ↑/↓ AIM   1/2/3 WEAPON   Q PASS   HOLD SPACE CHARGE / RELEASE FIRE   ·   ${predictionEnabled ? 'TRAJECTORY ON' : 'TRAJECTORY OFF'}   ·   N NEXT MAP   ·   R RESET`,
    );

    this.drawRadar(model, visualContact, height);
    this.resultLabel
      .setPosition(width / 2, height / 2 - 24)
      .setText(model.winner === null ? '' : [`PLAYER ${model.winner + 1} WINS`, 'PRESS R TO REMATCH'])
      .setVisible(model.winner !== null);
    if (model.lastImpact) {
      const summary = summarizeImpact(model.lastImpact);
      this.impactResultLabel
        .setText([summary.title, summary.detail])
        .setPosition(width / 2, 198)
        .setAlpha(1)
        .setVisible(true);
      this.impactResultSeconds = 1.8;
    } else if (this.impactResultSeconds > 0) {
      this.impactResultSeconds = Math.max(0, this.impactResultSeconds - Math.max(0, deltaSeconds));
      this.impactResultLabel.setAlpha(Math.min(1, this.impactResultSeconds / 0.45)).setVisible(this.impactResultSeconds > 0);
    }
  }

  private drawHpBar(x: number, y: number, width: number, ratio: number, color: number): void {
    this.chrome.fillStyle(0x05080a, 0.9);
    this.chrome.fillRoundedRect(x, y, width, 12, 3);
    this.chrome.fillStyle(color, 1);
    this.chrome.fillRoundedRect(x + 2, y + 2, (width - 4) * Math.max(0, ratio), 8, 2);
  }

  private drawWindDial(x: number, y: number, wind: number): void {
    const direction = wind === 0 ? 0 : wind > 0 ? 1 : -1;
    const strength = Math.min(1, Math.abs(wind) / 48);
    this.windDial.clear();
    this.windDial.fillStyle(0x05080a, 0.95);
    this.windDial.fillCircle(x, y, 27);
    this.windDial.lineStyle(2, 0x8bd4ff, 0.8);
    this.windDial.strokeCircle(x, y, 27);
    this.windDial.lineStyle(4, 0x8bd4ff, 1);
    this.windDial.lineBetween(x, y, x + direction * (8 + strength * 14), y);
    this.windDial.fillStyle(0x8bd4ff, 1);
    this.windDial.fillTriangle(x + direction * 22, y, x + direction * 12, y - 6, x + direction * 12, y + 6);
  }

  private drawRadar(model: GameModel, visualContact: boolean, height: number): void {
    this.radar.clear();
    if (visualContact) return;

    const size = 118;
    const x = 28;
    const y = height - 260;
    this.radar.fillStyle(0x070b0e, 0.96);
    this.radar.fillRect(x, y, size, size);
    this.radar.fillStyle(0x5d533f, 0.95);
    this.radar.beginPath();
    this.radar.moveTo(x, y + size);
    for (let sample = 0; sample <= size; sample += 2) {
      const terrainY = model.terrain.getHeightAt((sample / size) * model.width);
      this.radar.lineTo(x + sample, y + (terrainY / model.height) * size);
    }
    this.radar.lineTo(x + size, y + size);
    this.radar.closePath();
    this.radar.fillPath();
    this.radar.lineStyle(2, 0xfff4d6, 0.8);
    this.radar.strokeRect(x, y, size, size);
    for (const machine of model.machines) {
      this.radar.fillStyle(PLAYER_COLORS[machine.playerId], 1);
      this.radar.fillCircle(x + (machine.x / model.width) * size, y + (machine.y / model.height) * size, 5);
    }
  }
}
