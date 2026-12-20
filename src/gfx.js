import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { H, N, HALF, STEP, colorAt, dryness, nearAirport, SNOW, onRoad } from './world.js';
import { clamp, smooth, rng } from './util.js';
import { MAP } from './maps/index.js';

// ---------- Grafikstufen ----------
export const LEVELS = {
  einfach: { label: 'Einfach', text: 'Läuft fast überall', rich: false, treeNear: 0, treeFar: 2300, shadow: 2048, range: 130, ratio: 1.5 },
  normal: { label: 'Normal', text: 'Echte Oberflächen, feinere Flugzeuge', rich: true, treeNear: 750, treeFar: 3600, shadow: 2048, range: 190, ratio: 1.5 },
  episch: { label: 'Episch', text: 'Alles an: Spiegelungen, Gras, Nebel am Flügel', rich: true, post: true, refl: true, grass: true, treeNear: 1150, treeFar: 6500, shadow: 4096, range: 330, ratio: 2 },
};
export const Q = { id: 'normal', ...LEVELS.normal };
export const setLevel = (id) => { for (const k of Object.keys(Q)) delete Q[k]; Object.assign(Q, { id }, LEVELS[id]); };

// Werte, die alle Shader teilen
const blank = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); blank.needsUpdate = true;
export const U = { uIn: { value: 0 }, uT: { value: 0 }, uMap: { value: blank }, uDet: { value: blank }, uNrm: { value: blank }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uAir: { value: new THREE.Vector2(0.000125, 0.0011) }, uLum: { value: 1 }, uCov: { value: 0 } };

// ---------- Aus den Höhendaten gebacken: Normalen, Umgebungsschatten, Bergschatten ----------
let world = null;
function blur(src, r) {
  const a = new Float32Array(N * N), b = new Float32Array(N * N), w = 1 / (2 * r + 1);
  for (const [s, d, st, ln] of [[src, a, 1, N], [a, b, N, 1]]) for (let l = 0; l < N; l++) { const o = l * ln, at = (i) => s[o + clamp(i, 0, N - 1) * st]; let sum = 0; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < N; i++) { d[o + i * st] = sum * w; sum += at(i + r + 1) - at(i - r); } }
  return b;
}
export function bakeWorld() {
  if (world) return; const d = new Uint8Array(N * N * 4), h0 = H.map((h) => Math.max(h, -4)), b1 = blur(h0, 5), b2 = blur(h0, 22);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, dx = (H[k + (i < N - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)]) / (2 * STEP), dz = (H[k + (j < N - 1 ? N : 0)] - H[k - (j ? N : 0)]) / (2 * STEP), l = 1 / Math.hypot(1, dx, dz);
    d[k * 4] = (-dx * l * 0.5 + 0.5) * 255; d[k * 4 + 1] = (-dz * l * 0.5 + 0.5) * 255; d[k * 4 + 2] = 255 * clamp(1 - 0.5 * clamp((b1[k] - h0[k]) / 26, 0, 1) - 0.42 * clamp((b2[k] - h0[k]) / 120, 0, 1), 0.2, 1); d[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; world = { d, t }; U.uMap.value = t; detail();
}
// Wirft jeder Berg seinen Schatten? Ein Durchgang quer über die Karte, von der Sonne weg.
// Beim Tageslauf in kleinen Portionen (bakeTick), damit nichts ruckelt.
let SW = null, job = null;
export function bakeSun(s) { job = null; if (!world) return; for (const _ of sweep(s)); }
export const bakeStart = (s) => { if (world && !job) job = sweep(s.clone()); return !!world; };
export const bakeTick = (n) => { while (job && n--) if (job.next().done) job = null; };
export const baking = () => !!job;
function* sweep(s) {
  const hz = Math.hypot(s.x, s.z) || 1e-6, dx = s.x / hz, dz = s.z / hz, drop = s.y / hz, S = (SW ||= new Float32Array(N * N)), alongX = Math.abs(dx) >= Math.abs(dz), m = alongX ? dx : dz, o = (alongX ? dz : dx) / Math.abs(m), fall = (drop * STEP) / Math.abs(m), dir = m > 0 ? -1 : 1, { d, t } = world;
  for (let n = 0; n < N; n++) {
    const a = dir > 0 ? n : N - 1 - n, pa = a - dir;
    for (let b = 0; b < N; b++) {
      const k = alongX ? b * N + a : a * N + b; let p = -999;
      if (n) { const f = clamp(b + o, 0, N - 1), i = Math.floor(f), u = f - i, i2 = Math.min(N - 1, i + 1), q = (x) => S[alongX ? x * N + pa : pa * N + x]; p = q(i) * (1 - u) + q(i2) * u - fall; }
      const h = Math.max(H[k], 0); S[k] = Math.max(h, p); d[k * 4 + 3] = 255 * (1 - smooth(1, 20, p - h));
    }
    yield;
  }
  t.needsUpdate = true;
}

// ---------- Oberflächen: nahtlose Muster, selbst erzeugt ----------
function detail() {
  const S = 512, T = [0, 1, 2, 3].map(() => new Float32Array(S * S)), r = rng(77), perm = Uint16Array.from({ length: 4096 }, () => r() * 4096), val = Float32Array.from({ length: 4096 }, () => r());
  const tn = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (q, w) => val[perm[(perm[(((q % p) + p) % p) + s * 131] + (((w % p) + p) % p)) & 4095]]; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  const oct = (u, v, p, n, s, ridge, g = 0.5) => { let a = 1, t = 0, m = 0; for (let k = 0; k < n; k++) { let x = tn(u * p, v * p, p, s + k); if (ridge) x = 1 - Math.abs(x * 2 - 1); t += x * a; m += a; a *= g; p *= 2; } return t / m; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S, k = j * S + i; T[0][k] = oct(u, v, 32, 4, 1, 0, 0.8); T[1][k] = oct(u + 0.06 * oct(u, v, 4, 2, 9, 0), v, 5, 6, 12, 1, 0.58); T[2][k] = oct(u, v, 4, 5, 20, 0, 0.55); T[3][k] = oct(u, v, 3, 3, 27, 0, 0.5); }
  const D = new Uint8Array(S * S * 4), M = new Uint8Array(S * S * 4);
  T.forEach((t, c) => { let a = 0, q = 0; for (const x of t) a += x; a /= t.length; for (const x of t) q += (x - a) ** 2; q = Math.sqrt(q / t.length); for (let k = 0; k < t.length; k++) { t[k] = clamp(0.5 + ((t[k] - a) / q) * 0.18, 0, 1); D[k * 4 + c] = t[k] * 255; } });
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, e = j * S + ((i + 1) % S), w = j * S + ((i + S - 1) % S), s = ((j + 1) % S) * S + i, n = ((j + S - 1) % S) * S + i; for (const [c, f, st] of [[0, 1, 2.6], [2, 2, 5]]) { M[k * 4 + c] = clamp(0.5 + (T[f][w] - T[f][e]) * st, 0, 1) * 255; M[k * 4 + c + 1] = clamp(0.5 + (T[f][n] - T[f][s]) * st, 0, 1) * 255; } }
  for (const [u, d] of [[U.uDet, D], [U.uNrm, M]]) { const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; u.value = t; }
}

// ---------- Gemeinsame Shader-Teile ----------
export const AIR = `uniform vec3 uSun,uGlow,uHor; uniform vec2 uAir; uniform sampler2D uMap,uDet,uNrm; uniform float uT,uLum,uCov,uIn;
vec2 wuv(vec2 p){ return ((p+${HALF}.)/${STEP}.+.5)/${N}.; }
// Luft: unten dichter Dunst, oben klar, zur Sonne hin warm
vec3 air(vec3 c,vec3 wp){ vec3 r=wp-cameraPosition; float d=length(r); r/=max(d,1e-3); float k=uAir.y*r.y; float L=abs(k*d)<.002?d:(1.-exp(-k*d))/k; float f=1.-exp(-uAir.x*exp(-uAir.y*max(cameraPosition.y,0.))*L);
  return mix(c,mix(uHor,uGlow,pow(max(dot(r,uSun),0.),6.)*.28),clamp(f,0.,1.)); }
`;
const GROUND = `
  vec4 wm=texture2D(uMap,wuv(vWP.xz)); vec3 wn=vec3(wm.x*2.-1.,0.,wm.y*2.-1.); wn.y=sqrt(max(.03,1.-dot(wn.xz,wn.xz)));
  float cd=length(vWP-cameraPosition), nf=1./(1.+cd/700.); vec2 gp=vWP.xz; vec3 aw=pow(abs(wn),vec3(4.)); aw/=aw.x+aw.y+aw.z;
  #define TRI(T,s,c) (texture2D(T,vWP.zy/s).c*aw.x+texture2D(T,gp/s).c*aw.y+texture2D(T,vWP.xy/s).c*aw.z)
  float g1=mix(.5,texture2D(uDet,gp/13.).r,nf), g2=texture2D(uDet,gp/83.).b, g3=texture2D(uDet,gp/610.).a, dry=vColor.a; vec3 wq=vWP+vec3(g3-.5,(g2-.5)*.4,.5-g3)*160.; wq.y*=.62; // verzogen, damit sich nichts sichtbar wiederholt
  #define ROCK(T,s,c) (texture2D(T,wq.zy/s).c*aw.x+texture2D(T,gp.yx/s).c*aw.y+texture2D(T,wq.xy/s).c*aw.z)
  float r1=mix(ROCK(uDet,47.,g),ROCK(uDet,113.,g),.35+.4*(1.-nf)), r2=ROCK(uDet,690.,g);
  float rw=smoothstep(.86,.72,wn.y+(r1-.5)*.3+(g2-.5)*.14);
  vec3 base=vColor.rgb*vColor.rgb; float gr=smoothstep(.0,.05,base.g-max(base.r,base.b)); base=mix(base,mix(base,vec3(.23,.2,.175),rw),gr); base=mix(base,mix(vec3(dot(base,vec3(.3,.6,.1))),base,.8)*vec3(1.04,.93,1.),gr*(1.-rw)); // kein Gras an Felswänden
  vec3 gf=(.4+1.2*g1)*(.5+1.*g2)*mix(vec3(.74,.88,.62),vec3(1.16,.96,.8),smoothstep(.25,.75,g3)), rf=mix(vec3(.86,.9,1.),vec3(1.12,1.,.86),r2)*(.3+1.4*r1)*(.5+1.*r2);
  ${MAP.eis ? 'gf=mix(gf,vec3(.98,1.,1.06)*(.55+.9*g1)*(.72+.5*g2),.8);' : ''}
  ${MAP.western ? 'gf*=mix(vec3(1.2,.95,.8),vec3(1.16,.96,.9),dry);' : ''}
  base*=mix(gf,rf,rw);
  if(dry>.02){ float y=vWP.y+(g2-.5)*11.+(r2-.5)*9.; float s=texture2D(uDet,vec2(.31,y/260.)).g*.6+texture2D(uDet,vec2(.77,y/71.)).b*.4; vec3 sc=mix(vec3(.34,.095,.045),vec3(.68,.29,.125),smoothstep(.32,.6,s)); sc=mix(sc,vec3(.82,.52,.3),smoothstep(.6,.7,s)); base=mix(base,sc*(.45+1.1*r1),dry*smoothstep(.93,.74,wn.y)); }
  diffuseColor.rgb*=base;`;
const GROUND_N = `
  { vec2 a=(texture2D(uNrm,gp/9.).ba*2.-1.)*.5*nf+(texture2D(uNrm,gp/71.).ba*2.-1.)*.45; vec2 x=texture2D(uNrm,vWP.zy/41.).rg*2.-1., y=texture2D(uNrm,gp/41.).rg*2.-1., z=texture2D(uNrm,vWP.xy/41.).rg*2.-1., X=texture2D(uNrm,wq.zy/197.).rg*2.-1., Z=texture2D(uNrm,wq.xy/197.).rg*2.-1.;
    vec3 rn=(vec3(0.,x.y,x.x)*aw.x+vec3(y.x,0.,y.y)*aw.y+vec3(z.x,z.y,0.)*aw.z)*(.35+.65*nf)+vec3(0.,X.y,X.x)*aw.x*.8+vec3(Z.x,Z.y,0.)*aw.z*.8;
    normal=normalize((viewMatrix*vec4(normalize(wn+mix(vec3(a.x,0.,a.y),rn,rw)),0.)).xyz); }`;
const SHADE = { ground: 'reflectedLight.directDiffuse*=wm.a; reflectedLight.indirectDiffuse*=.34+.66*wm.b*wm.b;' + (MAP.western ? ' reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.75,1.05,.68),dry*(1.-.6*wm.a));' : ''), obj: 'vec4 wm=mix(texture2D(uMap,wuv(vWP.xz)),vec4(1.),uIn); /* uIn: in der Halle keine Schatten der Landschaft */ reflectedLight.directDiffuse*=wm.a; reflectedLight.indirectDiffuse*=.35+.65*wm.b;' };
const LEAF = ` { vec3 vr=normalize(vWP-cameraPosition); reflectedLight.directDiffuse+=diffuseColor.rgb*uGlow*pow(max(dot(vr,uSun),0.),3.)*.55*wm.a; } `;
// Meeresboden weit weg absenken: sonst streiten sich Boden und Wasser um dieselben Bildpunkte
export const SINK = `#include <begin_vertex>\n if(position.y<0.) transformed.y-=min(-position.y,1.5)*.005*max(0.,distance(cameraPosition,(modelMatrix*vec4(position,1.)).xyz)-300.);`;
// Material der Welt anpassen. In „Einfach“ bleibt es, wie es war.
export function patch(mat, kind = 'obj') {
  if (mat.userData.kind || mat.isShaderMaterial) return; mat.userData.kind = kind; const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, U); /* immer: three.js behält sie beim Zurückschalten */ if (!Q.rich) return old?.call(mat, sh, r); const rep = (w, a, b) => { sh[w] = sh[w].replace(a, b); };
    rep('vertexShader', '#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uT;`);
    if (kind === 'leaf') rep('vertexShader', '#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n { float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17, b=position.y*.012; transformed.x+=(sin(uT*1.3+ph)+.5*sin(uT*3.1+ph+position.y))*b; transformed.z+=cos(uT*1.1+ph)*b; }\n#endif`);
    rep('vertexShader', '#include <project_vertex>', `#include <project_vertex>\n{ vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n vWP=(modelMatrix*q).xyz; }`);
    rep('fragmentShader', '#include <common>', `#include <common>\nvarying vec3 vWP;\n${AIR}`);
    if (kind === 'ground') { rep('vertexShader', '#include <begin_vertex>', SINK); rep('fragmentShader', '#include <color_fragment>', GROUND); rep('fragmentShader', '#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${GROUND_N}`); }
    if (kind === 'leaf') rep('fragmentShader', '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    rep('fragmentShader', '#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SHADE[kind === 'ground' ? 'ground' : 'obj']}${kind === 'leaf' ? LEAF : ''}`);
    rep('fragmentShader', '#include <fog_fragment>', ''); if (mat.fog) rep('fragmentShader', '#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=air(gl_FragColor.rgb,vWP);');
  };
  mat.customProgramCacheKey = () => kind + (Q.rich ? 'rich' : 'low') + (old ? old.toString().length : 0);
}

// ---------- Bäume mit Blätter-Karten ----------
export function leafTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const k = c.getContext('2d'), r = rng(5);
  const leaf = (x, y, a, l, w, v) => { k.save(); k.translate(x, y); k.rotate(a); k.fillStyle = `rgb(${v},${v},${v})`; k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(l * 0.4, -w, l, 0); k.quadraticCurveTo(l * 0.4, w, 0, 0); k.fill(); k.restore(); };
  for (let i = 0; i < 420; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 205; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r() * 6.28, 34 + r() * 22, 11 + r() * 5, 130 + ((i / 420) * 0.6 + r() * 0.4) * 125); } // Laub
  k.save(); k.translate(S, 0); for (let q = 0; q < 2; q++) for (let i = 0; i < 46; i++) { const u = i / 46, y = 30 + u * 450, w = (1 - u * 0.72) * 225 + 12; for (const s of [-1, 1]) { const L = w * (0.8 + r() * 0.3); k.strokeStyle = `rgb(${(130 + r() * 110) | 0},${(130 + r() * 110) | 0},130)`.replace(/(\d+),\d+,130/, '$1,$1,$1'); k.lineWidth = 7 + r() * 5; k.lineCap = 'round'; k.beginPath(); k.moveTo(256, y - 14); k.quadraticCurveTo(256 + s * L * 0.5, y, 256 + s * L, y + 26 + r() * 16); k.stroke(); } } k.restore(); // Nadelzweig
  k.fillStyle = '#fff'; k.fillRect(0, 0, 24, 24); // volle Fläche für Stämme
  const im = k.getImageData(0, 0, S * 2, S), d = new Uint8Array(im.data.length); for (let i = 0; i < d.length; i += 4) { const a = im.data[i + 3], v = a > 20 ? im.data[i] : 190; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = a; }
  const t = new THREE.DataTexture(d, S * 2, S); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const quad = (out, o, ux, uy, n, tile, c0, c1) => { // Karte: Mitte/Ansatz o, Achsen ux, uy, Normale nach aussen, Farbe unten → oben
  const P = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]; for (const [a, b] of P) { out.p.push(o.x + ux.x * a + uy.x * b, o.y + ux.y * a + uy.y * b, o.z + ux.z * a + uy.z * b); out.n.push(n.x, n.y, n.z); out.u.push((tile + 0.03 + (a * 0.5 + 0.5) * 0.94) / 2, 0.02 + b * 0.96); const c = b ? c1 : c0; out.c.push(c.r, c.g, c.b); }
};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), lin = (h) => new THREE.Color(h);
function finish(out, trunk) {
  const g = trunk.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, c = lin(0x5d4433); for (let i = 0; i < p.count; i++) { out.p.push(p.getX(i), p.getY(i), p.getZ(i)); out.n.push(n.getX(i), n.getY(i), n.getZ(i)); out.u.push(0.01, 0.02); out.c.push(c.r, c.g, c.b); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(out.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3)); return b;
}
export const TREE = {
  kirsche: () => TREE.leaf(0xd9628f, 0xffd3e4), ahorn: () => TREE.leaf(0xa82f1c, 0xf7a437),
  leaf(d = 0x2f5a22, l = 0x86b84c) {
    const o = { p: [], n: [], u: [], c: [] }, r = rng(9), dark = lin(d), light = lin(l);
    for (let i = 0; i < 34; i++) { const y = 1 - (2 * (i + 0.5)) / 34, a = i * 2.4, q = Math.sqrt(1 - y * y), n = V3(Math.cos(a) * q, y, Math.sin(a) * q), c = V3(n.x * 2.5, 7 + n.y * 2.5, n.z * 2.5), t = V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), ux = t.clone().cross(n).normalize(), uy = n.clone().cross(ux).lerp(n, 0.35).normalize(), s = 1.9 + r() * 0.8, col = dark.clone().lerp(light, clamp(0.45 + n.y * 0.42 + (r() - 0.5) * 0.25, 0, 1)); quad(o, c.addScaledVector(uy, -s), ux.multiplyScalar(s), uy.multiplyScalar(2 * s), n, 0, col.clone().multiplyScalar(0.82), col); }
    return finish(o, new THREE.CylinderGeometry(0.3, 0.6, 6, 7).translate(0, 3, 0));
  },
  pine() {
    const o = { p: [], n: [], u: [], c: [] }, r = rng(11), dark = lin(0x24502f), light = lin(0x69a257);
    for (let k = 0; k < 8; k++) { const u = k / 8, L = 4.1 * (1 - u) ** 0.85 + 0.7, y = 2.6 + u * 10; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + k * 0.9 + r() * 0.3, d = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-d.z, 0, d.x), out = d.clone().multiplyScalar(L).add(V3(0, -L * 0.42, 0)), col = dark.clone().lerp(light, 0.2 + u * 0.55 + r() * 0.25); quad(o, V3(d.x * 0.1, y + L * 0.2, d.z * 0.1).add(out), side.multiplyScalar(L * 0.5), out.clone().negate(), V3(d.x, 0.75, d.z).normalize(), 1, col, col.clone().multiplyScalar(0.45)); } }
    for (const a of [0, 1.57]) quad(o, V3(0, 11.1, 0), V3(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8), V3(0, 2.6, 0), V3(0, 1, 0), 1, light, light);
    return finish(o, new THREE.CylinderGeometry(0.12, 0.5, 12, 6).translate(0, 6, 0));
  },
};

// ---------- Weiche Wolken ----------
export class Clouds {
  constructor(scene, list) {
    const S = 128, d = new Uint8Array(S * S * 4), D = U.uDet.value.image.data, r = rng(3); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / 63.5 - 1, y = j / 63.5 - 1, q = Math.hypot(x, y), n = D[(((j * 2) % 512) * 512 + ((i * 2) % 512)) * 4 + 2] / 255, f = D[(((j * 4) % 512) * 512 + ((i * 4) % 512)) * 4 + 3] / 255, k = (j * S + i) * 4; d[k] = d[k + 1] = d[k + 2] = n * 255; d[k + 3] = 255 * smooth(0.95, 0.25, q + (n - 0.5) * 0.75 + (f - 0.5) * 0.35) * smooth(0.98, 0.76, q); }
    const tx = new THREE.DataTexture(d, S, S); tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
    this.l = []; for (const [x, y, z, s] of list) for (let i = 0; i < 3; i++) { const a = r() * 6.28, q = r() * s * 0.75; this.l.push({ x: x + Math.cos(a) * q * 1.3, y: y + (r() - 0.25) * s * 0.55, z: z + Math.sin(a) * q, s: s * (1.45 + r() * 0.85), r: r() * 6.28, k: 0, d: 0 }); }
    for (const p of this.l) p.k = clamp(0.5 + ((p.y - 560) % 1) * 0 + (r() - 0.5) * 0.2, 0, 1);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.l.length * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.l.length), 1); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = this.l.length;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, tx: { value: tx }, lit: { value: new THREE.Color() }, dim: { value: new THREE.Color() }, off: { value: 0 } },
      vertexShader: 'attribute vec4 a; attribute float b; uniform float off; varying vec2 vU; varying vec3 vWP; varying vec2 vR; varying vec3 vX,vY; void main(){ vec3 c=vec3(a.x+off,a.y,a.z); vX=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x); vY=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y); vR=vec2(cos(b),sin(b)); vU=position.xy; vWP=c+(vX*position.x*1.25+vY*position.y*.85)*a.w; gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); }',
      fragmentShader: AIR + 'uniform sampler2D tx; uniform vec3 lit,dim; varying vec2 vU,vR; varying vec3 vWP,vX,vY; void main(){ vec2 q=vec2(vU.x*vR.x-vU.y*vR.y,vU.x*vR.y+vU.y*vR.x); vec4 t=texture2D(tx,q*.5+.5); float d=length(vWP-cameraPosition); float al=t.a*.8*smoothstep(25.,170.,d); if(al<.004) discard; vec3 vd=(vWP-cameraPosition)/d; vec3 n=normalize(vX*vU.x+vY*vU.y-vd*.55+(t.r-.5)*vY*.9); float l=smoothstep(-.8,.95,dot(n,uSun)*.7+n.y*.45+(t.r-.5)*.45); vec3 k=mix(dim,lit,l)+uGlow*pow(max(dot(vd,uSun),0.),9.)*(1.-t.a*.6)*.4; gl_FragColor=vec4(air(k,vWP),al);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m); this.n = 99;
  }
  // Rauchfahne aus denselben weichen Ballen, nur dunkler
  smoke(n) {
    const g = this.m.geometry.clone(), a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n), 1), mt = this.m.material.clone(), u = mt.uniforms; a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', a); g.setAttribute('b', b); g.instanceCount = n;
    Object.assign(u, U); u.tx.value = this.m.material.uniforms.tx.value; u.lit.value.set(0x8d8488); u.dim.value.set(0x2a2527); u.off.value = 0; this.sm = u; const m = new THREE.Mesh(g, mt); m.frustumCulled = false; m.renderOrder = 4; this.m.parent.add(m); return { m, set: (i, x, y, z, s, r) => { a.setXYZW(i, x, y, z, s); b.setX(i, r); }, done: () => { a.needsUpdate = b.needsUpdate = true; } };
  }
  light(T) { const u = this.m.material.uniforms; u.lit.value.copy(T.light).multiplyScalar(1.12 * T.lum * (1 - 0.35 * T.cover)); u.dim.value.copy(T.hemi).lerp(T.top, 0.25).multiplyScalar(0.62 * (0.35 + 0.65 * T.lum) * (1 - 0.3 * T.cover)); if (this.sm) { this.sm.lit.value.set(0x8d8488).multiplyScalar(0.2 + 0.8 * T.lum); this.sm.dim.value.set(0x2a2527).multiplyScalar(0.3 + 0.7 * T.lum); } }
  update(cam, off) { // von hinten nach vorn sortieren, aber nicht in jedem Bild
    this.m.material.uniforms.off.value = off; if (++this.n < 25) return; this.n = 0; const c = cam.position; for (const p of this.l) p.d = (p.x + off - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2; this.l.sort((a, b) => b.d - a.d); this.l.forEach((p, i) => { this.a.setXYZW(i, p.x, p.y, p.z, p.s); this.b.setX(i, p.r); }); this.a.needsUpdate = this.b.needsUpdate = true;
  }
}

// ---------- Gras rund um die Kamera ----------
export class Grass {
  constructor(scene) {
    const W = 260, n = 170000, r = rng(21), S = 513, col = new Uint8Array(S * S * 4), o = [0, 0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const gi = i * 2, gj = j * 2, k = gj * N + gi, h = H[k], q = (j * S + i) * 4, x = gi * STEP - HALF, z = gj * STEP - HALF; if (h < 5 || h > SNOW[0] + 15) continue; const ny = Math.sqrt(Math.max(0, 1 - (world.d[k * 4] / 127.5 - 1) ** 2 - (world.d[k * 4 + 1] / 127.5 - 1) ** 2)); colorAt(o, x, z, h, ny, true); for (let e = 0; e < 3; e++) col[q + e] = clamp(Math.sqrt(o[e]) * 255, 0, 255); col[q + 3] = 255 * smooth(5, 11, h) * smooth(0.8, 0.9, ny) * (1 - smooth(0.05, 0.4, dryness(x, z))) * (1 - smooth(330, 460, h)) * (o[1] > o[0] || MAP.western ? 1 : 0) * (onRoad(x, z, 13) ? 0 : 1); }
    const ct = new THREE.DataTexture(col, S, S); ct.magFilter = ct.minFilter = THREE.LinearFilter; ct.needsUpdate = true; const ht = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(), p = []; for (let b = 0; b < 4; b++) { const a = b * 1.7, c = Math.cos(a), s = Math.sin(a), x = Math.cos(b * 2.1) * 0.16, z = Math.sin(b * 2.1) * 0.16, w = 0.05; p.push(x - c * w, 0, z - s * w, x + c * w, 0, z + s * w, x + s * 0.22, 1 - b * 0.12, z - c * 0.22); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { q[i * 3] = r() * W; q[i * 3 + 1] = r() * W; q[i * 3 + 2] = r(); } g.setAttribute('a', new THREE.InstancedBufferAttribute(q, 3)); g.instanceCount = n;
    this.u = { ...U, ct: { value: ct }, ht: { value: ht }, sun: { value: new THREE.Color() }, sky: { value: new THREE.Color() }, strip: { value: new THREE.Vector4() }, st2: { value: new THREE.Vector2() } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec3 a; uniform sampler2D ht,ct,uMap,uDet; uniform float uT; uniform vec4 strip; uniform vec2 st2; varying vec3 vC,vWP; varying float vS;
      float hh(ivec2 p){ return texelFetch(ht,p,0).r; }
      void main(){ vec2 w=mod(a.xy-cameraPosition.xz,${W}.)-${W / 2}.+cameraPosition.xz; vec2 f=(w+${HALF}.)/${STEP}.; ivec2 i=ivec2(floor(f)); vec2 u=fract(f); float A=hh(i),B=hh(i+ivec2(1,0)),C=hh(i+ivec2(0,1)),D=hh(i+1); float h=u.x+u.y<=1.?A+(B-A)*u.x+(C-A)*u.y:D+(C-D)*(1.-u.x)+(B-D)*(1.-u.y);
        vec4 c=texture2D(ct,(f*.5+.5)/${S}.); vec4 m=texture2D(uMap,(f+.5)/${N}.); vec2 r=w-strip.xy; float al=abs(dot(r,strip.zw)), as=abs(dot(r,vec2(-strip.w,strip.z))); float road=step(st2.x,max(al-st2.y+st2.x,as));
        float e=distance(w,cameraPosition.xz), big=texture2D(uDet,w/83.).b; float s=(.4+.75*a.z)*(.45+.95*big)*smoothstep(${W / 2}.,${W / 2 - 80}.,e)*step(.45,c.a)*road;
        float an=a.z*91.; vec3 q=position; q.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*q.xz; q*=vec3(1.5,s,1.5)*step(.02,s); float wi=(sin(uT*1.9+w.x*.11+w.y*.07)+.5*sin(uT*4.3+w.x*.5))*.14*position.y*s; q.x+=wi; q.z+=wi*.5;
        vWP=vec3(w.x,h,w.y)+q; vec3 cc=c.rgb*c.rgb; cc=mix(vec3(dot(cc,vec3(.3,.6,.1))),cc,.8)*vec3(1.04,.93,1.); vC=cc*(.42+.95*position.y)*mix(vec3(.9,1.02,.75),vec3(1.2,1.08,.8),a.z); vS=m.a; gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); }`,
      fragmentShader: AIR + 'uniform vec3 sun,sky; varying vec3 vC,vWP; varying float vS; void main(){ vec3 v=normalize(vWP-cameraPosition); vec3 k=vC*(sun*vS*(.85+.8*pow(max(dot(v,uSun),0.),3.))+sky); gl_FragColor=vec4(air(k,vWP),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m);
  }
  light(T, y) { this.u.sun.value.copy(T.light).multiplyScalar((T.li / Math.PI) * Math.max(0.35, y)); this.u.sky.value.copy(T.hemi).multiplyScalar(T.hi / Math.PI); }
  update(cam, agl, port) { this.m.visible = !!Q.grass && agl < 110; if (port) { this.u.strip.value.set(port.x, port.z, port.dx, port.dz); this.u.st2.value.set(port.wid / 2 + 2.5, port.len / 2 + 6); } }
}

// ---------- Spiegelung für Wasser (Episch) ----------
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4(); this.f = new THREE.Vector3(); }
  render(r, scene, cam, hide) {
    const c = this.cam, s = r.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(0.5); this.rt.setSize(Math.max(4, s.x | 0), Math.max(4, s.y | 0)); cam.updateMatrixWorld(); cam.getWorldDirection(this.f);
    c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.set(0, 1, 0).applyQuaternion(cam.quaternion); c.up.y *= -1; c.lookAt(cam.position.x + this.f.x, -cam.position.y - this.f.y, cam.position.z + this.f.z); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // alles unter der Wasserlinie abschneiden (schräge Nah-Ebene)
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.4).applyMatrix4(c.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix, e = P.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    const vis = hide.map((m) => m.visible), au = r.shadowMap.autoUpdate; hide.forEach((m) => { m.visible = false; }); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null); r.shadowMap.autoUpdate = au; hide.forEach((m, i) => { m.visible = vis[i]; });
  }
}

// ---------- Filmlook (Episch): Leuchten, Lichtstrahlen, Farben ----------
export class Film {
  constructor(r, scene, cam) {
    const s = r.getDrawingBufferSize(new THREE.Vector2()); this.c = new EffectComposer(r, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 })); this.c.addPass(new RenderPass(scene, cam)); this.c.addPass(new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.13, 0.6, 1.35));
    this.g = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sp: { value: new THREE.Vector3() }, asp: { value: 1 }, fast: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 sp; uniform float asp,fast; varying vec2 v; float hs(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      void main(){ vec2 q=v-.5; vec3 c=texture2D(tDiffuse,v).rgb; float j=hs(gl_FragCoord.xy);
        if(fast>.01){ float e=smoothstep(.22,.75,length(q)); vec3 m=c; for(int i=1;i<7;i++) m+=texture2D(tDiffuse,v-q*e*fast*(float(i)+j-.5)*.011).rgb; c=m/7.; } // Tempo: Ränder ziehen leicht
        if(sp.z>.01){ vec2 d=(sp.xy-v)/30.; vec2 p=v+d*j; vec3 a=vec3(0.); float w=1.; for(int i=0;i<30;i++){ p+=d; vec3 s=min(texture2D(tDiffuse,clamp(p,.001,.999)).rgb,vec3(6.)); a+=s*smoothstep(1.15,3.,max(s.r,max(s.g,s.b)))*w*smoothstep(.16,.05,distance(p*vec2(asp,1.),sp.xy*vec2(asp,1.))); w*=.965; } c+=a*sp.z*.009; }
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.06); c=mix(c,c*c*(3.-2.*min(c,1.)),.18*step(l,1.)); c*=1.-.34*smoothstep(.35,.95,length(q*vec2(1.,.9))*1.25); gl_FragColor=vec4(c,1.); }` });
    this.c.addPass(this.g); this.c.addPass(new OutputPass()); this.v = new THREE.Vector3();
  }
  size(w, h, p) { this.c.setPixelRatio(p); this.c.setSize(w, h); }
  render(cam, speed) { const u = this.g.uniforms, d = cam.getWorldDirection(this.v).dot(U.uSun.value); this.v.copy(cam.position).addScaledVector(U.uSun.value, 5000).project(cam); u.sp.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, smooth(0.35, 0.85, d)); u.asp.value = cam.aspect; u.fast.value = clamp((speed - 78) / 45, 0, 1); this.c.render(); }
}
