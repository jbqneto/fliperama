import * as THREE from 'three';
import { ForestAudio } from '../audio/ForestAudio.ts';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.ts';
import { createKnight, type Character } from '../character/Knight.ts';
import { KnightShadow } from '../character/KnightShadow.ts';
import { Keyboard } from '../input/Keyboard.ts';
import {
  createForest,
  type ForestQualityPreset,
  type ForestSceneHandle,
} from '../world/Forest.ts';
import { LOOP_LENGTH, sampleLoop, wrapDistance } from '../world/LoopPath.ts';
import { AdaptiveQuality } from './AdaptiveQuality.ts';
import { BenchmarkTool, type BenchmarkResult } from './BenchmarkTool.ts';

export type InspectionView =
  | 'follow'
  | 'establishing01'
  | 'gameplay02'
  | 'cottageDetail'
  | 'streamDetail'
  | 'knightHero';

export interface TelemetrySnapshot {
  fps: number;
  medianFrameMs: number;
  p95FrameMs: number;
  calls: number;
  triangles: number;
  width: number;
  height: number;
  pixelRatio: number;
  pixelScale: number;
  detailScale: number;
  adaptiveEnabled: boolean;
  preset: ForestQualityPreset;
  laps: number;
  progressPct: number;
  autoWalk: boolean;
  muted: boolean;
  view: InspectionView;
  benchmarkMode: string;
}

type ExtendedForestHandle = ForestSceneHandle & {
  setDetailScale?(det: number): void;
  getShadowCalibration?(): { bias?: number; normalBias?: number };
};

declare global {
  interface Window {
    __forestShowcase?: {
      setView(view: InspectionView): void;
      setHudVisible(visible: boolean): void;
      setAutoWalk(enabled: boolean): void;
      setQualityPreset(preset: ForestQualityPreset): void;
      setAdaptiveEnabled(enabled: boolean): void;
      setScaleOverride(pixelScale: number, detailScale: number): void;
      rebakeStaticShadows(): void;
      setDistance(distance: number): void;
      resetStats(): void;
      getTelemetry(): TelemetrySnapshot;
      startTour(): void;
      startBenchmark(): void;
      stopBenchmark(): void;
      getLastBenchmarkReport(): BenchmarkResult | null;
    };
  }
}

export class ForestDemo {
  private readonly renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 160);
  private readonly follow = new ThirdPersonCamera(this.camera);
  private readonly forest: ExtendedForestHandle;
  private readonly knight: Character;
  private readonly knightShadow = new KnightShadow();
  private readonly input = new Keyboard();
  private readonly audio = new ForestAudio();
  private readonly adaptive: AdaptiveQuality;
  private readonly adaptiveForceDisabled: boolean;
  private readonly benchmark: BenchmarkTool;
  private readonly forward = new THREE.Vector3();
  private readonly hudElement: HTMLElement | null;
  private readonly benchPanel = document.querySelector<HTMLElement>('#bench-report');
  private readonly benchText = document.querySelector<HTMLElement>('#bench-text');
  private readonly benchCopyBtn = document.querySelector<HTMLButtonElement>('#bench-copy');
  private readonly benchCloseBtn = document.querySelector<HTMLButtonElement>('#bench-close');
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly sun: THREE.DirectionalLight;
  private readonly sunPosition: readonly [number, number, number];

  private activeView: InspectionView = 'follow';
  private hudVisible = true;
  private muted = false;
  private contextLost = false;
  private distance = 0;
  private laps = 0;
  private heading = 1;
  private elapsed = 0;
  private previous = 0;
  private lastHud = 0;
  private frameCount = 0;
  private started = false;
  private frameSamples: number[] = [];
  private lastWidth = 1;
  private lastHeight = 1;
  private lastPixelRatio = 1;
  private lastBenchmarkResult: BenchmarkResult | null = null;
  private benchStatusText: string | null = null;

  // Resize never invalidates the baked static shadow map.
  private readonly resize = () => {
    const w = Math.max(this.viewport.clientWidth, 1);
    const h = Math.max(this.viewport.clientHeight, 1);
    const maxDpr = this.adaptive.preset === 'high' ? 1.75 : 1.35;
    const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const dpr = Math.max(0.5, baseDpr * this.adaptive.pixelScale);
    this.lastWidth = w;
    this.lastHeight = h;
    this.lastPixelRatio = dpr;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
  };

  private readonly onContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.renderer.setAnimationLoop(null);
    this.status.textContent = 'WebGL context lost — waiting for GPU recovery…';
  };

  private readonly onContextRestored = () => {
    this.contextLost = false;
    this.invalidateStaticShadows();
    if (this.started) {
      this.previous = this.lastHud = performance.now();
      this.renderer.setAnimationLoop(this.frame);
    }
  };

  private readonly onBenchCopy = () => {
    if (!this.lastBenchmarkResult) return;
    void navigator.clipboard?.writeText(this.lastBenchmarkResult.text).then(
      () => {
        if (this.benchCopyBtn) this.benchCopyBtn.textContent = 'Copiado!';
        window.setTimeout(() => {
          if (this.benchCopyBtn) this.benchCopyBtn.textContent = 'Copiar';
        }, 1500);
      },
      () => {},
    );
  };

  private readonly onBenchClose = () => {
    this.benchPanel?.classList.add('bench-report--hidden');
  };

  constructor(
    private readonly viewport: HTMLElement,
    private readonly status: HTMLElement,
  ) {
    this.hudElement = this.status.closest('.hud');
    const params = new URLSearchParams(window.location.search);
    this.adaptiveForceDisabled = params.get('adaptive') === '0';
    this.adaptive = new AdaptiveQuality(
      params.get('preset'),
      this.adaptiveForceDisabled,
    );

    this.forest = createForest({ preset: this.adaptive.preset }) as ExtendedForestHandle;
    this.knight = createKnight();

    // Prevent the knight from baking a frozen silhouette onto the static spawn point;
    // the knight still receives static canopy shadows and casts its own dynamic contact shadow.
    this.knight.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        obj.receiveShadow = true;
      }
    });

    const spec = this.forest.getAtmosphereSpec();
    this.sunPosition = spec.sunPosition;

    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = spec.toneMappingExposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera.fov = spec.cameras.gameplay02.fov ?? 50;
    this.scene.background = new THREE.Color(spec.fogColor);
    this.scene.fog = new THREE.Fog(spec.fogColor, spec.fogNear, spec.fogFar);
    this.envRT = this.buildEnvironmentMap(
      spec.hemiSkyColor,
      spec.hemiGroundColor,
      spec.sunColor,
    );
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;

    this.scene.add(
      new THREE.HemisphereLight(
        spec.hemiSkyColor,
        spec.hemiGroundColor,
        spec.hemiIntensity,
      ),
    );

    const sun = new THREE.DirectionalLight(spec.sunColor, spec.sunIntensity);
    sun.position.set(...spec.sunPosition);
    sun.castShadow = true;
    const shadowSize = this.resolveShadowMapSize(this.adaptive.preset);
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, spec.shadowCameraBounds);
    const cal = this.forest.getShadowCalibration?.();
    sun.shadow.normalBias = cal?.normalBias ?? spec.shadowNormalBias;
    sun.shadow.bias = cal?.bias ?? -0.0004;
    this.sun = sun;

    this.scene.add(
      sun,
      sun.target,
      this.forest,
      this.knight.root,
      this.knightShadow.mesh,
    );

    this.viewport.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );

    this.benchmark = new BenchmarkTool({
      camera: this.camera,
      renderer: this.renderer,
      bookmarks: spec.cameras,
      hooks: {
        onModeChange: (mode) => {
          if (mode !== 'idle') {
            this.benchPanel?.classList.add('bench-report--hidden');
            this.input.autoWalk = false;
            this.distance = 0;
            this.heading = 1;
            this.placeCharacter(0, true, 0);
          } else {
            this.benchStatusText = null;
            this.applyCameraView();
          }
        },
        onHudVisible: (visible) => this.setHudVisible(visible),
        onQualityLock: (locked) => {
          if (!this.adaptiveForceDisabled) this.adaptive.setLocked(locked);
        },
        onStatus: (text) => {
          this.benchStatusText = text;
          this.status.textContent = text;
        },
        onReport: (result) => {
          this.lastBenchmarkResult = result;
          if (this.benchText) this.benchText.textContent = result.text;
          this.benchPanel?.classList.remove('bench-report--hidden');
        },
      },
    });

    this.benchCopyBtn?.addEventListener('click', this.onBenchCopy);
    this.benchCloseBtn?.addEventListener('click', this.onBenchClose);

    this.forest.setDetailScale?.(this.adaptive.detailScale);
    this.resize();
    window.addEventListener('resize', this.resize);

    this.applyUrlOptions(params);
    this.placeCharacter(0, true);
    this.applyCameraView();
    this.invalidateStaticShadows();
    // Pre-compile scene shaders upfront so initial camera pans/flights avoid late compilation hitches.
    this.renderer.compile(this.scene, this.camera);
    this.registerDebugHook();
  }

  private resolveShadowMapSize(preset: ForestQualityPreset): number {
    const maxTex = this.renderer.capabilities.maxTextureSize || 2048;
    const wanted = preset === 'high' ? 3072 : 2048;
    return Math.min(wanted, maxTex);
  }

  /** Sole owner of static shadow-map invalidation/rebaking (never called on resize). */
  invalidateStaticShadows(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  private buildEnvironmentMap(
    skyColor: number,
    _groundColor: number,
    sunColor: number,
  ): THREE.WebGLRenderTarget {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    // Neutral warm ivory/silver studio-forest light probe so steel renders warm silver (ref 05), not blue.
    envScene.background = new THREE.Color(0xece6db);
    const hemi = new THREE.HemisphereLight(0xfaf2e4, 0x706a5c, 1.85);
    const key = new THREE.DirectionalLight(sunColor, 3.4);
    key.position.set(10, 12, -5);
    const fill = new THREE.DirectionalLight(0xf3ece0, 1.35);
    fill.position.set(-8, 6, 10);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x6f6858 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    const skyCrown = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(skyColor).lerp(new THREE.Color(0xf6ecd8), 0.55),
        side: THREE.BackSide,
      }),
    );
    envScene.add(hemi, key, fill, ground, skyCrown);
    const rt = pmrem.fromScene(envScene, 0.04);
    ground.geometry.dispose();
    (ground.material as THREE.Material).dispose();
    skyCrown.geometry.dispose();
    (skyCrown.material as THREE.Material).dispose();
    pmrem.dispose();
    return rt;
  }

  private applyUrlOptions(params: URLSearchParams): void {
    const view = params.get('view') as InspectionView | null;
    if (
      view &&
      [
        'follow',
        'establishing01',
        'gameplay02',
        'cottageDetail',
        'streamDetail',
        'knightHero',
      ].includes(view)
    ) {
      this.activeView = view;
    }
    if (params.get('hud') === '0') {
      this.setHudVisible(false);
    }
  }

  private registerDebugHook(): void {
    window.__forestShowcase = {
      setView: (view) => {
        if (this.benchmark.takesCamera) this.benchmark.stopNow('view');
        this.activeView = view;
        this.applyCameraView();
      },
      setHudVisible: (visible) => this.setHudVisible(visible),
      setAutoWalk: (enabled) => {
        this.input.autoWalk = enabled;
      },
      setQualityPreset: (preset) => this.setQualityPreset(preset),
      setAdaptiveEnabled: (enabled) => {
        this.adaptive.setLocked(!enabled);
        if (!enabled) {
          this.adaptive.pixelScale = 1.0;
          this.adaptive.detailScale = 1.0;
          this.forest.setDetailScale?.(1.0);
          this.resize();
        }
      },
      setScaleOverride: (pixelScale, detailScale) => {
        this.adaptive.setLocked(true);
        this.adaptive.pixelScale = Math.min(1, Math.max(0.5, pixelScale));
        this.adaptive.detailScale = Math.min(1, Math.max(0.45, detailScale));
        this.forest.setDetailScale?.(this.adaptive.detailScale);
        this.resize();
      },
      rebakeStaticShadows: () => this.invalidateStaticShadows(),
      setDistance: (distance) => {
        this.distance = wrapDistance(distance);
        this.placeCharacter(0, true);
      },
      resetStats: () => {
        this.frameSamples = [];
      },
      getTelemetry: () => this.buildTelemetrySnapshot(),
      startTour: () => this.benchmark.startTour(),
      startBenchmark: () => this.benchmark.startBenchmark(),
      stopBenchmark: () => this.benchmark.stopNow('api'),
      getLastBenchmarkReport: () => this.lastBenchmarkResult,
    };
  }

  private setHudVisible(visible: boolean): void {
    this.hudVisible = visible;
    this.hudElement?.classList.toggle('hud--hidden', !visible);
  }

  private setQualityPreset(preset: ForestQualityPreset): void {
    this.adaptive.setPreset(preset);
    this.forest.applyQualityPreset(preset);
    this.forest.setDetailScale?.(1.0);
    this.knight.setQualityPreset?.(preset);
    const shadowSize = this.resolveShadowMapSize(preset);
    if (this.sun.shadow.mapSize.x !== shadowSize) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    const cal = this.forest.getShadowCalibration?.();
    if (cal?.normalBias !== undefined) this.sun.shadow.normalBias = cal.normalBias;
    if (cal?.bias !== undefined) this.sun.shadow.bias = cal.bias;
    this.invalidateStaticShadows();
    this.resize();
  }

  private placeCharacter(dt: number, snap = false, speed = 0): void {
    const sample = sampleLoop(this.distance);
    this.knight.root.position.set(sample.x, sample.y ?? 0, sample.z);
    this.forward.set(sample.dx * this.heading, 0, sample.dz * this.heading);
    this.knight.root.rotation.y = Math.atan2(this.forward.x, this.forward.z);
    this.knightShadow.update(
      this.knight.root.position,
      this.forward,
      this.sunPosition,
      dt,
      speed,
    );
    if (this.activeView === 'follow' && !this.benchmark.takesCamera) {
      this.follow.update(dt, this.knight.root.position, this.forward, snap);
    }
  }

  private applyCameraView(): void {
    if (this.benchmark.takesCamera) return;
    if (this.activeView === 'follow') {
      const fov = this.forest.getAtmosphereSpec().cameras.gameplay02.fov ?? 50;
      if (this.camera.fov !== fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      this.follow.update(0, this.knight.root.position, this.forward, true);
      return;
    }

    if (this.activeView === 'knightHero') {
      const pos = this.knight.root.position;
      const fwd =
        this.forward.lengthSq() > 0 ? this.forward : new THREE.Vector3(0, 0, 1);
      const right = new THREE.Vector3()
        .crossVectors(fwd, new THREE.Vector3(0, 1, 0))
        .normalize();
      this.camera.fov = 42;
      this.camera.updateProjectionMatrix();
      this.camera.position
        .copy(pos)
        .addScaledVector(fwd, 2.75)
        .addScaledVector(right, 0.55);
      this.camera.position.y += 1.05;
      this.camera.lookAt(pos.x, pos.y + 0.96, pos.z);
      return;
    }

    const bookmark = this.forest.getAtmosphereSpec().cameras[this.activeView];
    if (bookmark.fov && this.camera.fov !== bookmark.fov) {
      this.camera.fov = bookmark.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(...bookmark.position);
    this.camera.lookAt(...bookmark.lookAt);
  }

  private buildTelemetrySnapshot(): TelemetrySnapshot {
    const sorted = [...this.frameSamples].sort((a, b) => a - b);
    const mid = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 0;
    const p95 = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.95)] : 0;
    const avgMs =
      sorted.length > 0
        ? sorted.reduce((acc, v) => acc + v, 0) / sorted.length
        : 0;
    const { calls, triangles } = this.renderer.info.render;
    return {
      fps: avgMs > 0 ? 1000 / avgMs : 0,
      medianFrameMs: mid,
      p95FrameMs: p95,
      calls,
      triangles,
      width: this.lastWidth,
      height: this.lastHeight,
      pixelRatio: this.lastPixelRatio,
      pixelScale: this.adaptive.pixelScale,
      detailScale: this.adaptive.detailScale,
      adaptiveEnabled: !this.adaptive.locked,
      preset: this.adaptive.preset,
      laps: this.laps,
      progressPct: Math.floor((this.distance / LOOP_LENGTH) * 100),
      autoWalk: this.input.autoWalk,
      muted: this.muted,
      view: this.activeView,
      benchmarkMode: this.benchmark.state,
    };
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.previous = this.lastHud = performance.now();
    this.renderer.setAnimationLoop(this.frame);
  }

  private readonly frame = (now: number) => {
    if (this.contextLost) return;
    const rawDt = now - this.previous;
    const dt = Math.min(Math.max(rawDt / 1000, 0), 0.05);
    this.previous = now;
    this.elapsed += dt;

    if (rawDt > 0 && rawDt < 500) {
      this.frameSamples.push(rawDt);
      if (this.frameSamples.length > 360) this.frameSamples.shift();
    }

    // Handle BenchmarkTool (F/B) before consuming resetRequested.
    this.benchmark.handleInput(this.input);

    if (!this.benchmark.takesCamera) {
      const adaptiveChange = this.adaptive.sampleFrame(rawDt);
      if (adaptiveChange) {
        this.forest.setDetailScale?.(adaptiveChange.detailScale);
        this.resize();
      }
    }

    if (this.input.hudToggleRequested) {
      this.input.hudToggleRequested = false;
      this.setHudVisible(!this.hudVisible);
    }
    if (this.input.muteToggleRequested) {
      this.input.muteToggleRequested = false;
      this.muted = !this.muted;
      this.audio.setMuted(this.muted);
    }
    if (this.input.qualityToggleRequested) {
      this.input.qualityToggleRequested = false;
      this.setQualityPreset(
        this.adaptive.preset === 'recommended' ? 'high' : 'recommended',
      );
    }

    let snap = false;
    if (this.input.resetRequested) {
      this.distance = 0;
      this.laps = 0;
      this.heading = 1;
      this.input.autoWalk = false;
      this.input.resetRequested = false;
      this.activeView = 'follow';
      snap = true;
      this.applyCameraView();
    }

    this.benchmark.update(now);

    let speed = 0;
    const benchLapDist = this.benchmark.getLapDistance();
    if (this.benchmark.takesCamera) {
      if (benchLapDist !== null) {
        this.distance = wrapDistance(benchLapDist);
        speed = 3.0;
      } else {
        this.distance = 0;
        speed = 0;
      }
    } else {
      const direction = this.input.direction;
      if (direction !== 0 && this.activeView !== 'follow') {
        this.activeView = 'follow';
        snap = true;
        this.applyCameraView();
      }
      speed = direction * (this.input.running ? 4.2 : 2.0);
      if (direction !== 0) this.heading = direction;

      const next = this.distance + speed * dt;
      this.laps += Math.floor(next / LOOP_LENGTH);
      this.distance = wrapDistance(next);
    }

    this.placeCharacter(dt, snap, speed);
    this.knight.update(dt, speed);
    this.forest.update(dt, this.elapsed);
    this.audio.update(dt, this.camera.position, speed, this.forest.streamPosition);

    this.benchmark.renderFrame(() => this.renderer.render(this.scene, this.camera));
    this.adaptive.markFrameRendered();
    this.frameCount++;

    if (now - this.lastHud >= 500) {
      const fps = (this.frameCount * 1000) / (now - this.lastHud);
      const { calls, triangles } = this.renderer.info.render;
      const presetLabel = this.adaptive.preset === 'high' ? 'High' : 'Rec';
      const scalePct = Math.round(this.adaptive.pixelScale * 100);
      const audioLabel = this.muted ? 'Muted' : 'Audio';
      const baseText =
        `${fps.toFixed(0)} FPS · ${calls} calls · ${triangles} tris · ${presetLabel} (${scalePct}%) · ${audioLabel} · Lap ${this.laps} (${Math.floor((this.distance / LOOP_LENGTH) * 100)}%) · Auto ${this.input.autoWalk ? 'ON' : 'OFF'}`;
      this.status.textContent = this.benchStatusText
        ? `${this.benchStatusText} · ${baseText}`
        : baseText;
      this.lastHud = now;
      this.frameCount = 0;
    }
  };

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.benchmark.dispose();
    this.input.dispose();
    this.audio.dispose();
    this.knight.dispose();
    this.knightShadow.dispose();
    this.forest.dispose();
    this.envRT.dispose();
    this.benchCopyBtn?.removeEventListener('click', this.onBenchCopy);
    this.benchCloseBtn?.removeEventListener('click', this.onBenchClose);
    window.removeEventListener('resize', this.resize);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.onContextLost,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestored,
    );
    delete window.__forestShowcase;

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometries.add(obj.geometry);
        for (const material of Array.isArray(obj.material)
          ? obj.material
          : [obj.material]) {
          materials.add(material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
