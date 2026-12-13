import * as THREE from 'three';
import type { PrototypeTrackConfig } from '../game/track/PrototypeTrack';
import type { PrototypeTrackLayout } from '../game/track/PrototypeTrack';

export class PrototypeTrackView {
  readonly root = new THREE.Group();

  constructor(config: PrototypeTrackConfig, layout: PrototypeTrackLayout) {
    this.root.name = `PrototypeTrackView-${layout.id}`;

    const outerPoints = offsetLoop(layout.centerline, -config.laneHalfWidth);
    const innerPoints = offsetLoop(layout.centerline, config.laneHalfWidth);
    const track = new THREE.Mesh(
      createRibbonGeometry(layout.centerline, config.laneHalfWidth),
      new THREE.MeshStandardMaterial({
        color: 0x9d6036,
        roughness: 1,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    );
    this.root.add(track);

    const bounds = getBounds(outerPoints);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.width + 80, bounds.depth + 80),
      new THREE.MeshStandardMaterial({
        color: 0x5c6540,
        roughness: 1,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(bounds.centerX, -0.03, bounds.centerZ);
    this.root.add(ground);

    this.root.add(
      createLoopRail(outerPoints, 0xb99464),
      createLoopRail(innerPoints, 0xd0b27e),
      createStartLine(layout, config.laneHalfWidth),
    );
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
        geometries.add(object.geometry);

        const objectMaterials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        objectMaterials.forEach((material) => materials.add(material));
      }
    });

    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }
}

function offsetLoop(points: readonly { x: number; z: number }[], offset: number) {
  return points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length] ?? point;
    const next = points[(index + 1) % points.length] ?? point;
    const tangentX = next.x - previous.x;
    const tangentZ = next.z - previous.z;
    const tangentLength = Math.max(Math.hypot(tangentX, tangentZ), 1e-6);
    const normalX = -tangentZ / tangentLength;
    const normalZ = tangentX / tangentLength;

    return {
      x: point.x + normalX * offset,
      z: point.z + normalZ * offset,
    };
  });
}

function createRibbonGeometry(
  points: readonly { x: number; z: number }[],
  halfWidth: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = points[(index + 1) % points.length];
    if (!start || !end) continue;
    const tangentX = end.x - start.x;
    const tangentZ = end.z - start.z;
    const tangentLength = Math.max(Math.hypot(tangentX, tangentZ), 1e-6);
    const normalX = -tangentZ / tangentLength;
    const normalZ = tangentX / tangentLength;
    const leftStart = { x: start.x + normalX * halfWidth, z: start.z + normalZ * halfWidth };
    const rightStart = { x: start.x - normalX * halfWidth, z: start.z - normalZ * halfWidth };
    const leftEnd = { x: end.x + normalX * halfWidth, z: end.z + normalZ * halfWidth };
    const rightEnd = { x: end.x - normalX * halfWidth, z: end.z - normalZ * halfWidth };
    positions.push(
      leftStart.x,
      0,
      leftStart.z,
      rightStart.x,
      0,
      rightStart.z,
      rightEnd.x,
      0,
      rightEnd.z,
      leftStart.x,
      0,
      leftStart.z,
      rightEnd.x,
      0,
      rightEnd.z,
      leftEnd.x,
      0,
      leftEnd.z,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createLoopRail(points: readonly { x: number; z: number }[], color: number): THREE.Line {
  const railPoints = points.map((point) => new THREE.Vector3(point.x, 0.08, point.z));
  railPoints.push(railPoints[0]?.clone() ?? new THREE.Vector3());

  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(railPoints),
    new THREE.LineBasicMaterial({ color }),
  );
}

function createStartLine(layout: PrototypeTrackLayout, laneHalfWidth: number): THREE.Line {
  const forwardX = Math.sin(layout.spawnHeadingRadians);
  const forwardZ = Math.cos(layout.spawnHeadingRadians);
  const sideX = forwardZ;
  const sideZ = -forwardX;
  const halfLength = laneHalfWidth * 0.92;
  const points = [
    new THREE.Vector3(
      layout.spawn.x - sideX * halfLength,
      0.015,
      layout.spawn.z - sideZ * halfLength,
    ),
    new THREE.Vector3(
      layout.spawn.x + sideX * halfLength,
      0.015,
      layout.spawn.z + sideZ * halfLength,
    ),
  ];

  return new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0xf2dfbd, linewidth: 3 }),
  );
}

function getBounds(points: readonly { x: number; z: number }[]): {
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
} {
  const xs = points.map((point) => point.x);
  const zs = points.map((point) => point.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);

  return {
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    width: maxX - minX,
    depth: maxZ - minZ,
  };
}
