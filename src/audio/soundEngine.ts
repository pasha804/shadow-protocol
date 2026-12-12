class TacticalSoundEngine {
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
          } else if (!document.hidden && this.ctx.state === 'suspended' && !this.muted) {
            void this.ctx.resume();
          }
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.hiddenMuted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playUiClick() {
    this.tone(620, 420, 0.05, 'triangle', 0.08);
  }

  public playFootstep() {
    this.tone(140, 65, 0.045, 'sine', 0.035);
  }

  public playTaskSuccess() {
    this.tone(440, 554, 0.12, 'triangle', 0.09, 0);
    this.tone(554, 659, 0.14, 'triangle', 0.09, 0.08);
    this.tone(659, 880, 0.22, 'sine', 0.11, 0.16);
  }

  public playTaskFail() {
    this.tone(220, 130, 0.18, 'sawtooth', 0.08);
  }

  public playRoleReveal(isMole: boolean) {
    if (isMole) {
      this.tone(110, 42, 0.75, 'sawtooth', 0.16, 0);
      this.tone(240, 180, 0.45, 'triangle', 0.1, 0.12);
    } else {
      this.tone(180, 90, 0.55, 'sine', 0.14, 0);
      this.tone(520, 780, 0.35, 'triangle', 0.08, 0.1);
    }
  }

  public playTakedown() {
    this.tone(160, 36, 0.28, 'sawtooth', 0.18, 0);
    this.tone(520, 120, 0.12, 'square', 0.08, 0.02);
  }

  public playAlarm() {
    this.tone(660, 520, 0.18, 'sawtooth', 0.09, 0);
    this.tone(520, 660, 0.18, 'sawtooth', 0.09, 0.2);
  }

  public playVoteLock() {
    this.tone(720, 960, 0.09, 'sine', 0.09);
  }
}

export const soundEngine = new TacticalSoundEngine();
