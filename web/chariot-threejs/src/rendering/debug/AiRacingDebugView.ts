import * as THREE from 'three';
import type { AiDebugState } from '../../game/ai/AiRacerController';
import type { RacingLine } from '../../game/track/RacingLine';
import { getTrackSectionKnowledge } from '../../game/track/TrackKnowledge';
import { getRacingLineVariants, type RacingLineVariant } from '../../game/track/RacingLineVariants';

export class AiRacingDebugView {
  readonly root = new THREE.Group();
  private readonly target = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe28a }),
  );
  private readonly selectedLine: THREE.Line;
  private readonly variantLines: readonly THREE.Line[];

  constructor(line: RacingLine) {
    this.root.name = 'AiRacingDebugView';
    const points = line.samples.map(
      (sample) => new THREE.Vector3(sample.position.x, 0.16, sample.position.z),
    );
    points.push(points[0]?.clone() ?? new THREE.Vector3());
    this.root.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0x70d6ff, transparent: true, opacity: 0.28 }),
      ),
    );
    this.variantLines = (['outside-entry', 'inside-apex', 'outside-exit'] as const).map(
      (variant, index) =>
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(buildVariantPoints(line, variant)),
          new THREE.LineBasicMaterial({
            color: [0xffa45c, 0xffe28a, 0x9ed8ec][index]!,
            transparent: true,
            opacity: 0.38,
          }),
        ),
    );
    this.selectedLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xffe28a }),
    );
    this.root.add(...this.variantLines, this.selectedLine, this.target);
    this.target.visible = false;
  }

  update(debug: AiDebugState | undefined): void {
    if (!debug) {
      this.target.visible = false;
      return;
    }
    this.target.visible = true;
    this.target.position.set(debug.targetPoint.x, 0.35, debug.targetPoint.z);
    const positions = this.selectedLine.geometry.getAttribute('position');
    positions.setXYZ(0, debug.currentPosition.x, 0.18, debug.currentPosition.z);
    positions.setXYZ(1, debug.targetPoint.x, 0.18, debug.targetPoint.z);
    positions.needsUpdate = true;
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Line) && !(object instanceof THREE.Mesh)) return;
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }
}

function buildVariantPoints(line: RacingLine, variant: RacingLineVariant): THREE.Vector3[] {
  const maximumOffset = 5.5;
  const points = line.samples.map((sample) => {
    const section = getTrackSectionKnowledge(line, sample.arcLength);
    const target = getRacingLineVariants(section, maximumOffset).find(
      (candidate) => candidate.variant === variant,
    );
    const offset = target?.lateralOffset ?? 0;
    return new THREE.Vector3(
      sample.position.x + sample.normal.x * offset,
      0.17,
      sample.position.z + sample.normal.z * offset,
    );
  });
  points.push(points[0]?.clone() ?? new THREE.Vector3());
  return points;
}
