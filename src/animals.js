import * as THREE from 'three';
import { heightAt, slopeAt, nearAirport, dryness, placeAt, VOLCANO } from './world.js';
import { part, M, box, cyl, cone, ico } from './props.js';
import { rng, clamp } from './util.js';

// Landtiere: grasen, laufen herum und rennen weg, wenn das Flugzeug tief vorbeikommt. Blick nach -z.
const leg = (x, z, h, w, c) => part(box(w, h, w), c, x, h / 2, z);
const legs = (X, Z, h, w, c) => [leg(-X, -Z, h, w, c), leg(X, -Z, h, w, c), leg(-X, Z, h, w, c), leg(X, Z, h, w, c)];
const two = (f) => [-1, 1].flatMap(f);
export const SHAPE = {
  schaf: () => [part(ico(0.8, 1).scale(0.85, 0.8, 1.25), 0xf4f1ea, 0, 1.15), part(ico(0.36, 0).scale(0.8, 1, 1.2), 0x3b3430, 0, 1.45, -1.1), ...legs(0.4, 0.5, 0.8, 0.16, 0x3b3430)],
  kuh: () => [part(ico(1, 1).scale(0.72, 0.72, 1.45), 0xf7f3ec, 0, 1.5), part(ico(0.62, 0).scale(1.05, 0.9, 1), 0x4a3426, 0.16, 1.72, 0.5), part(ico(0.5, 0).scale(1.2, 0.9, 0.9), 0x4a3426, -0.28, 1.72, -0.55), part(box(0.5, 0.55, 0.85), 0xf7f3ec, 0, 1.75, -1.65), part(box(0.42, 0.34, 0.3), 0xe9a9a0, 0, 1.6, -2.1), ...two((s) => [part(cone(0.07, 0.36, 5), 0xe8dcc0, s * 0.26, 2.15, -1.5, 0, 0, -s * 0.5)]), part(ico(0.28, 0), 0xe9a9a0, 0, 0.9, 0.65), ...legs(0.42, 0.95, 1.1, 0.22, 0xe9e2d6), part(box(0.08, 1, 0.08), 0x4a3426, 0, 1.35, 1.45, 0.2)],
  pferd: () => [part(ico(1, 1).scale(0.55, 0.66, 1.3), 0xffffff, 0, 1.85), part(box(0.4, 1.25, 0.6), 0xffffff, 0, 2.55, -1.2, -0.6), part(box(0.36, 0.42, 0.95), 0xffffff, 0, 3.1, -1.75, 0.35), part(box(0.16, 1.25, 0.3), 0x4a3a30, 0, 2.72, -0.86, -0.6), ...two((s) => [part(cone(0.08, 0.24, 4), 0xffffff, s * 0.12, 3.38, -1.42)]), part(cone(0.17, 1.25, 6), 0x4a3a30, 0, 1.6, 1.36, Math.PI - 0.2), ...legs(0.32, 0.85, 1.5, 0.19, 0xd8cfc6)],
  schwein: () => [part(ico(0.62, 1).scale(0.85, 0.8, 1.35), 0xf2a7a4, 0, 0.8), part(ico(0.36, 1), 0xf2a7a4, 0, 0.92, -0.85), part(cyl(0.15, 0.17, 0.2, 8), 0xe08d8c, 0, 0.88, -1.2, Math.PI / 2), ...two((s) => [part(cone(0.12, 0.24, 4), 0xe08d8c, s * 0.2, 1.24, -0.85)]), ...legs(0.3, 0.45, 0.5, 0.17, 0xe08d8c)],
  huhn: () => [part(ico(0.3, 1).scale(0.8, 0.85, 1.15), 0xffffff, 0, 0.45), part(ico(0.15, 0), 0xffffff, 0, 0.8, -0.28), part(cone(0.05, 0.14, 4), 0xf5a623, 0, 0.78, -0.46, -Math.PI / 2), part(box(0.05, 0.12, 0.16), 0xd43f2f, 0, 0.97, -0.28), part(cone(0.16, 0.36, 4), 0xe8e0d2, 0, 0.68, 0.36, 0.7), part(box(0.22, 0.26, 0.04), 0xf5a623, 0, 0.12)],
  reh: () => [part(ico(0.62, 1).scale(0.62, 0.7, 1.4), 0xb0703c, 0, 1.35), part(box(0.22, 0.85, 0.28), 0xb0703c, 0, 1.95, -0.85, -0.45), part(box(0.24, 0.28, 0.55), 0xa5652f, 0, 2.35, -1.12, 0.15), part(ico(0.16, 0), 0xf6efe2, 0, 1.5, 0.88), ...legs(0.22, 0.6, 1.1, 0.11, 0x8c5a2e), ...two((s) => [part(box(0.05, 0.7, 0.05), 0x6b4a30, s * 0.2, 2.75, -1, 0.2, 0, -s * 0.4), part(box(0.05, 0.34, 0.05), 0x6b4a30, s * 0.3, 2.85, -1.1, -0.8, 0, -s * 0.2), part(cone(0.07, 0.26, 4), 0xa5652f, s * 0.2, 2.5, -0.92, 0, 0, -s)])],
  steinbock: () => [part(ico(0.72, 1).scale(0.7, 0.8, 1.3), 0x8a7358, 0, 1.2), part(box(0.32, 0.6, 0.36), 0x8a7358, 0, 1.75, -0.85, -0.4), part(box(0.28, 0.34, 0.6), 0x77624a, 0, 2, -1.15, 0.25), part(cone(0.1, 0.4, 4), 0x5a4936, 0, 1.65, -1.35, Math.PI), ...legs(0.28, 0.6, 0.9, 0.16, 0x5a4936), ...two((s) => [0, 1, 2].map((k) => part(box(0.1, 0.42, 0.14), 0x4b3d2e, s * (0.13 + k * 0.05), 2.35 + k * 0.26 - k * k * 0.05, -1 + k * 0.17 + k * k * 0.06, 0.3 + k * 0.5)))],
  fuchs: () => [part(ico(0.36, 1).scale(0.7, 0.75, 1.5), 0xe0702a, 0, 0.62), part(cone(0.22, 0.55, 5), 0xe0702a, 0, 0.82, -0.72, -Math.PI / 2), part(ico(0.06, 0), 0x22201e, 0, 0.82, -1), ...two((s) => [part(cone(0.08, 0.22, 4), 0x2b211b, s * 0.13, 1.06, -0.55)]), part(cone(0.19, 0.95, 6), 0xe0702a, 0, 0.66, 0.9, Math.PI / 2 - 0.2), part(cone(0.13, 0.3, 6), 0xfaf3e8, 0, 0.75, 1.4, Math.PI / 2 - 0.2), ...legs(0.15, 0.36, 0.45, 0.1, 0x2b211b)],
  hase: () => [part(ico(0.26, 1).scale(0.8, 0.9, 1.2), 0x9c8162, 0, 0.3), part(ico(0.17, 1), 0x9c8162, 0, 0.56, -0.28), ...two((s) => [part(box(0.07, 0.36, 0.05), 0x8a7054, s * 0.08, 0.85, -0.22, 0.2, 0, -s * 0.15)]), part(ico(0.1, 0), 0xfaf6ee, 0, 0.36, 0.32)],
  kamel: () => [part(ico(1, 1).scale(0.62, 0.72, 1.4), 0xd2a164, 0, 2.15), ...[-0.5, 0.55].map((z) => part(cone(0.5, 0.95, 7), 0xc08f52, 0, 3, z)), part(box(0.34, 1.5, 0.4), 0xd2a164, 0, 2.75, -1.65, -0.5), part(box(0.36, 0.4, 0.85), 0xd2a164, 0, 3.5, -2.2, 0.1), ...legs(0.36, 0.85, 1.75, 0.21, 0xb98a50), part(box(0.9, 0.12, 0.6), 0xb5382c, 0, 2.86, 0.02)],
  baer: () => [part(ico(1, 1).scale(0.85, 0.85, 1.35), 0x6a452c, 0, 1.3), part(ico(0.5, 1), 0x6a452c, 0, 1.65, -1.45), part(box(0.34, 0.28, 0.45), 0xa87c54, 0, 1.52, -1.95), ...two((s) => [part(ico(0.15, 0), 0x55351f, s * 0.34, 2.1, -1.35)]), ...legs(0.5, 0.8, 0.85, 0.36, 0x55351f)],
};
// n = Herden, m = Tiere pro Herde, v = Schritt, run = Flucht, hop = hüpft, ok = wo sie leben
const meadow = (h, s, d) => h > 11 && h < 180 && s < 0.2 && d < 0.1;
const KIND = {
  schaf: { n: 15, m: [8, 18], rad: 26, v: 0.5, run: 6, s: 1.15, c: [0xffffff], ok: meadow },
  kuh: { n: 12, m: [6, 13], rad: 30, v: 0.45, run: 5, s: 1.15, c: [0xffffff, 0xd9b48f, 0xb98a68], ok: meadow },
  pferd: { n: 8, m: [4, 9], rad: 34, v: 0.9, run: 13, s: 1.1, c: [0x8a5632, 0x5b3a26, 0xb8834f, 0xe9e2d6, 0x3a3330], ok: meadow },
  schwein: { n: 0, rad: 14, v: 0.5, run: 5, s: 1.1, c: [0xffffff] }, huhn: { n: 0, rad: 7, v: 0.7, run: 4, s: 1.1, c: [0xffffff, 0xc98a55, 0xe8d9c0], hop: 1 },
  reh: { n: 14, m: [3, 7], rad: 24, v: 0.8, run: 14, s: 1.15, c: [0xffffff, 0xf0dcc8], hop: 1, ok: (h, s, d) => h > 11 && h < 330 && s < 0.35 && d < 0.2 },
  steinbock: { n: 11, m: [3, 7], rad: 18, v: 0.5, run: 9, s: 1.25, c: [0xffffff, 0xe0d2c0], hop: 1, ok: (h, s, d) => h > 230 && h < 560 && s < 0.62 && d < 0.3 },
  fuchs: { n: 12, m: [1, 2], rad: 22, v: 1.3, run: 12, s: 1.2, c: [0xffffff], ok: (h, s, d) => h > 9 && h < 260 && s < 0.35 && d < 0.4 },
  hase: { n: 14, m: [4, 9], rad: 16, v: 1, run: 11, s: 1.25, c: [0xffffff, 0xd9cdbd], hop: 2, ok: meadow },
  kamel: { n: 9, m: [4, 8], rad: 26, v: 0.8, run: 9, s: 1.25, c: [0xffffff, 0xeed7b6], ok: (h, s, d) => h > 20 && s < 0.22 && d > 0.7 },
  baer: { n: 6, m: [1, 3], rad: 20, v: 0.6, run: 8, s: 1.25, c: [0xffffff, 0xc9b4a2], ok: (h, s, d) => h > 120 && h < 420 && s < 0.4 && d < 0.2 },
};
const SEE = 1500; // weiter weg sieht man sie nicht mehr
// Blick nach -z: Laufrichtung zu einem Ziel (dx, dz)
const face = (dx, dz) => Math.atan2(-dx, -dz);
export class Animals {
  constructor(scene, mat, farms = []) {
    const R = rng(365); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.sets = []; this.total = 0; const cc = new THREE.Color(), taken = [];
    for (const [id, K] of Object.entries(KIND)) {
      const herds = farms.filter((f) => f.kind === id).map((f) => ({ ...f }));
      for (let t = 0, k = 0; t < 6000 && k < K.n; t++) {
        const x = (R() - 0.5) * 8800, z = (R() - 0.5) * 8600, h = heightAt(x, z); if (h < 9 || !K.ok(h, slopeAt(x, z, 18), dryness(x, z)) || nearAirport(x, z, 150) || placeAt(x, z, 45) || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 950 || taken.some((o) => Math.hypot(o[0] - x, o[1] - z) < 190)) continue;
        taken.push([x, z]); herds.push({ x, z, n: Math.round(K.m[0] + R() * (K.m[1] - K.m[0])), rad: K.rad }); k++;
      }
      const n = herds.reduce((s, h) => s + h.n, 0); if (!n) continue;
      const im = new THREE.InstancedMesh(M(SHAPE[id]()), mat, n); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, cc.set(0xffffff)); im.instanceColor.setUsage(THREE.DynamicDrawUsage); im.count = 0; scene.add(im); this.total += n;
      for (const h of herds) {
        h.y = heightAt(h.x, h.z); h.l = [...Array(h.n)].map((_, i) => { const a = R() * 6.28, d = Math.sqrt(R()) * h.rad * 0.85; cc.set(K.c[Math.floor(R() * K.c.length)]).multiplyScalar(0.9 + R() * 0.12); return { x: h.x + Math.cos(a) * d, z: h.z + Math.sin(a) * d, a: R() * 6.28, to: R() * 6.28, w: R() * 6, walk: R() > 0.5, fear: 0, ph: R() * 6.28, s: K.s * (i && i % 4 === 0 ? 0.62 : 0.92 + R() * 0.16), c: [cc.r, cc.g, cc.b] }; }); // jedes vierte ist ein Jungtier
      }
      this.sets.push({ id, K, im, herds });
    }
  }
  move(o, h, K, dt, t, p, low) {
    if (low) { const ax = o.x - p.x, az = o.z - p.z; if (ax * ax + az * az < 9000) { o.fear = 2.2 + (o.ph % 1); o.to = face(ax, az); } }
    o.fear = Math.max(0, o.fear - dt); if ((o.w -= dt) < 0) { o.walk = !o.walk; o.w = 2 + ((o.ph * 7 + t) % 5); if (!o.fear) o.to = o.a + Math.sin(t * 3.1 + o.ph * 9) * 1.6; }
    const rx = h.x - o.x, rz = h.z - o.z; if (Math.hypot(rx, rz) > h.rad * (h.fix ? 0.95 : o.fear > 0 ? 2.4 : 1)) o.to = face(rx, rz); // zurück zur Herde
    o.go = o.fear > 0 ? K.run : o.walk ? K.v : 0; if (!o.go) return;
    const da = Math.atan2(Math.sin(o.to - o.a), Math.cos(o.to - o.a)); o.a += clamp(da, -1, 1) * Math.min(1, dt * (o.fear > 0 ? 7 : 1.6));
    const nx = o.x - Math.sin(o.a) * o.go * dt, nz = o.z - Math.cos(o.a) * o.go * dt, y = heightAt(nx, nz); if (y > 3 && Math.abs(y - heightAt(o.x, o.z)) < o.go * dt * 1.2 + 0.02) { o.x = nx; o.z = nz; } else o.to = o.a + 2.2; // kein Schritt ins Wasser oder über Klippen
  }
  update(dt, t, p, speed) {
    dt = Math.min(dt, 0.1);
    for (const { K, im, herds } of this.sets) {
      let k = 0; const col = im.instanceColor.array;
      for (const h of herds) {
        const d2 = (h.x - p.x) ** 2 + (h.z - p.z) ** 2 + (h.y - p.y) ** 2; if (d2 > SEE * SEE) continue; const live = dt > 0 && d2 < 490000, low = p.y - h.y < 75 && d2 < 36000 && speed > 12;
        for (const o of h.l) {
          if (live) this.move(o, h, K, dt, t, p, low);
          const run = o.fear > 0, st = t * (run ? 13 : 6) + o.ph, hop = o.go ? Math.abs(Math.sin(st)) * (run ? 0.2 + 0.28 * (K.hop || 0) : 0.05 * (1 + (K.hop || 0))) : 0;
          this.p.set(o.x, heightAt(o.x, o.z) - 0.06 + hop, o.z); this.e.set(o.go ? Math.cos(st) * (run ? 0.13 : 0.03) : Math.max(0, Math.sin(t * 0.4 + o.ph * 5) - 0.6) * -0.22, o.a, 0);
          im.setMatrixAt(k, this.m.compose(this.p, this.q.setFromEuler(this.e), this.s.setScalar(o.s))); col[k * 3] = o.c[0]; col[k * 3 + 1] = o.c[1]; col[k * 3 + 2] = o.c[2]; k++;
        }
      }
      im.count = k; im.visible = k > 0; if (k) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    }
  }
}
