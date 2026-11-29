// Procedural Cyber-Noir Web Audio Engine (Zero External Dependencies)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.ambientRunning = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.15);
    }
    return this.muted;
  }

  startAmbience() {
    if (!this.ctx || this.ambientRunning) return;
    this.ambientRunning = true;

    // Subtle rain / PC fan pink-ish filtered noise + low cyber drone
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.muted ? 0 : 0.035;

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    noise.start();
  }

  tone(freq, duration = 0.08, type = 'sine', vol = 0.08, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  click() {
    this.tone(880, 0.035, 'triangle', 0.05);
  }

  keyTap() {
    this.tone(520 + Math.random() * 180, 0.025, 'square', 0.025);
  }

  footstep() {
    this.tone(95 + Math.random() * 25, 0.06, 'sine', 0.045);
  }

  clueFound() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.09);
    this.tone(783.99, 0.22, 'sine', 0.11, 0.18);
    this.tone(1046.5, 0.32, 'sine', 0.09, 0.28);
  }

  unlock() {
    this.tone(440, 0.1, 'sine', 0.09, 0);
    this.tone(587.33, 0.12, 'sine', 0.09, 0.08);
    this.tone(880, 0.25, 'triangle', 0.11, 0.16);
  }

  error() {
    this.tone(190, 0.14, 'sawtooth', 0.07, 0);
    this.tone(145, 0.2, 'sawtooth', 0.07, 0.12);
  }

  pingRadar() {
    this.tone(1180, 0.12, 'sine', 0.09, 0);
    this.tone(1480, 0.22, 'sine', 0.08, 0.11);
  }

  glitchWarn() {
    this.tone(240, 0.09, 'sawtooth', 0.08, 0);
    this.tone(310, 0.09, 'square', 0.06, 0.08);
    this.tone(175, 0.22, 'sawtooth', 0.08, 0.16);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.5];
    const times = [0, 0.12, 0.24, 0.38, 0.55, 0.68, 0.84];
    notes.forEach((n, i) => {
      this.tone(n, i === notes.length - 1 ? 0.6 : 0.18, 'triangle', 0.11, times[i]);
    });
  }
}

export const sound = new SoundEngine();
