// Neon City: Hochhäuser dicht an dicht, dazwischen eine freie Schneise für das Rennen
import * as THREE from 'three';
import { MAP } from './maps/index.js';
import { part, box, cyl } from './props.js';
import { hochhaus } from './japan.js';
const NEON = [0xff3f9a, 0x1fd0ff, 0xffd23c, 0x8d6bff, 0x2cf2a0, 0xff6a3c], flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
export function megacity(T, p) {
  const R = T.r, W = MAP.weg, F = MAP.frei, n = W.length, G = new Map(), key = (x, z) => Math.floor(x / 60) * 1000 + Math.floor(z / 60), seite = (i) => { const a = W[Math.max(0, i - 2)], b = W[Math.min(n - 1, i + 2)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [x / l, z / l]; };
  W.forEach((q, i) => { const k = key(q[0], q[1]); if (!G.has(k)) G.set(k, []); G.get(k).push(i); });
  const abstand = (x, z) => { let d = 1e9; for (const u of [-60, 0, 60]) for (const v of [-60, 0, 60]) for (const i of G.get(key(x + u, z + v)) || []) d = Math.min(d, Math.hypot(W[i][0] - x, W[i][1] - z)); return d; };
  const steht = [], frei = (x, z, w, d, ry, pad) => { const c = Math.cos(ry), s = Math.sin(ry); if (Math.hypot(x, z) > p.r - 30) return false; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const u = (a * w) / 2, v = (b * d) / 2; if (abstand(x + u * c + v * s, z - u * s + v * c) < F + pad) return false; } const r = Math.hypot(w, d) / 2; return !steht.some((q) => Math.hypot(q[0] - x, q[1] - z) < (q[2] + r) * 0.82); };
  const fertig = () => { T.finish(p); T.far = []; T.near = []; T.road = []; T.neon = []; };
  // Boden: heller Beton, dunkle Rennstrasse mit leuchtenden Rändern
  T.put(T.road, [part(new THREE.CircleGeometry(p.r - 12, 72).rotateX(-Math.PI / 2), 0x4a5058, 0, 0.1)], 0, 0);
  for (let i = 0; i < n - 1; i++) { const [x, z] = W[i]; if (Math.hypot(x, z) > p.r - 20) continue; const [tx, tz] = seite(i), ry = Math.atan2(tx, tz); T.put(T.road, [part(flat(F * 1.7, 11.5), 0x23272e, 0, 0.16)], x, z, ry); if (i % 2) T.put(T.road, [part(flat(0.7, 6), 0xf4f1e6, 0, 0.26)], x, z, ry); for (const s of [-1, 1]) T.put(T.neon, [part(box(0.5, 0.7, 10.6), s > 0 ? 0xff3f9a : 0x1fd0ff, s * (F * 0.85), 0.4)], x, z, ry); }
  fertig();
  // Türme links und rechts der Strecke
  for (let i = 4; i < n - 4; i += 4) for (const s of [-1, 1]) {
    const [tx, tz] = seite(i), w = 32 + R() * 8, d = 26 + R() * 12, off = F + d / 2 + 2 + R() * 5, x = W[i][0] - tz * off * s, z = W[i][1] + tx * off * s, ry = Math.atan2(-tz, tx); if (!frei(x, z, w, d, ry, 0.5)) continue;
    const h = W[i][2] + 25 + R() ** 1.6 * 150; hochhaus(T, x, z, w, d, h, ry); steht.push([x, z, Math.hypot(w, d) / 2]);
    if (R() < 0.45) { const c = NEON[(i + (s > 0 ? 3 : 0)) % 6]; T.put(T.neon, [part(box(w + 1.2, 0.8, d + 1.2), c, 0, h * 0.72), part(box(w + 1.2, 0.8, d + 1.2), c, 0, h * 0.72 + 3)], x, z, ry); } // Leuchtband
    if (R() < 0.2) { const c = NEON[(R() * 6) | 0], b = 13 + R() * 8; T.put(T.neon, [part(box(w * 0.7, b, 0.8), c, 0, W[i][2] + 4, -s * (d / 2 + 0.9)), part(box(w * 0.5, b * 0.16, 1), 0xffffff, 0, W[i][2] + 4 + b * 0.18, -s * (d / 2 + 0.9)), part(box(w * 0.36, b * 0.1, 1), 0xffffff, 0, W[i][2] + 4 - b * 0.16, -s * (d / 2 + 0.9))], x, z, ry); } // Werbetafel zur Strecke
  }
  fertig();
  // Der Rest der Stadt: einfache Türme im Raster
  const K = 64, m = Math.floor(p.r / K); let k = 0;
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const w = 26 + R() * 14, d = 26 + R() * 14, x = i * K, z = j * K; if (!frei(x, z, w, d, 0, 5)) continue; const c = 1 - Math.hypot(x, z) / p.r, h = 18 + (R() * 0.6 + 0.25) * 190 * (0.25 + c), g = [0x35506b, 0x2c4459, 0x46647c, 0x50596b, 0x3d4757][(R() * 5) | 0]; steht.push([x, z, Math.hypot(w, d) / 2]);
    const L = [part(box(w, h, d), g, 0, h / 2)]; for (let y = 12; y < h - 4; y += 13) L.push(part(box(w + 0.5, 1, d + 0.5), 0xc9d2d8, 0, y)); if (R() < 0.5) L.push(part(box(w * 0.6, h * 0.18, d * 0.6), g, 0, h * 1.09), part(cyl(0.2, 0.5, 16, 5), 0xd6d9db, 0, h * 1.18 + 8)); T.put(T.far, L, x, z); if (R() < 0.4) T.put(T.neon, [part(box(w + 0.9, 0.9, d + 0.9), NEON[(R() * 6) | 0], 0, h + 0.3)], x, z);
    for (let q = 0; q < Math.min(34, h / 4); q++) { const side = R() < 0.5, e = R() < 0.5 ? 1 : -1, X = side ? (R() - 0.5) * w * 0.85 : e * (w / 2 + 0.05), Z = side ? e * (d / 2 + 0.05) : (R() - 0.5) * d * 0.85; T.win.push([x + X, p.y + 4 + R() * (h - 8), z + Z, (side ? (e > 0 ? 0 : Math.PI) : (e * Math.PI) / 2), 1.4 + R() * 2.6, 1.7]); }
    T.block(x, z, w + 1, d + 1, h, 0); if (++k % 110 === 0) fertig();
  }
  fertig();
  // Brücken quer über die Strecke: drunter durch
  for (const [b, f] of MAP.bruecken.entries()) { const i = Math.round(f * (n - 1)), [x, z, y] = W[i], [tx, tz] = seite(i), ry = Math.atan2(-tz, tx), L = F * 2 + 26, h = y - p.y + 23; T.put(T.far, [part(box(9, 7, L), 0xcfd8dc, 0, h + 3.5), part(box(9.4, 3, L - 2), 0x2f4d63, 0, h + 3.6)], x, z, ry); T.put(T.neon, [part(box(9.6, 0.9, L), NEON[b], 0, h + 0.2), part(box(9.6, 0.9, L), NEON[b], 0, h + 7)], x, z, ry); T.solid(x, z, 4.5, L / 2, p.y + h - 0.5, p.y + h + 7.5, ry); }
}
