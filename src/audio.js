// Procedural Web Audio API SFX Engine (Zero external assets required)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.22;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, endFreq, duration, type = 'sine', gainMult = 1.0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(this.volume * gainMult, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, gainMult = 0.7, filterFreq = 1200) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(this.volume * gainMult, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playShoot(kind = 'rifle') {
    switch (kind) {
      case 'shotgun':
        this.playNoise(0.16, 0.9, 950);
        this.playTone(170, 55, 0.14, 'sawtooth', 0.6);
        break;
      case 'rocket':
        this.playNoise(0.24, 0.8, 700);
        this.playTone(220, 70, 0.22, 'triangle', 0.7);
        break;
      case 'railgun':
        this.playTone(1100, 180, 0.22, 'sawtooth', 0.8);
        this.playNoise(0.12, 0.5, 2600);
        break;
      case 'smg':
        this.playTone(620, 260, 0.05, 'square', 0.32);
        break;
      case 'beam':
        this.playTone(880, 520, 0.11, 'sine', 0.45);
        break;
      case 'cryo':
        this.playTone(1400, 900, 0.07, 'sine', 0.25);
        break;
      case 'shuriken':
        this.playTone(1250, 620, 0.08, 'triangle', 0.38);
        break;
      case 'sonic':
        this.playTone(440, 660, 0.12, 'sine', 0.45);
        break;
      case 'fire':
        this.playNoise(0.11, 0.45, 1500);
        this.playTone(300, 140, 0.09, 'sawtooth', 0.35);
        break;
      case 'hammer':
        this.playNoise(0.16, 0.75, 520);
        this.playTone(150, 48, 0.18, 'triangle', 0.8);
        break;
      case 'slash':
        this.playNoise(0.09, 0.4, 3200);
        this.playTone(980, 320, 0.09, 'triangle', 0.45);
        break;
      default:
        this.playTone(540, 190, 0.075, 'sawtooth', 0.38);
    }
  }

  playHit() {
    this.playTone(950, 1300, 0.05, 'triangle', 0.35);
  }

  playElim() {
    this.playTone(520, 780, 0.12, 'triangle', 0.65);
    setTimeout(() => this.playTone(780, 1040, 0.18, 'sine', 0.7), 70);
  }

  playExplosion() {
    this.playNoise(0.35, 1.0, 480);
    this.playTone(120, 32, 0.3, 'sine', 0.85);
  }

  playAbility() {
    this.playTone(360, 720, 0.14, 'triangle', 0.55);
  }

  playUlt() {
    this.playTone(330, 660, 0.2, 'sawtooth', 0.7);
    setTimeout(() => this.playTone(495, 990, 0.32, 'triangle', 0.75), 110);
  }

  playUi() {
    this.playTone(680, 880, 0.055, 'sine', 0.3);
  }
}

export const sfx = new SoundEngine();
