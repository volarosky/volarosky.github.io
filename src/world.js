import { clamp, lerp, smooth, DEG } from './util.js';
import { noise, fbm, ridged } from './noise.js';
import { MAP } from './maps/index.js';

export const SIZE = 10240, HALF = SIZE / 2, STEP = 10, N = SIZE / STEP + 1;

// Alles, was eine Karte ausmacht, steht in maps/. Hier wird daraus die Landschaft gerechnet.
export const AIRPORTS = MAP.airports.map((a) => { const r = a.h * DEG; return { ...a, dx: Math.sin(r), dz: -Math.cos(r) }; });
export const VOLCANO = MAP.volcano || { x: 1e7, z: 1e7, rim: 230, floor: 395 }; // ohne Vulkan: unendlich weit weg
export const SNOW = MAP.snow, LAKES = MAP.lakes, PLACES = MAP.places.map((p) => ({ ...p }));

function segDist(p, x, z) {
  let best = 1e9;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], bx = p[i + 1][0] - ax, bz = p[i + 1][1] - az;
    const t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1), dx = x - ax - bx * t, dz = z - az - bz * t;
    const d = dx * dx + dz * dz; if (d < best) best = d;
  }
  return Math.sqrt(best);
}
export const placeAt = (x, z, pad = 0) => { for (const p of PLACES) if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + pad) ** 2) return p; return null; };
const amBerg = (x, z) => { let m = 0; for (const b of MAP.buttes) m = Math.max(m, 1 - smooth(b[2] + 40, b[2] + 190, Math.hypot(x - b[0], z - b[1]))); return m; }; // rund um Tafelberge liegt Wüste
export const dryness = (x, z) => !MAP.desert ? 0 : MAP.dry ? Math.max(1 - smooth(MAP.dry[0], MAP.dry[1], x + 300 * noise(x / 900, z / 900)), x > MAP.dry[0] ? amBerg(x, z) : 0) : smooth(700, 1900, x + 260 * noise(x / 900, z / 900)) * (1 - smooth(300, 1100, z));

// Abstand zur Bahn in Bahn-Koordinaten (längs, quer)
export const along = (a, x, z) => (x - a.x) * a.dx + (z - a.z) * a.dz;
export const aside = (a, x, z) => (x - a.x) * -a.dz + (z - a.z) * a.dx;

// Felswand in drei Stufen, t = 0 unten, 1 oben
const wand = (t) => 0.5 * smooth(0, 0.34, t) + 0.18 * smooth(0.45, 0.62, t) + 0.32 * smooth(0.74, 1, t);
// ---------- Schluchten: Abstand zur Mittellinie, über ein Raster schnell gefunden ----------
const KC = 80, KN = SIZE / KC, schlucht = new Map();
(MAP.schluchten || []).forEach((c) => { const R = c.w + c.W + 30; for (let i = 0; i < c.p.length - 1; i++) { const a = c.p[i], b = c.p[i + 1]; for (let u = Math.floor((Math.min(a[0], b[0]) - R + HALF) / KC); u <= Math.floor((Math.max(a[0], b[0]) + R + HALF) / KC); u++) for (let v = Math.floor((Math.min(a[1], b[1]) - R + HALF) / KC); v <= Math.floor((Math.max(a[1], b[1]) + R + HALF) / KC); v++) { const k = u * KN + v; let m = schlucht.get(k); if (!m) schlucht.set(k, (m = new Map())); if (!m.has(c)) m.set(c, []); m.get(c).push([a, b]); } } });
// kleinste Stelle in der Wand: 0 = am Boden, 1 = oben auf dem Plateau
export function inCanyon(x, z, fn) {
  if (!schlucht.size) return 1; const m = schlucht.get(Math.floor((x + HALF) / KC) * KN + Math.floor((z + HALF) / KC)); if (!m) return 1; let low = 1;
  for (const [c, l] of m) { let d = 1e9; for (const s of l) d = Math.min(d, segDist(s, x, z)); const t = (d + (4 + c.w * 0.12) * noise(x / 75, z / 75) + 3 * noise(x / 27, z / 27) - c.w) / c.W; if (t < 1) { low = Math.min(low, Math.max(0, t)); fn?.(c, Math.max(0, t)); } } return low;
}
export function rawHeight(x, z) {
  const wx = x + 190 * noise(x / 1300, z / 1300 + 7), wz = z + 190 * noise(x / 1300 + 40, z / 1300);
  let land = 0; const rn = noise(x / 2300 + 3, z / 2300);
  for (const l of MAP.land) land = Math.max(land, 1 - smooth(0.8, 1.05, Math.hypot((wx - l.x) * l.sx, wz - l.z) / (l.r + (l.rand ?? l.r * 0.12) * rn)));
  const B = MAP.base || [44, 62, 14]; let h = B[0] + B[1] * fbm(wx / 1500, wz / 1500, 3) + B[2] * fbm(x / 330, z / 330, 3);

  for (const g of MAP.ranges) { const mm = 1 - smooth(150, g.w, segDist(g.p, wx, wz));
  if (mm > 0) h += g.k * mm * (60 + 250 * mm + 640 * Math.pow(Math.max(0, ridged(wx / 900, wz / 900, 5)), 1.25)); }

  if (MAP.fuji) { // grosser, gleichmässiger Kegel mit Rinnen und flachem Krater
    const F = MAP.fuji, dx = x - F.x, dz = z - F.z, d = Math.hypot(dx, dz);
    if (d < F.r) { const c = (q) => F.h * (1 - q / F.r) ** 2, a = Math.atan2(dz, dx), rin = noise(Math.cos(a) * 4.5 + 9, Math.sin(a) * 4.5) * 34 * smooth(120, 500, d) * (1 - smooth(900, 1700, d)); h = h * smooth(300, F.r, d) + c(Math.max(d, 125)) + rin + 10 * noise(x / 90, z / 90) * smooth(60, 300, d) * (1 - smooth(900, 1600, d)) - 85 * (1 - smooth(20, 118, d)); }
  }
  if (MAP.western) { // Plateau mit Felskante zur Prärie, dazu einzelne Tafelberge
    const W = MAP.western, k = 45 * noise(x / 170, z / 170) + 14 * noise(x / 50, z / 50), e = Math.min(W.rand + 260 * noise(z / 800 + 3, x / 2600) - x, W.sued + 230 * noise(x / 800, 7 + z / 2600) - z) + k, top = W.hoch + 12 * fbm(x / 500, z / 500, 3) + 44 * smooth(0.3, 0.42, noise(x / 700 + 20, z / 700)) * smooth(250, 420, e);
    h = lerp(h, top, wand(clamp(e / 150, 0, 1)) ); h += 26 * smooth(-190, 0, e) * (1 - smooth(0, 60, e));
    for (const [bx, bz, br, bh] of MAP.buttes) { const dx = x - bx, dz = z - bz; if (Math.abs(dx) > br + 330 || Math.abs(dz) > br + 330) continue; const d = Math.hypot(dx, dz) + br * 0.22 * noise(x / 150 + 4, z / 150) + 12 * noise(x / 42, z / 42); h += 42 * (1 - smooth(br * 0.8, br + 210, d)) ** 1.6 + (bh - 42) * wand(clamp((br - d) / (br * 0.5), 0, 1)); }
  }
  const dry = MAP.western ? 0 : dryness(x, z);
  if (dry > 0) {
    const m = noise(wx / 720 + 9, wz / 720 - 4) + 0.18 * noise(x / 160, z / 160);
    h += dry * (45 + 115 * smooth(0.02, 0.12, m) + 105 * smooth(0.4, 0.48, m));
  }
  const vd = Math.hypot(wx - VOLCANO.x, wz - VOLCANO.z) * 0.35 + Math.hypot(x - VOLCANO.x, z - VOLCANO.z) * 0.65;
  if (vd < 2400) {
    const V = VOLCANO, rimH = 900 * Math.exp(-V.rim / 600);
    const cone = vd > V.rim ? 900 * Math.exp(-vd / 600) * (1 + 0.1 * ridged(x / 260, z / 260, 3)) - 18 : rimH - (rimH - V.floor) * Math.pow(1 - (vd / V.rim) ** 2, 0.8);
    h = h * smooth(300, 1300, vd) + cone;
  }
  h = lerp(-55, h, land);
  if (land < 1 && h < 0) h = Math.max(h, -55);

  // Wasserläufe: Canyon mit hohen Wänden, Fjord durch die Berge, Fluss zum Meer
  for (const p of MAP.canyons) { const cd = segDist(p, x, z) + 16 * noise(x / 120, z / 120);
  if (cd < 620) { h += 70 * (1 - smooth(150, 600, cd)) * land; h = lerp(-9, h, smooth(64, 128, cd)); } }
  inCanyon(x, z, (c, t) => { h = Math.min(h, lerp(c.f + 3 * noise(x / 60, z / 60), h, wand(t))); });
  for (const { p, w } of MAP.fjords) { const fd = segDist(p, x, z) + 34 * noise(x / 260, z / 260);
  if (fd < w + 20) h = Math.min(h, lerp(-26, h, smooth(95, w, fd))); }
  for (const p of MAP.rivers) { const rd = segDist(p, x, z) + 12 * noise(x / 150, z / 150);
  if (rd < 190) h = Math.min(h, lerp(-5, h, smooth(20, 170, rd))); }
  for (const l of LAKES) {
    const dx = (x - l.x) * l.sx, dz = z - l.z; if (Math.abs(dx) > l.r * 1.9 || Math.abs(dz) > l.r * 1.9) continue;
    const ld = Math.hypot(dx, dz) + l.r * 0.2 * noise(x / (l.r * 0.62) + 5, z / (l.r * 0.62)) + 14 * noise(x / 90, z / 90); if (ld < l.r * 1.5) h = lerp(-24, h, smooth(l.r * 0.62, l.r * 1.5, ld));
  }
  if (MAP.islet) { const id = Math.hypot(x - MAP.islet.x, (z - MAP.islet.z) * 1.3) + 18 * noise(x / 60, z / 60); if (id < 150) h = Math.max(h, 24 - id * 0.4); } // Insel im grossen See
  return h;
}

// Landebahnen: Anflugschneise freiräumen, dann Boden einebnen.
function applyAirports(x, z, h) {
  for (const a of AIRPORTS) {
    const l = along(a, x, z), s = Math.abs(aside(a, x, z)), end = Math.abs(l) - a.len / 2;
    if (end > 1700 || s > 900) continue;
    if (end > 0) {
      const cap = a.y - 4 + Math.max(0, end - 70) * 0.055 + Math.max(0, s - 60 - end * 0.14) * 0.9;
      if (h > cap) h = cap + (h - cap) * 0.06;
    }
    const ex = Math.max(0, end - 70), ey = Math.max(0, s - 92), d = Math.hypot(ex, ey);
    const edge = a.fall * (1 + 0.35 * noise(x / 110, z / 110));
    if (d < edge) h = lerp(a.y, h, smooth(0, edge, d));
  }
  return h;
}
const base = (x, z) => applyAirports(x, z, rawHeight(x, z));
for (const p of PLACES) { let s = 0, n = 0; for (let k = 0; k < 8; k++) for (const q of [0, 0.5, 0.9]) { s += base(p.x + Math.cos(k * 0.785) * p.r * q, p.z + Math.sin(k * 0.785) * p.r * q); n++; } p.y ??= Math.max(12, s / n); }
function ground(x, z) {
  let h = base(x, z);
  for (const p of PLACES) { const dx = x - p.x, dz = z - p.z, f = p.r * 0.95; if (Math.abs(dx) > p.r + f || Math.abs(dz) > p.r + f) continue; const d = Math.hypot(dx, dz); if (d < p.r + f) h = lerp(p.y, h, smooth(p.r + 8, p.r + f, d)); }
  return h;
}

// ---------- Strassen und Waldwege: alle 10 m ein Punkt mit eigener, sanfter Höhe ----------
export const ROADS = []; const CELL = 40, NB = SIZE / CELL, bucket = new Map();
const nodeAt = (q) => {
  if (Array.isArray(q)) return q; if (q.endsWith('@')) { const a = AIRPORTS.find((o) => o.id === q.slice(0, -1)), l = -30, s = a.wid / 2 + 64; return [a.x + a.dx * l - a.dz * s, a.z + a.dz * l + a.dx * s]; }
  const p = PLACES.find((o) => o.name === q.slice(0, -1)), e = (p.r - 14) * (q.endsWith('+') ? 1 : -1); return [p.x + e * Math.cos(p.h * DEG), p.z - e * Math.sin(p.h * DEG)];
};
export function roadNear(x, z) { // nächste Strasse im Umkreis von 45 m
  if (!bucket.size) return null; const l = bucket.get(Math.floor((x + HALF) / CELL) * NB + Math.floor((z + HALF) / CELL)); if (!l) return null; let best = null, bd = 45 * 45;
  for (const [r, i] of l) { const a = r.l[i], b = r.l[i + 1], ux = b.x - a.x, uz = b.z - a.z, t = clamp(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), 0, 1), dx = x - a.x - ux * t, dz = z - a.z - uz * t, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = { d: 0, y: a.y + (b.y - a.y) * t, r, air: a.air && b.air }; } }
  if (best) best.d = Math.sqrt(bd); return best;
}
export const onRoad = (x, z, pad) => { const q = roadNear(x, z); return !!q && q.d < q.r.w / 2 + pad; };
export function fullHeight(x, z) {
  const h = ground(x, z), q = roadNear(x, z); if (!q || q.air || (schlucht.size && inCanyon(x, z) < 1) || nearAirport(x, z, 92)) return h; const w = q.r.w / 2, weg = q.r.weg;
  return lerp(q.y - 0.15, h, weg ? smooth(w + 6, w + 26, q.d) : smooth(w + 7, w + 32, q.d));
}
for (const R of MAP.roads || []) {
  const P = R.p.map(nodeAt), n = P.length, g = (k) => P[clamp(k, 0, n - 1)], fine = [], l = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 60; k++) fine.push([0, 1].map((q) => cr(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], k / 60))); fine.push(P[n - 1]);
  let acc = 1e9; fine.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - fine[i - 1][0], p[1] - fine[i - 1][1]); if (acc >= 10 || i === fine.length - 1) { acc = 0; l.push({ x: p[0], z: p[1] }); } });
  for (const p of l) { p.g = fullHeight(p.x, p.z); p.y = p.g < 2.5 ? 12 : p.g; p.tief = inCanyon(p.x, p.z) < 1 && p.g < 400; p.fix = nearAirport(p.x, p.z, 95) || placeAt(p.x, p.z, 8); } const last = l.length - 1; // über Wasser: Brücke
  for (let i = 0; i < l.length; i++) if (l[i].tief) { let j = i; while (j < l.length - 1 && l[j].tief) j++; const a = l[Math.max(0, i - 1)].y, b = l[j].y, n = j - i + 1; if (a > 60 || b > 60) for (let k = i; k < j; k++) l[k].y = a + ((b - a) * (k - i + 1)) / n; i = j; } // Schlucht: gerade darüber
  for (let k = 0; k < (R.rail ? 900 : R.weg ? 40 : 140); k++) { const y = l.map((p) => p.y); for (let i = 1; i < last; i++) if (!l[i].fix) l[i].y = Math.max(l[i].g < 2.5 ? 9 : 2.6, (y[i - 1] + 2 * y[i] + y[i + 1]) / 4); }
  for (const p of l) p.air = R.weg ? p.g < 1 : p.y - p.g > 7;
  const road = { w: R.w, weg: !!R.weg, rail: !!R.rail, l }; ROADS.push(road);
  for (let i = 0; i < last; i++) { const a = l[i], b = l[i + 1]; for (let cx = Math.floor((Math.min(a.x, b.x) - 46 + HALF) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + 46 + HALF) / CELL); cx++) for (let cz = Math.floor((Math.min(a.z, b.z) - 46 + HALF) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + 46 + HALF) / CELL); cz++) { const k = cx * NB + cz; if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push([road, i]); } }
}

export const H = new Float32Array(N * N);
export function buildRows(from, to) { for (let j = from; j < to; j++) for (let i = 0; i < N; i++) H[j * N + i] = fullHeight(i * STEP - HALF, j * STEP - HALF); if (to >= N) ridges(); }
// Sägezähne auf schmalen Graten glätten: nur Punkte, die weit über ihre Nachbarn ragen
function ridges() {
  for (let n = 0; n < 3; n++) { const A = H.slice(); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, h = A[k]; if (h < 25) continue; const m = (A[k - 1] + A[k + 1] + A[k - N] + A[k + N]) * 0.17 + (A[k - N - 1] + A[k - N + 1] + A[k + N - 1] + A[k + N + 1]) * 0.08, d = h - m; if (d > 5 && !runwayAt(i * STEP - HALF, j * STEP - HALF, 100) && !placeAt(i * STEP - HALF, j * STEP - HALF, 20) && !roadNear(i * STEP - HALF, j * STEP - HALF)) H[k] = h - d * 0.75 * Math.min(1, (d - 5) / 6); } }
}

// Gleiche Dreiecke wie das feinste Gelände-Mesh: was man sieht, ist auch das, worauf man landet.
export function heightAt(x, z) {
  const fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
  if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return -55;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
  const a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function slopeAt(x, z, e = 8) { return Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); }

export function runwayAt(x, z, pad = 0) {
  for (const a of AIRPORTS) if (Math.abs(along(a, x, z)) <= a.len / 2 + pad && Math.abs(aside(a, x, z)) <= a.wid / 2 + pad) return a;
  return null;
}
export function nearAirport(x, z, pad) {
  for (const a of AIRPORTS) if (Math.abs(along(a, x, z)) < a.len / 2 + pad && Math.abs(aside(a, x, z)) < a.wid / 2 + pad) return a;
  return null;
}

const C = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255].map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const PAL = { sand: C(0xeed9a2), bed: C(0x9fb58a), grass: C(0x7db54a), grass2: C(0x4f9440), lush: C(0x3a7d3c), alp: C(0x93a85a), rock: C(0x8b8178), rock2: C(0x6d6761), snow: C(0xf6fbff), red: C(0xd98a52), red2: C(0xb9603a), red3: C(0xe8b27a), ash: C(0x4d4548), ash2: C(0x352f35), pink: C(0xf3a9c4), rot: C(0xd9793f), fuji: C(0x6b5f66), fuji2: C(0x54495a) };
for (const k in MAP.colors || {}) PAL[k] = C(MAP.colors[k]);
const mix = (o, c, t) => { o[0] += (c[0] - o[0]) * t; o[1] += (c[1] - o[1]) * t; o[2] += (c[2] - o[2]) * t; };
// Welcher Baum wächst hier? Kirsche, Ahorn oder der normale Wald
export const bloom = (x, z) => noise(x / 640 + 80, z / 640) + 0.25 * noise(x / 170, z / 170);
export const treeAt = (x, z, h, r) => { const b = bloom(x, z) + (r - 0.5) * 0.3; return h < 330 && b > 0.12 ? 'kirsche' : h < 420 && b < -0.22 ? 'ahorn' : h > MAP.pine + 60 * noise(x / 300, z / 300) ? 'pine' : 'leaf'; };
export const forest = (x, z) => fbm(x / 620 + 50, z / 620, 3) + (MAP.wald || 0);
// Farbe einer Dreiecksfläche aus Höhe, Steilheit (ny) und Region
// soft = weiche Übergänge für die schöne Grafik; o[3] ist dann der Wüsten-Anteil, Gesteinsschichten zeichnet der Shader
export function colorAt(o, x, z, h, ny, soft) {
  const n = noise(x / 480, z / 480) * 0.7 + noise(x / 130, z / 130) * 0.3, f = forest(x, z);
  o[0] = PAL.grass[0]; o[1] = PAL.grass[1]; o[2] = PAL.grass[2];
  mix(o, PAL.grass2, smooth(-0.7, 0.7, n) * 0.75); mix(o, PAL.lush, smooth(0.02, 0.22, f) * 0.75);
  if (MAP.blossom) { const b = bloom(x, z), w = smooth(0.0, 0.2, f) * smooth(6, 16, h) * (1 - smooth(300, 400, h)); mix(o, PAL.pink, 0.6 * w * smooth(0.1, 0.4, b)); mix(o, PAL.rot, 0.45 * w * smooth(-0.2, -0.5, b)); }
  mix(o, PAL.alp, smooth(230, 400, h));
  mix(o, PAL.rock, 1 - smooth(0.7, 0.84, ny)); mix(o, PAL.rock2, 1 - smooth(0.45, 0.66, ny));
  const dry = dryness(x, z);
  if (dry > 0.01) {
    const band = (Math.sin(h * 0.16 + n * 1.5) + 1) / 2, c = [...PAL.red3];
    mix(c, PAL.red, smooth(-0.4, 0.4, n) * 0.6); if (soft) mix(c, PAL.red2, 0.55 * smooth(0.95, 0.75, ny)); else if (ny < 0.9) { mix(c, PAL.red2, 0.45 + 0.5 * Math.round(band)); }
    mix(o, c, dry);
  }
  const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z), va = 1 - smooth(520, 1050, vd + 160 * n);
  if (va > 0) { mix(o, PAL.ash, va); mix(o, PAL.ash2, va * smooth(-0.2, 0.4, noise(x / 90, z / 90))); }
  if (MAP.fuji) { const fd = Math.hypot(x - MAP.fuji.x, z - MAP.fuji.z); if (fd < 1300) { const k = smooth(380, 560, h + 60 * n) * (1 - smooth(1000, 1250, fd)); mix(o, PAL.fuji, k); mix(o, PAL.fuji2, k * smooth(-0.2, 0.5, n)); } }
  const sn = smooth(SNOW[0], SNOW[1], h + 70 * n) * smooth(SNOW[2] ?? 0.5, SNOW[3] ?? 0.72, ny) * (1 - va) * (1 - dry);
  mix(o, PAL.snow, sn);
  if (h < 9) { mix(o, PAL.sand, 1 - smooth(4, 9, h + 2 * n)); if (h < -1) mix(o, PAL.bed, smooth(1, 14, -h)); }
  const ap = nearAirport(x, z, 85); if (ap && Math.abs(h - ap.y) < 2 && ap.ground !== 'fels') mix(o, ap.ground === 'sand' ? PAL.red3 : PAL.grass, 0.6);
  if (soft) { o[3] = dry; return o; }
  const j = 1 + 0.045 * (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 + 1) % 1 - 0.5) * 2;
  o[0] *= j; o[1] *= j; o[2] *= j;
  return o;
}
