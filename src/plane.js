import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp } from './util.js';

// „Möwe“: eigenes Design. Knick-Flügel wie eine Möwe, Pausbacken-Motorhaube, zwei Seitenflossen, offenes Cockpit mit Pico.
export const LIVERIES = {
  gruen: { label: 'Green', a: 0x1fb457, b: 0x0b5a35 }, blau: { label: 'Blue', a: 0x0072fe, b: 0x0a3a80 }, gelb: { label: 'Yellow', a: 0xfacc15, b: 0x7a5c00 },
  orange: { label: 'Orange', a: 0xff6a2b, b: 0x8c2f12 }, lila: { label: 'Purple', a: 0x8b5cf6, b: 0x43279a },
};
const CREAM = 0xfff3dc, DARK = 0x23292e;

// Wie fein gebaut wird: 0 einfach, 1 normal, 2 episch
export const DET = { v: 0 };
// Weiche Kurve durch Stützpunkte, ohne Überschwingen (monotone kubische Interpolation)
function curve(X, Y) {
  const n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (i, u) => { const h = X[i + 1] - X[i], a = u * u, b = a * u; return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + u) * h * m[i] + (3 * a - 2 * b) * Y[i + 1] + (b - a) * h * m[i + 1]; };
}
function fine(S) {
  if (S.length < 3 || S.some((r, i) => i && r[0] - S[i - 1][0] < 0.02)) return S; const k = 2 + DET.v * 2, X = S.map((r) => r[0]), F = [1, 2, 3, 4].map((c) => curve(X, S.map((r) => r[c] ?? 2))), out = [S[0]];
  for (let i = 0; i < S.length - 1; i++) for (let j = 1; j <= k; j++) out.push(j === k ? S[i + 1] : [X[i] + ((X[i + 1] - X[i]) * j) / k, ...F.map((f) => f(i, j / k))]); return out;
}
// Körper aus Querschnitten: s = [z, Mitte y, halbe Breite, halbe Höhe, Eckigkeit]
export function loft(S, seg = 28) {
  if (DET.v) { S = fine(S); seg = Math.round(seg * (1 + DET.v * 0.6)); }
  const p = [], ix = [];
  for (const [z, y, w, h, e = 2] of S) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 2 / e; p.push(Math.sign(c) * Math.abs(c) ** q * w, y + Math.sign(s) * Math.abs(s) ** q * h, z); }
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + ((i + 1) % seg); ix.push(a, b, a + seg, b, b + seg, a + seg); }
  for (const [k, f] of [[0, 1], [S.length - 1, 0]]) { const c = p.length / 3; p.push(0, S[k][1], S[k][0]); for (let i = 0; i < seg; i++) { const a = k * seg + i, b = k * seg + ((i + 1) % seg); f ? ix.push(c, b, a) : ix.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Flügel aus Profilen: s = [x, y, z der Vorderkante, Tiefe, Dicke]
const PROF = [[0, 0], [0.03, 0.42], [0.12, 0.8], [0.3, 1], [0.55, 0.78], [0.8, 0.36], [1, 0.04], [1, -0.04], [0.75, -0.2], [0.4, -0.42], [0.12, -0.42], [0.03, -0.26]];
const FINE = (() => { const half = (P) => { const f = curve(P.map((q) => Math.sqrt(q[0])), P.map((q) => q[1])), X = P.map((q) => Math.sqrt(q[0])), o = []; for (let k = 0; k <= 15; k++) { const s = Math.min(0.99999, k / 15); let i = 0; while (X[i + 1] <= s) i++; o.push([s * s, f(i, (s - X[i]) / (X[i + 1] - X[i]))]); } return o; }; return [...half(PROF.slice(0, 7)), ...half([PROF[0], ...PROF.slice(7).reverse()]).slice(1).reverse()]; })();
export function wing(S, side = 1) {
  const PROF_ = DET.v ? FINE : PROF, p = [], ix = [], n = PROF_.length;
  for (const [x, y, z, c, t] of S) for (const [u, v] of PROF_) p.push(x * side, y + v * t * 0.5, z + u * c);
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); side > 0 ? ix.push(a, b, a + n, b, b + n, a + n) : ix.push(a, a + n, b, b, a + n, b + n); }
  for (const k of [0, S.length - 1]) for (let i = 1; i < n - 1; i++) { const a = k * n; (k === 0) === (side > 0) ? ix.push(a, a + i + 1, a + i) : ix.push(a, a + i, a + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const flat = (g) => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (n !== 'position' && n !== 'normal') k.deleteAttribute(n); return k; };
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => flat(g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class Plane {
  constructor(id = 'moewe') {
    this.s = { p: 0, r: 0, y: 0, rpm: 0, sq: 0, sqv: 0 }; this.root = new THREE.Group(); const std = (color, r, m = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m });
    const M = (this.m = { body: std(CREAM, 0.32), a: std(0x1fb457, 0.3), b: std(0x0b5a35, 0.4), dark: std(DARK, 0.6), metal: std(0xc9d0d4, 0.28, 0.85), yel: std(0xffc93c, 0.35), tire: std(0x1b1d1f, 0.9), glass: new THREE.MeshStandardMaterial({ color: 0xbfeaff, roughness: 0.06, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), scarf: new THREE.MeshStandardMaterial({ color: 0xff4f3a, roughness: 0.8, side: THREE.DoubleSide }) });
    const add = (mat, list, parent = this.root) => { const me = new THREE.Mesh(mergeGeometries(list.map(flat)), mat); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
    this.add = add; this.build(id);
  }
  build() {
    const M = this.m, add = this.add;
    // Rumpf: oben creme, unten und Haube in Akzentfarbe
    const F = [[-3.25, 0, 0.9, 0.88, 2.2], [-2.7, 0.02, 0.97, 0.98, 2.3], [-1.9, 0.02, 0.96, 1.02, 2.4], [-0.9, 0, 0.9, 1, 2.5], [0.2, 0.02, 0.8, 0.9, 2.5], [1.4, 0.1, 0.6, 0.7, 2.4], [2.7, 0.24, 0.38, 0.46, 2.2], [3.9, 0.38, 0.2, 0.26, 2], [4.55, 0.46, 0.06, 0.09, 2]];
    add(M.body, [loft(F)]);
    add(M.b, [loft(F.map(([z, y, w, h, e]) => [z, y - h * 0.16, w * 1.012, h * 0.87, e])).translate(0, -0.06, 0)]); // dunkler Bauch
    add(M.a, [loft([[-3.95, -0.02, 0.62, 0.62], [-4.05, -0.02, 0.74, 0.74], [-3.9, -0.02, 0.95, 0.95], [-3.4, 0, 1.07, 1.07], [-2.95, 0, 1.06, 1.06], [-2.8, 0, 0.98, 0.98]])]);
    add(M.a, [loft(F.slice(1).map(([z, y, w, h]) => [z, y + h * 0.16, w * 1.025, 0.02 + h * 0.07, 5]), 32)]); // Zierstreifen
    add(M.dark, [at(new THREE.CylinderGeometry(0.64, 0.64, 0.1, 28), 0, -0.02, -3.97, Math.PI / 2)]);
    const cyl = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; cyl.push(at(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 8), Math.cos(a) * 0.44, Math.sin(a) * 0.44 - 0.02, -4.02, 0, 0, a + Math.PI / 2)); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cyl.push(at(new THREE.CylinderGeometry(0.075, 0.095, 0.6, 8), s * (1 - i * 0.03), -0.34 - i * 0.24, -2.55 + i * 0.12, 1.25, 0, s * 0.25));
    add(M.metal, cyl);
    // Möwen-Flügel: erst hoch, dann flach auslaufend, hochgezogene Spitzen
    const W = [[0.45, -0.28, -1.95, 2.55, 0.5], [1.3, 0.1, -1.95, 2.35, 0.44], [2.15, 0.46, -1.85, 2.12, 0.36], [3.4, 0.56, -1.62, 1.8, 0.28], [4.7, 0.68, -1.3, 1.42, 0.2]];
    const T = [[4.7, 0.68, -1.3, 1.42, 0.2], [5.3, 0.79, -1.06, 1.1, 0.15], [5.7, 1.05, -0.78, 0.8, 0.11], [5.86, 1.5, -0.45, 0.48, 0.07]];
    const G = [[3.02, 0.535, -1.69, 1.92, 0.31], [3.4, 0.565, -1.62, 1.82, 0.3]];
    add(M.body, [wing(W), wing(W, -1)]); add(M.a, [wing(T), wing(T, -1), wing(G), wing(G, -1)]);
    // Leitwerk: Höhenflosse mit zwei runden Seitenflossen
    const E = [[0.1, 0.52, 3.0, 1.15, 0.16], [1.1, 0.58, 3.15, 0.95, 0.13], [1.95, 0.62, 3.32, 0.75, 0.1]]; add(M.body, [wing(E), wing(E, -1)]);
    const fin = (s) => { const g = wing([[-0.42, 0, 0.28, 0.5, 0.06], [-0.15, 0, 0.02, 0.95, 0.11], [0.35, 0, 0, 1.08, 0.12], [0.85, 0, 0.18, 0.9, 0.1], [1.2, 0, 0.52, 0.48, 0.06]]); g.rotateZ(Math.PI / 2 - s * 0.12); return at(g, s * 1.95, 0.62, 3.1); };
    add(M.a, [fin(1), fin(-1)]);
    // bewegliche Ruder
    const hinge = (x, y, z, w, d, mat, rz = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = rz; const me = add(mat, [box(w, 0.07, d).translate(0, 0, d / 2)], g); me.receiveShadow = false; this.root.add(g); return g; };
    this.ailR = hinge(3.95, 0.6, 0.12, 1.35, 0.42, M.a, 0.09); this.ailL = hinge(-3.95, 0.6, 0.12, 1.35, 0.42, M.a, -0.09);
    this.elev = hinge(0, 0.56, 4.06, 3.5, 0.4, M.a); this.rud = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 1.95, 1.0, 4.1); add(M.b, [box(0.07, 1.0, 0.36).translate(0, 0, 0.18)], g); this.root.add(g); return g; });
    // Fahrwerk mit Radschuhen, federt beim Aufsetzen
    this.gear = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 1.75, -0.02, -1.5); add(M.body, [at(box(0.16, 0.85, 0.34), 0, -0.42, 0)], g); add(M.a, [loft([[-0.62, -0.98, 0.1, 0.1], [-0.42, -0.98, 0.24, 0.27], [0, -0.96, 0.27, 0.32], [0.6, -0.9, 0.17, 0.2], [1.05, -0.85, 0.03, 0.04]], 16)], g); add(M.tire, [at(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 18), 0, -1.09, -0.02, 0, 0, Math.PI / 2)], g); this.root.add(g); return g; });
    add(M.tire, [at(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), 0, 0.02, 4.0, 0, 0, Math.PI / 2)]); add(M.metal, [at(box(0.07, 0.4, 0.07), 0, 0.2, 3.95, 0.3)]);
    // Cockpit
    add(M.dark, [loft([[-0.75, 0.86, 0.1, 0.1], [-0.6, 0.88, 0.52, 0.2], [0.3, 0.84, 0.56, 0.2], [0.62, 0.82, 0.1, 0.1]])]); add(M.a, [loft([[0.5, 0.72, 0.5, 0.4], [0.95, 0.74, 0.4, 0.42], [1.8, 0.6, 0.22, 0.3], [2.8, 0.5, 0.05, 0.1]])]);
    const ws = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 10, Math.PI * 1.08, Math.PI * 0.84, 0.35, 1.0).scale(1, 0.95, 0.9), M.glass); ws.position.set(0, 0.82, -0.42); this.root.add(ws);
    this.pilot = this.pico(); this.pilot.position.set(0, 1.36, 0.02); this.root.add(this.pilot);
    // Schal, flattert im Fahrtwind
    this.scarf = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.9, 1, 12).rotateX(Math.PI / 2).translate(0, 0, 0.95), M.scarf); this.scarf.position.set(0.12, 1.12, 0.25); this.root.add(this.scarf); this.sb = this.scarf.geometry.attributes.position.array.slice();
    // Propeller
    this.prop = new THREE.Group(); this.prop.position.set(0, -0.02, -4.12); this.root.add(this.prop); add(M.yel, [loft([[-0.62, 0, 0.03, 0.03], [-0.5, 0, 0.16, 0.16], [-0.25, 0, 0.28, 0.28], [0.06, 0, 0.33, 0.33]], 20)], this.prop);
    this.blades = add(M.dark, [0, 1, 2].map((i) => at(box(0.22, 1.55, 0.05).translate(0, 0.8, 0), 0, 0, -0.18, 0, 0, (i * Math.PI * 2) / 3)), this.prop); add(M.yel, [0, 1, 2].map((i) => at(box(0.225, 0.2, 0.06).translate(0, 1.5, 0), 0, 0, -0.18, 0, 0, (i * Math.PI * 2) / 3)), this.blades);
    this.disc = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.6, 40), new THREE.MeshBasicMaterial({ color: 0xe9eef0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); this.disc.position.z = -4.3; this.root.add(this.disc);
    this.tips = [new THREE.Vector3(5.86, 1.5, 0), new THREE.Vector3(-5.86, 1.5, 0)];
  }
  // Pico, der Papageitaucher: schwarzer Kopf, weisses Gesicht, bunter Schnabel, gelbe Fliegerbrille
  pico() {
    const g = new THREE.Group(), st = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness }), black = st(0x14181d), white = st(0xf6f4ee), org = st(0xff6a2b, 0.45), blue = st(0x33456b, 0.45), yel = this.m.yel;
    const b = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; }, ball = (r, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 24, 16).scale(x, y, z);
    b(ball(0.34, 1, 1.02, 0.98), black, 0, 0.06, 0); b(ball(0.36, 1, 0.95, 0.8), black, 0, -0.42, 0.06); b(ball(0.3, 0.95, 0.95, 0.7), white, 0, -0.44, -0.08); // Kopf, Rumpf, Bauch
    for (const s of [-1, 1]) { b(ball(0.2, 0.75, 1.05, 0.95), white, s * 0.165, 0.03, -0.155); b(ball(0.2, 0.4, 1, 0.75), black, s * 0.35, -0.42, 0.02, 0.5, 0, s * 0.35); } // Backen, Flügel
    const bill = (z0, z1, h0, h1, w0, w1) => loft([[z1, -0.03 - (h0 - h1) * 0.35, w1, h1], [z0, -0.03, w0, h0]], 20); b(bill(-0.27, -0.37, 0.165, 0.152, 0.1, 0.086), blue, 0, 0, 0); b(bill(-0.37, -0.41, 0.152, 0.142, 0.087, 0.078), yel, 0, 0, 0); b(loft([[-0.64, -0.1, 0.012, 0.02], [-0.58, -0.075, 0.034, 0.066], [-0.5, -0.05, 0.058, 0.11], [-0.41, -0.034, 0.078, 0.142]], 20), org, 0, 0, 0); // Schnabel
    const lens = new THREE.MeshStandardMaterial({ color: 0xdff1ff, roughness: 0.12 }); for (const s of [-1, 1]) { const a = s * 0.5; b(new THREE.TorusGeometry(0.108, 0.03, 10, 28), yel, s * 0.17, 0.12, -0.3, 0, -a, 0); b(ball(0.1, 1, 1, 0.3), lens, s * 0.17, 0.12, -0.298, 0, -a, 0); b(ball(0.05, 1, 1, 0.5), black, s * 0.158, 0.12, -0.328, 0, -a, 0); b(ball(0.016), white, s * 0.158 + 0.018, 0.142, -0.352); } // Brille und Augen
    b(new THREE.TorusGeometry(0.335, 0.032, 8, 40, Math.PI * 1.56).rotateZ(-Math.PI * 0.28).rotateX(Math.PI / 2).scale(1, 1.5, 1), yel, 0, 0.12, 0.01); return g; // Band
  }
  livery(id) { const L = LIVERIES[id] || LIVERIES.gruen; this.m.a.color.set(L.a); this.m.b.color.set(L.b); }
  squash(v) { this.s.sqv -= v; }
  update(dt, t, st, inp) {
    const s = this.s; s.p = damp(s.p, inp.pitch, 12, dt); s.r = damp(s.r, inp.roll + (inp.spin || 0), 12, dt); s.rpm = damp(s.rpm, st.grounded && st.speed < 3 && !inp.gas ? 9 : 26 + st.speed * 0.22, 2.5, dt);
    this.prop.rotation.z -= s.rpm * dt; this.disc.material.opacity = Math.min(0.2, s.rpm * 0.007); this.blades.visible = true;
    this.ailR.rotation.x = -s.r * 0.45; this.ailL.rotation.x = s.r * 0.45; this.elev.rotation.x = -s.p * 0.5; for (const r of this.rud) r.rotation.y = s.r * 0.35;
    s.sqv += (-s.sq * 160 - s.sqv * 13) * dt; s.sq = Math.max(-0.35, Math.min(0.2, s.sq + s.sqv * dt)); for (const g of this.gear) g.position.y = -0.02 - s.sq; this.root.position.y = s.sq;
    this.pilot.rotation.set(-s.p * 0.15, -s.r * 0.4, s.r * 0.12);
    const a = this.scarf.geometry.attributes.position, w = Math.min(1, st.speed / 40); for (let i = 0; i < a.count; i++) { const z = this.sb[i * 3 + 2]; a.array[i * 3] = this.sb[i * 3] + Math.sin(t * 13 - z * 3.6) * 0.11 * z * w; a.array[i * 3 + 1] = Math.sin(t * 17 - z * 4.4) * 0.1 * z * w + (0.18 * w - 0.35 * (1 - w)) * z; } a.needsUpdate = true; this.scarf.geometry.computeVertexNormals();
  }
}
