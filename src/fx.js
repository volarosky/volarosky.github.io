import * as THREE from 'three';

// Wölkchen, Spritzer, Funken und die Luftwirbel an den Flügelspitzen
const MAX = 260, TL = 46;

export class Fx {
  constructor(scene) {
    this.im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.86 }), MAX);
    this.im.frustumCulled = false;
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = [...Array(MAX)].map(() => ({ l: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, m: 1 }));
    this.n = 0; this.m4 = new THREE.Matrix4(); this.c = new THREE.Color();
    for (let i = 0; i < MAX; i++) { this.im.setMatrixAt(i, this.m4.makeScale(0, 0, 0)); this.im.setColorAt(i, this.c.set(0xffffff)); }
    scene.add(this.im);
    this.tr = [0, 1].map(() => {
      const g = new THREE.BufferGeometry(), ix = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TL * 6), 3));
      g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(TL * 2), 1));
      for (let i = 0; i < TL - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(ix);
      const me = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(1.,1.,1.,v); }' }));
      me.frustumCulled = false; scene.add(me);
      return { me, pts: [] };
    });
    this.tt = 0; this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.tip = new THREE.Vector3();
  }
  emit(n, x, y, z, o) {
    for (let i = 0; i < n; i++) {
      const k = this.n++ % MAX, p = this.p[k], a = Math.random() * 6.28, r = Math.random() * (o.r || 1), v = (o.v || 5) * (0.4 + Math.random());
      p.x = x + Math.cos(a) * r; p.y = y; p.z = z + Math.sin(a) * r;
      p.vx = Math.cos(a) * v + (o.dx || 0); p.vz = Math.sin(a) * v + (o.dz || 0); p.vy = (o.up || 3) * (0.4 + Math.random());
      p.g = o.g ?? 6; p.m = p.l = (o.l || 0.8) * (0.6 + Math.random() * 0.7); p.s = (o.s || 0.6) * (0.5 + Math.random()); p.grow = o.grow ?? 1;
      this.im.setColorAt(k, this.c.set(o.c[(Math.random() * o.c.length) | 0]));
    }
    this.im.instanceColor.needsUpdate = true;
  }
  update(dt, plane, st, cam) {
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i];
      if (p.l <= 0 && !p.on) continue;
      p.l -= dt; p.on = p.l > 0; p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const u = Math.max(0, p.l / p.m), s = p.on ? p.s * (1 + (1 - u) * p.grow) * Math.min(1, u * 3) : 0;
      this.im.setMatrixAt(i, this.m4.makeScale(s, s, s).setPosition(p.x, p.y, p.z));
    }
    this.im.instanceMatrix.needsUpdate = true;

    const k = st.grounded || st.dead ? 0 : Math.min(1, Math.max(0, (Math.abs(st.bank) - 0.55) * 1.3) + Math.max(0, (st.n - 84) / 26));
    this.tt += dt; const add = this.tt > 0.022; if (add) this.tt = 0;
    this.tr.forEach((t, i) => {
      const tip = this.tip.copy(plane.tips[i]).applyMatrix4(plane.root.matrixWorld), L = t.pts;
      if (L.length && Math.hypot(L[0][0] - tip.x, L[0][2] - tip.z) > 60) L.length = 0;
      if (add || !L.length) { L.unshift([tip.x, tip.y, tip.z, k]); if (L.length > TL) L.pop(); } else L[0] = [tip.x, tip.y, tip.z, k];
      const P = t.me.geometry.attributes.position, A = t.me.geometry.attributes.a;
      for (let q = 0; q < TL; q++) {
        const a = L[Math.min(q, L.length - 1)], b = L[Math.min(q + 1, L.length - 1)];
        this.w.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).cross(this.v.set(cam.position.x - a[0], cam.position.y - a[1], cam.position.z - a[2])).normalize().multiplyScalar(0.035 + q * 0.0025);
        P.setXYZ(q * 2, a[0] + this.w.x, a[1] + this.w.y, a[2] + this.w.z); P.setXYZ(q * 2 + 1, a[0] - this.w.x, a[1] - this.w.y, a[2] - this.w.z);
        const al = q < L.length - 1 ? a[3] * 0.6 * (1 - q / TL) : 0; A.setX(q * 2, al); A.setX(q * 2 + 1, al);
      }
      P.needsUpdate = A.needsUpdate = true;
    });
  }
}
