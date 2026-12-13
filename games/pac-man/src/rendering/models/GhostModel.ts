import * as THREE from 'three';
import { Direction } from '../../game/core/Direction';
import type { GhostMode, GhostPersonality } from '../../game/core/Entity';
import { GHOST_COLORS, PALETTE } from '../palette';
import type { ResourceBin } from '../ResourceBin';

const RADIUS = 0.35;
const DOME_TOP = 0.84;
const SKIRT_Y = 0.1;
const SKIRT_BUMPS = 11;

/**
 * Eyes sit just proud of the dome surface. The body radius at `EYE_Y` is about
 * 0.33, so anything closer to the axis than that disappears inside the head.
 */
const EYE_Y = 0.56;
const EYE_SIDE = 0.145;
/** Set into the dome rather than stuck on it, so a side-on ghost still reads. */
const EYE_Z = 0.25;
const PUPIL_Z = 0.3;

/**
 * A ghost is a domed body with a scalloped skirt and two eyes that track the
 * direction of travel. The eyes are the readability trick: the body is
 * rotationally symmetric, so only the eyes tell the player where it is headed.
 */
export class GhostModel {
  readonly object = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly eyeGroup = new THREE.Group();
  private readonly pupils: THREE.Mesh[] = [];
  private readonly bodyMaterial: THREE.MeshStandardMaterial;
  private readonly pupilMaterial: THREE.MeshStandardMaterial;
  private readonly baseColor: THREE.Color;
  private bobSeconds = 0;

  constructor(bin: ResourceBin, personality: GhostPersonality) {
    this.baseColor = new THREE.Color(GHOST_COLORS[personality]);

    this.bodyMaterial = bin.material(new THREE.MeshStandardMaterial({
      color: this.baseColor.clone(),
      emissive: this.baseColor.clone().multiplyScalar(0.22),
      emissiveIntensity: 0.6,
      roughness: 0.38,
      metalness: 0.04,
    }));

    this.pupilMaterial = bin.material(new THREE.MeshStandardMaterial({
      color: PALETTE.pupil,
      roughness: 0.3,
    }));

    const body = new THREE.Mesh(
      bin.geometry(new THREE.LatheGeometry(GhostModel.bodyProfile(), 40)),
      this.bodyMaterial,
    );

    this.bodyGroup.add(body, ...this.createSkirt(bin));
    this.eyeGroup.add(...this.createEyes(bin));
    this.object.add(this.bodyGroup, this.eyeGroup);
  }

  /** Half-silhouette revolved into the body: a dome that drops into a skirt. */
  private static bodyProfile(): THREE.Vector2[] {
    const points: THREE.Vector2[] = [];
    const domeBottom = 0.46;
    const steps = 14;

    for (let i = 0; i <= steps; i += 1) {
      const angle = (i / steps) * (Math.PI / 2);
      points.push(new THREE.Vector2(RADIUS * Math.sin(angle), domeBottom + (DOME_TOP - domeBottom) * Math.cos(angle)));
    }

    points.push(new THREE.Vector2(RADIUS, SKIRT_Y));
    return points;
  }

  private createSkirt(bin: ResourceBin): THREE.Mesh[] {
    const geometry = bin.geometry(new THREE.SphereGeometry(RADIUS / 3.1, 14, 10));
    const bumps: THREE.Mesh[] = [];

    for (let i = 0; i < SKIRT_BUMPS; i += 1) {
      const angle = (i / SKIRT_BUMPS) * Math.PI * 2;
      const bump = new THREE.Mesh(geometry, this.bodyMaterial);
      bump.position.set(
        Math.cos(angle) * (RADIUS - RADIUS / 3.4),
        SKIRT_Y,
        Math.sin(angle) * (RADIUS - RADIUS / 3.4),
      );
      bumps.push(bump);
    }

    return bumps;
  }

  private createEyes(bin: ResourceBin): THREE.Object3D[] {
    const whiteMaterial = bin.material(new THREE.MeshStandardMaterial({
      color: PALETTE.eyeWhite,
      roughness: 0.22,
    }));

    const whiteGeometry = bin.geometry(new THREE.SphereGeometry(0.12, 20, 14));
    const pupilGeometry = bin.geometry(new THREE.SphereGeometry(0.062, 16, 12));
    const eyes: THREE.Object3D[] = [];

    for (const side of [-1, 1]) {
      const white = new THREE.Mesh(whiteGeometry, whiteMaterial);
      white.scale.set(0.88, 1.16, 0.88);
      white.position.set(side * EYE_SIDE, EYE_Y, EYE_Z);

      const pupil = new THREE.Mesh(pupilGeometry, this.pupilMaterial);
      pupil.position.set(side * EYE_SIDE, EYE_Y, PUPIL_Z);

      this.pupils.push(pupil);
      eyes.push(white, pupil);
    }

    return eyes;
  }

  update(direction: Direction, mode: GhostMode, frightenedRemaining: number, deltaSeconds: number): void {
    this.bobSeconds += deltaSeconds;

    // A slow hover keeps the ghosts feeling alive even when cornered.
    this.bodyGroup.position.y = Math.sin(this.bobSeconds * 3.4) * 0.032;
    this.eyeGroup.position.y = this.bodyGroup.position.y;

    this.applyMode(mode, frightenedRemaining);
    this.aimEyes(direction);
  }

  private applyMode(mode: GhostMode, frightenedRemaining: number): void {
    const isEaten = mode === 'eaten';
    this.bodyGroup.visible = !isEaten;

    if (mode === 'frightened') {
      // Flash white over the final second so the player knows time is up.
      const flashing = frightenedRemaining < 1.6
        && Math.floor(frightenedRemaining * 6) % 2 === 0;
      const color = flashing ? PALETTE.frightenedFlash : PALETTE.frightened;

      this.bodyMaterial.color.set(color);
      this.bodyMaterial.emissive.set(color).multiplyScalar(0.32);
      this.pupilMaterial.color.set(flashing ? PALETTE.frightened : PALETTE.eyeWhite);
      return;
    }

    this.bodyMaterial.color.copy(this.baseColor);
    this.bodyMaterial.emissive.copy(this.baseColor).multiplyScalar(0.22);
    this.pupilMaterial.color.set(PALETTE.pupil);
  }

  /**
   * The body is rotationally symmetric, so turning the eye group is the only
   * cue the player gets about where a ghost is headed. Pupils stay put in eye
   * space; the whole group yaws.
   */
  private aimEyes(direction: Direction): void {
    if (direction === Direction.None) return;
    this.eyeGroup.rotation.y = GhostModel.yawFor(direction);
  }

  private static yawFor(direction: Direction): number {
    switch (direction) {
      case Direction.Right: return -Math.PI / 2;
      case Direction.Left: return Math.PI / 2;
      case Direction.Up: return Math.PI;
      default: return 0;
    }
  }
}
