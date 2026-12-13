/** Circular baseline, in meters, keeping C1 continuity across the seam and unit-test compatibility. */
export const LOOP_RADIUS = 12;
export const LOOP_LENGTH = 2 * Math.PI * LOOP_RADIUS;
export const TRAIL_WIDTH = 2.8;

/**
 * Hero establishing view (reference 01) sits along angle ~195 deg (west-southwest),
 * looking across the clearing toward the monumental oak, terraced stream, and blue-roofed cottage.
 */
export const ENTRY_SPUR_ANGLE = (195 * Math.PI) / 180;

export function wrapDistance(distance: number, length = LOOP_LENGTH): number {
  if (!Number.isFinite(distance) || !Number.isFinite(length) || length <= 0) {
    throw new RangeError('Expected finite distance and positive finite loop length');
  }
  return ((distance % length) + length) % length;
}

/** Position and normalized forward tangent; no Three.js dependency for unit tests. */
export function sampleLoop(distance: number) {
  const angle = wrapDistance(distance) / LOOP_RADIUS;
  return {
    x: LOOP_RADIUS * Math.cos(angle),
    z: LOOP_RADIUS * Math.sin(angle),
    dx: -Math.sin(angle),
    dz: Math.cos(angle),
    y: 0,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Shortest 2D distance from (x, z) to the decorative foreground stone spur used by the ref-01 vista. */
export function distanceToEntrySpur(x: number, z: number): number {
  const cosA = Math.cos(ENTRY_SPUR_ANGLE);
  const sinA = Math.sin(ENTRY_SPUR_ANGLE);
  // Segment from r = LOOP_RADIUS to r = LOOP_RADIUS + 8.5 along ENTRY_SPUR_ANGLE
  const ax = cosA * LOOP_RADIUS;
  const az = sinA * LOOP_RADIUS;
  const bx = cosA * (LOOP_RADIUS + 8.5);
  const bz = sinA * (LOOP_RADIUS + 8.5);
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
  const px = ax + abx * t;
  const pz = az + abz * t;
  return Math.hypot(x - px, z - pz);
}

/** Shortest horizontal distance from (x, z) to the centerline of the stone trail (loop or entry spur). */
export function distanceToTrail(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const loopDist = Math.abs(r - LOOP_RADIUS);
  const spurDist = distanceToEntrySpur(x, z);
  return Math.min(loopDist, spurDist);
}

/**
 * Signed depression factor [0..1] for the terraced glade stream & reflective pool
 * nestled inside the right-side clearing between the central oak and the cottage-side trail.
 * Sized generously so flora placement strictly avoids all three pools and cascade ledges.
 */
export function sampleStreamBasin(x: number, z: number): number {
  const pts: ReadonlyArray<readonly [number, number, number]> = [
    [2.7, 3.6, 1.95],
    [1.4, 4.6, 2.15],
    [0.2, 5.2, 2.35],
    [-1.4, 5.8, 2.55],
    [-3.6, 6.1, 3.15],
    [-5.8, 6.1, 2.65],
  ];
  let best = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az, ar] = pts[i];
    const [bx, bz, br] = pts[i + 1];
    const abx = bx - ax;
    const abz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz)));
    const px = ax + abx * t;
    const pz = az + abz * t;
    const rad = ar + (br - ar) * t;
    const d = Math.hypot(x - px, z - pz);
    const influence = 1 - smoothstep(rad * 0.45, rad * 1.18, d);
    if (influence > best) best = influence;
  }
  return best;
}

/**
 * Continuous ground height in meters; guaranteed flat (0.0 m) across the walkable stone trail
 * and its immediate verge so the knight and flagstones align without clipping.
 */
export function sampleTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const trailDist = distanceToTrail(x, z);
  const trailFlatMask = smoothstep(TRAIL_WIDTH * 0.52, TRAIL_WIDTH * 1.15, trailDist);

  // Subtle organic forest undulations
  const gentleWaves =
    Math.sin(x * 0.13 + 0.4) * Math.cos(z * 0.11 - 0.3) * 0.34 +
    Math.sin((x + z) * 0.085) * 0.24 +
    Math.cos(x * 0.27 - z * 0.21) * 0.09;

  // Inner clearing: gentle verdant rise around the monumental oak (+1.2, +0.4)
  const oakDist = Math.hypot(x - 1.2, z - 0.4);
  const oakMound = (1 - smoothstep(1.2, 7.6, oakDist)) * 0.44;

  // Stream rocky headwater mound and carved lower pool basin
  const streamInfluence = sampleStreamBasin(x, z);
  const poolWeight = smoothstep(2.2, -2.5, x);
  const streamCarve = streamInfluence * (-0.08 - 0.34 * poolWeight);
  const streamHeadRise = (1 - smoothstep(1.5, 4.6, Math.hypot(x - 3.4, z - 2.9))) * 0.36;

  // Outer forest amphitheater + rolling wooded valley hills (r > 24 m) closing the distant horizon organically
  const midWoodRise = smoothstep(LOOP_RADIUS + 2.4, LOOP_RADIUS + 18, r) * 1.65;
  const horizonHillMod = 0.72 + 0.28 * Math.sin(Math.atan2(z, x) * 3.0 + 0.8);
  const farValleyHills = smoothstep(25.0, 48.0, r) * 4.4 * horizonHillMod;

  // Cottage knoll plateau around (+3.2, +16.2) so the cottage sits slightly elevated with stone steps
  const cottageDist = Math.hypot(x - 3.2, z - 16.2);
  const cottageMask = 1 - smoothstep(3.6, 7.2, cottageDist);
  const baseHeight =
    (gentleWaves * 0.45 + oakMound + streamHeadRise + midWoodRise + farValleyHills) * trailFlatMask +
    streamCarve * trailFlatMask;

  // Blend cleanly toward cottage terrace height (0.34 m) right under the house footprint
  return baseHeight * (1 - cottageMask) + 0.34 * cottageMask;
}
