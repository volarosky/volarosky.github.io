import * as THREE from 'three';
import { part, M, box, cyl, cone, ico } from './props.js';

// Bauten für die Japan-Karte. T = Towns: T.put(Liste, Teile, u, v, Drehung, Grösse) setzt sie in den Ort.
const RED = 0xc8402f, DARK = 0x343b44, WOOD = 0x5b4030, PAPER = 0xf3ead2;
// Geschwungenes Dach: breiter flacher Rand, steiler Kern, First
export const dach = (w, d, h, c) => { const f = (a, b, hh, y) => part(new THREE.CylinderGeometry(a, b, hh, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT1_2 * w, 1, Math.SQRT1_2 * d), c, 0, y + hh / 2); return [f(0.78, 1.28, h * 0.32, 0), f(0.3, 0.8, h * 0.68, h * 0.32), part(box(w * 0.36, h * 0.12, 0.5), 0x23282e, 0, h * 1.02), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => part(box(0.3, 0.5, 0.3), 0x23282e, s * w * 0.62, h * 0.07, q * d * 0.62)))]; };
export const torii = (w, h, t = 1) => [...[-1, 1].flatMap((s) => [part(cyl(0.55 * t, 0.75 * t, h + 8, 10), RED, s * w * 0.5, h / 2 - 4, 0, 0, 0, s * 0.035), part(cyl(0.95 * t, 1 * t, 1.2 * t, 10), 0x2b2b2e, s * w * 0.515, 0.5, 0)]), part(box(w * 1.22, 0.9 * t, 0.8 * t), RED, 0, h * 0.78), part(box(w * 1.38, 1.1 * t, 1.1 * t), RED, 0, h), part(box(w * 1.46, 0.7 * t, 1.5 * t), 0x2b2b2e, 0, h + 0.85 * t), ...[-1, 1].map((s) => part(box(w * 0.16, 0.7 * t, 1.5 * t), 0x2b2b2e, s * w * 0.79, h + 1.15 * t, 0, 0, 0, s * 0.16)), part(box(1.4 * t, h * 0.2, 0.6 * t), 0x2b2b2e, 0, h * 0.89)];
export function pagode(T, u, v, n = 5, s = 1) {
  const g = [part(box(15, 1.4, 15), 0xb8b2a6, 0, 0.5)]; let y = 1.2; for (let i = 0; i < n; i++) { const w = 9.5 - i * 1.05; g.push(part(box(w, 4, w), i % 2 ? 0xe9dfc8 : PAPER, 0, y + 2), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => part(box(0.5, 4, 0.5), RED, (a * w) / 2, y + 2, (b * w) / 2))), part(box(w + 1.6, 0.5, w + 1.6), RED, 0, y + 3.7)); for (const q of dach(w * 1.3, w * 1.3, 2.2, DARK)) g.push(q.translate(0, y + 4, 0)); y += 5.1; }
  g.push(part(cyl(0.16, 0.22, 7, 6), 0xd8b24a, 0, y + 4), ...[1, 2, 3, 4].map((k) => part(cyl(0.8 - k * 0.1, 0.8 - k * 0.1, 0.22, 10), 0xd8b24a, 0, y + 2 + k * 0.9))); T.put(T.far, g, u, v, 0, s); T.block(u, v, 12 * s, 12 * s, (y + 7) * s, 0); T.done.push([u, v, 11 * s]);
}
export function schrein(T, u, v, ry) {
  T.put(T.far, [part(box(18, 1.4, 13), 0xb8b2a6, 0, 0.5), part(box(14, 4.6, 9), PAPER, 0, 3.4), ...[-6.8, -2.3, 2.3, 6.8].flatMap((x) => [-4.4, 4.4].map((z) => part(box(0.55, 4.8, 0.55), RED, x, 3.5, z))), ...dach(16, 12, 5, DARK).map((q) => q.translate(0, 5.6, 0)), part(box(5, 0.7, 2.6), 0xb8b2a6, 0, 0.2, 7.4)], u, v, ry); T.block(u, v, 17, 12, 11, ry); T.done.push([u, v, 13]);
}
// Holzhaus mit geschwungenem Ziegeldach, Papierfenstern und Veranda
export function holzhaus(T, u, v, ry) {
  const R = T.r, w = 9 + R() * 3, d = 7.5 + R() * 1.5, two = R() > 0.6, c = T.pick([0xf0e7d3, 0xe6d9bd, 0x8b6a4c, 0x6f5540, 0xf5efe2]), k = T.pick([0x343b44, 0x3f4a55, 0x2f3d4c, 0x57493d]), F = [part(box(w + 1.6, 0.6, d + 1.6), 0x8a8378, 0, 0.1), part(box(w, 3.4, d), c, 0, 2), ...dach(w * 1.06, d * 1.1, two ? 1.7 : 3.2, k).map((q) => q.translate(0, 3.6, 0))], N = [part(box(w * 0.92, 0.25, 1.5), 0x7c5636, 0, 0.55, d / 2 + 0.7)];
  if (two) F.push(part(box(w * 0.66, 2.9, d * 0.66), c, 0, 5.6), ...dach(w * 0.72, d * 0.76, 2.6, k).map((q) => q.translate(0, 6.9, 0)));
  for (const x of [-1, 0, 1]) N.push(part(box(w * 0.26, 2.2, 0.14), PAPER, x * w * 0.3, 1.9, d / 2 + 0.04), ...[-1, 1].map((s) => part(box(0.12, 2.3, 0.2), WOOD, x * w * 0.3 + s * w * 0.13, 1.9, d / 2 + 0.06)), part(box(w * 0.26, 0.1, 0.2), WOOD, x * w * 0.3, 2.1, d / 2 + 0.06)); for (const s of [-1, 1]) N.push(part(box(0.16, 1.5, 2.4), PAPER, s * (w / 2 + 0.03), 2.2, 0), part(box(0.2, 0.1, 2.4), WOOD, s * (w / 2 + 0.04), 2.2, 0));
  if (R() < 0.4) N.push(part(ico(0.42, 1).scale(1, 1.25, 1), 0xe5484d, w * 0.36, 2.9, d / 2 + 1.1));
  const co = Math.cos(ry), si = Math.sin(ry); for (const x of [-1, 1]) if (R() < 0.6) { const X = x * w * 0.3, Z = d / 2 + 0.1, [a, b] = T.w(u + X * co + Z * si, v - X * si + Z * co); T.win.push([a, T.p.y + 1.9, b, ry + T.A, (w * 0.24) / 1.55, 1.35]); }
  T.put(T.far, F, u, v, ry); T.put(T.near, N, u, v, ry); T.block(u, v, w + 1.5, d + 1.5, two ? 10 : 7.2, ry);
}
export function reisfeld(T, u, v, w, d, i) { // Terrassen mit Wasser und jungen Pflanzen
  const g = [], n = 3, tee = i % 3 === 2; for (let a = 0; a < n; a++) { const W = w / n - 1, x = (a + 0.5) * (w / n) - w / 2, y = 0.35 + a * 0.25; g.push(part(box(W + 1, 0.9, d), 0x8a7a4e, x, y - 0.35), part(box(W, 0.12, d - 1.2), tee ? 0x6f9f45 : 0x7fb9c4, x, y + 0.1)); for (let q = 0; q < 6; q++) g.push(part(box(tee ? W / 8 : 0.35, tee ? 1 : 0.5, d - 2.5), tee ? 0x4f8a3a : 0x86c04e, x - W / 2 + ((q + 0.5) * W) / 6, y + 0.35)); } T.put(T.far, g, u, v);
}
const bar = (a, b, t, c) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Object3D(); o.position.copy(A).lerp(B, 0.5); o.lookAt(B); o.updateMatrix(); const g = part(box(t, t, A.distanceTo(B)), c); g.applyMatrix4(o.matrix); return g; };
function funkturm(T, u, v, H = 215) { // rot-weisser Gitterturm mit zwei Aussichtsdecks
  const g = [], W = (y) => 21 * (1 - y / H) ** 1.7 + 1.6, n = 12; for (let i = 0; i < n; i++) { const y0 = (i / n) * H * 0.86, y1 = ((i + 1) / n) * H * 0.86, a = W(y0), b = W(y1), c = i % 3 === 2 ? 0xf7f3ec : 0xe2502f, t = 2.1 - i * 0.12; const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; P.forEach(([x, z], k) => { const [p, q] = P[(k + 1) % 4]; g.push(bar([x * a, y0, z * a], [x * b, y1, z * b], t, c), bar([x * b, y1, z * b], [p * b, y1, q * b], t * 0.6, c)); if (i) g.push(bar([x * a, y0, z * a], [p * b, y1, q * b], t * 0.45, c), bar([p * a, y0, q * a], [x * b, y1, z * b], t * 0.45, c)); }); }
  const d1 = H * 0.43, d2 = H * 0.7; g.push(part(box(W(d1) * 2 + 7, 7, W(d1) * 2 + 7), 0xf7f3ec, 0, d1), part(box(W(d1) * 2 + 7.4, 2.6, W(d1) * 2 + 7.4), 0x36566b, 0, d1 + 0.6), part(cyl(6, 5, 5, 12), 0xf7f3ec, 0, d2), part(cyl(6.1, 6.1, 1.8, 12), 0x36566b, 0, d2 + 0.6), part(cyl(0.5, 1.3, H * 0.2, 8), 0xe2502f, 0, H * 0.94)); T.put(T.far, g, u, v); T.block(u, v, 34, 34, H * 0.25, 0); T.block(u, v, 18, 18, H * 0.55, 0); T.block(u, v, 8, 8, H, 0); T.done.push([u, v, 24]);
  for (const a of [0, 1, 2, 3]) { const [x, z] = T.w(u + Math.sin(a * 1.571) * (W(d1) + 3.8), v + Math.cos(a * 1.571) * (W(d1) + 3.8)); T.win.push([x, T.p.y + d1 + 0.6, z, a * 1.571 + T.A, 11, 1.5]); }
}
const NEON = [0xff4fa0, 0x27d3ff, 0xffd23c, 0x8d6bff, 0x35f0a0, 0xff6a3c];
// Hochhaus in fünf Bauarten. Alle paar Stockwerke ein helles Band, nachts leuchten Fenster
export function hochhaus(T, u, v, w, d, h, ry) {
  const R = T.r, art = Math.floor(R() * 5), glas = T.pick([0x4d7f9c, 0x3c6478, 0x5c93a8, 0x2f4d63, 0x6aa3b0, 0x7a8ea0]), hell = T.pick([0xf2f4f5, 0xdfe5e8, 0xcfd8dc, 0xf5ece0]), F = [], st = 6.4; let top = h;
  const slab = (W, D, y0, y1, a = 0, x = 0, z = 0) => { F.push(part(box(W, y1 - y0, D), glas, x, (y0 + y1) / 2, z, 0, a)); for (let y = y0 + st; y < y1 - 1; y += st) F.push(part(box(W + 0.5, 1.1, D + 0.5), hell, x, y, z, 0, a)); F.push(part(box(W + 0.7, 1.3, D + 0.7), hell, x, y1, z, 0, a)); };
  if (art === 0) { slab(w, d, 0, h); for (const s of [-1, 1]) F.push(part(box(1.2, h + 4, d * 0.5), hell, s * (w / 2 + 0.4), h / 2, 0)); }
  else if (art === 1) { slab(w, d, 0, h * 0.5); slab(w * 0.76, d * 0.76, h * 0.5, h * 0.8); slab(w * 0.5, d * 0.5, h * 0.8, h); F.push(part(cyl(0.2, 0.6, h * 0.16, 6), hell, 0, h * 1.08)); top = h * 1.1; }
  else if (art === 2) { const r = Math.min(w, d) / 2; F.push(part(cyl(r, r, h, 20), glas, 0, h / 2)); for (let y = st; y < h; y += st) F.push(part(cyl(r + 0.35, r + 0.35, 1, 20), hell, 0, y)); F.push(part(cyl(r * 0.6, r, 4, 20), hell, 0, h + 2)); }
  else if (art === 3) { const n = Math.ceil(h / 9), W = Math.min(w, d) * 0.8; for (let i = 0; i < n; i++) { const a = i * 0.075; F.push(part(box(W, h / n - 1, W), glas, 0, ((i + 0.5) * h) / n, 0, 0, a), part(box(W + 1, 1.1, W + 1), hell, 0, ((i + 1) * h) / n - 0.4, 0, 0, a)); } }
  else { slab(w * 0.36, d, 0, h, 0, -w * 0.32); slab(w * 0.36, d, 0, h * 0.84, 0, w * 0.32); F.push(part(box(w * 0.4, 5, d * 0.5), hell, 0, h * 0.62), part(box(w * 0.4, 5, d * 0.5), hell, 0, h * 0.36)); }
  if (art === 0 || art === 4) F.push(part(box(w * 0.22, 3.4, d * 0.3), 0x8f979c, art ? -w * 0.32 : 0, h + 2)); if (h > 95 && art === 0) F.push(part(cyl(4.6, 4.6, 0.5, 16), 0x5b6267, w * 0.2, h + 1.2, d * 0.18), part(cyl(3.4, 3.4, 0.56, 16), 0xf4f1e6, w * 0.2, h + 1.2, d * 0.18));
  T.put(T.far, F, u, v, ry); T.put(T.near, [part(box(w + 1.6, 0.4, d + 1.6), 0xf4efe4, 0, 4.6), part(box(w * 0.8, 3.2, d + 0.5), 0x9fdcf0, 0, 2.2)], u, v, ry);
  if (R() < 0.75) { const c = T.pick(NEON), s = R() < 0.5 ? 1 : -1, H = Math.min(26, h * 0.4), q = []; q.push(part(box(0.5, H, 2.6), c, s * (w * 0.5 + 0.9), 7 + H / 2, d * 0.3)); for (let i = 0; i < H / 3.4 - 1; i++) q.push(part(box(0.62, 1.6, 1.5), 0xffffff, s * (w * 0.5 + 0.9), 9 + i * 3.4, d * 0.3)); if (R() < 0.45) q.push(part(box(w * 0.7, 5, 0.5), T.pick(NEON), 0, 11, d * 0.5 + 0.6), part(box(w * 0.5, 1, 0.62), 0xffffff, 0, 11.8, d * 0.5 + 0.6), part(box(w * 0.36, 0.7, 0.62), 0xffffff, 0, 10, d * 0.5 + 0.6)); T.put(T.neon, q, u, v, ry); }
  if (art !== 2 && art !== 3) { const co = Math.cos(ry), si = Math.sin(ry), n = Math.round(h / 1.7); for (let i = 0; i < n; i++) { const f = Math.floor(R() * 4), y = 4 + (Math.floor((R() * h * (art === 1 ? 0.45 : 0.8)) / st) + 0.5) * st, side = f < 2, e = f % 2 ? 1 : -1, X = side ? (R() - 0.5) * w * 0.8 : e * (w / 2 + 0.05), Z = side ? e * (d / 2 + 0.05) : (R() - 0.5) * d * 0.8; if (art === 4 && side && Math.abs(X) < w * 0.16) continue; const [a, b] = T.w(u + X * co + Z * si, v - X * si + Z * co), q = (side ? (e > 0 ? 0 : Math.PI) : (e * Math.PI) / 2) + ry + T.A; T.win.push([a, T.p.y + y, b, q, 1.3 + R() * 2, 2]); } }
  T.block(u, v, w + 1, d + 1, top, ry);
}
// Moderne Grossstadt: Strassenraster, Türme, Parks mit Kirschbäumen, Hochbahn am Rand
export function metro(T, p) {
  const R = T.r, r = p.r, K = 60, n = Math.floor((r - 20) / K), gross = r > 270;
  for (let k = -n; k <= n; k++) { const e = Math.sqrt(r * r - (k * K) ** 2) - 14, w = k ? 9 : 12; T.street(-e, k * K, e, k * K, w, k ? 1 : 2); T.street(k * K, -e, k * K, e, w, 0); }
  let turm = false; for (let i = -n - 1; i <= n; i++) for (let j = -n - 1; j <= n; j++) {
    const u = (i + 0.5) * K, v = (j + 0.5) * K, c = Math.hypot(u, v); if (c > r - 46) { if (c < r - 24) for (let q = 0; q < 5; q++) T.tree(u + (R() - 0.5) * 34, v + (R() - 0.5) * 34, 0.6 + R() * 0.3); continue; }
    if (!turm && i === (gross ? 1 : 0) && j === -1) { turm = true; T.put(T.road, [part(box(48, 0.1, 48), 0xcdbf9f, 0, 0.1)], u, v); funkturm(T, u, v, gross ? 215 : 165); continue; }
    const z = 1 - c / r; T.put(T.road, [part(box(49, 0.08, 49), 0xb9b4aa, 0, 0.08)], u, v);
    if (R() < 0.15) { T.put(T.road, [part(box(45, 0.12, 45), 0x7db54a, 0, 0.12)], u, v); for (let q = 0; q < 12; q++) T.tree(u + (R() - 0.5) * 40, v + (R() - 0.5) * 40, 0.6 + R() * 0.35); T.put(T.far, torii(7, 7, 0.6), u, v, R() * 3); continue; }
    if (R() < 0.3 + z * 0.35) { hochhaus(T, u, v, 27 + R() * 10, 24 + R() * 10, (gross ? 48 : 40) + z * (gross ? 150 : 100) * (0.6 + R() * 0.6), 0); for (const a of [-1, 1]) T.tree(u + a * 21.5, v + 21.5, 0.5); }
    else for (const a of [-1, 1]) for (const b of [-1, 1]) hochhaus(T, u + a * 12.4, v + b * 12.4, 16 + R() * 4, 16 + R() * 4, 16 + z * 60 * (0.4 + R() * 0.8), 0);
  }
  for (let k = -n; k <= n; k += 1) { const e = Math.sqrt(r * r - (k * K) ** 2) - 20; for (let q = -e; q < e; q += 30) { if (Math.abs(((q % K) + K) % K) < 8) continue; T.put(T.near, [part(cyl(0.1, 0.14, 6.5, 6), 0x39464f, 0, 3.2), part(box(2.2, 0.2, 0.4), 0x39464f, 0, 6.4)], q, k * K + 6.4); const [x, z] = T.w(q, k * K + 6.4); T.win.push([x, p.y + 6.2, z, 0, 0.9, 0.2, 0.3]); } }
  T.cars.push({ p, A: T.A, e: r - 24, n: gross ? 14 : 10 });
  // Hochbahn: Ring auf Stützen, darauf ein weisser Schnellzug
  const rr = r - 6, y = 13, g = [], N = 60; for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, x = Math.cos(a) * rr, z = Math.sin(a) * rr; g.push(part(box(3.4, 1, (6.2832 * rr) / N + 0.6), 0xd6d9db, x, y, z, 0, -a), ...[-1.6, 1.6].map((s) => part(box(0.2, 0.8, (6.2832 * rr) / N + 0.5), 0x0072fe, x + Math.cos(a) * s, y + 0.8, z + Math.sin(a) * s, 0, -a))); if (i % 2) g.push(part(cyl(0.8, 1, y + 3, 8), 0xb7b2a6, x, y / 2 - 1.6, z)); } T.put(T.far, g, 0, 0);
  const zug = M([part(box(2.7, 2.9, 13), 0xfafbfc, 0, 1.9), part(box(2.76, 0.9, 11.6), 0x24323c, 0, 2.4), part(box(2.78, 0.35, 13), 0x0072fe, 0, 1.2)]), im = new THREE.InstancedMesh(zug, T.mat, 12), o = new THREE.Object3D(); im.frustumCulled = false; im.castShadow = true; T.scene.add(im);
  T.anim.push((t) => { for (let k = 0; k < 12; k++) { const a = (t * 24) / rr + (k % 6) * (13.6 / rr) + (k > 5 ? Math.PI : 0), [x, z] = T.w(Math.cos(a) * rr, Math.sin(a) * rr); o.position.set(x, p.y + y + 0.4, z); o.rotation.y = -a + T.A; o.updateMatrix(); im.setMatrixAt(k, o.matrix); } im.instanceMatrix.needsUpdate = true; });
  T.pier(p);
}
