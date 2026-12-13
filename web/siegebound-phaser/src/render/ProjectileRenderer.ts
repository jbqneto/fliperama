import Phaser from 'phaser';
import { FIXED_DT } from '../core/ballistics';
import type { ProjectileState, Vec2 } from '../core/types';
import { BattleDepth } from './BattleDepth';

export class ProjectileRenderer {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private trail: Vec2[] = [];
  constructor(scene: Phaser.Scene) { this.graphics = scene.add.graphics().setDepth(BattleDepth.Projectile); }
  resetTrail(): void { this.trail = []; }
  update(projectiles: ProjectileState[] | ProjectileState | null): void {
    const g = this.graphics.clear();
    const active = Array.isArray(projectiles) ? projectiles : projectiles ? [projectiles] : [];
    const projectile = active[0];
    if (!projectile) return;
    this.trail.push({ ...projectile.position });
    if (this.trail.length > 26) this.trail.shift();
    this.trail.forEach((point, index) => g.fillStyle(0xffd88a, ((index + 1) / this.trail.length) * 0.42).fillCircle(point.x, point.y, 2 + index / 18));
    active.forEach((shot) => {
      const p = shot.position;
      g.fillStyle(0x1e1e1e, 1).fillCircle(p.x, p.y, shot.profile.radius);
      g.lineStyle(5, 0xfff0b0, 0.28).strokeCircle(p.x, p.y, shot.profile.radius + 5);
      g.lineStyle(3, 0xffd88a, 0.35).lineBetween(p.x, p.y, p.x - shot.velocity.x * FIXED_DT * 5, p.y - shot.velocity.y * FIXED_DT * 5);
    });
  }
}
