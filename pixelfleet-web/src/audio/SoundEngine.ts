import type { EventBus } from '@core/EventBus';
import type { CombatEventMap } from '@combat/CombatEvents';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private oceanSource: AudioBufferSourceNode | null = null;
  private oceanLfo: OscillatorNode | null = null;
  private _muted = false;
  private busUnsub: Array<() => void> = [];
  private disposed = false;

  get muted(): boolean {
    return this._muted;
  }

  unlock(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startOceanAmbience();
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
    return this._muted;
  }

  attachCombatBus(bus: EventBus<CombatEventMap>): void {
    this.detachBus();
    this.busUnsub.push(
      bus.on('weaponFired', ({ isAntiAir, isHeavy }) => {
        if (isAntiAir) this.playAaShot();
        else this.playCannon(isHeavy);
      }),
      bus.on('damageDealt', ({ penetrated }) => this.playHit(penetrated)),
      bus.on('sectionDestroyed', () => this.playExplosion(1.15)),
      bus.on('waterSplash', ({ isBomb }) => this.playSplash(isBomb ? 1.25 : 0.9)),
    );
  }

  playCannon(isHeavy = true): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const now = ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Low punch body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = (isHeavy ? 125 : 175) * pitchJitter;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (isHeavy ? 0.24 : 0.16));
    oscGain.gain.setValueAtTime(isHeavy ? 0.45 : 0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.28 : 0.18));
    osc.connect(oscGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.3);

    // Filtered noise crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isHeavy ? 950 : 1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.32);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isHeavy ? 0.38 : 0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.38 : 0.22));
    noise.connect(filter).connect(nGain).connect(out);
    noise.start(now);
    noise.stop(now + 0.4);
  }

  playAaShot(): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const now = ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.22;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 * jitter, now);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter).connect(gain).connect(out);
    noise.start(now);
    noise.stop(now + 0.09);
  }

  playHit(penetrated: boolean): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = penetrated ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(penetrated ? 140 : 420 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(penetrated ? 45 : 190, now + 0.14);
    gain.gain.setValueAtTime(penetrated ? 0.22 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playExplosion(scale = 1): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const now = ctx.currentTime;
    const dur = 0.65 * scale;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + dur * 0.8);
    oscGain.gain.setValueAtTime(Math.min(0.6, 0.45 * scale), now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(oscGain).connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.05);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + dur);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(Math.min(0.55, 0.42 * scale), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(nGain).connect(out);
    noise.start(now);
    noise.stop(now + dur + 0.05);
  }

  playSplash(scale = 1): void {
    if (!this.canPlay()) return;
    const ctx = this.ctx!;
    const out = this.masterGain!;
    const now = ctx.currentTime;
    const dur = 0.28 * scale;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + dur);
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.32, 0.2 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter).connect(gain).connect(out);
    noise.start(now);
    noise.stop(now + dur + 0.04);
  }

  private startOceanAmbience(): void {
    if (this.oceanSource || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = ctx.createGain();
    gain.gain.value = 0.06;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 0.032;
    lfo.connect(lfoGain).connect(gain.gain);

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    lfo.start();
    this.oceanSource = src;
    this.oceanLfo = lfo;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private canPlay(): boolean {
    return !this.disposed && !this._muted && this.ctx !== null && this.ctx.state === 'running' && this.masterGain !== null && this.noiseBuffer !== null;
  }

  private detachBus(): void {
    for (const unsub of this.busUnsub) unsub();
    this.busUnsub.length = 0;
  }

  dispose(): void {
    this.disposed = true;
    this.detachBus();
    try { this.oceanSource?.stop(); } catch { /* noop */ }
    try { this.oceanLfo?.stop(); } catch { /* noop */ }
    this.oceanSource = null;
    this.oceanLfo = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.noiseBuffer = null;
  }
}
