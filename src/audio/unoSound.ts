/** Procedural Web Audio synthesizer for tactile UNO card SFX and action cinemas. */
class UnoSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private hiddenMuted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.hiddenMuted = document.hidden;
        if (this.ctx) {
          if (document.hidden && this.ctx.state === 'running') {
            void this.ctx.suspend();
          } else if (!document.hidden && !this.muted && this.ctx.state === 'suspended') {
            void this.ctx.resume();
          }
        }
      });
    }
  }

  private ensure(): AudioContext | null {
    if (this.muted || this.hiddenMuted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  unlock(): void {
    this.ensure();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    delaySec = 0
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), t + durationSec);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + durationSec + 0.02);
  }

  playCardSnap(): void {
    this.tone(540, 210, 0.065, 'triangle', 0.11);
    this.tone(180, 95, 0.05, 'sine', 0.08, 0.01);
  }

  playDrawTick(step = 0): void {
    const base = 340 + Math.min(step, 8) * 55;
    this.tone(base, base * 1.45, 0.075, 'triangle', 0.09);
  }

  playSkipBuzz(): void {
    this.tone(240, 120, 0.22, 'sawtooth', 0.11, 0);
    this.tone(180, 90, 0.2, 'square', 0.06, 0.08);
  }

  playReverseSweep(): void {
    this.tone(280, 740, 0.14, 'sine', 0.09, 0);
    this.tone(740, 320, 0.16, 'triangle', 0.08, 0.1);
  }

  playWildChord(): void {
    this.tone(392, 523, 0.18, 'triangle', 0.09, 0);
    this.tone(523, 659, 0.22, 'triangle', 0.08, 0.05);
    this.tone(659, 784, 0.28, 'sine', 0.1, 0.1);
  }

  playDuelClang(): void {
    this.tone(920, 420, 0.16, 'sawtooth', 0.1, 0);
    this.tone(1340, 560, 0.2, 'triangle', 0.09, 0.03);
  }

  playSilenceLock(): void {
    this.tone(190, 55, 0.24, 'sine', 0.14, 0);
  }

  playUnoShout(): void {
    this.tone(523, 659, 0.15, 'triangle', 0.13, 0);
    this.tone(659, 784, 0.15, 'triangle', 0.13, 0.08);
    this.tone(784, 1046, 0.32, 'sine', 0.15, 0.16);
  }

  playCatchAlarm(): void {
    this.tone(680, 460, 0.16, 'sawtooth', 0.1, 0);
    this.tone(460, 680, 0.18, 'sawtooth', 0.1, 0.17);
  }

  playVictoryFanfare(): void {
    this.tone(440, 554, 0.14, 'triangle', 0.11, 0);
    this.tone(554, 659, 0.14, 'triangle', 0.11, 0.11);
    this.tone(659, 880, 0.26, 'sine', 0.13, 0.22);
    this.tone(880, 1174, 0.36, 'sine', 0.14, 0.36);
  }
}

export const unoSound = new UnoSoundEngine();
