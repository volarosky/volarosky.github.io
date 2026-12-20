// Zeichnet die Eishöhle: Röhre mit Eiszapfen, Säulen und Kristallen, Dach aus Schnee, Eisberge im Meer
import * as THREE from 'three';
import { HOEHLE as E } from './hoehle.js';
import { heightAt } from './world.js';
import { MAP } from './maps/index.js';
import { RACES, rennRinge } from './rennen.js';
import { noise } from './noise.js';
import { rng, clamp, smooth } from './util.js';
import { part, M, cone, cyl, ico } from './props.js';
// Eiswand: Schichten, feine helle Risse, Glanz an den Kanten, in der Ferne tiefes Blau
const WAND = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: {},
  vertexShader: 'attribute vec3 color; varying vec3 vP,vC; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vC=color; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
  fragmentShader: `varying vec3 vP,vC;
  float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float riss(vec3 p){ return 1.-smoothstep(.0,.055,abs(n(p+2.5*n(p*.6))-.5)); }
  void main(){
    vec3 V=normalize(cameraPosition-vP), N=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(N,V)<0.) N=-N; float d=length(cameraPosition-vP), tag=vC.r;
    float a=n(vP*.05), b=n(vP*.16+7.), c=n(vP*.6), nah=exp(-d/170.);
    vec3 k=mix(vec3(.004,.035,.13),vec3(.02,.2,.42),smoothstep(.25,.8,a*.6+b*.4)); k=mix(k,vec3(.07,.06,.3),.6*smoothstep(.45,.75,n(vP*.011+3.)));
    k*=.55+.9*b+.35*(c-.5)*nah; k*=1.-.45*vC.b;
    k+=vec3(.12,.62,.85)*(riss(vP*.07)*.5+riss(vP*.19+11.)*.35*nah)*(.35+.9*smoothstep(.35,.7,a));
    float F=pow(1.-max(dot(N,V),0.),3.); k+=vec3(.1,.42,.6)*F*.55; k+=vec3(.5,.8,1.)*pow(max(dot(reflect(-V,N),normalize(vec3(.2,.9,.3))),0.),18.)*.5;
    k=mix(k,vec3(.42,.62,.8)*(.55+.5*b+.25*c*nah),vC.g*.75*smoothstep(.2,.6,b+.25));
    k=mix(k,k*1.6+vec3(.1,.32,.45)*(.6+.6*b),tag*.85);
    k=mix(vec3(.012,.12,.27)+vec3(.1,.28,.36)*tag,k,exp(-d*d/230000.));
    gl_FragColor=vec4(k,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const C = (h) => new THREE.Color(h), MITTE = C(0x2390c8), HELL = C(0xa9ecff), SCHNEE = C(0xf1f8fc);
export class Eishoehle {
  constructor(scene, solid) {
    const R = rng(77), matt = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); matt.userData.kind = 'frei'; // ohne Geländeschatten
    const zapf = matt.clone(); zapf.userData.kind = 'frei'; zapf.emissive.set(0x3fa6d8); zapf.emissiveIntensity = 0.55;
    const add = (pos, col, mat, shadow) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = !!shadow; scene.add(m); return m; };
    const eis = WAND, N = 36, P = E.p, tmp = new THREE.Color(), V = (i, k) => { // Punkt auf der Röhrenwand, nur nach aussen gewölbt
      const a = (k % N) / N * Math.PI * 2, [x, z, y] = P[i], [u, v] = E.seite(i), c = Math.cos(a), s = Math.sin(a), b = E.R + 1 + 5.5 * Math.max(0, 0.45 + 0.8 * noise(i * 0.17 + c * 1.7, s * 1.7 + i * 0.07) + 0.16 * noise(i * 0.7 + 40, c * 3 + s * 2)); return [x + u * c * b, y + s * b, z + v * c * b, b - E.R, a, i]; };
    const farbe = (i, a, tief, A, B) => tmp.setRGB(1 - smooth(0, 34, Math.min(i - A, B - i)), smooth(-0.6, -0.95, Math.sin(a)), clamp(tief / 7, 0, 1)); // Tageslicht, Schneeboden, Tiefe: den Rest malt der Shader
    for (const [A, B] of E.seg) {
      for (let von = A; von < B; von += 24) { // Stücke zu 240 m
        const pos = [], col = [], bis = Math.min(B, von + 24);
        for (let i = von; i < bis; i++) for (let k = 0; k < N; k++) {
          const a = V(i, k), b = V(i, k + 1), c = V(i + 1, k), d = V(i + 1, k + 1);
          for (const T of [[a, b, c], [b, d, c]]) {
            for (const e of T) { const f = farbe(e[5], e[4], e[3], A, B); pos.push(e[0], e[1], e[2]); col.push(f.r, f.g, f.b); }
          }
        }
        add(pos, col, eis);
      }
      // Dach aus Schnee über dem Spalt
      const pos = [], col = [], U = 8, H = (i, k) => { const w = (k / U) * 2 - 1, [x, z] = P[i], [u, v] = E.seite(i), q = w * E.B, X = x + u * q, Z = z + v * q; return [X, Math.abs(w) === 1 ? heightAt(X, Z) - 1 : E.decke(i) + 9 * (1 - w * w) + 3 * noise(X / 40, Z / 40), Z]; };
      for (let i = A; i < B; i++) for (let k = 0; k < U; k++) { const a = H(i, k), b = H(i, k + 1), c = H(i + 1, k), d = H(i + 1, k + 1), s = 0.94 + 0.05 * noise(i, k); for (const e of [a, c, b, b, c, d]) { pos.push(...e); col.push(SCHNEE.r * s, SCHNEE.g * s, SCHNEE.b * s); } }
      // Stirnwände: Eis rund um die Öffnung
      for (const i of [A, B]) { const [x, z, y] = P[i], [u, v] = E.seite(i); for (let k = 0; k < N; k++) { const I = [k, k + 1].map((q) => V(i, q)), O = [k, k + 1].map((q) => { const a = (q / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), oben = E.decke(i) + 6 - y, unten = y + 14, t = Math.min(Math.abs(c) > 0.01 ? E.B / Math.abs(c) : 1e9, (s > 0 ? oben : unten) / Math.max(0.01, Math.abs(s))); return [x + u * c * t, y + s * t, z + v * c * t]; }); const s = 0.8 + 0.22 * noise(k * 1.7, i); tmp.copy(HELL).lerp(MITTE, 0.25 + 0.3 * (k % 3) / 2).multiplyScalar(s); for (const e of [I[0], O[0], I[1], I[1], O[0], O[1]]) { pos.push(e[0], e[1], e[2]); col.push(tmp.r, tmp.g, tmp.b); } } }
      add(pos, col, matt, true);
      // Eiszapfen an der Decke und Kristalle an der Wand
      const L = []; for (let i = A + 1; i < B - 1; i++) { for (let q = 0; q < 2; q++) { const k = 3 + R() * 9, [x, y, z] = V(i, Math.round(k)), h = 4 + R() * 8; L.push(part(cone(0.7 + h * 0.09, h, 5), [0xd4f6ff, 0x9fe4fb, 0x6cc4ec][(R() * 3) | 0], x, y - h / 2 + 1.5, z, Math.PI)); }
        if (i % 5 === 0) { const s = R() < 0.5 ? 0 : 15, [x, y, z] = V(i, s + Math.round((R() - 0.5) * 6)), [cx, cz, cy] = P[i], d = new THREE.Vector3(cx - x, cy - y, cz - z).normalize(), c = [0x7df3ff, 0xb79bff, 0x8dffe0, 0xd9fbff][(R() * 4) | 0]; for (let q = 0; q < 5; q++) { const h = 4 + R() * 7, g = new THREE.CylinderGeometry(0, 0.9, h, 5).translate(0, h / 2 - 1, 0), a = d.clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.1)).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a)); L.push(part(g, c, x, y, z)); } } }
      scene.add(new THREE.Mesh(M(L), zapf));
    }
    // Säulen: stehen neben jedem dritten Ring im Weg
    const def = RACES.find((r) => r.id === 'eis'), S = [];
    for (const r of rennRinge(def)) if (r.saeule) { const { x, z } = r.saeule, y = P[r.at][2], h = E.R * 2 + 8; S.push(part(cyl(5.4, 2.6, h / 2, 9), 0x8fdcf7, x, y + h / 4, z), part(cyl(2.6, 6, h / 2, 9), 0x5cb6e0, x, y - h / 4, z)); for (let q = 0; q < 7; q++) { const a = q * 0.9, d = 3 + R() * 2; S.push(part(cone(1.4, 9 + R() * 9, 5), 0xc9f4ff, x + Math.cos(a) * d, y - E.R + 4, z + Math.sin(a) * d), part(cone(1.2, 8 + R() * 9, 5), 0xe6fbff, x + Math.cos(a) * d, y + E.R - 4, z + Math.sin(a) * d, Math.PI)); } solid(x, z, 3.2, 3.2, y - E.R, y + E.R); }
    if (S.length) { const g = M(S), a = g.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, 0.75, 0, 0); scene.add(new THREE.Mesh(g, WAND)); }
    // Eisberge vor der Küste
    const B = []; for (let t = 0; t < 500 && B.length < 60; t++) { const a = R() * 6.28, d = 2300 + R() * 2200, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 14 + R() * 46; if (heightAt(x, z) > -20 || P.some((q) => Math.hypot(q[0] - x, q[1] - z) < s + 60)) continue; B.push(part(ico(1, 1).scale(s, s * (0.6 + R() * 0.7), s * (0.7 + R() * 0.5)), 0xe4f4fb, x, s * 0.12, z, R() * 0.5, R() * 6, R() * 0.5), part(ico(1, 0).scale(s * 0.6, s * 0.9, s * 0.6), 0xbfe3f2, x + s * 0.5, s * 0.1, z + s * 0.3, 0.3, R() * 6)); solid(x, z, s * 0.75, s * 0.7, -5, s * 0.7); }
    scene.add(new THREE.Mesh(M(B), matt));
  }
}
