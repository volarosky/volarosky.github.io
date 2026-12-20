import { rng } from './util.js';
// 2D-Simplex-Noise mit festem Seed: die Insel sieht bei jedem Start gleich aus.
const F = 0.5 * (Math.sqrt(3) - 1), G = (3 - Math.sqrt(3)) / 6;
const perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256);
{
  const r = rng(20261219), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = (i / 256) * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
}
export function noise(x, y) {
  const s = (x + y) * F, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G;
  const x0 = x - i + t, y0 = y - j + t, a = x0 > y0 ? 1 : 0, b = 1 - a;
  const x1 = x0 - a + G, y1 = y0 - b + G, x2 = x0 - 1 + 2 * G, y2 = y0 - 1 + 2 * G, ii = i & 255, jj = j & 255;
  let n = 0, q, g;
  q = 0.5 - x0 * x0 - y0 * y0; if (q > 0) { g = perm[ii + perm[jj]]; q *= q; n += q * q * (gx[g] * x0 + gy[g] * y0); }
  q = 0.5 - x1 * x1 - y1 * y1; if (q > 0) { g = perm[ii + a + perm[jj + b]]; q *= q; n += q * q * (gx[g] * x1 + gy[g] * y1); }
  q = 0.5 - x2 * x2 - y2 * y2; if (q > 0) { g = perm[ii + 1 + perm[jj + 1]]; q *= q; n += q * q * (gx[g] * x2 + gy[g] * y2); }
  return n * 99;
}
export function fbm(x, y, o) { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; }
export function ridged(x, y, o) { let s = 0, a = 0.55, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y)); n *= n * w; w = Math.min(1, n * 1.8); s += a * n; x = x * 2.07 + 31.3; y = y * 2.07 + 11.9; a *= 0.48; } return s; }
