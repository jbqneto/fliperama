import { createProjectile } from './ballistics';
import type { ProjectileState, ShotInput, ProjectileBehaviorId } from './types';

/** Pure launch policies. They do not inspect Phaser or rendering state. */
export function createWeaponProjectiles(owner: 0 | 1, input: ShotInput): ProjectileState[] {
  if (input.behavior !== 'multi-shot') return [createProjectile(owner, input)];
  const offsets = [-7, 0, 7];
  return offsets.map((offset) => createProjectile(owner, { ...input, angleDeg: input.angleDeg + offset, power: input.power * (offset === 0 ? 1 : 0.94), behavior: 'standard' }));
}

export function splitAtApex(projectile: ProjectileState): ProjectileState[] {
  if (projectile.behavior !== 'split-at-apex' || projectile.behaviorTriggered === false) return [projectile];
  return [-1, 1].map((direction) => ({
    ...projectile,
    velocity: { x: projectile.velocity.x + direction * 38, y: projectile.velocity.y },
    behavior: 'standard' as ProjectileBehaviorId,
    behaviorTriggered: true,
  }));
}
