import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Builds a closed parametric lofted surface given a point evaluator (u in [0..1], v in [0..1]).
 */
function buildParametricSurface(
  uSegs: number,
  vSegs: number,
  evalPoint: (u: number, v: number, target: THREE.Vector3) => void,
  flipWinding = false
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pt = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      evalPoint(u, v, pt);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      if (flipWinding) {
        indices.push(a, d, b, b, d, c);
      } else {
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * High-definition sculpted anatomical heroic cuirass (48×32: breastplate, backplate & 3 articulated fauld lames).
 * Local y spans 0.00 (waist) to 0.49 (gorget rim); +Z is front chest (mapped to u = 0.5).
 */
export function createCuirassGeometry(): THREE.BufferGeometry {
  return buildParametricSurface(
    48,
    32,
    (u, v, out) => {
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const y = v * 0.49;

      let rx: number;
      let rzFront: number;
      let rzBack: number;

      if (v < 0.28) {
        const t = v / 0.28;
        rx = 0.168 - Math.sin(t * Math.PI * 0.68) * 0.02;
        rzFront = 0.122 - t * 0.005;
        rzBack = 0.112 - t * 0.005;
      } else if (v < 0.84) {
        const t = (v - 0.28) / 0.56;
        const swell = Math.sin(t * Math.PI * 0.82);
        rx = 0.15 + swell * 0.075;
        rzFront = 0.118 + Math.sin(Math.pow(t, 0.84) * Math.PI * 0.88) * 0.058;
        rzBack = 0.108 + swell * 0.038;
      } else {
        const t = (v - 0.84) / 0.16;
        const smooth = t * t * (3 - 2 * t);
        rx = 0.217 * (1 - smooth) + 0.102 * smooth;
        rzFront = 0.156 * (1 - smooth) + 0.088 * smooth;
        rzBack = 0.14 * (1 - smooth) + 0.086 * smooth;
      }

      // Crisp forged central breastplate keel ridge (+Z) & sculpted pectoral contours
      const frontMask = Math.max(0, cosT);
      const chestVertMask = Math.sin(Math.max(0, Math.min(1, (v - 0.22) / 0.66)) * Math.PI);
      const keelRidge = Math.pow(frontMask, 5.5) * 0.021 * chestVertMask;
      const pecBoost = Math.pow(Math.sin(Math.max(0, cosT) * Math.PI), 2) * 0.01 * chestVertMask;

      // Anatomical backplate spine trough & shoulder-blade relief
      const backMask = Math.max(0, -cosT);
      const spineGroove = -Math.pow(backMask, 8.0) * 0.013 * chestVertMask;
      const scapula = Math.pow(Math.sin(backMask * Math.PI), 2) * 0.006 * chestVertMask;

      // Distinct stepped steel fauld bands over lower torso (v < 0.34)
      const fauldStep = v < 0.34 ? Math.sin(v * Math.PI * 18) * 0.0055 : 0;

      // Rolled beveled steel collar lip at top rim
      const collarLip = v > 0.92 ? Math.sin(((v - 0.92) / 0.08) * Math.PI) * 0.011 : 0;

      const rz = cosT >= 0 ? rzFront : rzBack;
      const x = sinT * (rx + fauldStep + collarLip);
      const z =
        cosT * (rz + fauldStep + collarLip) +
        (cosT >= 0 ? keelRidge + pecBoost : -(spineGroove - scapula));

      out.set(x, y, z);
    },
    true
  );
}

/** Sculpted beveled armored gorget collar bridging cuirass neckline cleanly under the crimson cowl. */
export function createGorgetRingGeometry(): THREE.BufferGeometry {
  return buildParametricSurface(
    32,
    8,
    (u, v, out) => {
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const rx = 0.135 - v * 0.038;
      const rz = 0.115 - v * 0.032;
      const y = v * 0.055 + Math.cos(theta) * -0.012 * (1 - v);
      const lip = v > 0.8 ? ((v - 0.8) / 0.2) * 0.006 : 0;
      out.set(sinT * (rx + lip), y, cosT * (rz + lip));
    },
    true
  );
}

/**
 * Curved anatomical shoulder dome hugging the deltoid cleanly (strictly below chin).
 */
export function createPauldronShellGeometry(side: -1 | 1): THREE.BufferGeometry {
  return buildParametricSurface(
    26,
    16,
    (u, v, out) => {
      const phi = (u - 0.5) * Math.PI * 1.15;
      const theta = 0.18 + v * Math.PI * 0.54;

      const radOuter = 0.116;
      const radFB = 0.12;
      const height = 0.106;

      // Subtle rolled steel edge lip & central medial shoulder crest
      const lip = v < 0.12 ? 0.008 * (1 - v / 0.12) : v > 0.88 ? 0.007 * ((v - 0.88) / 0.12) : 0;
      const crest = Math.exp(-Math.pow((u - 0.5) / 0.14, 2)) * 0.007 * Math.sin(v * Math.PI);

      const sinTh = Math.sin(theta);
      const cosTh = Math.cos(theta);
      const x = side * (Math.cos(phi) * sinTh * (radOuter + lip + crest) + 0.01);
      const y = cosTh * height - 0.012;
      const z = Math.sin(phi) * sinTh * (radFB + lip);
      out.set(x, y, z);
    },
    side < 0
  );
}

/** Single curved overlapping articulated pauldron lame plate hugging the upper bicep snugly. */
export function createPauldronLameGeometry(side: -1 | 1, radius: number, height: number): THREE.BufferGeometry {
  return buildParametricSurface(
    22,
    7,
    (u, v, out) => {
      const phi = (u - 0.5) * Math.PI * 1.1;
      const y = (0.5 - v) * height;
      const curveIn = Math.sin(v * Math.PI) * 0.008;
      const rim = v > 0.82 ? ((v - 0.82) / 0.18) * 0.005 : 0;
      const x = side * Math.cos(phi) * (radius + curveIn + rim);
      const z = Math.sin(phi) * (radius * 1.04 + curveIn + rim);
      out.set(x, y, z);
    },
    side < 0
  );
}

/**
 * Conical sculpted anatomical limb plate (greave, cuisse, rerebrace, vambrace)
 * with tapered profile, muscular contour, flared cuffs, and crisp central forged steel ridge.
 */
export function createSculptedLimbPlateGeometry(
  length: number,
  rTopX: number,
  rTopZ: number,
  rBotX: number,
  rBotZ: number,
  ridgeStrength = 0.014,
  calfSwell = 0
): THREE.BufferGeometry {
  return buildParametricSurface(
    28,
    16,
    (u, v, out) => {
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const y = (v - 0.5) * length;

      const swell = Math.sin(v * Math.PI) * calfSwell;
      const rx = rBotX + (rTopX - rBotX) * v + swell * 0.65;
      const rz = rBotZ + (rTopZ - rBotZ) * v + swell;

      const cuff = v > 0.89 ? ((v - 0.89) / 0.11) * 0.007 : v < 0.11 ? ((0.11 - v) / 0.11) * 0.006 : 0;
      const frontRidge = Math.pow(Math.max(0, cosT), 5.0) * ridgeStrength * Math.sin(v * Math.PI * 0.85 + 0.15);
      const backCalf = Math.pow(Math.max(0, -cosT), 2.0) * swell * 1.1;

      const x = sinT * (rx + cuff);
      const z = cosT * (rz + cuff) + frontRidge - backCalf;
      out.set(x, y, z);
    },
    true
  );
}

/** High-definition diamond-fluted knee cop (poleyn) or elbow cop (couter) with curved sculpted lateral wing. */
export function createJointCopGeometry(scale = 1, side: -1 | 1 = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Domed diamond-crested front guard
  const cup = buildParametricSurface(
    20,
    14,
    (u, v, out) => {
      const phi = (u - 0.5) * Math.PI * 1.18;
      const elev = (v - 0.5) * Math.PI * 0.94;
      const r = 0.072 * scale;
      const peak = Math.pow(Math.max(0, Math.cos(phi) * Math.cos(elev)), 2.8) * 0.03 * scale;
      const crease = Math.exp(-Math.pow((v - 0.5) / 0.08, 2)) * Math.max(0, Math.cos(phi)) * 0.006 * scale;
      const x = Math.sin(phi) * Math.cos(elev) * r * 1.06;
      const y = Math.sin(elev) * r * 1.26;
      const z = Math.cos(phi) * Math.cos(elev) * r * 0.82 + peak + crease;
      out.set(x, y, z);
    },
    true
  );
  parts.push(cup);

  // Sculpted curved fan-shell lateral wing guard protecting outer knee/elbow joint
  const wing = buildParametricSurface(
    12,
    8,
    (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 1.25;
      const rad = (0.015 + v * 0.044) * scale;
      const cupZ = Math.sin(v * Math.PI) * 0.012 * scale;
      const x = side * (0.072 * scale + cupZ * 0.6);
      const y = Math.sin(a) * rad * 1.15;
      const z = -0.012 * scale + Math.cos(a) * rad - Math.pow(v, 2) * 0.016 * scale;
      out.set(x, y, z);
    },
    side < 0
  );
  parts.push(wing);

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Curved laminated hip tasset (3 overlapping contoured steel plates draping naturally over the upper thigh). */
export function createCurvedTassetGeometry(side: -1 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const yOff = -i * 0.075;
    const rad = 0.145 + i * 0.012;
    const lame = buildParametricSurface(
      18,
      7,
      (u, v, out) => {
        const phi = side * (0.26 + u * 1.42);
        const y = yOff - v * 0.088;
        const flare = v * 0.016;
        const gothicDrop = Math.sin(u * Math.PI) * v * 0.025;
        const ridge = Math.pow(Math.sin(u * Math.PI), 4) * 0.008;
        const x = Math.sin(phi) * (rad + flare + ridge);
        const z = Math.cos(phi) * (rad * 0.88 + flare + ridge);
        out.set(x, y - gothicDrop, z);
      },
      side < 0
    );
    parts.push(lame);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Sculpted articulated gothic steel gauntlet (curved metacarpal backplate, knuckle ridge & 4 segmented fingers + thumb). */
export function createArticulatedGauntletGeometry(side: -1 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Curved beveled metacarpal back-of-hand shell
  const back = buildParametricSurface(
    14,
    8,
    (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 1.4;
      const y = -v * 0.068;
      const w = 0.032 + Math.sin(v * Math.PI * 0.8) * 0.006;
      const d = 0.024 + (v > 0.72 ? ((v - 0.72) / 0.28) * 0.006 : 0);
      out.set(Math.sin(a) * w, y, Math.cos(a) * d);
    },
    true
  );
  parts.push(back);

  // 4 curved articulated armored finger segments wrapping naturally in a grip
  for (let f = 0; f < 4; f++) {
    const fx = (f - 1.5) * 0.0135;
    const fLen = f === 1 || f === 2 ? 0.056 : 0.048;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx, -0.062, 0.016),
      new THREE.Vector3(fx, -0.082, 0.02),
      new THREE.Vector3(fx, -0.062 - fLen * 0.72, 0.006),
      new THREE.Vector3(fx, -0.062 - fLen * 0.52, -0.014),
    ]);
    const finger = new THREE.TubeGeometry(curve, 7, 0.0068, 6, false);
    parts.push(finger);
  }

  // Articulated curved thumb plate wrapping inside grip
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.028, -0.028, 0.012),
    new THREE.Vector3(-side * 0.034, -0.048, 0.026),
    new THREE.Vector3(-side * 0.02, -0.066, 0.028),
  ]);
  parts.push(new THREE.TubeGeometry(thumbCurve, 6, 0.0085, 6, false));

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** High-definition sculpted armored medieval sabaton (boot) with grounded sole at y = 0.00 & articulated lames. */
export function createSabatonGeometry(): THREE.BufferGeometry {
  return buildParametricSurface(
    28,
    18,
    (u, v, out) => {
      const theta = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const z = -0.084 + v * 0.262;
      const archProfile = Math.sin(Math.pow(v, 0.75) * Math.PI);
      const height = 0.036 + (1 - v) * 0.064 + archProfile * 0.024;
      const toeRound = Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.max(0, (v - 0.64) / 0.36), 2)));
      const halfW = (0.05 + Math.sin(Math.pow(v, 0.6) * Math.PI) * 0.012) * toeRound;

      const lameRib = v > 0.34 && v < 0.86 && cosT > 0 ? Math.sin(v * Math.PI * 18) * 0.0036 : 0;
      const centerRidge = cosT > 0.4 && v > 0.3 ? Math.pow(cosT, 4) * 0.005 : 0;

      const x = sinT * halfW;
      const y = cosT >= 0 ? 0.018 + cosT * (height + lameRib + centerRidge) : Math.max(0, 0.018 + cosT * 0.018);
      out.set(x, y, z);
    },
    false
  );
}

/**
 * High-resolution sculpted anatomical masculine head (52×40) with genuine 3D facial relief:
 * sculpted brow arch, orbital eye sockets, 3D upper & lower eyelids, defined nose bridge/tip/nostril wings,
 * 3D Cupid's-bow upper & full lower lips, cheekbones, strong masculine jaw & subtle 3D beard volume.
 * Aligned pixel-for-pixel with faceMap (u = 0.5 -> +Z front, v = 1 -> top crown, v = 0 -> bottom chin).
 */
export function createSculptedHeadGeometry(): THREE.BufferGeometry {
  return buildParametricSurface(
    52,
    40,
    (u, v, out) => {
      const theta = (u - 0.5) * Math.PI * 2;
      const phi = (1 - v) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = 0.083;
      let ry = 0.115;
      let rz = 0.095;

      // Masculine sculpted jawline tapering cleanly into chin
      const jawFactor = Math.max(0, (phi - Math.PI * 0.5) / (Math.PI * 0.5));
      rx *= 1 - jawFactor * 0.2;
      rz *= 1 - jawFactor * 0.11;

      const front = Math.max(0, cosT);
      const absTheta = Math.abs(theta);

      // 1) Sculpted supraorbital brow ridge & slight glabella dip (v ~ 0.575)
      const browBand = Math.exp(-Math.pow((v - 0.572) / 0.036, 2));
      const browArch = browBand * Math.exp(-Math.pow((absTheta - 0.28) / 0.32, 2)) * 0.0095;

      // 2) Recessed orbital eye sockets (v ~ 0.531, theta ~ ±0.45)
      const socketV = Math.exp(-Math.pow((v - 0.531) / 0.032, 2));
      const socketH = Math.exp(-Math.pow((absTheta - 0.44) / 0.18, 2));
      const eyeRecess = -socketV * socketH * 0.011;

      // 3) 3D Sculpted Upper & Lower Eyelids wrapping around each eyeball!
      const eyeMaskH = Math.exp(-Math.pow((absTheta - 0.44) / 0.145, 2));
      const upperLid = Math.exp(-Math.pow((v - 0.544) / 0.011, 2)) * eyeMaskH * 0.0068;
      const lowerLid = Math.exp(-Math.pow((v - 0.517) / 0.01, 2)) * eyeMaskH * 0.0046;
      const eyeballRound = Math.exp(-Math.pow((v - 0.531) / 0.015, 2)) * Math.exp(-Math.pow((absTheta - 0.44) / 0.11, 2)) * 0.0042;

      // 4) 3D Sculpted Nose: bridge, rounded tip, lateral alar nostril wings & philtrum dip
      const bridgeV = Math.exp(-Math.pow((v - 0.502) / 0.045, 2));
      const bridgeH = Math.exp(-Math.pow(theta / 0.095, 2));
      const noseBridge = bridgeV * bridgeH * 0.014;

      const tipV = Math.exp(-Math.pow((v - 0.454) / 0.024, 2));
      const tipH = Math.exp(-Math.pow(theta / 0.115, 2));
      const noseTip = tipV * tipH * 0.022;

      const wingV = Math.exp(-Math.pow((v - 0.448) / 0.016, 2));
      const wingH = Math.exp(-Math.pow((absTheta - 0.135) / 0.065, 2));
      const nostrilWings = wingV * wingH * 0.009;

      const philtrumDip = -Math.exp(-Math.pow((v - 0.418) / 0.014, 2)) * Math.exp(-Math.pow(theta / 0.06, 2)) * 0.004;

      // 5) 3D Sculpted Upper Lip (with subtle Cupid's bow), mouth crease & Full Lower Lip (v ~ 0.375..0.405)
      const lipH = Math.exp(-Math.pow(theta / 0.23, 2));
      const cupidDip = 1 - 0.25 * Math.exp(-Math.pow(theta / 0.045, 2));
      const upperLip = Math.exp(-Math.pow((v - 0.398) / 0.01, 2)) * lipH * cupidDip * 0.0095;
      const mouthCrease = -Math.exp(-Math.pow((v - 0.389) / 0.0055, 2)) * lipH * 0.0065;
      const lowerLip = Math.exp(-Math.pow((v - 0.378) / 0.011, 2)) * Math.exp(-Math.pow(theta / 0.19, 2)) * 0.0088;
      const chinCleft = -Math.exp(-Math.pow((v - 0.354) / 0.014, 2)) * Math.exp(-Math.pow(theta / 0.2, 2)) * 0.0055;

      // 6) Zygomatic cheekbones & subtle 3D bearded chin/jawline mass
      const cheekOut =
        Math.exp(-Math.pow((v - 0.452) / 0.048, 2)) *
        Math.exp(-Math.pow((absTheta - 0.62) / 0.24, 2)) *
        0.0085;
      const jawCorner =
        Math.exp(-Math.pow((v - 0.31) / 0.065, 2)) *
        Math.exp(-Math.pow((absTheta - 0.92) / 0.28, 2)) *
        0.007;
      const chinBeardZ =
        Math.exp(-Math.pow((v - 0.275) / 0.07, 2)) * Math.pow(front, 2.6) * 0.0145;
      const chinBeardDropY =
        -Math.exp(-Math.pow((v - 0.16) / 0.09, 2)) * Math.pow(front, 2.2) * 0.007;

      const dispZ =
        browArch +
        eyeRecess +
        upperLid +
        lowerLid +
        eyeballRound +
        noseBridge +
        noseTip +
        nostrilWings +
        philtrumDip +
        upperLip +
        mouthCrease +
        lowerLip +
        chinCleft +
        chinBeardZ;

      const x = sinP * sinT * (rx + cheekOut + jawCorner);
      const y = cosP * ry + chinBeardDropY;
      const z = sinP * cosT * rz + dispZ;
      out.set(x, y, z);
    },
    true
  );
}

/**
 * Multi-layered sculpted wavy dark-chestnut hair locks parted naturally at the brow
 * and cascading in lush wind-tousled waves over the nape (3 distinct depth layers, 0% face overlap!).
 */
export function createWavyHairGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const addHairLock = (pts: THREE.Vector3[], widthBase: number, widthTip: number, thickness: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = 11;
    const frames = curve.computeFrenetFrames(segs, false);
    const radial = 6;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const p = new THREE.Vector3();

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, p);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const w = widthBase + (widthTip - widthBase) * Math.pow(t, 0.85);
      const th = thickness * (1 - t * 0.65);

      for (let j = 0; j <= radial; j++) {
        const u = j / radial;
        const a = u * Math.PI * 2;
        const dx = Math.cos(a) * w;
        const dy = Math.sin(a) * th;
        positions.push(
          p.x + N.x * dx + B.x * dy,
          p.y + N.y * dx + B.y * dy,
          p.z + N.z * dx + B.z * dy
        );
        uvs.push(u, t * 1.5);
      }
    }

    const stride = radial + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radial; j++) {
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
    parts.push(geom);
  };

  // Crown dome strictly ABOVE forehead hairline + rear scalp base strictly behind ears
  const topCap = new THREE.SphereGeometry(0.095, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.37);
  topCap.scale(0.97, 1.09, 1.05);
  topCap.translate(0, 0.02, -0.005);
  parts.push(topCap);

  const backCap = new THREE.SphereGeometry(0.094, 16, 12, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.44);
  backCap.rotateY(Math.PI);
  backCap.scale(0.98, 1.05, 1.04);
  backCap.translate(0, 0.014, -0.01);
  parts.push(backCap);

  // Layer 1a: Continuous overlapping central-forehead crest waves bridging across x=0 (eliminates central V-notch!)
  const crestLocks: ReadonlyArray<readonly [number, number, number]> = [
    [-0.018, 0.118, 1],
    [0.0, 0.121, -1],
    [0.018, 0.118, 1],
  ];
  for (const [cx, cy, sweepDir] of crestLocks) {
    addHairLock(
      [
        new THREE.Vector3(cx - sweepDir * 0.016, cy - 0.014, 0.072),
        new THREE.Vector3(cx, cy + 0.004, 0.068),
        new THREE.Vector3(cx + sweepDir * 0.044, cy - 0.002, 0.046),
        new THREE.Vector3(cx + sweepDir * 0.076, cy - 0.032, 0.004),
        new THREE.Vector3(cx + sweepDir * 0.082, cy - 0.076, -0.046),
      ],
      0.024,
      0.01,
      0.015
    );
  }

  // Layer 1b: Heroic swept-back brow & temple waves framing the forehead cleanly (refs 03 & 05)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const f = k / 4;
      const startX = side * (0.006 + f * 0.022);
      const liftY = 0.117 - f * 0.008;
      const outX = side * (0.087 + f * 0.012);
      addHairLock(
        [
          new THREE.Vector3(startX - side * 0.008, liftY - 0.004, 0.068 - f * 0.016),
          new THREE.Vector3(side * (0.056 + f * 0.018), liftY + 0.005 - f * 0.01, 0.064 - f * 0.022),
          new THREE.Vector3(outX + side * 0.008, 0.052 - f * 0.014, 0.018 - f * 0.028),
          new THREE.Vector3(outX + side * 0.008, -0.008 - f * 0.012, -0.028 - f * 0.022),
          new THREE.Vector3(outX - side * 0.006, -0.046 - f * 0.01, -0.056 - f * 0.016),
        ],
        0.024,
        0.008,
        0.015
      );
    }
  }

  // Layer 2: Full lush wavy locks cascading over back of head & nape (iconic in ref 02 gameplay view!)
  const backCount = 19;
  for (let i = 0; i < backCount; i++) {
    const t = i / (backCount - 1);
    const angle = -Math.PI * 0.48 + t * Math.PI * 0.96;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const waveX = Math.sin(i * 2.3) * 0.022;
    const flickOut = 0.014 + Math.abs(Math.cos(i * 1.9)) * 0.016;
    const lengthBoost = Math.cos(angle) * 0.032;

    addHairLock(
      [
        new THREE.Vector3(sinA * 0.044, 0.114, -cosA * 0.038 - 0.008),
        new THREE.Vector3(sinA * 0.095, 0.065, -cosA * 0.098 - 0.008),
        new THREE.Vector3(sinA * 0.106 + waveX, -0.012, -cosA * 0.112 - 0.01),
        new THREE.Vector3(sinA * 0.102 - waveX * 0.75, -0.076 - lengthBoost, -cosA * 0.108 - 0.016),
        new THREE.Vector3(sinA * (0.098 + flickOut) + waveX * 0.75, -0.128 - lengthBoost, -cosA * (0.104 + flickOut)),
      ],
      0.027,
      0.008,
      0.015
    );
  }

  // Layer 3: Outer windswept curl wisps flaring organically around mid-nape & ears
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const angle = -Math.PI * 0.46 + t * Math.PI * 0.92;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const flick = Math.cos(i * 2.6) * 0.026;
    const yEnd = -0.038 - (i % 3) * 0.022;
    addHairLock(
      [
        new THREE.Vector3(sinA * 0.056, 0.092, -cosA * 0.068),
        new THREE.Vector3(sinA * 0.11, 0.03, -cosA * 0.118),
        new THREE.Vector3(sinA * 0.122 + flick, yEnd, -cosA * 0.132),
      ],
      0.022,
      0.006,
      0.012
    );
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Crisp sculpted 3D 8-pointed golden starburst emblem with halo ring & domed center boss (refs 03 & 05). */
export function createEightPointStarGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    const len = isCardinal ? 0.084 : 0.056;
    const w = isCardinal ? 0.0155 : 0.0115;

    const ray = new THREE.ConeGeometry(w, len, 4);
    ray.scale(1, 1, 0.48);
    ray.translate(0, len * 0.5, 0);
    ray.rotateZ(angle);
    parts.push(ray);
  }

  const ring = new THREE.TorusGeometry(0.044, 0.0052, 8, 28);
  parts.push(ring);

  const boss = new THREE.SphereGeometry(0.018, 12, 8);
  boss.scale(1, 1, 0.58);
  boss.translate(0, 0, 0.005);
  parts.push(boss);

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/** Softly gathered crimson velvet neck cowl wrapping cleanly over the collar/clavicles without any back clipping. */
export function createDrapedCowlGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const folds: ReadonlyArray<{ r: number; tube: number; y: number; z: number; sx: number; sz: number }> = [
    { r: 0.138, tube: 0.029, y: 0.028, z: -0.004, sx: 1.06, sz: 0.94 },
    { r: 0.156, tube: 0.032, y: -0.002, z: -0.006, sx: 1.12, sz: 0.96 },
    { r: 0.172, tube: 0.026, y: -0.028, z: -0.012, sx: 1.15, sz: 0.95 },
  ];

  for (let f = 0; f < folds.length; f++) {
    const fd = folds[f];
    const g = new THREE.TorusGeometry(fd.r, fd.tube, 12, 34);
    g.rotateX(Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * fd.sx;
      const z = pos.getZ(i) * fd.sz;
      const a = Math.atan2(x, z);
      const drapeDrop = Math.cos(a) * 0.028 + Math.sin(a * 5 + f) * 0.0065;
      pos.setXYZ(i, x, pos.getY(i) + fd.y - drapeDrop, z + fd.z);
    }
    g.computeVertexNormals();
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

export interface PleatedCapeData {
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  uSegs: number;
  vSegs: number;
}

/**
 * High-resolution (`32×28`) pleated royal crimson velvet cape mesh hanging cleanly behind the backplate.
 * NEVER built via SDF: preserves clean UV layout on -Z for crisp embroidered rampant lion & baroque border.
 */
export function createPleatedCapeGeometry(): PleatedCapeData {
  const uSegs = 32;
  const vSegs = 28;
  const length = 1.08;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const vFrac = iv / vSegs;
    const halfW = 0.235 + Math.pow(vFrac, 0.85) * 0.265;
    const y = -vFrac * length;

    const windSweepX = Math.pow(vFrac, 1.55) * 0.088;
    const baseZ = -0.028 - Math.sin(vFrac * Math.PI * 0.52) * 0.145 - vFrac * 0.065;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const s = 1 - 2 * u;

      const shoulderWrapZ = (1 - vFrac) * (1 - s * s) * -0.024;
      // Richer deep multi-frequency sculptural velvet drape pleats
      const pleatAmp = 0.015 + Math.pow(vFrac, 0.88) * 0.044;
      const pleat =
        Math.sin(u * Math.PI * 6.0) * pleatAmp +
        Math.cos(u * Math.PI * 10.0) * pleatAmp * 0.34 +
        Math.sin(u * Math.PI * 14.0 + 0.6) * pleatAmp * 0.14;

      const hemCurveY = (1 - s * s) * -0.028 * vFrac + Math.sin(u * Math.PI * 6.0) * 0.008 * vFrac;

      const x = s * halfW + windSweepX;
      const z = baseZ + shoulderWrapZ + pleat * (0.35 + 0.65 * vFrac);

      positions.push(x, y + hemCurveY, z);
      uvs.push(u, 1 - vFrac);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  const basePositions = new Float32Array(positions);
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, basePositions, uSegs, vSegs };
}

/** Curved velvet tabard strip (front +Z and rear -Z) with subtle vertical folds — NEVER via SDF. */
export function createTabardGeometry(width: number, height: number, isRear = false): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(width, height, 10, 14);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const uNorm = x / (width * 0.5);
    const vDown = (height * 0.5 - y) / height;
    const flare = 1 + vDown * 0.16;
    const fold = Math.cos(uNorm * Math.PI * 2) * 0.005 * vDown;
    const curveZ = -Math.pow(uNorm, 2) * 0.016 + Math.sin(vDown * Math.PI * 0.7) * 0.014 + fold;
    pos.setXYZ(i, x * flare, y - height * 0.5, isRear ? -curveZ : curveZ);
  }
  if (isRear) {
    geom.rotateY(Math.PI);
  }
  geom.computeVertexNormals();
  return geom;
}

export interface SwordMaterials {
  blade: THREE.Material;
  gold: THREE.Material;
  leather: THREE.Material;
  ruby: THREE.Material;
}

/** Full-length heroic broadsword (~0.96 m) with diamond-section blade, winged gold guard & dual rubies. */
export function createBroadswordGroup(mats: SwordMaterials): THREE.Group {
  const sword = new THREE.Group();
  sword.name = 'KnightBroadsword';

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0185, 0.175, 12), mats.leather);
  grip.position.y = 0.005;
  sword.add(grip);

  for (const ry of [-0.072, 0.0, 0.078]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0032, 6, 14), mats.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    sword.add(ring);
  }

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 1), mats.gold);
  pommel.scale.set(1.05, 0.92, 0.68);
  pommel.position.y = 0.115;
  sword.add(pommel);

  const pommelRuby = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 1), mats.ruby);
  pommelRuby.scale.set(1, 1, 0.72);
  pommelRuby.position.set(0, 0.115, 0.016);
  const pommelRubyBack = pommelRuby.clone();
  pommelRubyBack.position.z = -0.016;
  sword.add(pommelRuby, pommelRubyBack);

  const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.032), mats.gold);
  guardCenter.position.y = -0.095;
  sword.add(guardCenter);

  for (const s of [-1, 1]) {
    const qCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.025, -0.095, 0),
      new THREE.Vector3(s * 0.088, -0.09, 0),
      new THREE.Vector3(s * 0.132, -0.105, 0),
    ]);
    const quillon = new THREE.Mesh(new THREE.TubeGeometry(qCurve, 8, 0.011, 7, false), mats.gold);
    quillon.scale.set(1, 1.15, 0.72);
    sword.add(quillon);

    const tipFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), mats.gold);
    tipFinial.position.set(s * 0.136, -0.108, 0);
    sword.add(tipFinial);
  }

  const guardRuby = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 1), mats.ruby);
  guardRuby.scale.set(0.95, 1.15, 0.65);
  guardRuby.position.set(0, -0.095, 0.016);
  const guardRubyBack = guardRuby.clone();
  guardRubyBack.position.z = -0.016;
  sword.add(guardRuby, guardRubyBack);

  const bladeLen = 0.73;
  const bladeGeom = buildParametricSurface(
    8,
    14,
    (u, v, out) => {
      const y = -0.112 - v * bladeLen;
      const tipFactor = v > 0.82 ? (v - 0.82) / 0.18 : 0;
      const halfW = (0.036 - v * 0.012) * (1 - Math.pow(tipFactor, 1.45));
      const halfThick = (0.011 - v * 0.004) * (1 - Math.pow(tipFactor, 1.45));

      const angle = u * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const norm = Math.abs(cosA) + Math.abs(sinA) || 1;
      const x = (cosA / norm) * halfW;
      const z = (sinA / norm) * halfThick;
      out.set(x, y, z);
    },
    true
  );
  const bladeMesh = new THREE.Mesh(bladeGeom, mats.blade);
  bladeMesh.receiveShadow = true;
  sword.add(bladeMesh);

  return sword;
}
