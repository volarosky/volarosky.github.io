import { clamp, damp, lerp } from './util.js';
// Wetter: Werte fürs Aussehen (cover, fog, rain) und fürs Fliegen (wind in m/s, gust = Böen 0–1)
export const WX = {
  klar: { label: 'Clear', text: 'Calm air, clear views', news: 'The sky is clearing', cover: 0, fog: 1, rain: 0, wind: 1.5, gust: 0, bolt: 0, bonus: 1, w: 0.36, dur: 110 },
  wind: { label: 'Wind', text: 'Gusts tip you over and push you away', news: 'The wind is picking up', cover: 0.18, fog: 1.2, rain: 0, wind: 11, gust: 0.75, bolt: 0, bonus: 1.2, w: 0.2, dur: 85 },
  regen: { label: 'Rain', text: 'Low visibility, wet brakes', news: 'It’s starting to rain', cover: 0.75, fog: 5, rain: 0.65, wind: 5, gust: 0.3, bolt: 0, bonus: 1.2, w: 0.18, dur: 85 },
  gewitter: { label: 'Storm', text: 'Storm, lightning and strong gusts', news: 'A thunderstorm is coming', cover: 1, fog: 6, rain: 1, wind: 13, gust: 1.15, bolt: 1, bonus: 1.5, w: 0.13, dur: 75 },
  nebel: { label: 'Fog', text: 'Hardly any visibility near the ground, clear higher up', news: 'Fog is rolling in', cover: 0.4, fog: 26, rain: 0, wind: 1, gust: 0, bolt: 0, bonus: 1.3, w: 0.13, dur: 80 },
};
const KEYS = ['cover', 'fog', 'rain', 'wind', 'gust', 'bolt'];
export class Weather {
  constructor(mode) { this.v = { ...WX.klar }; this.id = 'klar'; this.left = 60; this.t = 0; this.dir = 0.7; this.kick = 0; this.set(mode, true); }
  set(mode, snap) { this.mode = mode; if (mode !== 'zyklus' && mode !== this.id) { this.id = mode; this.new = true; } if (mode === 'zyklus') this.left = Math.min(this.left, 60); if (snap) for (const k of KEYS) this.v[k] = WX[this.id][k]; }
  next() { const l = Object.entries(WX).filter(([k]) => k !== this.id); let r = Math.random() * l.reduce((s, [, w]) => s + w.w, 0); for (const [k, w] of l) if ((r -= w.w) <= 0) return k; return 'klar'; }
  // out = Einfluss auf das Flugzeug. low: nahe am Boden ist die Luft ruhiger, Landen bleibt möglich.
  tick(dt, out, agl = 100) {
    this.t += dt; if (this.mode === 'zyklus' && (this.left -= dt) <= 0) { this.id = this.next(); this.left = WX[this.id].dur * (0.8 + Math.random() * 0.5); this.new = true; }
    const T = WX[this.id], v = this.v, t = this.t; for (const k of KEYS) { v[k] = damp(v[k], T[k], 0.32, dt); const d = T[k] - v[k], s = dt * (k === 'fog' ? 0.5 : k === 'wind' ? 0.3 : 0.03); v[k] += clamp(d, -s, s); }
    this.dir = 0.7 + Math.sin(t * 0.011) * 1.4; this.kick = Math.max(0, this.kick - dt * 1.6);
    const low = lerp(0.35, 1, clamp(agl / 45, 0, 1)), g = v.gust * low, w = v.wind * (0.8 + 0.2 * Math.sin(t * 0.5) + 0.25 * v.gust * Math.sin(t * 1.3 + 1)) * low;
    // Böen kommen in Schüben, nicht als gleichmässiges Wackeln
    const puff = 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.63) * Math.sin(t * 0.29 + 1) + 0.35), n = (a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.17 + b * 3) * 0.4, k = this.kick;
    this.speed = w; out.x = Math.sin(this.dir) * w; out.z = -Math.cos(this.dir) * w; out.up = g * 6.5 * n(0.9, 2) * puff; out.roll = (g * puff * 1.5 + k * 1.6) * n(1.7, 0); out.pitch = (g * puff * 0.34 + k * 0.4) * n(2.1, 4); out.yaw = g * puff * 0.22 * n(1.1, 7); out.wet = v.rain; out.g = g * puff + k;
  }
}
