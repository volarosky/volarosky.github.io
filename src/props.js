import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt, slopeAt, AIRPORTS, nearAirport, forest, dryness, placeAt, VOLCANO, HALF, onRoad, treeAt, ROADS } from './world.js';
import { MAP } from './maps/index.js';
import { noise } from './noise.js';
import { rng, DEG, smooth } from './util.js';
import { Towns } from './towns.js';
import { torii } from './japan.js';
import { Q, TREE, leafTexture, patch, Clouds } from './gfx.js';

// Kleine Bauteile: Geometrie + Farbe, am Ende zu einem einzigen Mesh verschmolzen (schnell für die Grafikkarte)
export const part = (g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
export const M = (l) => mergeGeometries(l), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s), ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);

const laub = (a, b, c) => M([part(cyl(0.5, 0.75, 4, 5), 0x7a5638, 0, 2), part(ico(3.3, 1).scale(1, 0.85, 1), a, 0, 6.4), part(ico(2.2, 1), b, 1.6, 8, 0.6), part(ico(2, 1), c, -1.9, 5.8, -0.9)]);
const GEO = {
  pine: () => M([part(cyl(0.5, 0.8, 3, 5), 0x6b4a2f, 0, 1.5), part(cone(3.4, 6, 7), 0x2f6b3c, 0, 5.4), part(cone(2.6, 5, 7), 0x387a44, 0, 8.4, 0, 0, 0.4), part(cone(1.6, 4, 7), 0x43894d, 0, 11.2, 0, 0, 0.8)]),
  leaf: () => laub(0x5fa544, 0x72b850, 0x4f943b), kirsche: () => laub(0xf49ac0, 0xffc2d9, 0xe67fae), ahorn: () => laub(0xe0622c, 0xf29a35, 0xc23f2a),
  palm: () => M([part(cyl(0.28, 0.45, 8, 6), 0xa07c50, 0.35, 4, 0, 0, 0, -0.09), ...[0, 1, 2, 3, 4, 5, 6].map((i) => part(box(0.9, 0.12, 4.2).translate(0, 0, 2), i % 2 ? 0x4fa04a : 0x62b354, 0.75, 8, 0, 0.42, (i * Math.PI * 2) / 7))]),
  cactus: () => M([part(cyl(0.6, 0.7, 5.5, 7), 0x5d9152, 0, 2.7), part(cyl(0.38, 0.38, 1.8, 6), 0x5d9152, 1.2, 2.6, 0, 0, 0, Math.PI / 2), part(cyl(0.38, 0.38, 2, 6), 0x689e5a, 2, 3.5), part(cyl(0.34, 0.34, 1.5, 6), 0x5d9152, -1.1, 3.4, 0, 0, 0, Math.PI / 2), part(cyl(0.34, 0.34, 1.6, 6), 0x689e5a, -1.8, 4.1)]),
  rock: () => M([part(ico(2.2, 0).scale(1.2, 0.8, 1), 0x8d857c, 0, 0.8), part(ico(1.3, 0), 0x9c948a, 1.9, 0.5, 0.8)]),
  rrock: () => M([part(ico(2.4, 0).scale(1, 1.3, 1), 0xc07a48, 0, 1), part(ico(1.5, 0), 0xd69460, -2, 0.6, 0.7)]),
};
export class Props {
  constructor(scene) {
    this.scene = scene; this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); this.colliders = []; this.cells = []; this.r = rng(4711); this.anim = []; this.gates = []; this.wind = { x: 1, z: 1, s: 2 }; this.win = scene.userData.windows = [];
    this.airports(); this.towns = new Towns(scene, this.mat, (...a) => this.solid(...a), this.anim, this.win, this.gates); this.nature(); this.landmarks(); this.clouds(); this.balloons(); this.smoke();
  }
  mesh(geo, x, y, z, ry = 0, s = 1) { const m = new THREE.Mesh(geo, this.mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; }
  // w/d = halbe Breite/Tiefe, ry wie beim Mesh
  solid(x, z, w, d, y0, y1, ry = 0, soft = false) { const o = { x, z, w, d, y0, y1, c: Math.cos(ry), s: -Math.sin(ry), R: Math.hypot(w, d) + 3, soft }; this.colliders.push(o); return o; }

  airports() {
    const aniso = 16, bulbs = [], papiG = new THREE.SphereGeometry(0.75, 10, 8); this.papi = [];
    for (const a of AIRPORTS) {
      const ry = -a.h * DEG, g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = ry; this.scene.add(g); a.group = g;
      const c = document.createElement('canvas'); c.width = 256; c.height = 4096; const k = c.getContext('2d'), U = 4096 / a.len, W = 256 / a.wid;
      k.fillStyle = '#4b5257'; k.fillRect(0, 0, 256, 4096); for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(${this.r() > 0.5 ? '255,255,255' : '0,0,0'},0.035)`; k.fillRect(this.r() * 256, this.r() * 4096, 8 + this.r() * 50, 10 + this.r() * 110); }
      k.fillStyle = '#f4f1e6'; k.fillRect(1.2 * W, 0, 0.7 * W, 4096); k.fillRect((a.wid - 1.9) * W, 0, 0.7 * W, 4096);
      const n1 = String(Math.round(a.h / 10) || 36).padStart(2, '0'), n2 = String(Math.round(((a.h + 180) % 360) / 10) || 36).padStart(2, '0');
      for (let d = 90; d < a.len - 90; d += 24) k.fillRect(128 - 0.35 * W, d * U, 0.7 * W, 13 * U);
      for (const e of [0, 1]) { k.save(); if (e) { k.translate(256, 4096); k.rotate(Math.PI); } for (let i = 0; i < 8; i++) if (i !== 3.5) k.fillRect((3.2 + i * ((a.wid - 6.4) / 8) + (i > 3 ? 0.5 : 0)) * W, 5 * U, 1.7 * W, 17 * U); // Schwellenstreifen
        k.save(); k.translate(128, 4096 - 0); k.restore(); k.save(); k.translate(128, 42 * U); k.rotate(Math.PI); k.scale(W / 10, U / 10); k.font = '800 130px Archivo, Arial'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(e ? n1 : n2, 0, 0); k.restore();
        k.fillStyle = 'rgba(20,22,24,.28)'; k.fillRect(5 * W, 70 * U, (a.wid - 10) * W, 70 * U); k.fillStyle = '#f4f1e6'; for (const x of [4.5, a.wid - 8.5]) k.fillRect(x * W, 100 * U, 4 * W, 24 * U); k.restore(); }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
      const rw = new THREE.Mesh(new THREE.PlaneGeometry(a.wid, a.len).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 })); rw.position.y = 0.06; rw.receiveShadow = true; g.add(rw);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(58, 74).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7c8387, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); pad.position.set(a.wid / 2 + 29, 0.05, 0); pad.receiveShadow = true; g.add(pad);
      // Turm, Hangar, Fässer, kleiner Bus
      const X = a.wid / 2, hg = (z, col) => [part(box(20, 8, 18), 0xe9e2d2, X + 46, 4, z), part(new THREE.CylinderGeometry(10.2, 10.2, 18.6, 18, 1, false, 0, Math.PI), col, X + 46, 7.6, z, Math.PI / 2, 0, Math.PI / 2 - Math.PI / 2), part(box(0.3, 6.6, 12), 0x39464f, X + 35.9, 3.3, z), part(box(0.35, 0.7, 12.6), col, X + 35.8, 7, z)];
      const col = a.color;
      const b = [...hg(-16, col), part(cyl(2.7, 3.4, 17, 8), 0xf2ece0, X + 40, 8.5, 22), part(cyl(4.6, 3.2, 1.6, 8), col, X + 40, 17.4, 22), part(cyl(4.9, 4.3, 3.6, 8), 0x8fd3ea, X + 40, 20, 22), part(cone(5.6, 2.4, 8), col, X + 40, 23, 22), part(cyl(0.12, 0.12, 5, 5), 0xd0d4d6, X + 40, 26.4, 22),
        ...[0, 1, 2, 3].map((i) => part(cyl(0.7, 0.7, 1.8, 10), i % 2 ? 0xd43f4f : 0x2f6fb5, X + 30 + (i % 2) * 1.6, 0.9, 4 + (i >> 1) * 1.6)), part(box(2.4, 2.2, 5), 0xffc93c, X + 27, 1.5, 14), part(box(2.45, 0.8, 3.6), 0x9fdcf0, X + 27, 2.1, 14.3)];
      if (a.big) b.push(...hg(-42, 0x2f7df0));
      const m = new THREE.Mesh(M(b), this.mat); m.castShadow = m.receiveShadow = true; g.add(m);
      const w = (x, z) => [a.x + Math.cos(a.h * DEG) * x + Math.sin(a.h * DEG) * -z, a.z + Math.sin(a.h * DEG) * x - Math.cos(a.h * DEG) * -z];
      let q = w(X + 46, -16); this.solid(q[0], q[1], 10, 9, a.y, a.y + 17, ry); if (a.big) { q = w(X + 46, -42); this.solid(q[0], q[1], 10, 9, a.y, a.y + 17, ry); } q = w(X + 40, 22); this.solid(q[0], q[1], 4, 4, a.y, a.y + 25, ry);
      // Windsack
      const ps = new THREE.Mesh(M([part(cyl(0.12, 0.16, 8, 6), 0xe8e8e8, 0, 4)]), this.mat); ps.position.set(-X - 14, 0, a.len * 0.2); g.add(ps); const so = new THREE.Mesh(M([0, 1, 2, 3].map((i) => part(new THREE.CylinderGeometry(0.75 - i * 0.12, 0.87 - i * 0.12, 1.2, 10, 1, true), i % 2 ? 0xffffff : 0xff5a2c, 0, 0, 0.6 + i * 1.2, Math.PI / 2))), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); so.position.set(-X - 14, 7.7, a.len * 0.2); g.add(so); this.anim.push((t) => { const w = this.wind, k = Math.min(1, w.s / 9); so.rotation.order = 'YXZ'; so.rotation.y = Math.atan2(w.x, w.z) - ry + Math.sin(t * 0.9 + a.x) * (0.3 - 0.2 * k); so.rotation.x = (1 - k) * 1.05 + Math.sin(t * (3 + k * 6)) * 0.07; });
      for (let d = -a.len / 2; d <= a.len / 2; d += 20) for (const s of [-1, 1]) bulbs.push([...w(s * (X + 1), -d), a.y + 0.5, Math.abs(d) > a.len / 2 - 60 ? 0xffb04a : 0xfff4d0]);
      // PAPI: vier echte Anflug-Lampen. Zwei weiss + zwei rot = genau richtig.
      for (const e of [1, -1]) { const ls = []; for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(papiG, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); l.position.set(e * (-X - 5 - i * 3), 0.9, e * (a.len / 2 - a.len * 0.2)); g.add(l); ls.push(l); } this.papi.push({ a, e, ls, w: w(e * -X, e * (a.len / 2 - a.len * 0.2)) }); }
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 6, 4), new THREE.MeshBasicMaterial(), bulbs.length), m4 = new THREE.Matrix4(), cc = new THREE.Color(); bulbs.forEach((b, i) => { im.setMatrixAt(i, m4.makeTranslation(b[0], b[2], b[1])); im.setColorAt(i, cc.set(b[3])); }); im.frustumCulled = false; this.scene.add(im);
  }
  nature() {
    const R = this.r, CELL = 640, map = new Map(), put = (t, x, y, z, s) => { const k = t + '|' + Math.floor(x / CELL) + '|' + Math.floor(z / CELL); if (!map.has(k)) map.set(k, []); map.get(k).push([x, y, z, s, R() * 6.28]); };
    const S = 29; for (let gz = -HALF; gz < HALF; gz += S) for (let gx = -HALF; gx < HALF; gx += S) {
      const x = gx + R() * S, z = gz + R() * S, q = R(), h = heightAt(x, z); if (h < 2.2 || h > 640) continue; const sl = slopeAt(x, z); if (nearAirport(x, z, 62) || placeAt(x, z, 6) || onRoad(x, z, 4)) continue;
      const dry = dryness(x, z), vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
      if (vd < 780) { if (q < 0.035 && sl < 0.8) put('rock', x, h, z, 0.8 + R()); continue; }
      if (dry > 0.5) { if (sl < 0.35 && q < (MAP.western ? 0.13 : 0.05)) put('cactus', x, h, z, MAP.western ? 0.9 + R() ** 2 * 1.5 : 0.8 + R() * 0.6); else if (q > 0.965) put('rrock', x, h - 0.3, z, 0.8 + R() * 1.6); continue; }
      if (h < 7.5) { if (sl < 0.3 && q < 0.09 && Math.abs(z) < 4600 && MAP.pine > 0) put('palm', x, h, z, 0.9 + R() * 0.5); continue; }
      if (sl > 0.62) { if (q < 0.025) put('rock', x, h, z, 0.8 + R() * 1.2); continue; }
      const f = forest(x, z), d = 0.018 + 0.62 * smooth(0.03, 0.26, f); if (q < d && h < 520) put(MAP.western ? 'leaf' : MAP.blossom ? treeAt(x, z, h, R()) : h > MAP.pine + 60 * noise(x / 300, z / 300) || noise(x / 900 + 5, z / 900) > 0.25 ? 'pine' : 'leaf', x, h - 0.2, z, 0.75 + R() * 0.65); else if (MAP.western && q > 0.972 && q < 0.985 && sl < 0.3) put('cactus', x, h, z, 0.8 + R() * 0.9); else if (q > 0.995) put('rock', x, h, z, 0.7 + R());
    }
    // Waldwege führen wirklich durch Wald, an Strassen stehen Kirschbäume
    if (MAP.blossom) for (const r of ROADS) for (let i = 0; i < r.l.length - 1; i++) { const a = r.l[i], b = r.l[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; if (a.air || (!r.weg && i % 2)) continue; for (const s of [-1, 1]) for (let k = 0; k < (r.weg ? 3 : 1); k++) { const o = s * (r.weg ? 6.5 + k * 9 + R() * 6 : 10.5), x = a.x + nx * o + (R() - 0.5) * 4, z = a.z + nz * o + (R() - 0.5) * 4, h = heightAt(x, z); if (h < 5 || h > 420 || slopeAt(x, z) > 0.85 || nearAirport(x, z, 75) || placeAt(x, z, 8) || onRoad(x, z, r.weg ? 3.4 : 5)) continue; put(r.weg ? treeAt(x, z, h, R()) : 'kirsche', x, h - 0.25, z, (r.weg ? 0.7 : 0.6) + R() * 0.45); } }
    for (const [t, x, z, s] of this.towns.trees) put(t, x, heightAt(x, z) - 0.15, z, s);
    const geo = {}, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0); let n = 0;
    for (const [k, l] of map) { const t = k.split('|')[0]; geo[t] ||= GEO[t](); const im = new THREE.InstancedMesh(geo[t], this.mat, l.length); let mx = 0, mz = 0; l.forEach(([x, y, z, s, a], i) => { im.setMatrixAt(i, m4.compose(ps.set(x, y, z), qt.setFromAxisAngle(Y, a), sc.set(s, s * (0.9 + R() * 0.25), s))); const v = 0.86 + R() * 0.24; im.setColorAt(i, cc.setRGB(v * (0.96 + R() * 0.1), v, v * 0.95)); mx += x; mz += z; }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.scene.add(im); this.cells.push({ im, t, x: mx / l.length, z: mz / l.length }); n += l.length; }
    this.trees = n;
  }
  // Episch: die Wälder werden richtig dicht
  thicket() {
    const R = rng(99), C = 640, map = new Map(), S = 17, m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
    for (let gz = -4600; gz < 4600; gz += S) for (let gx = -4600; gx < 4600; gx += S) { const x = gx + R() * S, z = gz + R() * S, q = R(), f = forest(x, z); if (f < 0.04 || q > 0.75 * smooth(0.04, 0.22, f)) continue; const h = heightAt(x, z); if (h < 8 || h > 500 || slopeAt(x, z) > 0.6 || nearAirport(x, z, 75) || placeAt(x, z, 8) || dryness(x, z) > 0.4 || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 800) continue; if (this.colliders.some((c) => Math.abs(c.x - x) < 14 && Math.abs(c.z - z) < 14)) continue;
      if (onRoad(x, z, 5)) continue; const t = MAP.western ? 'leaf' : MAP.blossom ? treeAt(x, z, h, R()) : h > MAP.pine + 60 * noise(x / 300, z / 300) || noise(x / 900 + 5, z / 900) > 0.25 ? 'pine' : 'leaf', k = t + '|' + Math.floor(x / C) + '|' + Math.floor(z / C); if (!map.has(k)) map.set(k, []); map.get(k).push([x, h - 0.3, z, 0.6 + R() * 0.75, R() * 6.28]); }
    for (const [k, l] of map) { const t = k.split('|')[0], g = this.cells.find((c) => c.t === t).im.geometry, im = new THREE.InstancedMesh(g, this.mat, l.length); let mx = 0, mz = 0; l.forEach(([x, y, z, s, a], i) => { im.setMatrixAt(i, m4.compose(ps.set(x, y, z), qt.setFromAxisAngle(Y, a), sc.set(s, s * (0.9 + R() * 0.3), s))); const v = 0.82 + R() * 0.3; im.setColorAt(i, cc.setRGB(v * (0.94 + R() * 0.16), v, v * 0.92)); mx += x; mz += z; }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); this.scene.add(im); this.cells.push({ im, t, extra: true, x: mx / l.length, z: mz / l.length }); this.trees += l.length; }
  }
  // schöne Grafik: echte Baumkronen in der Nähe, weiche Wolken
  quality() {
    this.cloud.visible = !Q.rich; this.smokeLow.visible = !Q.rich && !!MAP.volcano; if (this.soft) { this.soft.m.visible = Q.rich; this.puffs.m.visible = Q.rich && !!MAP.volcano; } if (!Q.rich) { for (const c of this.cells) if (c.hi) c.hi.visible = false; return; }
    if (!this.soft) { this.soft = new Clouds(this.scene, this.cl); this.puffs = this.soft.smoke(46); this.puffs.m.visible = !!MAP.volcano; const geo = {}; this.leafMat = new THREE.MeshLambertMaterial({ map: leafTexture(), vertexColors: true, alphaTest: 0.32, side: THREE.DoubleSide, alphaToCoverage: true }); patch(this.leafMat, 'leaf'); this.hiGeo = geo; }
    { const geo = this.hiGeo; if (Q.grass && !this.thick) { this.thick = true; this.thicket(); }
      for (const c of this.cells) if (TREE[c.t] && !c.hi) { geo[c.t] ||= TREE[c.t](); const h = (c.hi = new THREE.InstancedMesh(geo[c.t], this.leafMat, c.im.count)); h.instanceMatrix = c.im.instanceMatrix; h.instanceColor = c.im.instanceColor; h.castShadow = h.receiveShadow = true; h.computeBoundingSphere(); h.visible = false; this.scene.add(h); } }
  }
  landmarks() {
    // Hängebrücke über den Canyon: drunter durchfliegen gibt Bonus
    if (MAP.bridge) { const CANYON = MAP.bridge.p, i = MAP.bridge.at, ax = CANYON[i][0], az = CANYON[i][1], p = CANYON[i - 1], n = CANYON[i + 1], L = Math.hypot(n[0] - p[0], n[1] - p[1]), tx = (n[0] - p[0]) / L, tz = (n[1] - p[1]) / L, ry = Math.atan2(-tz, tx) + Math.PI / 2, half = 165, dy = 92;
    const b = [part(box(half * 2, 2, 9), 0xb5483a, 0, 0, 0)]; for (const s of [-1, 1]) { b.push(part(box(7, 60 + dy, 3), 0xd0573f, s * 92, 30 - dy / 2, -5), part(box(7, 60 + dy, 3), 0xd0573f, s * 92, 30 - dy / 2, 5), part(box(7, 4, 13), 0xd0573f, s * 92, 55, 0)); for (const zz of [-4.6, 4.6]) { for (let k = 0; k < 14; k++) { const f = (u) => 5 + 50 * u * u, u0 = -1 + k / 7, u1 = -1 + (k + 1) / 7, x0 = u0 * 92, x1 = u1 * 92, y0 = f(u0), y1 = f(u1), l = Math.hypot(x1 - x0, y1 - y0); if (s > 0) b.push(part(box(l, 0.6, 0.6), 0xf0e2c8, (x0 + x1) / 2, (y0 + y1) / 2, zz, 0, 0, Math.atan2(y1 - y0, x1 - x0)), part(box(0.25, y0, 0.25), 0xf0e2c8, x0, y0 / 2, zz)); } b.push(part(box(Math.hypot(73, 54), 0.6, 0.6), 0xf0e2c8, s * 128.5, 28, zz, 0, 0, -s * Math.atan2(54, 73))); } }
    this.mesh(M(b), ax, dy, az, ry); this.solid(ax, az, half, 5, dy - 2.5, dy + 2.5, ry); for (const s of [-1, 1]) this.solid(ax + Math.cos(ry) * 92 * s, az - Math.sin(ry) * 92 * s, 4, 7, -10, dy + 60, ry);
    this.gates.push({ name: 'Unter der Brücke durch!', pts: 500, x: ax, z: az, nx: tx, nz: tz, half: 85, y0: 0, y1: dy - 3 }); }
    // Felsbogen im Meer
    for (const q0 of MAP.arches) { const g = new THREE.TorusGeometry(46, 15, 7, 18, Math.PI), P = g.attributes.position; for (let q = 0; q < P.count; q++) { const x = P.getX(q), y = P.getY(q), z = P.getZ(q), w = 1 + 0.16 * noise(x / 17 + 3, y / 17 + z / 23); P.setXYZ(q, x * w, y * 1.35 * w, z * (1.25 + 0.2 * noise(y / 20, x / 20))); } g.computeVertexNormals();
    const s0 = q0.s || 1, A = { ...q0, y: q0.land ? heightAt(q0.x, q0.z) - 9 : -14 }, Y0 = A.y + 14; this.mesh(M([part(g, q0.land ? 0xc97a48 : 0xb9a88e), part(ico(24, 1).scale(1, 0.6, 1), q0.land ? 0xb9603a : 0xa8977f, -50, 0, 0), part(ico(21, 1).scale(1, 0.7, 1.1), q0.land ? 0xc06a40 : 0xb3a189, 50, 0, 4), part(ico(9, 0), q0.land ? 0xc97a48 : 0x9fb86a, -8, 80, 0).scale(1, 1, 1)]), A.x, A.y, A.z, A.ry, s0);
    const cs = Math.cos(A.ry), sn = -Math.sin(A.ry); for (const s of [-1, 1]) this.solid(A.x + cs * 50 * s * s0, A.z + sn * 50 * s * s0, 15 * s0, 18 * s0, Y0 - 10, Y0 + 38 * s0, A.ry); this.solid(A.x, A.z, 30 * s0, 16 * s0, Y0 + 36 * s0, Y0 + 66 * s0, A.ry);
    this.gates.push({ name: 'Durch den Felsbogen!', pts: 500, x: A.x, z: A.z, nx: Math.sin(A.ry), nz: Math.cos(A.ry), half: 32 * s0, y0: Y0, y1: Y0 + 36 * s0 }); }
    // Grosse Torii im Meer: hindurchfliegen gibt Bonus
    for (const t of MAP.torii || []) { const ry = -t.h * DEG, w = 62 * t.s, h = 50 * t.s; this.mesh(M(torii(w, h, 4 * t.s)), t.x, 0, t.z, ry); for (const s of [-1, 1]) this.solid(t.x + Math.cos(ry) * s * w * 0.51, t.z - Math.sin(ry) * s * w * 0.51, 3 * t.s, 3 * t.s, -9, h, ry); this.solid(t.x, t.z, w * 0.7, 3 * t.s, h * 0.75, h + 5, ry); this.gates.push({ name: 'Durch das Torii!', pts: 500, x: t.x, z: t.z, nx: Math.sin(ry), nz: Math.cos(ry), half: w * 0.48, y0: 0, y1: h * 0.75 }); }
    // Leuchtturm: erste passende Landspitze an der Westküste
    if (MAP.lighthouse) { const L0 = MAP.lighthouse; let lx = L0.from, lz = L0.z; for (let x = L0.from; x < L0.to; x += 20) if (heightAt(x, lz) > 4) { lx = x + 25; break; } const ly = heightAt(lx, lz) - 1;
    this.mesh(M([0, 1, 2, 3, 4].map((k) => part(cyl(5.4 - k * 0.6, 6 - k * 0.6, 8, 12), k % 2 ? 0xd43f4f : 0xfaf6ec, 0, 4 + k * 8)).concat([part(cyl(4.6, 4.6, 1, 12), 0x39464f, 0, 40.5), part(cyl(2.4, 2.4, 4, 10), 0xfff0a8, 0, 43), part(cone(3.4, 3, 10), 0xd43f4f, 0, 46.5)])), lx, ly, lz); this.solid(lx, lz, 5, 5, ly, ly + 48); this.scene.userData.lighthouse = [lx, ly + 43, lz]; }
    // Windräder auf dem Hügel beim See
    const tw = M([part(cyl(0.9, 1.7, 46, 8), 0xf5f7f8, 0, 23), part(box(2.4, 2.4, 6), 0xf5f7f8, 0, 47, 0)]), ro = M([part(new THREE.SphereGeometry(1.4, 10, 8), 0xd43f4f), ...[0, 1, 2].map((k) => part(box(1.7, 23, 0.35).translate(0, 12, 0), 0xffffff, 0, 0, 0, 0, 0, (k * 2 * Math.PI) / 3))]);
    for (const [k, [x, z]] of MAP.mills.entries()) { const y = heightAt(x, z) - 1; this.mesh(tw, x, y, z, 0.6); const r = this.mesh(ro, x + Math.sin(0.6) * 3.6, y + 47, z + Math.cos(0.6) * 3.6, 0.6); r.rotation.order = 'YXZ'; this.anim.push((t) => { r.rotation.z = t * 1.25 + k; }); this.solid(x, z, 2, 3.5, y, y + 50, 0.6); this.solid(x + 2, z + 3, 22, 1.2, y + 26, y + 70, 0.6); }
    // Segelboote
    const boat = M([part(cone(2.2, 11, 5), 0xfaf6ec, 0, 0.6, 0, Math.PI / 2, 0, 0).scale(1, 0.55, 1), part(cyl(0.15, 0.15, 13, 5), 0x8a5f3c, 0, 7, 0.4)]), sail = (c) => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.6, 0.6, 0, 1.6, 6.4, 0, 13, 0.6, 0, 1.6, 0.1, 0, 12, 0.1, 0, 1.6, -4.6], 3)); g2.computeVertexNormals(); return part(g2, c); }; const sm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    const sc = [0xff5a2c, 0xffc93c, 0xffffff, 0x2fb5c9]; let nb = 0; for (let t = 0; t < 900 && nb < (MAP.sail || 24); t++) { const x = (this.r() * 2 - 1) * 4900, z = (this.r() * 2 - 1) * 4700; let ok = true; for (let q = 0; q < 8; q++) if (heightAt(x + Math.cos(q) * 70, z + Math.sin(q) * 70) > -4) ok = false; if (!ok || Math.hypot(x, z) > 5200) continue; const m = new THREE.Mesh(M([boat.clone(), sail(sc[nb % 4])]), sm), a0 = this.r() * 6.28, rr = 45; m.castShadow = true; this.scene.add(m); m.scale.setScalar(1.5); this.anim.push((T) => { const a = a0 + T * 0.06; m.position.set(x + Math.cos(a) * rr, Math.sin(T * 1.2 + a0) * 0.35, z + Math.sin(a) * rr); m.rotation.set(0, -a + Math.PI, Math.sin(T * 0.9 + a0) * 0.07); }); nb++; }
    if (MAP.volcano) { const lava = new THREE.Mesh(new THREE.CircleGeometry(105, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6a1f })); lava.position.set(VOLCANO.x, VOLCANO.floor - 8, VOLCANO.z); let lo = 1e9; for (let q = 0; q < 12; q++) lo = Math.min(lo, heightAt(VOLCANO.x + Math.cos(q) * 70, VOLCANO.z + Math.sin(q) * 70)); lava.position.y = lo + 5; this.scene.add(lava); this.anim.push((t) => lava.material.color.setRGB(1, 0.2 + 0.07 * Math.sin(t * 1.3), 0.03)); this.lavaY = lava.position.y; }
  }
  clouds() {
    const R = this.r, l = []; for (let i = 0; i < 70; i++) { const x = (R() * 2 - 1) * 6200, z = (R() * 2 - 1) * 6200, y = 560 + R() * 620, s = 0.8 + R() * 1.5; for (let k = 0, n = 5 + R() * 5; k < n; k++) { const a = R() * 6.28, d = R() * 62 * s; l.push([x + Math.cos(a) * d * 1.5, y + (R() - 0.2) * 17 * s, z + Math.sin(a) * d, (20 + R() * 26) * s * (1 - (d / (62 * s)) * 0.45)]); } }
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa3b5, emissiveIntensity: 0.55, transparent: true, opacity: 0.93 }); const im = new THREE.InstancedMesh(ico(1, 2), this.cloudMat, l.length), m4 = new THREE.Matrix4(); l.forEach(([x, y, z, s], i) => im.setMatrixAt(i, m4.makeScale(s * 1.25, s * 0.68, s).setPosition(x, y, z))); im.computeBoundingSphere(); im.frustumCulled = false; this.cloud = im; this.cl = l; this.scene.add(im);
  }
  inCloud(p) { const dx = this.cloud.position.x; for (const [x, y, z, s] of this.cl) if (Math.abs(p.x - x - dx) < s * 1.2 && Math.abs(p.y - y) < s * 0.65 && Math.abs(p.z - z) < s) return true; return false; }
  balloons() {
    const cols = [[0xff5a2c, 0xfff3dc], [0x2f7df0, 0xffc93c], [0x1fb457, 0xfff3dc], [0x8b5cf6, 0xffb8d0], [0xffc93c, 0xd43f4f]]; this.bal = [];
    MAP.balloons.forEach(([x, z, y], i) => { const g = [], [a, b] = cols[i]; for (let k = 0; k < 12; k++) g.push(part(new THREE.SphereGeometry(17, 3, 12, (k / 12) * 6.283, 6.283 / 12, 0, 2.35), k % 2 ? a : b, 0, 0, 0)); g.push(part(new THREE.CylinderGeometry(12.1, 3.2, 9, 12, 1, true), a, 0, -16.3), part(box(5, 3.6, 5), 0x9a6b40, 0, -27.5)); for (const s of [-1, 1]) for (const q of [-1, 1]) g.push(part(cyl(0.12, 0.12, 6, 4), 0x5c4330, s * 2.2, -23.2, q * 2.2)); const m = new THREE.Mesh(M(g), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; this.scene.add(m); const c = this.solid(x, z, 15, 15, 0, 0, 0, true), o = { m, x, z, y, c, last: -99 }; this.bal.push(o); this.anim.push((t) => { const px = x + Math.sin(t * 0.03 + i) * 160, pz = z + Math.cos(t * 0.024 + i * 2) * 130, py = y + Math.sin(t * 0.2 + i) * 14; m.position.set(px, py, pz); m.rotation.y = t * 0.05; c.x = px; c.z = pz; c.y0 = py - 28; c.y1 = py + 16; }); });
  }
  smoke() { const n = 26, im = new THREE.InstancedMesh(ico(1, 1), new THREE.MeshLambertMaterial({ color: 0x9b9195, emissive: 0x4d4548, transparent: true, opacity: 0.5, depthWrite: false }), n), m4 = new THREE.Matrix4(); im.frustumCulled = false; this.smokeLow = im; this.scene.add(im); if (!MAP.volcano) { im.visible = false; return; } this.anim.push((t) => { if (Q.rich && this.puffs) { const pn = 46; for (let i = 0; i < pn; i++) { const u = (t * 0.02 + i / pn) % 1; this.puffs.set(pn - 1 - ((i + Math.floor((t * 0.02) * pn)) % pn), VOLCANO.x + u * u * 460 + Math.sin(i * 9 + u * 5) * 22, this.lavaY + 15 + u * 800, VOLCANO.z - u * 140 + Math.cos(i * 7) * 20, (26 + u * 125) * Math.min(1, (1 - u) * 4), i * 2.4 + t * 0.05); } this.puffs.done(); return; } for (let i = 0; i < n; i++) { const u = (t * 0.024 + i / n) % 1, s = (12 + u * 95) * Math.min(1, (1 - u) * 4); im.setMatrixAt(i, m4.makeScale(s, s * 0.8, s).setPosition(VOLCANO.x + u * u * 420 + Math.sin(i * 9 + u * 5) * 26, this.lavaY + 20 + u * 780, VOLCANO.z - u * 130 + Math.cos(i * 7) * 24)); } im.instanceMatrix.needsUpdate = true; }); }
  update(t, p, time) {
    for (const f of this.anim) f(t); this.towns.update(p); this.cloud.position.x = ((t * 2.2) % 400) - 200;
    for (const c of this.cells) { if (c.extra && !Q.grass) { c.im.visible = c.hi.visible = false; continue; } const d = Math.hypot(c.x - p.x, c.z - p.z), n = !!c.hi && d < Q.treeNear; if (c.hi) c.hi.visible = n; c.im.visible = !n && d < Q.treeFar; }
    for (const q of this.papi) { const d = Math.hypot(p.x - q.w[0], p.z - q.w[1]), ang = Math.atan2(p.y - q.a.y, d) / DEG, lim = [7.4, 6.3, 5.1, 4.0]; q.ls.forEach((l, i) => { l.material.color.set(ang > lim[3 - i] ? 0xffffff : 0xff2a1a); l.scale.setScalar(1 + Math.min(3.2, d / 420)); }); }
  }
}
