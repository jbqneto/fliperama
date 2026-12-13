import * as THREE from 'three';
import { ART_DIRECTION } from '../core/ArtDirection';
import { VisualTier } from '../core/VisualTier';
import { StylizedMaterialPolicy } from '../materials/StylizedMaterialPolicy';

export class PrototypeCrowdView {
  readonly root = new THREE.Group();
  readonly tier = VisualTier.Scenic;
  private readonly instances: THREE.InstancedMesh[] = [];
  private readonly farGroup = new THREE.Group();
  private readonly nearGroup = new THREE.Group();
  private readonly nearCount: number;
  private readonly farCount: number;

  constructor(centerX: number, centerZ: number, halfWidth: number, halfDepth: number) {
    this.root.name = 'PrototypeCrowd-Scenic';
    const materials = new StylizedMaterialPolicy();
    const archetypes = [
      new THREE.CapsuleGeometry(0.22, 0.55, 3, 6),
      new THREE.ConeGeometry(0.28, 0.9, 5),
    ];
    const colors = [
      ART_DIRECTION.palette.factionRed,
      ART_DIRECTION.palette.factionBlue,
      ART_DIRECTION.palette.factionGreen,
      ART_DIRECTION.palette.factionWhite,
    ];
    this.nearCount = 72;
    this.farCount = 150;
    archetypes.forEach((geometry, archetypeIndex) => {
      const near = new THREE.InstancedMesh(
        geometry,
        materials.cloth(colors[archetypeIndex] ?? colors[0]!),
        this.nearCount,
      );
      const far = new THREE.InstancedMesh(
        geometry,
        materials.cloth(colors[(archetypeIndex + 1) % colors.length]!),
        this.farCount,
      );
      this.populate(near, centerX, centerZ, halfWidth, halfDepth, archetypeIndex, 1);
      this.populate(far, centerX, centerZ, halfWidth + 16, halfDepth + 16, archetypeIndex, 2);
      this.nearGroup.add(near);
      this.farGroup.add(far);
      this.instances.push(near, far);
    });
    this.root.add(this.nearGroup, this.farGroup);
  }

  get visibleInstanceCount(): number {
    const group = this.nearGroup.visible ? this.nearCount : this.farCount;
    return group * 2;
  }

  update(camera: THREE.Camera): void {
    const distance = camera.position.distanceTo(this.root.position);
    this.nearGroup.visible = distance < 95;
    this.farGroup.visible = !this.nearGroup.visible;
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.instances.forEach((mesh) => {
      geometries.add(mesh.geometry);
      const objectMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      objectMaterials.forEach((material) => materials.add(material));
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }

  private populate(
    mesh: THREE.InstancedMesh,
    centerX: number,
    centerZ: number,
    halfWidth: number,
    halfDepth: number,
    archetype: number,
    ring: number,
  ): void {
    const transform = new THREE.Object3D();
    for (let index = 0; index < mesh.count; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const along = ((index * 17 + archetype * 23) % 100) / 100;
      transform.position.set(
        centerX + (along - 0.5) * halfWidth * 2,
        0.45,
        centerZ + side * (halfDepth + 2 + (index % 4) * 1.4),
      );
      transform.rotation.y = ((index * 13) % 31) * 0.2;
      const scale = ring === 1 ? 0.72 + (index % 4) * 0.08 : 0.55 + (index % 3) * 0.06;
      transform.scale.setScalar(scale);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
