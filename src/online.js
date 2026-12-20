// Online: Verbindung zum Raum-Server und die Flugzeuge der anderen
import * as THREE from 'three';
import { bauen, weg as scrap, LIVERIES } from './fleet.js';
import { SPECS } from './specs.js';
import { clamp, damp } from './util.js';
const LOKAL = ['localhost', '127.0.0.1'].includes(location.hostname), ADR = LOKAL && !sessionStorage.getItem('air.echt') ? '//localhost:4322' : '//volaro-online.swipefuture.workers.dev', SICHER = ADR.includes('localhost') ? '' : 's';
export const FARBEN = ['#3d94ff', '#facc15', '#22e08a', '#fb923c', '#b794ff', '#ff6f66', '#5ee7f0', '#ff9ad5'], RUFE = ['Folge mir!', 'Warte auf mich!', 'Gut geflogen!', 'Haha!', 'Ups!', 'Nochmal?'];
export const GRUND = { 4001: 'Der Raum ist voll.', 4002: 'Der Raum ist abgeschlossen.', 4003: 'Der Host hat dich aus dem Raum genommen.', 4004: 'Diesen Raum gibt es nicht (mehr).', 4005: 'Zu viele Versuche. Warte eine Minute.', 4006: 'Du warst zu lange weg.', 4010: 'Es gibt eine neue Version. Lade die Seite neu.', 0: 'Keine Verbindung zum Server. Versuch es später nochmal.' };
export async function neuerRaum() { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(`http${SICHER}:${ADR}/neu`, { method: 'POST', signal: c.signal }); if (r.status === 429) throw 4005; if (!r.ok) throw 0; return (await r.json()).code; } catch (e) { throw e === 4005 ? 4005 : 0; } finally { clearTimeout(t); } }

export class Netz {
  // cb: stand(d), pos(a), ruf(d), bumm(d), weg(nummer), stockt(ja)
  constructor(cb) { this.cb = cb; this.on = false; this.d = null; this.ab = 0; this.rtt = 1e9; }
  get jetzt() { return Date.now() + this.ab; } // Uhr des Servers
  auf(code, ich) { this.zu(); Object.assign(this, { on: true, code, ich, key: ich.key, versuch: 0, rtt: 1e9, d: null }); this.los(); }
  los() {
    const w = (this.w = new WebSocket(`ws${SICHER}:${ADR}/r/${this.code}`)), T = setTimeout(() => w.close(), 9000); let da = false;
    w.onopen = () => { w.send(JSON.stringify({ t: 'hallo', v: 1, ...this.ich, key: this.key })); for (let i = 0; i < 4; i++) setTimeout(() => this.uhr(), i * 180); };
    w.onmessage = (e) => {
      if (w !== this.w) return; const d = JSON.parse(e.data); if (Array.isArray(d)) { if (d[0] === 'p') return this.cb.pos(d); if (d[0] === 'z') { const r = Date.now() - d[1]; if (r < this.rtt) { this.rtt = r; this.ab = d[2] + r / 2 - Date.now(); } } return; }
      if (d.t === 'stand') { clearTimeout(T); if (!da) { da = true; if (this.rtt > 1e8) this.ab = d.s - Date.now(); if (this.versuch) this.cb.stockt(false); this.versuch = 0; } this.d = d; this.key = d.key; d.ich = d.leute.find((p) => p.id === d.ich); } this.cb[d.t]?.(d);
    };
    w.onclose = (e) => { clearTimeout(T); if (w !== this.w || !this.on) return; // kurz weg? Bis zu 25 Sekunden lang von selbst wieder verbinden
      if (e.code >= 4000 || (!this.d && ++this.versuch > 1) || this.versuch > 9) { const c = e.code >= 4000 ? e.code : 0; this.zu(); return this.cb.weg(c); } if (this.d) { this.versuch++; this.cb.stockt(true); } this.wt = setTimeout(() => this.on && this.los(), 400 + this.versuch * 450); };
    clearInterval(this.puls); this.puls = setInterval(() => this.uhr(), 15000);
  }
  uhr() { this.sag(['z', Date.now()]); if (Math.random() < 0.1) this.rtt += 20; }
  sag(d) { if (this.w?.readyState === 1) this.w.send(JSON.stringify(d)); }
  zu(tschuess) { if (tschuess) this.sag({ t: 'tschuess' }); this.on = false; clearInterval(this.puls); clearTimeout(this.wt); const w = this.w; this.w = null; this.d = null; w?.close(); }
}

const V = () => new THREE.Vector3(), a1 = V(), a2 = V(), a3 = V(), q1 = new THREE.Quaternion(), M = new THREE.Matrix4();
const runden = (v, n) => Math.round(v * n) / n;
// Was jeder über sich verschickt, 10 Mal pro Sekunde
export const paket = (t, fl, v, f, wert) => ['p', Math.round(t), runden(fl.pos.x, 100), runden(fl.pos.y, 100), runden(fl.pos.z, 100), runden(fl.q.x, 1e4), runden(fl.q.y, 1e4), runden(fl.q.z, 1e4), runden(fl.q.w, 1e4), runden(fl.vel.x, 10), runden(fl.vel.y, 10), runden(fl.vel.z, 10), runden(v.pitch, 10), runden(v.roll + v.spin, 10), (v.gas ? 1 : 0) | (fl.grounded ? 2 : 0) | (fl.dead ? 4 : 0) | (f.pause ? 8 : 0) | (f.schutz ? 16 : 0), runden(wert, 100)];
export class Andere {
  constructor(scene, box) { this.scene = scene; this.box = box; this.l = new Map(); this.bau = []; }
  // Liste aus dem Raum übernehmen. geist = Rennen, man fliegt hindurch
  setze(leute, ich, geist) { for (const [id, o] of this.l) { const p = leute.find((q) => q.id === id); if (!p || p.platz < 0 || p.flug !== o.p.flug || p.farbe !== o.p.farbe || geist !== o.geist) this.raus(id); else { o.p = p; o.n.textContent = p.name; } }
    for (const p of leute) if (p.id !== ich && p.platz >= 0 && !this.l.has(p.id)) { const t = document.createElement('div'), n = document.createElement('b'), m = document.createElement('span'); t.className = 'schild'; t.style.setProperty('--c', FARBEN[p.nr]); n.textContent = p.name; t.append(n, m); this.box.append(t); this.l.set(p.id, { p, geist, t, n, m, s: SPECS[geist ? 'f16' : p.flug], pos: V(), soll: V(), v: V(), a: V(), q: new THREE.Quaternion(), qs: new THREE.Quaternion(), ts: 0, inp: { pitch: 0, roll: 0, spin: 0, gas: false, brake: false }, st: { grounded: true, speed: 0, agl: 99, g: 1 }, f: 0, wert: 0, neu: true }); } }
  raus(id) { const o = this.l.get(id); if (!o) return; o.t.remove(); if (o.c) scrap(o.c); this.l.delete(id); }
  leer() { for (const id of [...this.l.keys()]) this.raus(id); }
  baue(o) { // immer nur ein Flugzeug pro Bild bauen
    const c = (o.c = bauen(o.geist ? 'f16' : o.p.flug, 1)); c.livery(o.p.farbe); this.scene.add(c.root);
    if (o.geist) c.root.traverse((m) => { m.castShadow = false; for (const x of m.material ? [m.material].flat() : []) { if (x.userData.op === undefined) { x.userData.op = x.transparent ? x.opacity : 1; if (x.emissive && !x.emissiveMap) { x.emissive.set(FARBEN[o.p.nr]); x.emissiveIntensity = 0.5; } } x.transparent = true; } if (m.isMesh) m.renderOrder = 3; });
  }
  pos(d) {
    const o = this.l.get(d[1]); if (!o || d[2] <= o.ts) return; const dt = (d[2] - o.ts) / 1000; a1.set(d[10], d[11], d[12]); if (dt < 0.6) o.a.copy(a1).sub(o.v).divideScalar(Math.max(dt, 0.05)).clampLength(0, 110); else o.a.set(0, 0, 0); o.ts = d[2]; o.v.copy(a1); o.soll.set(d[3], d[4], d[5]); o.qs.set(d[6], d[7], d[8], d[9]).normalize();
    o.inp.pitch = d[13]; o.inp.roll = clamp(d[14], -1, 1); o.inp.gas = !!(d[15] & 1); o.f = d[15]; o.wert = d[16]; o.st.grounded = !!(d[15] & 2); o.st.speed = o.v.length(); if (o.neu || o.pos.distanceToSquared(o.soll) > 14400) { o.neu = false; o.pos.copy(o.soll); o.q.copy(o.qs); }
  }
  // Weiterrechnen, wo die anderen JETZT sind (die Nachricht ist schon ein paar Hundertstel alt)
  update(dt, t, jetzt, cam, boden, knall) {
    let gebaut = false; for (const [id, o] of this.l) {
      const al = (jetzt - o.ts) / 1000; if (o.neu) { o.t.style.display = 'none'; continue; } if (!o.c) { if (gebaut) continue; gebaut = true; this.baue(o); }
      const tot = !!(o.f & 4), x = clamp(al, 0, 0.7), steht = !!(o.f & 8) || al > 4; if (tot && !o.tot) knall(o); o.tot = tot; a1.copy(o.soll); if (!steht) { a1.addScaledVector(o.v, x).addScaledVector(o.a, 0.5 * Math.min(x, 0.3) ** 2); o.pos.addScaledVector(o.v, dt); } o.pos.lerp(a1, 1 - Math.exp(-9 * dt)); o.q.slerp(o.qs, 1 - Math.exp(-13 * dt));
      o.st.agl = o.pos.y - boden(o.pos.x, o.pos.z); const R = o.c.root; R.position.set(0, 0, 0); o.c.update(dt, t, o.st, o.inp); R.position.add(o.pos); R.quaternion.copy(o.q); const D = (o.d = cam.position.distanceTo(o.pos)); R.visible = !tot && D < 7000;
      if (o.geist) { const k = 0.66 * clamp((D - 12) / 26, 0, 1); R.visible &&= k > 0.02; if (Math.abs(k - (o.k ?? -1)) > 0.01) { o.k = k; R.traverse((m) => { for (const y of m.material ? [m.material].flat() : []) y.opacity = y.userData.op * k; }); } if (o.c.glowMat) o.c.glowMat.opacity *= k; if (o.c.disc) o.c.disc.material.opacity *= k; }
      if (steht !== o.steht) { o.steht = steht; o.t.classList.toggle('steht', steht); }
    }
  }
  // Namensschilder über den Flugzeugen
  schilder(cam, ich, an) {
    for (const o of this.l.values()) { a2.copy(o.pos); a2.y += 3 + o.s.view * 1.4; const D = ich.distanceTo(o.pos); a3.copy(a2).project(cam); const zeig = an && o.c && !o.tot && a3.z < 1 && Math.abs(a3.x) < 1.05 && Math.abs(a3.y) < 1.05; if (!zeig) { o.t.style.display = 'none'; continue; } o.t.style.display = ''; o.t.style.transform = `translate(${(((a3.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - a3.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; const m = o.ruf > performance.now() ? o.rufT : D > 999 ? (D / 1000).toFixed(1) + ' km' : Math.round(D / 10) * 10 + ' m'; if (o.mt !== m) { o.mt = m; o.m.textContent = m; o.t.classList.toggle('ruft', m === o.rufT); } }
  }
  ruf(id, i) { const o = this.l.get(id); if (o) { o.rufT = RUFE[i]; o.ruf = performance.now() + 3500; } return o; }
  // Berühre ich jemanden? Gemessen im Flugzeug: breit wie die Flügel, flach wie der Rumpf
  stoss(fl) {
    M.makeRotationFromQuaternion(q1.copy(fl.q).invert()); for (const o of this.l.values()) { if (o.neu || o.geist || o.steht || o.f & 28 || !o.c || (o.st.grounded && fl.grounded && o.st.speed < 14 && fl.speed < 14)) continue; const A = fl.S, B = o.s; a1.copy(o.pos).sub(fl.pos); if (a1.lengthSq() > 2500) continue; a1.applyMatrix4(M);
      const la = (A.real ? A.real[0] * (A.k || 1) : A.len) / 2, lb = (B.real ? B.real[0] * (B.k || 1) : B.len) / 2; if (Math.abs(a1.x) < A.half * 0.9 + B.half * 0.5 && Math.abs(a1.y) < 1.5 + 0.06 * (la + lb) && Math.abs(a1.z) < la * 0.85 + lb * 0.7) return o; } return null;
  }
}
export const farbeVon = (p) => LIVERIES[p.farbe]?.a;
