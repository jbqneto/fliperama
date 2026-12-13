import { clamp, cross, distance, dot, EPSILON, normalize, sub } from '../core/Math2D';
import type { Vec2 } from '../vehicle/ChariotState';

export interface RacingLineSample {
  readonly index: number;
  readonly position: Vec2;
  readonly tangent: Vec2;
  readonly normal: Vec2;
  readonly curvature: number;
  readonly arcLength: number;
  readonly normalizedProgress: number;
  readonly recommendedSpeed: number;
}

export interface RacingLineProjectionHint {
  readonly sampleIndex: number;
  readonly window: number;
}

export interface RacingLineProjection {
  readonly sampleIndex: number;
  readonly distanceAlongTrack: number;
  readonly signedLateralOffset: number;
  readonly distanceToLine: number;
}

export interface RacingLine {
  readonly samples: readonly RacingLineSample[];
  readonly totalLength: number;
  wrapDistance(distance: number): number;
  forwardDistance(from: number, to: number): number;
  sampleAtDistance(distance: number): RacingLineSample;
  project(position: Vec2, hint?: RacingLineProjectionHint): RacingLineProjection;
}

export interface RacingLineProfileConfig {
  readonly maxSpeed: number;
  readonly lateralCapability: number;
  readonly acceleration: number;
  readonly braking: number;
  readonly samplesPerSegment?: number;
}

function wrapIndex(index: number, length: number): number {
  return ((index % length) + length) % length;
}

export class SampledRacingLine implements RacingLine {
  readonly totalLength: number;

  constructor(readonly samples: readonly RacingLineSample[]) {
    const last = samples.at(-1);
    const first = samples[0];
    this.totalLength = last && first ? last.arcLength + distance(last.position, first.position) : 0;
    if (samples.length < 3 || this.totalLength <= EPSILON) {
      throw new Error('A racing line needs at least three non-zero samples.');
    }
  }

  wrapDistance(distanceAlongTrack: number): number {
    return ((distanceAlongTrack % this.totalLength) + this.totalLength) % this.totalLength;
  }

  forwardDistance(from: number, to: number): number {
    return this.wrapDistance(to - from);
  }

  sampleAtDistance(distanceAlongTrack: number): RacingLineSample {
    const target = this.wrapDistance(distanceAlongTrack);
    let low = 0;
    let high = this.samples.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      const sample = this.samples[middle];
      if (sample && sample.arcLength >= target) high = middle - 1;
      else low = middle;
    }
    const current = this.samples[low];
    const next = this.samples[(low + 1) % this.samples.length];
    if (!current || !next) throw new Error('Racing line samples are incomplete.');
    const segmentLength = this.forwardDistance(current.arcLength, next.arcLength);
    const amount =
      segmentLength > EPSILON ? this.forwardDistance(current.arcLength, target) / segmentLength : 0;
    return amount < 0.5 ? current : next;
  }

  project(position: Vec2, hint?: RacingLineProjectionHint): RacingLineProjection {
    const count = this.samples.length;
    const centerIndex = hint ? wrapIndex(hint.sampleIndex, count) : 0;
    const window = hint?.window ?? count;
    let bestIndex = centerIndex;
    let bestDistanceSquared = Number.POSITIVE_INFINITY;
    const first = hint ? -window : 0;
    const last = hint ? window : count - 1;

    for (let offset = first; offset <= last; offset += 1) {
      const index = wrapIndex(centerIndex + offset, count);
      const start = this.samples[index];
      const end = this.samples[(index + 1) % count];
      if (!start || !end) continue;
      const segment = sub(end.position, start.position);
      const segmentLengthSquared = dot(segment, segment);
      const amount =
        segmentLengthSquared > EPSILON
          ? clamp(dot(sub(position, start.position), segment) / segmentLengthSquared, 0, 1)
          : 0;
      const point = {
        x: start.position.x + segment.x * amount,
        z: start.position.z + segment.z * amount,
      };
      const delta = sub(position, point);
      const squared = dot(delta, delta);
      if (squared < bestDistanceSquared) {
        bestDistanceSquared = squared;
        bestIndex = index;
      }
    }

    const start = this.samples[bestIndex];
    const end = this.samples[(bestIndex + 1) % count];
    if (!start || !end) throw new Error('Racing line samples are incomplete.');
    const segment = sub(end.position, start.position);
    const segmentLengthSquared = Math.max(dot(segment, segment), EPSILON);
    const amount = clamp(dot(sub(position, start.position), segment) / segmentLengthSquared, 0, 1);
    const point = {
      x: start.position.x + segment.x * amount,
      z: start.position.z + segment.z * amount,
    };
    const offset = sub(position, point);
    const tangent = normalize(segment, start.tangent);
    const signedLateralOffset = cross(tangent, offset);
    return {
      sampleIndex: bestIndex,
      distanceAlongTrack: this.wrapDistance(
        start.arcLength + Math.sqrt(segmentLengthSquared) * amount,
      ),
      signedLateralOffset,
      distanceToLine: distance(position, point),
    };
  }
}

export function createRacingLine(
  points: readonly Vec2[],
  config: RacingLineProfileConfig,
): SampledRacingLine {
  const source = points.filter((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    return previous !== undefined && distance(point, previous) > EPSILON;
  });
  const perSegment = config.samplesPerSegment ?? 32;
  const positions: Vec2[] = [];
  for (let index = 0; index < source.length; index += 1) {
    const start = source[index];
    const end = source[(index + 1) % source.length];
    if (!start || !end) continue;
    for (let step = 0; step < perSegment; step += 1) {
      const amount = step / perSegment;
      positions.push({
        x: start.x + (end.x - start.x) * amount,
        z: start.z + (end.z - start.z) * amount,
      });
    }
  }
  const lengths: number[] = [0];
  for (let index = 1; index < positions.length; index += 1)
    lengths.push((lengths[index - 1] ?? 0) + distance(positions[index - 1]!, positions[index]!));
  const closingLength = distance(positions.at(-1)!, positions[0]!);
  const totalLength = (lengths.at(-1) ?? 0) + closingLength;
  const samples = positions.map((position, index) => {
    const previous = positions[(index - 1 + positions.length) % positions.length]!;
    const next = positions[(index + 1) % positions.length]!;
    const tangent = normalize(sub(next, previous));
    const normal = { x: -tangent.z, z: tangent.x };
    const incoming = normalize(sub(position, previous));
    const outgoing = normalize(sub(next, position));
    const turn = cross(incoming, outgoing);
    const localDistance = Math.max(distance(previous, next) * 0.5, EPSILON);
    return {
      index,
      position,
      tangent,
      normal,
      curvature: turn / localDistance,
      arcLength: lengths[index] ?? 0,
      normalizedProgress: totalLength > EPSILON ? (lengths[index] ?? 0) / totalLength : 0,
      recommendedSpeed: config.maxSpeed,
    } satisfies RacingLineSample;
  });
  const profile = applySpeedProfile(samples, totalLength, config);
  return new SampledRacingLine(profile);
}

function applySpeedProfile(
  samples: RacingLineSample[],
  _totalLength: number,
  config: RacingLineProfileConfig,
): RacingLineSample[] {
  const speeds = samples.map((sample) => {
    const curvature = Math.abs(sample.curvature);
    return curvature < EPSILON
      ? config.maxSpeed
      : Math.min(config.maxSpeed, Math.sqrt(config.lateralCapability / curvature));
  });
  for (let pass = 0; pass < 2; pass += 1) {
    for (let index = 1; index < speeds.length; index += 1) {
      const distanceStep = Math.max(
        samples[index]!.arcLength - samples[index - 1]!.arcLength,
        EPSILON,
      );
      speeds[index] = Math.min(
        speeds[index]!,
        Math.sqrt(speeds[index - 1]! ** 2 + 2 * config.acceleration * distanceStep),
      );
    }
    for (let index = speeds.length - 2; index >= 0; index -= 1) {
      const distanceStep = Math.max(
        samples[index + 1]!.arcLength - samples[index]!.arcLength,
        EPSILON,
      );
      speeds[index] = Math.min(
        speeds[index]!,
        Math.sqrt(speeds[index + 1]! ** 2 + 2 * config.braking * distanceStep),
      );
    }
  }
  return samples.map((sample, index) => ({
    ...sample,
    recommendedSpeed: clamp(speeds[index] ?? config.maxSpeed, 0, config.maxSpeed),
  }));
}
