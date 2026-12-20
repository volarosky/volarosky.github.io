import { SIZE, HALF, N, STEP, H, colorAt, AIRPORTS, PLACES, ROADS } from './world.js';
import { clamp, DEG } from './util.js';

const $ = (i) => document.getElementById(i);
const el = (tag, text) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; return e; };

export class Hud {
  constructor() { this.mm = $('mm').getContext('2d'); this.last = {}; }
  txt(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }

  dial(id, v, cls) { const k = Math.round(v * 75), key = k + (cls || ''); if (this.last[id] === key) return; this.last[id] = key; const e = $(id); e.style.setProperty('--v', k); e.classList.toggle('zero', k < 1); if (cls !== undefined) { e.classList.toggle('mid', cls === 'mid'); e.classList.toggle('max', cls === 'max'); } }
  dials(f) {
    this.txt('spd', String(Math.round((f.speed * 3.6) / 5) * 5)); this.dial('d-spd', clamp(f.speed / (f.S.boost * 1.2), 0, 1)); const a = Math.max(0, Math.round(f.agl)); this.txt('alt', String(a)); this.dial('d-alt', clamp(Math.sqrt(a / 1200), 0, 1));
    this.txt('gf', (Math.round(f.g * 10) / 10).toFixed(1).replace('-', '−')); const g = f.g < 0 ? -f.g * 1.6 : f.g; this.dial('d-g', clamp(g / 9, 0, 1), g > 6 || f.dim ? 'max' : g > 3.6 ? 'mid' : ''); this.dial('d-diz', clamp(f.dizzy, 0, 1));
  }
  // Uhr, Wetter und Wind. Der Pfeil zeigt, wohin der Wind dich drückt, von dir aus gesehen.
  sky(h, wx, f, night) {
    const m = Math.floor((h * 60) / 5) * 5, id = night ? 'nacht' : wx.id; this.txt('time', `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    if (this.last.w !== id) { this.last.w = id; $('sky').dataset.w = id; $('wico').firstElementChild.setAttribute('href', '#w-' + id); } this.txt('wname', { klar: 'Klar', nacht: 'Klar', wind: 'Wind', regen: 'Regen', gewitter: 'Gewitter', nebel: 'Nebel' }[id]);
    const k = Math.round(wx.speed * 3.6); this.txt('wkm', k + ' km/h'); $('wind').classList.toggle('hard', k > 28); $('wind').firstElementChild.style.transform = `rotate(${Math.round(Math.atan2(f.wx.x, -f.wx.z) / DEG - f.heading)}deg)`; $('band').firstElementChild.style.left = ((h / 24) * 100).toFixed(1) + '%';
  }
  sight(d, r) { for (const [id, v] of [['dark', d], ['red', r]]) { const s = v.toFixed(2); if (this.last[id] !== s) { this.last[id] = s; $(id).style.opacity = s; } } }

  // Karte einmal zeichnen: 2048 Punkte breit, Licht und Küste aus den echten Höhen, dazu Strassen und Orte
  buildMap() {
    const S = 2048, C = 513, F = S / SIZE, c = (this.base = document.createElement('canvas')); c.width = c.height = S;
    const k = c.getContext('2d'), im = k.createImageData(S, S), D = im.data, o = [0, 0, 0, 0], col = new Float32Array(C * C * 3), shade = new Float32Array(N * N), at = (i, j) => H[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
    // Licht von links oben, dazu feine Schatten an Kanten
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (at(i + 1, j) - at(i - 1, j)) / 20, dz = (at(i, j + 1) - at(i, j - 1)) / 20, l = 1 / Math.hypot(1, dx, dz); shade[j * N + i] = clamp(0.36 + (0.72 + 0.62 * (dx + dz)) * l * 0.78, 0.34, 1.42); }
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = i * 2, b = j * 2, h = at(a, b); if (h < -8) { col[(j * C + i) * 3 + 1] = -1; continue; } const dx = (at(a + 1, b) - at(a - 1, b)) / 20, dz = (at(a, b + 1) - at(a, b - 1)) / 20; colorAt(o, a * STEP - HALF, b * STEP - HALF, Math.max(h, 3), 1 / Math.hypot(1, dx, dz), true); for (let e = 0; e < 3; e++) col[(j * C + i) * 3 + e] = Math.sqrt(o[e]) * 255; }
    for (let y = 0; y < S; y++) { const fy = y * 0.5, j = Math.min(N - 2, fy | 0), v = fy - j, cy = Math.min(C - 2, (fy / 2) | 0), cv = fy / 2 - cy; for (let x = 0; x < S; x++) {
      const fx = x * 0.5, i = Math.min(N - 2, fx | 0), u = fx - i, q = (y * S + x) * 4, n = j * N + i, mix = (A) => (A[n] * (1 - u) + A[n + 1] * u) * (1 - v) + (A[n + N] * (1 - u) + A[n + N + 1] * u) * v, h = mix(H);
      if (h < 0) { const d = Math.min(1, -h / 34), w = h > -1.6 ? 0.55 * (1 + h / 1.6) : 0; D[q] = 92 - 70 * d + w * 150; D[q + 1] = 200 - 96 * d + w * 60; D[q + 2] = 212 - 62 * d + w * 45; }
      else { const cx = Math.min(C - 2, (fx / 2) | 0), cu = fx / 2 - cx, m = (cy * C + cx) * 3, s = mix(shade); let W = 0, r = 0, g = 0, b = 0; for (const [p, w] of [[m, (1 - cu) * (1 - cv)], [m + 3, cu * (1 - cv)], [m + C * 3, (1 - cu) * cv], [m + C * 3 + 3, cu * cv]]) if (col[p + 1] >= 0) { W += w; r += col[p] * w; g += col[p + 1] * w; b += col[p + 2] * w; } W = W || 1; D[q] = (r / W) * s; D[q + 1] = (g / W) * s; D[q + 2] = (b / W) * s; }
      D[q + 3] = 255;
    } }
    k.putImageData(im, 0, 0); const P = (v) => (v + HALF) * F; k.lineCap = k.lineJoin = 'round';
    for (const [w, f] of [[2.6, (r) => (r.weg ? 0 : 'rgba(40,48,56,.75)')], [1.5, (r) => (r.weg ? '#c9a66b' : '#fff')]]) for (const r of ROADS) { if (!f(r)) continue; k.strokeStyle = f(r); k.lineWidth = r.weg ? 1 : w; k.beginPath(); r.l.forEach((p, i) => (i ? k.lineTo(P(p.x), P(p.z)) : k.moveTo(P(p.x), P(p.z)))); k.stroke(); }
    for (const p of PLACES) { // Häuserblöcke andeuten
      if (p.kind === 'hof') continue; const g = p.kind === 'dorf' ? 24 : 30, a = -p.h * DEG; k.save(); k.translate(P(p.x), P(p.z)); k.rotate(a); for (let u = -p.r; u < p.r; u += g) for (let v = -p.r; v < p.r; v += g) if (Math.hypot(u + g / 2, v + g / 2) < p.r - 16) { k.fillStyle = p.kind === 'dorf' ? '#b5483a' : (u / g + v / g) % 2 ? '#e8ebee' : '#aebac4'; k.fillRect(u * F + 0.7, v * F + 0.7, g * F * 0.68, g * F * 0.68); } k.restore();
    }
  }
  map(st, rings, next, big, home, leute = []) {
    const cv = $('mm'), px = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1)) || 256, k = this.mm; if (cv.width !== px) cv.width = cv.height = px;
    const S = cv.clientWidth || 168, z = px / S, span = big ? 9800 : 3000, sc = S / span, cx = big ? 0 : st.pos.x, cz = big ? 0 : st.pos.z, X = (x) => (x - cx) * sc + S / 2, Z = (v) => (v - cz) * sc + S / 2, bs = this.base.width / SIZE;
    k.setTransform(z, 0, 0, z, 0, 0); k.imageSmoothingQuality = 'high'; k.fillStyle = 'rgb(22,104,150)'; k.fillRect(0, 0, S, S);
    k.drawImage(this.base, (cx - span / 2 + HALF) * bs, (cz - span / 2 + HALF) * bs, span * bs, span * bs, 0, 0, S, S);
    for (const rs of rings) for (const r of rs) if (!r.off) { const x = X(r.x), y = Z(r.z); if (x < -5 || y < -5 || x > S + 5 || y > S + 5) continue; k.beginPath(); k.arc(x, y, r === next ? 4.5 : big ? 2.6 : 2.4, 0, 7); k.fillStyle = r === next ? '#fff' : r.gold ? '#ffd43c' : '#ff6a2c'; k.strokeStyle = 'rgba(10,20,28,.7)'; k.lineWidth = 1.4; k.stroke(); k.fill(); }
    k.lineCap = 'butt'; const boxes = [], fs = big ? Math.max(11, Math.min(15, S / 52)) : 10;
    for (const a of AIRPORTS) { // Bahn mit Mittellinie
      const x = X(a.x), y = Z(a.z), l = Math.max(big ? 11 : 9, (a.len / 2) * sc), w = big ? 6.5 : 6; if (x < -20 || y < -20 || x > S + 20 || y > S + 20) continue; const line = (c, lw, f, dash) => { k.strokeStyle = c; k.lineWidth = lw; k.setLineDash(dash || []); k.beginPath(); k.moveTo(x - a.dx * l * f, y - a.dz * l * f); k.lineTo(x + a.dx * l * f, y + a.dz * l * f); k.stroke(); };
      line('#fff', w + 2.6, 1 + 1.3 / l); line(a === home ? '#0072fe' : '#2b333a', w, 1); line('#fff', 1.1, 0.8, [3, 2.5]); k.setLineDash([]); boxes.push([x - Math.abs(a.dx) * l - 4, y - Math.abs(a.dz) * l - 4, x + Math.abs(a.dx) * l + 4, y + Math.abs(a.dz) * l + 4]);
    }
    const fx = X(st.pos.x), fy = Z(st.pos.z); boxes.push([fx - 9, fy - 9, fx + 9, fy + 9]); k.textBaseline = 'middle'; k.textAlign = 'left';
    const free = (b) => b[0] > 2 && b[1] > 2 && b[2] < S - 2 && b[3] < S - 2 && !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    const label = (n, x, y, dx, dy, bg, fg, must) => { const w = k.measureText(n).width + 10, h = fs + 7; let b = null; for (const [u, v] of [[0, dy + h / 2 + 3], [0, -dy - h / 2 - 3], [dx + w / 2 + 4, 0], [-dx - w / 2 - 4, 0]]) { const q = [x + u - w / 2, y + v - h / 2, x + u + w / 2, y + v + h / 2]; if (free(q)) { b = q; break; } } if (!b) { if (!must) return; const q = clamp(x, w / 2 + 3, S - w / 2 - 3), t = clamp(y + dy + h / 2 + 3, h / 2 + 3, S - h / 2 - 3); b = [q - w / 2, t - h / 2, q + w / 2, t + h / 2]; } boxes.push(b); if (bg) { k.fillStyle = bg; k.beginPath(); k.roundRect(b[0], b[1], w, h, 5); k.fill(); } else { k.strokeStyle = 'rgba(10,18,24,.75)'; k.lineWidth = 3; k.lineJoin = 'round'; k.strokeText(n, b[0] + 5, y = (b[1] + b[3]) / 2 + 0.5); } k.fillStyle = fg; k.fillText(n, b[0] + 5, (b[1] + b[3]) / 2 + 0.5); };
    k.font = `800 ${fs}px Archivo, sans-serif`; for (const a of AIRPORTS) { const x = X(a.x), y = Z(a.z); if (S < 130 || x < 0 || y < 0 || x > S || y > S) continue; const l = Math.max(big ? 11 : 9, (a.len / 2) * sc); label(a.name, x, y, Math.abs(a.dx) * l + 3, Math.abs(a.dz) * l + 3, a === home ? '#0072fe' : 'rgba(14,17,20,.86)', '#fff', big); }
    if (big) { k.font = `650 ${fs - 1}px Archivo, sans-serif`; for (const p of PLACES) if (p.kind === 'stadt' || p.kind === 'metro') label(p.name, X(p.x), Z(p.z), p.r * sc, p.r * sc, null, '#fff'); }
    for (const o of leute) { const x = clamp(X(o.x), 6, S - 6), y = clamp(Z(o.z), 6, S - 6); k.save(); k.translate(x, y); k.rotate(o.h); k.fillStyle = o.c; k.strokeStyle = '#12181d'; k.lineWidth = 1.8; k.lineJoin = 'round'; k.beginPath(); k.moveTo(0, -7.5); k.lineTo(5.5, 6); k.lineTo(0, 3); k.lineTo(-5.5, 6); k.closePath(); k.stroke(); k.fill(); k.restore(); }
    k.save(); k.translate(fx, fy); k.rotate(st.heading * DEG); k.scale(big ? 1.15 : 1, big ? 1.15 : 1); k.fillStyle = '#facc15'; k.strokeStyle = '#12181d'; k.lineWidth = 2; k.lineJoin = 'round';
    k.beginPath(); k.moveTo(0, -10); k.lineTo(7, 8); k.lineTo(0, 4); k.lineTo(-7, 8); k.closePath(); k.stroke(); k.fill(); k.restore();
  }
  feed(t, cls = '') { const d = el('div', t), f = $('feed'); d.className = cls; f.append(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 1900); }
  hint(h) { if (this.hh === h) return; this.hh = h; const e = $('hint'); if (h) e.innerHTML = h; e.classList.toggle('on', !!h); }
  // Zielmarke: klebt am Ziel oder am Bildschirmrand
  mark(id, p, v, cam, label, dist) {
    const e = $(id);
    if (!p) { if (this.last[id + 'd']) { e.style.display = 'none'; this.last[id + 'd'] = 0; } return; }
    v.copy(p).project(cam); const beh = v.z > 1; let x = beh ? -v.x : v.x, y = beh ? -v.y : v.y;
    const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.66); if (m > 1 || beh) { x /= m || 1; y /= m || 1; } y = Math.max(y, -0.5);
    if (!this.last[id + 'd']) { e.style.display = 'block'; this.last[id + 'd'] = 1; }
    e.style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -9px)`;
    const s = `${label ? label + ' ' : ''}${dist > 999 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist / 10) * 10 + ' m'}`;
    if (this.last[id] !== s) { this.last[id] = s; e.lastElementChild.textContent = s; }
  }
  landing(r, total, neu) {
    const e = $('land'), h = el('header'), s = el('span', { S: 'Butterweich!', A: 'Starke Landung', B: 'Gute Landung', C: 'Geschafft', W: 'Buschlandung' }[r.grade]);
    s.append(el('small', r.name + (neu ? ' (neue Bahn!)' : ''))); h.append(el('b', r.grade), s); e.replaceChildren(h);
    const line = (n, v) => { const p = el('p', n); p.append(el('span', v)); e.append(p); };
    for (const [n, v] of r.parts) line(n, v);
    line('Summe', '+' + total);
    e.classList.add('on'); clearTimeout(this.lt); this.lt = setTimeout(() => e.classList.remove('on'), 5200);
  }
  delta(t, gut) { this.txt('delta', t); $('delta').className = gut ? 'gut' : ''; }
  los(t) { const e = $('los'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on'; }
  hideLanding() { $('land').classList.remove('on'); }
}
