import * as THREE from 'three';
import type { ChariotState } from '../game/vehicle/ChariotState';
import { ART_DIRECTION } from './core/ArtDirection';
import { StylizedMaterialPolicy } from './materials/StylizedMaterialPolicy';

export class PrototypeChariotView {
  readonly root = new THREE.Group();
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private readonly dustPuffs: THREE.Mesh[] = [];
  private readonly dustLifetimes = new Float32Array(10);
  private readonly dustAges = new Float32Array(10);
  private readonly dustGeometry: THREE.SphereGeometry;
  private readonly dustMaterial: THREE.MeshBasicMaterial;
  private readonly flashMaterials: THREE.Material[] = [];

  constructor(driverColor: number = ART_DIRECTION.palette.factionRed) {
    this.root.name = 'PrototypeChariotView';
    const materials = new StylizedMaterialPolicy();

    const horseMaterial = materials.heroPlaceholder(0x6f3f28);
    const harnessMaterial = materials.gameplay(ART_DIRECTION.palette.darkWood);
    const chariotMaterial = materials.gameplay(ART_DIRECTION.palette.bronze);
    const driverMaterial = materials.heroPlaceholder(driverColor);

    const horseBodyGeometry = new THREE.BoxGeometry(0.7, 0.85, 2.1);
    const horseHeadGeometry = new THREE.BoxGeometry(0.55, 0.65, 0.8);

    for (const x of [-0.72, 0.72]) {
      const body = new THREE.Mesh(horseBodyGeometry, horseMaterial);
      body.position.set(x, 0.72, 1.4);
      this.root.add(body);

      const head = new THREE.Mesh(horseHeadGeometry, horseMaterial);
      head.position.set(x, 1.03, 2.72);
      this.root.add(head);

      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.1), harnessMaterial);
      pole.position.set(x, 0.58, 0.05);
      this.root.add(pole);
    }

    const chariot = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.85, 1.45), chariotMaterial);
    chariot.position.set(0, 0.68, -1.18);
    this.root.add(chariot);

    const wheelGeometry = new THREE.CylinderGeometry(0.65, 0.65, 0.14, 16);
    const wheelMaterial = materials.gameplay(ART_DIRECTION.palette.darkWood);

    for (const x of [-1.22, 1.22]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.55, -1.05);
      this.wheelMeshes.push(wheel);
      this.root.add(wheel);
    }

    this.dustGeometry = new THREE.SphereGeometry(0.32, 8, 6);
    this.dustMaterial = materials.dust();
    for (let index = 0; index < this.dustLifetimes.length; index += 1) {
      const puff = new THREE.Mesh(this.dustGeometry, this.dustMaterial);
      puff.name = 'DriftDustPuff';
      puff.visible = false;
      this.dustPuffs.push(puff);
      this.root.add(puff);
    }

    const driverBody = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.15, 0.45), driverMaterial);
    driverBody.position.set(0, 1.52, -1.1);
    this.root.add(driverBody);

    const driverHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 8),
      materials.heroPlaceholder(ART_DIRECTION.palette.skin),
    );
    driverHead.position.set(0, 2.28, -1.04);
    this.root.add(driverHead);

    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => {
        if (material === this.dustMaterial || this.flashMaterials.includes(material)) return;
        material.transparent = true;
        this.flashMaterials.push(material);
      });
    });
  }

  update(state: ChariotState, deltaVisualSeconds: number): void {
    this.root.position.set(state.position.x, 0.02, state.position.z);
    this.root.rotation.y = state.headingRadians;

    const signedForwardSpeed =
      state.velocity.x * Math.sin(state.headingRadians) +
      state.velocity.z * Math.cos(state.headingRadians);

    for (const wheel of this.wheelMeshes) {
      wheel.rotation.x -= (signedForwardSpeed * deltaVisualSeconds) / 0.65;
    }

    this.updateCollisionFlash(state);
    this.updateDust(state, deltaVisualSeconds);
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Points)) return;

      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    });

    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }

  private updateDust(state: ChariotState, deltaVisualSeconds: number): void {
    for (let index = 0; index < this.dustLifetimes.length; index += 1) {
      let lifetime = this.dustLifetimes[index] ?? 0;

      const puff = this.dustPuffs[index];
      if (!puff) continue;

      if (state.isDrifting && lifetime <= 0) {
        lifetime = 0.28 + (index % 5) * 0.035;
        this.dustAges[index] = 0;
        const side = index % 2 === 0 ? -1 : 1;
        puff.visible = true;
        puff.position.set(side * (1.05 + (index % 3) * 0.1), 0.14, -1.3 - (index % 4) * 0.12);
        puff.scale.setScalar(0.55);
      }

      if (lifetime > 0) {
        const side = index % 2 === 0 ? -1 : 1;
        const age = (this.dustAges[index] ?? 0) + deltaVisualSeconds;
        this.dustAges[index] = age;
        puff.position.x += side * deltaVisualSeconds * 0.18;
        puff.position.y += deltaVisualSeconds * 0.22;
        puff.position.z -= deltaVisualSeconds * 0.4;
        puff.scale.setScalar(0.55 + age * 1.4);
        lifetime -= deltaVisualSeconds;
      } else {
        puff.visible = false;
      }

      this.dustLifetimes[index] = lifetime;
    }
  }

  private updateCollisionFlash(state: ChariotState): void {
    const flashPhase = Math.floor(state.collisionCooldownSeconds * 18);
    const isFlashing =
      !state.isDestroyed && state.collisionCooldownSeconds > 0 && flashPhase % 2 === 0;
    const opacity = isFlashing ? 0.75 : 1;

    this.flashMaterials.forEach((material) => {
      material.opacity = opacity;
    });
  }
}
