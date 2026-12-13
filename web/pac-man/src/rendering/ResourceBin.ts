import type * as THREE from 'three';

/**
 * Tracks the GPU resources a view created so it can dispose exactly those and
 * nothing else. Shared resources must be registered with the bin that owns
 * them, never disposed by a borrower.
 */
export class ResourceBin {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();

  geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  material<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();

    this.geometries.clear();
    this.materials.clear();
  }
}
