import * as THREE from 'three';
import { Direction } from '../../game/core/Direction';
import { PALETTE } from '../palette';
import type { ResourceBin } from '../ResourceBin';

const RADIUS = 0.4;
/** Half the mouth angle: 0.78 rad per jaw opens a 90° wedge, as in the arcade. */
const MAX_MOUTH_RADIANS = 0.78;
const CHOMPS_PER_SECOND = 4.6;
/** The mouth never fully closes, so the silhouette stays readable when idle. */
const MIN_MOUTH_RADIANS = 0.12;

/** Yaw that points the model's +X "mouth" axis along each direction. */
const YAW_BY_DIRECTION: Readonly<Record<Direction, number>> = {
  [Direction.Right]: 0,
  [Direction.Left]: Math.PI,
  [Direction.Down]: -Math.PI / 2,
  [Direction.Up]: Math.PI / 2,
  [Direction.None]: 0,
};

/**
 * The player is two hemispheres that hinge apart, which is what makes the
 * chomp read instantly at any camera angle. The mouth opens along local +X and
 * the whole group yaws to face the direction of travel.
 */
export class PlayerModel {
  readonly object = new THREE.Group();

  private readonly upperJaw = new THREE.Group();
  private readonly lowerJaw = new THREE.Group();
  private readonly body = new THREE.Group();
  private chompSeconds = 0;
  private yaw = 0;

  constructor(bin: ResourceBin) {
    const material = bin.material(new THREE.MeshStandardMaterial({
      color: PALETTE.player,
      emissive: PALETTE.playerEmissive,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.05,
    }));

    this.upperJaw.add(
      new THREE.Mesh(
        bin.geometry(new THREE.SphereGeometry(RADIUS, 44, 22, 0, Math.PI * 2, 0, Math.PI / 2)),
        material,
      ),
      this.createMouthCap(bin, material, Math.PI / 2),
    );

    this.lowerJaw.add(
      new THREE.Mesh(
        bin.geometry(
          new THREE.SphereGeometry(RADIUS, 44, 22, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
        ),
        material,
      ),
      this.createMouthCap(bin, material, -Math.PI / 2),
    );

    const eyeMaterial = bin.material(new THREE.MeshStandardMaterial({
      color: 0x2a1c00,
      roughness: 0.4,
    }));
    const eye = new THREE.Mesh(bin.geometry(new THREE.SphereGeometry(0.062, 16, 12)), eyeMaterial);
    eye.position.set(0.1, 0.25, 0.2);
    const otherEye = eye.clone();
    otherEye.position.z = -0.2;
    this.upperJaw.add(eye, otherEye);

    this.body.add(this.upperJaw, this.lowerJaw);
    this.object.add(this.body);
  }

  /** The flat face each jaw shows when the mouth is open. */
  private createMouthCap(
    bin: ResourceBin,
    material: THREE.Material,
    rotationX: number,
  ): THREE.Mesh {
    const cap = new THREE.Mesh(bin.geometry(new THREE.CircleGeometry(RADIUS, 44)), material);
    cap.rotation.x = rotationX;
    return cap;
  }

  update(direction: Direction, isMoving: boolean, deltaSeconds: number): void {
    if (isMoving && direction !== Direction.None) {
      this.chompSeconds += deltaSeconds;
      this.yaw = PlayerModel.shortestYaw(this.yaw, YAW_BY_DIRECTION[direction]);
    }

    this.body.rotation.y = this.yaw;

    const openness = isMoving
      ? Math.abs(Math.sin(this.chompSeconds * Math.PI * CHOMPS_PER_SECOND))
      : 0;

    this.setMouth(
      MIN_MOUTH_RADIANS + openness * (MAX_MOUTH_RADIANS - MIN_MOUTH_RADIANS),
    );
  }

  /**
   * Death animation: the mouth opens all the way round while the body spins
   * and shrinks out of existence. `progress` runs 0 → 1.
   */
  playDeath(progress: number): void {
    const eased = Math.min(1, Math.max(0, progress));
    this.setMouth(eased * Math.PI);
    this.body.rotation.y = this.yaw + eased * Math.PI * 3;
    const scale = Math.max(0.001, 1 - eased);
    this.object.scale.setScalar(scale);
  }

  resetDeath(): void {
    this.object.scale.setScalar(1);
    this.setMouth(0);
  }

  private setMouth(radians: number): void {
    this.upperJaw.rotation.z = radians;
    this.lowerJaw.rotation.z = -radians;
  }

  /** Turns the short way round so a left/right flip never spins 270°. */
  private static shortestYaw(current: number, target: number): number {
    const twoPi = Math.PI * 2;
    let delta = (target - current) % twoPi;
    if (delta > Math.PI) delta -= twoPi;
    if (delta < -Math.PI) delta += twoPi;

    return current + delta * 0.35;
  }
}
