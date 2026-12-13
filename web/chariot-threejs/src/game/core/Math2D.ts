import type { Vec2 } from '../vehicle/ChariotState';

export const EPSILON = 1e-6;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, z: a.z + b.z };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, z: a.z - b.z };
}

export function scale(value: Vec2, amount: number): Vec2 {
  return { x: value.x * amount, z: value.z * amount };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.z * b.z;
}

export function cross(a: Vec2, b: Vec2): number {
  return a.x * b.z - a.z * b.x;
}

export function length(value: Vec2): number {
  return Math.hypot(value.x, value.z);
}

export function normalize(value: Vec2, fallback: Vec2 = { x: 1, z: 0 }): Vec2 {
  const magnitude = length(value);
  return magnitude > EPSILON ? scale(value, 1 / magnitude) : fallback;
}

export function distance(a: Vec2, b: Vec2): number {
  return length(sub(a, b));
}

export function lerp(a: Vec2, b: Vec2, amount: number): Vec2 {
  return { x: a.x + (b.x - a.x) * amount, z: a.z + (b.z - a.z) * amount };
}

export function wrapAngle(angle: number): number {
  const fullTurn = Math.PI * 2;
  return ((((angle + Math.PI) % fullTurn) + fullTurn) % fullTurn) - Math.PI;
}

export function forwardFromHeading(headingRadians: number): Vec2 {
  return { x: Math.sin(headingRadians), z: Math.cos(headingRadians) };
}
