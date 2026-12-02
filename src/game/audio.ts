import { S, persist } from './storage';

interface MusicDef { root: number; bpm: number; scale: number[]; prog: number[][]; chords: number[][]; arp: number; perc: number }
const MUS: MusicDef[] = [
  { root: 45, bpm: 56, scale: [0, 3, 5, 7, 10], prog: [[0], [-2], [-4], [-5]], chords: [[0, 7, 12, 15], [0, 7, 10, 14], [0, 7, 12, 16], [0, 5, 10, 14]], arp: 0.22, perc: 0 },
  { root: 50, bpm: 62, scale: [0, 2, 3, 7, 9], prog: [[0], [3], [-2], [5]], chords: [[0, 7, 12, 15], [0, 7, 12, 16], [0, 7, 10, 14], [0, 5, 12, 16]], arp: 0.3, perc: 1 },
  { root: 43, bpm: 76, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0], [0], [-4], [-2]], chords: [[0, 7, 12, 15], [0, 7, 12, 15], [0, 7, 12, 16], [0, 7, 10, 14]], arp: 0.34, perc: 2 },
  { root: 45, bpm: 64, scale: [0, 2, 4, 7, 9], prog: [[0], [-5], [-3], [-7]], chords: [[0, 7, 12, 16], [0, 7, 12, 14], [0, 7, 11, 16], [0, 7, 12, 16]], arp: 0.32, perc: 1 },
  { root: 40, bpm: 54, scale: [0, 1, 4, 7, 8], prog: [[0], [1], [-2], [-4]], chords: [[0, 7, 12, 15], [0, 7, 12, 14], [0, 7, 10, 15], [0, 6, 12, 15]], arp: 0.18, perc: 0 },
  { root: 48, bpm: 84, scale: [0, 2, 3, 5, 7, 8, 10], prog: [[0], [-4], [-7], [-2]], chords: [[0, 7, 12, 15], [0, 7, 12, 16], [0, 7, 12, 15], [0, 7, 12, 14]], arp: 0.42, perc: 3 },
];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode; musicBus!: GainNode; sfxBus!: GainNode; verb!: GainNode; delaySend!: GainNode;
  noiseBuf!: AudioBuffer;
  world = 0; step = 0; nextT = 0; timer: any = null; chordIdx = 0;
  last: Record<string, number> = {};
  hum!: { g: GainNode; o: OscillatorNode; o2: OscillatorNode; f: BiquadFilterNode };
  rumble!: GainNode; hiss!: GainNode; shimmer!: GainNode; shOsc!: OscillatorNode;

  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.build();
      } catch { return; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.applyVolumes();
  }
  get ok() { return !!this.ctx && this.ctx.state === 'running'; }

  private build() {
    const c = this.ctx!;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
    this.master = c.createGain(); this.musicBus = c.createGain(); this.sfxBus = c.createGain();
    this.musicBus.connect(this.master); this.sfxBus.connect(this.master); this.master.connect(comp); comp.connect(c.destination);
    // noise
    const len = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // reverb
    const conv = c.createConvolver(); const rl = Math.floor(c.sampleRate * 2.6); const ir = c.createBuffer(2, rl, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < rl; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.6); }
    conv.buffer = ir; this.verb = c.createGain(); this.verb.gain.value = 0.5; this.verb.connect(conv);
    const vo = c.createGain(); vo.gain.value = 0.7; conv.connect(vo); vo.connect(this.master);
    // arp delay
    const dl = c.createDelay(1.5); dl.delayTime.value = 0.42; const fb = c.createGain(); fb.gain.value = 0.38;
    const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 1800;
    this.delaySend = c.createGain(); this.delaySend.gain.value = 0.5;
    this.delaySend.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(this.musicBus);
    // machine ambience
    const hg = c.createGain(); hg.gain.value = 0; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 400;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 82.6;
    o.connect(hf); o2.connect(hf); hf.connect(hg); hg.connect(this.sfxBus); o.start(); o2.start();
    this.hum = { g: hg, o, o2, f: hf };
    const mkNoise = (type: BiquadFilterType, f: number) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
      const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfxBus); s.start(); return g;
    };
    this.rumble = mkNoise('lowpass', 220); this.hiss = mkNoise('highpass', 3200);
    const sg = c.createGain(); sg.gain.value = 0; const so = c.createOscillator(); so.type = 'sine'; so.frequency.value = 660;
    const lfo = c.createOscillator(); lfo.frequency.value = 5; const lg = c.createGain(); lg.gain.value = 40; lfo.connect(lg); lg.connect(so.frequency);
    so.connect(sg); sg.connect(this.sfxBus); so.start(); lfo.start(); this.shimmer = sg; this.shOsc = so;
    this.applyVolumes();
    this.nextT = c.currentTime + 0.2;
    this.timer = setInterval(() => this.schedule(), 100);
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime; const a = S.audio;
    this.master.gain.setTargetAtTime(a.muted ? 0 : a.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(a.music * 0.55, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(a.sfx * 0.9, t, 0.05);
  }
  setVolume(k: 'master' | 'music' | 'sfx', v: number) { S.audio[k] = v; persist(); this.applyVolumes(); }
  setMuted(m: boolean) { S.audio.muted = m; persist(); this.applyVolumes(); }
  setWorld(w: number) { this.world = Math.max(0, Math.min(5, w)); }

  // ------------------------------------------------------------------ primitives
  private tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.15, o: { at?: number; slide?: number; att?: number; verb?: number; bus?: AudioNode; lp?: number; delay?: number } = {}) {
    const c = this.ctx; if (!c) return;
    const t = (o.at ?? c.currentTime); const osc = c.createOscillator(); const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + d);
    const att = o.att ?? 0.005;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let last: AudioNode = osc;
    if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); last = fl; }
    last.connect(g); g.connect(o.bus ?? this.sfxBus);
    if (o.verb) { const s = c.createGain(); s.gain.value = o.verb; g.connect(s); s.connect(this.verb); }
    if (o.delay) { const s = c.createGain(); s.gain.value = o.delay; g.connect(s); s.connect(this.delaySend); }
    osc.start(t); osc.stop(t + d + 0.05);
  }
  private noise(d: number, type: BiquadFilterType, f: number, q = 1, v = 0.1, o: { at?: number; slide?: number; att?: number; bus?: AudioNode; verb?: number } = {}) {
    const c = this.ctx; if (!c) return;
    const t = o.at ?? c.currentTime; const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (o.slide) fl.frequency.exponentialRampToValueAtTime(Math.max(30, o.slide), t + d);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.att ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(g); g.connect(o.bus ?? this.sfxBus);
    if (o.verb) { const vs = c.createGain(); vs.gain.value = o.verb; g.connect(vs); vs.connect(this.verb); }
    s.start(t, Math.random() * 1.5, d + 0.05);
  }
  private rl(k: string, ms: number) {
    const n = performance.now(); if (n - (this.last[k] || 0) < ms) return false; this.last[k] = n; return true;
  }

  // ------------------------------------------------------------------ UI
  hover() { if (this.rl('hover', 60)) this.tone(1900, 0.05, 'sine', 0.025); }
  click() { this.tone(540, 0.08, 'triangle', 0.1); this.noise(0.02, 'highpass', 4000, 1, 0.05); }
  transition() { this.noise(0.5, 'bandpass', 300, 1.5, 0.1, { slide: 2200, att: 0.15 }); this.tone(110, 0.5, 'sine', 0.08, { slide: 70 }); }
  select() { this.tone(660, 0.1, 'triangle', 0.09); this.tone(990, 0.14, 'triangle', 0.07, { at: this.ctx ? this.ctx.currentTime + 0.06 : 0 }); }
  // ------------------------------------------------------------------ mechanics
  pickup() { this.tone(280, 0.12, 'triangle', 0.12, { slide: 420 }); this.noise(0.04, 'bandpass', 3000, 3, 0.08); }
  place() { this.tone(120, 0.18, 'sine', 0.3, { slide: 55 }); this.noise(0.05, 'highpass', 2500, 1, 0.1); this.tone(1600, 0.08, 'square', 0.025, { lp: 3000 }); }
  rotate() { const c = this.ctx; if (!c) return; for (let i = 0; i < 3; i++) this.noise(0.03, 'bandpass', 2400 + i * 400, 4, 0.1, { at: c.currentTime + i * 0.035 }); this.tone(220, 0.1, 'triangle', 0.08, { slide: 330 }); }
  connect() { this.tone(1320, 0.18, 'sine', 0.1, { verb: 0.4 }); this.tone(1980, 0.22, 'sine', 0.06, { verb: 0.4, at: this.ctx ? this.ctx.currentTime + 0.05 : 0 }); this.noise(0.03, 'highpass', 5000, 1, 0.05); }
  disconnect() { this.tone(520, 0.14, 'triangle', 0.09, { slide: 300 }); }
  gearTick() { if (this.rl('gt', 150)) this.noise(0.025, 'bandpass', 2600, 6, 0.045); }
  gearStart() { this.tone(70, 0.7, 'sawtooth', 0.12, { slide: 240, lp: 500, att: 0.15 }); this.noise(0.5, 'bandpass', 800, 2, 0.05, { slide: 2500 }); }
  genStart() { this.tone(55, 0.9, 'sawtooth', 0.14, { slide: 330, lp: 700, att: 0.2 }); this.noise(0.3, 'highpass', 4000, 1, 0.05, { at: this.ctx ? this.ctx.currentTime + 0.3 : 0 }); this.tone(880, 0.5, 'sine', 0.05, { slide: 1320, verb: 0.5, at: this.ctx ? this.ctx.currentTime + 0.35 : 0 }); }
  mirror() { if (this.rl('mir', 300)) { this.tone(2200, 0.35, 'sine', 0.05, { verb: 0.8 }); this.tone(3300, 0.25, 'sine', 0.025, { verb: 0.8 }); } }
  pressure() { if (this.rl('pr', 400)) this.tone(180, 0.35, 'triangle', 0.06, { slide: 360, lp: 900 }); }
  steam() { if (this.rl('steam', 500)) this.noise(0.7, 'highpass', 2200, 0.7, 0.1, { att: 0.05, verb: 0.2 }); }
  switch() { this.tone(95, 0.1, 'square', 0.18, { slide: 60, lp: 600 }); this.noise(0.03, 'bandpass', 1800, 3, 0.15); this.tone(260, 0.07, 'square', 0.05, { lp: 800, at: this.ctx ? this.ctx.currentTime + 0.07 : 0 }); }
  fail() { this.tone(120, 0.45, 'sawtooth', 0.12, { slide: 70, lp: 450 }); this.tone(127, 0.45, 'sawtooth', 0.1, { slide: 74, lp: 450 }); this.noise(0.2, 'bandpass', 1200, 2, 0.07); }
  shutdown() { this.tone(300, 0.9, 'sawtooth', 0.1, { slide: 38, lp: 600 }); this.noise(0.6, 'lowpass', 1800, 1, 0.06, { slide: 120 }); }
  door() { this.noise(1.2, 'lowpass', 500, 1, 0.14, { slide: 140, att: 0.2 }); this.tone(60, 1.2, 'sawtooth', 0.12, { slide: 40, lp: 200 }); this.tone(1000, 0.1, 'square', 0.04, { lp: 2000 }); }
  spark() { if (this.rl('spark', 120)) this.noise(0.05, 'highpass', 5500, 1, 0.07); }
  // ------------------------------------------------------------------ progression
  discover() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    [659, 988, 1319, 1760].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.1, { at: t + i * 0.09, verb: 0.9, delay: 0.3 }));
    this.tone(330, 1.2, 'triangle', 0.07, { at: t, verb: 0.5 });
  }
  success() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.1, { at: t + i * 0.08, verb: 0.5 }));
  }
  complete() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 1.2, 'triangle', 0.1, { at: t + i * 0.1, verb: 0.8 }); this.tone(f / 2, 1.4, 'sine', 0.06, { at: t + i * 0.1 }); });
    this.noise(0.8, 'bandpass', 600, 1, 0.07, { slide: 6000, att: 0.2, at: t });
  }
  star(i: number) { const f = 660 * Math.pow(1.26, i); this.tone(f, 0.6, 'sine', 0.14, { verb: 0.9 }); this.tone(f * 2, 0.5, 'sine', 0.06, { verb: 0.9 }); this.noise(0.1, 'highpass', 6000, 1, 0.05); }
  worldUnlock() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    [110, 165, 220, 277, 330].forEach((f, i) => this.tone(f, 3, 'sawtooth', 0.05, { at: t + i * 0.12, att: 0.8, lp: 900, verb: 0.8 }));
  }
  blueprint() { const c = this.ctx; if (!c) return; const t = c.currentTime; [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.7, 'sine', 0.07, { at: t + i * 0.07, verb: 0.9 })); }
  achievement() { const c = this.ctx; if (!c) return; const t = c.currentTime; [784, 1175, 1568].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.09, { at: t + i * 0.1, verb: 0.6 })); }
  finale() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    this.noise(8, 'bandpass', 100, 1, 0.22, { slide: 9000, att: 3, at: t, verb: 0.5 });
    this.tone(40, 9, 'sawtooth', 0.2, { slide: 160, lp: 400, att: 4, at: t });
    [110, 165, 220, 330, 440, 660, 880].forEach((f, i) => this.tone(f, 7, 'sawtooth', 0.05, { at: t + 2 + i * 0.35, att: 1.5, lp: 1800, verb: 0.9 }));
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 4, 'triangle', 0.1, { at: t + 6 + i * 0.12, verb: 1, delay: 0.4 }));
    this.tone(55, 3, 'sine', 0.5, { at: t + 6, slide: 30 });
  }

  // continuous ambience of a running machine (call ~10 Hz)
  setMachine(m: { running: boolean; energy: number; gears: number; pressure: number }) {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    this.hum.g.gain.setTargetAtTime(m.running ? 0.025 + m.energy * 0.05 : 0, t, 0.2);
    this.hum.o.frequency.setTargetAtTime(52 + m.energy * 14, t, 0.3);
    this.hum.f.frequency.setTargetAtTime(260 + m.energy * 500, t, 0.3);
    this.rumble.gain.setTargetAtTime(m.running ? m.gears * 0.18 : 0, t, 0.2);
    this.hiss.gain.setTargetAtTime(m.running ? m.pressure * 0.04 : 0, t, 0.2);
    this.shimmer.gain.setTargetAtTime(m.running ? m.energy * 0.012 : 0, t, 0.3);
  }

  // ------------------------------------------------------------------ music
  private schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') { if (c) this.nextT = Math.max(this.nextT, c.currentTime + 0.1); return; }
    const m = MUS[this.world]; const d = 60 / m.bpm / 2;
    while (this.nextT < c.currentTime + 0.4) {
      this.beat(m, this.step, this.nextT, d);
      this.step++; this.nextT += d;
    }
  }
  private beat(m: MusicDef, step: number, t: number, d: number) {
    const bus = this.musicBus;
    if (step % 16 === 0) {
      this.chordIdx = (this.chordIdx + 1) % 4;
      const off = m.prog[this.chordIdx][0]; const ch = m.chords[this.chordIdx];
      const len = d * 16;
      for (const iv of ch) {
        const f = mtof(m.root + 12 + off + iv);
        this.tone(f, len * 1.15, 'triangle', 0.045, { at: t, att: len * 0.35, lp: 900, bus, verb: 0.7 });
        this.tone(f * 1.003, len * 1.15, 'sine', 0.03, { at: t, att: len * 0.4, bus, verb: 0.7 });
      }
      this.tone(mtof(m.root - 12 + off), len * 1.1, 'sine', 0.13, { at: t, att: 1.0, bus });
      this.tone(mtof(m.root + off), len * 1.1, 'sawtooth', 0.025, { at: t, att: 1.5, lp: 260, bus });
    }
    const off = m.prog[this.chordIdx][0]; const ch = m.chords[this.chordIdx];
    if (Math.random() < m.arp * (step % 2 === 0 ? 1 : 0.55)) {
      const useChord = Math.random() < 0.65;
      const iv = useChord ? ch[Math.floor(Math.random() * ch.length)] : m.scale[Math.floor(Math.random() * m.scale.length)];
      const oct = 12 * (1 + Math.floor(Math.random() * 2));
      this.tone(mtof(m.root + 12 + off + iv + oct), 0.9, 'sine', 0.055, { at: t, bus, verb: 0.5, delay: 0.6 });
    }
    if (m.perc >= 1) {
      if (step % 2 === 1 && Math.random() < 0.35) this.noise(0.03, 'bandpass', 5500, 5, 0.018, { at: t, bus });
      if ((step % 8 === 3 || step % 8 === 6) && Math.random() < 0.4) { this.noise(0.12, 'bandpass', 1400 + Math.random() * 900, 12, 0.03, { at: t, bus, verb: 0.3 }); this.tone(820 + Math.random() * 300, 0.1, 'square', 0.006, { at: t, bus, lp: 2000 }); }
    }
    if (m.perc >= 2 && step % 8 === 0) this.tone(90, 0.25, 'sine', 0.2, { at: t, slide: 42, bus });
    if (m.perc >= 2 && step % 4 === 2 && Math.random() < 0.5) this.noise(0.05, 'highpass', 7000, 1, 0.02, { at: t, bus });
    if (m.perc >= 3 && step % 8 === 4) this.tone(70, 0.3, 'sine', 0.15, { at: t, slide: 40, bus });
    if (m.perc >= 3 && step % 2 === 0) this.noise(0.02, 'bandpass', 3000, 8, 0.02, { at: t, bus });
  }
}

export const audio = new AudioEngine();
