import * as THREE from 'three';
import { Eishoehle } from './eis.js';
import { heightAt, slopeAt, nearAirport, dryness, HALF } from './world.js';
import { MAP } from './maps/index.js';
import { part, M, box, cyl, cone, ico } from './props.js';
import { Animals } from './animals.js';
import { Water } from './water.js';
import { Praerie } from './western.js';
import { rng, clamp, damp } from './util.js';

// Leben auf der Insel: Vogelschwärme, Adler, Delfine, ein Wal, Schafe, Schiffe, andere Flieger, Lichter in der Nacht
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), FW = V(0, 0, -1), hide = new THREE.Matrix4().makeScale(0, 0, 0);
const KIND = {
  moewe: { c: 0xf6f8fa, w: 0xe3e9ee, s: 1.5, v: 15, flap: 6, form: 0 }, gans: { c: 0x8a7358, w: 0x6d5a46, s: 1.9, v: 19, flap: 5, form: 1 },
  kranich: { c: 0xffffff, w: 0xf3f4f6, s: 2.4, v: 15, flap: 3.8, form: 1 }, kraehe: { c: 0x23272c, w: 0x2c3138, s: 1.2, v: 14, flap: 8, form: 0 }, flamingo: { c: 0xff8fa6, w: 0xf76f8e, s: 2.1, v: 16, flap: 4.5, form: 1 }, papagei: { c: 0xe8412f, w: 0x2f7df0, s: 1.2, v: 17, flap: 10, form: 0 }, adler: { c: 0x5b3f28, w: 0x6f4e31, s: 3.2, v: 12, flap: 1.1, form: 2 },
};
// Schwärme: [Art, Anzahl, Mitte x, z, Höhe über Boden, Radius]
const FLOCK = MAP.birds;

export class Life {
  constructor(scene, fx, farms, solid) {
    this.scene = scene; this.fx = fx; this.r = rng(2024); this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.a = V(); this.b = V(); this.s = V();
    this.birds(); this.sea(); this.herd = new Animals(scene, this.mat, farms); this.ships(); if (MAP.ships) this.water = new Water(scene, this.mat, fx); if (MAP.hoehle) new Eishoehle(scene, solid); if (MAP.western) this.praerie = new Praerie(scene, this.mat, fx, solid); this.planes(); this.lamps();
  }
  inst(geo, n, shadow) { const im = new THREE.InstancedMesh(geo, this.mat, n); im.frustumCulled = false; im.castShadow = !!shadow; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) im.setMatrixAt(i, hide); this.scene.add(im); return im; }
  // ---------- Vögel ----------
  birds() {
    const R = this.r, n = FLOCK.reduce((s, f) => s + f[1], 0), white = 0xffffff, tri = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
    // Flügel mit Knick: innen breit, aussen spitz
    const wing = (s) => part(tri([0, 0, -0.28, s * 0.62, 0.1, -0.36, s * 0.6, 0.1, 0.12, 0, 0, -0.28, s * 0.6, 0.1, 0.12, 0, 0, 0.26, s * 0.62, 0.1, -0.36, s * 1.5, 0.02, 0.12, s * 0.6, 0.1, 0.12]), white);
    const body = M([part(ico(0.17, 1).scale(0.85, 0.8, 2.6), white), part(ico(0.13, 1), white, 0, 0.06, -0.48), part(cone(0.06, 0.2, 5), 0xffb03a, 0, 0.04, -0.66, -Math.PI / 2), part(box(0.24, 0.03, 0.34), white, 0, 0, 0.5)]);
    this.bB = this.inst(body, n); this.bL = this.inst(wing(-1), n); this.bR = this.inst(wing(1), n); const cc = new THREE.Color(); let k = 0;
    this.flocks = FLOCK.map(([id, m, x, z, h, rad]) => {
      const K = KIND[id], f = { id, K, i0: k, m, x, z, h, rad, a: R() * 6.28, dir: R() > 0.5 ? 1 : -1, y: 0, near: 0, last: -99, p: V(), l: [] };
      for (let i = 0; i < m; i++, k++) { const row = (i + 1) >> 1, sd = i % 2 ? 1 : -1; f.l.push({ ox: K.form === 1 ? sd * row * 3.4 : K.form === 2 ? i * 40 - 20 : (R() - 0.5) * 34, oy: K.form === 1 ? R() * 1.5 : (R() - 0.5) * 16, oz: K.form === 1 ? row * 3.1 : K.form === 2 ? i * 30 : (R() - 0.5) * 34, ph: R() * 6.28, sp: 0.85 + R() * 0.3, d: V(), v: V() }); for (const [im, c] of [[this.bB, K.c], [this.bL, K.w], [this.bR, K.w]]) im.setColorAt(k, cc.set(c).multiplyScalar(0.88 + R() * 0.2)); }
      f.y = Math.max(0, heightAt(x + Math.cos(f.a) * rad, z + Math.sin(f.a) * rad)) + h; return f;
    });
  }
  flock(f, dt, t, p, vel, night) {
    const K = f.K; f.a += ((K.v / f.rad) * dt) * f.dir; const c = Math.cos(f.a), s = Math.sin(f.a), wob = 1 + 0.22 * Math.sin(f.a * 3), x = f.x + c * f.rad * wob, z = f.z + s * f.rad * wob, ahead = f.a + (60 / f.rad) * f.dir, g = Math.max(0, heightAt(x, z), heightAt(f.x + Math.cos(ahead) * f.rad, f.z + Math.sin(ahead) * f.rad)); f.y = damp(f.y, g + f.h, 0.5, dt); f.p.set(x, f.y, z);
    const d = f.p.distanceTo(p), off = d > 3000 || (night && K.form !== 2 && f.id !== 'kraehe' && f.l.length % 2); if (off) { if (!f.off) { f.off = true; for (let i = 0; i < f.m; i++) for (const im of [this.bB, this.bL, this.bR]) im.setMatrixAt(f.i0 + i, hide); this.dirty = true; } return d; } f.off = false; this.dirty = true;
    const yaw = Math.atan2(s * f.dir, -c * f.dir), cy = Math.cos(yaw), sy = Math.sin(yaw); let low = 1e9; // Flugrichtung = Tangente des Kreises
    f.l.forEach((b, i) => {
      const ox = b.ox + Math.sin(t * 0.7 * b.sp + b.ph) * (K.form ? 0.5 : 4), oy = b.oy + Math.sin(t * 0.9 * b.sp + b.ph * 2) * (K.form ? 0.6 : 2.4), oz = b.oz, A = this.a.set(x + ox * cy + oz * sy + b.d.x, f.y + oy + b.d.y, z - ox * sy + oz * cy + b.d.z), q = A.distanceTo(p); low = Math.min(low, q);
      if (q < 34) { this.b.copy(A).sub(p).normalize(); b.v.addScaledVector(this.b, dt * 260 * (1 - q / 34)).addScaledVector(vel, dt * 0.35); b.v.y += dt * 22 * Math.sign(this.b.y || 1); } // erschrickt und weicht aus
      b.v.multiplyScalar(1 - Math.min(1, 1.3 * dt)).addScaledVector(b.d, -0.55 * dt); if (b.v.lengthSq() > 900) b.v.setLength(30); b.d.addScaledVector(b.v, dt); const gr = Math.max(0, heightAt(A.x, A.z)) + 3; if (A.y < gr) { b.d.y += gr - A.y; A.y = gr; }
      const fear = Math.min(1, b.v.length() / 9), gl = K.form === 2 ? Math.max(0, Math.sin(t * 0.5 + b.ph) - 0.7) * 3 : 0.45 + 0.55 * Math.sin(t * 0.8 + b.ph), fl = Math.sin(t * (K.flap + fear * 9) * 1.6 + b.ph) * (0.16 + 0.6 * Math.max(fear, gl)) + 0.1;
      this.q.setFromAxisAngle(UP, yaw + clamp(b.v.x * 0.02, -0.5, 0.5)).multiply(this.q2.setFromAxisAngle(FW, f.dir * (K.form === 2 ? 0.35 : 0.14))); this.s.setScalar(K.s); const m = this.m4.compose(A, this.q, this.s), k = f.i0 + i; this.bB.setMatrixAt(k, m); this.bL.setMatrixAt(k, this.t1.multiplyMatrices(m, this.t2.makeRotationZ(-fl))); this.bR.setMatrixAt(k, this.t1.multiplyMatrices(m, this.t2.makeRotationZ(fl)));
    });
    if (low < 46) f.near += dt; else f.near = Math.max(0, f.near - dt * 0.5); return d;
  }
  t1 = new THREE.Matrix4(); t2 = new THREE.Matrix4();
  // ---------- Meer ----------
  sea() {
    const R = this.r, g = M([part(ico(0.5, 2).scale(0.9, 0.95, 3.1), 0x5d7f96), part(ico(0.42, 1).scale(0.8, 0.6, 2.6), 0xdfe9ee, 0, -0.2, -0.1), part(cone(0.16, 0.8, 6), 0x5d7f96, 0, 0.02, -1.65, -Math.PI / 2), part(cone(0.24, 0.65, 4).scale(0.35, 1, 1), 0x4b6a80, 0, 0.62, 0.15, 0.5), part(box(1.25, 0.08, 0.4), 0x4b6a80, 0, 0, 1.6)]);
    this.pods = []; for (let t = 0; t < 900 && this.pods.length < (MAP.ships ? 16 : 9); t++) { const a = R() * 6.28, d = (MAP.ships ? 1700 : 2600) + R() * (MAP.ships ? 3200 : 2400), x = Math.cos(a) * d, z = Math.sin(a) * d; let ok = true; for (let q = 0; q < 12; q++) if (heightAt(x + Math.cos(q * 0.52) * 110, z + Math.sin(q * 0.52) * 110) > -5) ok = false; if (ok && !this.pods.some((p) => Math.hypot(p.x - x, p.z - z) < 900)) this.pods.push({ x, z, a: R() * 6.28, l: [...Array(5)].map((_, i) => ({ o: (R() - 0.5) * 12, b: i * 5 + R() * 3, up: false })), near: 0, last: -99 }); }
    this.dol = this.inst(g, this.pods.length * 5, true);
    const w = M([part(ico(5, 2).scale(0.95, 0.75, 2.6), 0x34566e), part(ico(4.5, 1).scale(0.85, 0.55, 2.4), 0xc9d8e0, 0, -1.5, -0.8), part(box(9, 0.5, 2.6), 0x2c4a60, 0, 0.8, 14.5), part(cyl(0.6, 1.9, 6, 7), 0x34566e, 0, 0.3, 12, Math.PI / 2)]); this.whale = new THREE.Mesh(w, this.mat); this.whale.castShadow = true; this.scene.add(this.whale); this.wh = { a: 2.2, blow: 0 };
  }
  ships() {
    const bow = (w, l, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.quadraticCurveTo(-w * 0.45, l * 0.6, 0, l); s.quadraticCurveTo(w * 0.45, l * 0.6, w / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2); };
    const ferry = M([part(box(15, 6, 62), 0xf7f9fa, 0, 2.6), part(bow(15, 18, 6), 0xf7f9fa, 0, -0.4, -31), part(bow(15.2, 18.2, 1.8), 0x0072fe, 0, 0.3, -31), part(box(15.2, 1.8, 62.2), 0x0072fe, 0, 1.2), part(box(13, 4.5, 44), 0xffffff, 0, 7.6, 4), part(box(13.2, 1.3, 42), 0x27506e, 0, 8, 4), part(box(11, 4, 26), 0xffffff, 0, 11.6, 2), part(box(11.2, 1.2, 24), 0x27506e, 0, 12, 2), part(box(10, 3, 7), 0xffffff, 0, 15, -8), part(box(10.2, 1.2, 6), 0x27506e, 0, 15.3, -8.4), part(cyl(2, 2.4, 7, 10), 0xfacc15, 0, 16.5, 11), part(cyl(2.05, 2.05, 1.4, 10), 0x121212, 0, 20, 11)]);
    const C = [0xfb923c, 0x22b573, 0x8b5cf6, 0x0072fe, 0xfacc15, 0xd43f4f], crates = []; for (let z = 0; z < 7; z++) for (let x = 0; x < 3; x++) for (let y = 0, n = 1 + ((z * 5 + x * 3) % 3); y < n; y++) crates.push(part(box(5.2, 4.2, 10.4), C[(z * 7 + x * 3 + y * 5) % 6], (x - 1) * 5.5, 8 + y * 4.4, -34 + z * 11));
    const cargo = M([part(box(19, 8, 110), 0x1f3a4d, 0, 2.5), part(bow(19, 22, 9.5), 0x1f3a4d, 0, -1.5, -55), part(bow(19.2, 22.2, 2), 0xb5382c, 0, -1.8, -55), part(box(19.2, 2, 110.2), 0xb5382c, 0, -0.8), part(box(16, 15, 9), 0xf4f6f7, 0, 13, 48), part(box(16.2, 2, 8), 0x27506e, 0, 18, 47), part(cyl(1.6, 1.8, 6, 8), 0xfb923c, 0, 22, 50), ...crates]);
    this.boats = [[ferry, 5010, 0.6, 9, 1], [cargo, 5180, 3.4, 6.5, -1], [ferry, 5090, 4.9, 8, -1]].map(([g, rad, a, v, dir]) => { const m = new THREE.Mesh(g, this.mat); m.castShadow = true; this.scene.add(m); return { m, rad, a, v, dir, w: 0 }; });
  }
  planes() {
    const mk = (a, b) => { const g = new THREE.Group(), m = new THREE.Mesh(M([part(cyl(0.28, 0.76, 6.5, 10), a, 0, 0, 0.6, Math.PI / 2), part(cyl(0.8, 0.78, 1.3, 10), b, 0, 0, -3.1, Math.PI / 2), part(box(10.5, 0.16, 1.5), a, 0, 1.35, -1.3), part(box(9.4, 0.16, 1.4), a, 0, -0.5, -1.1), ...[-3.4, 3.4].map((x) => part(box(0.12, 1.9, 0.5), 0x3a3f45, x, 0.42, -1.2)), part(box(3.6, 0.12, 1), b, 0, 0.2, 3.5), part(box(0.12, 1.5, 1.2), b, 0, 0.85, 3.5), part(ico(0.36, 1), 0xf2c9a0, 0, 0.85, 0.2)]), this.mat); m.castShadow = true; const pr = new THREE.Mesh(part(box(0.22, 3, 0.1), 0x2a2d31), this.mat); pr.position.z = -3.85; g.add(m, pr); g.scale.setScalar(1.25); this.scene.add(g); return { g, pr }; };
    this.air = [[0x22b573, 0xffffff, -900, 900, 700, 330, 0], [0x8b5cf6, 0xffffff, 1400, 600, 1000, 560, 2], [0xfacc15, 0x121212, -1800, 2200, 800, 290, 4], [0x0072fe, 0xffffff, 300, -1200, 1300, 980, 1]].map(([a, b, x, z, rad, h, o]) => ({ ...mk(a, b), x, z, rad, h, a: o, v: 44, near: 0, last: -99, p: V() }));
    const jet = M([part(cyl(1.1, 2, 34, 10), 0xffffff, 0, 0, 0, Math.PI / 2), part(box(34, 0.5, 5), 0xe8eef2, 0, -0.6, 1), part(box(13, 0.4, 3), 0xe8eef2, 0, 0.8, 15), part(box(0.5, 7, 4), 0x0072fe, 0, 4, 15)]); this.jet = new THREE.Mesh(jet, this.mat); this.scene.add(this.jet); const tg = new THREE.PlaneGeometry(5, 1500).rotateX(-Math.PI / 2).translate(0, 0, 770); this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; varying vec2 u; void main(){ float a=smoothstep(.0,.6,u.y)*smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x); gl_FragColor=vec4(vec3(k),a*.55); }' })); this.jet.add(this.trail);
  }
  // ---------- Nacht: Fenster, Leuchtturm, Positionslichter ----------
  lamps() {
    const R = this.r, l = this.scene.userData.windows || [], im = (this.win = new THREE.InstancedMesh(box(1, 1, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb84a).multiplyScalar(2) }), Math.max(1, l.length))); l.forEach(([x, y, z, ry, s, sh = s, d = 1], i) => im.setMatrixAt(i, this.m4.compose(this.a.set(x, y, z), this.q.setFromAxisAngle(UP, ry), this.s.set(1.55 * s, 1.55 * sh, d + 0.55)))); im.frustumCulled = false; im.visible = false; this.scene.add(im);
    const lh = this.scene.userData.lighthouse; if (lh) { const cg = new THREE.ConeGeometry(34, 620, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 310); this.beam = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float d; void main(){ d=position.z/620.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k; varying float d; void main(){ float a=pow(clamp(1.-d,0.,1.),1.6)*k; gl_FragColor=vec4(1.,.9,.62,a); }' })); this.beam.position.set(...lh); this.scene.add(this.beam); }
    this.nav = [0xff2a2a, 0x2aff6a, 0xffffff].map((c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: c })); m.material.color.multiplyScalar(2.2); m.visible = false; return m; });
  }
  // an = Punkte-Funktion (Text, Punkte)
  update(dt, t, st, plane, nite, lum, give) {
    const p = st.pos, live = !st.grounded && !st.dead, night = nite > 0.5; this.dirty = false;
    for (const f of this.flocks) { this.flock(f, dt, t, p, st.vel, night); if (live && f.near > 1.6 && t - f.last > 40) { f.last = t; f.near = 0; give(f.K.form === 2 ? 'Flew with the eagle' : 'Flew with the flock', 250); } }
    if (this.dirty) this.bB.instanceMatrix.needsUpdate = this.bL.instanceMatrix.needsUpdate = this.bR.instanceMatrix.needsUpdate = true;
    this.pods.forEach((o, i) => { o.a += dt * 0.1; const cx = o.x + Math.cos(o.a) * 80, cz = o.z + Math.sin(o.a) * 80, d = Math.hypot(cx - p.x, cz - p.z), yaw = -o.a + Math.PI; o.l.forEach((q, k) => {
      const n = i * 5 + k; if (d > 2200) return this.dol.setMatrixAt(n, hide); const u = (t * 0.36 + q.b * 0.137) % 1, y = u < 0.5 ? Math.sin(u * 2 * Math.PI) * 3.4 - 0.5 : -3, x = cx + Math.cos(o.a) * q.o - Math.sin(o.a) * -q.b, z = cz + Math.sin(o.a) * q.o + Math.cos(o.a) * -q.b, up = y > 0;
      if (up !== q.up) { q.up = up; if (d < 700) this.fx.emit(5, x, 0.2, z, { c: [0xffffff, 0xd8f2fa], s: 0.5, v: 2.4, up: 4, g: 11, l: 0.7 }); } this.dol.setMatrixAt(n, this.m4.compose(this.a.set(x, y, z), this.q.setFromAxisAngle(UP, yaw).multiply(this.q2.setFromAxisAngle(this.b.set(1, 0, 0), Math.cos(u * 2 * Math.PI) * 0.85)), this.s.setScalar(1.5))); });
      if (live && d < 130 && p.y < 45 && t - o.last > 60) { o.last = t; give('Said hi to the dolphins', 200); } }); this.dol.instanceMatrix.needsUpdate = true;
    const w = this.wh; w.a += dt * 0.0016; const wx = Math.cos(w.a) * 4960, wz = Math.sin(w.a) * 4960, wu = (t * 0.035) % 1; this.whale.position.set(wx, wu < 0.5 ? Math.sin(wu * 2 * Math.PI) * 4.4 - 3.6 : -16, wz); this.whale.rotation.set(Math.cos(wu * 2 * Math.PI) * 0.12, -w.a + Math.PI, 0); w.blow -= dt; if (wu > 0.15 && wu < 0.35 && w.blow < 0 && Math.hypot(wx - p.x, wz - p.z) < 1800) { w.blow = 0.09; this.fx.emit(2, wx, 2.5, wz, { c: [0xffffff], s: 1.1, v: 1.4, up: 15, g: 11, l: 1.2, grow: 1.6 }); }
    this.herd.update(dt, t, p, st.speed); this.water?.update(dt, t, p, live, give); this.praerie?.update(dt, t, p, live, give);
    for (const b of this.boats) { b.a += ((b.v / b.rad) * dt) * b.dir; b.m.position.set(Math.cos(b.a) * b.rad, Math.sin(t * 0.5 + b.rad) * 0.3, Math.sin(b.a) * b.rad); b.m.rotation.set(0, -b.a + (b.dir > 0 ? Math.PI : 0), Math.sin(t * 0.4 + b.rad) * 0.012); }
    for (const a of this.air) { a.a += (a.v / a.rad) * dt; const x = a.x + Math.cos(a.a) * a.rad, z = a.z + Math.sin(a.a) * a.rad; a.y = damp(a.y ?? a.h, Math.max(a.h, heightAt(x - Math.sin(a.a) * 120, z + Math.cos(a.a) * 120) + 130), 0.5, dt); a.g.position.set(x, a.y + Math.sin(t * 0.4 + a.rad) * 8, z); a.g.rotation.set(0, -a.a + Math.PI, -0.22 + Math.sin(t * 0.6 + a.rad) * 0.06); a.g.rotation.order = 'YXZ'; a.pr.rotation.z = t * 31; const d = a.g.position.distanceTo(p); a.near = d < 60 ? a.near + dt : 0; if (live && a.near > 1.2 && t - a.last > 45) { a.last = t; give('Said hi to another pilot', 250); } }
    const jt = (t * 0.011) % 1, ja = 0.7; this.jet.position.set(Math.sin(ja) * (jt - 0.5) * 22000, 2600, -Math.cos(ja) * (jt - 0.5) * 22000 + 900); this.jet.rotation.y = -ja; this.trail.material.uniforms.k.value = lum;
    this.win.visible = nite > 0.25; if (this.beam) { this.beam.visible = nite > 0.1; this.beam.rotation.y = t * 0.55; this.beam.material.uniforms.k.value = nite * 0.5; }
    this.nav.forEach((m, i) => { m.visible = nite > 0.2 && (i < 2 || (t * 0.9) % 1 < 0.12); if (m.parent !== plane.root) { plane.root.add(m); i < 2 ? m.position.copy(plane.tips[1 - i]) : m.position.copy(plane.tail); } });
  }
}

// ---------- Regen, Windstreifen und Blitze ----------
export class Storm {
  constructor(scene) {
    this.off = V(); this.v = V(); const B = V(70, 46, 70);
    const mk = (n, col) => { const p = new Float32Array(n * 6), e = new Float32Array(n * 2), r = rng(8); for (let i = 0; i < n; i++) { const q = [r(), r(), r()]; p.set([...q, ...q], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
      const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { off: { value: V() }, len: { value: V() }, al: { value: 0 }, col: { value: new THREE.Color(col) } }, vertexShader: `attribute float e; uniform vec3 off,len; varying float a; void main(){ vec3 B=vec3(${B.x}.,${B.y}.,${B.z}.); vec3 p=mod(position*B+off-cameraPosition,B)-B*.5+cameraPosition; float d=distance(p,cameraPosition); a=(.25+.75*e)*smoothstep(1.5,6.,d)*smoothstep(35.,18.,d); p-=len*(1.-e); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'uniform vec3 col; uniform float al; varying float a; void main(){ gl_FragColor=vec4(col,a*al); }' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); return m; };
    this.rain = mk(6500, 0xd6e6f2); this.gust = mk(260, 0xffffff); this.o1 = V(); this.o2 = V(); this.flash = 0; this.next = 5; this.N = 22;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.N * 2 * 3), 3)); const ix = []; for (let i = 0; i < this.N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); this.bolt = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.3, 4.2), side: THREE.DoubleSide, fog: false, transparent: true })); this.bolt.frustumCulled = false; this.bolt.visible = false; scene.add(this.bolt); this.life = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  strike(cam, vel) {
    const a = Math.atan2(vel.x, vel.z) + (Math.random() - 0.5) * 1.9, d = 350 + Math.random() * 1500, x = cam.position.x + Math.sin(a) * d, z = cam.position.z + Math.cos(a) * d, y0 = Math.max(0, heightAt(clamp(x, -HALF, HALF), clamp(z, -HALF, HALF))), y1 = Math.max(y0, cam.position.y) + 520, P = this.bolt.geometry.attributes.position; let ox = 60, oz = 40; const sx = Math.cos(a), sz = -Math.sin(a);
    for (let i = 0; i < this.N; i++) { const u = i / (this.N - 1), k = 1 - u; ox += (Math.random() - 0.5) * 62; oz += (Math.random() - 0.5) * 40; const w = (1 + d / 420) * (1 - u * 0.55), X = x + ox * k, Z = z + oz * k, Y = y1 + (y0 - y1) * u; P.setXYZ(i * 2, X - sx * w, Y, Z - sz * w); P.setXYZ(i * 2 + 1, X + sx * w, Y, Z + sz * w); }
    P.needsUpdate = true; this.life = 0.34; return d;
  }
  // wx = Wetterwerte, boom(Abstand) bei jedem Blitz
  update(dt, cam, wx, out, vel, lum, boom) {
    const line = (m, o, vx, vy, vz, al, len) => { m.visible = al > 0.01; if (!m.visible) return; o.x = (o.x + vx * dt) % 7000; o.y = (o.y + vy * dt) % 4600; o.z = (o.z + vz * dt) % 7000; const u = m.material.uniforms; u.off.value.copy(o); u.len.value.set(vx - vel.x, vy - vel.y, vz - vel.z).multiplyScalar(len); u.al.value = al; };
    line(this.rain, this.o1, out.x * 1.3, -27, out.z * 1.3, wx.rain * 0.5, 0.016); this.rain.material.uniforms.col.value.setRGB(0.78, 0.87, 0.95).multiplyScalar(0.3 + 0.7 * lum); line(this.gust, this.o2, out.x * 3.2, out.up * 0.8, out.z * 3.2, clamp((wx.wind - 5) / 9, 0, 1) * 0.3, 0.05);
    if (wx.bolt > 0.6 && (this.next -= dt) <= 0) { this.next = 3.5 + Math.random() * 7; boom(this.strike(cam, vel)); }
    this.life = Math.max(0, this.life - dt); const L = this.life; this.bolt.visible = L > 0 && (L > 0.24 || L < 0.17); this.bolt.material.opacity = Math.min(1, L * 8); this.flash = L > 0 ? (this.calm ? 0.12 : L > 0.24 ? 0.8 : L < 0.17 ? L * 3 : 0.15) : 0; return this.flash;
  }
}
