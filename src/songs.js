// Das Studio: alle Songs sind eigene Kompositionen und werden im Hintergrund zu fertigen Aufnahmen gerechnet.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pc = (s) => (PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? 11 : 0)) % 12;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const chord = (s) => { const m = /^([A-G][#b]?)(m?)(7?)$/.exec(s), r = pc(m[1]), third = m[2] ? 3 : 4; return { r, iv: m[3] ? [0, third, 7, 10] : [0, third, 7] }; };
// „A4.4 -.2 C#5.2“: Note.Länge in Sechzehnteln, - ist Pause
const melody = (s) => s.split('|').map((bar) => { let at = 0; return bar.trim().split(/\s+/).map((x) => { const [n, l] = x.split('.'), o = [at, n === '-' ? 0 : pc(n) + 12 * (+n.at(-1) + 1), +l]; at += +l; return o; }).filter((x) => x[1]); });
// Stimme in einen Tonraum legen
const voice = (c, lo) => c.iv.map((i) => { let m = c.r + i; while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; }).sort((a, b) => a - b);

const P = { // Schlagzeug-Muster: X = stark, x = leise
  t1: 'X.......X.......', t2: 'X..x..x.X..x..x.', t3: 'X.xxX.x.X.xxX.xx', sn2: '....x.......x..x', sn3: '..x.X..x..x.X.xx',
};
const OST = { a: [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2], b: [0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 2, 1, 2], c: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1] };

// Abschnitt: [Akkorde, Melodie, Mix]. Mix-Werte 0 bis 1, drum = Stufe 0 bis 3
const S = (ch, mel, mix) => ({ ch: ch.split(' '), mel: mel && melody(mel), ...mix });
const build = (a, b, A, B, f) => f((m) => S(a, null, m), (m) => S(a, A, m), (m) => S(b, B, m));

const EPIC = { intro: { ost: 0.6, bass: 0.6, drum: 1, pad: 0.4 }, one: { ost: 0.7, bass: 0.8, drum: 1, pad: 0.6, lead: 'horn' }, two: { ost: 0.9, bass: 1, drum: 2, pad: 0.8, choir: 0.6, lead: 'viol' }, calm: { pad: 0.9, piano: 1, bass: 0.4, choir: 0.35, rise: 1 }, full: { ost: 1, bass: 1, drum: 3, pad: 0.9, brass: 1, choir: 0.8, lead: 'both' } };
const WAVE = { intro: { arp: 0.8, pad: 0.7, sbass: 0.6 }, one: { arp: 0.8, pad: 0.7, sbass: 1, beat: 1, lead: 'syn' }, two: { arp: 1, pad: 1, sbass: 1, beat: 2, lead: 'syn' }, calm: { arp: 0.5, pad: 1, rise: 1, piano: 0.7 }, full: { arp: 1, pad: 1, sbass: 1, beat: 2, lead: 'syn2', choir: 0.35 } };
const SOFT = { intro: { pad: 0.9, piano: 1 }, one: { pad: 0.9, piano: 0.8, bass: 0.5, lead: 'viol' }, two: { pad: 1, piano: 0.8, bass: 0.7, lead: 'both', beat: 0.5, choir: 0.3 } };

export const SONGS = [
  { id: 'start', name: 'First Takeoff', bpm: 104, ost: 'a', parts: build('Dm Bb F C Dm Bb Gm A', 'Bb F C Dm Bb F A Dm',
    'D5.6 A4.2 D5.4 E5.4|F5.8 D5.4 F5.4|A5.8 G5.4 F5.4|E5.12 C5.4|D5.6 A4.2 D5.4 F5.4|F5.6 G5.2 A5.4 A#5.4|G5.6 A#5.2 A5.4 G5.4|A5.10 E5.2 C#5.4',
    'F5.4 D5.4 A#4.4 D5.4|C5.8 F5.8|E5.4 G5.4 C6.4 G5.4|A5.12 F5.4|D6.8 C6.4 A#5.4|A5.8 F5.4 A5.4|E5.4 A5.4 C#6.4 E6.4|D6.16',
    (I, A, B) => [I(EPIC.intro), A(EPIC.one), B(EPIC.two), I(EPIC.calm), A(EPIC.full), B(EPIC.full)]) },
  { id: 'jagd', name: 'Canyon Chase', bpm: 138, ost: 'b', parts: build('Am Am F G Am C F E', 'F G Am C F G E E',
    'A4.2 C5.2 E5.4 D5.2 C5.2 D5.4|E5.8 C5.4 A4.4|A4.2 C5.2 F5.4 E5.2 D5.2 C5.4|D5.12 B4.4|A4.2 C5.2 E5.4 A5.4 G5.4|G5.8 E5.4 C5.4|F5.4 A5.4 G5.4 F5.4|E5.8 G#5.8',
    'C6.6 A5.2 C6.8|B5.6 G5.2 B5.8|A5.4 C6.4 E6.8|E6.4 D6.4 C6.4 G5.4|A5.8 C6.8|B5.4 D6.4 G5.4 B5.4|G#5.8 B5.8|E6.16',
    (I, A, B) => [I(EPIC.intro), A(EPIC.one), B(EPIC.two), I(EPIC.calm), A(EPIC.two), B(EPIC.full), A(EPIC.full)]) },
  { id: 'helden', name: 'Heroes of the Island', bpm: 92, ost: 'c', parts: build('D A Bm G D G A A', 'G A F#m Bm G A D D',
    'D5.3 D5.1 D5.4 A5.8|G5.2 F#5.2 E5.8 C#5.4|D5.4 F#5.4 B5.8|A5.4 G5.4 D5.8|F#5.3 F#5.1 F#5.4 A5.8|B5.6 A5.2 G5.4 B5.4|A5.8 E5.4 A5.4|C#6.12 A5.4',
    'B5.6 A5.2 G5.4 D5.4|C#6.6 B5.2 A5.4 E5.4|A5.8 C#6.8|D6.12 C#6.4|B5.4 D6.4 G5.8|A5.4 C#6.4 E6.8|D6.16|-.16',
    (I, A, B) => [A(EPIC.one), B(EPIC.two), I(EPIC.calm), A(EPIC.full), B(EPIC.full)]) },
  { id: 'gipfel', name: 'Above the Peaks', bpm: 78, ost: 'c', parts: build('Em C G D Em C Am B', 'C D Bm Em C D G B',
    'B4.8 E5.8|G5.12 F#5.4|D5.8 B4.4 D5.4|F#5.12 E5.4|E5.8 G5.8|E5.6 D5.2 C5.8|C5.4 E5.4 A5.8|F#5.12 D#5.4',
    'E5.8 G5.8|F#5.6 G5.2 A5.8|B5.12 A5.4|G5.16|C6.8 B5.4 G5.4|A5.8 F#5.4 D5.4|B5.8 D6.8|B5.12 A5.4',
    (I, A, B) => [I(EPIC.calm), A(EPIC.one), B(EPIC.two), A(EPIC.full), B(EPIC.full)]) },
  { id: 'nacht', name: 'Night Flight', bpm: 106, parts: build('F#m D A E F#m D Bm C#', 'D E F#m A D E C# C#',
    'C#5.6 F#5.6 E5.4|F#5.4 A5.8 F#5.4|E5.6 C#5.6 A4.4|B4.12 E5.4|C#5.6 F#5.6 G#5.4|A5.8 F#5.8|D6.6 C#6.2 B5.8|G#5.12 F5.4',
    'F#5.4 A5.4 D6.8|E6.6 B5.2 G#5.8|A5.4 F#5.4 C#6.8|C#6.4 B5.4 A5.4 E5.4|F#5.8 A5.8|G#5.4 B5.4 E6.8|F6.12 C#6.4|G#5.16',
    (I, A, B) => [I(WAVE.intro), A(WAVE.one), B(WAVE.two), I(WAVE.calm), A(WAVE.full), B(WAVE.full)]) },
  { id: 'segel', name: 'Gliding', bpm: 88, parts: build('D A Bm G D A G A', 'G A F#m Bm G A D D',
    'A4.4 D5.6 C#5.2 D5.4|E5.8 C#5.4 A4.4|B4.4 D5.6 C#5.2 D5.4|B4.8 A4.4 G4.4|F#4.4 A4.6 A4.2 D5.4|E5.6 F#5.2 E5.4 C#5.4|D5.8 B4.4 D5.4|C#5.12 -.4',
    'F#5.6 E5.2 D5.8|E5.6 D5.2 C#5.8|C#5.4 E5.4 C#5.4 A4.4|D5.12 C#5.2 D5.2|F#5.6 E5.2 D5.4 B4.4|E5.6 F#5.2 A5.8|F#5.12 E5.4|D5.16',
    (I, A, B) => [I(SOFT.intro), A(SOFT.one), B(SOFT.two), A(SOFT.two), B(SOFT.one)]) },
  { id: 'neon', name: 'Neon Coast', bpm: 118, parts: build('F G Am C F G C C', 'Am F C G Am F G G',
    'A5.3 G5.3 F5.2 C5.8|B5.3 A5.3 G5.2 D5.8|C6.4 B5.4 A5.4 E5.4|G5.12 E5.4|A5.3 G5.3 F5.2 A5.8|B5.4 D6.4 G5.8|E6.8 C6.4 G5.4|C6.16',
    'E5.4 A5.4 C6.8|A5.4 F5.4 C6.8|G5.4 C6.4 E6.8|D6.12 B5.4|C6.4 B5.4 A5.4 E5.4|F5.4 A5.4 C6.8|B5.6 C6.2 D6.8|G5.16',
    (I, A, B) => [I(WAVE.intro), A(WAVE.one), B(WAVE.two), I(WAVE.calm), B(WAVE.full), A(WAVE.full), A(WAVE.full)]) },
];
export const STATIONS = [{ id: 'epic', name: 'Epic FM', songs: ['start', 'jagd', 'helden', 'gipfel'] }, { id: 'wolke', name: 'Cloud 9', songs: ['nacht', 'segel', 'neon'] }];

const SR = 44100, TAU = Math.PI * 2;
// Das Studio rechnet jede Note einmal aus (Säge-, Rechteck-, Dreieck-, Sinuswellen durch Filter) und mischt dann alles zusammen.
class Studio {
  constructor(song) {
    this.song = song; this.s16 = 15 / song.bpm; this.bar = this.s16 * 16; this.cache = new Map();
    this.bars = song.parts.flatMap((p, pi) => p.ch.map((ch, i) => ({ p, pi, i, n: p.ch.length, ch: chord(ch) })));
    const n = (this.n = Math.ceil((this.bars.length * this.bar + 5) * SR)); this.L = new Float32Array(n); this.R = new Float32Array(n); this.room = new Float32Array(n); this.echo = new Float32Array(n);
  }
  // in den Mix legen: Ort (pan -1 bis 1), Anteil Saal und Echo
  mix(b, t, g, o) {
    const at = Math.max(0, Math.round(t * SR)), e = Math.min(b.length, this.n - at), p = ((o.pan || 0) + 1) * 0.785, l = Math.cos(p) * 1.2 * g, r = Math.sin(p) * 1.2 * g, rm = (o.room || 0) * g, ec = (o.echo || 0) * g, { L, R, room, echo } = this;
    for (let i = 0; i < e; i++) { const v = b[i], k = at + i; L[k] += v * l; R[k] += v * r; room[k] += v * rm; echo[k] += v * ec; }
  }
  v(t, m, d, g, o) {
    const key = o.id + m + '|' + d.toFixed(3); let b = this.cache.get(key); if (!b) { b = this.tone(hz(m), d, o); this.cache.set(key, b); } this.mix(b, t, g, o);
  }
  tone(f, d, o) {
    const a = o.a || 0.01, r = o.r || 0.1, n = Math.floor((d + r) * SR), out = new Float32Array(n), dt = 1 / SR, O = o.osc.map(([ty, det, mul = 1, vol = 1]) => ({ ty, inc: (f * mul * 2 ** (det / 1200)) / SR, vol, ph: Math.random() }));
    const cut = o.cut, ct = o.ct || a, q = 1 / (o.q || 0.6); let lo = 0, bd = 0, G = 0, vib = 1; const F = o.form ? [[650, 1], [1080, 0.6], [2700, 0.28]].map(([c, w]) => ({ g: Math.tan((Math.PI * c) / SR), w, x: 0, y: 0 })) : null, dk = Math.log(250) / (d + r - a);
    for (let i = 0; i < n; i++) {
      const t = i * dt; let s = 0;
      if (i % 16 === 0) { if (o.vib && d > 0.3) vib = 1 + o.vib * Math.min(1, Math.max(0, (t - 0.15) / 0.5)) * Math.sin(TAU * 5.3 * t); if (cut) { let c = t < ct ? cut[0] + ((cut[1] - cut[0]) * t) / ct : cut[2] ? cut[1] * (cut[2] / cut[1]) ** ((t - ct) / (d + r - ct)) : cut[1]; c = Math.min(c, 9000); G = Math.tan((Math.PI * c) / SR); } }
      for (const w of O) {
        const inc = w.inc * vib; let p = (w.ph += inc); if (p >= 1) p = w.ph -= 1; let x;
        if (w.ty === 's') x = Math.sin(TAU * p); else if (w.ty === 't') x = 4 * Math.abs(p - 0.5) - 1;
        else { const blep = (z) => (z < inc ? ((z /= inc), z + z - z * z - 1) : z > 1 - inc ? ((z = (z - 1) / inc), z * z + z + z + 1) : 0); if (w.ty === 'w') x = 2 * p - 1 - blep(p); else x = (p < 0.5 ? 1 : -1) + blep(p) - blep((p + 0.5) % 1); }
        s += x * w.vol;
      }
      if (F) { let y = 0; for (const b of F) { const h = (s - (b.g + 0.2) * b.x - b.y) / (1 + b.g * (b.g + 0.2)), v1 = b.g * h + b.x, v2 = b.g * v1 + b.y; b.x = b.g * h + v1; b.y = b.g * v1 + v2; y += v1 * b.w * 0.2; } s = y; }
      else if (cut) { const h = (s - (G + q) * bd - lo) / (1 + G * (G + q)), v1 = G * h + bd, v2 = G * v1 + lo; bd = G * h + v1; lo = G * v1 + v2; s = v2; }
      const env = t < a ? t / a : o.dec ? Math.exp(-(t - a) * dk) : t > d ? Math.max(0, 1 - (t - d) / r) : 1; out[i] = s * env * (n - i < 64 ? (n - i) / 64 : 1);
    }
    return out;
  }
  // Rauschen durch einen Filter: Becken, Snare, Aufbauschen
  noise(t, d, g, type, f, f2 = 0, o = {}) {
    const key = ['n', d.toFixed(2), type, f, f2, o.up].join('|'); let b = this.cache.get(key);
    if (!b) {
      const n = Math.floor((d + 0.02) * SR); b = new Float32Array(n); let lo = 0, bd = 0, G = 0; const q = 1 / (o.q || 0.7), dk = Math.log(250) / d;
      for (let i = 0; i < n; i++) { const tt = i / SR, u = Math.min(1, tt / d); if (i % 32 === 0) G = Math.tan((Math.PI * Math.min(15000, f2 ? f * (f2 / f) ** u : f)) / SR); const s = Math.random() * 2 - 1, h = (s - (G + q) * bd - lo) / (1 + G * (G + q)), v1 = G * h + bd, v2 = G * v1 + lo; bd = G * h + v1; lo = G * v1 + v2; b[i] = (type === 'lo' ? v2 : type === 'hi' ? h : v1) * (o.up ? Math.exp((u - 1) * 6) : Math.exp(-tt * dk)) * Math.min(1, (n - i) / 400); }
      this.cache.set(key, b);
    }
    this.mix(b, t, g, o);
  }
  drum(t, f0, f1, d, g, room = 0) {
    const key = ['d', f0, f1, d].join('|'); let b = this.cache.get(key);
    if (!b) { const n = Math.floor(d * SR), td = Math.min(0.14, d * 0.4); b = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const s = i / SR; ph += (f0 * (f1 / f0) ** Math.min(1, s / td)) / SR; b[i] = Math.sin(TAU * ph) * Math.exp((-s / d) * 5.5) * Math.min(1, i / 40, (n - i) / 200); } this.cache.set(key, b); }
    this.mix(b, t, g, { room });
  }
  // Orchester
  taiko(t, g) { this.drum(t, 150, 58, 0.5, 0.75 * g, 0.5); this.noise(t, 0.09, 0.4 * g, 'lo', 900, 200, { room: 0.5 }); }
  boom(t, g = 1) { this.drum(t, 92, 31, 1.9, 0.9 * g, 0.5); this.noise(t, 1.5, 0.5 * g, 'lo', 900, 70, { room: 0.7 }); this.noise(t, 2.2, 0.09 * g, 'hi', 4200, 0, { room: 0.5 }); }
  snare(t, g) { this.drum(t, 220, 160, 0.12, 0.2 * g); this.noise(t, 0.17, 0.3 * g, 'bd', 2300, 1500, { room: 0.35 }); }
  strings(t, m, d, g, pan) { this.v(t, m, d, 0.036 * g, { id: 'str', a: 0.22, r: 0.5, osc: [['w', -9], ['w', 8], ['w', 2, 2, 0.25]], cut: [700, 2100], ct: 0.5, pan, room: 0.8 }); }
  stac(t, m, g, pan) { this.v(t, m, 0.05, 0.085 * g, { id: 'sta', a: 0.006, r: 0.18, dec: 1, osc: [['w', -6], ['w', 7]], cut: [3600, 3200, 800], pan, room: 0.45 }); }
  brass(t, m, d, g, pan = 0) { this.v(t, m, d, 0.052 * g, { id: 'bra', a: 0.06, r: 0.22, osc: [['w', -7], ['w', 6], ['q', 0, 0.5, 0.2]], cut: [350, 2300, 1300], ct: 0.14, q: 0.9, pan, room: 0.65 }); }
  choir(t, m, d, g, pan) { this.v(t, m, d, 0.11 * g, { id: 'cho', a: 0.3, r: 0.6, osc: [['w', -11], ['w', 9]], form: 1, vib: 0.006, pan, room: 1.1 }); }
  horn(t, m, d, g) { this.v(t, m, d, 0.16 * g, { id: 'hor', a: 0.05, r: 0.2, osc: [['t', 0], ['w', 5, 1, 0.35], ['w', -5, 1, 0.35]], cut: [500, 1900, 1200], ct: 0.12, vib: 0.005, room: 0.8, echo: 0.12 }); }
  viol(t, m, d, g) { this.v(t, m, d, 0.066 * g, { id: 'vio', a: 0.07, r: 0.22, osc: [['w', -5], ['w', 6], ['t', 0, 1, 1.2]], cut: [1200, 4200, 2600], ct: 0.15, vib: 0.008, pan: 0.12, room: 0.85, echo: 0.18 }); }
  bass(t, m, d, g) { this.v(t, m, d, 0.2 * g, { id: 'bas', a: 0.02, r: 0.12, osc: [['t', 0], ['w', 4, 1, 0.3], ['s', 0, m < 34 ? 1 : 0.5, 0.6]], cut: [300, 620, 380], room: 0.1 }); }
  piano(t, m, g, pan = 0) { this.v(t, m, 0.1, 0.14 * g, { id: 'pia', a: 0.004, r: 1.7, dec: 1, osc: [['s', 0], ['t', 3, 1, 0.45], ['s', 0, 2, 0.35], ['s', 2, 3, 0.12]], cut: [5000, 3200, 600], pan, room: 0.7, echo: 0.15 }); }
  // Synthwave
  syn(t, m, d, g, wide) { this.v(t, m, d, 0.07 * g, { id: wide ? 'sy2' : 'syn', a: 0.015, r: 0.16, osc: [['w', -8], ['w', 8], ['q', 0, 0.5, 0.35], ...(wide ? [['w', 3, 2, 0.3]] : [])], cut: [1000, 4600, 2400], ct: 0.06, q: 1.2, vib: 0.006, room: 0.5, echo: 0.45 }); }
  arp(t, m, g, pan) { this.v(t, m, 0.06, 0.07 * g, { id: 'arp', a: 0.004, r: 0.2, dec: 1, osc: [['w', 5], ['q', -5, 1, 0.5]], cut: [3800, 2600, 500], q: 2.2, pan, echo: 0.35, room: 0.2 }); }
  sbass(t, m, g) { this.v(t, m, 0.12, 0.18 * g, { id: 'sba', a: 0.005, r: 0.08, osc: [['w', 0], ['q', 4, 0.5, 0.6]], cut: [1500, 900, 260], q: 2 }); }

  play(b) { // einen Takt einspielen
    const B = this.bars[b]; if (!B) return; const { p, i, n, ch } = B, t = b * this.bar, q = this.s16, song = this.song, first = i === 0, last = i === n - 1, tr = song.parts.length - 1 === B.pi && song.parts.length > 5 ? 2 : 0; // letzter Teil einen Ganzton höher
    const mid = voice(ch, 55).map((m) => m + tr), low = voice(ch, 43).map((m) => m + tr), root = 24 + ch.r + tr + (ch.r < 4 ? 12 : 0), hum = () => Math.random() * 0.008; // winzige Ungenauigkeit, wie echte Musiker
    if (first && p.drum) this.boom(t, p.drum > 2 ? 1 : 0.6); if (p.rise && last) { this.noise(t, this.bar, 0.16, 'hi', 900, 6000, { up: 1, room: 0.5 }); if (song.ost) for (let s = 0; s < 16; s++) if (s > 7 || s % 2 === 0) this.snare(t + s * q, 0.15 + s * 0.045); }
    if (p.drum === 2 && last) this.noise(t + this.bar / 2, this.bar / 2, 0.1, 'hi', 2500, 7000, { up: 1, room: 0.5 });
    if (p.pad) mid.forEach((m, j) => { this.strings(t, m, this.bar, p.pad, (j - 1) * 0.5); if (p.pad > 0.7) this.strings(t, m + 12, this.bar, p.pad * 0.45, (1 - j) * 0.6); });
    if (p.choir) mid.forEach((m, j) => this.choir(t, m + (j ? 0 : 12), this.bar * 0.97, p.choir, (j - 1) * 0.6));
    if (p.ost) { const pat = OST[song.ost]; for (let s = 0; s < 16; s++) { const acc = s % 4 === 0 ? 1 : 0.62, tone = (v) => v[pat[s] % v.length] + (pat[s] >= v.length ? 12 : 0); this.stac(t + s * q + hum(), tone(mid), p.ost * acc, 0.35); this.stac(t + s * q + hum(), tone(low), p.ost * acc, -0.35); if (p.drum > 2) this.stac(t + s * q + hum(), tone(mid) + 12, acc * 0.5, 0.1); } }
    if (p.bass) for (const s of p.drum > 1 ? [0, 4, 8, 12] : [0, 8]) this.bass(t + s * q, root, q * (p.drum > 1 ? 3.4 : 7.4), p.bass);
    if (p.brass) { this.brass(t, root + 12, q * 7, p.brass, -0.2); this.brass(t, root + 19, q * 7, p.brass * 0.8, 0.2); this.brass(t, low[1], q * 7, p.brass * 0.8); this.brass(t + 8 * q, root + 12, q * 3, p.brass, -0.2); this.brass(t + 12 * q, root + 12, q * 3, p.brass, 0.2); this.brass(t + 8 * q, low[2] ?? low[1], q * 7, p.brass * 0.7); }
    if (p.piano) { const v = [root + 12, ...mid, mid[0] + 12, mid[1] + 12]; [0, 2, 3, 4, 5, 4, 3, 2].forEach((k, j) => this.piano(t + j * 2 * q + hum(), v[Math.min(k, v.length - 1)], p.piano * (j ? 0.6 : 1), (j % 3) * 0.2 - 0.2)); }
    for (const [at, m, l] of p.mel?.[i] || []) { const T = t + at * q, d = l * q * 0.94, M = m + tr; if (p.lead === 'horn') this.horn(T, M - 12, d, 1); if (p.lead === 'viol') this.viol(T, M, d, 1); if (p.lead === 'both') { this.viol(T, M, d, 1); this.horn(T, M - 12, d, 0.85); if (p.brass) this.brass(T, M - 12, d, 0.7); } if (p.lead === 'syn') this.syn(T, M - 12, d, 1); if (p.lead === 'syn2') { this.syn(T, M, d, 0.75, 1); this.syn(T, M - 12, d, 0.7); } }
    const hit = (pat, f) => [...pat].forEach((x, s) => { if (x !== '.') f(t + s * q + hum() * 0.5, x === 'X' ? 1 : 0.5); });
    if (p.drum) { hit(P['t' + p.drum], (T, g) => this.taiko(T, g * (p.drum > 2 ? 0.9 : 0.75))); if (p.drum > 1) hit(P['sn' + p.drum], (T, g) => this.snare(T, g * 0.7)); if (p.drum > 2) for (let s = 0; s < 16; s += 2) this.noise(t + s * q, 0.05, s % 4 ? 0.05 : 0.028, 'hi', 8000); if (last && p.drum > 1) for (let s = 10; s < 16; s++) this.taiko(t + s * q, 0.35 + (s - 10) * 0.1); }
    if (p.arp) { const v = [...mid, mid[0] + 12]; for (let s = 0; s < 16; s++) this.arp(t + s * q, v[[0, 1, 2, 3, 2, 1, 3, 2][s % 8]] + (s % 16 > 7 ? 12 : 0), p.arp * (s % 4 ? 0.65 : 1), s % 2 ? 0.45 : -0.45); }
    if (p.sbass) for (let s = 0; s < 16; s += 2) this.sbass(t + s * q, root + (s % 8 === 6 ? 12 : 0), p.sbass * (s % 4 ? 0.8 : 1));
    if (p.beat) { const soft = p.beat < 1; for (let s = 0; s < 16; s += soft ? 8 : 4) { this.drum(t + s * q, 160, 46, 0.3, soft ? 0.35 : 0.75); } if (!soft) { for (const s of [4, 12]) { this.snare(t + s * q, 1.2); this.noise(t + s * q, 0.3, 0.12, 'bd', 1500, 900, { room: 0.8 }); } if (first) this.noise(t, 1.8, 0.12, 'hi', 5000, 0, { room: 0.5 }); } for (let s = 0; s < 16; s += p.beat > 1 ? 1 : 2) this.noise(t + s * q, s % 4 === 2 ? 0.12 : 0.035, (s % 4 === 2 ? 0.07 : 0.035) * (soft ? 0.5 : 1), 'hi', 8500); }
    if (b === this.bars.length - 1) { const e = t + this.bar; this.boom(e, song.ost ? 1 : 0.4); mid.forEach((m, j) => this.strings(e, m, 1.6, 1, (j - 1) * 0.5)); this.bass(e, root, 1.6, 1); if (p.brass) this.brass(e, root + 12, 1.6, 1); }
  }
  // Saal (acht verschachtelte Echos), Takt-Echo, Kompressor, weiche Begrenzung, gleiche Lautstärke für alle Songs
  master() {
    const { L, R, room, echo, n } = this, dl = Math.round(this.s16 * 3 * SR), eb = new Float32Array(dl), T = [1557, 1867, 2351, 2687, 3109, 3491, 3989, 4547].map((x) => ({ b: new Float32Array(x), i: 0, l: 0, k: 10 ** ((-3 * x) / SR / 2.9) })), pre = new Float32Array(1100); let ei = 0, pi = 0, env = 0, hp = 0, hx = 0; const z = new Float32Array(8);
    const lp = (f) => 1 - Math.exp((-TAU * f) / SR), kb = lp(95), kh = lp(1500), ka = lp(5200), eq = () => { let b = 0, h = 0, a = 0; return (x) => { b += (x - b) * kb; h += (x - h) * kh; a += (x - a) * ka; return x - b * 0.42 + (x - h) * 1.25 + (x - a) * 0.9; }; }, eqL = eq(), eqR = eq();
    for (let i = 0; i < n; i++) {
      const e = eb[ei]; eb[ei] = echo[i] + e * 0.36; if (++ei === dl) ei = 0;
      let x = pre[pi]; pre[pi] = room[i] + e * 0.35; if (++pi === 1100) pi = 0; hp = 0.992 * (hp + x - hx); hx = x; x = hp * 0.3; let sum = 0;
      for (let k = 0; k < 8; k++) { const d = T[k]; d.l += (d.b[d.i] - d.l) * 0.5; z[k] = d.l * d.k; sum += z[k]; } sum *= 0.25;
      for (let k = 0; k < 8; k++) { const d = T[k]; d.b[d.i] = z[k] - sum + (k % 2 ? x : -x); if (++d.i === d.b.length) d.i = 0; }
      let l = L[i] + e * 0.36 + (z[0] - z[2] + z[4] - z[6]) * 0.62, r = R[i] + e * 0.3 + (z[1] - z[3] + z[5] - z[7]) * 0.62;
      const md = (l + r) * 0.5, sd = (l - r) * 0.95; l = eqL(md + sd); r = eqR(md - sd); // breiter und heller
      const p = Math.max(Math.abs(l), Math.abs(r)); env += (p - env) * (p > env ? 0.004 : 0.00012); const g = env > 0.22 ? (0.22 / env) ** 0.6 : 1; L[i] = l * g; R[i] = r * g;
    }
    let s = 0; for (let i = 0; i < n; i += 4) s += L[i] * L[i] + R[i] * R[i]; const g = 0.17 / Math.sqrt(s / (n / 2) || 1), end = Math.floor(n - SR * 1.5);
    for (let i = 0; i < n; i++) { const f = i > end ? 1 - (i - end) / (n - end) : 1; L[i] = Math.tanh(L[i] * g * 1.1) * 0.95 * f; R[i] = Math.tanh(R[i] * g * 1.1) * 0.95 * f; }
    return { L, R, rate: SR };
  }
}
export function render(id) { const s = new Studio(SONGS.find((x) => x.id === id)); for (let b = 0; b < s.bars.length; b++) s.play(b); return s.master(); }
