import * as THREE from 'three';
import { Plane, LIVERIES, loft, wing, at, box, DET } from './plane.js';
import { Q } from './gfx.js';
import { SPECS } from './specs.js';
import { clamp, damp, smooth, lerp } from './util.js';

// Alle weiteren Flugzeuge. Gebaut in echten Metern, Nase zeigt nach -z. Lack, Fenster und Blechfugen malt der Shader.
const cyl = (a, b, h, s = 20, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), V = (x, y, z) => new THREE.Vector3(x, y, z);
const hex = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
// Lack: code verändert col (Farbe), gl (1 = Glas) und kennt p (Ort am Flugzeug), n (Richtung der Fläche)
const LIB = `varying vec3 vP0,vN0; float gGl=0., gH=0., gR=0.;
float ln(float v,float s,float w){ float f=fwidth(v), d=abs(fract(v/s+.5)-.5)*s; return (1.-smoothstep(w,w+f*1.3,d))*min(1.,w*2.5/max(f,1e-5)); }
float hh(vec2 q){ return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5); }
float nz(vec2 q){ vec2 i=floor(q),f=fract(q); f*=f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
float ov(vec2 q,vec2 r){ float d=length(q/r); return 1.-smoothstep(1.-fwidth(d),1.+fwidth(d),d); }
// Blech aus der Nähe: jede Platte hat einen eigenen Ton, dazu Fugen, Nieten und Schlieren vom Fahrtwind
void fine(vec3 p,vec3 n,vec2 s,float k,inout vec3 col){
  float t=smoothstep(.45,.6,abs(n.y)), r=floor(p.z/s.x+.5), u=mix(p.y+.1,p.x+.23*mod(r,2.),t), w=mix(s.y*.8,s.y,t), l=max(ln(p.z,s.x,.006),max(t*ln(p.x+.23*mod(r,2.),s.y,.006),(1.-t)*ln(p.y+.1,s.y*.8,.006)));
  col*=1.+k*.17*(hh(vec2(r,floor(u/w+.5))+3.7)-.5); col*=1.-k*.2*l;
  float px=max(fwidth(p.z),fwidth(p.x)+fwidth(p.y)), near=1.-smoothstep(.012,.03,px); vec2 q=abs(fract(vec2(p.z,u)/.09)-.5)*.09; float e=min(abs(fract(p.z/s.x+.5)-.5)*s.x,abs(fract(u/w+.5)-.5)*w), rv=(1.-smoothstep(.008,.013,length(q)))*(1.-smoothstep(.05,.08,e))*step(.014,e)*near;
  col*=1.-.22*rv*k; gH=(.004*rv-.007*l)*near; float d=nz(vec2(p.x*6.+p.y*4.,p.z*.45)); col*=1.-k*.2*smoothstep(.5,.95,d); gR=(nz(p.xz*2.3+p.y*2.)-.5)*.22+.1*smoothstep(.5,.9,d);
}
float st(float e,float v){ float f=fwidth(v); return smoothstep(e-f,e+f,v); }
float tri0(float x){ return abs(fract(x/.5)-.5)*.5; }
float bd(float a,float b,float v){ return st(a,v)*(1.-st(b,v)); }`;
// Fugen und Nieten wölben die Fläche wirklich
const BUMP = '#include <normal_fragment_maps>\n{ vec3 vp=-vViewPosition, sx=dFdx(vp), sy=dFdy(vp), a=cross(sy,normal), b=cross(normal,sx); float dt=dot(sx,a)*faceDirection; normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(gH)*a+dFdy(gH)*b)); }';
const CAP = 'irradiance=mix(vec3(dot(irradiance,vec3(.3,.5,.2))),irradiance,.25); iblIrradiance=mix(vec3(dot(iblIrradiance,vec3(.3,.5,.2))),iblIrradiance,.25);\n#include <lights_fragment_end>\nreflectedLight.directSpecular=min(reflectedLight.directSpecular*.5,vec3(.22));\n#ifdef USE_CLEARCOAT\nclearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(.3));\n#endif\n';
// s = Plattengrösse, k = wie gebraucht das Blech aussieht
function skin(code, rough = 0.4, metal = 0, s = [1, 0.7], k = 1) {
  const v = DET.v, m = v > 1 && rough < 0.38 ? new THREE.MeshPhysicalMaterial({ clearcoat: 0.8, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial(); m.color.set(0xffffff); m.roughness = rough; m.metalness = v && rough > 0.38 ? metal + [0, 0.12, 0.32][v] : metal; m.envMapIntensity = [1, 1.25, 1.8][v];
  code = code.replace(/\/\/.*$/gm, '');
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP0,vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP0=position; vN0=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LIB).replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p=vP0,n=normalize(vN0),col=vec3(.5), acc=diffuseColor.rgb; float gl=0.; ${code} ${v ? `fine(p,n,vec2(${s[0].toFixed(3)},${s[1].toFixed(3)}),${((0.55 + 0.45 * v) * k * 0.7).toFixed(3)},col); gH*=1.-gl;` : ''} col=mix(col,vec3(.008,.011,.016),gl); gGl=gl; diffuseColor.rgb=col; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(clamp(roughnessFactor+gR,.08,1.),.06,gGl);').replace('#include <lights_fragment_end>', CAP); if (v) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', BUMP);
  };
  m.customProgramCacheKey = () => 'skin' + v + s + k + code; return m;
}
export const cap = (m, v = 0) => {
  if (v) { m.roughness += 0.04; m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP0,vN0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP0=position; vN0=normal;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + LIB).replace('#include <color_fragment>', `#include <color_fragment>\nfine(vP0,normalize(vN0),vec2(.85,.55),${(0.2 + v * 0.12).toFixed(2)},diffuseColor.rgb);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.1,1.);').replace('#include <normal_fragment_maps>', BUMP).replace('#include <lights_fragment_end>', CAP); }; m.customProgramCacheKey = () => 'fein' + v; return; }
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', CAP); }; m.customProgramCacheKey = () => 'cap'; };
const PANEL = (sz, sx, a) => `col*=1.-${a}*max(ln(p.z+.13*floor(p.x/${sx}),${sz},.008),ln(p.x+.21,${sx},.008)*step(.35,abs(n.y))); col*=.93+.14*nz(p.xz*1.3+p.y)*(.6+.4*nz(p.xz*vec2(6.,.9)));`;

export class Craft extends Plane {
  build(id) {
    this.id = id; this.spec = SPECS[id]; this.k = this.spec.k || 1; this.hull = new THREE.Group(); this.hull.scale.setScalar(this.k); this.root.add(this.hull); this.legs = []; this.flames = []; this.stabs = []; this.up = 0; this.gasK = 0; this.pilot = new THREE.Group();
    this.put = (mat, list, parent = this.hull) => this.add(mat, list, parent); this.both = (S) => [wing(S), wing(S, -1)];
    this[id](); if (DET.v) this.extras(); const r = this.spec.real ? [this.spec.real[0] * this.k, this.spec.real[1] * this.k] : [this.spec.len, this.spec.span]; this.size = r;
  }
  // Seitenflosse: steht auf (x, y), neigt sich um cant nach aussen. S in Höhe statt Breite.
  fin(S, x, y, cant, side) { const g = wing(S, side); g.rotateZ(side * (Math.PI / 2 - cant)); return g.translate(x * side, y, 0); }
  glass(S, color, op, seg = 28) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.07, metalness: 0.2, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }); cap(m); const me = new THREE.Mesh(loft(S, seg), m); me.renderOrder = 2; me.userData.skip = 1; this.hull.add(me); return me; }
  livery(id) { super.livery(id); this.tint?.color.copy(this.m.a.color); }
  seat(y, z, s) { const p = this.pico(); p.scale.setScalar(s); this.pilot = new THREE.Group(); this.pilot.position.set(0, y, z); this.pilot.add(p); this.hull.add(this.pilot); this.put(this.m.dark, [at(box(0.5 * s, 0.9 * s, 0.16), 0, y - 0.1, z + 0.36 * s, -0.2), ...(DET.v ? [at(box(0.36 * s, 0.26 * s, 0.14), 0, y + 0.42 * s, z + 0.46 * s, -0.2), at(box(0.62 * s, 0.2 * s, 0.5 * s), 0, y - 0.22 * s, z - 1.05 * s, 0.15), at(cyl(0.02, 0.02, 0.3 * s, 6), 0.2 * s, y - 0.05, z - 0.8 * s), at(cyl(0.02, 0.02, 0.3 * s, 6), -0.2 * s, y - 0.05, z - 0.8 * s)] : [])], this.pilot.parent); }
  // Fahrwerk: klappt bei Jets nach dem Start ein
  leg(x, y, z, r, w = 1, fold = true, spat = false) {
    const G = this.spec.gear / this.k, g = new THREE.Group(), h = G + y; g.position.set(x, y, z); g.userData.fold = fold; g.userData.y = y; const L = [at(cyl(0.16 * r + 0.03, 0.16 * r + 0.03, h - r, 10), 0, -(h - r) / 2, 0)]; this.put(this.m.metal, L, g);
    this.put(this.m.tire, [...Array(w)].map((_, i) => at(cyl(r, r, r * 0.55, 20), (i - (w - 1) / 2) * r * 0.9, -(h - r), 0, 0, 0, Math.PI / 2)), g); this.put(this.m.metal, [...Array(w)].map((_, i) => at(cyl(r * 0.5, r * 0.5, r * 0.6, 12), (i - (w - 1) / 2) * r * 0.9, -(h - r), 0, 0, 0, Math.PI / 2)), g);
    if (DET.v && fold && this.paint) this.put(this.m.metal, [at(box(0.035, h * 0.5, r * 2.1), (x < 0 ? -1 : 1) * r * (w * 0.5 + 0.35), -h * 0.36, 0)], g); if (DET.v) this.put(this.m.metal, [at(cyl(0.03, 0.03, h * 0.75, 8), 0, -h * 0.36, r * 0.8, 0.6)], g);
    if (spat) this.put(this.m.a, [loft([[-r * 1.7, -(h - r), 0.08, 0.08], [-r, -(h - r) + 0.04, r * 0.55, r * 0.75], [r * 0.6, -(h - r) + 0.06, r * 0.5, r * 0.7], [r * 2.7, -(h - r) + 0.12, 0.03, 0.04]], 16)], g); this.hull.add(g); this.legs.push(g);
  }
  // Triebwerksausgang mit Nachbrenner
  nozzle(x, y, z, r, len, flame = true) {
    if (!this.hot) { this.hot = new THREE.MeshBasicMaterial({ color: 0xff7a2a }); this.noz = new THREE.MeshStandardMaterial({ color: 0x4d4a48, roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide }); cap(this.noz); }
    const pet = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; pet.push(at(box(r * 0.33, 0.035, len).translate(0, 0, 0), x + Math.cos(a) * r * 0.89, y + Math.sin(a) * r * 0.89, z + len / 2, 0, 0, a + Math.PI / 2)); }
    this.put(this.noz, [at(cyl(r * 0.84, r, len, 30, true), x, y, z + len / 2, Math.PI / 2), ...pet]); this.put(this.m.dark, [at(cyl(r * 0.82, r * 0.82, 0.05, 24), x, y, z + len * 0.35, Math.PI / 2)]);
    if (DET.v) { const rg = []; for (const q of [0.25, 0.5]) rg.push(at(new THREE.TorusGeometry(r * q, r * 0.03, 6, 24), x, y, z + len * 0.4)); for (let i = 0; i < 8; i++) rg.push(at(box(r * 1.2, r * 0.04, 0.04), x, y, z + len * 0.4, 0, 0, (i / 8) * Math.PI)); this.put(this.m.metal, rg); const gl = (this.glowMat ||= new THREE.MeshBasicMaterial({ color: 0xffa04a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); const d = new THREE.Mesh(new THREE.CircleGeometry(r * 0.82, 28), gl); d.position.set(x, y, z + len * 0.42); d.userData.skip = 1; this.hull.add(d); }
    if (!flame) return; const g = new THREE.Group(); g.position.set(x, y, z + len * 0.6); for (const [R, L, c, o] of [[0.84, 5.4, 0xff5a12, 0.9], [0.5, 3.6, 0xffb46a, 0.9], ...(DET.v > 1 ? [[0.78, 8.5, 0x5a6cff, 0.3], [0.26, 6.4, 0xfff0d8, 1]] : [])]) { const m = new THREE.Mesh(cyl(0.02, r * R, L, 16, true).rotateX(Math.PI / 2).translate(0, 0, L / 2), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, o: { value: o } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexShader: 'varying float l,f; void main(){ l=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); f=clamp(abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))),0.,1.); gl_Position=projectionMatrix*p; }', fragmentShader: `uniform vec3 c; uniform float o; varying float l,f; void main(){ gl_FragColor=vec4(c*1.6,o*pow(clamp(1.-l,0.,1.),1.4)*smoothstep(0.,.9,f)*(${DET.v > 1 ? '.55+.45*sin(l*46.)' : '.82+.18*sin(l*34.)'})); }` })); m.userData.skip = 1; g.add(m); } g.visible = false; this.hull.add(g); this.flames.push(g);
  }
  // Düsengondel am Heck (Privatjets)
  pod(x, y, z, r, len, mat) {
    for (const s of [-1, 1]) { this.put(mat, [loft([[z, y, r * 0.8, r * 0.8], [z + 0.06, y, r * 0.93, r * 0.93], [z + len * 0.25, y, r, r], [z + len * 0.6, y, r * 0.93, r * 0.93], [z + len, y, r * 0.62, r * 0.62]], 30).translate(s * x, 0, 0)]);
      this.put(this.m.metal, [at(new THREE.TorusGeometry(r * 0.86, r * 0.075, 10, 36), s * x, y, z + 0.02)]); this.put(this.m.dark, [at(cyl(r * 0.8, r * 0.8, 0.05, 30), s * x, y, z - 0.005, Math.PI / 2), at(cyl(r * 0.52, r * 0.56, 0.3, 24), s * x, y, z + len + 0.02, Math.PI / 2)]);
      this.put(this.m.metal, [loft([[z - 0.16, y, 0.02, 0.02], [z - 0.02, y, r * 0.22, r * 0.22]], 16).translate(s * x, 0, 0), ...[...Array(14)].map((_, i) => at(box(0.02, r * 0.58, 0.05).translate(0, r * 0.5, 0), s * x, y, z - 0.035, 0, 0.5, (i / 14) * 6.283))]); }
  }
  pivot(S, y, z) { for (const s of [1, -1]) { const g = new THREE.Group(); g.position.set(0, y, z); this.put(this.paint, [wing(S, s).translate(0, -y, -z)], g); this.hull.add(g); this.stabs.push(g); } }
  rotor(y, z, r) {
    const M = this.m; this.prop = new THREE.Group(); this.prop.position.set(0, y, z); this.hull.add(this.prop); this.put(M.a, [loft([[-0.62, 0, 0.03, 0.03], [-0.48, 0, 0.15, 0.15], [-0.22, 0, 0.26, 0.26], [0.06, 0, 0.32, 0.32]], 24)], this.prop);
    const bl = [0, 1, 2].map((i) => (i * Math.PI * 2) / 3); this.put(M.dark, bl.map((a) => at(box(0.2, r, 0.05).translate(0, r / 2, 0), 0, 0, -0.16, 0, 0, a)), this.prop); this.put(M.yel, bl.map((a) => at(box(0.205, 0.18, 0.06).translate(0, r - 0.08, 0), 0, 0, -0.16, 0, 0, a)), this.prop);
    this.disc = new THREE.Mesh(new THREE.RingGeometry(0.3, r + 0.02, 48), new THREE.MeshBasicMaterial({ color: 0xe9eef0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); this.disc.position.set(0, y, z - 0.18); this.disc.userData.skip = 1; this.hull.add(this.disc);
  }
  marks(x, y, z) { this.tips = [V(x * this.k, y * this.k, z * this.k), V(-x * this.k, y * this.k, z * this.k)]; }

  // Kleinteile für Normal und Episch: Antennen, Entlader an den Flügeln, Cockpitrahmen, Leuchtstreifen. Episch dazu Kennzeichen und Nebel über den Flügeln.
  extras() {
    const X = EXTRA[this.id]; if (!X) return; const M = this.m, T = [], D = [];
    for (const [y, z, h = 0.26, l = 0.34] of X.ant || []) T.push(at(wing([[0, 0, 0, l, 0.04], [Math.abs(h), 0, l * 0.45, l * 0.45, 0.02]]).rotateZ(h > 0 ? Math.PI / 2 : -Math.PI / 2), 0, y, z));
    for (const [a, b, n] of X.wick || []) for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = i / (n - 1); D.push(at(cyl(0.008, 0.012, 0.34, 5), s * lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) + 0.14, Math.PI / 2)); }
    for (const [z, y, w, h] of X.frame || []) D.push(at(new THREE.TorusGeometry(1, 0.045, 8, 40).scale(w * 1.01, h * 1.01, 1), 0, y, z));
    for (const [x, y, z] of X.probe || []) for (const s of [-1, 1]) T.push(at(cyl(0.012, 0.016, 0.34, 6), s * (x + 0.06), y, z - 0.12, Math.PI / 2), at(box(0.1, 0.02, 0.06), s * (x + 0.02), y, z));
    if (T.length) this.put(M.metal, T); if (D.length) this.put(M.dark, D);
    if (X.strip) { const m = new THREE.MeshBasicMaterial({ color: 0xc9d67e }); for (const s of [-1, 1]) for (const [x, y, z, r = 0, h = 0.07, l = 0.8] of X.strip) this.put(m, [at(box(0.03, h, l), s * x, y, z, 0, 0, -s * r)]); }
    if (DET.v < 2) return;
    for (const [t, w, x, y, z, r = 0, c = '#2b3238'] of X.mark || []) {
      const k = document.createElement('canvas'), g = k.getContext('2d'); k.width = 512; k.height = 160; g.fillStyle = c; g.font = '900 120px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 84, 500); const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
      const m = new THREE.MeshStandardMaterial({ map: tx, transparent: true, opacity: 0.85, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); for (const s of [-1, 1]) { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 160) / 512).rotateY((s * Math.PI) / 2).rotateZ(-s * r).translate(s * x, y, z), m); me.userData.skip = 1; me.receiveShadow = true; this.hull.add(me); }
    }
    if (X.vap) { const [x0, x1, z0, z1, sw, y] = X.vap, v = (this.vap = { t: { value: 0 }, a: { value: 0 } }), m = new THREE.ShaderMaterial({ uniforms: v, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t,a; float h(vec2 q){ return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5); } float n(vec2 q){ vec2 i=floor(q),f=fract(q); f*=f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      void main(){ float k=n(vec2(u.x*9.,u.y*3.+t*9.))*.6+n(vec2(u.x*21.,u.y*7.+t*17.))*.4, e=smoothstep(0.,.18,u.y)*smoothstep(0.,.6,1.-u.y)*smoothstep(0.,.12,u.x)*smoothstep(0.,.3,1.-u.x); gl_FragColor=vec4(vec3(.93,.95,.97),a*e*smoothstep(.25,.75,k)*.75); }` });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const g = new THREE.BufferGeometry(), Y = y + 0.1 + i * 0.16; g.setAttribute('position', new THREE.Float32BufferAttribute([s * x0, Y, z0, s * x1, Y, z0 + sw, s * x1, Y + 0.1, z1 + sw * 0.4, s * x0, Y + 0.25, z1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const me = new THREE.Mesh(g, m); me.userData.skip = 1; me.renderOrder = 3; this.hull.add(me); } this.vapM = m; }
  }
  // ---------- Basis ----------
  hummel() {
    const M = this.m, P = (this.paint = this.tint = skin(`vec3 wh=vec3(.9,.91,.92); float ax=abs(p.x), bo=step(ax,p.z>2.2?.36:.84)*step(p.y,1.2); float e=p.y+.1-max(0.,p.z)*.13; col=mix(wh,acc,bo*(1.-st(0.,e))); col=mix(col,acc,bo*bd(.07,.15,e)); col=mix(col,acc,st(3.,ax)); col=mix(col,acc,bd(2.7,2.82,ax)); col=mix(col,acc,step(ax,.12)*step(2.,p.z)*step(.5,p.y)); col*=1.-.16*ln(p.x,.55,.012)*step(.9,ax); col*=1.-.25*ln(p.z+.4,40.,.02)*bo;`, 0.34, 0, [0.9, 0.62], 0.5));
    this.put(P, [loft([[-2.5, 0, 0.8, 0.8], [-1.6, 0.02, 0.82, 0.86, 2.3], [-0.4, 0.04, 0.74, 0.82, 2.5], [0.8, 0.1, 0.56, 0.62, 2.4], [2.2, 0.24, 0.32, 0.38, 2.2], [3.35, 0.4, 0.08, 0.14]])]);
    this.put(M.a, [loft([[-3.3, 0, 0.6, 0.6], [-3.38, 0, 0.72, 0.72], [-3.2, 0, 0.92, 0.92], [-2.7, 0, 1, 1], [-2.35, 0, 0.98, 0.98], [-2.25, 0, 0.84, 0.84]], 32), ]);
    this.put(M.dark, [at(cyl(0.62, 0.62, 0.08, 28), 0, 0, -3.3, Math.PI / 2)]); const c = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; c.push(at(cyl(0.1, 0.1, 0.4, 8), Math.cos(a) * 0.42, Math.sin(a) * 0.42, -3.36, 0, 0, a + Math.PI / 2)); } this.put(M.metal, c);
    // zwei Flügel, Streben und Spanndrähte
    const up = [[0, 1.42, -1.95, 1.45, 0.18], [3.9, 1.6, -1.75, 1.4, 0.16], [4.35, 1.64, -1.5, 1, 0.08]], lo = [[0.4, -0.5, -1.35, 1.4, 0.18], [3.6, -0.3, -1.15, 1.3, 0.15], [4, -0.26, -0.95, 0.95, 0.07]]; this.put(P, [...this.both(up), ...this.both(lo)]);
    const bar = (a, b, r) => { const d = b.clone().sub(a), g = cyl(r, r, d.length(), 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, S = [], W = [];
    for (const s of [-1, 1]) { for (const z of [-1.5, -0.6]) { S.push(bar(V(s * 3, -0.33, z + 0.35), V(s * 3, 1.56, z), 0.05), bar(V(s * 0.6, 0.7, z), V(s * 0.75, 1.46, z), 0.045)); } W.push(bar(V(s * 0.75, 1.44, -1.1), V(s * 3, -0.33, -0.7), 0.014), bar(V(s * 0.6, -0.4, -0.7), V(s * 3, 1.55, -1.1), 0.014)); } this.put(M.dark, S); this.put(M.metal, W);
    this.pivot([[0.05, 0.42, 2.35, 1.05, 0.12], [1.55, 0.44, 2.6, 0.75, 0.06]], 0.42, 2.9); this.put(M.a, [this.fin([[0, 0, 2, 1.4, 0.14], [0.8, 0, 2.35, 1.15, 0.11], [1.25, 0, 2.75, 0.65, 0.05]], 0, 0.36, 0, 1)]);
    this.put(M.dark, [loft([[-0.5, 0.72, 0.1, 0.1], [-0.36, 0.74, 0.46, 0.18], [0.4, 0.7, 0.48, 0.18], [0.62, 0.68, 0.1, 0.1]])]); const ws = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 8, Math.PI * 1.1, Math.PI * 0.8, 0.5, 0.9), M.glass); ws.position.set(0, 0.62, -0.3); ws.userData.skip = 1; this.hull.add(ws);
    this.pilot = this.pico(); this.pilot.position.set(0, 1.0, 0.08); this.pilot.scale.setScalar(0.86); this.hull.add(this.pilot); for (const s of [-1, 1]) { this.leg(s * 1.15, -0.42, -0.95, 0.36, 1, false, true); S.length = 0; S.push(bar(V(s * 0.45, -0.55, -0.2), V(s * 1.15, -1.0, -0.9), 0.045), bar(V(s * 0.45, -0.6, -1.5), V(s * 1.15, -1.0, -1), 0.045)); this.put(M.dark, S); } this.put(M.tire, [at(cyl(0.14, 0.14, 0.1, 12), 0, 0.06, 3.1, 0, 0, Math.PI / 2)]);
    this.rotor(0, -3.42, 1.38); this.marks(4.35, 1.64, -1); this.tail = V(0, 1.5, 3.2);
  }
  flitz() {
    const M = this.m, P = (this.paint = this.tint = skin(`vec3 wh=vec3(.9,.91,.92); float ax=abs(p.x), bo=step(ax,p.z>2.7?.29:.585); float d=p.z+p.y*1.1; float m=max(1.-st(-2.1,d),bd(-1.8,-1.5,d)); m=max(m,bd(-.02,.2,p.y-.04*p.z)*step(-1.5,d)); m=max(m,st(.42,p.y)*step(.3,p.z)); col=mix(wh,acc,bo*m); col=mix(col,acc,st(3.1,ax)); col=mix(col,acc,bd(2.3,2.6,ax)*step(p.z,1.5)); col*=1.-.2*ln(p.z+.2,1.7,.009)*step(ax,3.); col*=1.-.2*ln(p.x,1.05,.01)*step(.75,ax);`, 0.26, 0, [0.8, 0.5], 0.5));
    this.put(P, [loft([[-3.9, 0, 0.36, 0.36], [-3.3, -0.02, 0.5, 0.54, 2.2], [-2.2, -0.03, 0.58, 0.68, 2.3], [-0.6, 0, 0.58, 0.72, 2.3], [1, 0.06, 0.5, 0.6, 2.2], [2.8, 0.16, 0.28, 0.36], [4.5, 0.28, 0.05, 0.1]], 32)]);
    this.put(P, [loft([[0.3, 0.55, 0.28, 0.36], [1.2, 0.5, 0.26, 0.34], [2.8, 0.36, 0.12, 0.22], [4, 0.3, 0.04, 0.08]])]);
    this.put(M.dark, [loft([[-3.35, -0.62, 0.2, 0.1, 4], [-3.3, -0.62, 0.26, 0.14, 4], [-2.2, -0.66, 0.22, 0.1, 3]], 20), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => at(cyl(0.055, 0.055, 0.2, 10), s * 0.56, 0.14, -3 + i * 0.26, 0.5, 0, s * 1.2)))]);
    const W = [[0.3, -0.42, -1.75, 2.3, 0.3], [2.2, -0.25, -1.45, 1.75, 0.21], [4.1, -0.06, -1.05, 1.1, 0.11], [4.4, 0.02, -0.8, 0.7, 0.05]]; this.put(P, this.both(W));
    this.pivot([[0.05, 0.28, 3.3, 1.05, 0.12], [1.65, 0.3, 3.6, 0.65, 0.05]], 0.28, 3.85); this.put(M.a, [this.fin([[0, 0, 2.7, 1.8, 0.15], [0.7, 0, 3.2, 1.3, 0.12], [1.45, 0, 3.8, 0.7, 0.05]], 0, 0.3, 0, 1)]);
    this.put(M.dark, [loft([[-1.35, 0.5, 0.2, 0.15], [-1.1, 0.52, 0.42, 0.22], [0.3, 0.52, 0.4, 0.24], [0.6, 0.5, 0.2, 0.15]])]); this.seat(0.83, -0.35, 0.72); this.glass([[-1.75, 0.5, 0.05, 0.05], [-1.35, 0.58, 0.3, 0.3], [-0.7, 0.64, 0.44, 0.62], [0, 0.64, 0.44, 0.64], [0.7, 0.6, 0.3, 0.42], [1.3, 0.55, 0.1, 0.16]], 0xbfe6ff, 0.28);
    this.leg(-1.3, -0.35, -1.15, 0.33); this.leg(1.3, -0.35, -1.15, 0.33); this.leg(0, 0.15, 3.5, 0.16, 1, true); this.rotor(0, -3.95, 1.36); this.marks(4.4, 0.02, -0.4); this.tail = V(0, 1.7, 4.3);
  }

  // ---------- Privatjets ----------
  pc24() {
    const P = (this.paint = skin(`col=${hex(0xf5f6f7)}; float cab=step(abs(p.x),.905)*(1.-step(8.2,p.z)); float s1=p.y+.05-smoothstep(1.,7.5,p.z)*.85+smoothstep(-5.,-8.,p.z)*.3;
      col=mix(col,${hex(0xc8202c)},cab*bd(-.43,-.27,s1)*st(.25,abs(n.x))); col=mix(col,${hex(0x4a5058)},cab*(1.-st(-.5,s1))); col=mix(col,${hex(0xc8202c)},st(1.05,p.y)*step(4.,p.z)*st(6.1,p.z+(p.y-1.)*-.9));
      float wz=mod(p.z+3.95,1.02)-.51; gl=ov(vec2(wz,p.y-.36),vec2(.21,.27))*step(-3.95,p.z)*step(p.z,2.15)*step(.5,abs(n.x))*cab;
      float ws=st(.2,p.y+(p.z+6.6)*-.12)*bd(-6.95,-5.75,p.z+abs(p.x)*-.45)*(1.-ln(p.x,1.3,.035)*step(abs(p.x),.2))*(1.-bd(.5,.57,abs(p.x)))*step(p.z,-5.); gl=max(gl,ws*step(abs(p.x),.95));
      col*=1.-.4*(ln(p.z-.2,2.6,.007)*cab+bd(-4.9,-4.885,p.z)*cab);`, 0.22, 0, [1.3, 0.75], 0.35));
    this.put(P, [loft([[-8.2, -0.25, 0.03, 0.03], [-8.05, -0.245, 0.16, 0.13], [-7.7, -0.22, 0.33, 0.28], [-7.2, -0.17, 0.52, 0.45], [-6.6, -0.08, 0.7, 0.66], [-5.9, 0.03, 0.82, 0.85], [-5.1, 0.07, 0.885, 0.94], [-4.3, 0.08, 0.9, 0.96], [2.6, 0.08, 0.9, 0.96], [4.2, 0.17, 0.79, 0.8], [6.2, 0.38, 0.48, 0.5], [7.9, 0.56, 0.15, 0.18], [8.15, 0.58, 0.04, 0.05]], 44), loft([[-2.2, -0.72, 0.2, 0.1], [-1.5, -0.72, 0.86, 0.3, 3], [1.9, -0.72, 0.86, 0.3, 3], [3.2, -0.6, 0.2, 0.1]], 30)]);
    this.put(P, this.both([[0.3, -0.72, -1.35, 3.1, 0.4], [3, -0.52, -0.62, 2.25, 0.29], [7.7, -0.14, 0.3, 1.2, 0.13], [8.2, 0.02, 0.5, 1, 0.1], [8.5, 0.75, 1, 0.55, 0.05]]));
    this.pod(1.68, 0.82, 1.9, 0.62, 2.9, P); this.put(P, [at(box(1.4, 0.2, 1.7), 1, 0.72, 3.4), at(box(1.4, 0.2, 1.7), -1, 0.72, 3.4), this.fin([[0, 0, 3.6, 4.2, 0.34], [0.7, 0, 4.9, 3.1, 0.3], [3.15, 0, 6.7, 1.9, 0.18]], 0, 0.75, 0, 1), loft([[6.35, 3.92, 0.02, 0.02], [6.75, 3.92, 0.13, 0.11], [8.1, 3.92, 0.12, 0.1], [8.85, 3.92, 0.02, 0.02]], 16)]); this.pivot([[0.02, 3.92, 6.65, 1.75, 0.16], [3.2, 3.92, 7.5, 1, 0.07]], 3.92, 7.5);
    this.leg(0, -0.6, -5.4, 0.24, 2); this.leg(-1.5, -0.6, 0.9, 0.36, 2); this.leg(1.5, -0.6, 0.9, 0.36, 2); this.marks(8.5, 0.75, 1.2); this.tail = V(0, 3.95, 8.9);
  }
  g650() {
    const P = (this.paint = skin(`col=${hex(0xf7f7f5)}; float cab=step(abs(p.x),1.335)*(1.-step(15.1,p.z)); float s1=p.y+.1-smoothstep(3.,14.5,p.z)*1.35+smoothstep(-10.,-15.,p.z)*.5;
      col=mix(col,${hex(0x16294d)},cab*(1.-st(-.62,s1))); col=mix(col,${hex(0xb8923f)},cab*bd(-.56,-.5,s1)); col=mix(col,${hex(0x16294d)},st(1.9,p.y)*step(8.,p.z)*st(10.6,p.z-(p.y-1.5)*.78)); col=mix(col,${hex(0xb8923f)},st(1.9,p.y)*step(8.,p.z)*bd(10.2,10.4,p.z-(p.y-1.5)*.78));
      float wz=mod(p.z+8.6,1.62)-.81; gl=ov(vec2(wz,p.y-.42),vec2(.36,.27))*step(-8.6,p.z)*step(p.z,4.3)*step(.5,abs(n.x))*cab;
      float ws=st(.22,p.y+(p.z+12.4)*-.1)*bd(-12.9,-11.15,p.z+abs(p.x)*-.5)*(1.-ln(p.x,3.,.05)*step(abs(p.x),.3))*(1.-bd(.72,.81,abs(p.x)))*step(p.z,-9.9); gl=max(gl,ws*step(abs(p.x),1.35));
      col*=1.-.35*(ln(p.z-.4,4.1,.009)*cab+bd(-9.9,-9.88,p.z)*cab);`, 0.2, 0, [1.9, 1.1], 0.35));
    this.put(P, [loft([[-15, -0.46, 0.04, 0.04], [-14.8, -0.45, 0.22, 0.18], [-14.2, -0.4, 0.5, 0.41], [-13.4, -0.3, 0.78, 0.66], [-12.4, -0.14, 1.04, 0.96], [-11.3, -0.02, 1.22, 1.22], [-10, 0.03, 1.31, 1.35], [-8.8, 0.04, 1.33, 1.38], [5, 0.04, 1.33, 1.38], [8, 0.2, 1.17, 1.18], [11.5, 0.58, 0.72, 0.76], [14.6, 1, 0.22, 0.27], [15.1, 1.06, 0.05, 0.06]], 48), loft([[-4.6, -1.05, 0.3, 0.15], [-3.4, -1.05, 1.28, 0.46, 3], [3.4, -1.05, 1.28, 0.46, 3], [5.6, -0.9, 0.3, 0.15]], 32)]);
    this.put(P, this.both([[0.5, -1.08, -3.9, 8.3, 0.9], [4.8, -0.68, -0.4, 4.9, 0.5], [13.4, 0.16, 5.9, 2, 0.18], [14.5, 0.42, 6.8, 1.5, 0.13], [14.95, 1.1, 7.5, 1, 0.09], [15.2, 2.1, 8.4, 0.6, 0.05]]));
    this.pod(2.5, 1.12, 5.6, 0.93, 5, P); this.put(P, [at(box(1.9, 0.28, 3), 1.55, 1, 8.3), at(box(1.9, 0.28, 3), -1.55, 1, 8.3), this.fin([[0, 0, 7.2, 6.8, 0.5], [1.1, 0, 9.3, 4.9, 0.44], [5.3, 0, 12.7, 3, 0.26]], 0, 1.1, 0, 1), loft([[12.1, 6.5, 0.03, 0.03], [12.8, 6.5, 0.2, 0.17], [15, 6.5, 0.18, 0.14], [16.1, 6.5, 0.03, 0.03]], 18)]); this.pivot([[0.03, 6.5, 12.6, 2.9, 0.25], [5.2, 6.5, 15.3, 1.4, 0.1]], 6.5, 14.2);
    this.leg(0, -0.9, -10, 0.36, 2); this.leg(-2.1, -0.9, 1.6, 0.55, 2); this.leg(2.1, -0.9, 1.6, 0.55, 2); this.marks(15.2, 2.1, 8.6); this.tail = V(0, 6.5 * 0.8, 16.1 * 0.8);
  }

  // ---------- Kampfjets ----------
  f16() {
    const P = (this.paint = skin(`vec3 dk=${hex(0x66717c)}, md=${hex(0x87929c)}, lt=${hex(0xa4aeb6)}; float e=p.z+nz(p.xz*.9)*1.1; col=mix(lt,md,smoothstep(-.25,.2,n.y)); col=mix(col,dk,smoothstep(.15,.5,n.y+(nz(p.xz*.7+4.)-.5)*.25)*smoothstep(-3.4,-2.6,e)); col=mix(col,${hex(0x5a646d)},1.-st(-6.15,p.z)); ${PANEL('1.07', '.83', '.2')} col*=1.-.5*bd(-6.17,-6.14,p.z);`, 0.5, 0.12, [0.55, 0.42], 1)), M = this.m;
    this.put(P, [loft([[-7.75, -0.02, 0.02, 0.02], [-7.4, -0.02, 0.1, 0.1], [-6.7, 0, 0.27, 0.27], [-6, 0.02, 0.4, 0.41], [-5, 0.05, 0.52, 0.54], [-4, 0.06, 0.6, 0.62], [-2.8, 0.04, 0.72, 0.68, 2.3], [-1, 0, 0.92, 0.7, 2.6], [1.5, 0, 0.98, 0.7, 2.7], [3.6, 0.02, 0.88, 0.68, 2.4], [5, 0.04, 0.7, 0.66], [5.9, 0.04, 0.62, 0.62]], 44), loft([[-2.1, 0.52, 0.34, 0.4], [-1, 0.5, 0.42, 0.42], [1.5, 0.45, 0.4, 0.4], [4, 0.4, 0.26, 0.3], [5.5, 0.35, 0.1, 0.16]], 28), loft([[-2.75, -0.92, 0.62, 0.36, 3.2], [-2, -0.93, 0.68, 0.42, 3], [0, -0.8, 0.72, 0.5, 2.8], [2.4, -0.5, 0.7, 0.42, 2.6], [4.2, -0.25, 0.5, 0.3]], 36)]);
    this.put(M.dark, [loft([[-2.765, -0.92, 0.55, 0.3, 3.2], [-2.7, -0.92, 0.55, 0.3, 3.2]], 32), loft([[-4.95, 0.46, 0.2, 0.1], [-4.6, 0.5, 0.36, 0.2], [-2.5, 0.52, 0.38, 0.22], [-2.2, 0.5, 0.2, 0.1]])]);
    this.put(P, [...this.both([[0.42, 0.06, -4.35, 4.6, 0.1], [0.95, 0.04, -2.2, 3.2, 0.1], [1.5, 0.02, -0.75, 2.4, 0.1]]), ...this.both([[0.8, 0, -1.25, 5, 0.24], [4.68, -0.02, 2, 1.2, 0.05]]), this.fin([[0, 0, 1.3, 4, 0.2], [0.5, 0, 2.3, 3.4, 0.2], [3.05, 0, 4.75, 1.5, 0.07]], 0, 0.62, 0, 1), ...[-1, 1].map((s) => this.fin([[0, 0, 3.9, 1.5, 0.07], [0.75, 0, 4.4, 0.85, 0.04]], 0.5, -0.45, 2.6, s)), ...[-1, 1].map((s) => at(box(0.5, 0.26, 2.4), s * 0.85, 0, 4.9)), ...[-1, 1].map((s) => at(cyl(0.06, 0.06, 2.7, 10), s * 4.76, -0.02, 2.5, Math.PI / 2)), ...[-1, 1].map((s) => at(new THREE.ConeGeometry(0.06, 0.3, 10), s * 4.76, -0.02, 1, -Math.PI / 2))]);
    this.pivot([[0.75, -0.04, 4.5, 2.5, 0.1], [2.8, -0.22, 6, 1.05, 0.04]], -0.04, 5.8); this.nozzle(0, 0.04, 5.85, 0.61, 1.15); this.put(M.metal, [at(cyl(0.012, 0.02, 0.7, 6), 0, -0.02, -8, Math.PI / 2)]);
    this.seat(0.72, -3.55, 0.62); this.glass([[-5.4, 0.46, 0.04, 0.04], [-5, 0.52, 0.27, 0.22], [-4.3, 0.58, 0.41, 0.5], [-3.4, 0.6, 0.43, 0.63], [-2.6, 0.58, 0.39, 0.52], [-1.9, 0.55, 0.28, 0.32]], 0xb5965a, 0.42);
    this.leg(0, -0.9, -1.9, 0.24); this.leg(-1.05, -0.6, 1.3, 0.35); this.leg(1.05, -0.6, 1.3, 0.35); this.marks(4.76, -0.02, 3.2); this.tail = V(0, 3.65, 6.1);
  }
  f18() {
    const P = (this.paint = skin(`vec3 dk=${hex(0x87919a)}, lt=${hex(0xb2bac1)}; col=mix(lt,dk,smoothstep(-.1,.35,n.y+(nz(p.xz*.6)-.5)*.2)); col=mix(col,${hex(0x727c85)},1.-st(-6.9,p.z)); ${PANEL('1.22', '.94', '.2')} col*=1.-.5*bd(-6.92,-6.89,p.z); col*=1.-.35*smoothstep(5.2,7.,p.z)*step(abs(p.x),1.3)*nz(p.xz*vec2(5.,1.));`, 0.5, 0.1, [0.62, 0.47], 1)), M = this.m;
    this.put(P, [loft([[-8.6, -0.1, 0.02, 0.02], [-8.2, -0.09, 0.13, 0.13], [-7.4, -0.05, 0.34, 0.34], [-6.4, 0, 0.5, 0.53], [-5.2, 0.06, 0.6, 0.68], [-3.8, 0.1, 0.66, 0.76], [-2.4, 0.08, 0.74, 0.76, 2.3], [-0.8, 0.02, 0.98, 0.68, 3], [1.5, 0, 1.22, 0.64, 3.4], [4, 0, 1.22, 0.62, 3.4], [6.2, 0.02, 1.1, 0.52, 3], [7.1, 0.02, 0.98, 0.43, 3]], 44), loft([[-2.6, 0.62, 0.3, 0.36], [-1, 0.5, 0.38, 0.38], [2, 0.42, 0.42, 0.32], [5, 0.3, 0.36, 0.26], [6.8, 0.2, 0.1, 0.1]], 28), ...[-1, 1].map((s) => loft([[-1.9, -0.28, 0.38, 0.5, 3], [-1, -0.28, 0.42, 0.52, 3], [1.5, -0.24, 0.42, 0.46, 3], [4, -0.1, 0.2, 0.3]], 30).translate(s * 1.08, 0, 0))]);
    this.put(M.dark, [...[-1, 1].map((s) => loft([[-1.915, -0.28, 0.32, 0.43, 3], [-1.85, -0.28, 0.32, 0.43, 3]], 28).translate(s * 1.08, 0, 0)), loft([[-5.9, 0.52, 0.2, 0.1], [-5.5, 0.56, 0.4, 0.22], [-3.4, 0.6, 0.42, 0.24], [-3, 0.58, 0.2, 0.1]])]);
    this.put(P, [...this.both([[0.45, 0.3, -5.1, 6, 0.1], [0.95, 0.26, -3.5, 4.6, 0.12], [1.5, 0.2, -1.7, 3, 0.12], [1.9, 0.16, -0.6, 2, 0.1]]), ...this.both([[1.1, 0.12, -0.6, 4.4, 0.25], [5.7, -0.04, 1.2, 1.8, 0.07]]), ...[-1, 1].map((s) => this.fin([[0, 0, 2.5, 3.2, 0.2], [0.5, 0, 3, 2.7, 0.17], [2.65, 0, 4.9, 1.25, 0.06]], 0.95, 0.35, 0.36, s)), ...[-1, 1].map((s) => at(cyl(0.065, 0.065, 2.9, 10), s * 5.78, -0.04, 1.9, Math.PI / 2)), ...[-1, 1].map((s) => at(new THREE.ConeGeometry(0.065, 0.32, 10), s * 5.78, -0.04, 0.3, -Math.PI / 2))]);
    this.pivot([[1, -0.12, 4.9, 2.8, 0.12], [3.3, -0.2, 6.9, 1.2, 0.05]], -0.12, 6.4); for (const s of [-1, 1]) this.nozzle(s * 0.5, 0, 6.95, 0.46, 1.2);
    this.seat(0.82, -4.5, 0.64); this.glass([[-6.4, 0.46, 0.04, 0.04], [-6, 0.54, 0.28, 0.24], [-5.3, 0.62, 0.43, 0.52], [-4.3, 0.66, 0.46, 0.66], [-3.4, 0.66, 0.4, 0.54], [-2.5, 0.62, 0.26, 0.34]], 0x9fb9c9, 0.46);
    this.leg(0, -0.6, -4.2, 0.24, 2); this.leg(-1.35, -0.5, 1.7, 0.36); this.leg(1.35, -0.5, 1.7, 0.36); this.marks(5.78, -0.04, 2.8); this.tail = V(0, 0.6, 7.6);
  }
  f22() {
    const P = (this.paint = skin(`vec3 dk=${hex(0x55606a)}, md=${hex(0x75818a)}, lt=${hex(0x8f9aa2)}; float q=nz(p.xz*.42+7.)*.7+nz(p.xz*1.1)*.3; col=mix(lt,mix(md,dk,smoothstep(.42,.56,q)),smoothstep(-.2,.15,n.y)); float a=p.z-.9*abs(p.x), b=p.z+.36*abs(p.x); col=mix(col,lt,1.-st(-7.55,p.z)); col*=1.-.4*max(ln(a,2.1,.009),ln(b,2.4,.009))*step(.3,abs(n.y)); col*=.94+.12*nz(p.xz*vec2(5.,.8)); col*=1.-.45*ln(p.x,40.,.012)*step(0.,p.z);`, 0.42, 0.3, [1.1, 0.9], 0.7)), M = this.m;
    this.put(P, [loft([[-9.35, -0.05, 0.02, 0.02, 1.6], [-8.9, -0.03, 0.2, 0.13, 1.6], [-8, 0.02, 0.46, 0.34, 1.6], [-6.8, 0.1, 0.72, 0.56, 1.7], [-5.4, 0.14, 0.9, 0.72, 1.8], [-3.9, 0.12, 1.15, 0.76, 2.2], [-2.6, 0.06, 1.75, 0.72, 3.2], [0, 0.04, 2.02, 0.7, 4], [3.5, 0.05, 1.95, 0.66, 4], [6, 0.05, 1.62, 0.5, 4], [7.4, 0.05, 1.36, 0.37, 5]], 48), loft([[-3.6, 0.6, 0.36, 0.4], [-1.5, 0.52, 0.5, 0.42], [2.5, 0.42, 0.5, 0.36], [6.5, 0.3, 0.2, 0.14]], 28), ...[-1, 1].map((s) => loft([[-4.3, -0.08, 0.42, 0.5, 7], [-3, -0.1, 0.5, 0.56, 6], [0, -0.1, 0.5, 0.52, 5], [2, 0, 0.3, 0.3, 3]], 32).translate(s * 1.5, 0, 0))]);
    this.put(M.dark, [...[-1, 1].map((s) => loft([[-4.32, -0.08, 0.36, 0.43, 7], [-4.25, -0.08, 0.36, 0.43, 7]], 32).translate(s * 1.5, 0, 0)), loft([[-6.9, 0.58, 0.2, 0.1], [-6.5, 0.62, 0.4, 0.2], [-4.5, 0.64, 0.42, 0.22], [-4, 0.62, 0.2, 0.1]])]);
    this.put(P, [...this.both([[1, 0.16, -5.9, 5, 0.06], [1.95, 0.1, -3.4, 6, 0.2]]), ...this.both([[1.6, 0.08, -2.75, 8.5, 0.36], [6.3, 0, 1.75, 2.6, 0.11], [6.78, 0, 2.6, 1.3, 0.05]]), ...[-1, 1].map((s) => this.fin([[0, 0, 2.7, 4.2, 0.24], [2.45, 0, 4.9, 2.2, 0.1], [2.95, 0, 5.8, 1, 0.05]], 1.55, 0.4, 0.49, s)), ...[-1, 1].map((s) => at(box(0.75, 0.3, 2.8), s * 1.65, 0.04, 6.4))]);
    this.pivot([[1.4, 0.02, 5.5, 3.6, 0.15], [4, 0, 7.6, 1.75, 0.07], [4.45, 0, 8.4, 0.8, 0.04]], 0.02, 7.4);
    for (const s of [-1, 1]) { this.nozzle(s * 0.62, 0.05, 7, 0.3, 0.8); this.put(this.noz, [at(box(1.05, 0.07, 1.5), s * 0.62, 0.3, 8, -0.13), at(box(1.05, 0.07, 1.5), s * 0.62, -0.2, 8, 0.13)]); this.put(P, [at(box(0.09, 0.5, 1.2), s * 1.17, 0.05, 7.8), at(box(0.09, 0.5, 1.2), s * 0.07, 0.05, 7.8)]); }
    this.seat(0.82, -5.4, 0.64); this.glass([[-7.6, 0.42, 0.04, 0.04], [-7, 0.56, 0.27, 0.24], [-6.2, 0.64, 0.42, 0.52], [-5.3, 0.68, 0.46, 0.64], [-4.3, 0.66, 0.4, 0.54], [-3.2, 0.62, 0.22, 0.28]], 0xb39a62, 0.44);
    this.leg(0, -0.6, -4.6, 0.26); this.leg(-1.6, -0.5, 1.6, 0.4); this.leg(1.6, -0.5, 1.6, 0.4); this.marks(6.78, 0, 3.4); this.tail = V(0, 0.5, 8.6);
  }

  // ---------- B-2: ein einziger Flügel, aus einer Höhenfunktion gerechnet ----------
  b2() {
    const Z0 = 10.4, B = [[0, 21], [4.6, 18.01], [7.5, 19.9], [15.2, 14.9], [22.3, 19.5], [26.2, 17.05]], LE = (x) => 0.65 * x + 0.35 * Math.exp(-x * 1.6), TE = (x) => { let i = 0; while (i < B.length - 2 && x > B[i + 1][0]) i++; const [a, b] = [B[i], B[i + 1]]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
    const foil = (u) => (Math.sqrt(u) * (1 - u)) / 0.385, T = (x) => lerp(lerp(0.62, 0.4, smooth(0, 13, x)), 0.06, smooth(12, 26, x));
    const top = (x, z, u) => foil(u) * T(x) + 1.3 * Math.exp(-((x / 2.15) ** 2)) * smooth(1.1, 5.6, z) * (1 - smooth(7, 17.5, z)) + 0.86 * Math.exp(-(((x - 4.75) / 1.55) ** 4)) * (DET.v ? smooth(5.95, 6.45, z) : smooth(5.6, 6.7, z)) * (1 - smooth(9, 16.8, z)) - (DET.v ? 0.24 * smooth(3.9, 4.02, x) * (1 - smooth(5.5, 5.62, x)) * smooth(14.1, 14.35, z) * (1 - smooth(14.6, 18.2, z)) : 0), bot = (x, z, u) => -foil(u) * T(x) * 0.6 - 0.62 * Math.exp(-((x / 5.6) ** 4)) * smooth(2, 7, z) * (1 - smooth(11, 18, z));
    const half = [...new Set([...Array(DET.v ? 68 : 27).keys()].map((i) => i * (DET.v ? 0.12 : 0.3)).concat([...Array(21).keys()].map((i) => 8.1 + i * 0.9), B.map((b) => b[0])))].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 0.06 || B.some((b) => b[0] === x)), xs = [...half.slice(1).map((x) => -x).reverse(), ...half], nu = DET.v ? 112 : 52, pos = [], ix = [];
    for (const f of [top, bot]) { const o = pos.length / 3; for (const X of xs) { const x = Math.abs(X), a = LE(x), b = Math.max(TE(x), a + 0.04); for (let j = 0; j <= nu; j++) { const u = (1 - Math.cos((j / nu) * Math.PI)) / 2, z = a + (b - a) * u; pos.push(X, f(x, z, u), z - Z0); } } for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nu; j++) { const a = o + i * (nu + 1) + j, b = a + nu + 1; f === top ? ix.push(a, a + 1, b, b, a + 1, b + 1) : ix.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const P = (this.paint = skin(`float ax=abs(p.x), z=p.z+${Z0}, a=z-.65*ax, b=z+.65*ax; col=mix(${hex(0x555b63)},${hex(0x454b53)},smoothstep(.35,.65,nz(p.xz*.35))); col=mix(col,${hex(0x343a41)},(1.-st(.75,a))*.85); float tl=min(21.-b,min(15.-z+.65*ax,24.8-b));
      col*=1.-.42*max(max(ln(a,3.4,.02),ln(b,3.4,.02)),ln(a+1.1,10.2,.03)); col=mix(col,${hex(0x343a41)},bd(15.2,15.35,b)*.6);
      float dn=step(n.y,0.); col*=1.+.5*dn; col*=1.-.5*dn*max(max(bd(1.55,1.62,ax),ln(p.x,40.,.03))*bd(8.,14.,z+tri0(ax)), bd(8.,8.07,z+tri0(ax))*step(ax,1.6)); // Bombenschacht
 col*=.9+.2*nz(p.xz*vec2(2.4,.5));
      float up=step(0.,n.y); float tri=abs(fract(ax/.72)-.5)*.5; gl=up*st(.04,-n.z)*bd(3.3,6.2,ax)*bd(5.75+tri,6.55+tri*.4,z); // gezackte Einläufe
      float wz=z-ax*.62; float wm=up*bd(3.35,4.35,wz)*st(.38,p.y)*(1.-st(1.72,ax))*(1.-ln(p.x,9.,.045))*(1.-bd(.95,1.04,ax)); gl=max(gl,wm); // Cockpitfenster
      col=mix(col,${hex(0x6b6259)},up*bd(3.9,5.6,ax)*smoothstep(14.2,15.6,z)*(1.-smoothstep(17.4,18.6,z))*.8); col=mix(col,vec3(.012),up*bd(3.95,5.55,ax)*bd(14.0,14.5,z)); // Abgasrinnen`, 0.62, 0.05, [2.4, 1.9], 0.8)); this.put(P, [g]);
    this.leg(0, -0.7, -5.6, 0.45, 2); this.leg(-5.4, -0.5, 1.9, 0.6, 2); this.leg(5.4, -0.5, 1.9, 0.6, 2); this.leg(-5.4, -0.5, 3.3, 0.6, 2); this.leg(5.4, -0.5, 3.3, 0.6, 2); this.marks(26, 0, 7.2); this.tail = V(0, 0.2, 10.4 * 0.7);
  }

  update(dt, t, st, inp) {
    const s = this.s, S = this.spec; s.p = damp(s.p, inp.pitch, 12, dt); s.r = damp(s.r, inp.roll + (inp.spin || 0), 12, dt); s.rpm = damp(s.rpm, st.grounded && st.speed < 3 && !inp.gas ? 9 : 26 + st.speed * 0.22, 2.5, dt);
    if (this.prop) { this.prop.rotation.z -= s.rpm * dt; this.disc.material.opacity = Math.min(0.2, s.rpm * 0.007); }
    this.stabs.forEach((g, i) => { g.rotation.x = -s.p * 0.22 - (S.jet === 2 ? s.r * 0.1 * (i ? -1 : 1) : 0); });
    const want = st.grounded || (st.speed < S.lift * 1.5 && st.agl < 130) ? 0 : 1; this.up = clamp(this.up + Math.sign(want - this.up) * dt * 0.8, 0, 1); const k = this.up * this.up * (3 - 2 * this.up);
    s.sqv += (-s.sq * 160 - s.sqv * 13) * dt; s.sq = clamp(s.sq + s.sqv * dt, -0.35, 0.2); for (const g of this.legs) { g.position.y = g.userData.y - s.sq / this.k; if (g.userData.fold) { g.rotation.x = k * 1.5; g.visible = k < 0.97; } } this.root.position.y = s.sq;
    this.gasK = damp(this.gasK, inp.gas ? 1 : 0, 5, dt); if (this.glowMat) this.glowMat.opacity = this.gasK * (S.jet === 2 ? 0.95 : 0.25); if (this.vap) { const v = this.vap; v.t.value = t % 100; v.a.value = damp(v.a.value, st.grounded ? 0 : smooth(S.g * 0.5, S.g * 0.8, st.g || 1), 5, dt); this.vapM.visible = v.a.value > 0.02; }
    for (const g of this.flames) { g.visible = this.gasK > 0.04; const f = this.gasK * (0.92 + 0.08 * Math.sin(t * 71) + 0.06 * Math.sin(t * 113)); g.scale.set(0.75 + 0.25 * f, 0.75 + 0.25 * f, f); }
    this.pilot.rotation.set(-s.p * 0.15, -s.r * 0.4, s.r * 0.12);
  }
}
// [Antennen y,z,Höhe,Länge] [Entlader von, bis, Anzahl] [Rahmen z,y,Breite,Höhe] [Sonden] [Leuchtstreifen] [Kennzeichen Text,Breite,x,y,z,Neigung,Farbe] [Nebel x0,x1,z0,z1,Pfeilung,y]
const EXTRA = {
  hummel: { mark: [['02', 1.1, 0.09, 1.0, 3, 0, '#ffffff']] },
  flitz: { ant: [[0.95, 1.2]], frame: [[0.1, 0.64, 0.44, 0.645], [-1.02, 0.615, 0.375, 0.47]], wick: [[[1.4, -0.3, 0.4], [3.9, -0.08, 0.1], 5]], mark: [['03', 1.2, 0.1, 1.05, 3.9, 0, '#ffffff']] },
  pc24: { ant: [[1, -3, 0.24, 0.3], [1, -0.8, 0.34, 0.4], [-0.86, -3.4, -0.22, 0.3]], probe: [[0.62, -0.2, -6.5]], wick: [[[3.4, -0.5, 1.6], [7.8, -0.13, 1.5], 7], [[0.6, 3.92, 8.45], [3, 3.92, 8.5], 4]], mark: [['SF-024', 1.5, 2.315, 0.85, 3.2]] },
  g650: { ant: [[1.38, -8, 0.3, 0.42], [1.38, -4.6, 0.42, 0.5], [1.38, 1, 0.3, 0.42], [-1.3, -8.4, -0.3, 0.4]], probe: [[1, -0.3, -12.1]], wick: [[[6, -0.55, 4.8], [14, 0.3, 7.9], 10], [[1, 6.5, 15.6], [4.9, 6.5, 16.6], 5]], mark: [['SF-650', 2.2, 3.445, 1.15, 7.8]] },
  f16: { ant: [[0.86, -0.9, 0.24, 0.34], [-1.28, 0.4, -0.22, 0.3]], probe: [[0.3, -0.05, -6.5]], frame: [[-2.65, 0.582, 0.395, 0.53]], wick: [[[1.6, 0, 3.6], [4.5, 0, 3.2], 5]], strip: [[0.6, 0.1, -4.2], [0.1, 2.1, 5.4, 0, 0.5, 0.08]], mark: [['P16', 1.35, 0.1, 2.5, 5.1]], vap: [0.7, 4.3, -1.4, 4.2, 2.6, 0.1] },
  f18: { ant: [[0.8, -1.2, 0.24, 0.34], [-0.58, -3, -0.22, 0.3]], probe: [[0.42, -0.1, -7]], frame: [[-3.45, 0.66, 0.405, 0.55], [-5.5, 0.6, 0.385, 0.45]], wick: [[[2, 0.1, 3.7], [5.4, -0.03, 3], 6]], strip: [[0.625, 0.06, -5], [1.19, 0.05, 3]], mark: [['P18', 1.3, 1.6, 1.72, 4.75, 0.36]], vap: [0.9, 5.2, -1.6, 4.4, 1.8, 0.3] },
  f22: { frame: [[-3.85, 0.64, 0.33, 0.43]], strip: [[0.97, 0.14, -5.1]], mark: [['P22', 1.5, 2.32, 1.62, 5.2, 0.49]], vap: [1.5, 6, -2.6, 6, 4, 0.3] },
  b2: { vap: [1.5, 20, -6, 8, 11.5, 0.7] },
};
// Grafikstufe gewechselt: alles neu und passend fein bauen
export const refine = () => { for (const k in cache) { scrap(cache[k]); delete cache[k]; } };
const scrap = (p) => { p.root.removeFromParent(); p.root.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); };
const cache = {};
export const weg = scrap;
export const craft = (id) => (cache[id] ||= bauen(id));
// Ein eigenes, neues Exemplar (online braucht jeder Mitspieler eines)
export function bauen(id, max = 2) { DET.v = Math.min(max, { einfach: 0, normal: 1, episch: 2 }[Q.id]); const p = id === 'moewe' ? new Plane() : new Craft(id); p.id = id; p.spec = SPECS[id]; p.tail ||= V(0, 1.5, 4.4); p.root.traverse((o) => { const m = o.material; if (m?.isMeshStandardMaterial) m.shadowSide = THREE.DoubleSide; if (m?.isMeshStandardMaterial && !Object.hasOwn(m, 'onBeforeCompile')) cap(m, [p.m.a, p.m.b, p.m.body].includes(m) ? DET.v : 0); }); return p; }
// Umriss von oben, aus dem echten Modell gezeichnet: weiss, R Pixel pro Meter
const shapes = {}, R = 10;
export function shape(id) {
  if (shapes[id]) return shapes[id]; DET.v = 0; const p = id === 'moewe' ? new Plane() : new Craft(id), s = SPECS[id], [len, span] = s.real || [s.len, s.span], c = document.createElement('canvas'), inv = new THREE.Matrix4(), m = new THREE.Matrix4(), a = V(0, 0, 0), T = []; p.root.updateMatrixWorld(true); inv.copy(p.root.matrixWorld).invert();
  let x1 = 0, z0 = 1e9, z1 = -1e9; p.root.traverse((o) => { if (!o.isMesh || o.userData.skip || o === p.disc || o === p.scarf || o.material?.transparent || o.material?.blending === THREE.AdditiveBlending) return; m.multiplyMatrices(inv, o.matrixWorld); const q = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : q.count; for (let i = 0; i < n; i++) { a.fromBufferAttribute(q, ix ? ix.getX(i) : i).applyMatrix4(m); T.push(a.x, a.z); x1 = Math.max(x1, Math.abs(a.x)); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z); } });
  scrap(p); const k = (span / 2 / x1) * R; c.width = Math.ceil(span * R) + 4; c.height = Math.ceil((z1 - z0) * k) + 4; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < T.length; i += 6) { if ((T[i + 2] - T[i]) * (T[i + 5] - T[i + 1]) < (T[i + 4] - T[i]) * (T[i + 3] - T[i + 1])) for (const j of [0, 1]) [T[i + 2 + j], T[i + 4 + j]] = [T[i + 4 + j], T[i + 2 + j]]; g.moveTo(c.width / 2 + T[i] * k, 2 + (T[i + 1] - z0) * k); g.lineTo(c.width / 2 + T[i + 2] * k, 2 + (T[i + 3] - z0) * k); g.lineTo(c.width / 2 + T[i + 4] * k, 2 + (T[i + 5] - z0) * k); g.closePath(); } g.fill('nonzero'); g.stroke();
  return (shapes[id] = { c, w: c.width / R, h: c.height / R, len, span });
}
export const drawn = (id) => !!shapes[id];
export { LIVERIES };
