import type { Vector3 } from 'three';

// Procedural ambience (Web Audio only, no files, no music). Starts after the first user gesture.
const MASTER_GAIN = 0.6;
const STRIDE = 0.9; // metres between footsteps

export class ForestAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private streamGain: GainNode | null = null;
  private streamPanner: PannerNode | null = null;
  private muted = false;
  private stepDistance = 0;
  private birdIn = 2;
  private readonly onGesture = () => this.unlock();

  constructor() {
    window.addEventListener('pointerdown', this.onGesture);
    window.addEventListener('keydown', this.onGesture);
  }

  unlock(): void {
    if (!this.ctx) {
      if (!window.AudioContext) return;
      this.ctx = new AudioContext();
      this.build(this.ctx);
    }
    const ctx = this.ctx;
    if (ctx.state === 'running') { this.detachGestures(); return; }
    ctx.resume().then(() => this.detachGestures(), () => { /* still blocked; next gesture retries */ });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(muted ? 0 : MASTER_GAIN, this.ctx.currentTime, 0.05);
  }

  update(dt: number, listenerPos: Vector3, speed: number, streamPos?: Vector3): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.master || !this.windGain || !this.streamGain || !this.streamPanner) return;
    const now = ctx.currentTime;

    const listener = ctx.listener;
    listener.positionX.value = listenerPos.x;
    listener.positionY.value = listenerPos.y;
    listener.positionZ.value = listenerPos.z;

    if (streamPos) {
      this.streamPanner.positionX.value = streamPos.x;
      this.streamPanner.positionY.value = streamPos.y;
      this.streamPanner.positionZ.value = streamPos.z;
      const d = listenerPos.distanceTo(streamPos);
      this.streamGain.gain.setTargetAtTime(Math.min(1, Math.max(0, 1 - d / 28)) * 0.5, now, 0.3);
    }

    // Slow wind swell; no periodic restart, so the loop seam stays silent-safe.
    this.windGain.gain.setTargetAtTime(0.09 + 0.04 * Math.sin(now * 0.21), now, 0.8);

    if (Math.abs(speed) > 0.1) {
      this.stepDistance += Math.abs(speed) * dt;
      if (this.stepDistance >= STRIDE) {
        this.stepDistance -= STRIDE;
        this.step(ctx, this.master, Math.abs(speed) > 3 ? 0.35 : 0.22);
      }
    } else {
      this.stepDistance = 0;
    }

    this.birdIn -= dt;
    if (this.birdIn <= 0) {
      this.chirp(ctx, this.master);
      this.birdIn = 2.5 + Math.random() * 6;
    }
  }

  dispose(): void {
    this.detachGestures();
    void this.ctx?.close();
    this.ctx = this.master = this.noise = this.windGain = this.streamGain = this.streamPanner = null;
  }

  private build(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : MASTER_GAIN;
    master.connect(ctx.destination);
    this.master = master;

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.noise = noise;

    // Wind: low-passed loop of noise.
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windLow = ctx.createBiquadFilter();
    windLow.type = 'lowpass';
    windLow.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.1;
    wind.connect(windLow).connect(this.windGain).connect(master);
    wind.start();

    // Stream: band-passed noise, spatialised at streamPos.
    const water = ctx.createBufferSource();
    water.buffer = noise;
    water.loop = true;
    const waterBand = ctx.createBiquadFilter();
    waterBand.type = 'bandpass';
    waterBand.frequency.value = 1400;
    waterBand.Q.value = 0.8;
    this.streamGain = ctx.createGain();
    this.streamGain.gain.value = 0;
    this.streamPanner = ctx.createPanner();
    this.streamPanner.panningModel = 'HRTF';
    this.streamPanner.distanceModel = 'inverse';
    this.streamPanner.refDistance = 2;
    this.streamPanner.rolloffFactor = 1.2;
    water.connect(waterBand).connect(this.streamGain).connect(this.streamPanner).connect(master);
    water.start();
  }

  private step(ctx: AudioContext, master: GainNode, level: number): void {
    if (!this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 350;
    const env = ctx.createGain();
    env.gain.setValueAtTime(level, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(low).connect(env).connect(master);
    src.start(t, Math.random() * 1.5, 0.15);
  }

  private chirp(ctx: AudioContext, master: GainNode): void {
    const t = ctx.currentTime;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(master);
    const notes = 2 + Math.floor(Math.random() * 3);
    let at = t;
    let last: OscillatorNode | null = null;
    for (let i = 0; i < notes; i++) {
      const osc = ctx.createOscillator();
      const f = 2400 + Math.random() * 1800;
      osc.frequency.setValueAtTime(f, at);
      osc.frequency.exponentialRampToValueAtTime(f * (1.2 + Math.random() * 0.3), at + 0.08);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.25, at + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
      osc.connect(env).connect(pan);
      osc.start(at);
      osc.stop(at + 0.1);
      last = osc;
      at += 0.14 + Math.random() * 0.08;
    }
    // Release the chirp's nodes once the last note ends.
    if (last) last.onended = () => pan.disconnect();
  }

  private detachGestures(): void {
    window.removeEventListener('pointerdown', this.onGesture);
    window.removeEventListener('keydown', this.onGesture);
  }
}
