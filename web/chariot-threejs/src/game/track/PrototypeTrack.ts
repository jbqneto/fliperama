import type { ChariotState, Vec2 } from '../vehicle/ChariotState';

export interface PrototypeTrackLayout {
  id: string;
  centerline: readonly Vec2[];
  spawn: Vec2;
  spawnHeadingRadians: number;
}

export interface PrototypeTrackConfig {
  laneHalfWidth: number;
  boundarySpeedRetention: number;
  collisionDamage: number;
  collisionCooldownSeconds: number;
}

export interface TrackResolution {
  collided: boolean;
  positionCorrected: boolean;
  damageApplied: number;
}

function createSimpleOvalLayout(
  id: string,
  halfStraightLength: number,
  turnRadius: number,
  turnSamples: number,
): PrototypeTrackLayout {
  const centerline: Vec2[] = [
    { x: -halfStraightLength, z: -turnRadius },
    { x: halfStraightLength, z: -turnRadius },
  ];
  for (let index = 1; index <= turnSamples; index += 1) {
    const angle = -Math.PI / 2 + (Math.PI * index) / turnSamples;
    centerline.push({
      x: halfStraightLength + Math.cos(angle) * turnRadius,
      z: Math.sin(angle) * turnRadius,
    });
  }
  centerline.push({ x: -halfStraightLength, z: turnRadius });
  for (let index = 1; index < turnSamples; index += 1) {
    const angle = Math.PI / 2 + (Math.PI * index) / turnSamples;
    centerline.push({
      x: -halfStraightLength + Math.cos(angle) * turnRadius,
      z: Math.sin(angle) * turnRadius,
    });
  }
  return {
    id,
    centerline,
    spawn: { x: -halfStraightLength, z: -turnRadius },
    spawnHeadingRadians: Math.PI / 2,
  };
}

const PROTOTYPE_TRACK_LAYOUTS: readonly PrototypeTrackLayout[] = [
  createSimpleOvalLayout('stadium', 62, 27, 10),
  createSimpleOvalLayout('sweep', 76, 31, 12),
  createSimpleOvalLayout('grand-oval', 94, 25, 14),
];

export function getPrototypeTrackLayouts(): readonly PrototypeTrackLayout[] {
  return PROTOTYPE_TRACK_LAYOUTS;
}

export function getRandomPrototypeTrackLayout(random = Math.random()): PrototypeTrackLayout {
  const index = Math.floor(random * PROTOTYPE_TRACK_LAYOUTS.length);
  const layout = PROTOTYPE_TRACK_LAYOUTS[Math.min(index, PROTOTYPE_TRACK_LAYOUTS.length - 1)];
  if (!layout) throw new Error('Prototype track layouts are empty.');
  return layout;
}

export class PrototypeTrack {
  constructor(
    private readonly config: PrototypeTrackConfig,
    readonly layout: PrototypeTrackLayout,
  ) {}

  isDriveable(position: Vec2): boolean {
    return this.closestCenterlinePoint(position).distance <= this.config.laneHalfWidth;
  }

  resolve(state: ChariotState): TrackResolution {
    const closest = this.closestCenterlinePoint(state.position);

    if (closest.distance <= this.config.laneHalfWidth) {
      return { collided: false, positionCorrected: false, damageApplied: 0 };
    }

    const normal = this.getOutwardNormal(state.position, closest);
    const safeDistance = this.config.laneHalfWidth * 0.82;
    state.position.x = closest.point.x + normal.x * safeDistance;
    state.position.z = closest.point.z + normal.z * safeDistance;

    state.velocity.x *= this.config.boundarySpeedRetention;
    state.velocity.z *= this.config.boundarySpeedRetention;

    let damageApplied = 0;
    if (state.collisionCooldownSeconds <= 0 && state.health > 0) {
      damageApplied = Math.min(this.config.collisionDamage, state.health);
      state.health -= damageApplied;
      state.isDestroyed = state.health <= 0;
      state.collisionCooldownSeconds = this.config.collisionCooldownSeconds;
    }

    return { collided: true, positionCorrected: true, damageApplied };
  }

  private closestCenterlinePoint(position: Vec2): {
    point: Vec2;
    distance: number;
    segment: number;
  } {
    let closestPoint = this.layout.centerline[0] ?? { x: 0, z: 0 };
    let closestDistanceSquared = Number.POSITIVE_INFINITY;
    let closestSegment = 0;

    for (let index = 0; index < this.layout.centerline.length; index += 1) {
      const start = this.layout.centerline[index];
      const end = this.layout.centerline[(index + 1) % this.layout.centerline.length];
      if (!start || !end) continue;

      const segmentX = end.x - start.x;
      const segmentZ = end.z - start.z;
      const segmentLengthSquared = segmentX * segmentX + segmentZ * segmentZ;
      const projection =
        segmentLengthSquared > 0
          ? ((position.x - start.x) * segmentX + (position.z - start.z) * segmentZ) /
            segmentLengthSquared
          : 0;
      const amount = Math.min(1, Math.max(0, projection));
      const point = {
        x: start.x + segmentX * amount,
        z: start.z + segmentZ * amount,
      };
      const deltaX = position.x - point.x;
      const deltaZ = position.z - point.z;
      const distanceSquared = deltaX * deltaX + deltaZ * deltaZ;

      if (distanceSquared < closestDistanceSquared) {
        closestPoint = point;
        closestDistanceSquared = distanceSquared;
        closestSegment = index;
      }
    }

    return {
      point: closestPoint,
      distance: Math.sqrt(closestDistanceSquared),
      segment: closestSegment,
    };
  }

  private getOutwardNormal(position: Vec2, closest: { point: Vec2; segment: number }): Vec2 {
    const deltaX = position.x - closest.point.x;
    const deltaZ = position.z - closest.point.z;
    const distance = Math.hypot(deltaX, deltaZ);

    if (distance > 1e-6) {
      return { x: deltaX / distance, z: deltaZ / distance };
    }

    const start = this.layout.centerline[closest.segment] ?? { x: 0, z: 1 };
    const end =
      this.layout.centerline[(closest.segment + 1) % this.layout.centerline.length] ?? start;
    const tangentX = end.x - start.x;
    const tangentZ = end.z - start.z;
    const tangentLength = Math.max(Math.hypot(tangentX, tangentZ), 1e-6);

    return { x: -tangentZ / tangentLength, z: tangentX / tangentLength };
  }
}
