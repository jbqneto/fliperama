import * as THREE from 'three';
import type { PrototypeTrackConfig, PrototypeTrackLayout } from '../../game/track/PrototypeTrack';
import { ART_DIRECTION } from '../core/ArtDirection';
import { VisualTier } from '../core/VisualTier';
import { PrototypeCrowdView } from '../crowd/PrototypeCrowdView';
import { StylizedMaterialPolicy } from '../materials/StylizedMaterialPolicy';

export class GrecoRomanEnvironmentView {
  readonly root = new THREE.Group();
  readonly crowd: PrototypeCrowdView;
  readonly tier = VisualTier.Gameplay;
  private readonly disposable: THREE.Object3D[] = [];

  constructor(config: PrototypeTrackConfig, layout: PrototypeTrackLayout) {
    this.root.name = `GrecoRomanArena-${layout.id}`;
    const materials = new StylizedMaterialPolicy();
    const bounds = getBounds(layout.centerline);
    this.addGround(bounds, materials);
    this.addTrack(layout.centerline, config.laneHalfWidth, materials);
    this.addSpina(materials);
    this.addArchitecture(bounds, materials);
    this.crowd = new PrototypeCrowdView(
      bounds.centerX,
      bounds.centerZ,
      bounds.width / 2 + 4,
      bounds.depth / 2 + config.laneHalfWidth + 9,
    );
    this.root.add(this.crowd.root);
  }

  update(camera: THREE.Camera): void {
    this.crowd.update(camera);
  }

  dispose(): void {
    this.crowd.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Line)) return;
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
  }

  private addGround(bounds: Bounds, materials: StylizedMaterialPolicy): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(bounds.width + 130, bounds.depth + 130),
      materials.scenic(ART_DIRECTION.palette.vegetation),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(bounds.centerX, -0.04, bounds.centerZ);
    this.add(ground);
  }

  private addTrack(
    points: readonly { x: number; z: number }[],
    halfWidth: number,
    materials: StylizedMaterialPolicy,
  ): void {
    const track = new THREE.Mesh(
      createRibbonGeometry(points, halfWidth),
      materials.gameplay(ART_DIRECTION.palette.terracotta, { side: THREE.DoubleSide }),
    );
    this.add(track);
    const outer = offsetLoop(points, -halfWidth);
    const inner = offsetLoop(points, halfWidth);
    this.add(createLoopRail(outer, materials.gameplay(ART_DIRECTION.palette.limestoneShadow)));
    this.add(createLoopRail(inner, materials.gameplay(ART_DIRECTION.palette.limestone)));
  }

  private addSpina(materials: StylizedMaterialPolicy): void {
    const spina = new THREE.Group();
    spina.name = 'Gameplay-Spina';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.75, 145),
      materials.gameplay(ART_DIRECTION.palette.limestone),
    );
    body.position.y = 0.35;
    spina.add(body);
    const obeliskGeometry = new THREE.ConeGeometry(0.85, 5.2, 4);
    for (const z of [-55, 0, 55]) {
      const obelisk = new THREE.Mesh(
        obeliskGeometry,
        materials.gameplay(ART_DIRECTION.palette.limestoneShadow),
      );
      obelisk.position.set(0, 3, z);
      spina.add(obelisk);
    }
    this.add(spina);
  }

  private addArchitecture(bounds: Bounds, materials: StylizedMaterialPolicy): void {
    const arena = new THREE.Group();
    arena.name = 'Scenic-Arena-Stands-and-Arcades';

    const standWidth = bounds.width + 34;
    const standCenter = bounds.depth / 2 + 27;
    for (const side of [-1, 1]) {
      arena.add(createGrandstand(side, standWidth, standCenter, materials));
    }

    const endDistance = bounds.width / 2 + 19;
    for (const side of [-1, 1]) {
      arena.add(createArenaEndcap(side, endDistance, bounds.depth + 42, materials));
    }

    this.add(arena);
  }

  private add(object: THREE.Object3D): void {
    this.root.add(object);
    this.disposable.push(object);
  }
}

interface Bounds {
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
}

function getBounds(points: readonly { x: number; z: number }[]): Bounds {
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

function createGrandstand(
  side: number,
  width: number,
  center: number,
  materials: StylizedMaterialPolicy,
): THREE.Group {
  const stand = new THREE.Group();
  stand.name = side < 0 ? 'Arena-Stand-South' : 'Arena-Stand-North';
  const facadeMaterial = materials.scenic(ART_DIRECTION.palette.limestoneShadow);
  const stoneMaterial = materials.scenic(ART_DIRECTION.palette.limestone);
  const shadowMaterial = materials.scenic(ART_DIRECTION.palette.arenaShadow, {
    side: THREE.DoubleSide,
  });
  const clothMaterials = [
    materials.cloth(ART_DIRECTION.palette.factionRed),
    materials.cloth(ART_DIRECTION.palette.factionBlue),
    materials.cloth(ART_DIRECTION.palette.factionGreen),
    materials.cloth(ART_DIRECTION.palette.factionWhite),
  ];

  const facade = new THREE.Mesh(new THREE.BoxGeometry(width, 5, 8), facadeMaterial);
  facade.position.set(0, 2.5, side * center);
  stand.add(facade);

  const archGeometry = createArchOpeningGeometry(5.2, 4);
  const archCount = Math.max(10, Math.floor(width / 9));
  for (let index = 0; index < archCount; index += 1) {
    const x = -width / 2 + 6 + (index * (width - 12)) / (archCount - 1);
    const arch = new THREE.Mesh(archGeometry, shadowMaterial);
    arch.position.set(x, 0.45, side * (center - 4.06));
    if (side < 0) arch.rotation.y = Math.PI;
    stand.add(arch);
  }

  for (let tier = 0; tier < 3; tier += 1) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(width + 4 - tier * 3, 2.2, 7), stoneMaterial);
    step.position.set(0, 5.8 + tier * 1.9, side * (center + side * (tier * 3.2 + 3)));
    stand.add(step);
  }

  const columnGeometry = new THREE.CylinderGeometry(0.42, 0.55, 4.2, 6);
  const columns = new THREE.InstancedMesh(columnGeometry, stoneMaterial, 16);
  const transform = new THREE.Object3D();
  for (let index = 0; index < columns.count; index += 1) {
    transform.position.set(
      -width / 2 + 5 + (index * (width - 10)) / (columns.count - 1),
      12.5,
      side * (center + side * 9.5),
    );
    transform.updateMatrix();
    columns.setMatrixAt(index, transform.matrix);
  }
  columns.instanceMatrix.needsUpdate = true;
  stand.add(columns);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 8, 1.5, 4), facadeMaterial);
  cornice.position.set(0, 15.3, side * (center + side * 9.5));
  stand.add(cornice);

  const bannerGeometry = new THREE.BoxGeometry(1.4, 4.8, 0.16);
  const banners = new THREE.Group();
  for (let index = 0; index < 12; index += 1) {
    const banner = new THREE.Mesh(bannerGeometry, clothMaterials[index % clothMaterials.length]);
    banner.position.set(-width / 2 + 8 + (index * (width - 16)) / 11, 10.8, side * (center - 4.35));
    banner.rotation.z = side * ((index % 2 === 0 ? 1 : -1) * 0.08);
    banners.add(banner);
  }
  stand.add(banners);
  return stand;
}

function createArenaEndcap(
  side: number,
  distance: number,
  depth: number,
  materials: StylizedMaterialPolicy,
): THREE.Group {
  const endcap = new THREE.Group();
  endcap.name = side < 0 ? 'Arena-Endcap-West' : 'Arena-Endcap-East';
  const wallMaterial = materials.scenic(ART_DIRECTION.palette.limestoneShadow);
  const stoneMaterial = materials.scenic(ART_DIRECTION.palette.limestone);
  const shadowMaterial = materials.scenic(ART_DIRECTION.palette.arenaShadow, {
    side: THREE.DoubleSide,
  });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 15, depth), wallMaterial);
  wall.position.set(side * distance, 7.5, 0);
  endcap.add(wall);

  const archGeometry = createArchOpeningGeometry(5.6, 7.5);
  for (let index = 0; index < 5; index += 1) {
    const arch = new THREE.Mesh(archGeometry, shadowMaterial);
    arch.position.set(
      side * (distance - side * 5.06),
      0.8,
      -depth / 2 + 8 + index * ((depth - 16) / 4),
    );
    arch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    endcap.add(arch);
  }

  const pediment = new THREE.Mesh(new THREE.BoxGeometry(13, 3, depth + 4), stoneMaterial);
  pediment.position.set(side * distance, 16.5, 0);
  endcap.add(pediment);
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(10, 5, 4),
    materials.scenic(ART_DIRECTION.palette.terracotta),
  );
  crown.rotation.y = Math.PI / 4;
  crown.position.set(side * distance, 20.5, 0);
  endcap.add(crown);
  return endcap;
}

function createArchOpeningGeometry(width: number, height: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(-width / 2, height * 0.52);
  shape.quadraticCurveTo(-width / 2, height, 0, height);
  shape.quadraticCurveTo(width / 2, height, width / 2, height * 0.52);
  shape.lineTo(width / 2, 0);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function offsetLoop(
  points: readonly { x: number; z: number }[],
  offset: number,
): { x: number; z: number }[] {
  return points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length] ?? point;
    const next = points[(index + 1) % points.length] ?? point;
    const tangentLength = Math.max(Math.hypot(next.x - previous.x, next.z - previous.z), 1e-6);
    return {
      x: point.x - ((next.z - previous.z) / tangentLength) * offset,
      z: point.z + ((next.x - previous.x) / tangentLength) * offset,
    };
  });
}

function createRibbonGeometry(
  points: readonly { x: number; z: number }[],
  halfWidth: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  points.forEach((start, index) => {
    const end = points[(index + 1) % points.length];
    if (!end) return;
    const length = Math.max(Math.hypot(end.x - start.x, end.z - start.z), 1e-6);
    const nx = -(end.z - start.z) / length;
    const nz = (end.x - start.x) / length;
    const ls = [start.x + nx * halfWidth, 0, start.z + nz * halfWidth];
    const rs = [start.x - nx * halfWidth, 0, start.z - nz * halfWidth];
    const le = [end.x + nx * halfWidth, 0, end.z + nz * halfWidth];
    const re = [end.x - nx * halfWidth, 0, end.z - nz * halfWidth];
    positions.push(...ls, ...rs, ...re, ...ls, ...re, ...le);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createLoopRail(
  points: readonly { x: number; z: number }[],
  material: THREE.Material,
): THREE.Mesh {
  const geometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      points.map((point) => new THREE.Vector3(point.x, 0.12, point.z)),
      true,
    ),
    64,
    0.14,
    5,
    true,
  );
  return new THREE.Mesh(geometry, material);
}
