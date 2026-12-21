import { Vector3, Quaternion } from 'three';
import { heightAt, slopeAt, runwayAt, along, aside, HALF } from './world.js';
import { SPECS } from './specs.js';
import { clamp, lerp, damp, smooth, DEG } from './util.js';

export const GEAR = SPECS.moewe.gear; // Höhe der Flugzeugmitte über dem Boden, wenn die Räder stehen (Möwe, für die Tests)
const Y = new Vector3(0, 1, 0), Q = new Quaternion(), A = new Vector3();

export class Flight {
  constructor(on) {
    this.on = on; this.S = SPECS.moewe; this.pos = new Vector3(); this.vel = new Vector3(); this.q = new Quaternion(); this.f = new Vector3(0, 0, -1); this.u = new Vector3(0, 1, 0); this.r = new Vector3(1, 0, 0);
    this.speed = 0; this.pr = 0; this.rr = 0; this.grounded = true; this.air = 0; this.dead = false; this.agl = 0; this.hist = []; this.histT = 0; this.colliders = []; this.loopA = 0; this.rollA = 0; this.touch = null; this.lock = 0;
    this.wx = { x: 0, z: 0, up: 0, roll: 0, pitch: 0, yaw: 0, wet: 0, g: 0 }; this.pv = new Vector3(); this.calm();
  }
  calm() { this.g = 1; this.load = 0; this.dim = false; this.dizzy = 0; this.woozy = false; this.spun = 0; this.t = 0; this.pv.copy(this.vel); }
  // Tempo, umgerechnet auf die Möwe: 64 = normaler Reiseflug, egal welches Flugzeug
  get n() { return (this.speed * 64) / this.S.cruise; }
  axes() { this.f.set(0, 0, -1).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q); this.r.set(1, 0, 0).applyQuaternion(this.q); }
  get bank() { return Math.atan2(-this.r.y, this.u.y); }
  get heading() { return (Math.atan2(this.f.x, -this.f.z) / DEG + 360) % 360; }
  place(x, y, z, hdg, speed, pitch = 0) {
    this.pos.set(x, y, z); this.q.setFromAxisAngle(Y, -hdg * DEG).multiply(Q.setFromAxisAngle(A.set(1, 0, 0), pitch)); this.axes(); this.speed = speed; this.vel.copy(this.f).multiplyScalar(speed);
    this.pr = this.rr = this.loopA = this.rollA = this.air = 0; this.dead = false; this.touch = null; this.grounded = speed < 1; this.hist.length = 0; this.lock = 0.4; this.calm();
  }
  park(a, vor = 0) { const l = a.len / 2 - 30 - vor; this.place(a.x - a.dx * l, a.y + this.S.gear, a.z - a.dz * l, a.h, 0); } // vor = so weit vor dem Bahnanfang
  rot(axis, ang) { this.q.multiply(Q.setFromAxisAngle(axis, ang)); }
  world(ang) { this.q.premultiply(Q.setFromAxisAngle(Y, ang)); }

  step(dt, inp) { // inp: pitch +1 = hoch, roll +1 = rechts, spin ±1 = Fassrolle, gas, brake
    if (this.dead) return; this.t += dt; if (this.woozy && !this.grounded) inp = { ...inp, spin: 0, roll: clamp(inp.roll * 0.8 + Math.sin(this.t * 2.3) * 0.5, -1, 1), pitch: clamp(inp.pitch * 0.8 + Math.sin(this.t * 1.7 + 1) * 0.22, -1, 1) };
    this.lock = Math.max(0, this.lock - dt);
    this.grounded ? this.stepGround(dt, inp) : this.stepAir(dt, inp);
    this.q.normalize(); this.axes(); this.body(dt, inp);
    const g = Math.max(0, heightAt(this.pos.x, this.pos.z)); this.agl = this.pos.y - this.S.gear - g;
    if (!this.dead && !this.grounded) this.hitTest();
  }
  // Was der Körper spürt: G-Kraft und Schwindel (Zahlen etwas sanfter als in echt, damit ein Looping Spass macht)
  body(dt, inp) {
    const v = this.vel, u = this.u, air = !this.grounded; let g = 1; if (air) g = (((v.x - this.pv.x) * u.x + (v.y - this.pv.y) * u.y + (v.z - this.pv.z) * u.z) / dt) * 0.0714 + u.y; this.pv.copy(v);
    this.g = damp(this.g, clamp(g, -6, 10), 9, dt); const over = Math.max(this.g - this.S.gt, (-2.4 - this.g) * 1.6);
    this.load = clamp(this.load + (over > 0 ? over / 11 : -0.3) * dt, 0, 1); if (this.load >= 1 && !this.dim) { this.dim = true; this.on('gloc'); } else if (this.load < 0.45) this.dim = false;
    const turn = Math.abs(this.rr), fast = turn > Math.max(2, this.S.roll * 2.5); this.spun = air && fast ? 0.8 : Math.max(0, this.spun - dt); this.dizzy = clamp(this.dizzy + (air && fast ? turn * 0.075 : this.spun > 0 ? 0 : -0.14) * dt, 0, 1.15);
    if (this.dizzy >= 1 && !this.woozy && !inp.spin) { this.woozy = true; this.on('dizzy'); } else if (this.woozy && this.dizzy < 0.35) { this.woozy = false; this.on('sober'); }
  }
  stepAir(dt, inp) {
    const f = this.f, u = this.u, S = this.S, gcap = ((S.g - 1) * 14) / Math.max(this.speed, 20); this.air += dt; // gcap: so schnell darf es höchstens drehen
    const auth = clamp((this.speed / S.brake) * 0.73, 0.45, 1.05), steep = smooth(0.72, 0.96, Math.abs(f.y));
    // Schräglage statt direkter Drehung: Taste = gewünschter Winkel, loslassen = sanft gerade
    const looping = Math.abs(inp.pitch) > 0.25 && (u.y < 0.05 || steep > 0.2), assist = looping ? 0 : 1 - steep;
    let rr = lerp(inp.roll * 2.4 * S.roll, clamp((inp.roll * 1.17 - this.bank) * 3.1 * Math.min(1.3, S.roll), -2.5 * S.roll, 2.5 * S.roll), assist);
    if (inp.spin) rr = inp.spin * S.spin;
    let pr = inp.pitch * (inp.pitch > 0 ? 1.0 : 0.82) * Math.min(auth * S.pitch, gcap);
    if (Math.abs(inp.pitch) < 0.06) pr = clamp(-Math.asin(clamp(f.y, -1, 1)) * 0.42, -0.28, 0.28) * Math.max(0, u.y); // ohne Eingabe langsam in die Waagrechte
    if (this.speed < S.lift - 6 && f.y > 0.05) pr -= (S.lift - 6 - this.speed) * 0.05; // zu langsam: Nase sinkt von selbst
    const W = this.wx; if (this.dim) pr *= 0.4; pr += W.pitch * S.wob; if (!inp.spin) rr += W.roll * S.wob; if (W.yaw) this.world(-W.yaw * S.wob * dt);
    const k = 1 - Math.exp(-S.resp * dt); this.pr += (pr - this.pr) * k; this.rr += (rr - this.rr) * k;
    this.rot(A.set(1, 0, 0), this.pr * dt); this.rot(A.set(0, 0, 1), -this.rr * dt);
    const b = this.bank; if (!inp.spin) this.world(-Math.sin(b) * Math.min(0.86 * auth * S.pitch, gcap) * (1 - steep) * (u.y < 0 ? 0.3 : 1) * dt);
    this.axes();
    // Rand der Welt: sanft zurück zur Insel lenken
    const R = Math.hypot(this.pos.x, this.pos.z); this.far = R > 5700;
    if (R > 5900) { const want = Math.atan2(-this.pos.x, this.pos.z), cur = Math.atan2(f.x, -f.z); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); this.world(-clamp(d, -1, 1) * smooth(5900, 6900, R) * 1.1 * dt); this.axes(); }
    if (this.pos.y > 1900 && f.y > 0) { this.rot(A.set(1, 0, 0), -Math.min(0.8, gcap * 0.8) * smooth(1900, 2300, this.pos.y) * dt); this.axes(); }

    // Tempo: Gas/Bremse plus Schwung (Sturzflug schnell, Steigflug nur etwas langsamer)
    const want = inp.gas ? S.boost : inp.brake ? S.brake : S.cruise;
    this.speed = damp(this.speed, want, want > this.speed ? 0.62 : inp.brake ? 0.8 : 0.3, dt) - f.y * (f.y < 0 ? 21 : 10) * dt; this.speed = clamp(this.speed, S.brake * 0.57, S.boost * 1.39);
    A.copy(f).multiplyScalar(this.speed); if (this.speed < S.lift + 2) A.y -= (S.lift + 2 - this.speed) * 0.55; A.x += W.x; A.z += W.z; A.y += W.up;
    // Bodeneffekt: beim Ausschweben federt die Luft das Sinken ab
    if (this.agl < 11 && A.y < 0 && f.y > -0.34 && this.speed < S.lift * 2.33 && u.y > 0.8) A.y = Math.max(A.y, -(4 + Math.max(0, this.agl) * 1.1));
    this.vel.lerp(A, 1 - Math.exp(-(this.agl < 11 ? 7 : 4.2) * dt)); this.pos.addScaledVector(this.vel, dt);
    // Kunststücke zählen
    this.loopA = Math.abs(this.pr) > 0.15 && inp.pitch ? this.loopA + this.pr * dt : 0; if (Math.abs(this.loopA) > Math.PI * 1.96) { this.loopA = 0; this.on('loop'); }
    this.rollA = Math.abs(this.rr) > S.spin * 0.28 && Math.sign(this.rr) === Math.sign(this.rollA || this.rr) ? this.rollA + this.rr * dt : 0; if (Math.abs(this.rollA) > Math.PI * 1.85) { this.rollA = 0; this.on('roll'); }
    this.histT += dt; if (this.histT > 0.5) { this.histT = 0; this.hist.push([this.pos.x, this.pos.y, this.pos.z, this.heading]); if (this.hist.length > 12) this.hist.shift(); }
  }
  hitTest() {
    const p = this.pos, hRaw = heightAt(p.x, p.z), span = this.S.half;
    if (this.lock > 0) return;
    if (this.cave?.hit(p)) return this.crash('hit');
    for (const c of this.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.R || Math.abs(dz) > c.R) continue;
      const lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c; if (Math.abs(lx) < c.w && Math.abs(lz) < c.d && p.y > c.y0 && p.y < c.y1) return this.crash(c.soft ? 'ballon' : 'hit');
    }
    if (hRaw < 0) { if (p.y - 0.9 < 0) this.crash('water'); return; }
    // Flügelspitzen: streifen den Hang?
    for (const s of [-1, 1]) { const x = p.x + this.r.x * span * s, z = p.z + this.r.z * span * s; if (p.y + this.r.y * span * s + 0.2 < heightAt(x, z) && this.agl > 0.4) return this.crash('hit'); }
    if (this.agl > 0) return;
    const a = runwayAt(p.x, p.z, 3), vs = -this.vel.y, flat = slopeAt(p.x, p.z) < 0.16, bank = Math.abs(this.bank) / DEG;
    if (vs > 13 || bank > 38 || this.f.y < -0.4 || this.u.y < 0.6 || (!a && (!flat || this.speed > this.S.lift * 2.36))) return this.crash('hit');
    const t = { vs, bank, speed: this.speed, air: this.air, airport: a, x: p.x, z: p.z };
    if (a) { const dir = this.f.x * a.dx + this.f.z * a.dz >= 0 ? 1 : -1; t.side = Math.abs(aside(a, p.x, p.z)); t.zone = (along(a, p.x, p.z) * dir + a.len / 2) / a.len; t.align = Math.acos(clamp(Math.abs(this.f.x * a.dx + this.f.z * a.dz) / Math.hypot(this.f.x, this.f.z), 0, 1)) / DEG; }
    if (vs > 6.5) { p.y += 0.05 - this.agl; this.vel.y = vs * 0.28; this.pr = 0.25; if (!this.touch) this.touch = t; this.touch.bounce = (this.touch.bounce || 0) + 1; this.lock = 0.12; this.on('bounce', t); return; }
    if (this.touch) t.bounce = this.touch.bounce; this.touch = t; this.grounded = true; this.air = 0; this.loopA = this.rollA = 0; this.gpitch = Math.asin(clamp(this.f.y, -1, 1)); this.on('touch', t);
  }
  stepGround(dt, inp) {
    const p = this.pos, S = this.S, hd = Math.atan2(this.f.x, -this.f.z), a = runwayAt(p.x, p.z, 4);
    this.speed += (inp.gas ? S.acc * (1 - this.speed / (S.boost * 1.157)) : 0) * dt - (inp.brake ? 24 * (1 - 0.4 * this.wx.wet) : inp.gas ? 0 : a ? 5.5 : 10) * dt; this.speed = Math.max(0, this.speed);
    this.rr = damp(this.rr, inp.roll * 0.95 * Math.min(1, this.speed / 9) * (1 - 0.6 * smooth(20, 60, this.speed)), 6, dt); const nh = hd + this.rr * dt;
    // Neigung aus dem Boden unter Bug und Heck
    const fx = Math.sin(nh), fz = -Math.cos(nh), h = (x, z) => heightAt(x, z), hF = h(p.x + fx * 4, p.z + fz * 4), hB = h(p.x - fx * 4, p.z - fz * 4), hL = h(p.x + fz * 3, p.z - fx * 3), hR = h(p.x - fz * 3, p.z + fx * 3);
    const gp = Math.atan2(hF - hB, 8), gr = Math.atan2(hL - hR, 6), lift = this.speed > S.lift - 6 ? Math.max(0, inp.pitch) * 0.14 : 0;
    this.gpitch = damp(this.gpitch || 0, gp + lift, 6, dt); this.groll = damp(this.groll || 0, gr + this.rr * 0.06, 8, dt);
    this.q.setFromAxisAngle(Y, -nh); this.rot(A.set(1, 0, 0), this.gpitch); this.rot(A.set(0, 0, 1), -this.groll);
    const ox = p.x, oz = p.z; p.x += fx * this.speed * dt; p.z += fz * this.speed * dt; const ng = h(p.x, p.z), drop = p.y - this.S.gear - ng; this.vel.set(fx * this.speed, 0, fz * this.speed);
    if (ng < -0.4) return this.crash('water');
    for (const c of this.colliders) { const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) > c.R || Math.abs(dz) > c.R) continue; const lx = dx * c.c + dz * c.s, lz = -dx * c.s + dz * c.c; if (Math.abs(lx) < c.w + 2 && Math.abs(lz) < c.d + 2 && p.y > c.y0 - 2 && p.y < c.y1) { if (this.speed > 14) return this.crash('hit'); p.x = ox; p.z = oz; this.speed = 0; return; } }
    if (-drop > Math.max(0.12, this.speed * dt * 0.55) && this.speed > 22) return this.crash('hit');
    if (drop > 0.35 && this.speed > 12) { this.grounded = false; this.lock = 0.25; this.on('takeoff', { cliff: true }); return; } // über die Kante
    p.y = ng + this.S.gear;
    if (inp.pitch > 0.12 && this.speed > S.lift) { this.grounded = false; this.lock = 0.35; this.pr = 0.35; this.vel.y = 4.5; p.y += 0.12; this.on('takeoff', {}); }
    else if (this.speed > S.lift + 30) { this.grounded = false; this.lock = 0.35; this.pr = 0.3; this.vel.y = 4; p.y += 0.12; this.on('takeoff', { auto: true }); }
  }
  crash(kind) { if (this.dead) return; this.dead = true; this.on('crash', { kind }); }
  // zurück in die Luft, ein paar Sekunden vor dem Unfall, mit genug Höhe
  respawn() {
    const h = this.hist[Math.max(0, this.hist.length - 8)] || [this.pos.x, this.pos.y, this.pos.z, this.heading]; let top = 0; const r = h[3] * DEG;
    for (let d = -60; d < 900; d += 30) for (const s of [-40, 0, 40]) top = Math.max(top, heightAt(h[0] + Math.sin(r) * d + Math.cos(r) * s, h[2] - Math.cos(r) * d + Math.sin(r) * s));
    this.place(clamp(h[0], -HALF, HALF), Math.max(h[1], top + 70), clamp(h[2], -HALF, HALF), h[3], this.S.cruise);
  }
}
// 1000 Punkte: sanft 400, Mittellinie 200, Aufsetzzone 200, Ausrichtung 100, gerade Flügel 100 – mal Schwierigkeit der Bahn
export function rateLanding(t) {
  if (!t.airport) return { pts: 150, grade: 'W', parts: [['Landed in the wild', 150]], mult: 1, name: 'In the middle of nowhere' };
  const z = t.zone, a = t.airport, parts = [['Smoothness', Math.round(400 * (1 - smooth(1.6, 8, t.vs)))], ['Centre line', Math.round(200 * (1 - smooth(1.5, a.wid / 2, t.side)))], ['Touchdown zone', Math.round(200 * (z < 0.2 ? smooth(-0.02, 0.1, z) : 1 - smooth(0.42, 0.9, z)))], ['Direction', Math.round(100 * (1 - smooth(2, 16, t.align)))], ['Wings level', Math.round(100 * (1 - smooth(2, 18, t.bank)))]];
  let s = parts.reduce((n, p) => n + p[1], 0); if (t.bounce) { parts.push(['Bounced', -120 * t.bounce]); s = Math.max(50, s - 120 * t.bounce); }
  return { pts: Math.round((s * a.mult) / 10) * 10, base: s, grade: s >= 900 ? 'S' : s >= 750 ? 'A' : s >= 550 ? 'B' : 'C', parts, mult: a.mult, name: a.name };
}
