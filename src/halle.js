// Die Garage: eine eigene kleine 3D-Welt mit Licht, spiegelndem Boden und Drehscheibe. Läuft nur, solange der Hangar offen ist
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mirror, U } from './gfx.js';
import { clamp, damp } from './util.js';

const W = 34, L = 46, H0 = 9, ROOF = 11.5; // halbe Breite, halbe Länge, Höhe der Wand, Bogen darüber
const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g = g.index ? g.toNonIndexed() : g; const m = g.attributes.position.count, b = new Float32Array(m * 3); for (let i = 0; i < m; i++) b.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(b, 3)); g.deleteAttribute('uv'); return g; };
const box = (w, h, d, x, y, z, hex, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z), hex);
const arch = (t) => { const a = Math.PI * t; return [-Math.cos(a) * W, H0 + Math.sin(a) * ROOF]; };
const tex = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export class Halle {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x07090c); this.bau = new THREE.Group(); this.scene.add(this.bau); this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 600); this.mirror = new Mirror();
    this.a = 0.5; this.h = 0.13; this.va = 0; this.z = 1; this.zz = 1; this.s = 1; this.ruhe = 0; this.zieht = false;
    this.waende(); this.licht(); this.boden();
    const pm = new THREE.PMREMGenerator(renderer), vis = this.floor.visible; this.floor.visible = false; this.scene.environment = pm.fromScene(this.scene, 0.015, 0.5, 200, { position: new THREE.Vector3(0, 3, 0) }).texture; this.floor.visible = vis; pm.dispose(); this.scene.environmentIntensity = 1.25;
  }
  waende() {
    const G = [], wall = 0x343d47, rib = 0x4a5560, steel = 0x66727e;
    for (const s of [-1, 1]) { G.push(box(0.4, H0, L * 2, s * W, H0 / 2, 0, wall), box(0.5, 1.5, L * 2, s * (W - 0.1), 0.75, 0, 0x12161a)); for (let z = -L + 1; z < L; z += 2) G.push(box(0.35, H0 - 1.6, 0.5, s * (W - 0.3), H0 / 2 + 0.7, z, rib)); }
    const N = 22; // Dach: Bogen aus Platten, darunter Träger mit Streben
    for (let i = 0; i < N; i++) { const [x0, y0] = arch(i / N), [x1, y1] = arch((i + 1) / N), l = Math.hypot(x1 - x0, y1 - y0), r = Math.atan2(y1 - y0, x1 - x0), x = (x0 + x1) / 2, y = (y0 + y1) / 2, nx = -Math.sin(r), ny = Math.cos(r); G.push(box(l + 0.1, 0.3, L * 2, x, y + 0.2, 0, i % 2 ? 0x2b323a : 0x303841, 0, r));
      for (let z = -L + 3; z <= L; z += 10) { G.push(box(l + 0.1, 0.34, 0.5, x - nx * 0.5, y - ny * 0.5, z, steel, 0, r), box(l + 0.1, 0.22, 0.34, x - nx * 1.9, y - ny * 1.9, z, steel, 0, r), box(Math.hypot(l, 1.4), 0.13, 0.16, x - nx * 1.2, y - ny * 1.2, z, steel, 0, r + (i % 2 ? 1 : -1) * Math.atan2(1.4, l))); } }
    for (let z = -L + 3; z <= L; z += 10) for (const s of [-1, 1]) G.push(box(0.7, H0, 0.7, s * (W - 0.7), H0 / 2, z, steel));
    // Rückwand und Torrahmen
    for (const z of [-L, L]) for (let i = 0; i < N; i++) { const [x0, y0] = arch(i / N), [x1, y1] = arch((i + 1) / N), y = (y0 + y1) / 2; if (z > 0 || Math.abs((x0 + x1) / 2) > 25) G.push(box(x1 - x0 + 0.05, y, 0.4, (x0 + x1) / 2, y / 2, z, 0x2c343d)); else G.push(box(x1 - x0 + 0.05, Math.max(0.1, y - 11), 0.4, (x0 + x1) / 2, 11 + (y - 11) / 2, z, 0x2c343d)); }
    G.push(box(51, 0.9, 1.2, 0, 11, -L + 0.5, steel)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) G.push(box(7.6, 11, 0.35, s * (21.5 - i * 1.6), 5.5, -L + 0.9 + i * 0.5, i % 2 ? 0x232a31 : 0x2a323a));
    // Werkstatt am Rand: Schränke, Kisten, Fässer, Leiter
    for (const [x, z, n] of [[-1, 24, 5], [1, 10, 6], [-1, -8, 4], [1, -22, 4]]) for (let i = 0; i < n; i++) { const X = x * (W - 2.2), Z = z + i * 2.1; G.push(box(1.3, 2.3, 1.95, X, 1.15, Z, i % 3 === 1 ? 0x0058c8 : 0x2b333b), box(0.06, 0.08, 1.2, X - x * 0.7, 1.5, Z, 0x8a949e), box(0.06, 0.08, 1.2, X - x * 0.7, 0.8, Z, 0x8a949e)); }
    for (const [x, z, s, c] of [[-27, 8, 2.4, 0x3a4149], [-26.6, 8.2, 1.4, 0x59636d], [27, -6, 2.6, 0x343c44], [25.2, -3.6, 1.6, 0x4a545e], [28.6, 30, 2.2, 0x3a4149]]) G.push(box(s, s * 0.7, s, x, s * 0.35 + (s === 1.4 ? 1.68 : 0), z, c, x));
    for (let i = 0; i < 7; i++) G.push(paint(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 20).translate((i % 2 ? 26.4 : 27.6) * (i > 3 ? -1 : 1), 0.8, i > 3 ? -24 + i * 1.25 : 24 + i * 1.25), i % 3 ? 0x2a6fd6 : 0xd9dde2));
    for (let i = 0; i < 8; i++) G.push(box(1.5, 0.1, 0.5, -24, 0.45 + i * 0.42, -20 - i * 0.42, 0xb9c1c9)); for (const s of [-1, 1]) G.push(box(0.1, 4.8, 0.14, -24 + s * 0.8, 2.1, -21.5, 0xfacc15)); G.push(box(1.7, 0.12, 2, -24, 3.7, -24.2, 0xb9c1c9));
    const m = new THREE.Mesh(mergeGeometries(G), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35, side: THREE.DoubleSide })); m.receiveShadow = true; this.bau.add(m);
    // Blick durchs offene Tor: Vorfeld in der blauen Stunde
    const sky = tex(1024, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#16335f'); q.addColorStop(0.45, '#5b86b8'); q.addColorStop(0.66, '#f0b58a'); q.addColorStop(0.7, '#ffd9ad'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#31456a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.69 - Math.abs(Math.sin(x * 0.011) * 22 + Math.sin(x * 0.027 + 1) * 12 + Math.sin(x * 0.09) * 3)); g.lineTo(w, h); g.fill(); g.fillStyle = '#22282f'; g.fillRect(0, h * 0.74, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = i % 4 ? '#ffe9b8' : '#6fb2ff'; const u = i / 39; g.fillRect(w * (0.06 + u * 0.88), h * 0.752 + (i % 2) * 5, 4, 3); } });
    const t = new THREE.Mesh(new THREE.PlaneGeometry(104, 26).translate(0, 4.6, -L - 14), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(1.35, 1.35, 1.35) })); this.bau.add(t);
    // Schriftzug an der Wand gegenüber
    const txt = tex(2048, 300, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 230px Archivo, "Arial Black", sans-serif'; g.fontStretch = 'expanded'; g.fillText(document.title.toUpperCase(), w / 2, h / 2 + 10); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(34, 5).rotateY(Math.PI).translate(-16, 9.6, L - 0.4), new THREE.MeshBasicMaterial({ map: txt, transparent: true, color: 0xb8c4d0 })); this.bau.add(s);
  }
  licht() {
    const T = [], B = [], tube = (g, l) => l.push(paint(g, 0xffffff)); // lange Leuchten unter dem Dach, sie spiegeln sich im Lack
    for (const t of [0.24, 0.38, 0.5, 0.62, 0.76]) { const [x, y] = arch(t); for (let z = -L + 8; z < L - 2; z += 10) tube(new THREE.BoxGeometry(0.7, 0.16, 8.2).translate(x * 0.93, y - 2.4, z), T); }
    for (const s of [-1, 1]) tube(new THREE.BoxGeometry(0.12, 0.16, L * 2 - 3).translate(s * (W - 0.75), 1.62, 0), B);
    this.bau.add(new THREE.Mesh(mergeGeometries(T), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 5.5, 6) })), new THREE.Mesh(mergeGeometries(B), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.75, 2.6) })));
    const k = (this.key = new THREE.SpotLight(0xfff4e4, 1500, 0, 0.8, 1, 2)); k.position.set(-5, 18.5, -8); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.camera.near = 3; k.shadow.camera.far = 60; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.04; k.shadow.radius = 5; this.bau.add(k, k.target);
    const f = new THREE.DirectionalLight(0x9cc4ff, 1.1); f.position.set(-12, 7, -14); const g = new THREE.DirectionalLight(0xffffff, 0.5); g.position.set(-8, 5, 16); this.fill = new THREE.DirectionalLight(0xffffff, 1.7); this.scene.add(f, f.target, g, g.target, this.fill, this.fill.target, new THREE.HemisphereLight(0xcfdcec, 0x30363e, 1.1));
  }
  boden() {
    const map = tex(1536, 1536, (g, w) => { // Beton mit Fugen, Parkmarkierung und Drehscheibe
      g.fillStyle = '#2b3036'; g.fillRect(0, 0, w, w); let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 700; i++) { const x = R() * w, y = R() * w, r = 10 + R() * 90, a = R() * 0.035; const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, R() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.6})`); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); }
      const P = (v) => w / 2 + (v / 96) * w; g.strokeStyle = 'rgba(8,10,12,.75)'; g.lineWidth = 2.4; for (let v = -48; v <= 48; v += 8) { g.beginPath(); g.moveTo(P(v), 0); g.lineTo(P(v), w); g.moveTo(0, P(v)); g.lineTo(w, P(v)); g.stroke(); }
      g.strokeStyle = '#e3b21a'; g.lineWidth = 6; g.beginPath(); g.moveTo(P(0), 0); g.lineTo(P(0), P(-12.5)); g.stroke(); g.setLineDash([26, 18]); g.strokeStyle = 'rgba(225,231,237,.75)'; g.lineWidth = 5; for (const x of [-21, 21]) { g.beginPath(); g.moveTo(P(x), 0); g.lineTo(P(x), w); g.stroke(); } g.setLineDash([]);
      g.beginPath(); g.arc(w / 2, w / 2, (11.6 / 96) * w, 0, 7); g.fillStyle = '#1d2126'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#0b0d0f'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, r = (i % 6 ? 11 : 10.4) / 96 * w; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.lineTo(w / 2 + Math.cos(a) * (11.4 / 96) * w, w / 2 + Math.sin(a) * (11.4 / 96) * w); g.stroke(); } });
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0, envMapIntensity: 0.25 }), u = { rt: { value: this.mirror.rt.texture }, rm: { value: this.mirror.mat } };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 rm; varying vec4 vR; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q=modelMatrix*vec4(transformed,1.); vW=q.xyz; vR=rm*q; }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rt; varying vec4 vR; varying vec3 vW;').replace('#include <opaque_fragment>', `{ vec2 p=vR.xy/vR.w; float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.283; vec3 c=vec3(0.); for(int i=0;i<10;i++){ float a=n+float(i)*2.4, r=sqrt((float(i)+.5)/10.)*.0065; c+=min(texture2D(rt,p+vec2(cos(a),sin(a)*1.7)*r).rgb,vec3(3.)); } c/=10.;
        vec3 v=normalize(cameraPosition-vW); float f=.1+.62*pow(1.-max(v.y,0.),3.2); f*=.72+.55*diffuseColor.g*4.; outgoingLight=outgoingLight*(1.-f*.5)+c*f; }\n#include <opaque_fragment>`); };
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(96, 96).rotateX(-Math.PI / 2), m); this.floor.receiveShadow = true; this.bau.add(this.floor);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(11.66, 11.94, 160).rotateX(-Math.PI / 2).translate(0, 0.015, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0.3, 1.25) })); this.bau.add(this.ring);
  }
  // Flugzeug auf die Scheibe stellen. Die Halle wächst mit, damit auch der Bomber gut im Bild steht
  stell(plane, S) { const [l, b] = S.real || [S.len, S.span], k = S.k || 1; this.plane = plane; this.y = S.gear; this.ziel = Math.max(l, b * 0.86) * k / 15.5; if (!this.an) this.s = this.ziel; this.an = true; this.scene.add(plane.root); this.drop = 0.5; }
  dreh(dx, dy) { this.va = -dx * 0.0052 * 60; this.a -= dx * 0.0052; this.h = clamp(this.h + dy * 0.0036, 0.035, 0.75); this.ruhe = 0; }
  naeher(d) { this.zz = clamp(this.zz * Math.exp(d * 0.0011), 0.62, 1.3); }
  update(dt, t, plane, fl, still) {
    this.s = damp(this.s, this.ziel, 4, dt); this.z = damp(this.z, this.zz, 8, dt); this.ruhe += dt; if (!this.zieht) { this.a += this.va * dt; this.va *= Math.exp(-3.2 * dt); if (this.ruhe > 3) this.a += 0.1 * dt * Math.min(1, (this.ruhe - 3) / 2); }
    this.bau.scale.setScalar(this.s); this.key.intensity = 1500 * this.s * this.s; const st = (this.st ||= Object.create(fl, Object.fromEntries(Object.entries({ grounded: true, speed: 0, n: 0, agl: 0, dead: false, g: 1, load: 0, dizzy: 0 }).map(([k, value]) => [k, { value, writable: true }]))));
    plane.root.visible = true; plane.root.position.set(0, 0, 0); plane.update(dt, t, st, still); plane.root.position.y += this.y; plane.root.quaternion.identity(); plane.root.updateMatrixWorld();
  }
  render(w, h, frei) { // frei: Platz der Tafeln links, rechts, oben, unten in Pixeln
    const c = this.cam, s = this.s, r = this.r, air = U.uAir.value.x, inn = U.uIn.value, vw = w - frei.l - frei.r, vh = h - frei.o - frei.u, hoch = Math.max(1, 1.75 / (vw / vh)), D = 28.5 * s * this.z * hoch * (h / vh) * 0.86;
    c.aspect = w / h; c.setViewOffset(w, h, (frei.r - frei.l) / 2, (frei.u - frei.o) / 2, w, h); const d = Math.min(D, 43 * s), e = D / d; c.fov = clamp(2 * Math.atan(Math.tan(0.262) * e) * 57.3, 20, 80); c.updateProjectionMatrix();
    c.position.set(Math.sin(this.a) * Math.cos(this.h) * d, 2 * s + Math.sin(this.h) * d, -Math.cos(this.a) * Math.cos(this.h) * d); const m = Math.max(Math.abs(c.position.x) / (31.5 * s), Math.abs(c.position.z) / (44 * s), 1); if (m > 1) { c.position.x /= m; c.position.z /= m; c.fov = clamp(2 * Math.atan(Math.tan(c.fov / 114.6) * m) * 57.3, 20, 85); c.updateProjectionMatrix(); } c.position.y = Math.min(c.position.y, (H0 - 5 + ROOF * Math.sqrt(Math.max(0, 1 - (c.position.x / s / W) ** 2))) * s); this.fill.position.copy(c.position).setY(c.position.y + 9 * s); c.lookAt(0, 1.9 * s, 0); c.updateMatrixWorld();
    U.uAir.value.x = 0; U.uIn.value = 1; const ce = r.toneMappingExposure; r.toneMappingExposure = 0.95; this.mirror.render(r, this.scene, c, [this.floor, this.ring]); r.render(this.scene, c); r.toneMappingExposure = ce; U.uAir.value.x = air; U.uIn.value = inn;
  }
}
