// Layered Procedural Web Audio API SFX Engine (Zero external assets required)
// Features: Master DynamicsCompressor, cached noise buffers, stereo spatial panning,
// pitch/filter micro-variation, and bespoke layered synthesis for weapons, abilities & feedback.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.volume = 0.28;
    this.lastFootstepAt = 0;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Master bus: Gain -> Compressor -> Destination (punchy, zero clipping in 4v4 chaos)
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

        this.master = this.ctx.createGain();
        this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime);

        this.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        // Pre-bake 1.5s white noise buffer once for zero-allocation noise bursts
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 1.5);
        this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  _ready() {
    if (!this.enabled) return false;
    this.init();
    return !!(this.ctx && this.master);
  }

  _jitter(val, amt = 0.06) {
    return val * (1 + (Math.random() * 2 - 1) * amt);
  }

  _routeOut(node, pan = 0) {
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), this.ctx.currentTime);
      node.connect(panner);
      panner.connect(this.master);
    } else {
      node.connect(this.master);
    }
  }

  playTone(freq, endFreq, duration, type = 'sine', gainMult = 1.0, opts = {}) {
    if (!this._ready()) return;
    const {
      delay = 0,
      pan = 0,
      attack = 0.004,
      filterType = null,
      filterFreq = 2400,
      filterEnd = null,
      q = 1.2,
      detune = 0,
    } = opts;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    if (detune) osc.detune.setValueAtTime(detune, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, gainMult), now + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    if (filterType) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = filterType;
      flt.Q.setValueAtTime(q, now);
      flt.frequency.setValueAtTime(Math.max(40, filterFreq), now);
      if (filterEnd != null) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), now + duration);
      }
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    this._routeOut(gain, pan);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  playNoise(duration, gainMult = 0.7, filterFreq = 1200, opts = {}) {
    if (!this._ready() || !this.noiseBuffer) return;
    const {
      delay = 0,
      pan = 0,
      attack = 0.003,
      filterType = 'lowpass',
      filterEnd = null,
      q = 1.0,
    } = opts;

    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.02);
    const offset = Math.random() * maxOffset;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
    if (filterEnd != null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), now + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, gainMult), now + Math.min(attack, duration * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this._routeOut(gain, pan);
    src.start(now, offset, duration + 0.02);
  }

  // Compute spatial pan & distance gain relative to camera/player
  spatial(x, y, refX, refY, maxDist = 920) {
    const dx = x - refX;
    const dy = y - refY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) return null;
    const falloff = Math.pow(1 - dist / maxDist, 1.55);
    const pan = Math.max(-0.85, Math.min(0.85, dx / 480));
    return { gain: falloff, pan };
  }

  playShoot(kind = 'rifle', gainScale = 1.0, pan = 0) {
    if (gainScale < 0.03) return;
    const g = gainScale;
    switch (kind) {
      case 'rifle': {
        // Crisp plasma crack + punchy low-mid body + mechanical bolt snap
        const f = this._jitter(560, 0.07);
        this.playNoise(0.042, 0.55 * g, this._jitter(3400), { pan, filterType: 'bandpass', q: 1.4 });
        this.playTone(f, f * 0.28, 0.085, 'sawtooth', 0.42 * g, {
          pan, filterType: 'lowpass', filterFreq: 2600, filterEnd: 420,
        });
        this.playTone(this._jitter(175), 58, 0.07, 'triangle', 0.55 * g, { pan });
        break;
      }
      case 'smg': {
        // Tight twin-pulse high-energy pop
        const f = this._jitter(740, 0.08);
        this.playNoise(0.028, 0.36 * g, 4200, { pan, filterType: 'highpass' });
        this.playTone(f, f * 0.38, 0.048, 'square', 0.24 * g, {
          pan, filterType: 'bandpass', filterFreq: 1800, q: 1.1,
        });
        this.playTone(230, 95, 0.04, 'triangle', 0.3 * g, { pan });
        break;
      }
      case 'autocannon': {
        // Heavy rotary metallic thud + punchy sub + crisp casing clatter
        const f = this._jitter(260, 0.06);
        this.playNoise(0.075, 0.62 * g, 1650, { pan, filterType: 'bandpass', filterEnd: 480, q: 1.0 });
        this.playTone(f, 64, 0.09, 'sawtooth', 0.48 * g, {
          pan, filterType: 'lowpass', filterFreq: 1200, filterEnd: 240,
        });
        this.playTone(110, 42, 0.08, 'sine', 0.62 * g, { pan });
        break;
      }
      case 'shotgun': {
        this.playNoise(0.18, 0.95 * g, 1400, { pan, filterType: 'lowpass', filterEnd: 320 });
        this.playTone(190, 48, 0.16, 'sawtooth', 0.65 * g, { pan, filterType: 'lowpass', filterFreq: 900 });
        this.playTone(95, 36, 0.14, 'sine', 0.7 * g, { pan });
        break;
      }
      case 'axe': {
        // Heavy double-bladed Norse battle axe whirlwind whoosh + steel cleave ring!
        this.playNoise(0.2, 0.72 * g, 1450, {
          pan, attack: 0.018, filterType: 'bandpass', filterEnd: 360, q: 1.1,
        });
        this.playTone(this._jitter(260), 78, 0.2, 'triangle', 0.65 * g, { pan });
        this.playTone(this._jitter(920), 420, 0.14, 'sine', 0.28 * g, { pan });
        break;
      }
      case 'spear': {
        // Valkyrie aerodynamic lightning spear throw + bright thunder zing!
        this.playNoise(0.14, 0.56 * g, 3400, {
          pan, filterType: 'bandpass', filterEnd: 900, q: 1.4,
        });
        this.playTone(this._jitter(1280), 380, 0.14, 'triangle', 0.44 * g, { pan });
        this.playTone(this._jitter(2200), 1100, 0.1, 'sine', 0.24 * g, { pan });
        break;
      }
      case 'rocket': {
        // Pneumatic launch thump + rushing propellant whoosh
        this.playTone(this._jitter(210), 54, 0.18, 'triangle', 0.72 * g, { pan });
        this.playNoise(0.28, 0.75 * g, 1500, {
          pan, attack: 0.015, filterType: 'bandpass', filterEnd: 420, q: 0.85,
        });
        this.playTone(95, 38, 0.2, 'sine', 0.65 * g, { pan });
        break;
      }
      case 'railgun': {
        // High-voltage capacitor crack + supersonic boom + metallic harmonic ring
        this.playNoise(0.14, 0.78 * g, 4800, { pan, filterType: 'highpass', filterEnd: 900 });
        this.playTone(this._jitter(1480), 210, 0.24, 'sawtooth', 0.62 * g, {
          pan, filterType: 'bandpass', filterFreq: 2800, filterEnd: 520, q: 1.8,
        });
        this.playTone(155, 36, 0.26, 'sine', 0.85 * g, { pan });
        this.playTone(980, 720, 0.28, 'sine', 0.24 * g, { pan, delay: 0.02 });
        break;
      }
      case 'beam': {
        // Radiant solar harmonic chord + laser shimmer
        const base = this._jitter(660, 0.04);
        this.playTone(base, base * 0.72, 0.16, 'sine', 0.42 * g, { pan });
        this.playTone(base * 1.5, base * 1.15, 0.14, 'triangle', 0.28 * g, { pan });
        this.playNoise(0.12, 0.22 * g, 4600, { pan, filterType: 'bandpass', q: 2.5 });
        break;
      }
      case 'cryo': {
        // Frosty pressurized mist hiss + crystalline chime
        this.playNoise(0.11, 0.34 * g, this._jitter(4200), {
          pan, filterType: 'bandpass', filterEnd: 2200, q: 2.0,
        });
        this.playTone(this._jitter(1760, 0.08), 1180, 0.08, 'sine', 0.18 * g, { pan });
        break;
      }
      case 'fire': {
        // Roaring bandpass flame whoosh + warm crackle
        this.playNoise(0.14, 0.52 * g, this._jitter(1150, 0.1), {
          pan, attack: 0.012, filterType: 'bandpass', filterEnd: 460, q: 1.1,
        });
        this.playTone(this._jitter(180), 95, 0.11, 'sawtooth', 0.22 * g, {
          pan, filterType: 'lowpass', filterFreq: 520,
        });
        break;
      }
      case 'hammer': {
        // Heavy aerodynamic swing whoosh + resonant energy impact hum
        this.playNoise(0.19, 0.72 * g, 680, {
          pan, attack: 0.025, filterType: 'bandpass', filterEnd: 240, q: 0.9,
        });
        this.playTone(this._jitter(185), 52, 0.22, 'triangle', 0.78 * g, { pan });
        this.playTone(320, 140, 0.16, 'sawtooth', 0.25 * g, {
          pan, filterType: 'lowpass', filterFreq: 900,
        });
        break;
      }
      case 'slash': {
        // Razor-sharp cyber-katana air slice + metallic zing
        this.playNoise(0.1, 0.48 * g, 4600, {
          pan, filterType: 'bandpass', filterEnd: 1600, q: 1.6,
        });
        this.playTone(this._jitter(1320), 420, 0.1, 'triangle', 0.38 * g, { pan });
        this.playTone(this._jitter(2100), 920, 0.08, 'sine', 0.2 * g, { pan });
        break;
      }
      case 'sonic': {
        // Punchy synth bass drop + vibrant harmonic chord wave
        const root = this._jitter(330, 0.04);
        this.playTone(root, root * 1.35, 0.16, 'triangle', 0.44 * g, { pan });
        this.playTone(root * 1.5, root * 2.0, 0.14, 'sine', 0.3 * g, { pan });
        this.playTone(130, 62, 0.14, 'sine', 0.5 * g, { pan });
        break;
      }
      default: {
        const f = this._jitter(540, 0.06);
        this.playTone(f, 190, 0.075, 'sawtooth', 0.38 * g, { pan, filterType: 'lowpass', filterFreq: 1800 });
      }
    }
  }

  playHit(isCrit = false, isShield = false) {
    if (isShield) {
      // Crystalline energy shield absorption tick
      this.playTone(this._jitter(1320), 1780, 0.06, 'sine', 0.32);
      this.playTone(this._jitter(880), 620, 0.05, 'triangle', 0.22);
      return;
    }
    if (isCrit) {
      // Bright crisp crit double-ding
      this.playTone(1380, 1860, 0.065, 'triangle', 0.48);
      this.playTone(2080, 2600, 0.08, 'sine', 0.38, { delay: 0.02 });
      this.playNoise(0.03, 0.25, 3600, { filterType: 'highpass' });
      return;
    }
    // Tactile crisp hitmarker tick
    this.playTone(this._jitter(1020, 0.05), 1420, 0.045, 'triangle', 0.36);
    this.playNoise(0.022, 0.18, 2800, { filterType: 'bandpass', q: 1.5 });
  }

  playShieldBlock(pan = 0, gainScale = 0.7) {
    this.playTone(this._jitter(920), 1480, 0.09, 'sine', 0.36 * gainScale, { pan });
    this.playTone(460, 280, 0.08, 'triangle', 0.28 * gainScale, { pan });
  }

  playDeflect(pan = 0, gainScale = 0.9) {
    // Cyber-katana metallic ricochet ping!
    this.playTone(this._jitter(1850), 2900, 0.12, 'sine', 0.48 * gainScale, { pan });
    this.playTone(this._jitter(1120), 2240, 0.1, 'triangle', 0.35 * gainScale, { pan });
    this.playNoise(0.04, 0.35 * gainScale, 4500, { pan, filterType: 'highpass' });
  }

  playWallHit(pan = 0, gainScale = 0.35) {
    if (gainScale < 0.04) return;
    this.playNoise(0.045, 0.32 * gainScale, 1600, { pan, filterType: 'bandpass', q: 1.2 });
    this.playTone(this._jitter(340), 120, 0.04, 'triangle', 0.2 * gainScale, { pan });
  }

  playElim() {
    // Satisfying layered elimination chime (crisp bell + warm chord)
    this.playTone(587.3, 880, 0.11, 'triangle', 0.62);
    this.playTone(880, 1174.6, 0.18, 'sine', 0.68, { delay: 0.065 });
    this.playTone(1760, 1760, 0.22, 'sine', 0.32, { delay: 0.065 });
    this.playNoise(0.04, 0.24, 3800, { delay: 0.06, filterType: 'highpass' });
  }

  playExplosion(intensity = 1.0, pan = 0, gainScale = 1.0) {
    const g = intensity * gainScale;
    if (g < 0.04) return;
    // Sub-bass impact drop + fiery mid crackle + low rumble tail
    this.playTone(135, 28, 0.36, 'sine', 0.92 * g, { pan });
    this.playTone(220, 46, 0.22, 'triangle', 0.55 * g, { pan });
    this.playNoise(0.42, 0.95 * g, 980, {
      pan, filterType: 'lowpass', filterEnd: 160, q: 0.8,
    });
    this.playNoise(0.14, 0.52 * g, 2600, {
      pan, filterType: 'bandpass', filterEnd: 650, q: 1.2,
    });
  }

  playAbility(kind = 'generic', pan = 0, gainScale = 1.0) {
    const g = gainScale;
    if (g < 0.04) return;
    switch (kind) {
      case 'dash':
      case 'sprint':
      case 'charge':
      case 'swiftstrike':
      case 'flamejet':
      case 'radiantdash':
        this.playNoise(0.18, 0.52 * g, 2400, { pan, filterType: 'bandpass', filterEnd: 520, q: 1.0 });
        this.playTone(280, 620, 0.15, 'triangle', 0.44 * g, { pan });
        break;
      case 'blink':
      case 'recall':
        // Sci-fi chrono warp
        this.playTone(960, 320, 0.11, 'sine', 0.48 * g, { pan });
        this.playTone(420, 1280, 0.14, 'triangle', 0.42 * g, { pan, delay: 0.05 });
        this.playNoise(0.08, 0.28 * g, 4200, { pan, filterType: 'highpass' });
        break;
      case 'jumpjets':
      case 'grapple':
        this.playNoise(0.26, 0.62 * g, 1800, { pan, attack: 0.02, filterType: 'bandpass', filterEnd: 600 });
        this.playTone(160, 520, 0.22, 'sawtooth', 0.35 * g, { pan, filterType: 'lowpass', filterFreq: 1400 });
        break;
      case 'barrier':
      case 'fortify':
      case 'overload':
        this.playTone(220, 440, 0.22, 'sawtooth', 0.42 * g, { pan, filterType: 'lowpass', filterFreq: 1200 });
        this.playTone(440, 660, 0.2, 'sine', 0.36 * g, { pan, delay: 0.05 });
        break;
      case 'icewall':
      case 'cryostasis':
        this.playNoise(0.2, 0.48 * g, 3800, { pan, filterType: 'bandpass', filterEnd: 1400, q: 2.2 });
        this.playTone(1320, 1980, 0.16, 'sine', 0.36 * g, { pan });
        this.playTone(880, 1320, 0.18, 'triangle', 0.32 * g, { pan, delay: 0.04 });
        break;
      case 'turret':
      case 'venommine':
        // Mechanical deploy clank + arming beep
        this.playNoise(0.06, 0.5 * g, 1200, { pan, filterType: 'bandpass' });
        this.playTone(240, 110, 0.07, 'triangle', 0.5 * g, { pan });
        this.playTone(740, 1080, 0.09, 'sine', 0.32 * g, { pan, delay: 0.07 });
        break;
      case 'vortex':
        this.playTone(320, 90, 0.34, 'sine', 0.62 * g, { pan });
        this.playTone(640, 180, 0.3, 'triangle', 0.34 * g, { pan });
        break;
      case 'recon':
        // Crisp tactical sonar ping!
        this.playTone(1046, 1568, 0.18, 'sine', 0.55 * g, { pan });
        this.playTone(1568, 1046, 0.32, 'sine', 0.34 * g, { pan, delay: 0.14 });
        break;
      case 'smoke':
        this.playNoise(0.32, 0.55 * g, 1800, { pan, attack: 0.03, filterType: 'bandpass', filterEnd: 550 });
        break;
      case 'flash':
        this.playNoise(0.16, 0.72 * g, 5200, { pan, filterType: 'highpass' });
        this.playTone(2400, 1600, 0.26, 'sine', 0.38 * g, { pan });
        break;
      case 'ampitup':
      case 'boop':
        this.playTone(340, 740, 0.18, 'triangle', 0.52 * g, { pan });
        this.playTone(510, 1020, 0.16, 'sine', 0.34 * g, { pan, delay: 0.04 });
        break;
      default:
        this.playTone(360, 740, 0.15, 'triangle', 0.5 * g, { pan });
        this.playTone(540, 1080, 0.12, 'sine', 0.25 * g, { pan, delay: 0.03 });
    }
  }

  playUlt(pan = 0, gainScale = 1.0) {
    const g = gainScale;
    // Dramatic power-up swell + harmonic fanfare chord
    this.playTone(165, 330, 0.24, 'sawtooth', 0.55 * g, { pan, filterType: 'lowpass', filterFreq: 1600 });
    this.playTone(330, 660, 0.24, 'triangle', 0.62 * g, { pan, delay: 0.04 });
    this.playTone(495, 990, 0.36, 'triangle', 0.68 * g, { pan, delay: 0.12 });
    this.playTone(660, 1320, 0.38, 'sine', 0.42 * g, { pan, delay: 0.16 });
    this.playNoise(0.28, 0.38 * g, 2600, { pan, delay: 0.08, filterType: 'bandpass', filterEnd: 800 });
  }

  playReloadStart() {
    // Tactile mag eject / power-cell release
    this.playNoise(0.045, 0.28, 2200, { filterType: 'bandpass', q: 1.8 });
    this.playTone(420, 220, 0.07, 'triangle', 0.28);
  }

  playReloadFinish() {
    // Crisp bolt rack / energy lock-in chime
    this.playNoise(0.035, 0.26, 3600, { filterType: 'highpass' });
    this.playTone(520, 880, 0.075, 'triangle', 0.34);
    this.playTone(1040, 1320, 0.08, 'sine', 0.26, { delay: 0.05 });
  }

  playFootstep(heavy = false) {
    const now = performance.now();
    if (now - this.lastFootstepAt < 180) return;
    this.lastFootstepAt = now;
    const f = heavy ? this._jitter(95, 0.1) : this._jitter(145, 0.12);
    this.playTone(f, f * 0.45, 0.045, 'sine', heavy ? 0.22 : 0.11);
    this.playNoise(0.032, heavy ? 0.16 : 0.09, heavy ? 520 : 950, { filterType: 'lowpass' });
  }

  playLand(heavy = false, pan = 0, gainScale = 1.0) {
    const g = (heavy ? 0.8 : 0.45) * gainScale;
    this.playTone(heavy ? 120 : 160, 38, heavy ? 0.2 : 0.11, 'sine', g, { pan });
    this.playNoise(heavy ? 0.16 : 0.09, 0.48 * g, heavy ? 620 : 980, { pan, filterType: 'lowpass' });
  }

  playHeal(gainScale = 0.75) {
    this.playTone(587.3, 880, 0.12, 'sine', 0.34 * gainScale);
    this.playTone(880, 1174.6, 0.15, 'sine', 0.28 * gainScale, { delay: 0.06 });
  }

  playCapture(isAlly = true) {
    if (isAlly) {
      this.playTone(440, 440, 0.14, 'triangle', 0.5);
      this.playTone(554.4, 554.4, 0.16, 'triangle', 0.5, { delay: 0.1 });
      this.playTone(659.3, 880, 0.28, 'sine', 0.58, { delay: 0.2 });
    } else {
      this.playTone(392, 311, 0.2, 'sawtooth', 0.42, { filterType: 'lowpass', filterFreq: 1100 });
      this.playTone(293.7, 220, 0.28, 'triangle', 0.48, { delay: 0.16 });
    }
  }

  playMatchEnd(won = true) {
    if (won) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, n, 0.26, 'triangle', 0.55, { delay: idx * 0.1 });
        this.playTone(n * 1.5, n * 1.5, 0.24, 'sine', 0.24, { delay: idx * 0.1 });
      });
    } else {
      const notes = [392, 349.2, 311.1, 261.6];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 0.96, 0.28, 'sawtooth', 0.42, {
          delay: idx * 0.14, filterType: 'lowpass', filterFreq: 1000,
        });
      });
    }
  }

  playUi() {
    this.playTone(720, 960, 0.05, 'sine', 0.26);
    this.playTone(1080, 1280, 0.04, 'triangle', 0.14, { delay: 0.02 });
  }
}

export const sfx = new SoundEngine();
