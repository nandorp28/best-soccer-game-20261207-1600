// audio.js — all sound is synthesised with WebAudio: no audio files, no
// network. Whistle, kick thump, lantern chime, save thud and the goal horn
// plus a crowd swell made of filtered noise. Silent until the first key
// press unlocks the audio context.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.4, filterFreq = 1200) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  kick() {
    this.tone(120, 0.12, 'sine', 0.7, 55);
    this.noise(0.06, 0.2, 800);
  }

  chime() {
    this.tone(880, 0.25, 'sine', 0.3);
    this.tone(1318, 0.35, 'sine', 0.22);
  }

  save() {
    this.tone(90, 0.2, 'sine', 0.6, 45);
    this.noise(0.25, 0.25, 500);
  }

  goal() {
    // Goal horn + crowd swell.
    this.tone(220, 0.7, 'sawtooth', 0.25, 330);
    this.tone(277, 0.7, 'sawtooth', 0.2, 415);
    this.noise(1.6, 0.5, 1400);
    this.tone(523, 0.5, 'sine', 0.25);
    this.tone(659, 0.5, 'sine', 0.25);
    this.tone(784, 0.6, 'sine', 0.25);
  }

  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < blasts; i++) {
      setTimeout(() => this.tone(2350, 0.28, 'square', 0.16), i * 340);
    }
  }
}
