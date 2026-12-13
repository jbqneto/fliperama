import * as THREE from 'three';
import {
  createArticulatedGauntletGeometry,
  createBroadswordGroup,
  createCuirassGeometry,
  createCurvedTassetGeometry,
  createDrapedCowlGeometry,
  createEightPointStarGeometry,
  createGorgetRingGeometry,
  createJointCopGeometry,
  createPauldronLameGeometry,
  createPauldronShellGeometry,
  createPleatedCapeGeometry,
  createSabatonGeometry,
  createSculptedHeadGeometry,
  createSculptedLimbPlateGeometry,
  createTabardGeometry,
  createWavyHairGeometry,
  type PleatedCapeData,
} from './KnightGeometry.ts';
import { createKnightSdfHeadPoc, isSdfHeadPocEnabled } from './KnightSdfPoc.ts';
import { createKnightTextures } from './KnightTextures.ts';

export interface Character {
  root: THREE.Group;
  update(dt: number, speed: number): void;
  setQualityPreset?(preset: 'recommended' | 'high'): void;
  dispose(): void;
}

/**
 * Heroic medieval Knight faithful to references 02–05 (P2-01 parametric evolution):
 * - Grounded feet at y = 0.00, height ~1.82 m, forward +Z, right arm -X holding jeweled broadsword.
 * - Per-texel metalnessMap + roughnessMap separating brushed steel, dark engraved grooves, burnished gold & matte velvet.
 * - High-definition anatomical armor + joint gussets + articulated gothic gauntlets + 3D sculpted eyelids/nose/lips/beard.
 * - Pleated royal crimson velvet cape with velvety Fresnel sheen & metallic gold rampant lion (NEVER via SDF).
 * - Optional isolated `?knight=sdf` PoC (head/beard/hair ONLY via Surface Nets) with zero cost on default knight.
 * - `castShadow = false` / `receiveShadow = true` per P2 static-bake + dynamic contact shadow contract.
 */
export function createKnight(): Character {
  const root = new THREE.Group();
  root.name = 'HeroKnight';

  const textures = createKnightTextures();
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  // =========================================================================
  // PBR MATERIALS (metalness: 1 & roughness: 1 driven per-texel by maps!)
  // =========================================================================
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.steelMap,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.steelRoughness,
      metalnessMap: textures.steelMetalness,
      color: 0xece7de,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.38,
    })
  );

  const cuirassMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.cuirassMap,
      normalMap: textures.cuirassNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: textures.cuirassRoughness,
      metalnessMap: textures.cuirassMetalness,
      color: 0xf0ebe2,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.44,
    })
  );

  const pauldronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pauldronMap,
      normalMap: textures.pauldronNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: textures.pauldronRoughness,
      metalnessMap: textures.pauldronMetalness,
      color: 0xf0ebe2,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.44,
      side: THREE.DoubleSide,
    })
  );

  const steelDoubleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.steelMap,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.steelRoughness,
      metalnessMap: textures.steelMetalness,
      color: 0xe6e1d8,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.38,
      side: THREE.DoubleSide,
    })
  );

  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0c556,
      metalness: 0.96,
      roughness: 0.17,
      envMapIntensity: 1.48,
    })
  );

  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.bladeMap,
      normalMap: textures.bladeNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0xf5f1e8,
      metalness: 0.95,
      roughness: 0.15,
      envMapIntensity: 1.5,
    })
  );

  const rubyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd01628,
      emissive: new THREE.Color(0x5c040c),
      emissiveIntensity: 0.7,
      metalness: 0.15,
      roughness: 0.1,
    })
  );

  const leatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherMap,
      normalMap: textures.leatherNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0x6b4a34,
      roughness: 0.8,
      metalness: 0.06,
    })
  );

  const jointMailMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherMap,
      normalMap: textures.leatherNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      color: 0x454952,
      roughness: 0.62,
      metalness: 0.52,
    })
  );

  const strapLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leatherMap,
      normalMap: textures.leatherNormal,
      color: 0x7c5030,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.faceMap,
      normalMap: textures.faceNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.6,
      metalness: 0.0,
    })
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd19874,
      roughness: 0.64,
      metalness: 0.0,
    })
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.hairMap,
      normalMap: textures.hairNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  // Royal crimson velvet cape: matte crimson cloth + gleaming metallic gold lion & baroque border + soft velvet sheen!
  const capeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.capeMap,
      normalMap: textures.capeNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.capeRoughness,
      metalnessMap: textures.capeMetalness,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
    })
  );
  const capeMotion = {
    uTime: { value: 0 },
    uMoveAbs: { value: 0 },
    uStridePhase: { value: 0 },
    uRunBlend: { value: 0 },
  };
  capeMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, capeMotion);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uMoveAbs;
        uniform float uStridePhase;
        uniform float uRunBlend;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        {
        float capeV = 1.0 - uv.y;
        float capeU = uv.x;
        float capeFlex = pow(capeV, 1.35);
        float capeDFlex = 1.35 * pow(max(capeV, 0.0001), 0.35);
        float capeAmp = 0.018 + uMoveAbs * 0.014 + uRunBlend * 0.022;
        float capeFreq = 2.1 + uMoveAbs * 1.15;
        float capeA = uTime * capeFreq - capeV * 4.4 + capeU * 3.8;
        float capeB = uTime * (capeFreq * 0.72) - capeV * 2.9 - capeU * 5.2;
        float capeDzDu = cos(capeA) * capeAmp * capeFlex * 3.8 + sin(capeB) * capeAmp * 0.45 * capeFlex * 5.2;
        float capeDzDv = -4.4 * cos(capeA) * capeAmp * capeFlex + sin(capeA) * capeAmp * capeDFlex + 2.9 * sin(capeB) * capeAmp * 0.45 * capeFlex + cos(capeB) * capeAmp * 0.45 * capeDFlex;
        float capeLift = 0.04 + uMoveAbs * 0.068 + uRunBlend * 0.14;
        objectNormal = normalize(objectNormal + vec3(-capeDzDu * 0.85, (capeLift * capeDFlex - capeDzDv) * 0.92, 0.0));
        }`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
        float capeV = 1.0 - uv.y;
        float capeU = uv.x;
        float capeFlex = pow(capeV, 1.35);
        float capeLift = 0.04 + uMoveAbs * 0.068 + uRunBlend * 0.14;
        float capeAmp = 0.018 + uMoveAbs * 0.014 + uRunBlend * 0.022;
        float capeFreq = 2.1 + uMoveAbs * 1.15;
        float capeRipple = sin(uTime * capeFreq - capeV * 4.4 + capeU * 3.8) * capeAmp * capeFlex + cos(uTime * (capeFreq * 0.72) - capeV * 2.9 - capeU * 5.2) * (capeAmp * 0.45) * capeFlex;
        transformed.x += sin(uStridePhase) * 0.045 * capeFlex * min(1.0, uMoveAbs * 0.5) + sin(uTime * 1.15 + capeV * 1.6) * 0.024 * capeFlex;
        transformed.y += capeLift * 0.24 * capeFlex;
        transformed.z = min(transformed.z - 0.005, transformed.z - capeLift * capeFlex + capeRipple);
        }`
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `// Subtle crimson velvet grazing rim-sheen on non-metallic fabric folds
      float velvetRim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
      float clothMask = 1.0 - metalnessFactor;
      gl_FragColor.rgb += vec3(0.24, 0.035, 0.045) * velvetRim * clothMask * 0.65;
      #include <dithering_fragment>`
    );
  };
  capeMat.customProgramCacheKey = () => 'knight-velvet-cape-v1';

  const cowlMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a1620,
      normalMap: textures.capeNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.86,
      metalness: 0.02,
    })
  );

  const tabardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.tabardMap,
      roughnessMap: textures.tabardRoughness,
      metalnessMap: textures.tabardMetalness,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
    })
  );

  // Per P2 static shadow-bake contract: knight meshes keep castShadow = false & receiveShadow = true
  const makeMesh = (geom: THREE.BufferGeometry, mat: THREE.Material, name?: string) => {
    trackGeom(geom);
    const m = new THREE.Mesh(geom, mat);
    if (name) m.name = name;
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  };

  // =========================================================================
  // SKELETAL RIG HIERARCHY (feet grounded strictly at y = 0.00, height ~1.82 m)
  // =========================================================================
  const hips = new THREE.Group();
  hips.name = 'Hips';
  hips.position.set(0, 0.91, 0);
  root.add(hips);

  const pelvis = makeMesh(new THREE.CylinderGeometry(0.15, 0.145, 0.17, 18), leatherMat, 'PelvisGambeson');
  pelvis.scale.set(1.06, 1, 0.78);
  hips.add(pelvis);

  // Curved overlapping laminated steel hip tassets (left +X and right -X)
  const leftTasset = makeMesh(createCurvedTassetGeometry(1), steelDoubleMat, 'LeftTasset');
  leftTasset.position.set(0.012, 0.045, 0);
  const rightTasset = makeMesh(createCurvedTassetGeometry(-1), steelDoubleMat, 'RightTasset');
  rightTasset.position.set(-0.012, 0.045, 0);
  hips.add(leftTasset, rightTasset);

  // Front & Rear Crimson Velvet Tabards with gleaming metallic gold Tree emblem (NEVER via SDF!)
  const frontTabardPivot = new THREE.Group();
  frontTabardPivot.position.set(0, 0.035, 0.134);
  const frontTabard = makeMesh(createTabardGeometry(0.155, 0.37, false), tabardMat, 'FrontTabard');
  frontTabardPivot.add(frontTabard);
  hips.add(frontTabardPivot);

  const rearTabardPivot = new THREE.Group();
  rearTabardPivot.position.set(0, 0.035, -0.126);
  const rearTabard = makeMesh(createTabardGeometry(0.165, 0.36, true), tabardMat, 'RearTabard');
  rearTabardPivot.add(rearTabard);
  hips.add(rearTabardPivot);

  // =========================================================================
  // TORSO, ANATOMICAL CUIRASS & GORGET COLLAR (world y = 0.95 .. 1.44 m)
  // =========================================================================
  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.04, 0);
  hips.add(torso);

  const cuirass = makeMesh(createCuirassGeometry(), cuirassMat, 'AnatomicalCuirass');
  torso.add(cuirass);

  // Sculpted armored gorget ring sealing the neck-to-breastplate transition under the cowl
  const gorget = makeMesh(createGorgetRingGeometry(), steelMat, 'SteelGorget');
  gorget.position.set(0, 0.452, 0.002);
  torso.add(gorget);

  // 3D 8-Pointed Golden Starburst Emblem mounted proudly on the chest keel (+Z)
  const starEmblem = makeMesh(createEightPointStarGeometry(), goldMat, 'ChestStarburst');
  starEmblem.position.set(0, 0.315, 0.197);
  starEmblem.rotation.x = -0.1;
  torso.add(starEmblem);

  // Double dark-brown leather war belts with ornate golden rectangular front buckles
  for (const [by, tiltZ] of [
    [0.03, 0.02],
    [0.085, -0.025],
  ] as const) {
    const beltRing = makeMesh(new THREE.TorusGeometry(0.154, 0.019, 10, 32), strapLeatherMat, 'WarBelt');
    beltRing.rotation.x = Math.PI / 2;
    beltRing.rotation.y = tiltZ;
    beltRing.scale.set(1.06, 0.82, 1.0);
    beltRing.position.set(0, by, 0.004);
    torso.add(beltRing);

    const buckle = makeMesh(new THREE.BoxGeometry(0.052, 0.04, 0.016), goldMat, 'BeltBuckle');
    buckle.position.set(0, by, 0.136);
    const buckleHole = makeMesh(new THREE.BoxGeometry(0.03, 0.02, 0.02), strapLeatherMat);
    buckleHole.position.set(0, by, 0.137);
    torso.add(buckle, buckleHole);
  }

  // Draped crimson velvet neck cowl sitting cleanly ON TOP of gorget/clavicles
  const cowl = makeMesh(createDrapedCowlGeometry(), cowlMat, 'CrimsonCowl');
  cowl.position.set(0, 0.475, 0.002);
  torso.add(cowl);

  // Ornate circular gilded shoulder cloak clasps on left & right clavicles (front & rear pins)
  for (const side of [-1, 1] as const) {
    const claspFront = makeMesh(new THREE.CylinderGeometry(0.032, 0.035, 0.014, 18), goldMat, 'CloakClasp');
    claspFront.rotation.x = Math.PI / 2 - 0.35;
    claspFront.rotation.z = side * -0.25;
    claspFront.position.set(side * 0.165, 0.435, 0.104);
    torso.add(claspFront);

    const claspRear = makeMesh(new THREE.CylinderGeometry(0.028, 0.031, 0.014, 16), goldMat, 'CloakClaspRear');
    claspRear.rotation.x = -Math.PI / 2 + 0.25;
    claspRear.position.set(side * 0.175, 0.43, -0.118);
    torso.add(claspRear);
  }

  // =========================================================================
  // PLEATED CRIMSON VELVET CAPE (attached cleanly behind backplate — NEVER SDF!)
  // =========================================================================
  const capePivot = new THREE.Group();
  capePivot.name = 'CapePivot';
  capePivot.position.set(0, 0.455, -0.146);
  torso.add(capePivot);

  const capeData: PleatedCapeData = createPleatedCapeGeometry();
  const capeMesh = makeMesh(capeData.geometry, capeMat, 'CrimsonVelvetCape');
  capePivot.add(capeMesh);

  // =========================================================================
  // HEAD, NECK, 3D SCULPTED FACE + BEARD & WAVY HAIR (or isolated ?knight=sdf PoC)
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 0.485, 0.005);
  torso.add(headPivot);

  if (isSdfHeadPocEnabled()) {
    // Isolated optional PoC: SDF + Surface Nets strictly for Head/Beard + Wavy Hair only
    const sdfHead = createKnightSdfHeadPoc(faceMat, hairMat);
    for (const g of sdfHead.geometries) trackGeom(g);
    headPivot.add(sdfHead.group);
  } else {
    // Default P2-01 high-definition parametric 3D sculpted head + 3-layer wavy chestnut hair
    const neck = makeMesh(new THREE.CylinderGeometry(0.054, 0.064, 0.115, 16), skinMat, 'Neck');
    neck.position.set(0, 0.052, 0);
    headPivot.add(neck);

    const headMesh = makeMesh(createSculptedHeadGeometry(), faceMat, 'SculptedHead');
    headMesh.position.set(0, 0.175, 0.008);
    headPivot.add(headMesh);

    for (const side of [-1, 1] as const) {
      const ear = makeMesh(new THREE.SphereGeometry(0.021, 10, 10), skinMat, 'Ear');
      ear.scale.set(0.42, 1.32, 0.78);
      ear.position.set(side * 0.082, 0.175, 0.0);
      ear.rotation.y = side * 0.25;
      headPivot.add(ear);
    }

    const hairMesh = makeMesh(createWavyHairGeometry(), hairMat, 'WavyDarkBrownHair');
    hairMesh.position.set(0, 0.178, 0.006);
    headPivot.add(hairMesh);
  }

  // =========================================================================
  // ARMS: LAMINATED PAULDRONS, MAIL GUSSETS, VAMBRACES, ARTICULATED GAUNTLETS & SWORD
  // =========================================================================
  interface ArmRig {
    shoulder: THREE.Group;
    elbow: THREE.Group;
    hand: THREE.Group;
  }

  const buildArm = (side: -1 | 1): ArmRig => {
    const shoulder = new THREE.Group();
    shoulder.name = side < 0 ? 'RightShoulder' : 'LeftShoulder';
    shoulder.position.set(side * 0.232, 0.415, 0.0);
    torso.add(shoulder);

    // Armored chainmail shoulder gusset sealing the armpit joint cleanly during animation
    const shoulderGusset = makeMesh(new THREE.SphereGeometry(0.062, 12, 10), jointMailMat, 'ShoulderGusset');
    shoulderGusset.position.set(side * 0.008, -0.025, 0);
    shoulder.add(shoulderGusset);

    const sleeveUpper = makeMesh(new THREE.CylinderGeometry(0.056, 0.048, 0.28, 14), leatherMat);
    sleeveUpper.position.set(side * 0.015, -0.145, 0);
    shoulder.add(sleeveUpper);

    const pauldronMain = makeMesh(createPauldronShellGeometry(side), pauldronMat, 'PauldronDome');
    pauldronMain.position.set(side * -0.012, 0.008, 0);
    shoulder.add(pauldronMain);

    for (let l = 0; l < 3; l++) {
      const lame = makeMesh(
        createPauldronLameGeometry(side, 0.086 - l * 0.008, 0.044),
        steelDoubleMat,
        `PauldronLame_${l}`
      );
      lame.position.set(side * 0.014, -0.056 - l * 0.036, 0);
      shoulder.add(lame);
    }

    const rerebrace = makeMesh(
      createSculptedLimbPlateGeometry(0.14, 0.058, 0.06, 0.052, 0.054, 0.009),
      steelMat,
      'Rerebrace'
    );
    rerebrace.position.set(side * 0.015, -0.215, 0);
    shoulder.add(rerebrace);

    const elbow = new THREE.Group();
    elbow.name = side < 0 ? 'RightElbow' : 'LeftElbow';
    elbow.position.set(side * 0.015, -0.285, 0);
    shoulder.add(elbow);

    // Chainmail elbow joint sphere so forearm bend never exposes a gap
    const elbowGusset = makeMesh(new THREE.SphereGeometry(0.048, 12, 10), jointMailMat, 'ElbowGusset');
    elbow.add(elbowGusset);

    const couter = makeMesh(createJointCopGeometry(0.76, side), steelMat, 'ElbowCouter');
    couter.rotation.y = Math.PI;
    elbow.add(couter);

    const vambrace = makeMesh(
      createSculptedLimbPlateGeometry(0.245, 0.054, 0.056, 0.039, 0.042, 0.012, 0.006),
      steelMat,
      'Vambrace'
    );
    vambrace.position.set(0, -0.135, 0);
    elbow.add(vambrace);

    const cuff = makeMesh(new THREE.TorusGeometry(0.042, 0.0058, 8, 18), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.252, 0);
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.name = side < 0 ? 'RightHand' : 'LeftHand';
    hand.position.set(0, -0.272, 0);
    elbow.add(hand);

    // Sculpted articulated gothic steel gauntlet + gilded knuckle ridge
    const gauntlet = makeMesh(createArticulatedGauntletGeometry(side), steelMat, 'ArticulatedGauntlet');
    hand.add(gauntlet);

    const knuckleTrim = makeMesh(new THREE.BoxGeometry(0.058, 0.012, 0.014), goldMat, 'GauntletKnuckle');
    knuckleTrim.position.set(0, -0.058, 0.022);
    hand.add(knuckleTrim);

    return { shoulder, elbow, hand };
  };

  const rightArm = buildArm(-1);
  const leftArm = buildArm(1);

  // Full-length Jeweled Hero Broadsword in RIGHT hand (-X), angled cleanly outside right leg & well above ground
  const sword = createBroadswordGroup({
    blade: bladeMat,
    gold: goldMat,
    leather: strapLeatherMat,
    ruby: rubyMat,
  });
  sword.position.set(-0.008, -0.058, 0.018);
  sword.rotation.set(-0.22, 0.16, -0.32);
  rightArm.hand.add(sword);

  // =========================================================================
  // LEGS: CUISSES, JOINT GUSSETS, WINGED POLEYNS, CONICAL GREAVES & SABATONS
  // =========================================================================
  interface LegRig {
    hip: THREE.Group;
    knee: THREE.Group;
    ankle: THREE.Group;
  }

  const buildLeg = (side: -1 | 1): LegRig => {
    const hip = new THREE.Group();
    hip.name = side < 0 ? 'RightHip' : 'LeftHip';
    hip.position.set(side * 0.114, 0.0, 0);
    hips.add(hip);

    const thighBase = makeMesh(new THREE.CylinderGeometry(0.088, 0.066, 0.41, 16), leatherMat, 'ThighBreeches');
    thighBase.position.set(0, -0.2, 0);
    hip.add(thighBase);

    const cuisse = makeMesh(
      createSculptedLimbPlateGeometry(0.32, 0.092, 0.096, 0.07, 0.074, 0.016),
      steelMat,
      'SteelCuisse'
    );
    cuisse.position.set(0, -0.21, 0.004);
    hip.add(cuisse);

    const knee = new THREE.Group();
    knee.name = side < 0 ? 'RightKnee' : 'LeftKnee';
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    // Mail knee articulation sphere eliminating gaps at high walk/run knee lift
    const kneeGusset = makeMesh(new THREE.SphereGeometry(0.064, 12, 10), jointMailMat, 'KneeGusset');
    knee.add(kneeGusset);

    const poleyn = makeMesh(createJointCopGeometry(1.12, side), steelMat, 'KneePoleyn');
    poleyn.position.set(0, 0.0, 0.032);
    knee.add(poleyn);

    const greave = makeMesh(
      createSculptedLimbPlateGeometry(0.39, 0.069, 0.074, 0.049, 0.055, 0.017, 0.014),
      steelMat,
      'SteelGreave'
    );
    greave.position.set(0, -0.21, 0.0);
    knee.add(greave);

    for (const [sy, sr] of [
      [-0.14, 0.066],
      [-0.35, 0.054],
    ] as const) {
      const strap = makeMesh(new THREE.TorusGeometry(sr, 0.0085, 8, 20), strapLeatherMat, 'GreaveStrap');
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, sy, -0.002);
      const clasp = makeMesh(new THREE.BoxGeometry(0.016, 0.02, 0.012), goldMat);
      clasp.position.set(side * sr, sy, 0.01);
      knee.add(strap, clasp);
    }

    const ankle = new THREE.Group();
    ankle.name = side < 0 ? 'RightAnkle' : 'LeftAnkle';
    ankle.position.set(0, -0.41, 0);
    knee.add(ankle);

    const sabaton = makeMesh(createSabatonGeometry(), steelMat, 'ArmoredSabaton');
    sabaton.position.set(0, -0.1, 0);
    ankle.add(sabaton);

    const bootStrap = makeMesh(new THREE.TorusGeometry(0.052, 0.008, 8, 16), strapLeatherMat);
    bootStrap.rotation.x = Math.PI * 0.35;
    bootStrap.position.set(0, -0.032, 0.032);
    ankle.add(bootStrap);

    return { hip, knee, ankle };
  };

  const rightLeg = buildLeg(-1);
  const leftLeg = buildLeg(1);

  // =========================================================================
  // SMOOTH IDLE / WALK / RUN / REVERSE ANIMATION + DYNAMIC PLEATED CAPE PHYSICS
  // =========================================================================
  let animTime = 0;
  let gaitPhase = 0;
  let smoothSpeed = 0;
  const applyPose = (dt: number, speed: number) => {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    animTime += clampedDt;

    const blendAlpha = clampedDt > 0 ? 1 - Math.exp(-9 * clampedDt) : 1;
    smoothSpeed += (speed - smoothSpeed) * blendAlpha;

    const absSpeed = Math.abs(smoothSpeed);
    const dir = smoothSpeed >= 0 ? 1 : -1;
    const moveBlend = THREE.MathUtils.clamp(absSpeed / 1.9, 0, 1);
    const runBlend = THREE.MathUtils.clamp((absSpeed - 2.1) / 2.1, 0, 1);

    const strideFreq = 2.9 + runBlend * 2.4;
    gaitPhase += clampedDt * (absSpeed > 0.05 ? strideFreq * dir : 0);

    const s = Math.sin(gaitPhase);
    const c = Math.cos(gaitPhase);
    const breathe = Math.sin(animTime * 2.1);

    const bobAmp = moveBlend * (0.028 + runBlend * 0.026);
    hips.position.y = 0.91 + Math.abs(s) * bobAmp * -0.5 + breathe * 0.004 * (1 - moveBlend);
    hips.rotation.y = s * 0.085 * moveBlend;
    hips.rotation.z = c * 0.032 * moveBlend;

    torso.rotation.x = 0.025 + moveBlend * 0.055 + runBlend * 0.14 + breathe * 0.012 * (1 - moveBlend);
    torso.rotation.y = -s * 0.11 * moveBlend;
    torso.rotation.z = -c * 0.028 * moveBlend;

    headPivot.rotation.x = -torso.rotation.x * 0.65 + Math.sin(animTime * 1.1) * 0.025 * (1 - moveBlend);
    headPivot.rotation.y = -torso.rotation.y * 0.75 + Math.sin(animTime * 0.62) * 0.065 * (1 - moveBlend);

    const legSwing = moveBlend * (0.42 + runBlend * 0.34);
    const kneeLift = moveBlend * (0.58 + runBlend * 0.44);

    const rSwing = s * legSwing;
    const rKnee = Math.max(0, -c) * kneeLift + 0.05 * (1 - moveBlend);
    rightLeg.hip.rotation.x = rSwing - 0.04 * (1 - moveBlend);
    rightLeg.hip.rotation.z = -0.055 * (1 - moveBlend);
    rightLeg.knee.rotation.x = rKnee;
    rightLeg.ankle.rotation.x = -rSwing * 0.32 - rKnee * 0.42;

    const lSwing = -s * legSwing;
    const lKnee = Math.max(0, c) * kneeLift + 0.05 * (1 - moveBlend);
    leftLeg.hip.rotation.x = lSwing + 0.03 * (1 - moveBlend);
    leftLeg.hip.rotation.z = 0.055 * (1 - moveBlend);
    leftLeg.knee.rotation.x = lKnee;
    leftLeg.ankle.rotation.x = -lSwing * 0.32 - lKnee * 0.42;

    // Athletic natural arm posture (arms abducted away from ribcage with elbow curve in idle, walk & run!)
    const armSwing = moveBlend * (0.38 + runBlend * 0.36);
    leftArm.shoulder.rotation.x = s * armSwing + 0.12 * (1 - moveBlend);
    leftArm.shoulder.rotation.y = 0.22 * (1 - moveBlend * 0.45);
    leftArm.shoulder.rotation.z = 0.26 + runBlend * 0.06 + breathe * 0.014 * (1 - moveBlend);
    leftArm.elbow.rotation.x = -0.44 - Math.max(0, -s) * armSwing * 0.58 + Math.max(0, s) * armSwing * 0.18 - runBlend * 0.38;
    leftArm.elbow.rotation.z = -0.1 * (1 - moveBlend * 0.5);

    const swordArmSwing = moveBlend * (0.26 + runBlend * 0.22);
    rightArm.shoulder.rotation.x = -s * swordArmSwing + 0.14 + runBlend * 0.16;
    rightArm.shoulder.rotation.y = -0.18 * (1 - moveBlend * 0.4);
    rightArm.shoulder.rotation.z = -0.29 - runBlend * 0.06 - breathe * 0.014 * (1 - moveBlend);
    rightArm.elbow.rotation.x = -0.46 - Math.max(0, s) * swordArmSwing * 0.42 + Math.max(0, -s) * swordArmSwing * 0.14 - runBlend * 0.26;
    rightArm.elbow.rotation.z = 0.08 * (1 - moveBlend * 0.4);

    frontTabardPivot.rotation.x = -0.06 - Math.max(Math.abs(rSwing), Math.abs(lSwing)) * 0.42 - runBlend * 0.12;
    rearTabardPivot.rotation.x = 0.08 + Math.max(Math.abs(rSwing), Math.abs(lSwing)) * 0.35 + runBlend * 0.14;

    capeMotion.uTime.value = animTime;
    capeMotion.uMoveAbs.value = absSpeed;
    capeMotion.uStridePhase.value = gaitPhase;
    capeMotion.uRunBlend.value = runBlend;
  };

  applyPose(0, 0);

  return {
    root,
    update(dt: number, speed: number) {
      applyPose(dt, speed);
    },
    setQualityPreset(preset: 'recommended' | 'high') {
      const envBoost = preset === 'high' ? 1.48 : 1.38;
      steelMat.envMapIntensity = envBoost;
      steelDoubleMat.envMapIntensity = envBoost;
      cuirassMat.envMapIntensity = envBoost + 0.06;
      pauldronMat.envMapIntensity = envBoost + 0.06;
    },
    dispose() {
      textures.dispose();
      for (const g of geometriesToDispose) g.dispose();
      for (const m of materialsToDispose) m.dispose();
    },
  };
}
