import * as THREE from 'three';
import { H, N, HALF } from './world.js';
import { clamp } from './util.js';
import { Q, U, AIR, bakeWorld, bakeSun, bakeStart, bakeTick, baking } from './gfx.js';

const c = (h) => new THREE.Color(h);
const P = {
  nacht: { top: c(0x0d1a3c), hor: c(0x2c4068), glow: c(0x5d74a0), light: c(0xa9c2f2), li: 1.0, hemi: c(0x6f8cc8), gnd: c(0x2a3440), hi: 1.3, deep: c(0x05182c), shal: c(0x174258), fog: 0.00011, lum: 0.16, nite: 1 },
  frueh: { top: c(0x34508c), hor: c(0xe8ab9e), glow: c(0xff9a6a), light: c(0xffb694), li: 1.6, hemi: c(0x9aa4d8), gnd: c(0x5a5a58), hi: 1.15, deep: c(0x173f62), shal: c(0x4a8898), fog: 0.00014, lum: 0.55, nite: 0.35 },
  morgen: { top: c(0x6aa5dc), hor: c(0xffe0d2), glow: c(0xffd9a0), light: c(0xffe2c2), li: 2.9, hemi: c(0xdfe6ff), gnd: c(0x8f9a7a), hi: 1.5, deep: c(0x2a6f95), shal: c(0x7bd0cc), fog: 0.00014, lum: 0.95, nite: 0 },
  tag: { top: c(0x2f86d6), hor: c(0xc9e6f2), glow: c(0xfff2cf), light: c(0xfff3dd), li: 3.1, hemi: c(0xcfe8ff), gnd: c(0x8a9a68), hi: 1.55, deep: c(0x0d5f8c), shal: c(0x3fc3c4), fog: 0.000095, lum: 1, nite: 0 },
  abend: { top: c(0x3d5fa8), hor: c(0xffc08a), glow: c(0xff8a3c), light: c(0xffbf86), li: 3.3, hemi: c(0xb9b7e8), gnd: c(0x8c6a58), hi: 1.35, deep: c(0x1d4a78), shal: c(0x5aa9b0), fog: 0.00011, lum: 0.9, nite: 0 },
  spaet: { top: c(0x26346c), hor: c(0xdb8672), glow: c(0xff7240), light: c(0xff9c74), li: 1.6, hemi: c(0x8c8ec8), gnd: c(0x564a50), hi: 1.1, deep: c(0x143758), shal: c(0x3a7088), fog: 0.00012, lum: 0.5, nite: 0.4 },
};
// Der Tag auf der Insel: Uhrzeit → Farben und Stand von Sonne oder Mond
const DAY = [[0, 'nacht'], [4.7, 'nacht'], [5.6, 'frueh'], [7.2, 'morgen'], [10, 'tag'], [16.5, 'tag'], [19, 'abend'], [20.3, 'spaet'], [21.5, 'nacht'], [24, 'nacht']];
const SUN = [[5, 0.86, 0.02, -0.5], [7.2, 0.8, 0.33, -0.4], [10, 0.68, 0.6, 0.05], [13, 0.45, 0.72, 0.36], [16.5, -0.35, 0.62, 0.55], [19, -0.78, 0.25, 0.42], [20.9, -0.9, 0.02, 0.35]], MOON = [[20.9, 0.8, 0.04, -0.5], [23.5, 0.55, 0.6, -0.55], [26, -0.1, 0.8, -0.6], [29, -0.8, 0.04, -0.4]];
export const TIMES = { morgen: { label: 'Morning', h: 7.2 }, tag: { label: 'Day', h: 13 }, abend: { label: 'Evening', h: 19 }, nacht: { label: 'Night', h: 23.5 } };
const CK = ['top', 'hor', 'glow', 'light', 'hemi', 'gnd', 'deep', 'shal'], NK = ['li', 'hi', 'fog', 'lum', 'nite'], grey = c(0), span = (L, h) => { let i = 0; while (i < L.length - 2 && h > L[i + 1][0]) i++; return [L[i], L[i + 1], clamp((h - L[i][0]) / (L[i + 1][0] - L[i][0]), 0, 1)]; };
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.sa = new THREE.Vector3(); this.sb = new THREE.Vector3(); this.uT = { value: 0 };
    this.T = { cover: 0, murk: 0 }; for (const n of CK) this.T[n] = c(0); this.dir = new THREE.Vector3(0, 1, 0); this.baked = new THREE.Vector3(0, 1, 0); this.envT = this.envK = 0;
    this.u = { top: { value: c(0) }, hor: { value: c(0) }, glow: { value: c(0) }, sun: { value: new THREE.Vector3() }, nite: { value: 0 }, murk: { value: 0 } };
    const vs = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }';
    const fn = `uniform vec3 top,hor,glow,sun; uniform float nite,murk; varying vec3 vD;
      // Sterne: ein paar Zellen auf der Himmelskugel leuchten
      float star(vec3 d){ vec3 p=d*95., i=floor(p), f=fract(p)-.5; float h=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5); vec3 o=vec3(fract(h*91.7),fract(h*57.3),fract(h*23.9))-.5; return step(.965,h)*smoothstep(.16,.02,length(f-o*.6))*smoothstep(.02,.3,d.y)*(.35+.65*fract(h*311.)); }
      vec3 skyCol(vec3 d){ float h=max(d.y,0.); vec3 k=mix(hor,top,1.-exp(-h*3.6)); float s=max(dot(d,sun),0.); k=mix(k,glow,pow(s,6.)*.22*(1.-h)); k+=glow*(pow(s,90.)*.12+smoothstep(.99935,.9996,s)*1.5); return k; }`;
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: this.u, vertexShader: vs, fragmentShader: fn + 'void main(){ vec3 d=normalize(vD), k=skyCol(d)+star(d)*nite*.9; gl_FragColor=vec4(mix(k,hor,murk),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -1; scene.add(this.dome);
    this.sunL = new THREE.DirectionalLight(0xffffff, 3); this.sunL.castShadow = true;
    const s = this.sunL.shadow; s.mapSize.set(2048, 2048); s.camera.left = s.camera.bottom = -130; s.camera.right = s.camera.top = 130; s.camera.near = 10; s.camera.far = 2600; s.bias = -0.0004; s.normalBias = 0.35;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.4); scene.add(this.sunL, this.sunL.target, this.hemi);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0001);
    // Wasser: Tiefe kommt aus der Höhenkarte → helles Ufer, Schaum, dunkles Meer
    const M = 1024, d = new Uint8Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) d[j * M + i] = clamp((H[j * N + i] + 40) * 5, 0, 255);
    const tex = new THREE.DataTexture(d, M, M, THREE.RedFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    this.wu = { ...this.u, t: this.uT, map: { value: tex }, deep: { value: c(0) }, shal: { value: c(0) }, fogD: { value: 0 }, lum: U.uLum };
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(44000, 44000, 44, 44).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.wu, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: fn + `uniform float t,fogD,lum; uniform sampler2D map; uniform vec3 deep,shal; varying vec3 vW;
      vec2 wave(vec2 p,vec2 d,float k,float s,float a){ return d*cos(dot(p,d)*k+t*s)*a; }
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz;
        vec2 q=p+vec2(sin(p.y*.019+t*.21)+sin((p.x+p.y)*.0083),sin(p.x*.023-t*.17)+sin((p.x-p.y)*.0071))*17.; // verbogene Wellen: keine langen Streifen
        float patchy=.45+.55*(.5+.25*sin(p.x*.0061+p.y*.0027)+.25*sin(p.y*.0053-p.x*.0039+t*.05));
        vec2 g=(wave(q,vec2(.8,.6),.045,1.1,.022)*exp(-dist*.0014)+wave(q,vec2(-.5,.86),.083,1.5,.036)*exp(-dist*.0022)+wave(q,vec2(.2,-.98),.19,2.1,.042)*exp(-dist*.004)+wave(q,vec2(-.94,-.33),.37,2.9,.045)*exp(-dist*.007)+wave(p,vec2(.6,-.8),.71,3.8,.04)*exp(-dist*.012))*patchy;
        vec3 n=normalize(vec3(-g.x,1.,-g.y));
        vec2 uv=(p+${HALF}.)/10240.+.5/1024.; float in1=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float dep=mix(-40.,texture2D(map,uv).r*51.-40.,in1);
        if(dep>.5&&dist>450.) discard; float far=1./(1.+dist*dist/2.2e6), fw=min(fwidth(dep)*.6,3.); // weit weg entscheidet die Karte, wo Wasser ist – nichts flackert
        vec3 base=mix(shal,deep,smoothstep(-2.,-26.,dep)); float dif=.62+.38*max(dot(n,sun),0.);
        float f=.04+.82*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y);
        vec3 k=mix(base*dif,min(skyCol(R),vec3(1.4)),f*.8); float sp=pow(max(dot(R,sun),0.),220.); k+=glow*sp*.9;
        float foam=smoothstep(-2.6-fw,-.5+fw,dep+(sin(p.x*.09+t*.9)*.5+sin(p.y*.11-t*.7)*.5+sin((p.x+p.y)*.31+t*1.7)*.25)*far)*(.45+.55*far); k=mix(k,vec3(.93,.98,1.)*lum,foam*.75);
        float fg=1.-exp(-fogD*fogD*dist*dist); gl_FragColor=vec4(mix(k,hor,fg),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.water.renderOrder = 0; scene.add(this.water);
    this.pm = new THREE.PMREMGenerator(renderer);
    // Schöne Fassung: Schleierwolken am Himmel, echtes Wasser mit Tiefe, Schaum und Spiegelung
    this.low = { dome: this.mat, water: this.water.material };
    const cirrus = 'k+=star(d)*nite*1.3; if(d.y>0.){ vec2 q=d.xz/(d.y+.14); float n=texture2D(uDet,q*.075+uT*.0005).b*.62+texture2D(uDet,q*vec2(.31,.17)).b*.38; k=mix(k,mix(mix(vec3(1.02),glow,.35)*uLum,hor*(.62+.6*n),uCov),smoothstep(.5-.42*uCov,.86-.2*uCov,n)*smoothstep(.02,.3,d.y)*(.5+.4*uCov)); } k=mix(k,hor,murk);';
    this.fine = { dome: new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: { ...this.u, ...U }, vertexShader: vs, fragmentShader: AIR + fn + `void main(){ vec3 d=normalize(vD), k=skyCol(d); ${cirrus} gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }) };
    this.ru = { refl: { value: null }, rmat: { value: new THREE.Matrix4() }, hasR: { value: 0 } };
    this.fine.water = new THREE.ShaderMaterial({ uniforms: { ...this.wu, ...U, ...this.ru }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: AIR + fn + `uniform sampler2D map,refl; uniform mat4 rmat; uniform float hasR; uniform vec3 deep,shal; varying vec3 vW;
      vec2 W(vec2 p,float s,vec2 v){ return texture2D(uNrm,p/s+v*uT).ba*2.-1.; }
      void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec2 p=vW.xz; float n1=1./(1.+dist/240.), n2=1./(1.+dist/1600.);
        vec2 g=(W(p,27.,vec2(.02,.013))*.3+W(p.yx,17.,vec2(-.017,.024))*.22)*n1+W(p,83.,vec2(-.009,.012))*.2*n2+W(p.yx,290.,vec2(.004,-.003))*.14*n2+W(p,1100.,vec2(.0008,.0011))*.05;
        vec3 n=normalize(vec3(g.x*.62,1.,g.y*.62)); vec2 uv=(p+${HALF}.)/10240.+.5/1024.; float in1=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float d=-mix(-40.,texture2D(map,uv).r*51.-40.,in1), sv=mix(1.,texture2D(uMap,wuv(p)).a,in1), fn=texture2D(uDet,p/23.+uT*vec2(.011,-.008)).r, fb=texture2D(uDet,p/61.-uT*.006).b;
        if(d<-.5&&dist>450.) discard; float far=1./(1.+dist*dist/2.2e6), fw=min(fwidth(d)*.6,3.);
        vec3 k=mix(shal*1.05,deep*.8,1.-exp(-max(d,0.)/9.)); k=mix(vec3(.5,.44,.29)*uLum,k,smoothstep(-.3,2.8,d+(fb-.5)*1.5)); k*=(.4+.6*sv)*(.7+.3*max(dot(n,uSun),0.))*mix(.5,1.,clamp(uSun.y*1.6,0.,1.));
        float F=.02+.98*pow(1.-max(dot(n,V),0.),5.); F=mix(F,min(F,.75),n2); vec3 R=reflect(-V,n); R.y=abs(R.y)+.02; vec3 rc=min(skyCol(normalize(R)),vec3(1.5));
        if(hasR>.5){ vec4 q=rmat*vec4(vW.x,0.,vW.z,1.); vec2 ru=q.xy/q.w+g*vec2(.05,.11)*(.25+.75*n2); rc=min(texture2D(refl,clamp(ru,.002,.998)).rgb,vec3(3.)); }
        k=mix(k,rc,F); vec3 hv=normalize(V+uSun); float s=max(dot(n,hv),0.); k+=uGlow*(pow(s,900.)*3.+pow(s,140.)*.16)*sv;
        float fo=mix(smoothstep(3.4+fw,.1-fw,d)*.5,smoothstep(3.4,.1,d+sin(uT*.75+d*2.4+fb*9.)*.8)*smoothstep(.42,.66,fn+(1.-smoothstep(.0,1.1,d))*.25),far); k=mix(k,vec3(.95,.98,1.)*(.45+.55*sv)*mix(.75,1.,uSun.y)*uLum,fo*.85*in1);
        gl_FragColor=vec4(air(k,vW),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    if (Q.rich) bakeWorld(); this.quality();
  }
  quality() {
    const f = Q.rich ? this.fine : this.low, s = this.sunL.shadow, R = Q.range; this.dome.material = f.dome; this.water.material = f.water; s.mapSize.set(Q.shadow, Q.shadow); s.map?.dispose(); s.map = null; s.camera.left = s.camera.bottom = -R; s.camera.right = s.camera.top = R; s.camera.updateProjectionMatrix(); s.normalBias = 0.2 + R / 900;
    if (Q.rich) { bakeWorld(); bakeSun(U.uSun.value); }
  }
  // Farben für diese Uhrzeit mischen, dann das Wetter darüber legen
  mix(h, w, flash) {
    const T = this.T, [a, b, k] = span(DAY, h), A = P[a[1]], B = P[b[1]], q = k * k * (3 - 2 * k), v = w.cover; for (const n of CK) T[n].copy(A[n]).lerp(B[n], q); for (const n of NK) T[n] = A[n] + (B[n] - A[n]) * q;
    const moon = h < 5 || h > 20.9, [m, n, e] = span(moon ? MOON : SUN, moon && h < 12 ? h + 24 : h); this.dir.set(m[1] + (n[1] - m[1]) * e, m[2] + (n[2] - m[2]) * e, m[3] + (n[3] - m[3]) * e).normalize(); const up = clamp((this.dir.y - 0.02) / 0.12, 0, 1); T.li *= up; T.glow.multiplyScalar(0.25 + 0.75 * up);
    const L = 0.12 + 0.88 * T.lum, fg = clamp((w.fog - 6) / 20, 0, 1), dark = 1 - 0.45 * v * (1 - fg); grey.setRGB(0.53, 0.58, 0.63).multiplyScalar(L * dark * (1 + 0.35 * fg));
    T.hor.lerp(grey, Math.max(v * 0.9, fg * 0.85)); T.top.lerp(grey.multiplyScalar(0.72), v * 0.9); T.glow.multiplyScalar(1 - 0.93 * v); T.light.lerp(grey.setRGB(0.85, 0.9, 1), v * 0.6); T.li *= 1 - 0.82 * v; T.hemi.lerp(grey.setRGB(0.72, 0.78, 0.86), v * 0.6); T.hi *= 1 - 0.18 * v; grey.setRGB(0.1, 0.17, 0.21).multiplyScalar(L); T.deep.lerp(grey, v * 0.65); T.shal.lerp(grey.multiplyScalar(2.1), v * 0.5); T.lum *= 1 - 0.35 * v; T.nite *= 1 - v; T.cover = v; T.fog *= w.fog; T.murk = fg;
    if (flash > 0) { T.hi += flash * 2.2; T.hor.addScalar(flash * 0.3); T.top.addScalar(flash * 0.4); T.lum += flash * 0.5; }
  }
  // dt = 0: sofort alles neu (Wechsel in den Einstellungen)
  day(dt, h, w, flash = 0, camY = 0) {
    this.mix(h, w, flash); const T = this.T, s = this.dir, hi = Math.exp(-Math.max(0, camY) * 0.0042 * T.murk);
    U.uSun.value.copy(s); U.uGlow.value.copy(T.glow); U.uHor.value.copy(T.hor); U.uAir.value.set(T.fog * 0.8, 0.0011 + 0.0031 * T.murk); U.uLum.value = T.lum; U.uCov.value = T.cover;
    const u = this.u; u.top.value.copy(T.top); u.hor.value.copy(T.hor); u.glow.value.copy(T.glow); u.sun.value.copy(s); u.nite.value = T.nite; u.murk.value = T.murk * hi * 0.95;
    this.sunL.color.copy(T.light); this.sunL.intensity = T.li * (Q.rich ? 1.08 : 1); this.hemi.color.copy(T.hemi); this.hemi.groundColor.copy(T.gnd); this.hemi.intensity = T.hi * (Q.rich ? 0.82 : 1);
    this.scene.fog.color.copy(T.hor); this.scene.fog.density = this.wu.fogD.value = T.fog * (0.25 + 0.75 * hi); this.wu.deep.value.copy(T.deep); this.wu.shal.value.copy(T.shal);
    if (!dt) { if (Q.rich) bakeSun(s); this.baked.copy(s); this.envT = 0; } else if (Q.rich) { if (!baking() && this.baked.angleTo(s) > 0.012) { this.baked.copy(s); bakeStart(s); } bakeTick(44); }
    const key = h * 2 + T.cover * 5 + T.murk * 3; if ((this.envT -= dt) <= 0 && (!dt || Math.abs(key - this.envK) > 0.25)) { this.envT = 4; this.envK = key; this.scene.environment = this.sheen(); }
    return T;
  }
  // Spiegelung für den Lack des Flugzeugs: Himmel ohne Sonnenscheibe
  sheen() {
    if (!this.es) { const g = (this.eg = new THREE.SphereGeometry(10, 24, 16)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); this.es = new THREE.Scene(); this.es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); }
    const T = this.T, p = this.eg.attributes.position, q = this.eg.attributes.color, k = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; if (y > 0) k.copy(T.hor).lerp(T.top, 1 - Math.exp(-y * 3)); else k.copy(T.hor).lerp(T.gnd, Math.min(1, -y * 5)).multiplyScalar(0.8); q.setXYZ(i, k.r, k.g, k.b); }
    q.needsUpdate = true; const old = this.env; this.env = this.pm.fromScene(this.es, 0.02); old?.dispose(); return this.env.texture;
  }
  update(t, cam, focus, agl = 0) {
    this.uT.value = U.uT.value = t; this.dome.position.copy(cam.position);
    this.water.position.x = Math.round(cam.position.x / 100) * 100; this.water.position.z = Math.round(cam.position.z / 100) * 100;
    // Schattenbereich dorthin legen, wo der Schatten des Flugzeugs hinfällt, und auf ganze Pixel einrasten (kein Flimmern)
    const S = this.u.sun.value, t2 = this.sunL.target.position, k = Math.min(1500, Math.max(0, agl) / Math.max(0.15, S.y)), px = (Q.range * 2) / Q.shadow, A = this.sa.set(0, 1, 0).cross(S).normalize(), B = this.sb.copy(S).cross(A); t2.copy(focus).addScaledVector(S, -k);
    const a = t2.dot(A), b = t2.dot(B); t2.addScaledVector(A, Math.round(a / px) * px - a).addScaledVector(B, Math.round(b / px) * px - b); this.sunL.position.copy(t2).addScaledVector(S, 900 + k);
  }
}
