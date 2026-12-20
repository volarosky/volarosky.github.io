import * as THREE from 'three';
import { heightAt, inCanyon, ROADS } from './world.js';
import { MAP } from './maps/index.js';
import { lok, waggon, kutsche } from './western.js';
import { part, M, box, cyl, ico } from './props.js';

// Strassen zwischen den Orten: Band auf dem Boden, Brücken über Wasser, Waldwege aus Erde. Dazu fahren Autos.
export class Roads {
  constructor(scene, mat, roadMat, solid, anim, gates) {
    this.parts = []; this.len = []; const D = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    for (const r of ROADS) {
      const l = r.l, n = l.length, side = l.map((p, i) => { const [x, z] = D(l[Math.max(0, i - 1)], l[Math.min(n - 1, i + 1)]); return [-z, x]; }), S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y, l[i].z - l[i - 1].z)); r.s = S; r.side = side;
      for (let from = 0; from < n - 1; from += 40) { // Stücke zu 400 m
        const to = Math.min(n - 1, from + 40), o = l[from], pos = [], col = [], c = new THREE.Color(), tri = (a, b, d, h) => { c.set(h); for (const v of [a, b, d]) { pos.push(v[0] - o.x, v[1], v[2] - o.z); col.push(c.r, c.g, c.b); } };
        const at = (i, t, off, up) => { const a = l[i], b = l[Math.min(n - 1, i + 1)], s = side[i], q = side[Math.min(n - 1, i + 1)], x = a.x + (b.x - a.x) * t + (s[0] + (q[0] - s[0]) * t) * off, z = a.z + (b.z - a.z) * t + (s[1] + (q[1] - s[1]) * t) * off, y = a.y + (b.y - a.y) * t; return [x, (a.air && b.air ? y : Math.max(y, heightAt(x, z))) + up, z]; };
        const strip = (i, t0, t1, a, b, up, h) => { const A = at(i, t0, a, up), B = at(i, t0, b, up), C = at(i, t1, a, up), E = at(i, t1, b, up); tri(A, B, C, h); tri(B, E, C, h); };
        for (let i = from; i < to; i++) {
          const w = r.w / 2, erde = r.weg || MAP.western, q = r.rail ? [0x8a7a66, 0x94836d][i % 2] : MAP.western ? [0xb98d5e, 0xc2976a][i % 2] : r.weg ? [0xa98a5f, 0xb79a6c][i % 2] : 0x565d63;
          for (const [t0, t1] of [[0, 0.5], [0.5, 1]]) { strip(i, t0, t1, -w, 0, 0.22, q); strip(i, t0, t1, 0, w, 0.22, q); }
          if (r.rail) { for (let k = 0; k < 5; k++) strip(i, k / 5, k / 5 + 0.07, -1.5, 1.5, 0.34, 0x5c4330); for (const s of [-1, 1]) strip(i, 0, 1, s * 0.95 - 0.12, s * 0.95 + 0.12, 0.46, 0xc9ced2); }
          if (!erde) { if (i % 2) strip(i, 0.1, 0.6, -0.14, 0.14, 0.3, 0xf4f1e6); for (const s of [-1, 1]) strip(i, 0, 1, s * (w - 0.45) - 0.1, s * (w - 0.45) + 0.1, 0.3, 0xf4f1e6); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, roadMat); m.receiveShadow = true; m.position.set(o.x, 0, o.z); scene.add(m); this.parts.push({ m, x: l[(from + to) >> 1].x, z: l[(from + to) >> 1].z });
      }
      this.bridges(r, scene, mat, solid, gates); if (r.rail) this.zug(r, scene, mat, anim);
    }
    // Autos: hin auf der einen Seite, zurück auf der anderen
    const R = ROADS.filter((r) => !r.weg && !r.rail), list = []; R.forEach((r) => { const L = r.s.at(-1), k = Math.max(2, Math.round(L / (MAP.western ? 240 : 95))); for (let i = 0; i < k; i++) list.push({ r, L, o: (i / k) * 2 * L, v: 13 + (i % 3) * 1.5 }); });
    const wheel = [-1, 1].flatMap((s) => [-1.35, 1.35].map((z) => part(cyl(0.38, 0.38, 0.24, 8), 0x16191c, s * 0.85, 0.38, z, 0, 0, Math.PI / 2))), car = M([part(box(1.8, 0.8, 4.2), 0xffffff, 0, 0.75), part(box(1.6, 0.75, 2.1), 0x4b5c68, 0, 1.45, 0.2), part(box(1.5, 0.1, 1.9), 0xffffff, 0, 1.85, 0.2), ...wheel]);
    const bus = M([part(box(2.4, 2.5, 8.6), 0xffffff, 0, 1.75), part(box(2.45, 0.9, 7.4), 0x36566b, 0, 2.2, 0), ...[-1, 1].flatMap((s) => [-2.7, 2.7].map((z) => part(cyl(0.5, 0.5, 0.3, 8), 0x16191c, s * 1.1, 0.5, z, 0, 0, Math.PI / 2)))]);
    const C = [0xe5484d, 0x0072fe, 0xfacc15, 0xf6f7f8, 0x22b573, 0x2b3238, 0xfb923c], K = [0xffffff, 0xe8cfa8, 0xcf9a78], cc = new THREE.Color(), mk = (g, l) => { if (!l.length) return null; const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach((_, i) => im.setColorAt(i, cc.set(MAP.western ? K[i % 3] : C[(i * 3) % C.length]))); im.frustumCulled = false; im.castShadow = true; scene.add(im); return im; };
    const A = list.filter((_, i) => i % 6), B = list.filter((_, i) => !(i % 6)), sets = MAP.western ? [[mk(kutsche(), list), list]] : [[mk(car, A), A], [mk(bus, B), B]], TV = MAP.western ? 8 : 13, o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    anim.push((t) => { for (const [im, l] of sets) { if (!im) continue; l.forEach((c, k) => {
      let s = (t * TV + c.o) % (2 * c.L), back = s > c.L; if (back) s = 2 * c.L - s; const S = c.r.s; let i = c.i ?? 0; while (i > 0 && S[i] > s) i--; while (i < S.length - 2 && S[i + 1] < s) i++; c.i = i;
      const a = c.r.l[i], b = c.r.l[i + 1], u = (s - S[i]) / (S[i + 1] - S[i] || 1), q = c.r.side[i], e = c.r.side[i + 1], d = back ? -1 : 1, off = 1.9 * d; o.position.set(a.x + (b.x - a.x) * u + (q[0] + (e[0] - q[0]) * u) * off, a.y + (b.y - a.y) * u + 0.25, a.z + (b.z - a.z) * u + (q[1] + (e[1] - q[1]) * u) * off);
      o.rotation.set(Math.asin(Math.max(-0.6, Math.min(0.6, ((b.y - a.y) / (S[i + 1] - S[i] || 1)) * d))), Math.atan2(-(b.x - a.x) * d, -(b.z - a.z) * d), 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); }); im.instanceMatrix.needsUpdate = true; } });
  }
  zug(r, scene, mat, anim) { // Dampflok mit fünf Wagen fährt im Kreis, Rauch zieht hinterher
    const S = r.s, L = S.at(-1), l = r.l, A = new THREE.Vector3(), B = new THREE.Vector3(), at = (s, v) => { s = ((s % L) + L) % L; let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m] > s ? (b = m) : (a = m); } const u = (s - S[a]) / (S[b] - S[a] || 1); return v.set(l[a].x + (l[b].x - l[a].x) * u, l[a].y + (l[b].y - l[a].y) * u + 0.45, l[a].z + (l[b].z - l[a].z) * u); };
    const C = [0xa33b2c, 0x2f5d4a, 0xc08a3e, 0x2f4f7a, 0xa33b2c], W = waggon(), T = [0, 1].flatMap((k) => [lok(), ...C.map(() => W)].map((g, i) => { const m = new THREE.Mesh(g, i ? mat.clone() : mat); if (i) m.material.color.set(C[i - 1]); m.castShadow = true; scene.add(m); return { m, o: (k * L) / 2 - i * 10.6 }; }));
    const n = 36, im = new THREE.InstancedMesh(ico(1, 1), new THREE.MeshLambertMaterial({ color: 0xe8e4de, transparent: true, opacity: 0.62, depthWrite: false }), n), q = new THREE.Object3D(); im.frustumCulled = false; scene.add(im);
    anim.push((t) => { const s0 = t * 17; for (const { m, o } of T) { at(s0 + o + 4, A); at(s0 + o - 4, B); m.position.copy(A).add(B).multiplyScalar(0.5); if (this.p) m.position.y += Math.max(0, Math.hypot(m.position.x - this.p.x, m.position.z - this.p.z) - 600) * 0.0035; m.rotation.set(Math.atan2(A.y - B.y, Math.hypot(A.x - B.x, A.z - B.z)), Math.atan2(B.x - A.x, B.z - A.z), 0, 'YXZ'); }
      for (let i = 0; i < n; i++) { const k = i % 2, u = ((t * 0.28 + (i >> 1) / (n / 2)) % 1), s = (0.7 + u * 4.6) * Math.min(1, (1 - u) * 3); at(s0 + (k * L) / 2 + 3 - (u / 0.28) * 17, A); q.position.set(A.x + Math.sin(i * 3) * u * 3, A.y + 6.4 + u * 15, A.z + Math.cos(i * 5) * u * 3); q.scale.setScalar(Math.max(0.01, s)); q.updateMatrix(); im.setMatrixAt(i, q.matrix); } im.instanceMatrix.needsUpdate = true; });
  }
  bridges(r, scene, mat, solid, gates) {
    const l = r.l; for (let i = 0; i < l.length - 1; i++) {
      if (!l[i].air) continue; let j = i; while (j < l.length - 1 && l[j + 1].air) j++; const o = l[i], g = [], w = r.w + (r.weg ? 0.6 : 2), L = (j - i) * 10; let wet = false;
      for (let k = Math.max(0, i - 1); k < Math.min(l.length - 1, j + 1); k++) {
        const a = l[k], b = l[k + 1], d = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z), pitch = -Math.atan2(b.y - a.y, d), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = (a.y + b.y) / 2, put = (q, u, v) => { q.rotateX(pitch); q.rotateY(yaw); return part(q, u, x - o.x, y + v, z - o.z); };
        const holz = r.weg || MAP.western; g.push(put(box(w, 1, d + 0.6), holz ? 0x8a5f3c : 0xc9c5bb, -0.42)); for (const s of [-1, 1]) g.push(put(box(0.25, 0.9, d + 0.4).translate(s * (w / 2 - 0.15), 0, 0), r.weg ? 0xc8402f : holz ? 0x6b4a2f : 0xe9e5da, 0.55)); solid(x, z, w / 2, d / 2 + 0.5, y - 1.2, y + 1.4, yaw);
        const gr = heightAt(a.x, a.z); if (gr < 0) wet = true; if (MAP.western) { if ((k - i) % 2 === 0 && a.y - gr > 2 && inCanyon(a.x, a.z) > 0.04) { const h = a.y - Math.max(gr, -8) + 1, e = w * 0.5 + h * 0.07, s = r.side[k]; for (const q of [-1, 1]) { const m = new THREE.Object3D(); m.position.set(a.x - o.x + s[0] * q * (w * 0.4 + e) * 0.5, a.y - h / 2 - 0.8, a.z - o.z + s[1] * q * (w * 0.4 + e) * 0.5); m.lookAt(a.x - o.x + s[0] * q * w * 0.4, a.y - 0.8, a.z - o.z + s[1] * q * w * 0.4); m.updateMatrix(); const b = part(box(0.9, 0.9, h), 0x7c5636); b.applyMatrix4(m.matrix); g.push(b); } for (let y = 9; y < h; y += 13) g.push(part(box(w * 0.8 + y * 0.14, 0.7, 0.7), 0x8a6240, a.x - o.x, a.y - y, a.z - o.z, 0, yaw)); } }
        else if ((k - i) % 4 === 2 && a.y - gr > 2) { const h = a.y - Math.max(gr, -12); g.push(part(box(w * 0.62, h, 1.6), 0xb7b2a6, a.x - o.x, a.y - h / 2 - 0.6, a.z - o.z, 0, yaw)); }
      }
      // Lange Brücken über Wasser bekommen zwei rote Pylone mit Seilen
      if (wet && L >= 190 && !r.rail) { const ks = [i + Math.round((j - i) * 0.27), i + Math.round((j - i) * 0.73)], H = 46, T = []; for (const k of ks) { const a = l[k], s = r.side[k], yaw = Math.atan2(l[k + 1].x - a.x, l[k + 1].z - a.z); for (const e of [-1, 1]) { const x = a.x + s[0] * e * (w / 2 + 1.2), z = a.z + s[1] * e * (w / 2 + 1.2); g.push(part(box(2, H + 22, 2.6), 0xc8402f, x - o.x, a.y + H / 2 - 11, z - o.z, 0, yaw)); solid(x, z, 1.4, 1.6, -5, a.y + H, yaw); T.push([x, a.y + H - 1, z, k, e]); } for (const y of [H - 2, H * 0.55]) g.push(part(box(w + 4, 2, 2), 0xd9503c, a.x - o.x, a.y + y, a.z - o.z, 0, yaw)); solid(a.x, a.z, w / 2 + 2, 1.4, a.y + H * 0.55 - 1, a.y + H * 0.55 + 1, yaw); }
        const line = (p, q) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), m = new THREE.Object3D(); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); m.updateMatrix(); const c = part(box(0.22, 0.22, a.distanceTo(b)), 0xf0e2c8); c.applyMatrix4(m.matrix); c.translate(-o.x, 0, -o.z); g.push(c); };
        for (const [x, y, z, k, e] of T) for (const q of [-9, -7, -5, -3, 3, 5, 7, 9]) { const p = l[k + q]; if (!p) continue; const s = r.side[k + q]; line([x, y, z], [p.x + s[0] * e * (w / 2 - 0.2), p.y + 0.6, p.z + s[1] * e * (w / 2 - 0.2)]); }
        const m = (i + j) >> 1, p = l[m], s = r.side[m]; if (p.y > 8.5) gates.push({ name: 'Unter der Brücke durch!', pts: 500, x: p.x, z: p.z, nx: s[0], nz: s[1], half: (j - i) * 2, y0: 0, y1: p.y - 1 }); }
      const m = new THREE.Mesh(M(g), mat); m.position.set(o.x, 0, o.z); m.castShadow = m.receiveShadow = true; scene.add(m); i = j;
    }
  }
  // In der Ferne leicht anheben: das grobe Gelände darf das Band nicht verschlucken
  update(p) { this.p = p; for (const q of this.parts) { const d = Math.hypot(q.x - p.x, q.z - p.z); q.m.visible = d < 4200; q.m.position.y = Math.max(0, d - 600) * 0.0035; } }
}
