import * as THREE from 'three';
import type { CameraBookmark } from '../world/Atmosphere.ts';
import { LOOP_LENGTH, sampleLoop } from '../world/LoopPath.ts';
import type { Keyboard } from '../input/Keyboard.ts';

// F: scripted camera tour (~55 s). B: the same tour as a benchmark with frame timing and locked resolution.
// Host wiring: call handleInput(kb) first each frame, then update(now), then renderFrame(() => renderer.render(...)).
// While mode !== 'idle' the host must not drive the camera (skip its follow/inspection update).

export type BenchmarkMode = 'idle' | 'tour' | 'bench';
export type BenchmarkBookmarkName = 'establishing01' | 'gameplay02' | 'cottageDetail' | 'streamDetail';

export interface BenchmarkStats {
  samples: number;
  avgMs: number;
  medianMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

export interface BenchmarkData {
  completed: boolean;
  stopReason: string;
  resolution: { width: number; height: number; pixelRatio: number };
  durationS: number;
  frames: number;
  droppedFrames: number;
  avgFps: number;
  frame: BenchmarkStats | null;
  gpu: { available: boolean; note: string; stats: BenchmarkStats | null };
}

export interface BenchmarkResult {
  data: BenchmarkData;
  text: string;
  json: string;
}

export interface BenchmarkHooks {
  onModeChange?(mode: BenchmarkMode): void;
  /** false while a benchmark runs (HUD hidden) */
  onHudVisible?(visible: boolean): void;
  /** true while a benchmark runs: the host must hold the adaptive resolution (no pixel/detail changes) */
  onQualityLock?(locked: boolean): void;
  onStatus?(text: string): void;
  onReport?(result: BenchmarkResult): void;
}

export interface BenchmarkToolOptions {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  bookmarks: Record<BenchmarkBookmarkName, CameraBookmark>;
  hooks?: BenchmarkHooks;
  /** lap speed along the loop in m/s, default 3.0 */
  lapSpeed?: number;
}

interface Pose {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
}

type Segment =
  | { kind: 'hold'; duration: number; pose: Pose }
  | { kind: 'move'; duration: number; from: Pose; to: Pose }
  | { kind: 'lap'; duration: number };

const MAX_FRAMES = 1 << 16;
const UP = new THREE.Vector3(0, 1, 0);
const GRACE_FRAMES = 120; // max frames to wait for late GPU timer results after a benchmark stops

interface DisjointTimerExt {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

/** EXT_disjoint_timer_query_webgl2 wrapper: one query per frame, results polled asynchronously. */
class GpuTimer {
  readonly available: boolean;
  readonly note: string;
  private readonly gl: WebGL2RenderingContext | null;
  private readonly ext: DisjointTimerExt | null;
  private pending: WebGLQuery[] = [];

  constructor(gl: WebGL2RenderingContext | null) {
    this.gl = gl;
    this.ext = gl ? (gl.getExtension('EXT_disjoint_timer_query_webgl2') as DisjointTimerExt | null) : null;
    this.available = this.ext !== null;
    this.note = this.available
      ? 'GPU timer ativo (EXT_disjoint_timer_query_webgl2)'
      : 'GPU timer indisponível (EXT_disjoint_timer_query_webgl2 não exposta pelo navegador)';
  }

  get pendingCount(): number { return this.pending.length; }

  begin(): void {
    if (!this.gl || !this.ext) return;
    const query = this.gl.createQuery();
    if (!query) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, query);
    this.pending.push(query);
  }

  end(): void {
    if (!this.gl || !this.ext) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
  }

  /** Calls sink(ms) for each finished query in submission order; results from a disjoint GPU frame are discarded. */
  poll(sink: (ms: number) => void): void {
    const gl = this.gl;
    const ext = this.ext;
    if (!gl || !ext || this.pending.length === 0) return;
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
    while (this.pending.length > 0) {
      const query = this.pending[0];
      if (!(gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) as boolean)) break;
      this.pending.shift();
      const ns = gl.getQueryParameter(query, gl.QUERY_RESULT) as number;
      gl.deleteQuery(query);
      if (!disjoint) sink(ns / 1e6);
    }
    while (this.pending.length > 120) gl.deleteQuery(this.pending.shift()!);
  }

  dispose(): void {
    for (const query of this.pending) this.gl?.deleteQuery(query);
    this.pending = [];
  }
}

function stats(values: Float32Array): BenchmarkStats | null {
  if (values.length === 0) return null;
  const sorted = Float32Array.from(values).sort();
  let sum = 0;
  for (const v of sorted) sum += v;
  const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  return {
    samples: sorted.length,
    avgMs: sum / sorted.length,
    medianMs: at(0.5),
    p95Ms: at(0.95),
    p99Ms: at(0.99),
    maxMs: sorted[sorted.length - 1],
  };
}

function fmt(ms: number): string { return ms.toFixed(2); }

export class BenchmarkTool {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly hooks: BenchmarkHooks;
  private readonly segments: Segment[];
  private readonly totalDuration: number;
  private readonly lapSpeed: number;
  private readonly followOffsets: { back: number; up: number; side: number; lookY: number; lookAhead: number; lookSide: number };
  private readonly gpu: GpuTimer;
  private readonly frameMs = new Float32Array(MAX_FRAMES);
  private readonly gpuMs = new Float32Array(MAX_FRAMES);
  private frameCount = 0;
  private gpuCount = 0;
  private droppedFrames = 0;
  private mode: BenchmarkMode = 'idle';
  private clock = 0;
  private lastNow: number | null = null;
  private lastStatusNow = 0;
  private awaitingGpu = false;
  private graceFrames = 0;
  private stopReason = '';
  private benchDurationMs = 0;

  constructor(options: BenchmarkToolOptions) {
    this.camera = options.camera;
    this.renderer = options.renderer;
    this.hooks = options.hooks ?? {};
    this.lapSpeed = options.lapSpeed ?? 3.0;
    const b = options.bookmarks;
    const toPose = (bm: CameraBookmark): Pose => ({
      position: new THREE.Vector3(...bm.position),
      lookAt: new THREE.Vector3(...bm.lookAt),
      fov: bm.fov ?? 50,
    });

    // Offsets of the third-person rig, derived from the gameplay02 bookmark at spawn (distance 0, heading +Z),
    // so the lap reproduces the reference framing exactly at its start.
    const spawn = sampleLoop(0);
    const spawnBase = new THREE.Vector3(spawn.x, 0, spawn.z);
    const spawnFwd = new THREE.Vector3(spawn.dx, 0, spawn.dz);
    const spawnRight = new THREE.Vector3().crossVectors(spawnFwd, UP).normalize();
    const gp = b.gameplay02;
    const rel = new THREE.Vector3(...gp.position).sub(spawnBase);
    const relLook = new THREE.Vector3(...gp.lookAt).sub(spawnBase);
    this.followOffsets = {
      back: -rel.dot(spawnFwd),
      up: rel.y,
      side: rel.dot(spawnRight),
      lookY: relLook.y,
      lookAhead: relLook.dot(spawnFwd),
      lookSide: relLook.dot(spawnRight),
    };

    const establishing = toPose(b.establishing01);
    const cottage = toPose(b.cottageDetail);
    const stream = toPose(b.streamDetail);
    const start = this.followPose(0);
    this.segments = [
      { kind: 'hold', duration: 6, pose: establishing },
      { kind: 'move', duration: 4, from: establishing, to: cottage },
      { kind: 'hold', duration: 6, pose: cottage },
      { kind: 'move', duration: 4, from: cottage, to: stream },
      { kind: 'hold', duration: 6, pose: stream },
      { kind: 'move', duration: 4, from: stream, to: start },
      { kind: 'lap', duration: LOOP_LENGTH / this.lapSpeed },
    ];
    this.totalDuration = this.segments.reduce((sum, s) => sum + s.duration, 0);

    this.gpu = new GpuTimer(options.renderer.getContext() as WebGL2RenderingContext | null);
  }

  /** Current mode; 'idle' means the host drives the camera. */
  get state(): BenchmarkMode { return this.mode; }
  get takesCamera(): boolean { return this.mode !== 'idle'; }
  get duration(): number { return this.totalDuration; }
  get elapsed(): number { return this.clock; }
  get gpuAvailable(): boolean { return this.gpu.available; }

  /** Returns current loop distance (meters) when in the trailing lap segment, or null during vista holds/transitions. */
  getLapDistance(): number | null {
    if (this.mode === 'idle') return null;
    let rest = this.clock;
    for (const seg of this.segments) {
      if (rest > seg.duration && seg !== this.segments[this.segments.length - 1]) {
        rest -= seg.duration;
        continue;
      }
      return seg.kind === 'lap' ? Math.min(rest * this.lapSpeed, LOOP_LENGTH) : null;
    }
    return null;
  }

  /** Reads the one-shot keys. F/B toggle, R or a fresh W/S press stops a running mode. */
  handleInput(kb: Keyboard): void {
    if (kb.flyTourToggleRequested) {
      kb.flyTourToggleRequested = false;
      this.toggle('tour');
    }
    if (kb.benchmarkToggleRequested) {
      kb.benchmarkToggleRequested = false;
      this.toggle('bench');
    }
    if (this.mode !== 'idle' && (kb.resetRequested || kb.walkPressRequested)) {
      this.stop(kb.resetRequested ? 'R' : 'W/S');
    }
    kb.walkPressRequested = false;
  }

  startTour(): void { this.toggle('tour'); }
  startBenchmark(): void { this.toggle('bench'); }
  stopNow(reason = 'manual'): void { this.stop(reason); }

  /** Call once per frame before rendering with performance.now(). Moves the camera while active and records frame times. */
  update(nowMs: number): void {
    const first = this.lastNow === null;
    const raw = first ? 0 : nowMs - (this.lastNow as number);
    this.lastNow = nowMs;
    if (this.mode === 'idle') return;

    if (this.mode === 'bench' && !first) {
      this.benchDurationMs += raw;
      if (this.frameCount < MAX_FRAMES) this.frameMs[this.frameCount++] = raw;
      else this.droppedFrames++;
    }
    this.clock += Math.min(raw / 1000, 0.1);
    if (this.clock >= this.totalDuration) {
      this.stop('completed');
      return;
    }
    const pose = this.poseAt(this.clock);
    this.camera.position.copy(pose.position);
    this.camera.lookAt(pose.lookAt);
    if (this.camera.fov !== pose.fov) {
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
    }
    if (nowMs - this.lastStatusNow >= 500) {
      this.lastStatusNow = nowMs;
      const label = this.mode === 'bench'
        ? `Bench ${this.clock.toFixed(1)} / ${this.totalDuration.toFixed(1)} s · ${this.frameCount} frames`
        : `Tour ${this.clock.toFixed(1)} / ${this.totalDuration.toFixed(1)} s`;
      this.hooks.onStatus?.(label);
    }
  }

  /** Wraps the scene render. In bench mode the GPU time of this frame is measured when the extension exists. */
  renderFrame(render: () => void): void {
    const measure = this.mode === 'bench';
    if (measure) this.gpu.begin();
    render();
    if (measure) this.gpu.end();
    this.gpu.poll(ms => {
      if (this.gpuCount < MAX_FRAMES) this.gpuMs[this.gpuCount++] = ms;
    });
    if (this.awaitingGpu) {
      this.graceFrames++;
      if (this.gpu.pendingCount === 0 || this.graceFrames > GRACE_FRAMES) this.finishReport();
    }
  }

  dispose(): void {
    if (this.mode !== 'idle') this.stop('dispose');
    this.gpu.dispose();
  }

  private toggle(kind: 'tour' | 'bench'): void {
    if (this.mode !== 'idle') {
      this.stop(kind === 'tour' ? 'F' : 'B');
      return;
    }
    this.start(kind);
  }

  private start(kind: 'tour' | 'bench'): void {
    // A previous benchmark still waiting for GPU results is reported now; its late queries are discarded.
    if (this.awaitingGpu) this.finishReport();
    this.gpu.dispose();
    this.mode = kind;
    this.clock = 0;
    this.lastNow = null;
    this.lastStatusNow = 0;
    this.frameCount = 0;
    this.gpuCount = 0;
    this.droppedFrames = 0;
    this.benchDurationMs = 0;
    this.stopReason = '';
    this.awaitingGpu = false;
    if (kind === 'bench') {
      this.hooks.onQualityLock?.(true);
      this.hooks.onHudVisible?.(false);
    }
    this.hooks.onModeChange?.(kind);
  }

  private stop(reason: string): void {
    if (this.mode === 'idle') return;
    const wasBench = this.mode === 'bench';
    this.mode = 'idle';
    this.stopReason = reason;
    this.hooks.onModeChange?.('idle');
    this.hooks.onStatus?.(reason === 'completed' ? 'Tour concluído' : `Parado (${reason})`);
    if (wasBench) {
      this.hooks.onQualityLock?.(false);
      this.hooks.onHudVisible?.(true);
      if (this.frameCount > 0) {
        this.awaitingGpu = true;
        this.graceFrames = 0;
        if (this.gpu.pendingCount === 0) this.finishReport();
      }
    }
  }

  private finishReport(): void {
    this.awaitingGpu = false;
    const frame = stats(this.frameMs.subarray(0, this.frameCount));
    const gpuStats = stats(this.gpuMs.subarray(0, this.gpuCount));
    const completed = this.stopReason === 'completed';
    const pr = this.renderer.getPixelRatio();
    const width = this.renderer.domElement.width;
    const height = this.renderer.domElement.height;
    const durationS = this.benchDurationMs / 1000;
    const avgFps = frame ? 1000 / frame.avgMs : 0;
    const data: BenchmarkData = {
      completed,
      stopReason: this.stopReason,
      resolution: { width, height, pixelRatio: pr },
      durationS,
      frames: this.frameCount,
      droppedFrames: this.droppedFrames,
      avgFps,
      frame,
      gpu: { available: this.gpu.available, note: this.gpu.note, stats: gpuStats },
    };
    const lines = [
      `Benchmark ${width}×${height} @ ${pr.toFixed(2)}× · ${completed ? 'completo' : `interrompido (${this.stopReason})`}`,
      `Frames: ${this.frameCount}${this.droppedFrames ? ` (+${this.droppedFrames} descartados)` : ''} · duração ${durationS.toFixed(1)} s · avg ${avgFps.toFixed(1)} FPS`,
      frame
        ? `Frame ms: avg ${fmt(frame.avgMs)} · mediana ${fmt(frame.medianMs)} · p95 ${fmt(frame.p95Ms)} · p99 ${fmt(frame.p99Ms)} · max ${fmt(frame.maxMs)}`
        : 'Frame ms: sem amostras',
      gpuStats
        ? `GPU ms: avg ${fmt(gpuStats.avgMs)} · mediana ${fmt(gpuStats.medianMs)} · p95 ${fmt(gpuStats.p95Ms)} · p99 ${fmt(gpuStats.p99Ms)} · max ${fmt(gpuStats.maxMs)}`
        : `GPU ms: ${this.gpu.available ? 'sem amostras ainda' : 'GPU timer indisponível'}`,
    ];
    const result: BenchmarkResult = { data, text: lines.join('\n'), json: JSON.stringify(data, null, 2) };
    this.hooks.onReport?.(result);
  }

  private followPose(distance: number): Pose {
    const s = sampleLoop(distance);
    const base = new THREE.Vector3(s.x, 0, s.z);
    const fwd = new THREE.Vector3(s.dx, 0, s.dz);
    const right = new THREE.Vector3().crossVectors(fwd, UP).normalize();
    const o = this.followOffsets;
    const position = base.clone().addScaledVector(fwd, -o.back).addScaledVector(right, o.side);
    position.y += o.up;
    const lookAt = base.clone().addScaledVector(fwd, o.lookAhead).addScaledVector(right, o.lookSide);
    lookAt.y += o.lookY;
    return { position, lookAt, fov: 50 };
  }

  private poseAt(t: number): Pose {
    let rest = t;
    for (const seg of this.segments) {
      if (rest > seg.duration && seg !== this.segments[this.segments.length - 1]) {
        rest -= seg.duration;
        continue;
      }
      const u = Math.min(1, Math.max(0, rest / seg.duration));
      if (seg.kind === 'hold') return seg.pose;
      if (seg.kind === 'lap') return this.followPose(Math.min(rest * this.lapSpeed, LOOP_LENGTH));
      const e = u * u * (3 - 2 * u); // smoothstep
      return {
        position: seg.from.position.clone().lerp(seg.to.position, e),
        lookAt: seg.from.lookAt.clone().lerp(seg.to.lookAt, e),
        fov: seg.from.fov + (seg.to.fov - seg.from.fov) * e,
      };
    }
    throw new Error('unreachable: empty tour');
  }
}
