import * as THREE from 'three';
import {
  ENTRY_SPUR_ANGLE,
  LOOP_LENGTH,
  LOOP_RADIUS,
  TRAIL_WIDTH,
  distanceToTrail,
  sampleStreamBasin,
  sampleTerrainHeight,
} from './LoopPath.ts';
import { createRng, type ForestTextures } from './Textures.ts';

export interface TrailQualityHandles {
  leavesMesh: THREE.InstancedMesh;
  maxLeavesCount: number;
}

/** Builds a rounded beveled organic flagstone geometry centered on XZ with bottom at y=0 and top ~y=0.055. */
function createFlagstoneGeometry(): THREE.BufferGeometry {
  const sides = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Ring 0: bottom skirt (y = -0.025, r = 1.04)
  // Ring 1: mid bevel shoulder (y = 0.032, r = 0.96)
  // Ring 2: top rounded crown rim (y = 0.050, r = 0.72)
  // Center top vertex (y = 0.056)
  const rings: ReadonlyArray<{ y: number; r: number }> = [
    { y: -0.025, r: 1.05 },
    { y: 0.030, r: 0.97 },
    { y: 0.049, r: 0.72 },
  ];

  // Slight deterministic organic non-circular silhouette
  const radiiScale = [1.04, 0.96, 1.02, 0.92, 0.98, 1.05, 0.95, 0.99, 0.93, 1.01];

  for (let ringIdx = 0; ringIdx < rings.length; ringIdx++) {
    const { y, r } = rings[ringIdx];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rad = r * radiiScale[i];
      const vx = Math.cos(a) * rad;
      const vz = Math.sin(a) * rad;
      positions.push(vx, y, vz);
      uvs.push(vx * 0.45 + 0.5, vz * 0.45 + 0.5);
    }
  }

  // Top center vertex
  const centerIdx = rings.length * sides;
  positions.push(0, 0.056, 0);
  uvs.push(0.5, 0.5);

  // Connect rings
  for (let r = 0; r < rings.length - 1; r++) {
    const baseA = r * sides;
    const baseB = (r + 1) * sides;
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      indices.push(baseA + i, baseB + i, baseA + next);
      indices.push(baseA + next, baseB + i, baseB + next);
    }
  }

  // Cap top
  const topRing = (rings.length - 1) * sides;
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    indices.push(topRing + i, centerIdx, topRing + next);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Tiny curled fallen autumn leaf geometry for trail crevices. */
function createFallenLeafGeometry(): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(0.16, 0.11, 2, 1);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, (x * x * 1.4) + Math.abs(z) * 0.14);
  }
  geom.computeVertexNormals();
  return geom;
}

function createTerrainMesh(textures: ForestTextures): THREE.Mesh {
  const size = 104;
  const segments = 128;
  const geom = new THREE.PlaneGeometry(size, size, segments, segments);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  const sunnyMeadow = new THREE.Color(0xa6c85a);
  const richForest = new THREE.Color(0x5d8239);
  const shadedMoss = new THREE.Color(0x47682c);
  const dirtVerge = new THREE.Color(0x785e3e);
  const wetRiverbed = new THREE.Color(0x2a4042);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleTerrainHeight(x, z);
    pos.setY(i, y);

    const r = Math.hypot(x, z);
    const trailDist = distanceToTrail(x, z);
    const streamInf = sampleStreamBasin(x, z);
    const oakDist = Math.hypot(x - 1.2, z - 0.4);

    // Base biome blend: bright sunlit clearing -> deep forest outer rim
    const outerFactor = Math.min(1, Math.max(0, (r - 11.5) / 18));
    c.copy(sunnyMeadow).lerp(richForest, outerFactor * 0.78);

    // Deep lush mossy shade immediately under central oak trunk & far canopy
    const oakShade = Math.max(0, 1 - oakDist / 5.4);
    c.lerp(shadedMoss, oakShade * 0.42 + Math.max(0, (r - 24) / 22) * 0.35);

    // Subtle organic warm sunlit noise pockets
    const sunPatch = Math.sin(x * 0.22 + 0.8) * Math.cos(z * 0.19 - 0.4) * 0.5 + 0.5;
    c.offsetHSL(0, 0.03 * (sunPatch - 0.5), 0.045 * (sunPatch - 0.5));

    // Warm loamy earth transition under and beside the stone trail
    const dirtFactor = Math.max(0, 1 - Math.max(0, trailDist - TRAIL_WIDTH * 0.42) / 0.85);
    c.lerp(dirtVerge, dirtFactor * 0.85);

    // Wet dark pebble riverbed inside the stream channel
    if (streamInf > 0.02) {
      c.lerp(wetRiverbed, Math.min(1, streamInf * 1.15));
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.meadowMap,
    normalMap: textures.meadowNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'ForestTerrain';
  mesh.receiveShadow = true;
  return mesh;
}

function createTrailDirtBed(textures: ForestTextures): THREE.Group {
  const group = new THREE.Group();
  group.name = 'TrailDirtBed';

  const mat = new THREE.MeshStandardMaterial({
    map: textures.trailDirtMap,
    roughness: 0.96,
    metalness: 0.0,
  });

  // Circular loop dirt ribbon with organic edge modulation
  const segments = 160;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const halfW = TRAIL_WIDTH * 0.54;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = t * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const wobbleIn = Math.sin(a * 7 + 0.5) * 0.09 + Math.cos(a * 13) * 0.05;
    const wobbleOut = Math.cos(a * 9 - 0.3) * 0.1 + Math.sin(a * 15) * 0.05;

    const rIn = LOOP_RADIUS - halfW + wobbleIn;
    const rOut = LOOP_RADIUS + halfW + wobbleOut;

    positions.push(rIn * cosA, 0.011, rIn * sinA);
    positions.push(rOut * cosA, 0.011, rOut * sinA);
    uvs.push(t * 24, 0, t * 24, 1);

    if (i < segments) {
      const j = i * 2;
      indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }

  const loopGeom = new THREE.BufferGeometry();
  loopGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  loopGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  loopGeom.setIndex(indices);
  loopGeom.computeVertexNormals();
  const loopMesh = new THREE.Mesh(loopGeom, mat);
  loopMesh.receiveShadow = true;
  group.add(loopMesh);

  // Foreground entry spur bed matching ref 01 Y-junction apron
  const spurLen = 8.4;
  const spurGeom = new THREE.PlaneGeometry(TRAIL_WIDTH * 1.32, spurLen, 6, 16);
  spurGeom.rotateX(-Math.PI / 2);
  // Flare subtly wider near foreground camera like ref 01
  const sp = spurGeom.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const zLocal = sp.getZ(i); // -spurLen/2 .. +spurLen/2
    const flare = 1 + Math.max(0, zLocal / spurLen + 0.5) * 0.42;
    sp.setX(i, sp.getX(i) * flare);
  }
  spurGeom.computeVertexNormals();
  const spurMesh = new THREE.Mesh(spurGeom, mat);
  const cosE = Math.cos(ENTRY_SPUR_ANGLE);
  const sinE = Math.sin(ENTRY_SPUR_ANGLE);
  const midR = LOOP_RADIUS + spurLen * 0.46;
  spurMesh.position.set(cosE * midR, 0.01, sinE * midR);
  spurMesh.rotation.y = Math.atan2(cosE, sinE);
  spurMesh.receiveShadow = true;
  group.add(spurMesh);

  return group;
}

export function createTerrainAndTrail(textures: ForestTextures): {
  group: THREE.Group;
  quality: TrailQualityHandles;
} {
  const group = new THREE.Group();
  group.name = 'TerrainAndTrail';
  const rng = createRng(4207);

  group.add(createTerrainMesh(textures));
  group.add(createTrailDirtBed(textures));

  // Build individual 3D flagstones via InstancedMesh along the full loop + ref-01 spur + cottage steps
  const stoneGeom = createFlagstoneGeometry();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.flagstoneMap,
    normalMap: textures.flagstoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.84,
    metalness: 0.03,
  });

  interface StoneTransform {
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    rx: number;
    rz: number;
    tint: THREE.Color;
  }

  const stones: StoneTransform[] = [];
  const palette = [
    new THREE.Color(0x9a9183), // warm weathered limestone
    new THREE.Color(0x888178), // slate grey
    new THREE.Color(0xa89b86), // sunlit buff sandstone
    new THREE.Color(0x7c786e), // cool shadow cobble
    new THREE.Color(0x938d7c), // faint moss-tinted stone
  ];

  const pickTint = () => {
    const base = palette[Math.floor(rng() * palette.length)].clone();
    base.offsetHSL((rng() - 0.5) * 0.02, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.09);
    return base;
  };

  // 1) Circular loop: 5 staggered concentric flagstone lanes
  const lanes = [-1.06, -0.54, 0.0, 0.54, 1.06];
  for (let laneIdx = 0; laneIdx < lanes.length; laneIdx++) {
    const radialOffset = lanes[laneIdx];
    const laneR = LOOP_RADIUS + radialOffset;
    const isOuterEdge = laneIdx === 0 || laneIdx === lanes.length - 1;
    const circumference = 2 * Math.PI * laneR;
    const stepArc = isOuterEdge ? 0.56 : 0.62;
    const count = Math.round(circumference / stepArc);
    const phase = (laneIdx % 2) * 0.5;

    for (let i = 0; i < count; i++) {
      // Leave tiny natural occasional gaps on very outer edges so grass/moss kisses the stones
      if (isOuterEdge && rng() < 0.08) continue;

      const a = ((i + phase + (rng() - 0.5) * 0.22) / count) * Math.PI * 2;
      const rJitter = (rng() - 0.5) * 0.14;
      const r = laneR + rJitter;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      const sx = (isOuterEdge ? 0.21 : 0.25) + rng() * 0.11;
      const sz = (isOuterEdge ? 0.22 : 0.27) + rng() * 0.12;
      const sy = 0.65 + rng() * 0.42;

      stones.push({
        x,
        y: 0.004 + (rng() - 0.5) * 0.008,
        z,
        sx,
        sy,
        sz,
        ry: -a + (rng() - 0.5) * 0.55,
        rx: (rng() - 0.5) * 0.035,
        rz: (rng() - 0.5) * 0.035,
        tint: pickTint(),
      });
    }
  }

  // 2) Ref-01 foreground cobblestone spur apron (larger dramatic rounded flagstones matching ref 01 foreground)
  const cosE = Math.cos(ENTRY_SPUR_ANGLE);
  const sinE = Math.sin(ENTRY_SPUR_ANGLE);
  const perpX = -sinE;
  const perpZ = cosE;
  for (let row = 0; row < 14; row++) {
    const distOut = LOOP_RADIUS + 1.05 + row * 0.56;
    const rowHalfW = 1.35 + (row / 14) * 0.85;
    const cols = Math.max(4, Math.round((rowHalfW * 2) / 0.58));
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5 + (row % 2 ? 0.2 : -0.2) + (rng() - 0.5) * 0.22) / cols;
      const lateral = (u - 0.5) * rowHalfW * 2;
      const x = cosE * distOut + perpX * lateral;
      const z = sinE * distOut + perpZ * lateral;
      // Big handsome stepping stones toward bottom foreground
      const sizeBoost = 1 + (row / 14) * 0.35;
      stones.push({
        x,
        y: 0.006 + (rng() - 0.5) * 0.008,
        z,
        sx: (0.26 + rng() * 0.12) * sizeBoost,
        sy: 0.85 + rng() * 0.35,
        sz: (0.24 + rng() * 0.11) * sizeBoost,
        ry: ENTRY_SPUR_ANGLE + (rng() - 0.5) * 0.7,
        rx: (rng() - 0.5) * 0.03,
        rz: (rng() - 0.5) * 0.03,
        tint: pickTint(),
      });
    }
  }

  // 3) Cottage garden entry flagstone walkway connecting the fence gateway (r=13.5, angle~79 deg) to porch steps
  const gateAngle = (79 * Math.PI) / 180;
  const gCos = Math.cos(gateAngle);
  const gSin = Math.sin(gateAngle);
  for (let s = 0; s < 14; s++) {
    const t = s / 13;
    const r = 13.3 + t * 1.8;
    const lateral = ((s % 2) * 2 - 1) * (0.22 + rng() * 0.18);
    const x = gCos * r - gSin * lateral;
    const z = gSin * r + gCos * lateral;
    const h = sampleTerrainHeight(x, z);
    stones.push({
      x,
      y: h + 0.012,
      z,
      sx: 0.28 + rng() * 0.09,
      sy: 0.9,
      sz: 0.26 + rng() * 0.09,
      ry: rng() * Math.PI,
      rx: 0,
      rz: 0,
      tint: pickTint(),
    });
  }

  const stoneInst = new THREE.InstancedMesh(stoneGeom, stoneMat, stones.length);
  stoneInst.name = 'Cobblestones';
  stoneInst.receiveShadow = true;
  stoneInst.castShadow = false; // Flagstones lie nearly flush; skipping castShadow saves huge shadow-map cost

  const dummy = new THREE.Object3D();
  for (let i = 0; i < stones.length; i++) {
    const s = stones[i];
    dummy.position.set(s.x, s.y, s.z);
    dummy.rotation.set(s.rx, s.ry, s.rz);
    dummy.scale.set(s.sx, s.sy, s.sz);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(i, dummy.matrix);
    stoneInst.setColorAt(i, s.tint);
  }
  stoneInst.instanceMatrix.needsUpdate = true;
  if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  group.add(stoneInst);

  // 4) Scattered fallen autumn oak leaves in cobblestone crevices (alpha-cutout oak leaf silhouette!)
  const maxLeavesCount = 460;
  const leafGeom = createFallenLeafGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.fallenLeafMap,
    color: 0xffffff,
    alphaTest: 0.42,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const leavesMesh = new THREE.InstancedMesh(leafGeom, leafMat, maxLeavesCount);
  leavesMesh.name = 'FallenLeaves';
  leavesMesh.receiveShadow = true;

  const leafPalette = [
    new THREE.Color(0xffe0b2),
    new THREE.Color(0xf0b982),
    new THREE.Color(0xffe8a0),
    new THREE.Color(0xdba06e),
    new THREE.Color(0xf5cf88),
  ];

  for (let i = 0; i < maxLeavesCount; i++) {
    let x: number;
    let z: number;
    if (i < 340) {
      const a = rng() * Math.PI * 2;
      const r = LOOP_RADIUS + (rng() - 0.5) * (TRAIL_WIDTH * 1.15);
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
    } else {
      // Extra rich cluster on ref-01 foreground cobblestone spur
      const distOut = LOOP_RADIUS + 0.5 + rng() * 7.8;
      const lat = (rng() - 0.5) * 3.4;
      x = cosE * distOut + perpX * lat;
      z = sinE * distOut + perpZ * lat;
    }
    const y = Math.max(0.036, sampleTerrainHeight(x, z) + 0.036);
    dummy.position.set(x, y, z);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    const sc = 0.65 + rng() * 0.85;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    leavesMesh.setMatrixAt(i, dummy.matrix);
    leavesMesh.setColorAt(i, leafPalette[Math.floor(rng() * leafPalette.length)]);
  }
  leavesMesh.instanceMatrix.needsUpdate = true;
  if (leavesMesh.instanceColor) leavesMesh.instanceColor.needsUpdate = true;
  group.add(leavesMesh);

  return {
    group,
    quality: {
      leavesMesh,
      maxLeavesCount,
    },
  };
}
