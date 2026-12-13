import * as THREE from 'three';

/**
 * Lightweight dynamic ground decal combining crisp per-foot contact AO and a strong
 * directional cast shadow aligned to the sun vector, keeping the static scene shadow map
 * baked (`shadowMap.autoUpdate = false`) at zero per-frame shadow pass cost.
 */
export class KnightShadow {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private stridePhase = 0;
  private moveBlend = 0;

  private readonly uSunDirXZ = { value: new THREE.Vector2(-0.85, 0.52) };
  private readonly uForwardXZ = { value: new THREE.Vector2(0, 1) };
  private readonly uFootOffset = { value: 0 };
  private readonly uMoveBlend = { value: 0 };

  constructor() {
    const geom = new THREE.PlaneGeometry(2.6, 3.0);
    geom.rotateX(-Math.PI / 2);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
      uniforms: {
        uSunDirXZ: this.uSunDirXZ,
        uForwardXZ: this.uForwardXZ,
        uFootOffset: this.uFootOffset,
        uMoveBlend: this.uMoveBlend,
      },
      vertexShader: `
        varying vec2 vLocalXZ;
        void main() {
          vLocalXZ = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 uSunDirXZ;
        uniform vec2 uForwardXZ;
        uniform float uFootOffset;
        uniform float uMoveBlend;
        varying vec2 vLocalXZ;

        float ellipseFalloff(vec2 p, vec2 center, vec2 radii, float sharpness) {
          vec2 d = (p - center) / radii;
          float r2 = dot(d, d);
          return exp(-r2 * sharpness) * smoothstep(1.55, 0.18, sqrt(r2));
        }

        void main() {
          vec2 fwd = normalize(uForwardXZ);
          // For +Z forward and +Y up, cross(fwd, +Y) = (-fwd.y, fwd.x) = anatomical right (-X)
          vec2 right = vec2(-fwd.y, fwd.x);
          vec2 sun = normalize(uSunDirXZ);
          vec2 sunSide = vec2(-sun.y, sun.x);

          // Tight, dark boot sole contact shadows synchronized with Knight.ts stridePhase
          float strideShift = uFootOffset * uMoveBlend * 0.29;
          vec2 rFoot = right * 0.135 + fwd * (0.04 + strideShift);
          vec2 lFoot = right * -0.135 + fwd * (0.04 - strideShift);

          // When a foot lifts mid-stride, slightly soften its contact spot while planting the other
          float rWeight = 1.0 - max(0.0, -uFootOffset) * 0.35 * uMoveBlend;
          float lWeight = 1.0 - max(0.0, uFootOffset) * 0.35 * uMoveBlend;

          float contactR = ellipseFalloff(vLocalXZ, rFoot, vec2(0.115, 0.165), 2.8) * 0.78 * rWeight;
          float contactL = ellipseFalloff(vLocalXZ, lFoot, vec2(0.115, 0.165), 2.8) * 0.78 * lWeight;
          float stanceBase = ellipseFalloff(vLocalXZ, vec2(0.0), vec2(0.26, 0.24), 2.0) * 0.34;
          float contact = max(max(contactR, contactL), stanceBase);

          // Elongated directional cast shadow projecting opposite the sun (legs + torso + cape)
          vec2 castCenter = sun * 0.56;
          vec2 castPos = vLocalXZ - castCenter;
          float alongSun = dot(castPos, sun);
          float acrossSun = dot(castPos, sunSide);
          float bodyCast = ellipseFalloff(vec2(acrossSun, alongSun), vec2(0.0, 0.0), vec2(0.36, 0.88), 1.9) * 0.52;

          // Subtle cape flare shadow near the knight's back (-fwd) and sun-away side
          vec2 capePos = vLocalXZ - (sun * 0.34 - fwd * 0.16);
          float capeAlong = dot(capePos, sun);
          float capeAcross = dot(capePos, sunSide);
          float capeCast = ellipseFalloff(vec2(capeAcross, capeAlong), vec2(0.0, 0.0), vec2(0.34, 0.44), 2.2) * 0.44;

          float alpha = clamp(max(contact, max(bodyCast, capeCast)), 0.0, 0.80);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(0.05, 0.06, 0.04, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geom, mat);
    this.mesh.name = 'KnightContactShadow';
    this.mesh.renderOrder = 2;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
  }

  update(
    pos: THREE.Vector3,
    forward: THREE.Vector3,
    sunPosition: readonly [number, number, number],
    dt: number,
    speed: number,
  ): void {
    // Sit right on the flagstone surface (~0.052 m) with polygonOffset so boots stay firmly grounded.
    this.mesh.position.set(pos.x, pos.y + 0.052, pos.z);

    // Horizontal direction away from sun (where shadows fall)
    const sx = -sunPosition[0];
    const sz = -sunPosition[2];
    const sl = Math.hypot(sx, sz) || 1;
    this.uSunDirXZ.value.set(sx / sl, sz / sl);

    const fl = Math.hypot(forward.x, forward.z) || 1;
    this.uForwardXZ.value.set(forward.x / fl, forward.z / fl);

    // Match Knight.ts gait kinematics: moveBlend = clamp(|speed|/1.9, 0, 1), strideFreq = 2.9 + runBlend * 2.4
    const absSpeed = Math.abs(speed);
    const dir = speed >= 0 ? 1 : -1;
    const targetMove = THREE.MathUtils.clamp(absSpeed / 1.9, 0, 1);
    const runBlend = THREE.MathUtils.clamp((absSpeed - 2.1) / 2.1, 0, 1);
    this.moveBlend = THREE.MathUtils.damp(this.moveBlend, targetMove, 9, dt);

    const strideFreq = 2.9 + runBlend * 2.4;
    if (absSpeed > 0.05) {
      this.stridePhase += dt * strideFreq * dir;
    }

    this.uFootOffset.value = Math.sin(this.stridePhase);
    this.uMoveBlend.value = this.moveBlend;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
