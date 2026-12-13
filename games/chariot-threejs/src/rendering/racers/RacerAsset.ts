import type * as THREE from 'three';

export interface RacerAsset {
  driver?: THREE.Object3D;
  horseLeft?: THREE.Object3D;
  horseRight?: THREE.Object3D;
  chariot?: THREE.Object3D;
  wheels?: readonly THREE.Object3D[];
  reins?: THREE.Object3D;
  effects?: THREE.Object3D;
}
