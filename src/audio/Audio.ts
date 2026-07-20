import type { BiomeId } from "../world/Biome";

/**
 * Procedural Web Audio bed + one-shot cues.
 * Starts on first user gesture (autoplay policy).
 */
export class AudioBed {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private muted = false;
  private started = false;
  private currentBiome: BiomeId | null = null;
  private bedNodes: AudioNode[] = [];
  private noiseBuf: AudioBuffer | null = null;

  get isMuted(): boolean {
    return this.muted;
  }

  async ensureStarted(): Promise<void> {
    if (this.started) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.bedGain = this.ctx.createGain();
    this.bedGain.gain.value = 0.22;
    this.bedGain.connect(this.master);
    this.noiseBuf = this.makeNoiseBuffer();
    this.started = true;
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  setBiome(biome: BiomeId): void {
    if (!this.ctx || !this.bedGain || !this.started) {
      this.currentBiome = biome;
      return;
    }
    if (this.currentBiome === biome && this.bedNodes.length > 0) return;
    this.currentBiome = biome;
    this.stopBed();
    this.startBed(biome);
  }

  gather(): void {
    this.blip(880, 0.05, 0.08, "triangle");
  }

  impact(): void {
    this.blip(90, 0.08, 0.12, "sawtooth");
    this.noiseBurst(0.06, 0.15);
  }

  shed(): void {
    this.blip(220, 0.1, 0.07, "square");
    this.noiseBurst(0.08, 0.1);
  }

  win(): void {
    this.blip(523, 0.12, 0.1, "sine");
    setTimeout(() => this.blip(659, 0.12, 0.1, "sine"), 120);
    setTimeout(() => this.blip(784, 0.18, 0.12, "sine"), 240);
  }

  lose(): void {
    this.blip(200, 0.2, 0.12, "sawtooth");
    setTimeout(() => this.blip(140, 0.28, 0.1, "sawtooth"), 160);
  }

  private stopBed(): void {
    for (const n of this.bedNodes) {
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.bedNodes = [];
  }

  private startBed(biome: BiomeId): void {
    if (!this.ctx || !this.bedGain || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    const tone = this.ctx.createOscillator();
    tone.type = "sine";
    const toneGain = this.ctx.createGain();
    toneGain.gain.value = 0.03;

    switch (biome) {
      case "forest":
        filter.frequency.value = 420;
        filter.Q.value = 0.6;
        tone.frequency.value = 110;
        break;
      case "desert":
        filter.frequency.value = 900;
        filter.Q.value = 0.4;
        tone.frequency.value = 165;
        break;
      case "industrial":
        filter.frequency.value = 280;
        filter.Q.value = 1.2;
        tone.frequency.value = 55;
        tone.type = "triangle";
        break;
      case "arctic":
        filter.frequency.value = 1400;
        filter.Q.value = 0.35;
        tone.frequency.value = 220;
        break;
    }

    src.connect(filter);
    filter.connect(this.bedGain);
    tone.connect(toneGain);
    toneGain.connect(this.bedGain);
    src.start();
    tone.start();
    this.bedNodes.push(src, filter, tone, toneGain);
  }

  private blip(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorType,
  ): void {
    if (!this.ctx || !this.master || !this.started || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, gain: number): void {
    if (!this.ctx || !this.master || !this.noiseBuf || !this.started || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private makeNoiseBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}

export const audio = new AudioBed();
