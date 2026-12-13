import * as THREE from 'three';
import { createRng } from './Textures.ts';

export interface CameraBookmark {
  name: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
}

export interface ForestAtmosphereSpec {
  sunPosition: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  toneMappingExposure: number;
  shadowCameraBounds: { left: number; right: number; top: number; bottom: number; near: number; far: number };
  shadowNormalBias: number;
  cameras: {
    establishing01: CameraBookmark;
    gameplay02: CameraBookmark;
    cottageDetail: CameraBookmark;
    streamDetail: CameraBookmark;
  };
}

/**
 * Calibrated lighting, fog, exposure, and camera framing spec shared with Hydrogen (T-04)
 * to reproduce the warm sunlit golden-morning atmosphere of reference 01 and 02.
 */
export const FOREST_ATMOSPHERE_SPEC: ForestAtmosphereSpec = {
  // Upper-left sunlight for BOTH reference 01 (west-southwest vista) and reference 02 (spawn +Z vista)
  sunPosition: [20, 17, -10],
  sunColor: 0xffda82,
  sunIntensity: 4.3,
  hemiSkyColor: 0xfff0c8,
  hemiGroundColor: 0x2e4a1f,
  hemiIntensity: 1.15,
  fogColor: 0xcbd9b8,
  fogNear: 20,
  fogFar: 62,
  toneMappingExposure: 1.14,
  shadowCameraBounds: { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 85 },
  shadowNormalBias: 0.028,
  cameras: {
    establishing01: {
      name: 'Ref 01 — Forest Loop Establishing Vista',
      position: [-20.4, 2.75, -5.45],
      lookAt: [0.8, 2.05, 1.1],
      fov: 50,
    },
    gameplay02: {
      name: 'Ref 02 — Third-Person Gameplay Framing (Spawn)',
      position: [12.0, 2.25, -4.45],
      lookAt: [11.6, 1.32, 2.5],
      fov: 50,
    },
    cottageDetail: {
      name: 'Cottage, Fence & Garden Detail',
      position: [4.2, 2.4, 8.6],
      lookAt: [3.2, 2.1, 16.2],
      fov: 48,
    },
    streamDetail: {
      name: 'Terraced Stream & Waterfall Detail',
      position: [-7.2, 1.9, 3.6],
      lookAt: [-0.8, 0.35, 5.5],
      fov: 48,
    },
  },
};

export interface AtmosphereHandle {
  group: THREE.Group;
  update(elapsed: number): void;
  setQualityPreset(preset: 'recommended' | 'high'): void;
}

/**
 * Creates a real 3D sunlit sky dome (zenith cerulean -> warm golden haze + glowing sun halo + wispy clouds),
 * diagonal additive volumetric god-ray shafts slanting through the forest canopy, and drifting sunlit pollen motes.
 */
export function createAtmosphere(sunDir: THREE.Vector3): AtmosphereHandle {
  const group = new THREE.Group();
  group.name = 'ForestAtmosphere';
  const timeUniform = { value: 0 };

  // =========================================================================
  // 1) PAINTERLY SUNLIT 3D SKY DOME (unaffected by fog)
  // =========================================================================
  const skyGeom = new THREE.SphereGeometry(92, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uTime: timeUniform,
      uZenithColor: { value: new THREE.Color(0x4b92cf) },
      uHorizonColor: { value: new THREE.Color(0xdbe8d6) },
      uWarmGlowColor: { value: new THREE.Color(0xffe9b5) },
      uGroundColor: { value: new THREE.Color(0x526b3c) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uWarmGlowColor;
      uniform vec3 uGroundColor;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.58));

        // Warm morning horizon mist & golden solar scatter
        float sunDot = max(dot(d, uSunDir), 0.0);
        float scatter = pow(sunDot, 3.5) * 0.52 + pow(sunDot, 22.0) * 0.65;
        float sunDisc = smoothstep(0.996, 0.9994, sunDot) * 1.4;
        sky = mix(sky, uWarmGlowColor, clamp(scatter, 0.0, 0.85));
        sky += vec3(1.0, 0.95, 0.78) * sunDisc;

        // Soft sunlit fairytale cumulus clouds high in the sky
        if (d.y > 0.04) {
          vec2 cloudUv = d.xz / (d.y + 0.22) * 1.65 + vec2(uTime * 0.008, -uTime * 0.004);
          float c1 = noise(cloudUv * 1.8);
          float c2 = noise(cloudUv * 3.7 + 4.2) * 0.5;
          float c = smoothstep(0.68, 1.06, c1 + c2) * smoothstep(0.05, 0.25, d.y) * smoothstep(0.92, 0.32, d.y);
          vec3 cloudCol = mix(vec3(0.98, 0.97, 0.93), vec3(1.0, 0.93, 0.76), pow(sunDot, 2.0));
          sky = mix(sky, cloudCol, c * 0.58);
        }

        // Below horizon forest bounce
        if (d.y < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-d.y * 4.5, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeom, skyMat);
  skyDome.name = 'SunlitSkyDome';
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // =========================================================================
  // 2) VOLUMETRIC GOLDEN GOD RAYS (Diagonal additive sunlit shafts)
  // =========================================================================
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: timeUniform,
      uColor: { value: new THREE.Color(0xffe292) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        // Soft edge fade across beam width and height
        float across = sin(vUv.x * 3.14159265);
        across = pow(max(across, 0.0), 1.85);
        float along = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.18, vUv.y);

        // Soft grazing fade so crossed volumetric cards never pop harshly when rotated
        vec3 V = normalize(cameraPosition - vWorldPos);
        float viewSoft = pow(abs(dot(normalize(vNormalW), V)), 0.75);

        // Gentle atmospheric dust shimmer along beam
        float shimmer = 0.78 + 0.22 * sin(vUv.y * 8.0 - uTime * 0.65 + vWorldPos.x * 0.35);

        // Fade out gently if camera walks directly inside a beam
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(2.0, 6.5, camDist);

        float alpha = across * along * viewSoft * shimmer * nearFade * 0.185;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const rayGroup = new THREE.Group();
  rayGroup.name = 'VolumetricGodRays';
  const shaftGeom = new THREE.PlaneGeometry(2.6, 15.5);

  // Align shaft local +Y with sun direction so every beam slants strictly along real sunlight!
  const upAxis = new THREE.Vector3(0, 1, 0);
  const sunQuat = new THREE.Quaternion().setFromUnitVectors(upAxis, sunDir.clone().normalize());

  // Carefully authored sunbeam shafts slanting through the left-upper trees in BOTH ref 01 and ref 02!
  const beamTargets: ReadonlyArray<[number, number, number, number]> = [
    // Ref-01 left-side canopy sunbeams (streaming behind lantern post & central oak!)
    [-6.5, 5.2, -9.8, 1.15],
    [-3.2, 5.5, -10.4, 1.3],
    [1.8, 5.8, -8.5, 1.2],
    [-8.8, 4.9, -6.2, 0.95],
    // Central oak dappled canopy rays
    [-2.4, 5.6, -2.5, 1.1],
    [4.8, 5.4, -3.2, 1.05],
    // Ref-02 spawn left-side golden sunbeams slanting across the cobblestone path!
    [13.4, 5.0, 4.8, 1.15],
    [11.2, 5.3, 8.6, 1.25],
    [14.2, 5.1, 1.5, 0.95],
    // Cottage garden warm sun shaft
    [6.2, 5.4, 12.2, 1.0],
  ];

  const rayMeshes: THREE.Object3D[] = [];
  for (let i = 0; i < beamTargets.length; i++) {
    const [bx, by, bz, sc] = beamTargets[i];
    const pivot = new THREE.Group();
    pivot.position.set(bx, by, bz);
    pivot.quaternion.copy(sunQuat);
    pivot.scale.set(sc, 1, sc);

    // Two crossed planes per shaft so beams read volumetrically from every camera angle
    const p1 = new THREE.Mesh(shaftGeom, rayMat);
    const p2 = new THREE.Mesh(shaftGeom, rayMat);
    p2.rotation.y = Math.PI * 0.5;
    pivot.add(p1, p2);

    rayGroup.add(pivot);
    rayMeshes.push(pivot);
  }
  group.add(rayGroup);

  // =========================================================================
  // 3) DRIFTING SUNLIT FOREST DUST / POLLEN MOTES (Points)
  // =========================================================================
  const maxMotes = 220;
  const rng = createRng(9911);
  const motePositions = new Float32Array(maxMotes * 3);
  const motePhases = new Float32Array(maxMotes);
  for (let i = 0; i < maxMotes; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 19.5;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = 0.6 + rng() * 6.8;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
    motePhases[i] = rng() * Math.PI * 2;
  }

  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeom.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));

  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: timeUniform,
      uColor: { value: new THREE.Color(0xfff1bf) },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 + aPhase) * 0.55;
        p.y += cos(uTime * 0.35 + aPhase * 1.4) * 0.38;
        p.z += sin(uTime * 0.4 + aPhase * 0.8) * 0.55;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / max(-mv.z, 1.0), 1.5, 5.5);
        vAlpha = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 3.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.0);
        gl_FragColor = vec4(uColor, glow * vAlpha * 0.65);
      }
    `,
  });

  const motes = new THREE.Points(moteGeom, moteMat);
  motes.name = 'SunlitPollenMotes';
  group.add(motes);

  return {
    group,
    update(elapsed: number) {
      timeUniform.value = elapsed;
    },
    setQualityPreset(preset: 'recommended' | 'high') {
      moteGeom.setDrawRange(0, preset === 'high' ? maxMotes : 140);
      rayGroup.visible = true;
    },
  };
}
