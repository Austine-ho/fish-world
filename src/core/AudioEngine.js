// Web Audio API 程序化音效：環境聲（水、風、雨、蟲鳴…）與互動音效（拋竿、捲線器、咬鉤…）
class AudioEngineClass {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.beds = [];
    this.reel = null;
    this.volume = 0.8;
    this.musicVolume = 0.5;
    this.timers = [];
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume; this.master.connect(c.destination);
    this.ambGain = c.createGain(); this.ambGain.gain.value = 0.9; this.ambGain.connect(this.master);
    this.sfxGain = c.createGain(); this.sfxGain.gain.value = 1; this.sfxGain.connect(this.master);
    this.musicGain = c.createGain(); this.musicGain.gain.value = this.musicVolume * 0.35; this.musicGain.connect(this.master);
    // 噪音緩衝
    const len = c.sampleRate * 3;
    this.white = c.createBuffer(1, len, c.sampleRate);
    const w = this.white.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    this.brown = c.createBuffer(1, len, c.sampleRate);
    const b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    if (this._pendingAmb) { this.setAmbience(this._pendingAmb); this._pendingAmb = null; }
    if (this._pendingMusic) { this.startMusic(); }
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setMusicVolume(v) { this.musicVolume = v; if (this.musicGain) this.musicGain.gain.value = v * 0.35; }

  _noise(type = 'white') {
    const s = this.ctx.createBufferSource();
    s.buffer = type === 'brown' ? this.brown : this.white;
    s.loop = true;
    s.loopStart = Math.random();
    return s;
  }
  _lfo(freq, depth, target, offset = 0) {
    const o = this.ctx.createOscillator(); o.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = depth;
    o.connect(g); g.connect(target); o.start(this.ctx.currentTime + offset);
    return o;
  }

  // 建立一條環境音軌
  _bed(kind, level = 1) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; out.connect(this.ambGain);
    out.gain.linearRampToValueAtTime(level, c.currentTime + 2.5);
    const nodes = [out];
    const add = (n) => { nodes.push(n); return n; };
    const filt = (type, f, q = 0.7) => { const x = add(c.createBiquadFilter()); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
    const gain = (v) => { const g = add(c.createGain()); g.gain.value = v; return g; };

    switch (kind) {
      case 'water': case 'lake': { // 岸邊拍打
        const n = add(this._noise('brown')); const f = filt('lowpass', 520); const g = gain(0.25);
        n.connect(f); f.connect(g); g.connect(out); this._lfo(0.18, 0.18, g.gain); n.start(); break;
      }
      case 'stream': {
        const n = add(this._noise()); const f = filt('bandpass', 1400, 0.6); const g = gain(0.16);
        n.connect(f); f.connect(g); g.connect(out); this._lfo(0.7, 400, f.frequency); n.start();
        const n2 = add(this._noise('brown')); const f2 = filt('lowpass', 300); const g2 = gain(0.3); n2.connect(f2); f2.connect(g2); g2.connect(out); n2.start(); break;
      }
      case 'ocean': case 'storm': {
        const strong = kind === 'storm';
        const n = add(this._noise('brown')); const f = filt('lowpass', strong ? 900 : 600); const g = gain(strong ? 0.6 : 0.35);
        n.connect(f); f.connect(g); g.connect(out); this._lfo(strong ? 0.12 : 0.08, strong ? 0.4 : 0.25, g.gain); this._lfo(0.1, 300, f.frequency); n.start(); break;
      }
      case 'wind': case 'windstrong': {
        const n = add(this._noise()); const f = filt('bandpass', 500, 1.2); const g = gain(kind === 'windstrong' ? 0.22 : 0.08);
        n.connect(f); f.connect(g); g.connect(out); this._lfo(0.07, 260, f.frequency); this._lfo(0.13, 0.05, g.gain); n.start(); break;
      }
      case 'rain': {
        const n = add(this._noise()); const f = filt('highpass', 2200); const g = gain(0.14);
        n.connect(f); f.connect(g); g.connect(out); n.start();
        const n2 = add(this._noise('brown')); const f2 = filt('lowpass', 800); const g2 = gain(0.15); n2.connect(f2); f2.connect(g2); g2.connect(out); n2.start(); break;
      }
      case 'cave': {
        const n = add(this._noise('brown')); const f = filt('lowpass', 180); const g = gain(0.35); n.connect(f); f.connect(g); g.connect(out); n.start();
        this._repeat(() => this._drip(out), 900, 2600); break;
      }
      case 'city': {
        const o = add(c.createOscillator()); o.type = 'sawtooth'; o.frequency.value = 60; const f = filt('lowpass', 140); const g = gain(0.05);
        o.connect(f); f.connect(g); g.connect(out); o.start();
        const o2 = add(c.createOscillator()); o2.type = 'sine'; o2.frequency.value = 120.5; const g3 = gain(0.02); o2.connect(g3); g3.connect(out); o2.start();
        break;
      }
      case 'lava': {
        const n = add(this._noise('brown')); const f = filt('lowpass', 120); const g = gain(0.6); n.connect(f); f.connect(g); g.connect(out); this._lfo(0.3, 0.3, g.gain); n.start();
        this._repeat(() => this._bubble(out), 500, 1800); break;
      }
      case 'birds': this._repeat(() => this._chirp(out), 1500, 5000); break;
      case 'crickets': this._repeat(() => this._cricket(out), 300, 900); break;
      case 'frogs': this._repeat(() => this._frog(out), 900, 2600); break;
      case 'fire': {
        const n = add(this._noise('brown')); const f = filt('lowpass', 400); const g = gain(0.12); n.connect(f); f.connect(g); g.connect(out); n.start();
        this._repeat(() => this._crackle(out), 80, 400); break;
      }
      case 'chimes': this._repeat(() => this._chime(out), 2500, 6000); break;
    }
    return { out, nodes };
  }

  _repeat(fn, min, max) {
    let alive = true;
    const loop = () => { if (!alive) return; fn(); const id = setTimeout(loop, min + Math.random() * (max - min)); this.timers.push(id); };
    const id = setTimeout(loop, Math.random() * max); this.timers.push(id);
    this.beds.push({ stop: () => { alive = false; } });
  }

  setAmbience(list) {
    if (!this.ctx) { this._pendingAmb = list; return; }
    this.stopAmbience();
    for (const item of list) {
      const [kind, lvl] = Array.isArray(item) ? item : [item, 1];
      this.beds.push(this._bed(kind, lvl));
    }
  }
  stopAmbience() {
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const b of this.beds) {
      if (b.stop) { b.stop(); continue; }
      try { b.out.gain.cancelScheduledValues(now); b.out.gain.setValueAtTime(b.out.gain.value, now); b.out.gain.linearRampToValueAtTime(0, now + 0.8); } catch (e) {}
      setTimeout(() => b.nodes.forEach((n) => { try { n.stop?.(); n.disconnect(); } catch (e) {} }), 1000);
    }
    this.beds = [];
    this.timers.forEach(clearTimeout); this.timers = [];
  }
  setRain(on) {
    if (!this.ctx) return;
    if (on && !this.rainBed) this.rainBed = this._bed('rain', 1);
    if (!on && this.rainBed) {
      const b = this.rainBed; this.rainBed = null;
      b.out.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1);
      setTimeout(() => b.nodes.forEach((n) => { try { n.stop?.(); n.disconnect(); } catch (e) {} }), 1200);
    }
  }

  // ---- 單次音效 ----
  _env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _tone(freq, dur, type = 'sine', vol = 0.2, dest = this.sfxGain, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain(); this._env(g, t, 0.01, vol, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  _noiseBurst(dur, ftype, f0, f1, vol, dest = this.sfxGain, when = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const n = this._noise(); const f = c.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); this._env(g, t, 0.01, vol, dur);
    n.connect(f); f.connect(g); g.connect(dest); n.start(t); n.stop(t + dur + 0.1);
  }
  _drip(dest) { const f = 900 + Math.random() * 900; this._tone(f, 0.25, 'sine', 0.08, dest, 0, f * 1.6); this._tone(f * 1.3, 0.4, 'sine', 0.025, dest, 0.18, f * 2); }
  _bubble(dest) { const f = 80 + Math.random() * 80; this._tone(f, 0.18, 'sine', 0.2, dest, 0, f * 2.5); }
  _chirp(dest) { const base = 2200 + Math.random() * 1800; const n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) this._tone(base, 0.08, 'sine', 0.035, dest, i * 0.11, base * (1.2 + Math.random() * 0.3)); }
  _cricket(dest) { const f = 4200 + Math.random() * 300; for (let i = 0; i < 3; i++) this._tone(f, 0.03, 'square', 0.006, dest, i * 0.045); }
  _frog(dest) { const f = 120 + Math.random() * 90; this._tone(f, 0.16, 'sawtooth', 0.025, dest, 0, f * 0.7); this._tone(f, 0.12, 'sawtooth', 0.02, dest, 0.2, f * 0.75); }
  _crackle(dest) { this._noiseBurst(0.03, 'highpass', 2000, 3000, 0.05 * Math.random(), dest); }
  _chime(dest) { const notes = [523, 659, 784, 988, 1175]; const f = notes[Math.random() * notes.length | 0]; this._tone(f, 2.2, 'sine', 0.03, dest); this._tone(f * 2.01, 1.4, 'sine', 0.01, dest); }

  click() { this._tone(880, 0.05, 'triangle', 0.06); }
  cast(power = 1) { this._noiseBurst(0.35 + power * 0.2, 'bandpass', 600, 3500, 0.18); }
  splash(size = 1) { this._noiseBurst(0.35 * size + 0.15, 'lowpass', 2500, 300, 0.25 * Math.min(1.5, size)); this._tone(200, 0.2, 'sine', 0.06 * size, this.sfxGain, 0, 90); }
  plop() { this._tone(420, 0.12, 'sine', 0.12, this.sfxGain, 0, 160); }
  nibble() { this._tone(300, 0.08, 'sine', 0.08, this.sfxGain, 0, 220); }
  bell() { this._tone(2093, 0.5, 'sine', 0.09); this._tone(2637, 0.4, 'sine', 0.05, this.sfxGain, 0.04); }
  sizzle(k = 1) { this._noiseBurst(0.18, 'bandpass', 3800, 6500, 0.05 * k); }
  bite() { this._noiseBurst(0.3, 'lowpass', 1800, 200, 0.3); this._tone(140, 0.25, 'triangle', 0.18, this.sfxGain, 0, 60); }
  hookSet(perfect) { this._noiseBurst(0.18, 'bandpass', 3000, 900, 0.25); if (perfect) { this._tone(1046, 0.25, 'triangle', 0.1); this._tone(1568, 0.35, 'triangle', 0.08, this.sfxGain, 0.08); } }
  snap() { this._tone(2600, 0.06, 'square', 0.12); this._noiseBurst(0.25, 'highpass', 4000, 1500, 0.2); }
  escape() { this._tone(440, 0.4, 'triangle', 0.12, this.sfxGain, 0, 160); }
  surgeWarn() { this._tone(720, 0.1, 'square', 0.08); this._tone(720, 0.1, 'square', 0.08, this.sfxGain, 0.14); }
  jump() { this._noiseBurst(0.6, 'lowpass', 3000, 400, 0.35); }
  coin() { this._tone(1318, 0.08, 'square', 0.05); this._tone(1760, 0.18, 'square', 0.05, this.sfxGain, 0.07); }
  shutter() { this._noiseBurst(0.05, 'highpass', 3000, 2000, 0.25); this._noiseBurst(0.06, 'highpass', 2500, 1800, 0.2, this.sfxGain, 0.09); }
  horn() { this._tone(98, 2.2, 'sawtooth', 0.11); this._tone(123, 2.2, 'sawtooth', 0.08); this._tone(147, 2.0, 'square', 0.03, this.sfxGain, 0.05); }
  crackle() { for (let i = 0; i < 6; i++) this._noiseBurst(0.05 + Math.random() * 0.06, 'bandpass', 2500 + Math.random() * 2000, 900, 0.12, this.sfxGain, i * 0.09 + Math.random() * 0.05); this._noiseBurst(0.8, 'lowpass', 900, 200, 0.12); }
  flute(notes) { notes.forEach(([f, d, w]) => { this._tone(f, d, 'sine', 0.09, this.sfxGain, w); this._tone(f * 2, d, 'sine', 0.015, this.sfxGain, w); }); }
  radio() { this._noiseBurst(0.7, 'bandpass', 1800, 900, 0.08); this._tone(1000, 0.05, 'square', 0.03, this.sfxGain, 0.7); }
  thunder() { this._noiseBurst(2.5, 'lowpass', 600, 40, 0.7); }
  fanfare(rarity = 0) {
    const scales = [[523, 659, 784], [523, 659, 784, 1046], [587, 740, 880, 1175], [659, 831, 988, 1318], [523, 659, 784, 1046, 1318, 1568]];
    const s = scales[Math.min(rarity, 4)];
    s.forEach((f, i) => { this._tone(f, 0.5, 'triangle', 0.09, this.sfxGain, i * 0.1); this._tone(f / 2, 0.6, 'sine', 0.05, this.sfxGain, i * 0.1); });
  }

  // 捲線器齒輪聲：速度 0..1
  setReel(speed) {
    if (!this.ctx) return;
    if (speed <= 0.01) { if (this.reelTimer) { clearInterval(this.reelTimer); this.reelTimer = null; } this.reelSpeed = 0; return; }
    this.reelSpeed = speed;
    if (!this.reelTimer) {
      this.reelTimer = setInterval(() => {
        if (this.reelSpeed > 0) this._noiseBurst(0.018, 'bandpass', 3800, 3000, 0.05 + this.reelSpeed * 0.05);
      }, 45);
    }
  }
  // 拉線張力警報（持續嗡鳴）
  setTensionHum(v) {
    if (!this.ctx) return;
    if (!this.hum) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 90;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
      const g = this.ctx.createGain(); g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.sfxGain); o.start();
      this.hum = { o, g, f };
    }
    const t = this.ctx.currentTime;
    this.hum.g.gain.setTargetAtTime(v > 0.7 ? (v - 0.7) * 0.12 : 0, t, 0.05);
    this.hum.o.frequency.setTargetAtTime(80 + v * 140, t, 0.05);
  }

  // 柔和的大廳氛圍音樂（程序化和弦墊）
  startMusic() {
    if (!this.ctx) { this._pendingMusic = true; return; }
    this._pendingMusic = false;
    if (this.musicTimer) return;
    const chords = [[220, 277, 330, 415], [196, 247, 294, 370], [175, 220, 262, 330], [196, 247, 294, 349]];
    let i = 0;
    const play = () => {
      const ch = chords[i++ % chords.length];
      const c = this.ctx, t = c.currentTime;
      ch.forEach((f, k) => {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 1.003;
        const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 7.5);
        o.connect(g); o2.connect(g); g.connect(this.musicGain); o.start(t); o2.start(t); o.stop(t + 8); o2.stop(t + 8);
        if (k === 3) this._tone(f * 2, 1.5, 'sine', 0.02, this.musicGain, 2 + Math.random() * 3);
      });
    };
    play();
    this.musicTimer = setInterval(play, 6500);
  }
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } this._pendingMusic = false; }
}

export const AudioEngine = new AudioEngineClass();
