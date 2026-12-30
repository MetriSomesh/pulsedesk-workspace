import type { AmbientSound } from '../core/types.ts';

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

/**
 * Zero-dependency Web Audio API engine for Pomodoro chimes and gentle ambient focus soundscapes.
 * Safari & macOS safe (resumes on user gesture).
 */
export class FocusAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private currentMode: AmbientSound = 'off';
  private volume = 0.35;

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined);
      return this.ctx;
    }
    const Ctor = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setAmbient(mode: AmbientSound, volume: number): void {
    this.volume = volume;
    if (mode === this.currentMode && this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(volume * 0.25, this.ctx.currentTime, 0.12);
      return;
    }
    this.stopAmbient();
    this.currentMode = mode;
    if (mode === 'off') return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);

    if (mode === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    } else {
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    if (mode === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.55;
    } else if (mode === 'cafe') {
      filter.type = 'lowpass';
      filter.frequency.value = 420;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 260;
    }

    const gain = ctx.createGain();
    gain.gain.value = volume * (mode === 'brown' ? 0.34 : 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.noiseNode = src;
    this.ambientGain = gain;
  }

  public stopAmbient(): void {
    try {
      this.noiseNode?.stop();
    } catch {
      // Ignore already stopped
    }
    this.noiseNode?.disconnect();
    this.ambientGain?.disconnect();
    this.noiseNode = null;
    this.ambientGain = null;
    this.currentMode = 'off';
  }

  public playChime(isBreak = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = isBreak ? [523.25, 659.25] : [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14 * Math.max(0.3, this.volume + 0.4), t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }
}
