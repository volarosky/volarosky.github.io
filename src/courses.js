import { heightAt } from './world.js';
import { MAP } from './maps/index.js';
export const COURSES = MAP.courses;
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function buildRings() {
  const out = [];
  COURSES.forEach((c, ci) => {
    const P = c.pts, n = P.length, at = (u) => {
      const s = c.closed ? n : n - 1, f = u * s, i = Math.min(Math.floor(f), s - 1), t = f - i;
      const g = (k) => P[c.closed ? (k + n) % n : Math.max(0, Math.min(n - 1, k))];
      const v = [0, 1, 2].map((q) => cr(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], t));
      if (P[0][3] === 'g') v[2] += Math.max(0, heightAt(v[0], v[1]));
      return { x: v[0], y: v[2], z: v[1] };
    };
    const ring = [];
    // gleichmässige Abstände: erst fein abtasten, dann nach Bogenlänge verteilen
    const S = 400, pts = [...Array(S + 1).keys()].map((k) => at(k / S)), L = [0];
    for (let k = 1; k <= S; k++) L.push(L[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
    for (let k = 0; k < c.n; k++) {
      const want = (L[S] * k) / (c.closed ? c.n : c.n - 1); let q = L.findIndex((v) => v >= want - 1e-6); q = Math.max(0, Math.min(S, q));
      const p = pts[q], a = pts[Math.max(0, q - 6)], b = pts[Math.min(S, q + 6)];
      const d = [b.x - a.x, c.steep ? b.y - a.y : 0, b.z - a.z], m = Math.hypot(...d);
      // Boden unter dem ganzen Ring: nie im Hang stecken
      let gr = 0; for (let w = -1; w <= 1; w += 0.25) gr = Math.max(gr, heightAt(p.x + (d[2] / m) * c.r * w, p.z - (d[0] / m) * c.r * w));
      ring.push({ course: ci, i: k, x: p.x, y: Math.max(p.y, gr + c.r + 5), z: p.z, nx: d[0] / m, ny: d[1] / m, nz: d[2] / m, r: c.r, gold: k === c.goldAt });
    }
    // Gelände zwischen zwei Ringen: den tieferen Ring anheben, bis die direkte Linie frei ist
    for (let pass = 0; pass < 60; pass++) for (let k = c.closed ? 0 : 1; k < ring.length; k++) {
      const a = ring[(k + ring.length - 1) % ring.length], b = ring[k]; let need = 0;
      for (let q = 0.05; q < 1; q += 0.05) for (const w of c.wide ? [-45, 0, 45] : [0]) need = Math.max(need, heightAt(a.x + (b.x - a.x) * q + b.nz * w, a.z + (b.z - a.z) * q - b.nx * w) + 45 - (a.y + (b.y - a.y) * q));
      if (need > 0 && !c.steep) { const lo = a.y < b.y ? a : b; lo.y += Math.min(need, 15); }
    }
    out.push(ring);
  });
  return out;
}
