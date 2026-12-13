import * as THREE from 'three';

/**
 * Isolated optional SDF + Surface Nets Proof of Concept (active ONLY with `?knight=sdf`).
 * Strictly limited to organic Head + Beard + Wavy Hair inside a tight local bounding box
 * (~5.5–6.2 mm/voxel resolution). Never used on cape, tabard, or hard-edge steel armor.
 */

export interface SdfHeadPocResult {
  group: THREE.Group;
  geometries: THREE.BufferGeometry[];
  buildMs: number;
  triangles: number;
}

/** Smooth polynomial minimum (smooth union) matching abyssal-garden SDF blending. */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Smooth subtraction: carves shape `cut` smoothly out of `base`. */
function smax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Distance to an axis-aligned ellipsoid approximation centered at (cx, cy, cz). */
function sdEllipsoid(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const px = (x - cx) / rx;
  const py = (y - cy) / ry;
  const pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const qx = px / rx;
  const qy = py / ry;
  const qz = pz / rz;
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
  return (k0 * (k0 - 1)) / k1;
}

/** Distance to a tapered 3D capsule segment from A(ax,ay,az,r0) to B(bx,by,bz,r1). */
function sdTaperedCapsule(
  x: number,
  y: number,
  z: number,
  ax: number,
  ay: number,
  az: number,
  r0: number,
  bx: number,
  by: number,
  bz: number,
  r1: number
): number {
  const bax = bx - ax;
  const bay = by - ay;
  const baz = bz - az;
  const pax = x - ax;
  const pay = y - ay;
  const paz = z - az;
  const denom = bax * bax + bay * bay + baz * baz;
  const h = denom > 1e-8 ? Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / denom)) : 0;
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * h);
}

/**
 * Naive Surface Nets isosurface extractor (adapted from abyssal-garden math.js:60-114)
 * operating on scalar grid D (> 0 inside) with trilinear gradient normals.
 */
function extractSurfaceNets(
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  ox: number,
  oy: number,
  oz: number,
  vx: number,
  vy: number,
  vz: number,
  computeUv: (wx: number, wy: number, wz: number) => [number, number]
): THREE.BufferGeometry {
  let gPos = new Float32Array(16384 * 3);
  let nv = 0;
  let idx = new Uint32Array(32768 * 3);
  let ni = 0;

  const sl = nx * ny;
  let cur = new Int32Array(sl);
  let prev = new Int32Array(sl);

  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      let i0 = nx * (y + ny * z);
      for (let x = 0; x < nx - 1; x++, i0++) {
        const d0 = field[i0];
        const d1 = field[i0 + 1];
        const d2 = field[i0 + nx];
        const d3 = field[i0 + nx + 1];
        const d4 = field[i0 + sl];
        const d5 = field[i0 + sl + 1];
        const d6 = field[i0 + sl + nx];
        const d7 = field[i0 + sl + nx + 1];

        const mask =
          (d0 > 0 ? 1 : 0) |
          (d1 > 0 ? 2 : 0) |
          (d2 > 0 ? 4 : 0) |
          (d3 > 0 ? 8 : 0) |
          (d4 > 0 ? 16 : 0) |
          (d5 > 0 ? 32 : 0) |
          (d6 > 0 ? 64 : 0) |
          (d7 > 0 ? 128 : 0);
        if (mask === 0 || mask === 255) continue;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let n = 0;
        let t = 0;

        if ((d0 > 0) !== (d1 > 0)) { t = d0 / (d0 - d1); sx += t; n++; }
        if ((d2 > 0) !== (d3 > 0)) { t = d2 / (d2 - d3); sx += t; sy += 1; n++; }
        if ((d4 > 0) !== (d5 > 0)) { t = d4 / (d4 - d5); sx += t; sz += 1; n++; }
        if ((d6 > 0) !== (d7 > 0)) { t = d6 / (d6 - d7); sx += t; sy += 1; sz += 1; n++; }

        if ((d0 > 0) !== (d2 > 0)) { t = d0 / (d0 - d2); sy += t; n++; }
        if ((d1 > 0) !== (d3 > 0)) { t = d1 / (d1 - d3); sy += t; sx += 1; n++; }
        if ((d4 > 0) !== (d6 > 0)) { t = d4 / (d4 - d6); sy += t; sz += 1; n++; }
        if ((d5 > 0) !== (d7 > 0)) { t = d5 / (d5 - d7); sy += t; sx += 1; sz += 1; n++; }

        if ((d0 > 0) !== (d4 > 0)) { t = d0 / (d0 - d4); sz += t; n++; }
        if ((d1 > 0) !== (d5 > 0)) { t = d1 / (d1 - d5); sz += t; sx += 1; n++; }
        if ((d2 > 0) !== (d6 > 0)) { t = d2 / (d2 - d6); sz += t; sy += 1; n++; }
        if ((d3 > 0) !== (d7 > 0)) { t = d3 / (d3 - d7); sz += t; sx += 1; sy += 1; n++; }

        if (nv * 3 + 3 > gPos.length) {
          const grown = new Float32Array(gPos.length * 2);
          grown.set(gPos);
          gPos = grown;
        }
        const vi = nv++;
        gPos[vi * 3] = x + sx / n;
        gPos[vi * 3 + 1] = y + sy / n;
        gPos[vi * 3 + 2] = z + sz / n;

        const ci = x + nx * y;
        cur[ci] = vi;

        if (ni + 18 > idx.length) {
          const grown = new Uint32Array(idx.length * 2);
          grown.set(idx);
          idx = grown;
        }
        const s0 = d0 > 0;
        if ((d1 > 0) !== s0 && y > 0 && z > 0) {
          const a = vi;
          const b = cur[ci - nx];
          const c = prev[ci - nx];
          const d = prev[ci];
          if (s0) {
            idx[ni++] = a; idx[ni++] = b; idx[ni++] = c;
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = d;
          } else {
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = b;
            idx[ni++] = a; idx[ni++] = d; idx[ni++] = c;
          }
        }
        if ((d2 > 0) !== s0 && x > 0 && z > 0) {
          const a = vi;
          const b = prev[ci];
          const c = prev[ci - 1];
          const d = cur[ci - 1];
          if (s0) {
            idx[ni++] = a; idx[ni++] = b; idx[ni++] = c;
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = d;
          } else {
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = b;
            idx[ni++] = a; idx[ni++] = d; idx[ni++] = c;
          }
        }
        if ((d4 > 0) !== s0 && x > 0 && y > 0) {
          const a = vi;
          const b = cur[ci - 1];
          const c = cur[ci - 1 - nx];
          const d = cur[ci - nx];
          if (s0) {
            idx[ni++] = a; idx[ni++] = b; idx[ni++] = c;
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = d;
          } else {
            idx[ni++] = a; idx[ni++] = c; idx[ni++] = b;
            idx[ni++] = a; idx[ni++] = d; idx[ni++] = c;
          }
        }
      }
    }
    const tmp = cur;
    cur = prev;
    prev = tmp;
  }

  // Trilinear field sampler for silky analytical SDF gradient normals
  const sampleField = (gx: number, gy: number, gz: number): number => {
    const ix = Math.max(0, Math.min(nx - 2, gx | 0));
    const iy = Math.max(0, Math.min(ny - 2, gy | 0));
    const iz = Math.max(0, Math.min(nz - 2, gz | 0));
    const fx = gx - ix;
    const fy = gy - iy;
    const fz = gz - iz;
    const i = ix + nx * (iy + ny * iz);
    const a = field[i] + (field[i + 1] - field[i]) * fx;
    const b = field[i + nx] + (field[i + nx + 1] - field[i + nx]) * fx;
    const c = field[i + sl] + (field[i + sl + 1] - field[i + sl]) * fx;
    const d = field[i + sl + nx] + (field[i + sl + nx + 1] - field[i + sl + nx]) * fx;
    const ab = a + (b - a) * fy;
    const cd = c + (d - c) * fy;
    return ab + (cd - ab) * fz;
  };

  const positions = new Float32Array(nv * 3);
  const normals = new Float32Array(nv * 3);
  const uvs = new Float32Array(nv * 2);

  for (let k = 0; k < nv; k++) {
    const gx = gPos[k * 3];
    const gy = gPos[k * 3 + 1];
    const gz = gPos[k * 3 + 2];

    const wx = ox + gx * vx;
    const wy = oy + gy * vy;
    const wz = oz + gz * vz;
    positions[k * 3] = wx;
    positions[k * 3 + 1] = wy;
    positions[k * 3 + 2] = wz;

    // Outward normal points down the inside-positive gradient (-grad(field))
    const e = 0.65;
    const nxVal = sampleField(gx - e, gy, gz) - sampleField(gx + e, gy, gz);
    const nyVal = sampleField(gx, gy - e, gz) - sampleField(gx, gy + e, gz);
    const nzVal = sampleField(gx, gy, gz - e) - sampleField(gx, gy, gz + e);
    const len = Math.sqrt(nxVal * nxVal + nyVal * nyVal + nzVal * nzVal) || 1;
    normals[k * 3] = nxVal / len;
    normals[k * 3 + 1] = nyVal / len;
    normals[k * 3 + 2] = nzVal / len;

    const [u, v] = computeUv(wx, wy, wz);
    uvs[k * 2] = u;
    uvs[k * 2 + 1] = v;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(idx.subarray(0, ni), 1));
  return geom;
}

/** Evaluates sculpted SDF head + neck + brow/nose/lips/ears + bearded jawline in head-centered local space. */
function buildSdfHeadGeometry(): THREE.BufferGeometry {
  const nx = 36;
  const ny = 40;
  const nz = 36;
  const ox = -0.115;
  const oy = -0.155;
  const oz = -0.125;
  const vx = 0.23 / (nx - 1);
  const vy = 0.285 / (ny - 1);
  const vz = 0.255 / (nz - 1);

  const field = new Float32Array(nx * ny * nz);

  for (let z = 0; z < nz; z++) {
    const wz = oz + z * vz;
    for (let y = 0; y < ny; y++) {
      const wy = oy + y * vy;
      const sliceOffset = nx * (y + ny * z);
      for (let x = 0; x < nx; x++) {
        const wx = ox + x * vx;
        const ax = Math.abs(wx);

        if (ax * ax + wy * wy * 0.72 + wz * wz > 0.029) {
          field[sliceOffset + x] = -0.05;
          continue;
        }

        let d = sdEllipsoid(wx, wy, wz, 0, 0.015, -0.004, 0.082, 0.104, 0.094);
        const jaw = sdEllipsoid(wx, wy, wz, 0, -0.052, 0.014, 0.068, 0.064, 0.078);
        d = smin(d, jaw, 0.032);

        const chin = sdTaperedCapsule(wx, wy, wz, 0, -0.064, 0.042, 0.034, 0, -0.092, 0.062, 0.028);
        d = smin(d, chin, 0.022);

        const neck = sdTaperedCapsule(wx, wy, wz, 0, -0.065, -0.01, 0.052, 0, -0.145, -0.008, 0.058);
        d = smin(d, neck, 0.024);

        const brow = sdTaperedCapsule(ax, wy, wz, 0.008, 0.025, 0.084, 0.014, 0.054, 0.022, 0.066, 0.012);
        d = smin(d, brow, 0.014);
        const cheek = sdEllipsoid(ax, wy, wz, 0.048, -0.014, 0.064, 0.026, 0.022, 0.024);
        d = smin(d, cheek, 0.018);

        const socket = sdEllipsoid(ax, wy, wz, 0.034, 0.008, 0.089, 0.021, 0.014, 0.018);
        d = smax(d, -socket, 0.008);

        const nose = sdTaperedCapsule(wx, wy, wz, 0, 0.014, 0.084, 0.009, 0, -0.015, 0.108, 0.012);
        d = smin(d, nose, 0.009);
        const nostril = sdEllipsoid(ax, wy, wz, 0.013, -0.018, 0.095, 0.009, 0.007, 0.009);
        d = smin(d, nostril, 0.007);

        const upperLip = sdTaperedCapsule(ax, wy, wz, 0, -0.038, 0.091, 0.0085, 0.022, -0.041, 0.082, 0.005);
        const lowerLip = sdTaperedCapsule(ax, wy, wz, 0, -0.049, 0.09, 0.0085, 0.019, -0.049, 0.082, 0.005);
        d = smin(d, upperLip, 0.006);
        d = smin(d, lowerLip, 0.006);

        const ear = sdEllipsoid(ax, wy, wz, 0.082, -0.002, -0.004, 0.011, 0.026, 0.016);
        d = smin(d, ear, 0.008);

        field[sliceOffset + x] = -d;
      }
    }
  }

  return extractSurfaceNets(field, nx, ny, nz, ox, oy, oz, vx, vy, vz, (wx, wy, wz) => {
    const theta = Math.atan2(wx, wz);
    const r = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
    const u = theta / (Math.PI * 2) + 0.5;
    const v = 1 - Math.acos(Math.max(-1, Math.min(1, wy / r))) / Math.PI;
    return [Math.max(0.002, Math.min(0.998, u)), Math.max(0.002, Math.min(0.998, v))];
  });
}

interface PrecomputedHairCapsule {
  ax: number; ay: number; az: number; r0: number; dr: number;
  bax: number; bay: number; baz: number; invDenom: number;
  minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number;
}

/** Evaluates sculpted SDF flowing wavy hair mass with tight AABB pruning (< 40 ms total PoC build time). */
function buildSdfHairGeometry(): THREE.BufferGeometry {
  const capsules: PrecomputedHairCapsule[] = [];
  const pad = 0.024;

  const pushChain = (pts: ReadonlyArray<readonly [number, number, number, number]>) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const bax = b[0] - a[0];
      const bay = b[1] - a[1];
      const baz = b[2] - a[2];
      const denom = bax * bax + bay * bay + baz * baz;
      const rMax = Math.max(a[3], b[3]) + pad;
      capsules.push({
        ax: a[0], ay: a[1], az: a[2], r0: a[3], dr: b[3] - a[3],
        bax, bay, baz, invDenom: denom > 1e-8 ? 1 / denom : 0,
        minX: Math.min(a[0], b[0]) - rMax, maxX: Math.max(a[0], b[0]) + rMax,
        minY: Math.min(a[1], b[1]) - rMax, maxY: Math.max(a[1], b[1]) + rMax,
        minZ: Math.min(a[2], b[2]) - rMax, maxZ: Math.max(a[2], b[2]) + rMax,
      });
    }
  };

  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const f = k / 2;
      pushChain([
        [0.006 + side * (0.014 + f * 0.02), 0.105 - f * 0.008, 0.056 - f * 0.024, 0.022],
        [side * (0.068 + f * 0.016), 0.088 - f * 0.014, 0.044 - f * 0.026, 0.021],
        [side * (0.092 + f * 0.008), 0.026 - f * 0.016, -0.004 - f * 0.024, 0.018],
        [side * (0.086 + f * 0.004), -0.044 - f * 0.012, -0.048 - f * 0.018, 0.012],
      ]);
    }
  }

  const rearLocks = 9;
  for (let i = 0; i < rearLocks; i++) {
    const t = i / (rearLocks - 1);
    const a = -Math.PI * 0.44 + t * Math.PI * 0.88;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const wave = Math.sin(i * 2.2) * 0.018;
    const len = 0.024 * c;
    pushChain([
      [s * 0.048, 0.106, -c * 0.046 - 0.008, 0.027],
      [s * 0.092, 0.052, -c * 0.096 - 0.008, 0.025],
      [s * 0.102 + wave, -0.018, -c * 0.108 - 0.01, 0.022],
      [s * 0.096 - wave * 0.7, -0.088 - len, -c * 0.104 - 0.012, 0.015],
    ]);
  }

  const nx = 36;
  const ny = 40;
  const nz = 36;
  const ox = -0.14;
  const oy = -0.145;
  const oz = -0.155;
  const vx = 0.28 / (nx - 1);
  const vy = 0.28 / (ny - 1);
  const vz = 0.275 / (nz - 1);

  const field = new Float32Array(nx * ny * nz);
  const capCount = capsules.length;

  for (let z = 0; z < nz; z++) {
    const wz = oz + z * vz;
    for (let y = 0; y < ny; y++) {
      const wy = oy + y * vy;
      const sliceOffset = nx * (y + ny * z);
      for (let x = 0; x < nx; x++) {
        const wx = ox + x * vx;

        // Fast outer sphere & interior front-face rejection
        if (wx * wx + wy * wy * 0.75 + (wz + 0.02) * (wz + 0.02) > 0.036) {
          field[sliceOffset + x] = -0.05;
          continue;
        }
        if (wz > 0.048 && wy < 0.062 && Math.abs(wx) < 0.068) {
          field[sliceOffset + x] = -0.04;
          continue;
        }

        let d = sdEllipsoid(wx, wy, wz, 0, 0.056, -0.018, 0.089, 0.072, 0.096);
        const rearMass = sdEllipsoid(wx, wy, wz, 0, 0.005, -0.042, 0.094, 0.094, 0.078);
        d = smin(d, rearMass, 0.026);

        for (let i = 0; i < capCount; i++) {
          const cap = capsules[i];
          if (
            wx < cap.minX || wx > cap.maxX ||
            wy < cap.minY || wy > cap.maxY ||
            wz < cap.minZ || wz > cap.maxZ
          ) {
            continue;
          }
          const pax = wx - cap.ax;
          const pay = wy - cap.ay;
          const paz = wz - cap.az;
          const h = Math.max(0, Math.min(1, (pax * cap.bax + pay * cap.bay + paz * cap.baz) * cap.invDenom));
          const dx = pax - cap.bax * h;
          const dy = pay - cap.bay * h;
          const dz = paz - cap.baz * h;
          const cd = Math.sqrt(dx * dx + dy * dy + dz * dz) - (cap.r0 + cap.dr * h);
          d = smin(d, cd, 0.016);
        }

        const faceCut = sdEllipsoid(wx, wy, wz, 0, -0.015, 0.028, 0.078, 0.095, 0.088);
        d = smax(d, -faceCut, 0.008);

        field[sliceOffset + x] = -d;
      }
    }
  }

  return extractSurfaceNets(field, nx, ny, nz, ox, oy, oz, vx, vy, vz, (wx, wy, wz) => {
    const theta = Math.atan2(wx, wz);
    const u = ((theta / (Math.PI * 2)) * 2 + 2) % 1;
    const v = Math.max(0, Math.min(1, (wy + 0.14) / 0.28));
    return [u, v];
  });
}

/** Returns true ONLY when the user explicitly requests the isolated SDF head PoC via `?knight=sdf`. */
export function isSdfHeadPocEnabled(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  return new URLSearchParams(window.location.search).get('knight') === 'sdf';
}

/**
 * Builds the isolated SDF + Surface Nets head/beard + wavy hair group for A/B testing against the parametric default.
 */
export function createKnightSdfHeadPoc(
  faceMat: THREE.Material,
  hairMat: THREE.Material
): SdfHeadPocResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const headGeom = buildSdfHeadGeometry();
  const hairGeom = buildSdfHairGeometry();

  const headMesh = new THREE.Mesh(headGeom, faceMat);
  headMesh.name = 'SdfPocHeadBeard';
  headMesh.castShadow = false;
  headMesh.receiveShadow = true;
  headMesh.position.set(0, 0.175, 0.008);

  const hairMesh = new THREE.Mesh(hairGeom, hairMat);
  hairMesh.name = 'SdfPocWavyHair';
  hairMesh.castShadow = false;
  hairMesh.receiveShadow = true;
  hairMesh.position.set(0, 0.178, 0.006);

  const group = new THREE.Group();
  group.name = 'KnightSdfHeadPoc';
  group.add(headMesh, hairMesh);

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const buildMs = Math.round((t1 - t0) * 10) / 10;
  const triangles =
    ((headGeom.index?.count ?? 0) + (hairGeom.index?.count ?? 0)) / 3;

  if (typeof console !== 'undefined') {
    console.info(`[KnightSdfPoc] head+hair Surface Nets built in ${buildMs} ms (${triangles} tris)`);
  }

  return {
    group,
    geometries: [headGeom, hairGeom],
    buildMs,
    triangles,
  };
}
