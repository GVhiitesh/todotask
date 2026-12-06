import type { AlarmSoundType } from '../types';

class SoundService {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playOnce(sound: AlarmSoundType, volume: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const vol = Math.max(0.05, Math.min(1, volume));
    const now = ctx.currentTime;

    if (sound === 'chime') {
      this.playTone(ctx, 587.33, now, 0.22, vol * 0.45, 'sine'); // D5
      this.playTone(ctx, 880.0, now + 0.16, 0.35, vol * 0.5, 'sine'); // A5
      this.playTone(ctx, 1174.66, now + 0.32, 0.45, vol * 0.4, 'sine'); // D6
    } else if (sound === 'bell') {
      this.playTone(ctx, 783.99, now, 0.5, vol * 0.5, 'triangle'); // G5
      this.playTone(ctx, 1567.98, now + 0.02, 0.4, vol * 0.25, 'sine');
      this.playTone(ctx, 783.99, now + 0.38, 0.55, vol * 0.45, 'triangle');
    } else if (sound === 'pulse') {
      for (let i = 0; i < 3; i++) {
        this.playTone(ctx, 698.46, now + i * 0.22, 0.14, vol * 0.5, 'square');
      }
    } else {
      // gentle
      this.playTone(ctx, 523.25, now, 0.45, vol * 0.35, 'sine'); // C5
      this.playTone(ctx, 659.25, now + 0.28, 0.55, vol * 0.3, 'sine'); // E5
    }
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  public startAlarmLoop(sound: AlarmSoundType, volume: number): void {
    this.stopAlarmLoop();
    this.playOnce(sound, volume);
    this.loopTimer = window.setInterval(() => {
      this.playOnce(sound, volume);
    }, 3200);
  }

  public stopAlarmLoop(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }
}

export const soundService = new SoundService();
