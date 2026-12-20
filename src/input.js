import { clamp, damp } from './util.js';
const K = {}; const COARSE = matchMedia('(pointer: coarse)').matches;
export class Input {
  constructor(el, set) {
    this.set = set; this.v = { pitch: 0, roll: 0, spin: 0, gas: false, brake: false }; this.m = { x: 0, y: 0 }; this.joy = { id: null, x: 0, y: 0 }; this.tb = { gas: false, brake: false }; this.touch = COARSE; this.cb = {}; this.spinT = 0;
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; // Name oder Raumcode wird getippt
      if (this.capture) { e.preventDefault(); if (!e.repeat) this.capture(e.code, e.key); return; } // Einstellungen: neue Taste wird gesucht
      if (e.ctrlKey || e.metaKey || e.altKey) return; const a = this.action(e.code); if (this.active && a) e.preventDefault(); if (!e.repeat) this.cb.key?.(e.code === 'Escape' ? 'esc' : a); K[e.code] = true; if (!e.repeat && (a === 'rollL' || a === 'rollR')) this.tap = a === 'rollR' ? 1 : -1; // auch ganz kurzes Antippen zählt
    });
    addEventListener('keyup', (e) => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; this.tb.gas = this.tb.brake = false; });
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const s = Math.min(innerWidth, innerHeight) * 0.42; this.m.x = clamp((e.clientX - innerWidth / 2) / s, -1, 1); this.m.y = clamp((innerHeight / 2 - e.clientY) / s, -1, 1); } else if (e.pointerId === this.joy.id) this.stick(e); });
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { if (this.set.ctrl === 'maus') { if (e.button === 0) K.MGas = true; if (e.button === 2) K.MBrake = true; } return; } if (this.joy.id === null && e.clientX < innerWidth * 0.62) { this.joy.id = e.pointerId; this.joy.cx = e.clientX; this.joy.cy = e.clientY; this.cb.joy?.(e.clientX, e.clientY, 0, 0, true); try { el.setPointerCapture(e.pointerId); } catch {} } });
    const up = (e) => { if (e.pointerType === 'mouse') { K.MGas = K.MBrake = false; } else if (e.pointerId === this.joy.id) { this.joy.id = null; this.joy.x = this.joy.y = 0; this.cb.joy?.(0, 0, 0, 0, false); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  action(code) { for (const a in this.set.keys) if (this.set.keys[a].includes(code)) return a; return null; }
  stick(e) { const R = 62; let x = (e.clientX - this.joy.cx) / R, y = (this.joy.cy - e.clientY) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } this.joy.x = x; this.joy.y = y; this.cb.joy?.(this.joy.cx, this.joy.cy, x * R, -y * R, true); }
  read(dt) {
    const k = (a) => { const s = this.set.keys[a]; return !!(K[s[0]] || K[s[1]]); }, v = this.v; let x = (k('right') ? 1 : 0) - (k('left') ? 1 : 0), y = (k('up') ? 1 : 0) - (k('down') ? 1 : 0), an = false;
    let gas = k('gas') || K.MGas || this.tb.gas, brake = k('brake') || K.MBrake || this.tb.brake, spin = (k('rollR') ? 1 : 0) - (k('rollL') ? 1 : 0) || this.tap || 0; this.tap = 0;
    const curve = (a, d) => { const m = Math.max(0, Math.abs(a) - d) / (1 - d); return Math.sign(a) * m ** 1.35; };
    if (!x && !y && this.set.ctrl === 'maus' && !this.touch) { x = curve(this.m.x, 0.06); y = curve(this.m.y, 0.06); an = true; }
    if (this.joy.id !== null) { x = curve(this.joy.x, 0.1); y = curve(this.joy.y, 0.14); an = true; }
    const g = navigator.getGamepads?.()[0]; if (g) { const gx = curve(g.axes[0] || 0, 0.12), gy = curve(-(g.axes[1] || 0), 0.12); if (gx || gy) { x = gx; y = gy; an = true; } const b = (i) => g.buttons[i]?.pressed; gas ||= b(7) || b(0); brake ||= b(6) || b(1); spin ||= (b(5) ? 1 : 0) - (b(4) ? 1 : 0); }
    if (this.set.invert) y = -y;
    const q = an ? 14 : 6.5; v.roll = damp(v.roll, x, x ? q : 9, dt); v.pitch = damp(v.pitch, y, y ? q : 9, dt); if (!x && Math.abs(v.roll) < 0.01) v.roll = 0; if (!y && Math.abs(v.pitch) < 0.01) v.pitch = 0;
    if (spin && !this.spinT && this.canSpin !== false) { this.spinT = this.rollT || 1.43; this.spinD = Math.sign(spin); } if (this.spinT > 0) { this.spinT = Math.max(0, this.spinT - dt); v.spin = this.spinT > 0 ? this.spinD : 0; } else v.spin = 0; // ein Druck = eine ganze Fassrolle
    v.gas = gas; v.brake = brake && !gas; return v;
  }
}
