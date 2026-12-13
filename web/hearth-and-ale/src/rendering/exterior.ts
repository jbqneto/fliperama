import * as THREE from 'three';

// Procedural exterior around the tavern: instanced, fixed seed, no external assets.
// Keeps the building footprint and the entrance passage free of props.

type Pt = [number, number];
type Piece =
  | { line: true; ax: number; az: number; bx: number; bz: number; len: number }
  | { line: false; cx: number; cz: number; a0: number; a1: number; len: number };

const GROUND_Y = -0.43;
const SEED = 20260;
const BLDG = { x: 6.85, z: 5.9 }; // footprint 6.65 x 5.7 plus margin
const DOOR = { x0: -9.7, x1: -6.6, z0: -0.8, z1: 1.8 }; // entrance at x=-6, z=0.5
const FENCE = { x: 11, z: 8.3 };
const INNER = { x: 10.4, z: 7.9 }; // props stay inside the fence
const VIEW = { x: 14, z: 10 }; // grass tufts cover the visible area

const HALF_PI = Math.PI / 2;
const HX = 8.4,
  HZ = 7.1,
  RC = 2.4,
  CX = HX - RC,
  CZ = HZ - RC;
const seg = (ax: number, az: number, bx: number, bz: number): Piece => ({
  line: true,
  ax,
  az,
  bx,
  bz,
  len: Math.hypot(bx - ax, bz - az),
});
const arc = (cx: number, cz: number, a0: number, a1: number): Piece => ({
  line: false,
  cx,
  cz,
  a0,
  a1,
  len: RC * Math.abs(a1 - a0),
});
// Closed rounded rectangle around the building, walked counter-clockwise.
const PIECES: Piece[] = [
  seg(-CX, HZ, CX, HZ),
  arc(CX, CZ, HALF_PI, 0),
  seg(HX, CZ, HX, -CZ),
  arc(CX, -CZ, 0, -HALF_PI),
  seg(CX, -HZ, -CX, -HZ),
  arc(-CX, -CZ, -HALF_PI, -Math.PI),
  seg(-HX, -CZ, -HX, CZ),
  arc(-CX, CZ, Math.PI, HALF_PI),
];
const PATH_LEN = PIECES.reduce((n, p) => n + p.len, 0);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pathAt(s: number): Pt {
  let d = s;
  for (const p of PIECES) {
    if (d <= p.len) {
      const t = p.len ? d / p.len : 0;
      if (p.line) return [p.ax + (p.bx - p.ax) * t, p.az + (p.bz - p.az) * t];
      const a = p.a0 + (p.a1 - p.a0) * t;
      return [p.cx + RC * Math.cos(a), p.cz + RC * Math.sin(a)];
    }
    d -= p.len;
  }
  return [-HX, -CZ];
}

// Radial wobble makes the path curvy; amplitude stays clear of the building.
function wobble(s: number): Pt {
  const [x, z] = pathAt(s);
  const u = s / PATH_LEN;
  const r = Math.hypot(x, z);
  const k = 0.3 * Math.sin(2 * Math.PI * 3 * u + 0.7) + 0.18 * Math.sin(2 * Math.PI * 7 * u);
  return [x + (x / r) * k, z + (z / r) * k];
}

export function addExterior(parent: THREE.Group): () => void {
  const rnd = mulberry32(SEED);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const root = new THREE.Group();
  root.name = 'exterior';
  parent.add(root);

  // Only geometries and materials are owned here; InstancedMesh cleanup stays with TavernScene.
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(o: T): T => {
    owned.push(o);
    return o;
  };
  const mat = (color: number, opts: THREE.MeshLambertMaterialParameters = {}) =>
    own(new THREE.MeshLambertMaterial({ color, ...opts }));

  const grassGeo = own(new THREE.PlaneGeometry(40, 30, 20, 15));
  grassGeo.rotateX(-HALF_PI);
  grassGeo.translate(0, GROUND_Y, 0);
  const gp = grassGeo.attributes.position;
  const gc: number[] = [];
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i),
      z = gp.getZ(i);
    const v = 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.3) * Math.cos(z * 0.9) + (rnd() - 0.5) * 0.14;
    gc.push(0.2 + 0.07 * v, 0.37 + 0.1 * v, 0.15 + 0.05 * v);
  }
  grassGeo.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3));
  const ground = new THREE.Mesh(grassGeo, mat(0xffffff, { vertexColors: true }));
  ground.receiveShadow = true;
  root.add(ground);

  const stoneMat = mat(0xffffff);
  const leafMat = mat(0xffffff);
  const stemMat = mat(0x4c7a33);
  const bloomMat = mat(0xffffff);
  const woodMat = mat(0x6b4a2f);
  const ironMat = mat(0x3b2a1c);
  const boardMat = mat(0x7a1f24);
  const amberMat = mat(0xd9a441);

  const gStone = own(new THREE.DodecahedronGeometry(0.3, 0));
  const gRound = own(new THREE.IcosahedronGeometry(0.5, 1));
  const gCone = own(new THREE.ConeGeometry(0.42, 1.1, 7));
  const gTuft = own(new THREE.ConeGeometry(0.05, 0.3, 4));
  const gStem = own(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4));
  const gBloom = own(new THREE.IcosahedronGeometry(0.075, 0));
  const gPost = own(new THREE.BoxGeometry(0.13, 1, 0.13));
  const gRail = own(new THREE.BoxGeometry(1, 0.07, 0.06));
  const gBarrel = own(new THREE.CylinderGeometry(0.2, 0.24, 0.55, 8));
  const gHoop = own(new THREE.TorusGeometry(0.225, 0.022, 4, 10));
  const gArm = own(new THREE.BoxGeometry(0.7, 0.07, 0.07));
  const gBoard = own(new THREE.BoxGeometry(0.06, 0.55, 0.5));
  const gEmblem = own(new THREE.BoxGeometry(0.02, 0.2, 0.2));

  const batch = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shadow = false) => {
    const mesh = new THREE.InstancedMesh(g, m, n);
    mesh.castShadow = shadow;
    root.add(mesh);
    return mesh;
  };
  const dummy = new THREE.Object3D();
  const put = (
    mesh: THREE.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const tint = (mesh: THREE.InstancedMesh, i: number, hex: number) =>
    mesh.setColorAt(i, new THREE.Color(hex));
  const done = (mesh: THREE.InstancedMesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // Placement rules: keep out of the building, the entrance passage and the path band.
  const path: Pt[] = [];
  for (let s = 0; s < PATH_LEN; s += 0.2) path.push(wobble(s));
  const pathDist = (x: number, z: number) => {
    let m = Infinity;
    for (const [px, pz] of path) m = Math.min(m, Math.hypot(px - x, pz - z));
    return m;
  };
  const inBuilding = (x: number, z: number) => Math.abs(x) <= BLDG.x && Math.abs(z) <= BLDG.z;
  const inDoor = (x: number, z: number) =>
    x >= DOOR.x0 && x <= DOOR.x1 && z >= DOOR.z0 && z <= DOOR.z1;
  const taken: Pt[] = [];
  const spots = (n: number, bounds: { x: number; z: number }, clear: number, gap: number): Pt[] => {
    const out: Pt[] = [];
    for (let t = 0; t < n * 8 && out.length < n; t++) {
      const x = (rnd() * 2 - 1) * bounds.x,
        z = (rnd() * 2 - 1) * bounds.z;
      if (inBuilding(x, z) || inDoor(x, z) || pathDist(x, z) < clear) continue;
      if (gap > 0 && [...taken, ...out].some(([px, pz]) => Math.hypot(px - x, pz - z) < gap))
        continue;
      out.push([x, z]);
    }
    if (gap > 0) taken.push(...out);
    return out;
  };

  // Flagstone path following the rounded rectangle, with irregular stones.
  type Stone = { x: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; c: number };
  const stones: Stone[] = [];
  const pathStoneColors = [0x8a8f8f, 0x7b8080, 0x9a9a92, 0x6f7472, 0x858a80];
  for (let s = 0; s < PATH_LEN; s += 0.5 + rnd() * 0.15) {
    const [x, z] = wobble(s),
      [x2, z2] = wobble(s + 0.2);
    const tx = x2 - x,
      tz = z2 - z,
      len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len,
      nz = tx / len;
    const off = (rnd() - 0.5) * 0.24;
    const extra = rnd() < 0.35 ? -0.5 - rnd() * 0.1 : null;
    for (const o of extra === null ? [off] : [off, extra]) {
      const px = x + nx * o,
        pz = z + nz * o;
      if (inBuilding(px, pz) || Math.abs(px) > FENCE.x - 0.5 || Math.abs(pz) > FENCE.z - 0.5) continue;
      stones.push({
        x: px,
        z: pz,
        sx: 0.85 + rnd() * 0.5,
        sy: 0.35 + rnd() * 0.2,
        sz: 0.85 + rnd() * 0.5,
        rx: (rnd() - 0.5) * 0.15,
        ry: rnd() * Math.PI * 2,
        rz: (rnd() - 0.5) * 0.15,
        c: pick(pathStoneColors),
      });
    }
  }
  const rockColors = [0x7e8790, 0x6b737c, 0x9199a1];
  for (const [x, z] of spots(14, INNER, 0.5, 0.9))
    stones.push({
      x,
      z,
      sx: 1.2 + rnd() * 0.8,
      sy: 0.6 + rnd() * 0.3,
      sz: 1.2 + rnd() * 0.8,
      rx: 0,
      ry: rnd() * Math.PI * 2,
      rz: 0,
      c: pick(rockColors),
    });
  const stoneMesh = batch(gStone, stoneMat, stones.length, true);
  stones.forEach((s, i) => {
    put(stoneMesh, i, s.x, GROUND_Y, s.z, s.sx, s.sy, s.sz, s.rx, s.ry, s.rz);
    tint(stoneMesh, i, s.c);
  });
  done(stoneMesh);

  // Grass tufts across the visible area, outside the building and passage.
  const tufts = spots(320, VIEW, 0.2, 0);
  const tuftMesh = batch(gTuft, leafMat, tufts.length);
  const tuftColors = [0x4f7d2f, 0x5b8a36, 0x3f6e28, 0x6a9b3f, 0x8aa84a];
  tufts.forEach(([x, z], i) => {
    const sy = 0.8 + rnd() * 0.7;
    put(tuftMesh, i, x, GROUND_Y + 0.15 * sy, z, 1, sy, 1, (rnd() - 0.5) * 0.4, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.4);
    tint(tuftMesh, i, pick(tuftColors));
  });
  done(tuftMesh);

  // Shrubs: round and conical, inside the fence.
  const roundColors = [0x3f6b2e, 0x4d7a35, 0x2f5a2a, 0x5e8a3c, 0x6f7f35];
  const roundBushes = spots(26, INNER, 0.55, 0.9);
  const rb = batch(gRound, leafMat, roundBushes.length, true);
  roundBushes.forEach(([x, z], i) => {
    const sy = 0.7 + rnd() * 0.35,
      s = 0.9 + rnd() * 0.4;
    put(rb, i, x, GROUND_Y + 0.4 * sy, z, s, sy, s, 0, rnd() * Math.PI * 2, 0);
    tint(rb, i, pick(roundColors));
  });
  done(rb);

  const coneColors = [0x2c5526, 0x355f2c, 0x3d6a33];
  const coneBushes = spots(8, INNER, 0.55, 0.9);
  const cb = batch(gCone, leafMat, coneBushes.length, true);
  coneBushes.forEach(([x, z], i) => {
    const sy = 0.8 + rnd() * 0.3,
      s = 0.9 + rnd() * 0.3;
    put(cb, i, x, GROUND_Y + 0.55 * sy, z, s, sy, s, 0, rnd() * Math.PI * 2, 0);
    tint(cb, i, pick(coneColors));
  });
  done(cb);

  // Flower beds: small clusters of stems with coloured blooms.
  const bloomColors = [0xd9534f, 0xf0c24b, 0xe88ab3, 0x9b7fd1, 0xf4efe6, 0xff8a3d];
  const flowers: { x: number; z: number; c: number }[] = [];
  for (const [bx, bz] of spots(12, INNER, 0.7, 1.6)) {
    const c = pick(bloomColors);
    const n = 5 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2,
        r = Math.sqrt(rnd()) * 0.4;
      const x = bx + Math.cos(a) * r,
        z = bz + Math.sin(a) * r;
      if (inBuilding(x, z) || inDoor(x, z) || pathDist(x, z) < 0.3) continue;
      flowers.push({ x, z, c: rnd() < 0.8 ? c : pick(bloomColors) });
    }
  }
  const stems = batch(gStem, stemMat, flowers.length);
  const blooms = batch(gBloom, bloomMat, flowers.length);
  flowers.forEach((f, i) => {
    put(stems, i, f.x, GROUND_Y + 0.11, f.z);
    put(blooms, i, f.x, GROUND_Y + 0.24, f.z);
    tint(blooms, i, f.c);
  });
  done(stems);
  done(blooms);

  // A few barrels near the grounds.
  const barrels = spots(3, INNER, 0.7, 1.2);
  const bodies = batch(gBarrel, woodMat, barrels.length, true);
  const hoops = batch(gHoop, ironMat, barrels.length * 2);
  barrels.forEach(([x, z], i) => {
    const s = 0.9 + rnd() * 0.2;
    put(bodies, i, x, GROUND_Y + 0.275, z, s, 1, s);
    put(hoops, i * 2, x, GROUND_Y + 0.105, z, s, 1, s, HALF_PI);
    put(hoops, i * 2 + 1, x, GROUND_Y + 0.445, z, s, 1, s, HALF_PI);
  });
  done(bodies);
  done(hoops);

  // Rustic fence around the grounds, built from posts and two rails per segment.
  type Seg = { x: number; z: number; ry: number; len: number; sy: number };
  const corners: Pt[] = [
    [-FENCE.x, -FENCE.z],
    [FENCE.x, -FENCE.z],
    [FENCE.x, FENCE.z],
    [-FENCE.x, FENCE.z],
  ];
  const posts: Seg[] = [],
    rails: Seg[] = [];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i],
      [bx, bz] = corners[(i + 1) % 4];
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.round(L / 1.25),
      len = L / n;
    const ry = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      posts.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, ry: rnd() * 0.1 - 0.05, len: 0, sy: 0.95 + rnd() * 0.1 });
      rails.push({ x: ax + (bx - ax) * (t + 0.5 / n), z: az + (bz - az) * (t + 0.5 / n), ry, len: len * 0.96, sy: 0 });
    }
  }
  const postMesh = batch(gPost, woodMat, posts.length, true);
  posts.forEach((p, i) => put(postMesh, i, p.x, GROUND_Y + 0.5 * p.sy, p.z, 1, p.sy, 1, 0, p.ry, 0));
  done(postMesh);
  const railMesh = batch(gRail, woodMat, rails.length * 2, true);
  rails.forEach((r, i) => {
    put(railMesh, i * 2, r.x, GROUND_Y + 0.3, r.z, r.len, 1, 1, 0, r.ry, 0);
    put(railMesh, i * 2 + 1, r.x, GROUND_Y + 0.65, r.z, r.len, 1, 1, 0, r.ry, 0);
  });
  done(railMesh);

  // Hanging tavern sign beside the entrance path, clear of the passage.
  const SIGN = { x: -9.9, z: -2.6 };
  const signPost = batch(gPost, woodMat, 1, true);
  put(signPost, 0, SIGN.x, GROUND_Y + 0.95, SIGN.z, 1, 1.9, 1);
  const arm = batch(gArm, woodMat, 1, true);
  put(arm, 0, SIGN.x + 0.35, GROUND_Y + 1.6, SIGN.z);
  const board = batch(gBoard, boardMat, 1, true);
  put(board, 0, SIGN.x + 0.62, GROUND_Y + 1.22, SIGN.z);
  const emblem = batch(gEmblem, amberMat, 1);
  put(emblem, 0, SIGN.x + 0.65, GROUND_Y + 1.22, SIGN.z);
  for (const m of [signPost, arm, board, emblem]) done(m);

  return () => {
    root.removeFromParent();
    for (const o of owned) o.dispose();
  };
}
