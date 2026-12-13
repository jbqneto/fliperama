import * as THREE from 'three';

export interface ThirdPersonCameraConfig {
  back?: number;
  up?: number;
  lookY?: number;
  lookAhead?: number;
  sideOffset?: number;
}

// Framing calibrated against reference/02-gameplay-camera.png & Neon's gameplay02 spec:
// full knight visible in lower-center-left, keeping canopy, path ahead, and blue-roofed cottage in view.
const DEFAULT_CONFIG: Required<ThirdPersonCameraConfig> = {
  back: 4.45,
  up: 2.25,
  lookY: 1.32,
  lookAhead: 2.5,
  sideOffset: 0.4,
};

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export class ThirdPersonCamera {
  private desired = new THREE.Vector3();
  private target = new THREE.Vector3();
  private look = new THREE.Vector3();
  private right = new THREE.Vector3();
  private readonly cfg: Required<ThirdPersonCameraConfig>;

  readonly camera: THREE.PerspectiveCamera;

  constructor(camera: THREE.PerspectiveCamera, config?: ThirdPersonCameraConfig) {
    this.camera = camera;
    this.cfg = { ...DEFAULT_CONFIG, ...config };
  }

  update(dt: number, position: THREE.Vector3, forward: THREE.Vector3, snap = false): void {
    this.right.crossVectors(forward, WORLD_UP).normalize();
    this.desired.copy(position).addScaledVector(forward, -this.cfg.back);
    this.desired.y += this.cfg.up;
    this.target.copy(position);
    this.target.y += this.cfg.lookY;
    this.target.addScaledVector(forward, this.cfg.lookAhead);
    this.target.addScaledVector(this.right, this.cfg.sideOffset);
    const blend = snap ? 1 : 1 - Math.exp(-8 * dt);
    this.camera.position.lerp(this.desired, blend);
    this.look.lerp(this.target, blend);
    this.camera.lookAt(this.look);
  }
}
