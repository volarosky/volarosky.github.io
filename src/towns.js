import * as THREE from 'three';
import { heightAt, PLACES } from './world.js';
import { part, M, box, cyl, cone, ico } from './props.js';
import { rng, DEG } from './util.js';
import { MAP } from './maps/index.js';
import { Roads } from './roads.js';
import { stadt, windrad } from './western.js';
import { megacity } from './megacity.js';
import { metro, holzhaus, pagode, schrein, torii, reisfeld } from './japan.js';

// Städte, Dörfer und Bauernhöfe. Jeder Ort wird zu wenigen Meshes verschmolzen:
// "weit" = Häuser und Felder (immer da), "nah" = Fenster, Zäune, Strassenlinien (nur in der Nähe).
const gable = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
const barn = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w * 0.33, h * 0.62); s.lineTo(0, h); s.lineTo(-w * 0.33, h * 0.62); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
const WALL = { normal: [0xf6ead4, 0xf1dcc0, 0xe6eef0, 0xf8e2a8, 0xf3c9b0, 0xdfe8cf], stadt: [0xf4e3c6, 0xe9b89a, 0xf0d48e, 0xcfe0e6, 0xe8c7c0, 0xf7f1e4, 0xb9d2c2], alp: [0xa5774c, 0x8c6240, 0xb98a5c, 0x7a5436], lehm: [0xd9a878, 0xe3ba8e, 0xcb9566, 0xe8c9a2] };
const ROOF = { normal: [0xc8553d, 0x9c4a3a, 0x3f6f8c, 0xb5623a], stadt: [0xb9503a, 0x8f4538, 0x55606b, 0xa85d3c], alp: [0x5a4234, 0x4b3a30, 0x6b4c38], lehm: [0xb98256] };
const GLASS = 0x36566b;

export class Towns {
  constructor(scene, mat, solid, anim, win, gates) {
    this.scene = scene; this.mat = mat; this.solid = solid; this.anim = anim; this.win = win; this.r = rng(1848); this.trees = []; this.herds = []; this.cars = []; this.list = [];
    this.roadMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    for (const p of PLACES) { this.p = p; this.A = p.h * DEG; this.far = []; this.near = []; this.road = []; this.neon = []; this.done = []; this.roads = []; p.kind === 'mega' ? megacity(this, p) : p.kind === 'metro' ? metro(this, p) : p.style === 'western' ? stadt(this, p) : p.kind === 'hof' ? this.farm(p) : this.town(p); this.finish(p); }
    this.traffic(); if (MAP.roads) this.net = new Roads(scene, mat, this.roadMat, solid, anim, gates);
  }
  pick(l) { return l[Math.floor(this.r() * l.length)]; }
  // Ortskoordinaten → Welt
  w(u, v) { const c = Math.cos(this.A), s = Math.sin(this.A); return [this.p.x + u * c + v * s, this.p.z - u * s + v * c]; }
  put(list, parts, u, v, ry = 0, s = 1) { const m = new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(u, 0, v); for (const g of parts) list.push(g.applyMatrix4(m)); }
  block(u, v, w, d, h, ry) { const [x, z] = this.w(u, v); this.solid(x, z, w / 2, d / 2, this.p.y - 2, this.p.y + h, ry + this.A); }
  tree(u, v, s = 0.8, t) { if (MAP.blossom && !t) t = this.r() < 0.72 ? 'kirsche' : 'ahorn'; const [x, z] = this.w(u, v); this.trees.push([t || (this.p.style === 'alp' ? 'pine' : this.p.style === 'lehm' ? 'palm' : 'leaf'), x, z, s]); }
  // Fenster: am Tag dunkles Glas, nachts leuchten einige
  glass(list, x, y, z, ry, w, h, u, v, hry) {
    list.push(part(box(w + 0.35, h + 0.35, 0.1), 0xfaf6ee, x, y, z, 0, ry), part(box(w, h, 0.18), GLASS, x, y, z, 0, ry));
    if (this.r() < 0.55) { const c = Math.cos(hry), s = Math.sin(hry), [X, Z] = this.w(u + x * c + z * s, v - x * s + z * c), a = hry + ry + this.A; this.win.push([X + Math.sin(a) * 0.06, this.p.y + y, Z + Math.cos(a) * 0.06, a, w / 1.55, h / 1.55]); }
  }
  house(u, v, ry, style = 'normal') {
    if (style === 'japan') return holzhaus(this, u, v, ry);
    const R = this.r, w = 8 + R() * 3, d = 7 + R() * 1.6, two = style !== 'lehm' && R() > 0.55, h = two ? 7.4 : 4.9, c = this.pick(WALL[style]), r = this.pick(ROOF[style]), F = [], N = [], rh = style === 'alp' ? 4.6 : 3.4;
    F.push(part(box(w, h, d), c, 0, h / 2 - 0.4)); if (style === 'alp') F.push(part(box(w + 0.1, 1.9, d + 0.1), 0xe9e2d6, 0, 0.6));
    if (style === 'lehm') {
      for (const [x, z, a, b] of [[0, d / 2 - 0.2, w, 0.4], [0, 0.2 - d / 2, w, 0.4], [w / 2 - 0.2, 0, 0.4, d], [0.2 - w / 2, 0, 0.4, d]]) F.push(part(box(a, 0.8, b), c, x, h - 0.1, z));
      if (R() > 0.4) F.push(part(box(w * 0.5, 3, d * 0.6), this.pick(WALL.lehm), -w * 0.2, h + 1, -d * 0.12));
      for (let i = -2; i < 3; i++) N.push(part(cyl(0.12, 0.12, 1, 5), 0x7a5638, i * 1.6, h - 0.9, d / 2 + 0.3, Math.PI / 2));
    } else F.push(part(gable(w + (style === 'alp' ? 2.4 : 1.2), rh, d + (style === 'alp' ? 2.6 : 1.2)), r, 0, h - 0.4), part(box(1, 2.6, 1), 0x8a5f4c, w * 0.26, h + rh * 0.62, d * 0.18));
    N.push(part(box(1.3, 2.3, 0.2), this.pick([0x5c4330, 0x2f5d7c, 0x7c2f2f, 0x3f6b46]), 0, 1.05, d / 2 + 0.02), part(box(1.9, 0.25, 0.9), 0xb9b2a6, 0, 0, d / 2 + 0.4));
    for (let f = 0; f < (two ? 2 : 1); f++) for (const z of [1, -1]) for (const x of [-w * 0.3, 0, w * 0.3]) { if (!x && !f) continue; this.glass(N, x, 2.3 + f * 2.8, z * (d / 2 + 0.03), z > 0 ? 0 : Math.PI, 1.15, 1.3, u, v, ry); }
    for (const s of [-1, 1]) this.glass(N, s * (w / 2 + 0.03), 2.3, 0, (s * Math.PI) / 2, 1.15, 1.3, u, v, ry);
    if (style === 'alp') N.push(part(box(w * 0.9, 0.2, 1.1), 0x6b4a30, 0, 3.6, d / 2 + 0.55), part(box(w * 0.9, 0.8, 0.12), 0x7c5636, 0, 4.1, d / 2 + 1.05), part(box(w * 0.86, 0.25, 0.25), 0xe5484d, 0, 4.6, d / 2 + 1.1));
    this.put(this.far, F, u, v, ry); this.put(this.near, N, u, v, ry); this.block(u, v, w + 1, d + 1, h + rh, ry);
  }
  // Stadthaus mit 3 bis 5 Stockwerken, unten oft ein Laden mit Markise
  flatHouse(u, v, ry, st) {
    const R = this.r, w = 11 + R() * 3, d = 10, h = 1 + st * 3.1, c = this.pick(WALL.stadt), F = [part(box(w, h, d), c, 0, h / 2 - 0.4), part(box(w + 0.5, 0.45, d + 0.5), 0xf4efe4, 0, h - 0.4)], N = [];
    if (R() < 0.7) F.push(part(gable(w + 0.6, 3.4, d + 0.4), this.pick(ROOF.stadt), 0, h - 0.2), part(box(1.1, 2.4, 1.1), 0x8a5f4c, w * 0.28, h + 2.2, 1.5));
    else F.push(part(box(w * 0.4, 2, 4), 0xd8d4ca, w * 0.15, h + 0.8, 0), part(box(1.6, 1.2, 1.6), 0x8f979c, -w * 0.28, h + 0.4, 2));
    const shop = R() < 0.6;
    if (shop) { const m = this.pick([0xe5484d, 0x0072fe, 0x22b573, 0xfb923c, 0x8b5cf6]); N.push(part(box(w * 0.84, 2.1, 0.2), GLASS, 0, 1.5, d / 2 + 0.03), part(box(w * 0.9, 0.14, 1.7), m, 0, 3, d / 2 + 0.8, 0.32), part(box(w * 0.9, 0.6, 0.16), 0xfaf6ee, 0, 3.5, d / 2 + 0.06)); } else N.push(part(box(1.5, 2.5, 0.2), 0x5c4330, 0, 1.2, d / 2 + 0.03));
    for (let f = shop ? 1 : 0; f < st; f++) for (const z of [1, -1]) for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.3; if (!f && z > 0 && !x) continue; this.glass(N, x, 2.2 + f * 3.1, z * (d / 2 + 0.03), z > 0 ? 0 : Math.PI, 1.3, 1.6, u, v, ry); }
    for (let f = 1; f < st; f++) for (const s of [-1, 1]) this.glass(N, s * (w / 2 + 0.03), 2.2 + f * 3.1, 0, (s * Math.PI) / 2, 1.2, 1.6, u, v, ry);
    this.put(this.far, F, u, v, ry); this.put(this.near, N, u, v, ry); this.block(u, v, w + 1, d + 1, h + 3.4, ry);
  }
  church(u, v, ry, big) {
    const s = big ? 1.25 : 1, r = this.p.style === 'alp' ? 0x4b3a30 : 0x7e4436;
    this.put(this.far, [part(box(9, 8, 16), 0xf7f1e4, 0, 4), part(gable(10.4, 5, 17), r, 0, 8), part(box(6, 18, 6), 0xf7f1e4, 0, 9, -10), part(cone(5, 9, 4), r, 0, 22.4, -10, 0, Math.PI / 4), part(cyl(0.12, 0.12, 2.4, 5), 0xd8b24a, 0, 27.8, -10)], u, v, ry, s);
    const N = [part(box(2.2, 3.4, 0.2), 0x5c4330, 0, 1.7, 8.03)]; for (const x of [-1, 1]) for (const z of [-4.5, 0, 4.5]) N.push(part(box(0.2, 3.4, 1.3), GLASS, x * 4.52, 4.2, z));
    N.push(...this.clocks(14.5, -10, 3, 1.3)); this.put(this.near, N, u, v, ry, s); this.block(u, v, 11 * s, 28 * s, 27 * s, ry); this.done.push([u, v, 15 * s]);
  }
  // Uhren an drei Seiten eines Turms: Mitte z0, halbe Breite b, Radius r
  clocks(y, z0, b, r) {
    const N = []; for (const a of [z0 < 0 ? Math.PI : 0, Math.PI / 2, -Math.PI / 2]) { const x = Math.sin(a), z = Math.cos(a), g = [part(cyl(r, r, 0.16, 18).rotateX(Math.PI / 2), 0xfdfaf2, 0, 0, 0), part(box(0.17, r * 0.8, 0.1), 0x22282c, 0, r * 0.35, 0.1), part(box(r * 0.6, 0.17, 0.1), 0x22282c, r * 0.25, 0, 0.1)], m = new THREE.Matrix4().makeRotationY(a).setPosition(x * (b + 0.05), y, z0 + z * (b + 0.05)); for (const q of g) N.push(q.applyMatrix4(m)); } return N;
  }
  hall(u, v, ry) { // Rathaus mit Uhrturm
    const F = [part(box(24, 10, 12), 0xf3e2bd, 0, 5), part(box(25, 0.7, 13), 0xfaf6ee, 0, 10.1), part(gable(13, 4.4, 24.5), 0x55606b, 0, 10.4, 0, 0, Math.PI / 2), part(box(6, 21, 6), 0xf3e2bd, 0, 10.5, 4), part(box(6.8, 0.8, 6.8), 0xfaf6ee, 0, 21, 4), part(cone(4.6, 7, 4), 0x2f7f78, 0, 24.8, 4, 0, Math.PI / 4), part(cyl(0.1, 0.1, 4, 5), 0xd0d4d6, 0, 30, 4), part(box(2.4, 1.5, 0.08), 0x0072fe, 1.25, 31, 4)];
    const N = [part(box(2.6, 3.6, 0.2), 0x5c4330, 0, 1.8, 7.05), part(box(5, 0.5, 2), 0xd8d4ca, 0, 0.2, 8), ...this.clocks(17.4, 4, 3, 1.7)];
    for (const x of [-9.5, -6.2, 6.2, 9.5]) for (const y of [2.6, 7]) for (const z of [1, -1]) this.glass(N, x, y, z * 6.04, z > 0 ? 0 : Math.PI, 1.5, 2.2, u, v, ry);
    this.put(this.far, F, u, v, ry); this.put(this.near, N, u, v, ry); this.block(u, v, 25, 13, 29, ry); this.done.push([u, v, 17]);
  }
  // Strasse von a nach b (entlang u oder v)
  street(u0, v0, u1, v1, w, main) {
    const L = Math.hypot(u1 - u0, v1 - v0), ry = Math.atan2(u1 - u0, v1 - v0), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, dirt = this.p.kind === 'hof' || this.p.style === 'western' || this.p.style === 'lehm';
    this.put(this.road, [part(flat(w, L), dirt ? 0xb79a6c : 0x5b6267, 0, main ? 0.14 : 0.2)], cu, cv, ry); this.roads.push({ cu, cv, hu: Math.abs(u1 - u0) / 2 + w / 2, hv: Math.abs(v1 - v0) / 2 + w / 2 });
    if (!dirt) { const N = []; for (let z = -L / 2 + 4; z < L / 2 - 2; z += 7) N.push(part(flat(0.22, 2.8), 0xf4f1e6, 0, 0.26, z)); this.put(this.near, N, cu, cv, ry); }
  }
  free(u, v, r, road = 1) { if (Math.hypot(u, v) > this.p.r - r * 0.6) return false; for (const d of this.done) if (Math.hypot(d[0] - u, d[1] - v) < d[2] + r) return false; for (const q of this.roads) if (Math.abs(u - q.cu) < q.hu + r * road && Math.abs(v - q.cv) < q.hv + r * road) return false; return true; }
  town(p) {
    const R = this.r, big = p.kind === 'stadt', r = p.r, st = p.style || 'normal', e = r - 14, w = big ? 8 : 6;
    const S = big ? [[-e, 0, e, 0], [-r * 0.5, -r * 0.8, -r * 0.5, r * 0.8], [r * 0.5, -r * 0.8, r * 0.5, r * 0.8], [0, 34, 0, e], [-r * 0.5, r * 0.5, r * 0.5, r * 0.5], [-r * 0.5, -r * 0.5, r * 0.5, -r * 0.5]] : [[-e, 0, e, 0], [r * 0.25, 0, r * 0.25, r * 0.8], [-r * 0.3, -r * 0.75, -r * 0.3, 0]];
    S.forEach((s, i) => this.street(...s, w, i ? 1 : 2));
    if (big) { // Platz mit Brunnen und Markt, Rathaus, Kirche
      this.put(this.road, [part(flat(52, 44), 0xcdbf9f, 0, 0.1, -27)], 0, 0); this.roads.push({ cu: 0, cv: -27, hu: 26, hv: 22 }); this.hall(0, -62, 0); this.church(-40, 34, 0, true);
      this.put(this.far, [part(cyl(5, 5.2, 1, 18), 0xd8d4ca, 0, 0.5), part(cyl(4.5, 4.5, 0.2, 18), 0x4fb6cf, 0, 1), part(cyl(0.6, 0.9, 3, 10), 0xd8d4ca, 0, 2), part(cyl(1.9, 0.5, 0.7, 12), 0xd8d4ca, 0, 3.5)], 0, -24); this.block(0, -24, 8, 8, 4, 0);
      for (const a of [-21, 21]) for (const b of [-43, -27, -11]) this.tree(a, b, 0.6);
      for (let i = 0; i < 5; i++) { const c = this.pick([0xe5484d, 0x0072fe, 0xfacc15, 0x22b573]); this.put(this.near, [part(box(3, 0.9, 1.8), 0xa07c50, 0, 0.5), part(gable(3.6, 1, 2.6), c, 0, 2.4), ...[-1.5, 1.5].map((x) => part(cyl(0.06, 0.06, 2.4, 4), 0xf4efe4, x, 1.2, 1))], -13 + i * 6.5, -39); }
    } else if (st === 'lehm') {
      this.put(this.far, [part(cyl(3, 3.2, 1.3, 14), 0xcb9566, 0, 0.6), part(cyl(2.5, 2.5, 0.2, 14), 0x4fb6cf, 0, 1.2), part(box(7, 14, 7), 0xe3ba8e, 0, 7, 14), part(box(7.8, 0.7, 7.8), 0xcb9566, 0, 14, 14), part(new THREE.SphereGeometry(3.5, 14, 8, 0, 6.3, 0, 1.6), 0x2f9c95, 0, 14.3, 14)], -8, 14); this.block(-8, 28, 8, 8, 19, 0); this.block(-8, 14, 6, 6, 2, 0); this.done.push([-8, 14, 9], [-8, 28, 9]); for (let i = 0; i < 7; i++) this.tree(-8 + Math.cos(i * 0.9) * 8, 15 + Math.sin(i * 0.9) * 6.5, 0.7);
    } else if (st === 'japan') { pagode(this, r * 0.25 - 22, 30, 5, 1); schrein(this, -r * 0.3 - 24, -r * 0.42, Math.PI / 2); this.put(this.far, torii(9, 8.5, 0.8), -r * 0.3 - 8, -r * 0.42, Math.PI / 2); this.put(this.far, torii(10, 9.5, 0.9), e - 4, 0, Math.PI / 2); this.put(this.far, torii(10, 9.5, 0.9), 4 - e, 0, Math.PI / 2); }
    else this.church(-5, 24, 0);
    // Häuser links und rechts der Strassen, Front zur Strasse
    for (const s of S) {
      const alongU = s[1] === s[3], L = alongU ? s[2] - s[0] : s[3] - s[1];
      for (const sd of [-1, 1]) for (let q = 4; q < L - 8; ) {
        const n = big && Math.hypot(...(alongU ? [s[0] + q, s[1]] : [s[0], s[1] + q])) < r * 0.74, lot = n ? 14.6 : 14 + R() * 6, off = w / 2 + (n ? 7.2 : 8 + R() * 2.5), u = alongU ? s[0] + q + lot / 2 : s[0] + sd * off, v = alongU ? s[1] + sd * off : s[1] + q + lot / 2, rad = n ? 6.6 : 5.9;
        if (!this.free(u, v, rad, 0.8)) { q += 3; continue; } q += lot;
        const ry = alongU ? (sd > 0 ? Math.PI : 0) : (-sd * Math.PI) / 2; n ? this.flatHouse(u, v, ry, 2 + Math.floor(R() * 2.2) + (Math.hypot(u, v) < 80 ? 1 : 0)) : this.house(u, v, ry + (big ? 0 : (R() - 0.5) * 0.2), st); this.done.push([u, v, rad]);
        if (R() < 0.8) { const b = alongU ? [u + (R() - 0.5) * 8, v + sd * 11] : [u + sd * 11, v + (R() - 0.5) * 8]; if (this.free(b[0], b[1], 2.5)) { this.tree(b[0], b[1], 0.5 + R() * 0.35); this.done.push([...b, 2.5]); } }
      }
    }
    for (let i = 0; i < (big ? 130 : 45); i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, u = Math.cos(a) * d, v = Math.sin(a) * d; if (this.free(u, v, 3)) { this.tree(u, v, 0.5 + R() * 0.45); this.done.push([u, v, 5]); } }
    // Laternen
    if (st !== 'lehm') for (const s of S.slice(0, 3)) { const alongU = s[1] === s[3], L = alongU ? s[2] - s[0] : s[3] - s[1]; for (let q = 12, k = 0; q < L; q += 30, k++) { const sd = k % 2 ? 1 : -1, o = w / 2 + 1, u = alongU ? s[0] + q : s[0] + sd * o, v = alongU ? s[1] + sd * o : s[1] + q; this.put(this.near, [part(cyl(0.09, 0.13, 5, 6), 0x39464f, 0, 2.5), part(box(0.7, 0.45, 0.7), 0xfff0c4, 0, 5.1)], u, v); const [x, z] = this.w(u, v); for (const a of [0, Math.PI / 2]) this.win.push([x, p.y + 5.1, z, a, 0.5, 0.32, 0.8]); } }
    if (big) this.cars.push({ p, A: this.A, e: e - 8, n: 6 }); else if (st === 'normal' || st === 'japan') this.cars.push({ p, A: this.A, e: e - 6, n: 2 });
    this.pier(p);
  }
  // Steg ins Wasser, wenn eines in der Nähe ist
  pier(p) {
    let best = null; for (let k = 0; k < 48; k++) { const a = k * 0.1309; for (let d = p.r; d < p.r * 3; d += 8) { const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (heightAt(x, z) < 0.6) { if (heightAt(x + Math.cos(a) * 34, z + Math.sin(a) * 34) < -2 && (!best || d < best.d)) best = { x, z, a, d }; break; } } } if (!best) return;
    const g = [part(box(44, 0.35, 3), 0x9a7248, 14, 1.5), part(box(3, 0.35, 16), 0x9a7248, 35, 1.52)]; for (let i = 0; i < 9; i++) for (const s of [-1.4, 1.4]) g.push(part(cyl(0.18, 0.18, 6, 6), 0x6b4a2f, -6 + i * 5.2, -0.6, s));
    for (const [x, z, c] of [[8, 4, 0x0072fe], [17, -4.2, 0xe5484d], [26, 4.2, 0xfacc15], [39, -3, 0x22b573]]) g.push(part(ico(1, 1).scale(2.6, 0.7, 1), c, x, 0.25, z), part(box(3, 0.16, 1.2), 0xd9b98a, x, 0.75, z));
    const m = new THREE.Mesh(M(g), this.mat); m.position.set(best.x, 0, best.z); m.rotation.y = -best.a; m.castShadow = m.receiveShadow = true; this.scene.add(m);
  }
  // ---------- Bauernhof ----------
  field(u, v, w, d, kind) {
    if (this.p.style === 'japan') return reisfeld(this, u, v, w, d, (this.rf = (this.rf || 0) + 1));
    const C = { weizen: [0xe3bd55, 0xc79b3a], raps: [0xf2d62e, 0x9fae3a], acker: [0x8a6443, 0x6f4e33], kohl: [0x6fae4a, 0x8a6443], gras: [0x8fc653, 0x7ab345], lavendel: [0x9a7fd6, 0x7f9a58] }[kind], n = Math.round(w / 3.4), g = [], hi = { weizen: 0.8, raps: 0.9, kohl: 0.45, lavendel: 0.6, gras: 0.22 }[kind] || 0.3;
    for (let i = 0; i < n; i++) g.push(part(box((w / n) * 1.001, i % 2 ? 0.5 : hi + 0.5, d), C[i % 2], (i + 0.5) * (w / n) - w / 2, i % 2 ? -0.07 : hi / 2 - 0.2)); this.put(this.far, g, u, v);
    if (kind === 'gras') for (let i = 0; i < 8; i++) this.put(this.far, [part(cyl(0.85, 0.85, 1.5, 12), 0xdcb75c, 0, 0.95, 0, 0, 0, Math.PI / 2)], u + (this.r() - 0.5) * (w - 5), v + (this.r() - 0.5) * (d - 5), this.r() * 3);
  }
  fence(u0, v0, w, d) { const g = [], C = 0xf4efe4; for (const [x, z, L, a] of [[0, -d / 2, w, 0], [0, d / 2, w, 0], [-w / 2, 0, d, 1], [w / 2, 0, d, 1]]) { for (const y of [0.55, 1.05]) g.push(part(a ? box(0.1, 0.14, L) : box(L, 0.14, 0.1), C, x, y, z)); for (let q = -L / 2; q <= L / 2; q += 4) g.push(part(box(0.18, 1.35, 0.18), C, a ? x : q, 0.65, a ? q : z)); } this.put(this.near, g, u0, v0); }
  farm(p) {
    const R = this.r, i = PLACES.filter((q) => q.kind === 'hof').indexOf(p), red = [0xa63a2e, 0x8c5a35, 0xb5483a][i % 3];
    this.street(-p.r + 4, 4, 34, 4, 5, 0); this.put(this.road, [part(flat(46, 30), 0xb79a6c, 0, 0.1)], 12, -8);
    // Wohnhaus, Scheune, Silos, Schuppen
    this.house(-8, -20, 0, p.style); this.house(-24, -22, 0.1, p.style); if (p.style === 'japan') { this.house(24, -22, 0, p.style); this.house(41, -16, 0.1, p.style); } else {
    this.put(this.far, [part(box(13, 6.4, 20), red, 0, 3), part(barn(14.4, 6, 21), 0x5d5450, 0, 6.2), part(box(5, 5, 0.3), 0xf4efe4, 0, 2.4, 10.02), part(box(4.4, 4.5, 0.4), red, 0, 2.2, 10.06), part(box(0.35, 6, 0.5), 0xf4efe4, 0, 2.3, 10.12, 0, 0, 0.75), part(box(0.35, 6, 0.5), 0xf4efe4, 0, 2.3, 10.12, 0, 0, -0.75), part(box(2, 2, 0.3), 0xf4efe4, 0, 8.6, 10.6)], 24, -22, 0); this.block(24, -22, 15, 22, 12.5, 0);
    for (let s = 0; s <= i % 2; s++) { this.put(this.far, [part(cyl(2.6, 2.6, 12, 14), 0xd5dadd, 0, 6), part(new THREE.SphereGeometry(2.65, 14, 7, 0, 6.3, 0, 1.6), 0x9fb0b8, 0, 12)], 36 + s * 6.2, -26); this.block(36 + s * 6.2, -26, 5.6, 5.6, 14.8, 0); }
    this.put(this.far, [part(box(9, 3.4, 6), 0x9a7248, 0, 1.6), part(box(10, 0.4, 7.4), 0x6d7a80, 0, 3.6, 0, 0.14)], 41, -4, -Math.PI / 2); this.block(41, -4, 10, 7, 4, Math.PI / 2);
    } const T = [0xd43f4f, 0x2f9c4a, 0x2f6fb5][i % 3]; this.put(this.far, [part(box(1.5, 1.1, 3.4), T, 0, 1.3, 0.5), part(box(1.5, 1.6, 1.5), 0x9fdcf0, 0, 2.5, -0.7), part(box(1.7, 0.15, 1.7), T, 0, 3.35, -0.7), ...[-1, 1].flatMap((s) => [part(cyl(1, 1, 0.5, 14), 0x23272c, s, 1, -0.8, 0, 0, Math.PI / 2), part(cyl(0.6, 0.6, 0.4, 12), 0x23272c, s * 0.9, 0.6, 1.6, 0, 0, Math.PI / 2)])], 8, -4, 0.7);
    // Felder rundherum, Weide mit Tieren
    const K = ['weizen', 'raps', 'kohl', 'acker', 'gras', 'lavendel'], k = (n) => K[(i + n) % 6]; this.field(-60, 36, 60, 50, k(0)); this.field(4, 39, 58, 56, k(1)); this.field(-74, -34, 56, 58, k(2)); this.field(60, 46, 42, 60, k(3)); this.field(-26, 87, 64, 38, k(4)); this.field(0, -74, 70, 44, k(5)); if (p.r > 125) this.field(44, 92, 56, 24, k(6));
    this.fence(80, -30, 56, 62); const [x, z] = this.w(80, -30); this.herds.push({ kind: ['kuh', 'pferd', 'schwein', 'kuh'][i % 4], x, z, n: 9, rad: 24, fix: true }); const [hx, hz] = this.w(4, -10); this.herds.push({ kind: 'huhn', x: hx, z: hz, n: 10, rad: 7, fix: true });
    for (let q = 0; q < 7; q++) this.tree(-41 + R() * 2, -8 - q * 7, 0.55 + R() * 0.25); this.tree(-16, -36, 0.95); this.tree(8, -38, 0.9); this.tree(-2, -2, 0.7);
    if (MAP.western) windrad(this, 50, 8); else if (i % 3 === 0 && p.style !== 'japan') this.mill(50, 8);
  }
  mill(u, v) { // Windmühle: Flügel drehen sich
    this.put(this.far, [part(cyl(2.7, 4.2, 12, 10), 0xf7f1e4, 0, 6), part(cone(3.4, 3.2, 10), 0x7e4436, 0, 13.6), part(cyl(0.3, 0.3, 2.4, 6), 0x5c4330, 0, 12, 3, Math.PI / 2), part(box(1.4, 2.4, 0.3), 0x5c4330, 0, 1.2, 4)], u, v); this.block(u, v, 8, 8, 15, 0); this.block(u, v + 4.2, 17, 1, 20, 0);
    const b = new THREE.Mesh(M([0, 1, 2, 3].flatMap((k) => [part(box(0.25, 8.4, 0.2).translate(0, 4.2, 0), 0x6b4a2f, 0, 0, 0, 0, 0, (k * Math.PI) / 2), part(box(1.7, 6.4, 0.08).translate(0.85, 5, 0), 0xfaf6ee, 0, 0, 0, 0, 0, (k * Math.PI) / 2)])), this.mat), [x, z] = this.w(u, v + 4.2); b.position.set(x, this.p.y + 12, z); b.rotation.y = this.A; b.castShadow = true; this.scene.add(b); this.anim.push((t) => { b.rotation.z = -t * 0.8; });
  }
  finish(p) {
    const mk = (l, mat, shadow) => { if (!l.length) return null; const m = new THREE.Mesh(M(l), mat); m.position.set(p.x, p.y, p.z); m.rotation.y = this.A; m.castShadow = shadow; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; this.scene.add(m); return m; };
    this.list.push({ p, road: mk(this.road, this.roadMat, false), far: mk(this.far, this.mat, true), near: mk(this.near, this.mat, false) }); if (this.neon.length) mk(this.neon, this.neonMat ||= new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  }
  // ---------- Autos auf der Hauptstrasse: Rechtsverkehr, am Ende wird gewendet ----------
  traffic() {
    const g = M([part(box(1.8, 0.8, 4.2), 0xffffff, 0, 0.75), part(box(1.6, 0.75, 2.1), 0x4b5c68, 0, 1.45, 0.2), part(box(1.5, 0.1, 1.9), 0xffffff, 0, 1.85, 0.2), ...[-1, 1].flatMap((s) => [-1.35, 1.35].map((z) => part(cyl(0.38, 0.38, 0.24, 10), 0x16191c, s * 0.85, 0.38, z, 0, 0, Math.PI / 2)))]);
    const n = this.cars.reduce((s, c) => s + c.n, 0), im = (this.im = new THREE.InstancedMesh(g, this.mat, n)), C = [0xe5484d, 0x0072fe, 0xfacc15, 0xf6f7f8, 0x22b573, 0x8b5cf6, 0x2b3238], cc = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) im.setColorAt(i, cc.set(C[i % C.length])); im.frustumCulled = false; im.castShadow = true; this.scene.add(im);
    this.anim.push((t) => {
      let i = 0; for (const c of this.cars) for (let k = 0; k < c.n; k++, i++) {
        const b = 1.9, e = c.e, half = 2 * e, arc = Math.PI * b, L = 2 * (half + arc), s = (t * 8 + (k * L) / c.n) % L; let u, v, a;
        if (s < half) { u = -e + s; v = b; a = 0; } else if (s < half + arc) { a = (s - half) / b; u = e + Math.sin(a) * b; v = Math.cos(a) * b; } else if (s < 2 * half + arc) { u = e - (s - half - arc); v = -b; a = Math.PI; } else { a = Math.PI + (s - 2 * half - arc) / b; u = -e + Math.sin(a) * b; v = Math.cos(a) * b; }
        const co = Math.cos(c.A), si = Math.sin(c.A); im.setMatrixAt(i, m.compose(P.set(c.p.x + u * co + v * si, c.p.y + 0.16, c.p.z - u * si + v * co), q.setFromAxisAngle(Y, c.A + a - Math.PI / 2), one));
      }
      im.instanceMatrix.needsUpdate = true;
    });
  }
  update(p) { this.net?.update(p); if (this.signs) for (const s of this.signs) s.visible = Math.hypot(s.position.x - p.x, s.position.z - p.z) < 900; for (const o of this.list) { const d = Math.hypot(p.x - o.p.x, p.y - o.p.y, p.z - o.p.z); if (o.near) o.near.visible = d < 1500; } }
}
