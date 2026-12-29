class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPick() {
    this.playTone(440, 0.08, 'triangle', 0.14, 0, 620);
    this.playTone(880, 0.06, 'sine', 0.06, 0.015, 1040);
  }

  playSlotLand() {
    this.playTone(260, 0.06, 'sine', 0.09, 0, 190);
  }

  playMatch(combo = 1) {
    const semitoneBoost = Math.min(combo - 1, 7) * 2;
    const mult = Math.pow(2, semitoneBoost / 12);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n * mult, 0.22, 'triangle', 0.13, idx * 0.045);
    });
  }

  playUndo() {
    this.playTone(540, 0.1, 'triangle', 0.12, 0, 340);
  }

  playShuffle() {
    for (let i = 0; i < 6; i++) {
      this.playTone(240 + i * 75, 0.09, 'sine', 0.08, i * 0.035, 320 + i * 95);
    }
  }

  playMagnet() {
    this.playTone(300, 0.26, 'sawtooth', 0.07, 0, 880);
    this.playTone(600, 0.24, 'triangle', 0.11, 0.08, 1200);
  }

  playFreeze() {
    const notes = [1174.66, 1567.98, 2093.0];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.34, 'sine', 0.09, idx * 0.07);
    });
  }

  playWin() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((n, idx) => {
      this.playTone(n, 0.32, 'triangle', 0.15, idx * 0.09);
    });
  }

  playLose() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.26, 'sawtooth', 0.08, idx * 0.12);
    });
  }
}

export const sound = new SoundEngine();
