import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  LOOP_RADIUS,
  TRAIL_WIDTH,
  distanceToTrail,
  sampleStreamBasin,
  sampleTerrainHeight,
} from './LoopPath.ts';
import { createRng, type ForestTextures } from './Textures.ts';

export interface VegetationHandle {
  group: THREE.Group;
  update(elapsed: number): void;
  setQualityPreset(preset: 'recommended' | 'high'): void;
  setDetailScale(detailScale: number): void;
}

/** 7 slender, arching opaque tapered grass blades forming an organic meadow tuft anchored at y=0 (no alphaTest). */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cRoot = new THREE.Color(0x2d4e18);
  const cMidLow = new THREE.Color(0x5c8c2a);
  const cMidHigh = new THREE.Color(0x8db636);
  const cTip = new THREE.Color(0xc2d850);
  const temp = new THREE.Color();

  // Deterministic multi-blade meadow clump: [offsetX, offsetZ, yaw, height, baseWidth, archOut, tintShift]
  const blades: ReadonlyArray<[number, number, number, number, number, number, number]> = [
    [0.0, 0.0, 0.2, 0.5, 0.052, 0.14, 0.04],
    [0.075, 0.045, 1.15, 0.44, 0.048, 0.17, -0.04],
    [-0.08, 0.055, 2.25, 0.46, 0.05, 0.16, 0.02],
    [0.04, -0.085, 3.35, 0.41, 0.046, 0.15, -0.03],
    [-0.065, -0.07, 4.42, 0.48, 0.05, 0.18, 0.05],
    [0.115, -0.015, 5.38, 0.34, 0.044, 0.14, -0.05],
    [-0.11, -0.005, 0.78, 0.36, 0.045, 0.15, 0.01],
  ];

  const tRows = [0.0, 0.35, 0.72, 1.0];
  const wScale = [1.0, 0.76, 0.38, 0.0];
  const rowCols = [cRoot, cMidLow, cMidHigh, cTip];

  for (const [ox, oz, yaw, h, bw, arch, shift] of blades) {
    const positions: number[] = [];
    const normals: number[] = [];
    const vertexColors: number[] = [];
    const indices: number[] = [];

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    // 3 paired width rows + 1 sharp pointed tip vertex (7 verts, 5 tris per slender blade)
    for (let row = 0; row < 3; row++) {
      const t = tRows[row];
      const y = h * t - t * t * arch * 0.22;
      const forward = t * t * arch;
      const halfW = bw * wScale[row] * 0.5;
      temp.copy(rowCols[row]).offsetHSL(shift * 0.12, 0, shift * 0.45);

      for (const side of [-1, 1]) {
        const lx = halfW * side;
        const lz = forward;
        positions.push(ox + lx * cosY + lz * sinY, y, oz - lx * sinY + lz * cosY);
        normals.push(sinY * 0.25, 0.96, cosY * 0.25);
        vertexColors.push(temp.r, temp.g, temp.b);
      }
    }

    // Pointed blade apex (vertex index 6)
    const tipY = h - arch * 0.22;
    const tipZ = arch;
    temp.copy(rowCols[3]).offsetHSL(shift * 0.12, 0, shift * 0.45);
    positions.push(ox + tipZ * sinY, tipY, oz + tipZ * cosY);
    normals.push(sinY * 0.32, 0.94, cosY * 0.32);
    vertexColors.push(temp.r, temp.g, temp.b);

    // Two quads + final pointed triangle
    indices.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);

    const bladeGeom = new THREE.BufferGeometry();
    bladeGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    bladeGeom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    bladeGeom.setAttribute('color', new THREE.Float32BufferAttribute(vertexColors, 3));
    bladeGeom.setIndex(indices);
    parts.push(bladeGeom);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Multi-frond 3D botanical fern rosette (7 arching pinnate fronds radiating from crown). */
function createFernRosetteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 7;

  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const len = 0.78 + (i % 3) * 0.14;
    const width = 0.38;
    const geom = new THREE.PlaneGeometry(width, len, 2, 5);
    const pos = geom.attributes.position;

    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      const yOrig = pos.getY(v) + len * 0.5; // 0 at crown .. len at tip
      const t = yOrig / len;
      // Graceful outward fountain arch
      const reach = t * len * 0.96;
      const archY = Math.sin(t * Math.PI * 0.78) * (0.34 + (i % 2) * 0.09) + 0.04;
      // Gentle V-fold across frond width
      const vCup = Math.abs(x) * 0.16;
      pos.setXYZ(v, x, archY + vCup, reach);
    }

    geom.rotateY(angle);
    geom.computeVertexNormals();
    parts.push(geom);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Helper to paint solid vertex colors onto a BufferGeometry before merging. */
function colorizeGeometry(geom: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const col = new THREE.Color(hex);
  const count = geom.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geom;
}

/** Ensures geometry is non-indexed and has consistent attributes (position, normal, color) for merging. */
function prepForColorMerge(geom: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return colorizeGeometry(g, hex);
}

/** Sculpted 3D daisy or golden buttercup cluster (3 blooms per clump on delicate stems). */
function createWildflowerClumpGeometry(petalHex: number, centerHex: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blooms: ReadonlyArray<[number, number, number, number]> = [
    [0, 0.24, 0, 1.0],
    [0.09, 0.19, 0.06, 0.85],
    [-0.08, 0.21, -0.05, 0.9],
  ];

  for (const [bx, by, bz, sc] of blooms) {
    // Stem
    const stem = new THREE.CylinderGeometry(0.006, 0.008, by, 4);
    stem.translate(bx, by * 0.5, bz);
    parts.push(prepForColorMerge(stem, 0x3f6e22));
    stem.dispose();

    // Radiating petals (8 crisp tilted petals)
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      const petal = new THREE.CircleGeometry(0.032 * sc, 4);
      petal.scale(1.55, 0.62, 1);
      petal.rotateX(-Math.PI / 2 + 0.18);
      petal.rotateY(a);
      petal.translate(bx + Math.cos(a) * 0.038 * sc, by + 0.004, bz - Math.sin(a) * 0.038 * sc);
      parts.push(prepForColorMerge(petal, petalHex));
      petal.dispose();
    }

    // Golden pollen center button
    // Tiny pollen centers read as dots at gameplay scale; a low-poly solid preserves that silhouette.
    const disc = new THREE.SphereGeometry(0.024 * sc, 4, 3);
    disc.scale(1, 0.55, 1);
    disc.translate(bx, by + 0.008, bz);
    parts.push(prepForColorMerge(disc, centerHex));
    disc.dispose();
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Iconic tall violet-purple lupine flower spire cluster built from crossed painted botanical alpha cards. */
function createLupineSpireGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 3 staggered botanical spires per clump: [offsetX, offsetZ, height, width, tiltX, tiltZ, baseYaw]
  const spires: ReadonlyArray<[number, number, number, number, number, number, number]> = [
    [0, 0, 0.88, 0.36, 0.03, -0.02, 0.15],
    [0.12, 0.07, 0.72, 0.30, -0.06, 0.08, 1.25],
    [-0.10, 0.05, 0.66, 0.28, 0.05, -0.07, 2.45],
  ];

  for (const [sx, sz, h, w, tiltX, tiltZ, baseYaw] of spires) {
    for (let cross = 0; cross < 2; cross++) {
      const card = new THREE.PlaneGeometry(w, h, 1, 1);
      // Anchor card bottom at y=0
      card.translate(0, h * 0.5, 0);
      card.rotateY(baseYaw + cross * Math.PI * 0.5);
      card.rotateX(tiltX);
      card.rotateZ(tiltZ);
      card.translate(sx, 0, sz);

      // Soft upward-biased normals so painterly blossom florets shade smoothly from all angles
      const norms = card.attributes.normal;
      for (let v = 0; v < norms.count; v++) {
        const nx = norms.getX(v);
        const nz = norms.getZ(v);
        const len = Math.hypot(nx * 0.35, 0.92, nz * 0.35) || 1;
        norms.setXYZ(v, (nx * 0.35) / len, 0.92 / len, (nz * 0.35) / len);
      }
      parts.push(card);
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Lush painterly rose bush built from overlapping multi-angled botanical alpha cards (replaces chunky blobs). */
function createPinkRoseBushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rng = createRng(8844);

  const cardSpots: ReadonlyArray<[number, number, number, number]> = [
    [0, 0.52, 0, 1.15],
    [0.34, 0.42, 0.22, 0.92],
    [-0.36, 0.44, 0.18, 0.95],
    [0.16, 0.40, -0.34, 0.9],
    [-0.24, 0.38, -0.28, 0.88],
    [0.04, 0.72, 0.06, 0.86],
    [0.44, 0.32, -0.1, 0.78],
    [-0.42, 0.34, -0.08, 0.8],
  ];

  for (const [cx, cy, cz, sc] of cardSpots) {
    for (let cross = 0; cross < 2; cross++) {
      const plane = new THREE.PlaneGeometry(sc, sc);
      plane.rotateX((rng() - 0.5) * 0.55);
      plane.rotateY(rng() * Math.PI + cross * Math.PI * 0.5);
      plane.rotateZ((rng() - 0.5) * 0.45);
      plane.translate(cx, cy, cz);
      // Soft upward-outward normal for painterly sunlit shading
      const norm = plane.attributes.normal;
      for (let i = 0; i < norm.count; i++) {
        const vx = plane.attributes.position.getX(i);
        const vy = plane.attributes.position.getY(i);
        const vz = plane.attributes.position.getZ(i);
        const len = Math.hypot(vx, vy + 0.4, vz) || 1;
        norm.setXYZ(i, vx / len, (vy + 0.4) / len, vz / len);
      }
      parts.push(plane);
    }
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Soft volumetric woodland shrub bank used to fill the distant forest floor between trunks. */
function createWoodlandShrubGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rng = createRng(6161);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const plane = new THREE.PlaneGeometry(2.4, 1.9);
    plane.rotateY(a + (rng() - 0.5) * 0.4);
    plane.rotateX((rng() - 0.5) * 0.35);
    plane.translate(Math.cos(a) * 0.55, 0.85 + rng() * 0.25, Math.sin(a) * 0.55);
    const norm = plane.attributes.normal;
    for (let v = 0; v < norm.count; v++) norm.setXYZ(v, 0, 1, 0);
    parts.push(plane);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Creates red-and-white spotted Amanita toadstool cap + stem geometries. */
function createToadstoolGeometries(): { cap: THREE.BufferGeometry; stem: THREE.BufferGeometry } {
  // Curved domed crimson cap with clean spherical UVs
  const cap = new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  cap.scale(1.1, 0.72, 1.1);
  cap.translate(0, 0.24, 0);

  // Cream-white tapered stalk with slight bulb base
  const stem = new THREE.CylinderGeometry(0.042, 0.068, 0.28, 8);
  stem.translate(0, 0.13, 0);

  return { cap, stem };
}

function addWindShader(mat: THREE.MeshStandardMaterial, timeUniform: { value: number }, swayAmp: number): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        wp = modelMatrix * wp;
        float hMask = clamp(position.y * 2.2, 0.0, 1.0);
        float wave = sin(uTime * 2.1 + wp.x * 0.85 + wp.z * 0.72);
        transformed.x += wave * ${swayAmp.toFixed(4)} * hMask;
        transformed.z += cos(uTime * 1.7 + wp.z * 0.9) * ${(swayAmp * 0.75).toFixed(4)} * hMask;`
      );
  };
  mat.customProgramCacheKey = () => `forest-wind-${swayAmp.toFixed(3)}`;
}

export function createVegetation(textures: ForestTextures): VegetationHandle {
  const group = new THREE.Group();
  group.name = 'ForestVegetation';
  const rng = createRng(5150);
  const timeUniform = { value: 0 };
  const dummy = new THREE.Object3D();

  /** Strict exclusion mask covering all three stream pools + cascade ledges + immediate wet shore. */
  const isInsideStreamWater = (x: number, z: number): boolean => {
    if (sampleStreamBasin(x, z) > 0.012) return true;
    // Exact padded footprints of mainPool, midPool, and upperPool
    const mainD = Math.hypot((x - -3.65) / 3.9, (z - 6.08) / 2.55);
    if (mainD < 1.0) return true;
    const midD = Math.hypot((x - 0.28) / 1.95, (z - 5.22) / 1.65);
    if (midD < 1.0) return true;
    const upD = Math.hypot((x - 2.45) / 1.75, (z - 3.8) / 1.55);
    return upD < 1.0;
  };

  const isValidFloraPos = (x: number, z: number, minTrailClearance = TRAIL_WIDTH * 0.53): boolean => {
    if (distanceToTrail(x, z) < minTrailClearance) return false;
    if (isInsideStreamWater(x, z)) return false;
    // Keep camera-facing sightline in front of the glade stream & waterfall clear of tall grass
    if (x > -8.6 && x < 1.2 && z > 2.4 && z < 8.4) return false;
    // Keep clear of cottage building footprint
    if (Math.hypot(x - 3.2, z - 16.2) < 3.85) return false;
    // Keep clear of central oak solid trunk core
    if (Math.hypot(x - 1.2, z - 0.4) < 1.55) return false;
    return true;
  };

  // =========================================================================
  // 1) LUSH MEADOW GRASS TUFTS (InstancedMesh, wind-animated)
  // =========================================================================
  const maxGrass = 2400;
  const grassGeom = createGrassTuftGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  addWindShader(grassMat, timeUniform, 0.048);

  const grassInst = new THREE.InstancedMesh(grassGeom, grassMat, maxGrass);
  grassInst.name = 'MeadowGrassTufts';
  grassInst.castShadow = false;
  grassInst.receiveShadow = false;

  const grassTint = new THREE.Color();
  let grassCount = 0;

  // 1a) Dense lush trail borders hugging both edges of the cobblestones (650 tufts)
  for (let i = 0; i < 680 && grassCount < maxGrass; i++) {
    const a = rng() * Math.PI * 2;
    const side = i % 2 === 0 ? -1 : 1;
    const r = LOOP_RADIUS + side * (TRAIL_WIDTH * 0.54 + 0.15 + rng() * 1.4);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isValidFloraPos(x, z, TRAIL_WIDTH * 0.50)) continue;
    const y = sampleTerrainHeight(x, z) - 0.02;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = 0.72 + rng() * 0.62;
    dummy.scale.set(sc, sc * (0.8 + rng() * 0.45), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(grassCount, dummy.matrix);
    grassTint.setHSL(0.24 + (rng() - 0.5) * 0.045, 0.48 + rng() * 0.16, 0.44 + rng() * 0.14);
    grassInst.setColorAt(grassCount, grassTint);
    grassCount++;
  }

  // 1b) Central glade sunny meadow & outer woodland carpet
  for (let attempt = 0; attempt < 4200 && grassCount < maxGrass; attempt++) {
    const inner = rng() < 0.48;
    const a = rng() * Math.PI * 2;
    const r = inner ? 1.8 + Math.sqrt(rng()) * 8.9 : 13.6 + Math.pow(rng(), 0.75) * 14.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isValidFloraPos(x, z)) continue;

    const y = sampleTerrainHeight(x, z) - 0.02;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sc = (inner ? 0.78 : 0.92) + rng() * 0.68;
    dummy.scale.set(sc, sc * (0.75 + rng() * 0.55), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(grassCount, dummy.matrix);

    const sunBoost = inner ? 0.08 : 0.0;
    grassTint.setHSL(0.235 + (rng() - 0.5) * 0.05, 0.46 + rng() * 0.18, 0.38 + sunBoost + rng() * 0.14);
    grassInst.setColorAt(grassCount, grassTint);
    grassCount++;
  }
  grassInst.count = grassCount;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // =========================================================================
  // 2) ARCHING BOTANICAL FERNS (InstancedMesh, wind-animated)
  // =========================================================================
  const fernGeom = createFernRosetteGeometry();
  const fernMat = new THREE.MeshStandardMaterial({
    map: textures.fernMap,
    alphaTest: 0.38,
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  addWindShader(fernMat, timeUniform, 0.036);

  const fernSpots: Array<[number, number, number]> = [
    // Iconic ref-01 foreground-left & foreground-right large lush ferns!
    [-15.9, -6.2, 1.45],
    [-14.6, -7.8, 1.25],
    [-15.8, -1.6, 1.55],
    [-14.3, -1.8, 1.28],
    [-16.4, -0.4, 1.38],
    // Iconic ref-02 spawn right-foreground & left-edge ferns!
    [9.6, 0.8, 1.42],
    [9.4, 2.2, 1.18],
    [14.2, 0.2, 1.15],
    [15.0, 3.4, 1.25],
    // Central glade boulders & oak roots
    [-5.9, 0.4, 1.12],
    [-4.3, -0.3, 1.05],
    [-3.7, -3.7, 1.18],
    [-5.1, -5.2, 1.08],
    [-1.2, 1.5, 1.15],
    [3.2, -1.5, 1.1],
    [2.8, 1.6, 1.05],
    // Dry grassy banks framing the stream (strictly outside water perimeter!)
    [-1.8, 3.0, 1.08],
    [-3.6, 3.1, 1.02],
    [-7.6, 4.9, 1.15],
    [-7.4, 7.1, 1.08],
    [-4.6, 8.85, 1.1],
    [-1.8, 8.65, 1.06],
    [1.1, 7.2, 1.04],
    // Near lantern post & overhanging oak
    [-12.2, -8.8, 1.22],
    [-10.6, -9.2, 1.1],
  ];

  // Scatter additional ferns organically around forest edge and boulders (never inside stream!)
  for (let i = 0; i < 120; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() < 0.35 ? 2.5 + rng() * 7.8 : 13.8 + rng() * 11.0;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!isValidFloraPos(x, z, TRAIL_WIDTH * 0.56)) continue;
    fernSpots.push([x, z, 0.72 + rng() * 0.58]);
  }

  const fernInst = new THREE.InstancedMesh(fernGeom, fernMat, fernSpots.length);
  fernInst.name = 'BotanicalFerns';
  fernInst.castShadow = false;
  fernInst.receiveShadow = false;
  for (let i = 0; i < fernSpots.length; i++) {
    const [fx, fz, sc] = fernSpots[i];
    dummy.position.set(fx, sampleTerrainHeight(fx, fz) - 0.01, fz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    fernInst.setMatrixAt(i, dummy.matrix);
    fernInst.setColorAt(i, new THREE.Color().setHSL(0.24 + (rng() - 0.5) * 0.03, 0.55, 0.48 + rng() * 0.14));
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  group.add(fernInst);

  // =========================================================================
  // 3) WHITE DAISIES & GOLDEN-YELLOW WILDFLOWERS (InstancedMeshes)
  // =========================================================================
  const flowerMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  addWindShader(flowerMat, timeUniform, 0.028);

  const daisyGeom = createWildflowerClumpGeometry(0xfdfcf5, 0xf2b718);
  const yellowGeom = createWildflowerClumpGeometry(0xffcb24, 0xd47812);

  const buildFlowerField = (
    name: string,
    geom: THREE.BufferGeometry,
    heroClusters: ReadonlyArray<[number, number, number]>,
    scatterCount: number
  ) => {
    const pts: Array<[number, number, number]> = [];
    for (const [cx, cz, cnt] of heroClusters) {
      for (let i = 0; i < cnt; i++) {
        const a = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * 1.35;
        const x = cx + Math.cos(a) * rad;
        const z = cz + Math.sin(a) * rad;
        if (distanceToTrail(x, z) < TRAIL_WIDTH * 0.49) continue;
        if (isInsideStreamWater(x, z)) continue;
        pts.push([x, z, 0.78 + rng() * 0.55]);
      }
    }
    for (let i = 0; i < scatterCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() < 0.62 ? 2.4 + Math.sqrt(rng()) * 8.1 : 13.5 + rng() * 7.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!isValidFloraPos(x, z)) continue;
      pts.push([x, z, 0.72 + rng() * 0.52]);
    }
    const inst = new THREE.InstancedMesh(geom, flowerMat, pts.length);
    inst.name = name;
    inst.castShadow = false;
    inst.receiveShadow = false;
    for (let i = 0; i < pts.length; i++) {
      const [fx, fz, sc] = pts[i];
      dummy.position.set(fx, sampleTerrainHeight(fx, fz) - 0.01, fz);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
    return inst;
  };

  // Hero white daisy clusters matching ref 01 (bottom-left boulder, center glade, stream shore) & ref 02 (spawn left/right!)
  const daisyInst = buildFlowerField(
    'WhiteDaisies',
    daisyGeom,
    [
      [-14.2, -5.8, 22], // ref-01 bottom-left beside mushroom boulder
      [-6.8, -1.8, 24], // ref-01 front-center glade lawn
      [-6.0, -4.2, 18], // ref-01 left-center glade lawn
      [-4.6, 9.15, 16], // ref-01 dry grassy bank beyond stream shore (outside water!)
      [13.9, 0.6, 22], // ref-02 spawn bottom-left boulder daisies
      [9.9, 1.4, 18], // ref-02 spawn bottom-right daisies
      [7.2, 11.4, 14], // cottage fence meadow
    ],
    220
  );

  // Hero golden-yellow wildflower clusters matching ref 01 (bottom-right ferns, left verge) & ref 02
  const yellowInst = buildFlowerField(
    'GoldenWildflowers',
    yellowGeom,
    [
      [-14.4, -2.3, 24], // ref-01 bottom-right beside ferns & purple lupines!
      [-13.8, -6.4, 14], // ref-01 bottom-left mixed with daisies
      [-7.4, 0.2, 18], // ref-01 sunny front meadow edge
      [14.0, 2.5, 18], // ref-02 spawn left golden wildflowers
      [9.6, 2.8, 16], // ref-02 spawn right edge
      [5.5, 13.8, 14], // cottage yard sunny patch
    ],
    180
  );

  // =========================================================================
  // 4) TALL PURPLE LUPINE SPIRES (Painterly alpha-tested botanical spires!)
  // =========================================================================
  const lupineGeom = createLupineSpireGeometry();
  const lupineMat = new THREE.MeshStandardMaterial({
    map: textures.lupineMap,
    alphaTest: 0.42,
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  addWindShader(lupineMat, timeUniform, 0.032);

  const lupineSpots: Array<[number, number, number]> = [];
  const lupineClusters: ReadonlyArray<[number, number, number]> = [
    [-12.2, -7.8, 11], // ref-01 left side right beside wooden lantern post!
    [-14.8, -1.9, 12], // ref-01 foreground-right beside yellow flowers & ferns!
    [-4.8, 1.5, 10], // ref-01 central glade right between boulder and stream!
    [-2.4, 2.8, 8], // ref-01 dry grassy bank above stream cascade!
    [14.5, 3.8, 10], // ref-02 spawn left edge lupines!
    [14.2, 7.2, 9], // ref-02 spawn mid-left lupines!
    [10.2, 6.2, 7], // inner clearing right of spawn
    [-6.2, -7.2, 8], // far-left glade accent
    [5.8, -5.8, 8], // back glade accent
  ];
  for (const [cx, cz, cnt] of lupineClusters) {
    for (let i = 0; i < cnt; i++) {
      const a = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * 1.1;
      const x = cx + Math.cos(a) * rad;
      const z = cz + Math.sin(a) * rad;
      if (distanceToTrail(x, z) < TRAIL_WIDTH * 0.51) continue;
      if (isInsideStreamWater(x, z)) continue;
      lupineSpots.push([x, z, 0.82 + rng() * 0.48]);
    }
  }
  const lupineInst = new THREE.InstancedMesh(lupineGeom, lupineMat, lupineSpots.length);
  lupineInst.name = 'PurpleLupines';
  lupineInst.castShadow = false;
  lupineInst.receiveShadow = false;
  for (let i = 0; i < lupineSpots.length; i++) {
    const [lx, lz, sc] = lupineSpots[i];
    dummy.position.set(lx, sampleTerrainHeight(lx, lz) - 0.01, lz);
    dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    lupineInst.setMatrixAt(i, dummy.matrix);
  }
  lupineInst.instanceMatrix.needsUpdate = true;
  group.add(lupineInst);

  // =========================================================================
  // 5) PINK ROSE / HYDRANGEA SHRUBS (Painterly alpha-textured garden roses!)
  // =========================================================================
  const roseGeom = createPinkRoseBushGeometry();
  const roseMat = new THREE.MeshStandardMaterial({
    map: textures.roseBushMap,
    alphaTest: 0.36,
    roughness: 0.76,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  addWindShader(roseMat, timeUniform, 0.022);

  const roseLocations: ReadonlyArray<[number, number, number]> = [
    // Lush pink rose bushes flanking the blue-roofed cottage & fence (iconic in BOTH ref 01 & 02!)
    [6.6, 13.6, 1.28],
    [7.8, 12.6, 1.05],
    [5.6, 14.5, 1.12],
    [0.2, 14.9, 1.25],
    [-1.4, 14.4, 1.32],
    [-2.8, 13.9, 1.08],
    [-4.2, 13.4, 1.18],
    [6.8, 16.4, 1.15],
    [-0.5, 17.6, 1.1],
    // Iconic pink rose bush on far-left edge of central clearing behind boulder (visible in ref 01!)
    [-1.8, -5.8, 1.22],
    [-0.9, -6.5, 0.96],
    // Additional charming rose accents around the woodland perimeter
    [-10.4, -10.4, 1.05],
    [13.4, 9.2, 1.08],
    [14.6, -3.6, 1.02],
    [4.4, -14.2, 1.12],
    [-14.2, 4.2, 1.1],
  ];

  const roseInst = new THREE.InstancedMesh(roseGeom, roseMat, roseLocations.length);
  roseInst.name = 'PinkRoseBushes';
  roseInst.castShadow = false;
  roseInst.receiveShadow = false;
  for (let i = 0; i < roseLocations.length; i++) {
    const [rx, rz, sc] = roseLocations[i];
    dummy.position.set(rx, sampleTerrainHeight(rx, rz) - 0.04, rz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.85 + rng() * 0.25), sc);
    dummy.updateMatrix();
    roseInst.setMatrixAt(i, dummy.matrix);
  }
  roseInst.instanceMatrix.needsUpdate = true;
  group.add(roseInst);

  // =========================================================================
  // 6) RED-AND-WHITE SPOTTED TOADSTOOL MUSHROOMS (Iconic Amanita muscaria!)
  // =========================================================================
  const { cap: capGeom, stem: stemGeom } = createToadstoolGeometries();
  const capMat = new THREE.MeshStandardMaterial({
    map: textures.toadstoolMap,
    roughness: 0.48,
    metalness: 0.04,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0xeae0c8,
    roughness: 0.85,
  });

  const mushroomSpecs: ReadonlyArray<[number, number, number, number]> = [
    // Ref-01 Iconic Foreground-Left Toadstool Pair clearly visible right beside the mossy boulder!
    [-14.78, -5.92, 1.48, 0.12],
    [-14.48, -5.68, 1.04, -0.14],
    [-15.18, -6.28, 0.88, 0.08],
    // Ref-02 Spawn-Left Toadstool Cluster beside left mossy boulder & tree roots!
    [15.25, 4.45, 1.25, 0.1],
    [15.55, 4.72, 0.86, -0.12],
    [14.65, 2.25, 0.78, 0.05],
    // Central oak mossy roots & glade accents
    [-0.85, -1.65, 1.05, -0.08],
    [-1.12, -1.42, 0.74, 0.14],
    [2.85, -1.85, 0.92, 0.09],
    [-4.85, -1.95, 0.85, -0.06],
    [-11.85, -7.25, 0.95, 0.1],
    [9.45, 11.95, 0.82, -0.1],
  ];

  const capInst = new THREE.InstancedMesh(capGeom, capMat, mushroomSpecs.length);
  const stemInst = new THREE.InstancedMesh(stemGeom, stemMat, mushroomSpecs.length);
  capInst.name = 'ToadstoolCaps';
  stemInst.name = 'ToadstoolStems';
  capInst.castShadow = false;
  capInst.receiveShadow = false;
  stemInst.castShadow = false;
  stemInst.receiveShadow = false;

  for (let i = 0; i < mushroomSpecs.length; i++) {
    const [mx, mz, sc, tilt] = mushroomSpecs[i];
    dummy.position.set(mx, sampleTerrainHeight(mx, mz) - 0.01, mz);
    dummy.rotation.set(tilt, rng() * Math.PI * 2, tilt * 0.6);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);
    stemInst.setMatrixAt(i, dummy.matrix);
  }
  capInst.instanceMatrix.needsUpdate = true;
  stemInst.instanceMatrix.needsUpdate = true;
  group.add(capInst, stemInst);

  // =========================================================================
  // 7) DISTANT WOODLAND UNDERSTORY SHRUB BANKS (2 dense rings + +Z horizon wall!)
  // =========================================================================
  const shrubGeom = createWoodlandShrubGeometry();
  const shrubMat = new THREE.MeshStandardMaterial({
    map: textures.oakLeafMap,
    alphaTest: 0.38,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const shrubSpots: Array<[number, number, number, number]> = [];

  // Ring A: mid-forest lush undergrowth belt (r = 19..28 m)
  for (let i = 0; i < 82; i++) {
    const a = (i / 82) * Math.PI * 2 + (rng() - 0.5) * 0.06;
    const r = 19.5 + rng() * 8.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x - -20.4, z - -5.45) < 5.6) continue;
    if (Math.hypot(x - 3.2, z - 16.2) < 5.8) continue;
    if (distanceToTrail(x, z) < 3.5) continue;
    shrubSpots.push([x, z, 1.0 + rng() * 0.85, 0.95 + rng() * 0.55]);
  }

  // Ring B: taller outer woodland hedge bank (r = 28..42 m) sealing the distant horizon completely!
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2 + (rng() - 0.5) * 0.05;
    const r = 28.5 + rng() * 13.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    shrubSpots.push([x, z, 1.55 + rng() * 1.1, 1.55 + rng() * 0.95]);
  }

  // Extra dense green hillside shrubbery specifically behind gameplay02 (+Z sector, x: 4..28, z: 20..38)
  for (let i = 0; i < 24; i++) {
    const x = 4.5 + rng() * 23.5;
    const z = 20.5 + rng() * 17.5;
    if (Math.hypot(x - 3.2, z - 16.2) < 5.8) continue;
    shrubSpots.push([x, z, 1.45 + rng() * 1.0, 1.45 + rng() * 0.9]);
  }

  const shrubCells: Array<{ mesh: THREE.InstancedMesh; count: number }> = [];
  const shrubBuckets = new Map<string, Array<[number, number, number, number]>>();
  for (const spot of shrubSpots) {
    const key = `${Math.floor(spot[0] / 24)}:${Math.floor(spot[1] / 24)}`;
    const bucket = shrubBuckets.get(key) ?? [];
    bucket.push(spot);
    shrubBuckets.set(key, bucket);
  }
  for (const [key, spots] of shrubBuckets) {
    const shrubInst = new THREE.InstancedMesh(shrubGeom, shrubMat, spots.length);
    shrubInst.name = `WoodlandUnderstoryShrubs_${key}`;
    shrubInst.castShadow = false;
    shrubInst.receiveShadow = false;
    shrubCells.push({ mesh: shrubInst, count: spots.length });
    for (let i = 0; i < spots.length; i++) {
      const [sx, sz, scXZ, scY] = spots[i];
      dummy.position.set(sx, sampleTerrainHeight(sx, sz) - 0.18, sz);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(scXZ * 1.35, scY, scXZ * 1.35);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(i, dummy.matrix);
      shrubInst.setColorAt(i, new THREE.Color().setHSL(0.265 + (rng() - 0.5) * 0.025, 0.36, 0.21 + rng() * 0.07));
    }
    shrubInst.instanceMatrix.needsUpdate = true;
    if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;
    shrubInst.computeBoundingSphere();
    group.add(shrubInst);
  }

  const maxDaisy = daisyInst.count;
  const maxYellow = yellowInst.count;
  let detailScale = 1;
  let qualityPreset: 'recommended' | 'high' = 'recommended';

  const applyDetailScale = (): void => {
    const quality = qualityPreset === 'high' ? 1 : 0.62;
    const flowerQuality = qualityPreset === 'high' ? 1 : 0.78;
    grassInst.count = Math.round(grassCount * quality * detailScale);
    fernInst.count = Math.round(fernSpots.length * detailScale);
    daisyInst.count = Math.round(maxDaisy * flowerQuality * detailScale);
    yellowInst.count = Math.round(maxYellow * flowerQuality * detailScale);
    lupineInst.count = Math.round(lupineSpots.length * detailScale);
    roseInst.count = Math.round(roseLocations.length * detailScale);
    // Mushroom casters stay stable so adaptive detail changes never invalidate the static shadow bake.
    capInst.count = stemInst.count = mushroomSpecs.length;
    for (const { mesh, count } of shrubCells) mesh.count = Math.round(count * detailScale);
  };

  return {
    group,
    update(elapsed: number) {
      timeUniform.value = elapsed;
    },
    setQualityPreset(preset: 'recommended' | 'high') {
      qualityPreset = preset;
      applyDetailScale();
    },
    setDetailScale(value) {
      detailScale = THREE.MathUtils.clamp(Number.isFinite(value) ? value : 1, 0.45, 1);
      applyDetailScale();
    },
  };
}
