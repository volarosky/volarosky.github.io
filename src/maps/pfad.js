const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Punkte [x, z, Höhe] zu einer weichen Linie mit festen Abständen machen
export function pfad(P, step = 10) {
  const n = P.length, g = (k) => P[Math.max(0, Math.min(n - 1, k))], out = [[...P[0]]]; let acc = 0, last = P[0];
  for (let i = 0; i < n - 1; i++) { const m = Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1])); for (let k = 1; k <= m; k++) { const q = [0, 1, 2].map((e) => cr(g(i - 1)[e], g(i)[e], g(i + 1)[e], g(i + 2)[e], k / m)); acc += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; if (acc >= step) { acc -= step; out.push(q); } } }
  return out;
}
// Enge Kurven etwas öffnen: n Runden Mittelwert mit den Nachbarn in 40 m
export function glatt(l, n, w = 4) { for (let k = 0; k < n; k++) { const o = l.map((p) => [p[0], p[1]]); for (let i = w; i < l.length - w; i++) for (const e of [0, 1]) l[i][e] = (o[i - w][e] + 2 * o[i][e] + o[i + w][e]) / 4; } return l; }
