import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sampleTerrainHeight } from './LoopPath.ts';
import { createRng, type ForestTextures } from './Textures.ts';

export interface LandmarksHandle {
  group: THREE.Group;
  streamPosition: THREE.Vector3;
  cottagePosition: THREE.Vector3;
  lanternPostPosition: THREE.Vector3;
  update(elapsed: number): void;
}

/** Creates an organic sculpted granite boulder with velvet-green moss blended onto upward-facing surfaces. */
function createMossyBoulderGeometry(seed: number, detail = 3): THREE.BufferGeometry {
  const rng = createRng(seed);
  const geom = new THREE.IcosahedronGeometry(1, detail);
  const pos = geom.attributes.position;

  // Deterministic multi-frequency rock lobe deformation (smooth organic granite contours)
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = Math.sin(v.x * 2.1 + p1) * Math.cos(v.y * 1.9 + p2) * Math.sin(v.z * 2.2 + p3);
    const n2 = Math.cos(v.x * 4.2 - v.z * 3.8 + p2) * 0.38;
    const n3 = Math.sin((v.x * 1.2 + v.y * 0.9 + v.z * 1.1) * 6.4 + p3) * 0.11;
    const disp = 1 + n1 * 0.2 + n2 * 0.1 + n3 * 0.045;
    v.multiplyScalar(disp);
    // Slightly flatten bottom so boulders embed naturally in soil
    if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.45;
    v.y *= 0.78;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geom.computeVertexNormals();
  const norm = geom.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const rockCol = new THREE.Color(0xb8b1a4);
  const darkRock = new THREE.Color(0x6e6a61);
  const mossDeep = new THREE.Color(0x4a7622);
  const mossBright = new THREE.Color(0x8eb937);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const noise =
      Math.sin(x * 4.8 + z * 4.1) * 0.12 +
      Math.cos(x * 7.6 - z * 6.1) * 0.06 +
      Math.sin(y * 5.4 + x * 3.2) * 0.04;

    c.copy(darkRock).lerp(rockCol, Math.min(1, Math.max(0, y * 0.65 + 0.56)));

    // Thick sunlit velvet moss cap on top surfaces (iconic in ref 01 & 02)
    const rawMask = Math.min(1, Math.max(0, (ny + noise - 0.32) / 0.38));
    const mossMask = rawMask * rawMask * (3 - 2 * rawMask);
    if (mossMask > 0) {
      const mossTone = mossDeep.clone().lerp(mossBright, Math.min(1, Math.max(0, ny * 0.78 + noise + 0.08)));
      c.lerp(mossTone, mossMask * 0.92);
    }

    // Subtle grounded contact darkening at soil base
    const baseAO = Math.min(1, Math.max(0.76, (y + 0.45) * 0.95));
    c.multiplyScalar(baseAO);

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

/** Builds a pitched gable roof prism (triangular gables + pitched slate planes) with clean UVs. */
function createGableRoofMesh(
  width: number,
  depth: number,
  peakHeight: number,
  overhangX: number,
  overhangZ: number,
  roofMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const halfW = width * 0.5 + overhangX;
  const fullD = depth + overhangZ * 2;
  const slopeLen = Math.hypot(halfW, peakHeight);
  const slopeAngle = Math.atan2(peakHeight, halfW);
  const thickness = 0.14;

  // Left and right blue-slate roof slopes
  const slopeGeom = new THREE.BoxGeometry(slopeLen, thickness, fullD);
  const leftSlope = new THREE.Mesh(slopeGeom, roofMat);
  leftSlope.position.set(-halfW * 0.5, peakHeight * 0.5, 0);
  leftSlope.rotation.z = slopeAngle;
  leftSlope.castShadow = true;
  leftSlope.receiveShadow = true;

  const rightSlope = new THREE.Mesh(slopeGeom, roofMat);
  rightSlope.position.set(halfW * 0.5, peakHeight * 0.5, 0);
  rightSlope.rotation.z = -slopeAngle;
  rightSlope.castShadow = true;
  rightSlope.receiveShadow = true;

  g.add(leftSlope, rightSlope);
  return g;
}

/** Soft additive warm golden halo around hanging & wall lanterns so flames glow rich amber under ACES Filmic. */
function createLanternHaloMesh(radius: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xff9b26) },
    },
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float core = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        float glow = pow(core, 2.8) * 0.62;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), mat);
}

/** Builds the medieval half-timbered stone cottage with blue slate roof, dormer, glowing windows, ivy & barrel. */
function buildMedievalCottage(
  textures: ForestTextures,
  lanternLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }>
): THREE.Group {
  const cottage = new THREE.Group();
  cottage.name = 'MedievalBlueRoofCottage';

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.cottageWallMap,
    normalMap: textures.cottageWallNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.9,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.blueSlateMap,
    normalMap: textures.blueSlateNormal,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 0.64,
    metalness: 0.08,
  });

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormal,
    color: 0x826244,
    roughness: 0.86,
  });

  const doorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormal,
    color: 0xa67a4e,
    roughness: 0.8,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.mossyRockMap,
    normalMap: textures.mossyRockNormal,
    color: 0x8e877c,
    roughness: 0.9,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x22201e,
    roughness: 0.45,
    metalness: 0.82,
  });

  const windowMat = new THREE.MeshStandardMaterial({
    map: textures.cottageWindowMap,
    emissiveMap: textures.cottageWindowMap,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.05,
  });

  const lanternGlassMat = new THREE.MeshStandardMaterial({
    map: textures.lanternGlassMap,
    emissiveMap: textures.lanternGlassMap,
    color: 0xffd27a,
    emissive: new THREE.Color(0xff8c1a),
    emissiveIntensity: 1.75,
    roughness: 0.2,
  });

  // Main dimensions (meters, local +Z = front facade)
  const W = 5.4;
  const D = 4.2;
  const H = 2.65;
  const roofPeak = 2.55;

  // 1) Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.32, 0.55, D + 0.32), stoneMat);
  plinth.position.set(0, 0.08, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  cottage.add(plinth);

  // 2) Main stone-and-plaster body
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallMat);
  body.position.set(0, 0.35 + H * 0.5, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  cottage.add(body);

  // 3) Side triangular gable walls (left -X and right +X)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-D * 0.5, 0);
  gableShape.lineTo(D * 0.5, 0);
  gableShape.lineTo(0, roofPeak);
  gableShape.closePath();
  const gableGeom = new THREE.ExtrudeGeometry(gableShape, { depth: W, bevelEnabled: false });
  gableGeom.rotateY(Math.PI / 2);
  gableGeom.translate(-W * 0.5, 0.35 + H, 0);
  const gableWalls = new THREE.Mesh(gableGeom, wallMat);
  gableWalls.castShadow = true;
  gableWalls.receiveShadow = true;
  cottage.add(gableWalls);

  // 4) Iconic Blue Slate Pitched Roof (ridge runs along X so front face is eaves + central dormer!)
  const mainRoof = createGableRoofMesh(D, W, roofPeak, 0.52, 0.45, roofMat);
  mainRoof.rotation.y = Math.PI / 2;
  mainRoof.position.set(0, 0.35 + H, 0);
  cottage.add(mainRoof);

  // Dark timber ridge cap beam
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(W + 1.0, 0.16, 0.2), timberMat);
  ridgeBeam.position.set(0, 0.35 + H + roofPeak + 0.04, 0);
  ridgeBeam.castShadow = true;
  cottage.add(ridgeBeam);

  // Dark timber bargeboards along left & right gable edges
  const slopeLen = Math.hypot(D * 0.5 + 0.52, roofPeak);
  const slopeAng = Math.atan2(roofPeak, D * 0.5 + 0.52);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, slopeLen), timberMat);
      barge.position.set(
        sx * (W * 0.5 + 0.42),
        0.35 + H + roofPeak * 0.5 - 0.02,
        sz * (D * 0.25 + 0.25)
      );
      barge.rotation.x = sz * slopeAng;
      cottage.add(barge);
    }
  }

  // 5) Half-timber framing beams (corners, wall plates, and rustic cross-braces on side gables!)
  const addBeam = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), timberMat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    cottage.add(m);
  };

  // Vertical corner posts & horizontal eaves beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBeam(sx * (W * 0.5 + 0.02), 0.35 + H * 0.5, sz * (D * 0.5 + 0.02), 0.22, H + 0.1, 0.22);
    }
    // Side eaves plate & gable tie beam
    addBeam(sx * (W * 0.5 + 0.03), 0.35 + H, 0, 0.18, 0.22, D + 0.2);
    addBeam(sx * (W * 0.5 + 0.03), 0.35 + H + 1.15, 0, 0.14, 0.16, D * 0.56);
    // Side vertical stud + diagonal timber braces in gable
    addBeam(sx * (W * 0.5 + 0.03), 0.35 + H + roofPeak * 0.48, 0, 0.14, roofPeak * 0.92, 0.16);
    addBeam(sx * (W * 0.5 + 0.03), 0.35 + H + 0.65, -0.82, 0.13, 1.35, 0.13, 0.42, 0, 0);
    addBeam(sx * (W * 0.5 + 0.03), 0.35 + H + 0.65, 0.82, 0.13, 1.35, 0.13, -0.42, 0, 0);
    // Lower side horizontal timber
    addBeam(sx * (W * 0.5 + 0.03), 1.65, 0, 0.14, 0.16, D + 0.1);
  }
  // Front & back eaves lintel beams
  for (const sz of [-1, 1]) {
    addBeam(0, 0.35 + H - 0.06, sz * (D * 0.5 + 0.03), W + 0.2, 0.22, 0.18);
  }

  // 6) Signature Central Front Dormer with blue-slate pitched mini-roof & glowing mullioned window!
  const dormer = new THREE.Group();
  dormer.position.set(0.15, 0.35 + H + 0.48, D * 0.5 - 0.18);
  const dormerW = 1.65;
  const dormerH = 1.38;
  const dormerD = 1.55;
  const dormerBox = new THREE.Mesh(new THREE.BoxGeometry(dormerW, dormerH, dormerD), wallMat);
  dormerBox.position.set(0, dormerH * 0.5, -dormerD * 0.28);
  dormerBox.castShadow = true;
  dormer.add(dormerBox);

  // Dormer front triangular gable
  const dShape = new THREE.Shape();
  dShape.moveTo(-dormerW * 0.5, 0);
  dShape.lineTo(dormerW * 0.5, 0);
  dShape.lineTo(0, 0.98);
  dShape.closePath();
  const dGable = new THREE.Mesh(new THREE.ExtrudeGeometry(dShape, { depth: dormerD, bevelEnabled: false }), wallMat);
  dGable.position.set(0, dormerH, -dormerD * 0.78);
  dormer.add(dGable);

  // Dormer blue-slate roof
  const dormerRoof = createGableRoofMesh(dormerW, dormerD + 0.2, 1.02, 0.34, 0.28, roofMat);
  dormerRoof.position.set(0, dormerH - 0.04, -dormerD * 0.28);
  dormer.add(dormerRoof);

  // Dormer timber trim & warm glowing window
  const dWin = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.92), windowMat);
  dWin.position.set(0, 0.72, dormerD * 0.23);
  dormer.add(dWin);
  const dSill = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.11, 0.18), timberMat);
  dSill.position.set(0, 0.22, dormerD * 0.24);
  dormer.add(dSill);
  // Dormer vertical timber corner strips
  for (const sx of [-1, 1]) {
    const dt = new THREE.Mesh(new THREE.BoxGeometry(0.12, dormerH, 0.12), timberMat);
    dt.position.set(sx * (dormerW * 0.5 + 0.01), dormerH * 0.5, dormerD * 0.2);
    dormer.add(dt);
  }
  cottage.add(dormer);

  // 7) Front Arched Wooden Door + Stone Porch Surround + 3 Curved Stone Steps
  const doorX = 0.28;
  const doorArch = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.08, 0.26), stoneMat);
  doorArch.position.set(doorX, 0.35 + 1.04, D * 0.5 + 0.06);
  doorArch.castShadow = true;
  cottage.add(doorArch);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.88, 0.14), doorWoodMat);
  doorPanel.position.set(doorX, 0.35 + 0.94, D * 0.5 + 0.14);
  cottage.add(doorPanel);

  // Wrought-iron hinge straps & ring handle on door
  for (const hy of [0.85, 1.78]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.04), ironMat);
    strap.position.set(doorX - 0.16, hy, D * 0.5 + 0.22);
    cottage.add(strap);
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), ironMat);
  handle.position.set(doorX + 0.34, 1.25, D * 0.5 + 0.23);
  cottage.add(handle);

  // Stone porch steps leading down to path
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.55 + st * 0.24, 0.14, 0.36), stoneMat);
    step.position.set(doorX, 0.30 - st * 0.12, D * 0.5 + 0.28 + st * 0.28);
    step.receiveShadow = true;
    step.castShadow = true;
    cottage.add(step);
  }

  // 8) Glowing Ground-Floor & Side Windows
  const addWindow = (x: number, y: number, z: number, ry: number, w = 0.96, h = 0.96) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.14), timberMat);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat);
    pane.position.z = 0.08;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.1, 0.24), stoneMat);
    sill.position.set(0, -h * 0.5 - 0.08, 0.05);
    wg.add(frame, pane, sill);
    cottage.add(wg);
  };

  // Front-left cozy lit window
  addWindow(-1.42, 1.62, D * 0.5 + 0.02, 0, 1.02, 0.96);
  // Right-side twin lower windows & upper gable window (clearly visible from ref 01 & ref 02!)
  addWindow(W * 0.5 + 0.02, 1.62, 0.85, Math.PI / 2, 0.82, 0.92);
  addWindow(W * 0.5 + 0.02, 1.62, -0.85, Math.PI / 2, 0.82, 0.92);
  addWindow(W * 0.5 + 0.02, 3.72, 0, Math.PI / 2, 0.68, 0.78);
  // Left-side window (visible while walking past the back side of the cottage)
  addWindow(-W * 0.5 - 0.02, 1.62, 0.2, -Math.PI / 2, 0.88, 0.92);
  addWindow(-W * 0.5 - 0.02, 3.72, 0, -Math.PI / 2, 0.68, 0.78);

  // 9) Warm Glowing Porch Wall Lantern beside front door
  const porchLanternPos = new THREE.Vector3(doorX + 0.94, 2.08, D * 0.5 + 0.28);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.28), ironMat);
  bracket.position.set(porchLanternPos.x, porchLanternPos.y + 0.18, D * 0.5 + 0.14);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 6), ironMat);
  lanternCap.position.set(porchLanternPos.x, porchLanternPos.y + 0.11, porchLanternPos.z);
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.24, 6), lanternGlassMat);
  lanternBody.position.copy(porchLanternPos);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.06, 6), ironMat);
  lanternBase.position.set(porchLanternPos.x, porchLanternPos.y - 0.14, porchLanternPos.z);
  cottage.add(bracket, lanternCap, lanternBody, lanternBase);

  const porchLight = new THREE.PointLight(0xff9d2e, 5.4, 10.5, 1.7);
  porchLight.position.set(porchLanternPos.x, porchLanternPos.y, porchLanternPos.z + 0.18);
  const porchHalo = createLanternHaloMesh(0.42);
  porchHalo.position.copy(porchLanternPos);
  cottage.add(porchLight, porchHalo);
  lanternLights.push({ light: porchLight, baseIntensity: 5.4, phase: 1.7 });

  // Small projecting timber hood & stone keystone above front doorway (refines cottage close-up!)
  const doorHood = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 0.42), timberMat);
  doorHood.position.set(doorX, 2.48, D * 0.5 + 0.16);
  doorHood.castShadow = true;
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.3), stoneMat);
  keystone.position.set(doorX, 2.34, D * 0.5 + 0.08);
  cottage.add(doorHood, keystone);

  // 10) Stone Chimney rising from right roof slope
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.2, 0.76), stoneMat);
  chimney.position.set(1.85, 4.95, -0.55);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.92), stoneMat);
  chimneyCap.position.set(1.85, 6.08, -0.55);
  cottage.add(chimney, chimneyCap);

  // 11) Rustic Wooden Barrel resting next to front door (signature tiny detail in BOTH ref 01 & 02!)
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(doorX + 1.08, 0.72, D * 0.5 + 0.42);
  const barrelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.72, 12), doorWoodMat);
  barrelBody.castShadow = true;
  barrelBody.receiveShadow = true;
  barrelGroup.add(barrelBody);
  for (const hy of [-0.22, 0.0, 0.22]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.255 - Math.abs(hy) * 0.06, 0.014, 6, 14), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    barrelGroup.add(hoop);
  }
  cottage.add(barrelGroup);

  // 12) Dense cascading green ivy vines trailing naturally along eaves and corner masonry
  const ivyMat = new THREE.MeshStandardMaterial({
    map: textures.oakLeafMap,
    color: 0x6ba632,
    alphaTest: 0.4,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const ivyRng = createRng(5521);
  const ivyCard = new THREE.PlaneGeometry(0.62, 0.62);
  const ivySpots: ReadonlyArray<[number, number, number]> = [
    [1.1, 2.86, D * 0.5 + 0.15],
    [1.45, 2.82, D * 0.5 + 0.16],
    [1.82, 2.74, D * 0.5 + 0.16],
    [2.12, 2.55, D * 0.5 + 0.16],
    [2.32, 2.25, D * 0.5 + 0.16],
    [2.42, 1.92, D * 0.5 + 0.15],
    [2.48, 1.56, D * 0.5 + 0.15],
    [2.44, 1.18, D * 0.5 + 0.15],
    [2.36, 0.85, D * 0.5 + 0.15],
    [-0.42, 2.88, D * 0.5 + 0.15],
    [-0.82, 2.84, D * 0.5 + 0.16],
    [-1.22, 2.78, D * 0.5 + 0.15],
    [0.52, 2.86, D * 0.5 + 0.15],
    [W * 0.5 + 0.13, 2.65, 1.55],
    [W * 0.5 + 0.13, 2.25, 1.78],
    [W * 0.5 + 0.13, 1.82, 1.86],
    [W * 0.5 + 0.13, 1.38, 1.76],
    [W * 0.5 + 0.13, 0.96, 1.65],
  ];
  for (const [ix, iy, iz] of ivySpots) {
    const m = new THREE.Mesh(ivyCard, ivyMat);
    m.position.set(ix, iy, iz);
    m.rotation.set((ivyRng() - 0.5) * 0.35, (ix > W * 0.45 ? Math.PI / 2 : 0) + (ivyRng() - 0.5) * 0.4, ivyRng() * Math.PI);
    const sc = 0.85 + ivyRng() * 0.6;
    m.scale.setScalar(sc);
    cottage.add(m);
  }

  cottage.updateMatrixWorld(true);
  const toCottage = cottage.matrixWorld.clone().invert();
  const batches = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();
  cottage.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material) || object.material.transparent) return;
    const attributes = object.geometry.attributes as Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
    const attrs = Object.entries(attributes)
      .map(([name, attr]) => `${name}:${attr.itemSize}:${attr.normalized}`)
      .sort()
      .join(',');
    const key = `${object.material.uuid}|${object.castShadow}|${object.receiveShadow}|${object.geometry.index ? 'indexed' : 'nonindexed'}|${attrs}`;
    const batch: { material: THREE.Material; meshes: THREE.Mesh[] } =
      batches.get(key) ?? { material: object.material, meshes: [] };
    batch.meshes.push(object);
    batches.set(key, batch);
  });
  const sourceGeometries = new Set<THREE.BufferGeometry>();
  for (const { material, meshes } of batches.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      geometry.applyMatrix4(toCottage.clone().multiply(mesh.matrixWorld));
      return geometry;
    });
    const merged = mergeGeometries(parts, false);
    parts.forEach((geometry) => geometry.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = meshes[0].castShadow;
    mesh.receiveShadow = meshes[0].receiveShadow;
    cottage.add(mesh);
    meshes.forEach((source) => sourceGeometries.add(source.geometry));
    meshes.forEach((source) => source.parent?.remove(source));
  }
  const remainingGeometries = new Set<THREE.BufferGeometry>();
  cottage.traverse((object) => {
    if (object instanceof THREE.Mesh) remainingGeometries.add(object.geometry);
  });
  sourceGeometries.forEach((geometry) => {
    if (!remainingGeometries.has(geometry)) geometry.dispose();
  });

  return cottage;
}

/** Builds the curved rustic wooden 2-rail garden fence merged into 1 single draw call. */
function buildWoodenFence(textures: ForestTextures): THREE.Group {
  const fence = new THREE.Group();
  fence.name = 'CottageWoodenFence';
  const rng = createRng(6219);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormal,
    color: 0xd9be98,
    roughness: 0.86,
  });

  const postGeom = new THREE.CylinderGeometry(0.068, 0.082, 1.05, 7);
  const railGeom = new THREE.CylinderGeometry(0.038, 0.042, 1, 6);
  railGeom.rotateZ(Math.PI / 2);

  const runs: ReadonlyArray<{ startDeg: number; endDeg: number; segments: number }> = [
    { startDeg: 35, endDeg: 74, segments: 6 },
    { startDeg: 85, endDeg: 118, segments: 5 },
  ];

  const fenceR = 13.88;
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const parts: THREE.BufferGeometry[] = [];
  const dummy = new THREE.Object3D();

  for (const run of runs) {
    const postPositions: THREE.Vector3[] = [];
    for (let i = 0; i <= run.segments; i++) {
      const deg = run.startDeg + ((run.endDeg - run.startDeg) * i) / run.segments;
      const rad = (deg * Math.PI) / 180;
      const r = fenceR + (rng() - 0.5) * 0.08;
      const x = Math.cos(rad) * r;
      const z = Math.sin(rad) * r;
      const y = sampleTerrainHeight(x, z);
      postPositions.push(new THREE.Vector3(x, y, z));

      dummy.position.set(x, y + 0.44, z);
      dummy.rotation.set((rng() - 0.5) * 0.07, rng() * Math.PI, (rng() - 0.5) * 0.07);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      parts.push(postGeom.clone().applyMatrix4(dummy.matrix));
    }

    for (let i = 0; i < postPositions.length - 1; i++) {
      pA.copy(postPositions[i]);
      pB.copy(postPositions[i + 1]);
      const dist = pA.distanceTo(pB);
      const yaw = -Math.atan2(pB.z - pA.z, pB.x - pA.x);

      for (const railH of [0.36, 0.76]) {
        mid.copy(pA).lerp(pB, 0.5);
        dummy.position.set(mid.x, mid.y + railH, mid.z);
        dummy.scale.set(dist + 0.08, 1, 1);
        dummy.rotation.set(0, yaw, Math.atan2(pB.y - pA.y, dist) + (rng() - 0.5) * 0.025);
        dummy.updateMatrix();
        parts.push(railGeom.clone().applyMatrix4(dummy.matrix));
      }
    }
  }

  postGeom.dispose();
  railGeom.dispose();
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const fenceMesh = new THREE.Mesh(merged, woodMat);
  fenceMesh.castShadow = true;
  fenceMesh.receiveShadow = true;
  fence.add(fenceMesh);

  return fence;
}

/** Builds the iconic left-side wooden lantern post with hanging glowing warm lantern (ref 01). */
function buildWoodenLanternPost(
  textures: ForestTextures,
  lanternLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }>
): { group: THREE.Group; hangingPivot: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'WoodenLanternPost';

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormal,
    color: 0xd4b68c,
    roughness: 0.84,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x201d1a,
    roughness: 0.42,
    metalness: 0.84,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.lanternGlassMap,
    emissiveMap: textures.lanternGlassMap,
    color: 0xffd27a,
    emissive: new THREE.Color(0xff8e1c),
    emissiveIntensity: 1.85,
    roughness: 0.16,
  });

  // Stepped square base collar
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.32), woodMat);
  plinth.position.y = 0.2;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main tall square timber post
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.21, 2.85, 0.21), woodMat);
  post.position.y = 1.42;
  post.castShadow = true;
  post.receiveShadow = true;
  group.add(post);

  // Horizontal cross-arm projecting toward the stone trail (+X local)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.15, 0.16), woodMat);
  arm.position.set(0.42, 2.66, 0);
  arm.castShadow = true;
  group.add(arm);

  // Diagonal timber knee brace supporting the cross-arm
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.11, 0.11), woodMat);
  brace.position.set(0.32, 2.34, 0);
  brace.rotation.z = Math.PI / 4;
  brace.castShadow = true;
  group.add(brace);

  // Hanging wrought-iron lantern pivot for gentle breeze sway
  const hangingPivot = new THREE.Group();
  hangingPivot.position.set(0.84, 2.58, 0);
  group.add(hangingPivot);

  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6), ironMat);
  hook.position.y = -0.12;
  const topCap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), ironMat);
  topCap.position.y = -0.28;
  const coreGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.095, 0.32, 6), glassMat);
  coreGlass.position.y = -0.5;
  const bottomCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.05, 0.08, 6), ironMat);
  bottomCap.position.y = -0.7;
  hangingPivot.add(hook, topCap, coreGlass, bottomCap);

  // Thin iron corner ribs around the lantern glass
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 4), ironMat);
    rib.position.set(Math.cos(a) * 0.12, -0.5, Math.sin(a) * 0.12);
    hangingPivot.add(rib);
  }

  const light = new THREE.PointLight(0xff9a28, 6.4, 12.0, 1.65);
  light.position.set(0, -0.5, 0);
  const postHalo = createLanternHaloMesh(0.56);
  postHalo.position.set(0, -0.5, 0);
  hangingPivot.add(light, postHalo);
  lanternLights.push({ light, baseIntensity: 6.4, phase: 0.4 });

  return { group, hangingPivot };
}

/**
 * Builds the terraced rocky stream, frothy animated 2-step waterfall cascade, and shimmering reflective pool
 * nestled inside the right side of the clearing (signature water feature of ref 01).
 */
function buildTerracedStream(
  textures: ForestTextures,
  rockGeom: THREE.BufferGeometry,
  rockMat: THREE.Material,
  sunDir: THREE.Vector3
): { group: THREE.Group; updateWater: (elapsed: number) => void } {
  const group = new THREE.Group();
  group.name = 'TerracedGladeStream';
  const timeUniform = { value: 0 };

  // Custom GLSL reflective sunlit stream water shader with animated ripples, Fresnel sky glint & cascade foam
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: timeUniform,
      uNormalMap: { value: textures.waterNormal },
      uSunDir: { value: sunDir.clone().normalize() },
      uDeepColor: { value: new THREE.Color(0x1f5c6e) },
      uShallowColor: { value: new THREE.Color(0x4ea3ad) },
      uSkyColor: { value: new THREE.Color(0xc2e6f5) },
      uCanopyColor: { value: new THREE.Color(0x3a6427) },
      uFoamColor: { value: new THREE.Color(0xf7fcff) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNormalMap;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uCanopyColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Dual scrolling ripple normal lookup
        vec2 uv1 = vWorldPos.xz * 0.30 + vec2(uTime * 0.14, -uTime * 0.09);
        vec2 uv2 = vWorldPos.xz * 0.46 + vec2(-uTime * 0.11, uTime * 0.16);
        vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
        vec3 N = normalize(vec3((n1.x + n2.x) * 0.30, 1.0, (n1.y + n2.y) * 0.30));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.75);

        // Edge feathering + shoreline foam mask from UV distance to center
        float edgeDist = length((vUv - 0.5) * 2.0);
        float alpha = smoothstep(1.02, 0.72, edgeDist);
        if (alpha < 0.02) discard;

        // Water body color: shallow turquoise edges -> rich woodland mountain teal center
        vec3 waterCol = mix(uDeepColor, uShallowColor, smoothstep(0.18, 0.85, edgeDist));

        // Subtle forest canopy & sunlit sky reflection modulated by wave tilt
        float skyPatch = smoothstep(-0.18, 0.32, N.x * 1.4 + N.z * 0.9 + (0.5 - edgeDist) * 0.45);
        vec3 envRefl = mix(uCanopyColor, uSkyColor, skyPatch);
        waterCol = mix(waterCol, envRefl, clamp(fresnel * 0.82 + 0.14, 0.0, 0.88));

        // Crisp sparkling sun specular highlights + soft golden ripple glint
        vec3 H = normalize(uSunDir + V);
        float specSharp = pow(max(dot(N, H), 0.0), 110.0);
        float specBroad = pow(max(dot(N, H), 0.0), 24.0);
        waterCol += vec3(1.0, 0.97, 0.84) * (specSharp * 1.65 + specBroad * 0.24);

        // Rich lacy whitewater foam & radiating step ripples near cascade inflow + banks
        float foamNoise1 = sin(vWorldPos.x * 5.6 + uTime * 3.8) * cos(vWorldPos.z * 5.1 - uTime * 3.1) * 0.5 + 0.5;
        float foamNoise2 = sin((vWorldPos.x - vWorldPos.z) * 9.5 + uTime * 5.2) * 0.5 + 0.5;
        float lacyFoam = foamNoise1 * 0.6 + foamNoise2 * 0.4;
        float rippleRings = pow(0.5 + 0.5 * sin(vUv.x * 30.0 - uTime * 5.4 + foamNoise1 * 2.4), 3.0) * smoothstep(0.58, 0.10, vUv.x);
        float inflowFoam = smoothstep(0.44, 0.03, vUv.x) * (0.48 + 0.52 * lacyFoam) + rippleRings * 0.32;
        float rimFoam = smoothstep(0.66, 0.92, edgeDist) * lacyFoam * 0.36;
        float foam = clamp(inflowFoam + rimFoam, 0.0, 0.95);
        waterCol = mix(waterCol, uFoamColor, foam);

        gl_FragColor = vec4(waterCol, alpha * (0.85 + foam * 0.15));
      }
    `,
  });

  // Animated frothy waterfall sheet shader (scrolling streaks of aerated whitewater + rounded crest glow)
  const cascadeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: timeUniform,
      uWaterTint: { value: new THREE.Color(0x8fd2e0) },
      uFoamTint: { value: new THREE.Color(0xf9feff) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterTint;
      uniform vec3 uFoamTint;
      varying vec2 vUv;
      varying vec3 vNormalW;

      void main() {
        float flowV = vUv.y + uTime * 2.45;
        float streak1 = sin(vUv.x * 24.0 + sin(flowV * 5.2) * 1.45) * 0.5 + 0.5;
        float streak2 = cos(vUv.x * 46.0 - flowV * 9.8) * 0.5 + 0.5;
        float bubbles = sin(vUv.x * 34.0 + vUv.y * 22.0 + uTime * 6.5) * 0.5 + 0.5;
        // Aerated whitewater catches light on the rounded rollover crest (vUv.y ~ 0.65..0.92) & plunges into splash
        float crestFoam = smoothstep(0.55, 0.88, vUv.y) * smoothstep(1.02, 0.84, vUv.y) * 0.72;
        float splashFoam = smoothstep(0.38, 0.04, vUv.y) * 0.75;
        float foam = clamp(streak1 * 0.52 + streak2 * 0.30 + bubbles * 0.22 + crestFoam + splashFoam, 0.0, 1.0);

        // Soft organic feathering on sides, top lip (blends invisibly into upper pool!), and bottom plunge
        float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float topFeather = smoothstep(1.0, 0.84, vUv.y);
        float bottomFeather = smoothstep(0.0, 0.10, vUv.y);
        float upLight = 0.88 + 0.18 * clamp(vNormalW.y, 0.0, 1.0);
        vec3 col = mix(uWaterTint, uFoamTint, foam) * upLight;
        float alpha = edgeFade * topFeather * bottomFeather * (0.72 + foam * 0.28);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Helper for rounded rollover waterfall spill sheet (arches cleanly off upper pool lip without a straight cut edge)
  const createCascadeSheet = (width: number, dropH: number, curveOut: number) => {
    const geom = new THREE.PlaneGeometry(width, dropH, 16, 16);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i); // -dropH/2 .. +dropH/2
      const u = x / Math.max(0.001, width * 0.5); // -1 .. +1
      const t = (y + dropH * 0.5) / dropH; // 0 bottom splash .. 1 back onto upper pool lip

      // Smooth rounded crest rollover: water glides forward off the upper pool (-Z), rounds the lip, and falls (+Z)
      const crestAngle = (1 - t) * Math.PI * 0.52;
      const lipUndulate = (Math.sin(u * 4.2) * 0.03 + Math.cos(u * 7.8) * 0.015) * (1 - u * u);
      const sideArchDrop = u * u * 0.065 * t;

      // Height stays high along the rounded upper crest (t=0.7..1.0), then plunges smoothly downward
      const newY = dropH * (Math.cos(crestAngle) * 0.52 - 0.02 + (t - 0.5) * 0.06) + lipUndulate - sideArchDrop;
      // Z starts tucked back onto upper pool (-curveOut*0.75 at t=1) and arcs smoothly outward (+curveOut*0.85 at t=0)
      const newZ = (Math.sin(crestAngle) * 1.55 - 0.72) * curveOut + lipUndulate * 1.4;

      pos.setXYZ(i, x, newY, newZ);
    }
    geom.computeVertexNormals();
    return new THREE.Mesh(geom, cascadeMat);
  };

  // Tier 1: Elevated upper rocky spring pool (y = 0.88) clearly visible above glade grass from ref 01!
  const upperPool = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), waterMat);
  upperPool.rotation.x = -Math.PI / 2;
  upperPool.rotation.z = -0.35;
  upperPool.position.set(2.45, 0.88, 3.8);
  group.add(upperPool);

  // Cascade Drop 1: Upper -> Middle tier (angled toward ref-01 establishing camera!)
  const drop1 = createCascadeSheet(1.75, 0.44, 0.30);
  drop1.position.set(1.42, 0.68, 4.46);
  drop1.rotation.y = -Math.PI * 0.62;
  group.add(drop1);

  // Tier 2: Middle terraced sparkling basin (y = 0.48)
  const midPool = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.35), waterMat);
  midPool.rotation.x = -Math.PI / 2;
  midPool.rotation.z = -0.22;
  midPool.position.set(0.28, 0.48, 5.22);
  group.add(midPool);

  // Cascade Drop 2: Wide dramatic frothy whitewater waterfall facing ref-01 camera!
  const drop2 = createCascadeSheet(2.25, 0.44, 0.34);
  drop2.position.set(-0.92, 0.28, 5.72);
  drop2.rotation.y = -Math.PI * 0.56;
  group.add(drop2);

  // Tier 3: Wide shimmering reflective lower glade pool (y = 0.10)
  const mainPool = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.9), waterMat);
  mainPool.rotation.x = -Math.PI / 2;
  mainPool.rotation.z = 0.08;
  mainPool.position.set(-3.65, 0.10, 6.08);
  group.add(mainPool);

  // Soft feathery animated GLSL whitewater foam cushions at cascade splash bases (zero hard circle edges!)
  const splashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: timeUniform,
      uColor: { value: new THREE.Color(0xf6fcff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);
        float ripple = sin(ang * 5.0 + uTime * 3.2) * 0.12 + cos(ang * 9.0 - uTime * 4.5) * 0.08;
        float foam = smoothstep(0.95, 0.18, r + ripple);
        float bubbles = 0.72 + 0.28 * sin(r * 16.0 - uTime * 6.5 + ang * 3.0);
        float alpha = foam * bubbles * 0.85;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const splashSpots: Array<{ mesh: THREE.Mesh; baseScale: number; phase: number }> = [];
  const splashCoords: ReadonlyArray<[number, number, number, number]> = [
    [1.24, 0.50, 4.62, 0.82],
    [-1.12, 0.13, 5.84, 1.15],
    [-1.34, 0.12, 5.42, 0.82],
  ];
  for (let i = 0; i < splashCoords.length; i++) {
    const [sx, sy, sz, sc] = splashCoords[i];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sc * 2, sc * 1.65), splashMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx, sy, sz);
    group.add(m);
    splashSpots.push({ mesh: m, baseScale: 1, phase: i * 1.9 });
  }

  // Mossy wet stream rocks lining the cascade steps & banks (InstancedMesh)
  const rng = createRng(7331);
  const bankRocks: ReadonlyArray<[number, number, number, number]> = [
    // Upper spring rocks supporting Tier 1 (y ~ 0.88)
    [3.5, 0.86, 3.2, 1.05],
    [3.1, 0.82, 4.7, 0.88],
    [2.1, 0.84, 2.8, 0.94],
    [1.7, 0.72, 3.5, 0.82],
    // Drop 1 rocky cheeks
    [2.02, 0.66, 5.15, 0.80],
    [1.05, 0.68, 3.92, 0.85],
    // Middle pool ledges (y ~ 0.48)
    [1.02, 0.48, 6.25, 0.72],
    [0.12, 0.50, 4.18, 0.78],
    [-0.35, 0.44, 6.65, 0.68],
    // Drop 2 rocky cheeks framing the main waterfall
    [-0.52, 0.36, 4.65, 0.88],
    [-0.48, 0.36, 6.92, 0.86],
    [-1.32, 0.16, 4.55, 0.58],
    // Lower pool mossy shore boulders & wet cobbles (kept lower on camera-facing bank so water stays prominent!)
    [-2.15, 0.08, 4.25, 0.46],
    [-3.15, 0.06, 4.18, 0.40],
    [-4.35, 0.06, 4.28, 0.44],
    [-5.65, 0.08, 4.68, 0.54],
    [-6.65, 0.10, 5.65, 0.62],
    [-6.35, 0.10, 7.15, 0.58],
    [-4.85, 0.08, 7.85, 0.54],
    [-3.35, 0.08, 8.05, 0.60],
    [-1.95, 0.10, 7.72, 0.56],
    [-1.15, 0.14, 7.32, 0.52],
    // Wet mid-stream stepping stones
    [-1.9, 0.08, 5.8, 0.32],
    [-2.8, 0.07, 6.45, 0.30],
    [-4.1, 0.06, 5.95, 0.34],
    [0.15, 0.45, 5.35, 0.28],
  ];

  const streamRockInst = new THREE.InstancedMesh(rockGeom, rockMat, bankRocks.length);
  streamRockInst.name = 'StreamBankRocks';
  streamRockInst.castShadow = true;
  streamRockInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bankRocks.length; i++) {
    const [rx, ry, rz, sc] = bankRocks[i];
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    dummy.scale.set(sc * (0.9 + rng() * 0.35), sc * (0.55 + rng() * 0.35), sc * (0.85 + rng() * 0.35));
    dummy.updateMatrix();
    streamRockInst.setMatrixAt(i, dummy.matrix);
  }
  streamRockInst.instanceMatrix.needsUpdate = true;
  group.add(streamRockInst);

  return {
    group,
    updateWater(elapsed: number) {
      timeUniform.value = elapsed;
      for (const sp of splashSpots) {
        const pulse = 1 + Math.sin(elapsed * 4.8 + sp.phase) * 0.14;
        sp.mesh.scale.set(pulse, pulse * 0.78, 1);
      }
    },
  };
}

export function createLandmarks(textures: ForestTextures, sunDir: THREE.Vector3): LandmarksHandle {
  const group = new THREE.Group();
  group.name = 'ForestLandmarks';

  const lanternLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }> = [];

  // Shared mossy rock geometry & material: higher subdivision (detail=4) for the 6 foreground hero boulders
  const streamRockGeom = createMossyBoulderGeometry(9001, 3);
  const heroRockGeom = createMossyBoulderGeometry(9001, 4);
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.mossyRockMap,
    normalMap: textures.mossyRockNormal,
    normalScale: new THREE.Vector2(0.92, 0.92),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  // 1) Medieval Blue-Roofed Cottage at (+3.2, 0.34, +16.2)
  // Oriented toward (-0.18, 0, -0.98) so BOTH ref-01 and ref-02 get the signature 3/4 facade + dormer + blue roof!
  const cottagePos = new THREE.Vector3(3.2, sampleTerrainHeight(3.2, 16.2), 16.2);
  const cottage = buildMedievalCottage(textures, lanternLights);
  cottage.position.copy(cottagePos);
  cottage.rotation.y = Math.atan2(-0.18, -0.98);
  group.add(cottage);

  // 2) Rustic Wooden 2-Rail Garden Fence along outer path in front of cottage
  group.add(buildWoodenFence(textures));

  // 3) Wooden Lantern Post at (-11.4, 0, -8.2) (signature left landmark of ref 01)
  const lanternPostPos = new THREE.Vector3(-11.4, sampleTerrainHeight(-11.4, -8.2), -8.2);
  const { group: lanternPost, hangingPivot } = buildWoodenLanternPost(textures, lanternLights);
  lanternPost.position.copy(lanternPostPos);
  // Arm points inward toward the circular path (+X, +Z)
  lanternPost.rotation.y = -Math.atan2(8.2, 11.4);
  group.add(lanternPost);

  // 4) Terraced Glade Stream & Frothy Waterfall Cascade
  const { group: streamGroup, updateWater } = buildTerracedStream(textures, streamRockGeom, rockMat, sunDir);
  group.add(streamGroup);

  // 5) Hero Mossy Boulders (ref-01 glade pair, foreground mushroom boulders, ref-02 left boulders, forest accents)
  interface BoulderSpec {
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
  }
  const boulders: BoulderSpec[] = [
    // Ref-01 Center-Front Glade Iconic Mossy Boulder Pair
    { x: -5.3, z: -0.7, sx: 1.55, sy: 1.12, sz: 1.32, ry: 0.6 },
    { x: -4.4, z: -4.7, sx: 1.35, sy: 0.96, sz: 1.18, ry: 2.1 },
    // Ref-01 Foreground-Left Toadstool Mossy Boulder (bottom-left corner)
    { x: -15.0, z: -7.1, sx: 1.48, sy: 0.95, sz: 1.25, ry: 1.2 },
    // Ref-01 Foreground-Right Mossy Boulder (bottom-right corner)
    { x: -14.8, z: -0.5, sx: 1.32, sy: 0.92, sz: 1.15, ry: 2.8 },
    // Ref-02 Gameplay Spawn Left Foreground & Midground Mossy Boulders
    { x: 14.3, z: 1.6, sx: 1.28, sy: 0.85, sz: 1.1, ry: 0.9 },
    { x: 15.4, z: 5.2, sx: 1.18, sy: 0.88, sz: 1.05, ry: 3.4 },
    // Accent boulders around central oak, cottage yard, and outer glade
    { x: 4.5, z: 2.2, sx: 1.05, sy: 0.72, sz: 0.95, ry: 1.8 },
    { x: 4.6, z: -4.4, sx: 1.12, sy: 0.78, sz: 1.02, ry: 4.1 },
    { x: -0.8, z: 14.3, sx: 0.95, sy: 0.68, sz: 0.88, ry: 0.4 },
    { x: 9.2, z: 12.8, sx: 1.02, sy: 0.72, sz: 0.92, ry: 2.3 },
    { x: -13.6, z: 7.4, sx: 1.18, sy: 0.82, sz: 1.04, ry: 5.1 },
    { x: 13.8, z: -7.6, sx: 1.25, sy: 0.85, sz: 1.12, ry: 1.5 },
    { x: 2.2, z: -15.4, sx: 1.32, sy: 0.92, sz: 1.18, ry: 3.7 },
    { x: -8.6, z: -14.2, sx: 1.1, sy: 0.76, sz: 0.98, ry: 0.2 },
  ];

  const heroBoulders = boulders.slice(0, 6);
  const accentBoulders = boulders.slice(6);

  const heroBoulderInst = new THREE.InstancedMesh(heroRockGeom, rockMat, heroBoulders.length);
  heroBoulderInst.name = 'HeroMossyBoulders';
  heroBoulderInst.castShadow = true;
  heroBoulderInst.receiveShadow = true;

  const accentBoulderInst = new THREE.InstancedMesh(streamRockGeom, rockMat, accentBoulders.length);
  accentBoulderInst.name = 'AccentMossyBoulders';
  accentBoulderInst.castShadow = true;
  accentBoulderInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const populateBoulders = (inst: THREE.InstancedMesh, list: BoulderSpec[]) => {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const y = sampleTerrainHeight(b.x, b.z) + b.sy * 0.22;
      dummy.position.set(b.x, y, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  };
  populateBoulders(heroBoulderInst, heroBoulders);
  populateBoulders(accentBoulderInst, accentBoulders);
  group.add(heroBoulderInst, accentBoulderInst);

  return {
    group,
    streamPosition: new THREE.Vector3(-1.4, 0.2, 5.8),
    cottagePosition: cottagePos,
    lanternPostPosition: lanternPostPos,
    update(elapsed: number) {
      updateWater(elapsed);
      // Gentle natural breeze sway on the hanging wooden-post lantern
      hangingPivot.rotation.z = Math.sin(elapsed * 1.65) * 0.032;
      hangingPivot.rotation.x = Math.cos(elapsed * 1.15) * 0.018;
      // Subtle organic candle/flame warmth flicker on lanterns
      for (const l of lanternLights) {
        const flicker =
          1 +
          Math.sin(elapsed * 7.2 + l.phase) * 0.055 +
          Math.sin(elapsed * 13.7 + l.phase * 2.1) * 0.03;
        l.light.intensity = l.baseIntensity * flicker;
      }
    },
  };
}
