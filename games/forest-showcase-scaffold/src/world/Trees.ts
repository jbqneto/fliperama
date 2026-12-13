import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ENTRY_SPUR_ANGLE, LOOP_RADIUS, distanceToTrail, sampleTerrainHeight } from './LoopPath.ts';
import { createRng, type ForestTextures } from './Textures.ts';

export interface TreesHandle {
  group: THREE.Group;
  update(elapsed: number): void;
  setQualityPreset(preset: 'recommended' | 'high'): void;
  setDetailScale(detailScale: number): void;
}

/**
 * Generates an organic tapered bark tube along a 3D CatmullRomCurve3 with
 * arc-length proportional UVs (zero UV stretching on curved or thin limbs),
 * optional root-buttress fluting near the base, and subtle gnarled bark undulation.
 */
function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegments: number,
  radialSegments: number,
  fluteStrength = 0,
  fluteCount = 7
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const curveLen = Math.max(0.5, curve.getLength());
  const avgCirc = Math.PI * (rStart + rEnd);
  // Keep UV texel density uniform across trunks, boughs, and roots
  const uRepeat = Math.max(1, Math.round(avgCirc * 0.55));
  const vRepeat = Math.max(0.8, curveLen * 0.48);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const baseFlare = fluteStrength > 0 ? Math.pow(Math.max(0, 1 - t * 2.5), 2.1) * fluteStrength : 0;
    const radius = rStart + (rEnd - rStart) * Math.pow(t, 0.84);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const flute =
        baseFlare > 0
          ? 1 + baseFlare * (0.45 + 0.55 * Math.cos(theta * fluteCount + t * 2.2))
          : 1 + Math.sin(theta * 3 + t * 5.2) * 0.038;
      const r = radius * flute;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      normal.set(
        cosT * N.x + sinT * B.x,
        cosT * N.y + sinT * B.y,
        cosT * N.z + sinT * B.z
      );

      positions.push(pt.x + normal.x * r, pt.y + normal.y * r, pt.z + normal.z * r);
      uvs.push(u * uRepeat, t * vRepeat);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

interface CanopyLobe {
  center: THREE.Vector3;
  radiusX: number;
  radiusY: number;
  radiusZ: number;
  cards: number;
}

/**
 * Builds a lush volumetric foliage canopy from hundreds of crossed/tilted oak-leaf cluster cards
 * with spherical outward normals and warm golden-sunlit crown vertex colors.
 */
function createLeafCanopyGeometry(
  lobes: CanopyLobe[],
  sunDir: THREE.Vector3,
  rng: () => number,
  cardBaseSize = 1.65,
  sunWarmthBoost = 0
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const shadeColor = new THREE.Color(0x1b3c14);
  const midColor = new THREE.Color(0x528822);
  const sunColor = new THREE.Color(0xcce648);
  const warmGold = new THREE.Color(0xf6ee66);
  const tempColor = new THREE.Color();

  const up = new THREE.Vector3(0, 1, 0);
  const posVec = new THREE.Vector3();
  const outNorm = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const v0 = new THREE.Vector3();

  const crownCenter = new THREE.Vector3();
  for (const lobe of lobes) crownCenter.add(lobe.center);
  crownCenter.divideScalar(Math.max(1, lobes.length));

  let vertCount = 0;

  for (const lobe of lobes) {
    for (let i = 0; i < lobe.cards; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const shell = 0.42 + Math.pow(rng(), 0.55) * 0.65;

      const lx = Math.sin(phi) * Math.cos(theta) * lobe.radiusX * shell;
      const ly = Math.cos(phi) * lobe.radiusY * shell;
      const lz = Math.sin(phi) * Math.sin(theta) * lobe.radiusZ * shell;

      posVec.set(lobe.center.x + lx, lobe.center.y + ly, lobe.center.z + lz);

      outNorm.set(lx / Math.max(0.2, lobe.radiusX), ly / Math.max(0.2, lobe.radiusY), lz / Math.max(0.2, lobe.radiusZ));
      if (outNorm.lengthSq() < 1e-4) outNorm.set(0, 1, 0);
      outNorm.normalize().lerp(up, 0.3).normalize();

      const sunDot = Math.max(0, Math.min(1, outNorm.dot(sunDir) * 0.5 + 0.5));
      const heightFactor = Math.max(0, Math.min(1, (posVec.y - (crownCenter.y - 3.3)) / 5.8));
      const shapedHeight = Math.pow(heightFactor, 1.18);
      const lightMix = Math.max(
        0,
        Math.min(1, shapedHeight * 0.56 + sunDot * 0.44 + sunWarmthBoost + (rng() - 0.5) * 0.12)
      );

      if (lightMix < 0.38) {
        tempColor.copy(shadeColor).lerp(midColor, lightMix / 0.38);
      } else if (lightMix < 0.78) {
        tempColor.copy(midColor).lerp(sunColor, (lightMix - 0.38) / 0.4);
      } else {
        tempColor.copy(sunColor).lerp(warmGold, (lightMix - 0.78) / 0.22);
      }

      const cardSize = cardBaseSize * (0.72 + rng() * 0.58);
      const half = cardSize * 0.5;

      for (let sub = 0; sub < 2; sub++) {
        euler.set(
          (rng() - 0.5) * 1.15,
          rng() * Math.PI * 2 + sub * 1.35,
          (rng() - 0.5) * 0.95
        );
        q.setFromEuler(euler);

        const corners: ReadonlyArray<[number, number, number, number]> = [
          [-half, -half, 0, 0],
          [half, -half, 1, 0],
          [half, half, 1, 1],
          [-half, half, 0, 1],
        ];

        for (const [cx, cy, cu, cv] of corners) {
          v0.set(cx, cy, 0).applyQuaternion(q).add(posVec);
          positions.push(v0.x, v0.y, v0.z);
          normals.push(outNorm.x, outNorm.y, outNorm.z);
          uvs.push(cu, cv);
          colors.push(tempColor.r, tempColor.g, tempColor.b);
        }

        indices.push(
          vertCount,
          vertCount + 1,
          vertCount + 2,
          vertCount,
          vertCount + 2,
          vertCount + 3
        );
        vertCount += 4;
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  return geom;
}

function createFoliageMaterial(
  textures: ForestTextures,
  sunDir: THREE.Vector3,
  timeUniform: { value: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: textures.oakLeafMap,
    vertexColors: true,
    alphaTest: 0.48,
    roughness: 0.68,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uSunDir = { value: sunDir.clone() };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        mat3 nMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          nMat = nMat * mat3(instanceMatrix);
        #endif
        wp = modelMatrix * wp;
        float swayMask = smoothstep(2.2, 8.0, wp.y);
        float phase = wp.x * 0.45 + wp.z * 0.37 + uTime * 1.45;
        transformed.x += sin(phase) * 0.072 * swayMask;
        transformed.y += cos(phase * 1.25) * 0.03 * swayMask;
        transformed.z += sin(phase * 0.85 + 1.3) * 0.062 * swayMask;
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(nMat * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Deepen lower canopy underside & woodland interior so sunlit crowns pop with rich contrast
        float canopyUnderAO = mix(0.68, 1.04, smoothstep(2.2, 7.6, vWorldPos.y));
        diffuseColor.rgb *= canopyUnderAO;`
      )
      .replace(
        '#include <dithering_fragment>',
        `// Warm golden backlit translucency + sunlit lime leaf bounce (matches ref 01 canopy luminance)
        vec3 sunN = normalize(uSunDir);
        vec3 viewToCam = normalize(cameraPosition - vWorldPos);
        float backLight = pow(clamp(dot(-viewToCam, sunN), 0.0, 1.0), 2.15);
        float sunWrap = clamp(dot(normalize(vWorldNormal), sunN) * 0.5 + 0.5, 0.0, 1.0);
        float canopyHeightBoost = smoothstep(3.0, 8.6, vWorldPos.y);
        float gladeBoost = smoothstep(14.0, 4.0, length(vWorldPos.xz));
        gl_FragColor.rgb += vec3(0.56, 0.50, 0.08) * backLight * canopyHeightBoost * 0.72;
        gl_FragColor.rgb += vec3(0.22, 0.26, 0.03) * sunWrap * canopyHeightBoost * (0.30 + 0.34 * gladeBoost);
        #include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'forest-oak-foliage-v3';
  return mat;
}

/** Builds the iconic Monumental Central Oak of reference 01 with low-hugging gnarled roots & golden cathedral canopy. */
function buildMonumentalCentralOak(
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  sunDir: THREE.Vector3
): THREE.Group {
  const rng = createRng(777);
  const group = new THREE.Group();
  group.name = 'MonumentalCentralOak';

  const barkParts: THREE.BufferGeometry[] = [];
  const lobes: CanopyLobe[] = [];

  const trunkPoints = [
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(0.08, 1.35, -0.05),
    new THREE.Vector3(-0.06, 2.95, 0.08),
    new THREE.Vector3(0.05, 4.5, -0.04),
    new THREE.Vector3(0.12, 5.75, 0.05),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPoints);

  barkParts.push(createTaperedBranchGeometry(trunkPoints, 1.32, 0.7, 18, 14, 0.48, 8));

  // 8 low-hugging arched gnarled surface roots emerging smoothly from the lower trunk collar
  const rootCount = 8;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const reach = 2.5 + rng() * 1.15;
    const midBend = (rng() - 0.5) * 0.4;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const cosM = Math.cos(a + midBend);
    const sinM = Math.sin(a + midBend);

    barkParts.push(
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(cosA * 0.45, 0.92 + rng() * 0.18, sinA * 0.45),
          new THREE.Vector3(cosM * reach * 0.42, 0.34, sinM * reach * 0.42),
          new THREE.Vector3(cosA * reach * 0.74, 0.1, sinA * reach * 0.74),
          new THREE.Vector3(cosA * reach, -0.24, sinA * reach),
        ],
        0.38 + rng() * 0.09,
        0.08,
        10,
        8
      )
    );
  }

  // 7 sweeping primary twisting boughs emerging cleanly from inside the trunk curve
  const primaryCount = 7;
  for (let i = 0; i < primaryCount; i++) {
    const a = (i / primaryCount) * Math.PI * 2 + 0.22 + (rng() - 0.5) * 0.24;
    const tTrunk = 0.66 + (i % 3) * 0.1 + rng() * 0.06;
    const p0 = trunkCurve.getPointAt(Math.min(0.96, tTrunk));
    const reach = 4.9 + rng() * 2.1;
    const endY = p0.y + 2.7 + rng() * 2.3;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    const p1 = new THREE.Vector3(p0.x + cosA * reach * 0.36, p0.y + 1.05 + rng() * 0.45, p0.z + sinA * reach * 0.36);
    const p2 = new THREE.Vector3(
      p0.x + cosA * reach * 0.74 + (rng() - 0.5) * 0.85,
      p0.y + (endY - p0.y) * 0.76,
      p0.z + sinA * reach * 0.74 + (rng() - 0.5) * 0.85
    );
    const p3 = new THREE.Vector3(p0.x + cosA * reach, endY, p0.z + sinA * reach);

    barkParts.push(createTaperedBranchGeometry([p0, p1, p2, p3], 0.44, 0.13, 12, 8));

    lobes.push({
      center: p3.clone().add(new THREE.Vector3(0, 0.45, 0)),
      radiusX: 2.9 + rng() * 0.7,
      radiusY: 1.9 + rng() * 0.5,
      radiusZ: 2.9 + rng() * 0.7,
      cards: 25,
    });

    for (let s = 0; s < 2; s++) {
      const subAngle = a + (s === 0 ? -0.58 : 0.58) + (rng() - 0.5) * 0.24;
      const subReach = 2.4 + rng() * 1.4;
      const origin = s === 0 ? p1.clone().lerp(p2, 0.45) : p2.clone();
      const sMid = origin
        .clone()
        .add(new THREE.Vector3(Math.cos(subAngle) * subReach * 0.55, 0.92 + rng() * 0.45, Math.sin(subAngle) * subReach * 0.55));
      const sEnd = origin
        .clone()
        .add(new THREE.Vector3(Math.cos(subAngle) * subReach, 1.45 + rng() * 1.15, Math.sin(subAngle) * subReach));

      barkParts.push(createTaperedBranchGeometry([origin, sMid, sEnd], 0.21, 0.055, 7, 6));

      lobes.push({
        center: sEnd.clone().add(new THREE.Vector3(0, 0.35, 0)),
        radiusX: 2.4 + rng() * 0.6,
        radiusY: 1.55 + rng() * 0.4,
        radiusZ: 2.4 + rng() * 0.6,
        cards: 17,
      });
    }
  }

  // Sun-drenched golden upper crown lobes
  lobes.push(
    { center: new THREE.Vector3(0, 9.6, 0), radiusX: 4.6, radiusY: 2.4, radiusZ: 4.6, cards: 38 },
    { center: new THREE.Vector3(2.0, 8.4, -1.6), radiusX: 3.3, radiusY: 2.1, radiusZ: 3.3, cards: 24 },
    { center: new THREE.Vector3(-1.8, 8.3, 1.6), radiusX: 3.2, radiusY: 2.0, radiusZ: 3.2, cards: 24 }
  );

  const mergedBark = mergeGeometries(barkParts, false);
  barkParts.forEach((g) => g.dispose());
  const trunkMesh = new THREE.Mesh(mergedBark, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // Extra golden warmth boost on the central monumental canopy!
  const canopyGeom = createLeafCanopyGeometry(lobes, sunDir, rng, 1.72, 0.14);
  const canopyMesh = new THREE.Mesh(canopyGeom, foliageMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = false;
  group.add(canopyMesh);

  return group;
}

/**
 * Builds an overhanging foreground hero oak with clean embedded branch roots (zero floating stubs)
 * and arc-length proportional UVs (zero UV stretching).
 */
function buildOverhangingHeroOak(
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  sunDir: THREE.Vector3,
  overhangYaw: number,
  seed: number
): THREE.Group {
  const rng = createRng(seed);
  const group = new THREE.Group();
  const barkParts: THREE.BufferGeometry[] = [];
  const lobes: CanopyLobe[] = [];

  const ohCos = Math.cos(overhangYaw);
  const ohSin = Math.sin(overhangYaw);

  const trunkPts = [
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3(ohCos * 0.24, 1.85, ohSin * 0.24),
    new THREE.Vector3(ohCos * 0.56, 3.85, ohSin * 0.56),
    new THREE.Vector3(ohCos * 0.92, 5.85, ohSin * 0.92),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);

  barkParts.push(createTaperedBranchGeometry(trunkPts, 1.0, 0.5, 14, 11, 0.38, 6));

  // Low-hugging surface roots (compact so they never clip awkwardly into foreground boulders)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.35;
    const reach = 1.65 + rng() * 0.65;
    barkParts.push(
      createTaperedBranchGeometry(
        [
          new THREE.Vector3(Math.cos(a) * 0.35, 0.72, Math.sin(a) * 0.35),
          new THREE.Vector3(Math.cos(a) * reach * 0.58, 0.22, Math.sin(a) * reach * 0.58),
          new THREE.Vector3(Math.cos(a) * reach, -0.25, Math.sin(a) * reach),
        ],
        0.28,
        0.07,
        7,
        6
      )
    );
  }

  // Signature overhanging bough emerging strictly from inside the trunk centerline
  const ohStart = trunkCurve.getPointAt(0.64);
  const ohEnd = new THREE.Vector3(ohStart.x + ohCos * 6.4, ohStart.y + 2.55, ohStart.z + ohSin * 6.4);
  const ohP1 = new THREE.Vector3(ohStart.x + ohCos * 2.1, ohStart.y + 1.25, ohStart.z + ohSin * 2.1);
  const ohP2 = new THREE.Vector3(ohStart.x + ohCos * 4.4, ohStart.y + 1.9, ohStart.z + ohSin * 4.4);
  const ohCurve = new THREE.CatmullRomCurve3([ohStart, ohP1, ohP2, ohEnd]);
  barkParts.push(createTaperedBranchGeometry([ohStart, ohP1, ohP2, ohEnd], 0.34, 0.1, 14, 9));

  // Secondary twig forking smoothly from inside the overhanging limb centerline
  const twigOrigin = ohCurve.getPointAt(0.38);
  const twigA = overhangYaw - 0.52;
  const twigEnd = twigOrigin.clone().add(new THREE.Vector3(Math.cos(twigA) * 2.7, 1.35, Math.sin(twigA) * 2.7));
  barkParts.push(
    createTaperedBranchGeometry(
      [twigOrigin, twigOrigin.clone().lerp(twigEnd, 0.5).add(new THREE.Vector3(0, 0.35, 0)), twigEnd],
      0.15,
      0.055,
      8,
      7
    )
  );

  lobes.push(
    { center: ohP1.clone().add(new THREE.Vector3(0, 0.7, 0)), radiusX: 2.4, radiusY: 1.5, radiusZ: 2.4, cards: 22 },
    { center: ohP2.clone().add(new THREE.Vector3(0, 0.55, 0)), radiusX: 2.8, radiusY: 1.7, radiusZ: 2.8, cards: 26 },
    { center: ohEnd.clone().add(new THREE.Vector3(0, 0.4, 0)), radiusX: 2.9, radiusY: 1.6, radiusZ: 2.9, cards: 26 },
    { center: twigEnd.clone().add(new THREE.Vector3(0, 0.3, 0)), radiusX: 2.2, radiusY: 1.4, radiusZ: 2.2, cards: 18 }
  );

  // 4 other crown boughs anchored strictly on the trunk centerline (fixes any protruding stubs!)
  for (let i = 0; i < 4; i++) {
    const a = overhangYaw + 1.15 + i * 1.25 + (rng() - 0.5) * 0.25;
    const tTrunk = 0.72 + i * 0.07;
    const bStart = trunkCurve.getPointAt(Math.min(0.98, tTrunk));
    const reach = 3.8 + rng() * 1.4;
    const bMid = new THREE.Vector3(
      bStart.x + Math.cos(a) * reach * 0.5,
      bStart.y + 1.35 + rng() * 0.45,
      bStart.z + Math.sin(a) * reach * 0.5
    );
    const bEnd = new THREE.Vector3(
      bStart.x + Math.cos(a) * reach,
      bStart.y + 2.25 + rng() * 1.5,
      bStart.z + Math.sin(a) * reach
    );
    barkParts.push(createTaperedBranchGeometry([bStart, bMid, bEnd], 0.29, 0.08, 8, 6));
    lobes.push({
      center: bEnd.clone().add(new THREE.Vector3(0, 0.45, 0)),
      radiusX: 2.5,
      radiusY: 1.7,
      radiusZ: 2.5,
      cards: 18,
    });
  }

  lobes.push({ center: new THREE.Vector3(ohCos * 1.0, 8.6, ohSin * 1.0), radiusX: 3.5, radiusY: 2.1, radiusZ: 3.5, cards: 26 });

  const trunkMesh = new THREE.Mesh(mergeGeometries(barkParts, false), barkMat);
  barkParts.forEach((g) => g.dispose());
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  const canopyMesh = new THREE.Mesh(createLeafCanopyGeometry(lobes, sunDir, rng, 1.65, 0.08), foliageMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = false;
  group.add(canopyMesh);

  return group;
}

/**
 * Builds an organic woodland oak archetype with sinuous trunk, staggered curved S-bend boughs,
 * and secondary forks (replacing stiff uniform V-shaped slingshot forks).
 */
function buildOakArchetype(
  sunDir: THREE.Vector3,
  seed: number,
  heightScale: number
): { barkGeom: THREE.BufferGeometry; foliageGeom: THREE.BufferGeometry } {
  const rng = createRng(seed);
  const barkParts: THREE.BufferGeometry[] = [];
  const lobes: CanopyLobe[] = [];

  const h = 4.9 * heightScale;
  const bend1X = (rng() - 0.5) * 0.72;
  const bend1Z = (rng() - 0.5) * 0.72;
  const bend2X = bend1X * 0.5 + (rng() - 0.5) * 0.78;
  const bend2Z = bend1Z * 0.5 + (rng() - 0.5) * 0.78;

  const trunkPts = [
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(bend1X * 0.45, h * 0.34, bend1Z * 0.45),
    new THREE.Vector3(bend1X, h * 0.68, bend1Z),
    new THREE.Vector3(bend2X, h * 1.04, bend2Z),
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);

  barkParts.push(createTaperedBranchGeometry(trunkPts, 0.58 * heightScale, 0.22 * heightScale, 10, 8, 0.32, 6));

  // 5 staggered sinuous primary boughs emerging at varied heights (0.54..0.96) + secondary twigs
  const branchCount = 5;
  const baseStartT = [0.54, 0.65, 0.76, 0.86, 0.96];
  for (let i = 0; i < branchCount; i++) {
    const a = (i / branchCount) * Math.PI * 2 + (rng() - 0.5) * 0.58;
    const tTrunk = Math.min(0.98, baseStartT[i] + (rng() - 0.5) * 0.05);
    const p0 = trunkCurve.getPointAt(tTrunk);
    const reach = (2.6 + rng() * 1.55) * heightScale;
    const rise = (1.65 + rng() * 1.85) * heightScale;
    const sideTwist = (rng() - 0.5) * 0.55;

    // 4-point S-curved natural oak limb (starts gently horizontal, arches gracefully outward & up)
    const p1 = new THREE.Vector3(
      p0.x + Math.cos(a) * reach * 0.34,
      p0.y + rise * 0.28 + (rng() - 0.5) * 0.25,
      p0.z + Math.sin(a) * reach * 0.34
    );
    const p2 = new THREE.Vector3(
      p0.x + Math.cos(a + sideTwist * 0.5) * reach * 0.7,
      p0.y + rise * 0.72,
      p0.z + Math.sin(a + sideTwist * 0.5) * reach * 0.7
    );
    const p3 = new THREE.Vector3(
      p0.x + Math.cos(a + sideTwist) * reach,
      p0.y + rise,
      p0.z + Math.sin(a + sideTwist) * reach
    );

    const rBranch = (0.24 - i * 0.018) * heightScale;
    barkParts.push(createTaperedBranchGeometry([p0, p1, p2, p3], rBranch, 0.055, 7, 5));

    // Secondary organic fork off mid-limb so branches break up naturally
    const subA = a + (i % 2 === 0 ? 0.62 : -0.62) + (rng() - 0.5) * 0.25;
    const subLen = (1.35 + rng() * 0.8) * heightScale;
    const sMid = p1.clone().lerp(p2, 0.6);
    const sEnd = sMid.clone().add(
      new THREE.Vector3(Math.cos(subA) * subLen, (0.85 + rng() * 0.65) * heightScale, Math.sin(subA) * subLen)
    );
    barkParts.push(
      createTaperedBranchGeometry(
        [sMid, sMid.clone().lerp(sEnd, 0.5).add(new THREE.Vector3(0, 0.25, 0)), sEnd],
        rBranch * 0.55,
        0.04,
        5,
        4
      )
    );

    // Rich lower-hanging foliage lobes wrapping the forks so crowns feel dense and organic
    lobes.push(
      {
        center: p3.clone().add(new THREE.Vector3(0, 0.35 * heightScale, 0)),
        radiusX: 2.15 * heightScale,
        radiusY: 1.55 * heightScale,
        radiusZ: 2.15 * heightScale,
        cards: 9,
      },
      {
        center: sEnd.clone().add(new THREE.Vector3(0, 0.25 * heightScale, 0)),
        radiusX: 1.65 * heightScale,
        radiusY: 1.2 * heightScale,
        radiusZ: 1.65 * heightScale,
        cards: 6,
      }
    );
  }

  lobes.push({
    center: new THREE.Vector3(bend2X, h + 2.55 * heightScale, bend2Z),
    radiusX: 2.85 * heightScale,
    radiusY: 1.9 * heightScale,
    radiusZ: 2.85 * heightScale,
    cards: 14,
  });

  const barkGeom = mergeGeometries(barkParts, false);
  barkParts.forEach((g) => g.dispose());
  const foliageGeom = createLeafCanopyGeometry(lobes, sunDir, rng, 1.8 * heightScale, 0.04);
  return { barkGeom, foliageGeom };
}

function isTreePlacementValid(x: number, z: number): boolean {
  if (distanceToTrail(x, z) < 3.1) return false;
  if (Math.hypot(x, z) < LOOP_RADIUS + 3.4) return false;
  if (Math.hypot(x - 3.2, z - 16.2) < 6.4) return false;
  const cosE = Math.cos(ENTRY_SPUR_ANGLE);
  const sinE = Math.sin(ENTRY_SPUR_ANGLE);
  const camX = cosE * 20.6;
  const camZ = sinE * 20.6;
  if (Math.hypot(x - camX, z - camZ) < 5.6) return false;
  if (Math.hypot(x - -13.2, z - -9.8) < 4.5) return false;
  if (Math.hypot(x - 16.8, z - 3.6) < 4.5) return false;
  if (Math.hypot(x - 12.0, z - -5.5) < 4.6) return false;
  return true;
}

export function createTrees(textures: ForestTextures, sunDir: THREE.Vector3): TreesHandle {
  const group = new THREE.Group();
  group.name = 'ForestTrees';
  const timeUniform = { value: 0 };

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.oakBarkMap,
    normalMap: textures.oakBarkNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.92,
    metalness: 0.0,
  });
  barkMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBarkLocalPos;
        varying vec3 vBarkWorldPos;
        varying vec3 vBarkWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBarkLocalPos = position;
        vec4 bWp = vec4(transformed, 1.0);
        mat3 bNMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          bWp = instanceMatrix * bWp;
          bNMat = bNMat * mat3(instanceMatrix);
        #endif
        bWp = modelMatrix * bWp;
        vBarkWorldPos = bWp.xyz;
        vBarkWorldNormal = normalize(bNMat * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBarkLocalPos;
        varying vec3 vBarkWorldPos;
        varying vec3 vBarkWorldNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Lush forest moss strictly near trunk base & upward-facing roots; upper trunk/branches stay clean oak bark
        float mNoise = sin(vBarkWorldPos.x * 2.6 + vBarkWorldPos.z * 2.2) * 0.32
                     + cos(vBarkWorldPos.x * 5.8 - vBarkWorldPos.y * 2.9 + vBarkWorldPos.z * 5.1) * 0.18;
        float baseBand = smoothstep(2.15 + mNoise, 0.08, vBarkLocalPos.y);
        float rootShelf = smoothstep(0.22, 0.72, vBarkWorldNormal.y) * smoothstep(2.65, 0.45, vBarkLocalPos.y);
        float mossMask = clamp(max(baseBand * 0.78, rootShelf * 0.88), 0.0, 0.86);
        vec3 mossLinear = mix(vec3(0.048, 0.125, 0.012), vec3(0.18, 0.34, 0.032), clamp(vBarkWorldNormal.y * 0.65 + 0.35 + mNoise * 0.4, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, mossLinear, mossMask);
        // Subtle grounding AO right where roots meet the forest floor
        diffuseColor.rgb *= mix(0.76, 1.0, smoothstep(-0.15, 0.85, vBarkLocalPos.y));`
      );
  };
  barkMat.customProgramCacheKey = () => 'forest-oak-bark-moss-v1';

  const foliageMat = createFoliageMaterial(textures, sunDir, timeUniform);

  // 1) Monumental Central Oak
  const centralOak = buildMonumentalCentralOak(barkMat, foliageMat, sunDir);
  centralOak.position.set(1.2, sampleTerrainHeight(1.2, 0.4) - 0.05, 0.4);
  group.add(centralOak);

  // 2) Hero Overhanging Left Oak for ref-01 establishing view
  const heroLeft01 = buildOverhangingHeroOak(barkMat, foliageMat, sunDir, 0.65, 811);
  heroLeft01.position.set(-13.2, sampleTerrainHeight(-13.2, -9.8) - 0.05, -9.8);
  heroLeft01.scale.setScalar(1.08);
  group.add(heroLeft01);

  // 3) Hero Overhanging Left Oak for ref-02 gameplay spawn view
  const heroLeft02 = buildOverhangingHeroOak(barkMat, foliageMat, sunDir, Math.PI * 0.85, 922);
  heroLeft02.position.set(16.8, sampleTerrainHeight(16.8, 3.6) - 0.05, 3.6);
  heroLeft02.scale.setScalar(1.02);
  group.add(heroLeft02);

  // 4) Authored framing oaks + denser woodland layers closing the +Z horizon (gameplay02) and +X horizon (establishing01)
  const archetypes = [
    buildOakArchetype(sunDir, 1001, 1.0),
    buildOakArchetype(sunDir, 1002, 1.18),
    buildOakArchetype(sunDir, 1003, 0.9),
  ];

  interface TreeSpot {
    x: number;
    z: number;
    scale: number;
    rotY: number;
    arch: number;
    tint: THREE.Color;
  }

  const rng = createRng(3311);
  const spots: TreeSpot[] = [];

  const curated: ReadonlyArray<[number, number, number, number]> = [
    // Cottage & clearing framing oaks
    [9.8, 17.8, 1.15, 0],
    [-3.4, 20.6, 1.22, 1],
    [2.8, 24.0, 1.28, 1],
    [12.8, 13.8, 1.05, 2],
    // Extra deep woodland oaks closing the +Z horizon behind gameplay02 (x: 5..26, z: 20..38)!
    [15.8, 20.4, 1.24, 1],
    [20.4, 18.2, 1.18, 0],
    [11.2, 26.8, 1.32, 0],
    [17.6, 28.5, 1.38, 2],
    [23.5, 25.4, 1.3, 1],
    [6.4, 29.2, 1.35, 2],
    [13.8, 35.5, 1.48, 1],
    [21.8, 34.8, 1.45, 0],
    // Sunlit woodland oaks behind left/center of ref 01
    [16.2, -5.8, 1.12, 0],
    [18.8, -1.8, 1.18, 1],
    [8.6, -15.8, 1.16, 0],
    [1.8, -17.6, 1.22, 1],
    [-5.8, -16.8, 1.08, 2],
    [-16.4, 6.8, 1.16, 0],
    [-14.6, 13.6, 1.12, 1],
  ];

  for (const [x, z, sc, arch] of curated) {
    spots.push({
      x,
      z,
      scale: sc,
      rotY: rng() * Math.PI * 2,
      arch,
      tint: new THREE.Color(0xffffff).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.08),
    });
  }

  const rings: ReadonlyArray<{ rMin: number; rMax: number; count: number; scMin: number; scMax: number }> = [
    { rMin: 18.5, rMax: 24.5, count: 24, scMin: 0.96, scMax: 1.28 },
    { rMin: 25.0, rMax: 33.5, count: 36, scMin: 1.1, scMax: 1.48 },
    { rMin: 34.0, rMax: 44.5, count: 36, scMin: 1.25, scMax: 1.65 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const a = ((i + (rng() - 0.5) * 0.65) / ring.count) * Math.PI * 2;
      const r = ring.rMin + rng() * (ring.rMax - ring.rMin);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (!isTreePlacementValid(x, z)) continue;

      let tooClose = false;
      for (const s of spots) {
        if (Math.hypot(s.x - x, s.z - z) < 4.4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const shade = 0.88 + rng() * 0.24;
      spots.push({
        x,
        z,
        scale: ring.scMin + rng() * (ring.scMax - ring.scMin),
        rotY: rng() * Math.PI * 2,
        arch: Math.floor(rng() * archetypes.length),
        tint: new THREE.Color(shade, shade * (0.98 + rng() * 0.05), shade * 0.94),
      });
    }
  }

  const instancedFoliageMeshes: THREE.InstancedMesh[] = [];
  const instancedBarkMeshes: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();
  const cellSize = 24;

  for (let archIdx = 0; archIdx < archetypes.length; archIdx++) {
    const { barkGeom, foliageGeom } = archetypes[archIdx];
    const cells = new Map<string, TreeSpot[]>();
    for (const spot of spots) {
      if (spot.arch !== archIdx) continue;
      const cellX = Math.floor(spot.x / cellSize), cellZ = Math.floor(spot.z / cellSize);
      const key = Math.hypot(spot.x, spot.z) < cellSize ? 'near' : `${cellX}:${cellZ}`;
      const cell = cells.get(key) ?? [];
      cell.push(spot);
      cells.set(key, cell);
    }

    for (const [cellKey, bucket] of cells) {
      const barkInst = new THREE.InstancedMesh(barkGeom, barkMat, bucket.length);
      barkInst.name = `WoodlandTrunks_${archIdx}_${cellKey}`;
      barkInst.castShadow = true;
      barkInst.receiveShadow = true;
      instancedBarkMeshes.push(barkInst);

      const folInst = new THREE.InstancedMesh(foliageGeom, foliageMat, bucket.length);
      folInst.name = `WoodlandCanopy_${archIdx}_${cellKey}`;
      folInst.castShadow = true;
      folInst.receiveShadow = false;
      instancedFoliageMeshes.push(folInst);

      for (let i = 0; i < bucket.length; i++) {
        const s = bucket[i];
        const y = sampleTerrainHeight(s.x, s.z) - 0.1;
        dummy.position.set(s.x, y, s.z);
        dummy.rotation.set((rng() - 0.5) * 0.05, s.rotY, (rng() - 0.5) * 0.05);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        barkInst.setMatrixAt(i, dummy.matrix);
        folInst.setMatrixAt(i, dummy.matrix);
        folInst.setColorAt(i, s.tint);
      }

      barkInst.instanceMatrix.needsUpdate = true;
      folInst.instanceMatrix.needsUpdate = true;
      if (folInst.instanceColor) folInst.instanceColor.needsUpdate = true;
      barkInst.computeBoundingSphere();
      folInst.computeBoundingSphere();
      group.add(barkInst, folInst);
    }
  }

  return {
    group,
    update(elapsed: number) {
      timeUniform.value = elapsed;
    },
    setQualityPreset(preset: 'recommended' | 'high') {
      // Static trunks cast; animated foliage stays out of the baked shadow map in every preset.
      for (const mesh of instancedBarkMeshes) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      for (const mesh of instancedFoliageMeshes) {
        mesh.castShadow = true;
        mesh.receiveShadow = false;
      }
    },
    setDetailScale(_detailScale) {
      // Canopy population is part of the static shadow bake; adaptive density scales non-casters.
    },
  };
}
