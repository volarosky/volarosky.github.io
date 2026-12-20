import * as THREE from 'three';
import { SIZE, HALF, STEP, N, H, colorAt, AIRPORTS, PLACES } from './world.js';
import { clamp } from './util.js';
import { Q, patch, SINK } from './gfx.js';

const CH = 64, CS = CH * STEP, NC = SIZE / CS; // 16×16 Kacheln zu 640 m
const LODS = [1, 2, 4, 8], DIST = [1000, 2100, 4300];

export class Terrain {
  constructor(scene) {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    // Farben sind als Wurzel gespeichert (8 Bit, dunkle Töne bleiben fein abgestuft)
    this.mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * vColor.rgb;'); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', SINK); };
    this.flat = this.mat; this.fine = new THREE.MeshLambertMaterial({ vertexColors: true }); patch(this.fine, 'ground'); if (Q.rich) this.mat = this.fine;
    this.chunks = []; this.group = new THREE.Group(); scene.add(this.group);
    for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
      const x = cx * CS - HALF + CS / 2, z = cz * CS - HALF + CS / 2;
      let max = -99; for (let j = 0; j <= CH; j += 4) for (let i = 0; i <= CH; i += 4) max = Math.max(max, H[(cz * CH + j) * N + cx * CH + i]);
      if (max < -50) continue; // nur Meeresboden
      const port = AIRPORTS.some((a) => Math.abs(a.x - x) < CS / 2 + 340 && Math.abs(a.z - z) < CS / 2 + 340) || PLACES.some((a) => Math.abs(a.x - x) < CS / 2 + a.r && Math.abs(a.z - z) < CS / 2 + a.r);
      this.chunks.push({ cx, cz, x, z, port, lod: -1, mesh: null, geos: {} });
    }
  }
  // Grafikstufe gewechselt: alle Kacheln neu bauen
  mode(p) { this.mat = Q.rich ? this.fine : this.flat; for (const c of this.chunks) { for (const g of Object.values(c.geos)) g.dispose(); c.geos = {}; c.lod = -1; if (c.mesh) c.mesh.material = this.mat; } this.update(p, 1e9); }
  // schöne Grafik: weiches Gitter, die Feinheiten kommen aus Texturen
  fineGeo(c, lod) {
    const s = LODS[lod], n = CH / s, m = n + 1, i0 = c.cx * CH, j0 = c.cz * CH, V = m * m + 4 * m, pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Uint8Array(V * 4), ix = [], o = [0, 0, 0, 0], at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
    let v = 0; const put = (i, j, drop) => {
      const gi = i0 + i * s, gj = j0 + j * s, h = at(gi, gj), dx = (at(gi + 1, gj) - at(gi - 1, gj)) / (2 * STEP), dz = (at(gi, gj + 1) - at(gi, gj - 1)) / (2 * STEP), l = 1 / Math.hypot(1, dx, dz);
      pos[v * 3] = (i * s - CH / 2) * STEP; pos[v * 3 + 1] = h - drop; pos[v * 3 + 2] = (j * s - CH / 2) * STEP; nor[v * 4] = -dx * l * 127; nor[v * 4 + 1] = l * 127; nor[v * 4 + 2] = -dz * l * 127;
      colorAt(o, gi * STEP - HALF, gj * STEP - HALF, h, l, true); for (let q = 0; q < 3; q++) col[v * 4 + q] = clamp(Math.sqrt(o[q]) * 255, 0, 255); col[v * 4 + 3] = clamp(o[3] * 255, 0, 255); return v++;
    };
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) put(i, j, 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * m + i; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
    const D = 8 * s + 6; for (const f of [(k) => [k, 0], (k) => [k, n], (k) => [0, k], (k) => [n, k]]) { let pa = -1, pb = -1; for (let k = 0; k < m; k++) { const [i, j] = f(k), a = j * m + i, b = put(i, j, D); if (k) ix.push(pa, pb, a, a, pb, b, pa, a, pb, a, b, pb); pa = a; pb = b; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setIndex(ix); g.computeBoundingSphere(); return g;
  }
  geo(c, lod) {
    if (Q.rich) return this.fineGeo(c, lod);
    const s = LODS[lod], n = CH / s, i0 = c.cx * CH, j0 = c.cz * CH, tri = n * n * 2 + n * 8;
    const pos = new Float32Array(tri * 9), col = new Uint8Array(tri * 9), o = [0, 0, 0]; let p = 0;
    const h = (i, j) => H[(j0 + j * s) * N + i0 + i * s], X = (i) => (i * s - CH / 2) * STEP;
    const face = (ax, ay, az, bx, by, bz, cx, cy, cz, skirt) => {
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      colorAt(o, c.x + (ax + bx + cx) / 3, c.z + (az + bz + cz) / 3, (ay + by + cy) / 3 + (skirt ? 15 : 0), skirt ? 0.9 : ny / (Math.hypot(nx, ny, nz) || 1));
      const r = clamp(Math.sqrt(o[0]) * 255, 0, 255), g = clamp(Math.sqrt(o[1]) * 255, 0, 255), b = clamp(Math.sqrt(o[2]) * 255, 0, 255);
      pos[p] = ax; pos[p + 1] = ay; pos[p + 2] = az; pos[p + 3] = bx; pos[p + 4] = by; pos[p + 5] = bz; pos[p + 6] = cx; pos[p + 7] = cy; pos[p + 8] = cz;
      for (let q = 0; q < 9; q += 3) { col[p + q] = r; col[p + q + 1] = g; col[p + q + 2] = b; } p += 9;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x0 = X(i), x1 = X(i + 1), z0 = X(j), z1 = X(j + 1), a = h(i, j), b = h(i + 1, j), cc = h(i, j + 1), d = h(i + 1, j + 1);
      face(x0, a, z0, x0, cc, z1, x1, b, z0); face(x1, b, z0, x0, cc, z1, x1, d, z1);
    }
    const D = 6 * s + 6, E = CS / 2; // Schürze gegen Ritzen zwischen Detailstufen
    for (let i = 0; i < n; i++) {
      const u = X(i), v = X(i + 1);
      for (const [x0, z0, y0, x1, z1, y1] of [[v, -E, h(i + 1, 0), u, -E, h(i, 0)], [u, E, h(i, n), v, E, h(i + 1, n)], [-E, u, h(0, i), -E, v, h(0, i + 1)], [E, v, h(n, i + 1), E, u, h(n, i)]]) {
        face(x0, y0, z0, x0, y0 - D, z0, x1, y1, z1, true); face(x1, y1, z1, x0, y0 - D, z0, x1, y1 - D, z1, true);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.computeBoundingSphere(); return g;
  }
  want(c, p) { const d = Math.hypot(Math.max(0, Math.abs(p.x - c.x) - CS / 2), Math.max(0, Math.abs(p.z - c.z) - CS / 2)) + Math.max(0, p.y - 500) * 0.3; let l = DIST.findIndex((m) => d < m * (Q.post ? 1.5 : 1) * (c.lod >= 0 && DIST[c.lod] === m ? 1.08 : 1)); if (l < 0) l = 3; if (c.port) l = Math.min(l, 1); c.d = d; return l; }
  set(c, l) {
    if (!c.geos[l]) c.geos[l] = this.geo(c, l);
    if (!c.mesh) { c.mesh = new THREE.Mesh(c.geos[l], this.mat); c.mesh.position.set(c.x, 0, c.z); c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false; c.mesh.updateMatrix(); this.group.add(c.mesh); }
    c.mesh.geometry = c.geos[l];
    if (c.lod === 0 && l > 0) { c.geos[0].dispose(); delete c.geos[0]; } // feinste Stufe wieder freigeben
    c.lod = l;
  }
  // höchstens `max` neue Kacheln pro Bild, damit nichts ruckelt; nächste zuerst
  update(p, max = 1) {
    const todo = []; for (const c of this.chunks) { const l = this.want(c, p); if (l !== c.lod) todo.push([c, l]); }
    todo.sort((a, b) => a[0].d - b[0].d); let built = 0;
    for (const [c, l] of todo) { if (!c.geos[l]) { if (built >= max) continue; built++; } this.set(c, l); }
    return todo.length;
  }
}
