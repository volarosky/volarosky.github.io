// Modus «Rennen»: feste Strecken, immer mit dem F-16. Jeder Ring zählt und ist zugleich der Checkpoint
import { heightAt } from './world.js';
import { MAP } from './maps/index.js';
import western from './maps/western.js';
import { pfad, glatt } from './maps/pfad.js';
import { HOEHLE } from './hoehle.js';
// pts: [x, z, Höhe], mit 'g' = Höhe über dem Boden. gap = Abstand der Ringe, r = Radius, min = so hoch bleibt die Linie über dem Boden
// med = Zeiten in Sekunden für Gold, Silber, Bronze. h = Uhrzeit
// Rio Grande von der Küste bis zum Abzweig, dann durch den Cowboy-Pass hinaus in die Prärie
const [rio, pass] = western.schluchten.map((c) => c.p), duenn = (l, n) => l.filter((_, i) => i % n === 0), schlucht = [...duenn(rio.filter(([x]) => x < -1480), 6).map(([x, z]) => [x, z, 38]), ...duenn([...pass].reverse().filter(([x]) => x > -1210), 5).map(([x, z]) => [x, z, 60]), [950, -1620, 70], [1500, -1650, 100]];
export const RACES = [
  { id: 'canyon', km: 7.9, ringe: 25, glatt: 4, ohne: [16], map: 'western', name: 'Canyon-Jagd', stufe: 1, text: 'Durch den Rio Grande und den Cowboy-Pass', h: 16.5, gap: 300, r: 25, med: [50, 58, 73], min: 24, pts: schlucht },
  { id: 'kueste', km: 8.8, ringe: 27, map: 'japan', name: 'Torii-Küste', stufe: 1, text: 'Knapp über dem Meer durch Tore und Felsen', h: 18.6, gap: 320, r: 22, med: [54, 64, 80], min: 24, pts: [[-1050, 3230, 36], [-440, 2800, 26], [-250, 2240, 24], [20, 1870, 30], [450, 1800, 36], [950, 1900, 34], [1550, 1930, 30], [2060, 2100, 28], [2270, 2450, 26], [2020, 2900, 26], [1500, 3120, 26], [1140, 2930, 28], [1030, 2560, 28], [1150, 2230, 28], [1450, 2160, 28], [1750, 2500, 26], [1900, 2900, 26], [1880, 3400, 30], [1700, 3800, 36]] },
  { id: 'vulkan', km: 9.6, ringe: 33, map: 'insel', name: 'Vulkan-Sturz', stufe: 2, text: 'Rund um den Berg und dann mitten in den Krater', h: 19.2, gap: 290, r: 16, med: [60, 71, 90], min: 26, pts: [[3950, 1600, 40, 'g'], [3400, 1480, 40, 'g'], [2850, 1180, 240], [2250, 1020, 290], [1650, 1230, 350], [1280, 1760, 410], [1300, 2400, 470], [1700, 2880, 540], [2270, 3010, 610], [2720, 2820, 660], [2810, 2430, 690], [2520, 2190, 655], [2170, 2140, 572], [1830, 2090, 640], [1480, 1960, 560], [1120, 1780, 430], [760, 1500, 290], [380, 1100, 150], [100, 700, 60], [0, 400, 45]] },
  { id: 'stadt', km: 8.9, ringe: 34, ohne: [28], map: 'neo', name: 'Megacity', stufe: 2, text: 'Nachts zwischen den Hochhäusern durch', h: 22.6, gap: 250, r: 18, med: [56, 66, 85], min: 22 },
  { id: 'eis', km: 8.2, ringe: 35, map: 'eis', name: 'Eishöhle', stufe: 2, text: 'Tief im Gletscher, vorbei an Säulen aus Eis', h: 8.4, gap: 230, r: 13, med: [52, 62, 80], min: 20, saeulen: 3, tausch: [10] },
];
export const STUFE = ['', 'Mittelschwer', 'Sehr schwer'];
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Linie der Strecke: alle 10 m ein Punkt, weich über das Gelände gelegt
export function linie(def) {
  const P = def.pts ? def.pts.map(([x, z, y, g]) => [x, z, g ? y + Math.max(0, heightAt(x, z)) : y]) : MAP.weg, l = def.pts ? pfad(P) : P.map((p) => [...p]);
  if (def.glatt) glatt(l, def.glatt);
  const low = l.map(([x, z], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], [tx, , tz] = norm(b[0] - a[0], 0, b[1] - a[1]); let m = 0; for (const s of [-1, 0, 1]) m = Math.max(m, heightAt(x - tz * s * (def.r + 2), z + tx * s * (def.r + 2))); return m + def.min; });
  for (let k = 0; k < 130; k++) { const y = l.map((p) => p[2]); for (let i = 0; i < l.length; i++) l[i][2] = Math.max(low[i], (y[Math.max(0, i - 1)] + 2 * y[i] + y[Math.min(l.length - 1, i + 1)]) / 4); } return l;
}
export function rennRinge(def, l = linie(def)) {
  const n = Math.round(((l.length - 1) * 10 - 340) / def.gap), out = [];
  for (let k = 0; k <= n; k++) {
    const i = Math.min(l.length - 3, 32 + Math.round((k * ((l.length - 1) - 34)) / n)), [x, z, y] = l[i], a = l[i - 2], b = l[i + 2], [nx, ny, nz] = norm(b[0] - a[0], b[2] - a[2], b[1] - a[1]), L = Math.hypot(nx, nz), r = { i: k, at: i, x, y, z, nx, ny, nz, r: def.r };
    // In der Höhle steht bei jedem dritten Ring eine Eissäule: der Ring rückt auf die freie Seite
    if (def.saeulen && k % def.saeulen === 1 && HOEHLE.drin(i, 8)) { const s = ((k / def.saeulen) & 1 ? 1 : -1) * (def.tausch?.includes(k) ? -1 : 1); r.saeule = { x: x + (nz / L) * 11 * s, z: z - (nx / L) * 11 * s }; r.x -= (nz / L) * 11 * s; r.z += (nx / L) * 11 * s; }
    out.push(r);
  }
  return out.filter((r) => !def.ohne?.includes(r.i)).map((r, i) => Object.assign(r, { i })); // ohne = Ringe, die in einer zu engen Kurve stünden
}
const SCHARF = 0.4;
// Freie Bahn von a nach b ([x, z, y])? Mit Platz für die Flügel, gegen Boden, Eis und Gebäude
export function frei(a, b, bau) {
  const dx = b[0] - a[0], dz = b[1] - a[1], dy = b[2] - a[2], L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 5), p = { x: 0, y: 0, z: 0 }, nah = bau.filter((c) => Math.abs(c.x - (a[0] + b[0]) / 2) < L / 2 + c.R + 10 && Math.abs(c.z - (a[1] + b[1]) / 2) < L / 2 + c.R + 10);
  for (let i = 0; i <= n; i++) for (const s of [0, -4, 4, -8, 8]) {
    p.x = a[0] + (dx * i) / n - (dz / L) * s; p.z = a[1] + (dz * i) / n + (dx / L) * s; p.y = a[2] + (dy * i) / n; if (p.y - 9 < heightAt(p.x, p.z) || HOEHLE?.hit(p, 2)) return false;
    for (const c of nah) { const x = p.x - c.x, z = p.z - c.z; if (Math.abs(x * c.c + z * c.s) < c.w && Math.abs(-x * c.s + z * c.c) < c.d && p.y > c.y0 - 3 && p.y < c.y1 + 3) return false; }
  } return true;
}
// Neustart vor Ring k: ein Stück hinter dem letzten Ring, Nase zum nächsten. Ist eine Wand im Weg, dann so weit nach vorn, wie man sieht
export function einstieg(l, rs, k, bau = []) {
  const r = rs[k - 1], n = rs[k], v = [l[0][0], l[0][1], l[0][2]], aus = (a, b, direkt) => ({ x: a[0], z: a[1], y: a[2], kurs: Math.atan2(b[0] - a[0], a[1] - b[1]), steig: Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1])), direkt }); if (!r) return aus(v, l[4], false);
  const ab = [11, 9, 7, 5, 3].map((d) => l[Math.max(0, r.at - d)]), ziel = [n.x, n.z, n.y], um = (w) => Math.atan2(Math.sin(w), Math.cos(w)), dreh = (a, e, m) => { const t = l[Math.min(l.length - 1, l.indexOf(a) + 6)]; e.kurs += um(Math.atan2(t[0] - a[0], a[1] - t[1]) - e.kurs) * m; return e; };
  for (const a of ab) if (frei(a, ziel, bau)) { // kommt nach dem Ring eine scharfe Kurve, zeigt die Nase etwas mehr der Strecke entlang, sonst verpasst man gleich den übernächsten
    const e = aus(a, ziel, true); return Math.abs(um(Math.atan2(n.nx, -n.nz) - e.kurs)) > SCHARF ? dreh(a, e, 0.5) : e;
  }
  for (const a of ab) for (let j = n.at - 1; j > r.at + 3; j--) if (frei(a, l[j], bau)) return dreh(a, aus(a, l[j], false), 1);
  return aus([r.x, r.z, r.y], l[Math.min(l.length - 1, r.at + 6)], false);
}
