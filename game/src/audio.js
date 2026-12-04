// Tiny synthesized sound effects (WebAudio, no audio files): scan chirp,
// mine clunk, dock chime, alarm. Created lazily on first user gesture.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  blip(freq, dur, type = 'sine', vol = 0.08) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }
  scan() { this.blip(880, 0.18, 'sine', 0.07); setTimeout(() => this.blip(1320, 0.22, 'sine', 0.06), 90); }
  mine() { this.blip(180, 0.15, 'square', 0.05); setTimeout(() => this.blip(120, 0.2, 'square', 0.05), 110); }
  dock() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'triangle', 0.07), i * 110)); }
  alarm() { this.blip(220, 0.25, 'sawtooth', 0.05); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.35, 'triangle', 0.07), i * 130)); }
}
