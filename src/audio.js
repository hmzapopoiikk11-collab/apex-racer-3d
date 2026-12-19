export class AudioSys {
  constructor() { this.ctx = null; this.music = 0.5; this.sfxV = 0.8; this.engOn = false; this.musicOn = false; this.step = 0; this.timer = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC(); const c = this.ctx;
    this.mGain = c.createGain(); this.mGain.gain.value = this.music * 0.25; this.mGain.connect(c.destination);
    this.sGain = c.createGain(); this.sGain.gain.value = this.sfxV; this.sGain.connect(c.destination);
    this.eGain = c.createGain(); this.eGain.gain.value = 0; this.eFilter = c.createBiquadFilter(); this.eFilter.type = 'lowpass'; this.eFilter.frequency.value = 600;
    this.o1 = c.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = c.createOscillator(); this.o2.type = 'square';
    this.o1.connect(this.eFilter); this.o2.connect(this.eFilter); this.eFilter.connect(this.eGain); this.eGain.connect(this.sGain);
    this.o1.start(); this.o2.start();
    const len = c.sampleRate * 0.4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); this.noise = buf;
  }
  setVol(m, s) { this.music = m; this.sfxV = s; if (this.ctx) { this.mGain.gain.value = m * 0.25; this.sGain.gain.value = s; } }
  engine(on) { this.engOn = on; if (this.ctx) this.eGain.gain.setTargetAtTime(on ? 0.12 : 0, this.ctx.currentTime, 0.1); }
  engineUpdate(speed, vmax, thr) {
    if (!this.ctx || !this.engOn) return; const r = Math.min(1, Math.abs(speed) / vmax), gears = 6, g = Math.min(gears - 1, Math.floor(r * gears)), within = r * gears - g;
    const rpm = 0.25 + within * 0.75, f = 45 + rpm * 120 + g * 6, t = this.ctx.currentTime;
    this.o1.frequency.setTargetAtTime(f, t, 0.05); this.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.eFilter.frequency.setTargetAtTime(350 + rpm * 900 + thr * 500, t, 0.05); this.eGain.gain.setTargetAtTime(0.07 + thr * 0.07, t, 0.08);
  }
  tone(f, dur, type = 'sine', vol = 0.3, when = 0) {
    if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.sGain); o.start(t); o.stop(t + dur);
  }
  crash(power) {
    if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 1200; g.gain.value = Math.min(1, power / 25 + 0.2); s.connect(f); f.connect(g); g.connect(this.sGain); s.start();
  }
  play(n) {
    if (n === 'beep') this.tone(440, 0.25, 'square', 0.25);
    else if (n === 'go') this.tone(880, 0.6, 'square', 0.3);
    else if (n === 'lap') { this.tone(660, 0.15, 'triangle', 0.3); this.tone(990, 0.25, 'triangle', 0.3, 0.12); }
    else if (n === 'click') this.tone(520, 0.07, 'triangle', 0.2);
    else if (n === 'win') [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.3, i * 0.14));
    else if (n === 'lose') [392, 330, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.25, i * 0.18));
  }
  musicStart() {
    if (!this.ctx || this.musicOn) return; this.musicOn = true; this.next = this.ctx.currentTime + 0.1; this.step = 0;
    this.timer = setInterval(() => this.sched(), 40);
  }
  musicStop() { this.musicOn = false; clearInterval(this.timer); }
  sched() {
    const c = this.ctx, spb = 60 / 126 / 2, roots = [55, 43.65, 65.41, 49], tri = [[0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12]];
    while (this.next < c.currentTime + 0.2) {
      const s = this.step, bar = Math.floor(s / 16) % 4, i = s % 16, root = roots[bar], t = this.next;
      const note = (f, d, type, v, dest) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(this.mGain); o.start(t); o.stop(t + d); };
      if (i % 2 === 0) note(root, spb * 1.8, 'sawtooth', 0.5);
      note(root * 4 * Math.pow(2, tri[bar][i % 4] / 12), spb * 0.9, 'square', 0.12);
      if (i % 4 === 0) { const o = c.createBufferSource(), g = c.createGain(); o.buffer = this.noise; g.gain.value = 0.25; o.connect(g); g.connect(this.mGain); o.start(t, 0, 0.08); }
      this.next += spb; this.step++;
    }
  }
}
