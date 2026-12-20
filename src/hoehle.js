// Rechnet mit der Eishöhle: wo ist die Wand, wo die Decke? (zeichnen: eis.js)
import { heightAt } from './world.js';
import { MAP } from './maps/index.js';
class Hoehle {
  constructor({ p, R, seg }) { this.p = p; this.R = R; this.B = 108; this.seg = seg.map(([a, b]) => [Math.round(a * (p.length - 1)), Math.round(b * (p.length - 1))]); this.i = 0; this.dach = []; }
  drin(i, pad = 0) { return this.seg.some(([a, b]) => i >= a + pad && i <= b - pad); }
  seite(i) { const a = this.p[Math.max(0, i - 2)], b = this.p[Math.min(this.p.length - 1, i + 2)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [-z / l, x / l]; }
  nah(x, z) { // nächster Punkt der Mittellinie, gesucht wird zuerst rund um den letzten
    const P = this.p, such = (a, b) => { let d = 1e18, k = a; for (let i = a; i <= b; i++) { const e = (P[i][0] - x) ** 2 + (P[i][1] - z) ** 2; if (e < d) { d = e; k = i; } } this.d = Math.sqrt(d); return k; };
    this.i = such(Math.max(0, this.i - 6), Math.min(P.length - 1, this.i + 6)); if (this.d > this.R * 0.8) this.i = such(0, P.length - 1); return this.i;
  }
  decke(i) { return (this.dach[i] ??= (() => { const [x, z] = this.p[i], [u, v] = this.seite(i); return Math.max(this.p[i][2] + this.R + 12, (heightAt(x + u * this.B, z + v * this.B) + heightAt(x - u * this.B, z - v * this.B)) / 2 + 8); })()); }
  // Steckt der Punkt im Eis? pad = halbe Breite des Flugzeugs
  hit(p, pad = 3) {
    const i = this.nah(p.x, p.z); if (!this.drin(i) || this.d > this.B) return false; const r = Math.hypot(this.d, p.y - this.p[i][2]); return r > this.R - pad && p.y < this.decke(i) + 2;
  }
  // Kamera in der Röhre halten
  halt(c, r = this.R - 2) { const i = this.nah(c.x, c.z); if (!this.drin(i) || this.d > this.B || c.y > this.decke(i)) return; const q = this.p[i], d = Math.hypot(c.x - q[0], c.y - q[2], c.z - q[1]); if (d > r) { const k = r / d; c.x = q[0] + (c.x - q[0]) * k; c.y = q[2] + (c.y - q[2]) * k; c.z = q[1] + (c.z - q[1]) * k; } }
}
export const HOEHLE = MAP.hoehle ? new Hoehle(MAP.hoehle) : null;
