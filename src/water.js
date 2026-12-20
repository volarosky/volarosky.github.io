import * as THREE from 'three';
import { heightAt } from './world.js';
import { MAP } from './maps/index.js';
import { part, M, box, cyl, cone, ico } from './props.js';
import { rng } from './util.js';

// Leben auf dem Wasser: Schiffe auf festen Routen, Fischerboote, Schnellboote, Schwäne, springende Fische, Schildkröten, Buckelwale
const hide = new THREE.Matrix4().makeScale(0, 0, 0);
export class Water {
  constructor(scene, mat, fx) {
    this.fx = fx; this.mat = mat; this.scene = scene; const R = (this.r = rng(77)), used = []; this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.sets = [];
    // Stelle mit genug Wasser rundherum; near = höchstens so weit vom Land weg
    const spot = (rad, near, gap) => { for (let t = 0; t < 900; t++) { const x = (R() - 0.5) * 9200, z = (R() - 0.5) * 9000; let ok = heightAt(x, z) < -3, land = !near; for (let q = 0; q < 10 && ok; q++) { const c = Math.cos(q * 0.628), s = Math.sin(q * 0.628); if (heightAt(x + c * rad, z + s * rad) > -2.5) ok = false; if (!land && heightAt(x + c * near, z + s * near) > 1) land = true; } if (ok && land && !used.some((u) => Math.hypot(u[0] - x, u[1] - z) < gap + u[2])) { used.push([x, z, rad * 0.5]); return [x, z]; } } return null; };
    const add = (id, geo, l, col) => { const im = new THREE.InstancedMesh(geo, mat, l.length), c = new THREE.Color(); im.frustumCulled = false; im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); l.forEach((_, i) => { im.setColorAt(i, c.set(col[i % col.length])); im.setMatrixAt(i, hide); }); scene.add(im); this.sets.push({ id, im, l }); };
    const many = (n, rad, near, gap, f) => { const l = []; for (let i = 0; i < n; i++) { const p = spot(rad, near, gap); if (p) l.push(...f(p[0], p[1], i)); } return l; };
    const rumpf = (w, l, h, c) => part(new THREE.CylinderGeometry(w * 0.5, w * 0.34, h, 4, 1).rotateY(Math.PI / 4).scale(1.41, 1, (l / w) * 1.2), c, 0, h * 0.2);
    // Fischerboote mit Kajüte, Mast und Laterne
    add('boot', M([rumpf(3.2, 10, 1.9, 0xffffff), part(cone(1.6, 3, 4).rotateY(Math.PI / 4), 0xffffff, 0, 0.6, -6.4, -Math.PI / 2), part(box(2.2, 1.9, 2.8), 0xf5efe2, 0, 2.1, 1.4), part(box(2.26, 0.7, 2.2), 0x36566b, 0, 2.5, 1.3), part(box(2.7, 0.25, 3.3), 0xc8402f, 0, 3.15, 1.4), part(cyl(0.09, 0.12, 5.4, 5), 0x6b4a2f, 0, 3.8, -1.6), part(ico(0.34, 1), 0xffd98a, 0, 5.6, -1.2), part(box(2.4, 0.35, 2), 0x4fa08a, 0, 1.2, -3.6)]), many(85, 34, 620, 60, (x, z) => [{ x, z, a: R() * 6.28, rad: 14 + R() * 14, v: 0.05 + R() * 0.05, s: 1.15 }]), [0xffffff, 0x5aa0d8, 0xe9dfc8, 0x3f8f7a, 0xf0a060]);
    // Schnellboote mit Gischt
    add('flitz', M([rumpf(2.6, 8, 1.2, 0xffffff), part(cone(1.35, 3.4, 4).rotateY(Math.PI / 4), 0xffffff, 0, 0.35, -5.6, -Math.PI / 2), part(box(1.9, 0.7, 1.6), 0x24323c, 0, 1.2, -0.4, -0.5), part(ico(0.4, 1), 0xf2c9a0, 0, 1.7, 1)]), many(16, 190, 700, 130, (x, z, i) => [{ x, z, a: R() * 6.28, rad: 150, v: (21 + R() * 6) / 150, dir: i % 2 ? 1 : -1, s: 1.35 }]), [0xe5484d, 0x0072fe, 0xfacc15, 0xffffff, 0xff4fa0]);
    // Schwäne und Enten in Gruppen, auch auf den Seen
    const duck = []; for (const l of MAP.lakes) for (let k = 0; k < 2; k++) { const a = k * 3 + 1, x = l.x + Math.cos(a) * l.r * 0.28, z = l.z + Math.sin(a) * l.r * 0.28; for (let i = 0; i < 9; i++) duck.push({ x: x + (R() - 0.5) * 34, z: z + (R() - 0.5) * 34, a: R() * 6.28, rad: 5 + R() * 9, v: 0.05 + R() * 0.05, s: 1.25 }); } duck.push(...many(13, 30, 190, 60, (x, z) => [...Array(7)].map(() => ({ x: x + (R() - 0.5) * 26, z: z + (R() - 0.5) * 26, a: R() * 6.28, rad: 4 + R() * 7, v: 0.06, s: 1.2 }))));
    add('schwan', M([part(ico(0.7, 1).scale(0.85, 0.62, 1.35), 0xffffff, 0, 0.35), part(cyl(0.1, 0.15, 1.1, 6), 0xffffff, 0, 1, -0.75, 0.25), part(ico(0.2, 1).scale(0.9, 0.9, 1.3), 0xffffff, 0, 1.55, -0.95), part(cone(0.08, 0.3, 5), 0xf59030, 0, 1.5, -1.28, -Math.PI / 2), part(cone(0.35, 0.7, 4), 0xffffff, 0, 0.65, 0.95, 0.9)]), duck, [0xffffff, 0xffffff, 0xf1efe8, 0x8a7358]);
    // Fischschwärme, die springen; Schildkröten
    add('fisch', M([part(ico(0.5, 1).scale(0.5, 0.75, 1.9), 0xffffff), part(cone(0.5, 0.8, 4).scale(0.3, 1, 1), 0xffffff, 0, 0, 1.15, -Math.PI / 2)]), many(22, 40, 500, 60, (x, z) => [...Array(8)].map(() => ({ x: x + (R() - 0.5) * 26, z: z + (R() - 0.5) * 26, a: R() * 6.28, o: R(), p: 0.16 + R() * 0.08, s: 0.95 }))), [0xbfd6e2, 0xff8a4a, 0xbfd6e2, 0xf3f6f8]);
    add('turtle', M([part(ico(1, 1).scale(0.95, 0.42, 1.2), 0x5f7d45, 0, 0.15), part(ico(0.32, 1), 0x8aa05e, 0, 0.2, -1.4), ...[-1, 1].flatMap((s) => [part(box(1.3, 0.12, 0.5), 0x8aa05e, s * 1.2, 0, -0.6, 0, s * 0.5), part(box(0.7, 0.12, 0.4), 0x8aa05e, s * 0.9, 0, 0.9, 0, -s * 0.5)])]), many(20, 30, 260, 50, (x, z) => [{ x, z, a: R() * 6.28, rad: 12 + R() * 14, v: 0.035, s: 1.35 }]), [0xffffff, 0xe6dcb8]);
    // Buckelwale: kommen hoch, springen und klatschen zurück
    this.wale = many(6, 120, 1300, 500, (x, z) => [{ x, z, a: R() * 6.28, o: R() * 26, last: -99, up: false }]).map((w) => { const m = new THREE.Mesh(this.geoWal ||= M([part(ico(5, 2).scale(0.9, 0.85, 2.5), 0x3a5a72), part(ico(4.4, 1).scale(0.85, 0.7, 2.3), 0xdfe8ec, 0, -1.4, -1), part(box(11, 0.5, 2.8), 0x2c4a60, 0, 0.4, 13.8), part(cyl(0.6, 2, 6, 7), 0x3a5a72, 0, 0.2, 11.5, Math.PI / 2), ...[-1, 1].map((s) => part(box(8, 0.5, 2.2), 0xdfe8ec, s * 6.5, -1.2, -2.5, 0, s * 0.35, s * -0.35))]), mat); m.castShadow = true; m.visible = false; scene.add(m); return { ...w, m }; });
    // Grosse Schiffe auf ihren Runden
    const dampfer = M([part(box(17, 7, 78), 0xffffff, 0, 2.6), part(cone(8.6, 15, 4).rotateY(Math.PI / 4).scale(1.38, 1, 0.56), 0xffffff, 0, 2.7, -46.4, -Math.PI / 2), part(box(17.3, 1.6, 78.3), 0xff5f95, 0, 1), ...[0, 1, 2, 3].flatMap((k) => [part(box(14.5 - k, 3, 58 - k * 7), 0xfafbfc, 0, 7.6 + k * 3.1, 4), part(box(14.8 - k, 1, 56 - k * 7), 0x36566b, 0, 7.8 + k * 3.1, 4)]), part(cyl(2.2, 2.6, 7, 10), 0xff5f95, 0, 22, 16), part(box(6, 0.2, 10), 0x4fc3e8, 0, 18.4, -4)]);
    const faehre = M([part(box(11, 4.6, 36), 0xf7f9fa, 0, 1.8), part(cone(5.5, 12, 4).rotateY(Math.PI / 4).scale(1.4, 1, 0.45), 0xf7f9fa, 0, 1.8, -23, -Math.PI / 2), part(box(11.2, 1.2, 36.2), 0x0072fe, 0, 0.8), part(box(9.4, 3.2, 24), 0xffffff, 0, 5.6, 3), part(box(9.6, 1.1, 22), 0x27506e, 0, 5.9, 3), part(box(7, 2.6, 5), 0xffffff, 0, 8.4, -5), part(cyl(1.2, 1.4, 4, 9), 0xfacc15, 0, 9, 8)]);
    const frachter = M([part(box(16, 7, 84), 0x1f3a4d, 0, 2.2), part(cone(8, 20, 4).rotateY(Math.PI / 4).scale(1.4, 1, 0.5), 0x1f3a4d, 0, 2.2, -51, -Math.PI / 2), part(box(16.2, 1.6, 84.2), 0xb5382c, 0, -0.4), part(box(13, 12, 8), 0xf4f6f7, 0, 11, 36), ...[0, 1, 2, 3, 4].flatMap((z) => [0, 1, 2].map((x) => part(box(4.6, 3.8 * (1 + ((z + x) % 3)), 10), [0xfb923c, 0x22b573, 0x8b5cf6, 0x0072fe, 0xfacc15, 0xd43f4f][(z * 2 + x) % 6], (x - 1) * 4.9, 5.6 + 1.9 * (1 + ((z + x) % 3)), -34 + z * 12)))]);
    this.ships = (MAP.ships || []).flatMap((p) => { const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'), L = c.getLength(); return [dampfer, faehre, frachter, faehre].map((g, i) => { const m = new THREE.Mesh(g, mat); m.castShadow = true; scene.add(m); return { m, c, L, o: i / 4, v: 9, w: 0 }; }); });
    this.p = new THREE.Vector3(); this.q = new THREE.Vector3();
  }
  update(dt, t, p, live, give) {
    const o = this.o, put = (im, i, x, y, z, yaw, pitch, roll, s) => { o.position.set(x, y, z); o.rotation.set(pitch, yaw, roll); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); };
    for (const { id, im, l } of this.sets) {
      const far = { boot: 3600, flitz: 3600, schwan: 1000, fisch: 900, turtle: 800 }[id]; let n = 0;
      for (let i = 0; i < l.length; i++) {
        const b = l[i], d = Math.hypot(b.x - p.x, b.z - p.z); if (d > far) { if (!b.off) { b.off = true; im.setMatrixAt(i, hide); n++; } continue; } b.off = false; n++;
        if (id === 'fisch') { const u = (t * b.p + b.o) % 1, up = u < 0.2, y = up ? Math.sin((u / 0.2) * Math.PI) * 2.6 - 0.2 : -4; if (up !== b.up) { b.up = up; if (d < 320) this.fx.emit(3, b.x + Math.sin(-b.a) * (up ? 0 : 4), 0.2, b.z, { c: [0xffffff, 0xd8f2fa], s: 0.3, v: 1.3, up: 2.6, g: 11, l: 0.5 }); } const k = up ? u / 0.2 : 0; put(im, i, b.x - Math.sin(b.a) * k * 4, y, b.z - Math.cos(b.a) * k * 4, b.a, Math.cos(k * Math.PI) * 0.9, 0, b.s); continue; }
        const dir = b.dir || 1, a = b.a + t * b.v * dir, x = b.x + Math.cos(a) * b.rad, z = b.z + Math.sin(a) * b.rad, yaw = Math.atan2(Math.sin(a) * dir, -Math.cos(a) * dir);
        if (id === 'flitz') { put(im, i, x, 0.35 + Math.sin(t * 5 + i) * 0.16, z, yaw, 0.1 + Math.sin(t * 5 + i) * 0.04, dir * 0.16, b.s); if (d < 1500 && (b.w = (b.w || 0) - dt) < 0) { b.w = 0.05; this.fx.emit(2, x + Math.sin(yaw) * 7, 0.3, z + Math.cos(yaw) * 7, { c: [0xffffff], s: 0.9, v: 2, up: 2.4, g: 7, l: 0.9, grow: 1.4 }); } }
        else put(im, i, x, (id === 'boot' ? 0.25 : 0) + Math.sin(t * 1.1 + i) * (id === 'boot' ? 0.22 : 0.06), z, yaw, 0, id === 'boot' ? Math.sin(t * 0.9 + i * 2) * 0.05 : 0, b.s);
      }
      if (n) im.instanceMatrix.needsUpdate = true;
    }
    for (const w of this.wale) { const d = Math.hypot(w.x - p.x, w.z - p.z), u = ((t + w.o) % 26) / 4; w.m.visible = d < 3200 && u < 1; if (!w.m.visible) { w.up = false; continue; } const k = u * 34 - 17, y = Math.sin(u * Math.PI) * 19 - 9; w.m.position.set(w.x - Math.sin(w.a) * k, y, w.z - Math.cos(w.a) * k); w.m.rotation.set(Math.cos(u * Math.PI) * 0.95, w.a, Math.sin(u * 3) * 0.5, 'YXZ');
      const at = u > 0.12 && u < 0.2 ? 1 : u > 0.82 ? 2 : 0; if (at && w.up !== at) { w.up = at; this.fx.emit(26, w.m.position.x, 0.5, w.m.position.z, { c: [0xffffff, 0xd8f2fa], s: 1.9, v: 9, up: 13, g: 11, l: 1.6, grow: 1.5 }); } if (live && d < 260 && p.y < 160 && t - w.last > 60) { w.last = t; give('Walsprung gesehen', 300); } }
    for (const s of this.ships) { const u = (s.o + (t * s.v) / s.L) % 1, a = s.c.getPointAt(u, this.p), b = s.c.getPointAt((u + 0.004) % 1, this.q); s.m.position.set(a.x, Math.sin(t * 0.5 + s.o * 9) * 0.25, a.z); s.m.rotation.set(0, Math.atan2(a.x - b.x, a.z - b.z), Math.sin(t * 0.4 + s.o * 9) * 0.012); }
  }
}
