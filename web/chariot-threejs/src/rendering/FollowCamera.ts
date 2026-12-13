import * as THREE from 'three';
import type { ChariotState } from '../game/vehicle/ChariotState';

export interface FollowCameraConfig {
  distance: number;
  height: number;
  lookAhead: number;
  positionSharpness: number;
  targetSharpness: number;
}

export class FollowCamera {
  private readonly desiredPosition = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();
  private readonly currentTarget = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly config: FollowCameraConfig,
  ) {}

  snapTo(state: ChariotState): void {
    this.computeDesired(state);
    this.camera.position.copy(this.desiredPosition);
    this.currentTarget.copy(this.desiredTarget);
    this.camera.lookAt(this.currentTarget);
  }

  update(state: ChariotState, deltaSeconds: number): void {
    this.computeDesired(state);

    const positionAlpha = 1 - Math.exp(-this.config.positionSharpness * deltaSeconds);
    const targetAlpha = 1 - Math.exp(-this.config.targetSharpness * deltaSeconds);

    this.camera.position.lerp(this.desiredPosition, positionAlpha);
    this.currentTarget.lerp(this.desiredTarget, targetAlpha);
    this.camera.lookAt(this.currentTarget);
  }

  private computeDesired(state: ChariotState): void {
    const forwardX = Math.sin(state.headingRadians);
    const forwardZ = Math.cos(state.headingRadians);

    this.desiredPosition.set(
      state.position.x - forwardX * this.config.distance,
      this.config.height,
      state.position.z - forwardZ * this.config.distance,
    );

    this.desiredTarget.set(
      state.position.x + forwardX * this.config.lookAhead,
      0.9,
      state.position.z + forwardZ * this.config.lookAhead,
    );
  }
}
