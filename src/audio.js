import { Radio } from './radio.js';

// Alle Geräusche und die Musik werden live erzeugt, keine Audio-Dateien nötig.
// Kanäle: Musik | Sounds, darin Flug (Motor, Wind, Räder), der in der Pause verstummt.
export class Sound {
  constructor(set, onSong) { this.set = set; this.flying = false; this.onSong = onSong; }
  init() {
    if (this.c) return;
    const c = (this.c = new AudioContext()), gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination);
    const master = gain(0.85, comp); this.mus = gain(0, master); this.m = gain(0, master); this.fly = gain(0, this.m);
    const nb = (this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Motor: drei Töne durch einen Filter, dazu das Flattern des Propellers
    this.eg = gain(0, this.fly); const trem = gain(0.75, this.eg); this.lfo = c.createOscillator(); this.lfo.type = 'triangle'; this.lfo.frequency.value = 14; this.lfo.connect(gain(0.25, trem.gain)); this.lfo.start();
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 400; this.lp.Q.value = 1.2; this.lp.connect(trem);
    this.osc = [['sawtooth', 1, 0.5], ['square', 0.5, 0.3], ['triangle', 2.01, 0.3]].map(([t, r, g]) => { const o = c.createOscillator(); o.type = t; o.connect(gain(g, this.lp)); o.start(); o.r = r; return o; });
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = gain(0, this.fly); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); s.start(); return { f: b.frequency, g: g.gain }; };
    this.wind = loop('bandpass', 400, 0.6); this.roll = loop('lowpass', 170, 0.8); this.hiss = loop('bandpass', 2400, 0.8); this.rain = loop('highpass', 1900, 0.4); // Wind, Räder, Bodennähe, Regen
    // Düsenjets: Rauschen, Nachbrenner-Grollen und das Pfeifen der Turbine
    this.jet = loop('bandpass', 600, 0.5); this.burn = loop('lowpass', 130, 0.7); this.wg = gain(0, this.fly); this.wo = [1, 1.498].map((r) => { const o = c.createOscillator(); o.type = 'sine'; o.connect(this.wg); o.start(); o.r = r; return o; });
    this.radio = new Radio(c, this.mus, this.set, this.onSong); this.radio.mood(this.flying); this.hush(!this.flying); this.apply(0.02);
  }
  wake() { this.init(); if (this.c.state === 'suspended' && !document.hidden) this.c.resume(); }
  apply(k = 0.08) { // Einstellungen übernehmen
    if (!this.c) return; const s = this.set, t = this.c.currentTime, on = s.mute ? 0 : 1, play = !!(on && s.music); if (play !== this.playing) { this.playing = play; play ? this.radio.play() : this.radio.stop(); }
    this.mus.gain.setTargetAtTime(on * (s.music ? s.musicV ** 1.5 * 0.85 : 0), t, k); this.m.gain.setTargetAtTime(on * (s.sfx ? s.sfxV ** 1.5 * 1.2 : 0), t, k);
  }
  hush(v) { this.flying = !v; this.radio?.mood(!v); if (this.c) this.fly.gain.setTargetAtTime(v ? 0 : 1, this.c.currentTime, 0.15); }
  update(st, gas, brake, wx) {
    if (!this.c) return;
    const t = this.c.currentTime, to = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k), sp = st.speed, g = st.grounded, live = this.flying && !st.dead, jet = st.S.jet, pw = gas ? 1 : brake ? 0.35 : 0.62; this.pw = (this.pw ?? pw) + (pw - (this.pw ?? pw)) * 0.04;
    to(this.jet.f, 380 + this.pw * 750, 0.2); to(this.jet.g, live && jet ? 0.05 + this.pw * 0.17 : 0); to(this.burn.g, live && jet === 2 && gas ? 0.75 : live && jet ? 0.2 * this.pw : 0, 0.25); to(this.wg.gain, live && jet ? 0.013 : 0); for (const o of this.wo) to(o.frequency, (900 + this.pw * 1500) * o.r, 0.2);
    const f = (g ? 34 : 46) + sp * 0.5 + (gas ? 16 : brake ? -8 : 0) - st.f.y * 7; for (const o of this.osc) to(o.frequency, f * o.r);
    to(this.lfo.frequency, 11 + sp * 0.12 + (gas ? 5 : 0)); to(this.lp.frequency, 300 + sp * 6 + (gas ? 520 : 0), 0.15); to(this.eg.gain, live && !jet ? (gas ? 0.13 : brake ? 0.06 : 0.09) : 0, 0.1);
    to(this.wind.f, 330 + st.n * 9); to(this.wind.g, !live || g ? 0 : Math.min(0.36, (st.n / 110) ** 2 * 0.27 + Math.abs(st.bank) * 0.02 + (st.wx?.g || 0) * 0.14)); to(this.rain.g, this.flying && wx ? wx.rain * 0.09 : 0, 0.4);
    to(this.roll.g, live && g ? Math.min(0.5, sp / 70) : 0, 0.05); to(this.hiss.g, live && !g && st.agl < 16 ? (1 - st.agl / 16) * Math.min(1, sp / 70) * 0.16 : 0);
  }
  // Donner kommt später, je weiter weg der Blitz ist (etwas kürzer als in echt)
  thunder(d) { if (!this.ok()) return; const w = Math.min(2.2, d / 800), g = Math.max(0.25, 1 - d / 2200); setTimeout(() => { if (!this.flying) return; if (d < 900) this.burst(1500, 0.35, g * 0.5, 0.5, 300); this.burst(110, 2.6, g * 1.3, 0.5, 45, 0.04); this.burst(70, 3.4, g, 0.7, 40, 0.5); }, w * 1000); }
  wobble() { this.tone(520, 0.9, 0.1, 'sine', 0, 180); this.tone(390, 0.9, 0.08, 'triangle', 0.15, 140); }
  ok() { return this.c && this.set.sfx && !this.set.mute; }
  tone(f, d = 0.35, g = 0.2, type = 'sine', w = 0, f2 = 0) {
    if (!this.ok()) return; const c = this.c, t = c.currentTime + w, o = c.createOscillator(), k = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(g, t + 0.01); k.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(k).connect(this.m); o.start(t); o.stop(t + d + 0.02);
  }
  burst(f, d, g, q = 1, f2 = 0, a = 0) {
    if (!this.ok()) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
    k.gain.setValueAtTime(a ? 0.001 : g, t); if (a) k.gain.linearRampToValueAtTime(g, t + a); k.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b).connect(k).connect(this.m); s.start(t, Math.random()); s.stop(t + d);
  }
  // Töne aus derselben Tonleiter wie die Musik: Ringe spielen mit
  ring(combo, gold) {
    const S = [0, 2, 4, 7, 9, 12, 14, 16], n = 587.33 * 2 ** (S[Math.min(combo, 7)] / 12); this.burst(1400, 0.3, 0.14, 0.8, 3600, 0.05);
    this.tone(n, 0.6, 0.2); this.tone(n * 2, 0.3, 0.05, 'triangle'); this.tone(n * 1.5, 0.5, 0.1, 'sine', 0.06); if (gold) [1, 1.26, 1.5, 2].forEach((r, i) => this.tone(n * r, 0.7, 0.13, 'triangle', 0.1 + i * 0.07));
  }
  combo(m) { [0, 4, 7].forEach((s, i) => this.tone(440 * 2 ** ((s + m * 2) / 12), 0.25, 0.1, 'triangle', 0.12 + i * 0.06)); }
  whoosh() { this.burst(350, 0.9, 0.5, 0.9, 1500, 0.3); }
  touch(v) { this.burst(2100, 0.2, 0.22, 4, 1300); this.burst(140, 0.25, Math.min(0.8, 0.2 + v * 0.07)); this.tone(70, 0.2, Math.min(0.4, v * 0.05), 'sine', 0, 42); }
  crash(water) {
    if (water) { this.burst(1100, 1.3, 0.9, 0.4, 300); this.burst(260, 0.5, 0.6, 0.7); return; }
    this.burst(180, 0.9, 1, 0.5); this.burst(900, 0.35, 0.5); this.tone(90, 0.6, 0.5, 'sine', 0, 35); for (const w of [0.12, 0.23, 0.4]) this.tone(700 + Math.random() * 900, 0.12, 0.06, 'square', w);
  }
  win() { [587, 740, 880, 1175].forEach((f, i) => this.tone(f, 0.55, 0.15, 'triangle', i * 0.09)); }
  click() { this.tone(660, 0.07, 0.09, 'triangle', 0, 880); }
  tick(last) { this.tone(last ? 1175 : 880, last ? 0.5 : 0.09, 0.14, 'triangle'); }
}
