import * as THREE from 'three';
import { N, buildRows, AIRPORTS, heightAt, along, aside, runwayAt, VOLCANO } from './world.js';
import { Terrain } from './terrain.js';
import { Sky, TIMES } from './sky.js';
import { craft, shape, drawn, refine, LIVERIES } from './fleet.js';
import { SPECS, KINDS, bars } from './specs.js';
import { Props } from './props.js';
import { Flight, rateLanding } from './flight.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Fx } from './fx.js';
import { Life, Storm } from './life.js';
import { Weather, WX } from './weather.js';
import { Hud } from './hud.js';
import { buildRings, COURSES } from './courses.js';
import { MAPS, MAP, KEY, EIGENE, RENNEN } from './maps/index.js';
import { RACES, STUFE, rennRinge, linie, einstieg } from './rennen.js';
import { HOEHLE } from './hoehle.js';
import { Halle } from './halle.js';
import { Netz, Andere, neuerRaum, paket, FARBEN, RUFE, GRUND } from './online.js';
import { ACTIONS, defaults, clean, keyName, loadLayout, allowed, assign } from './keys.js';
import { Q, LEVELS, setLevel, patch, Grass, Mirror, Film } from './gfx.js';
import { STATIONS } from './songs.js';
import { clamp, damp, lerp, smooth, DEG } from './util.js';

const $ = (i) => document.getElementById(i), body = document.body, num = (n) => n.toLocaleString('de-CH');
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('air.' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('air.' + k, JSON.stringify(v)); } catch {} },
};
const set = Object.assign({ plane: 'moewe', liv: 'orange', tod: 'zyklus', wet: 'zyklus', ctrl: 'tasten', invert: false, cam: 0, music: true, sfx: true, musicV: 0.55, sfxV: 0.6, mute: false, seen: {}, gfx: 'normal', station: 'epic', track: 0 }, store.get('set', {})), save = () => store.set('set', set);
if (!LIVERIES[set.liv]) set.liv = 'orange'; if (!SPECS[set.plane]) set.plane = 'moewe'; if (set.v !== 2) { set.v = 2; set.tod = set.wet = 'zyklus'; } if (set.tod !== 'zyklus' && !TIMES[set.tod]) set.tod = 'zyklus'; if (set.wet !== 'zyklus' && !WX[set.wet]) set.wet = 'zyklus';
if (!LEVELS[set.gfx]) set.gfx = 'normal'; setLevel(set.gfx);
set.keys = clean(set.keys); const kn = (a) => keyName(set.keys[a][0] || set.keys[a][1], set.seen) || '–';
const stamps = store.get('stamps' + KEY, {});

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.5, 16000);
let ratio = Math.min(devicePixelRatio, Q.ratio), film = null, mirror = null, grass = null;
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); film?.size(innerWidth, innerHeight, ratio); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
size(); addEventListener('resize', size);

const G = { state: 'load', mode: 'frei', score: 0, combo: 0, comboT: 0, time: 0, low: 0, lowAcc: 0, next: null, course: -1, t: 0, dead: 0, landPend: null, flown: false, hintT: 0 };
const hud = new Hud(), snd = new Sound(set, (song, st, wait) => { $('np').textContent = song.name; $('npst').textContent = wait ? 'wird eingespielt …' : st.name; if (wait) return; save(); const e = $('song'); e.firstElementChild.textContent = song.name; e.lastElementChild.textContent = st.name; e.classList.add('on'); clearTimeout(G.songT); G.songT = setTimeout(() => e.classList.remove('on'), 4200); if (seite === 'settings') settings(); }), input = new Input($('c'), set);
let life, storm, clock = TIMES[set.tod]?.h ?? 9.5, rolls = 0; const wx = new Weather(set.wet);
let terrain, sky, plane, props, fx, rings = [], ringM = [], hoops = [];
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), pPos = V(), iPos = V(), prev = V(), pQ = new THREE.Quaternion(), iQ = new THREE.Quaternion();
const fl = new Flight((n, d) => (G.mode !== 'rennen' || n === 'crash' || n === 'gloc' || n === 'dizzy' || n === 'sober' ? ev[n]?.(d) : n === 'touch' || n === 'bounce' ? fl.crash('hit') : 0)); fl.cave = HOEHLE;

// ---------- Punkte ----------
const mult = () => Math.min(5, 1 + Math.floor(G.combo / 3));
function award(pts, label, cls = '') {
  if (G.state !== 'play' || G.mode === 'rennen') return;
  const m = mult(), p = Math.round(pts * m); G.score += p; G.combo++; G.comboT = 14;
  hud.feed(`${label} +${p}`, cls); if (mult() > m) { hud.feed(`Kombo ×${mult()}`, 'big'); snd.combo(mult()); }
}
const ev = {
  loop: () => { award(300, 'Looping'); snd.whoosh(); snd.win(); },
  // Immer dasselbe Kunststück bringt immer weniger
  roll: () => { if (G.t - (G.rollT ?? -99) > 12) rolls = 0; G.rollT = G.t; const p = [150, 80, 30, 10][Math.min(3, rolls++)]; if (p > 30) award(p, 'Fassrolle'); else { G.score += p; hud.feed(`Fassrolle +${p}`, 'sm'); } snd.whoosh(); },
  dizzy: () => { hud.feed('Dir ist schwindlig!', 'warn'); hud.feed('Fassrolle geht gleich wieder', 'sm'); body.classList.add('woozy'); snd.wobble(); },
  sober: () => { body.classList.remove('woozy'); hud.feed('Kopf wieder klar', 'sm'); rolls = 0; },
  gloc: () => { hud.feed('Zu viel G! Lass locker', 'warn'); },
  takeoff: (d) => {
    // Durchgestartet: halbe Landepunkte
    if (G.landPend?.airport) award(Math.round(rateLanding(G.landPend).pts / 2), 'Aufgesetzt und weiter');
    G.flown = true; G.landPend = null; hud.hideLanding(); if (d.cliff && fl.speed < fl.S.lift - 2) hud.feed('Über die Kante!', 'sm');
  },
  bounce: (t) => { snd.touch(t.vs); plane.squash(t.vs * 0.5); shake = 0.5; fx.emit(8, fl.pos.x, fl.pos.y - fl.S.gear, fl.pos.z, { c: [0xd8d2c4], s: 0.8, v: 4, up: 2, l: 0.6 }); hud.feed('Hopp!', 'sm'); },
  touch: (t) => {
    snd.touch(t.vs); plane.squash(1.2 + t.vs * 0.45); shake = t.vs * 0.06;
    fx.emit(12, fl.pos.x, fl.pos.y - fl.S.gear, fl.pos.z, { c: t.airport ? [0xe9e6de, 0xcfcac0] : [0xb89c6a, 0x8fae5d], s: 0.7, v: 4, up: 2.4, l: 0.7, dx: fl.vel.x * 0.3, dz: fl.vel.z * 0.3 });
    if (t.air > 4 || t.bounce) G.landPend = t;
  },
  crash: (d) => {
    const p = fl.pos; G.dead = G.mode === 'rennen' ? 0.6 : 1.35; if (G.on) G.on.schutz = 5.5; shake = 1.3; snd.crash(d.kind === 'water'); G.landPend = null;
    hud.feed({ water: 'Platsch!', ballon: 'Nicht in den Ballon!', hit: 'Bruchlandung!', stoss: `Zusammenstoss mit ${G.on?.mit}!` }[d.kind]); if (G.combo > 2) hud.feed('Kombo weg', 'sm'); G.combo = G.comboT = 0;
    if (d.kind === 'water') fx.emit(60, p.x, 0.5, p.z, { c: [0xffffff, 0xbfeaf2], s: 1.5, v: 12, up: 17, g: 22, l: 1.1, r: 3 });
    else { fx.emit(34, p.x, p.y, p.z, { c: [0xfff6e3, 0xd8d2c4, 0xa9a49b], s: 2.3, v: 10, up: 8, g: 1, l: 1.1, r: 2, grow: 2 }); fx.emit(18, p.x, p.y, p.z, { c: fl.S.real ? [0x6b757e, 0xb4bcc2, 0xffa53c] : [LIVERIES[set.liv].a, 0xfff3dc, 0xffc93c], s: 0.45, v: 16, up: 14, g: 20, l: 1.1 }); }
    plane.root.visible = false;
  },
};
function settleLanding() {
  const t = G.landPend; if (!t || fl.speed > 10 || !fl.grounded) return;
  G.landPend = null; const r = rateLanding(t); if (!t.airport && runwayAt(fl.pos.x, fl.pos.z, 4)) { r.name = 'Daneben aufgesetzt'; r.parts = [['Neben der Bahn, aber ganz', r.pts]]; } const id = t.airport?.id, neu = !!id && !stamps[id], m = mult(); let tot = r.pts;
  if (r.mult > 1) r.parts.push(['Schwierige Bahn', '×' + r.mult]);
  const W = WX[wx.id]; if (W.bonus > 1) { tot *= W.bonus; r.parts.push([`Bei ${W.label}`, '×' + W.bonus]); }
  if (neu) { tot += 1000; r.parts.push(['Neue Bahn entdeckt', '+1000']); }
  if (m > 1) { tot *= m; r.parts.push(['Kombo', '×' + m]); }
  if (id && (!stamps[id] || r.base > stamps[id])) { stamps[id] = r.base; store.set('stamps' + KEY, stamps); }
  tot = Math.round(tot); G.score += tot; G.combo += 2; G.comboT = 20; hud.landing(r, tot, neu); snd.win();
  if (neu && Object.keys(stamps).length === AIRPORTS.length) setTimeout(() => hud.feed('Alle Landebahnen geschafft!', 'big'), 900);
}

// ---------- Ringe ----------
function makeRings() {
  rings = buildRings(); rings.forEach(ringMesh); ringM.push(...rings.flat());
}
function ringMesh(rs) {
  const tor = new THREE.TorusGeometry(1, 0.062, 10, 48), inner = new THREE.TorusGeometry(0.87, 0.016, 6, 48), z = new THREE.Vector3(0, 0, 1);
  for (const r of rs) {
    const c = r.gold ? 0xffc21a : 0xff5a2c, mat = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.35, transparent: true }), m2 = new THREE.MeshBasicMaterial({ color: 0xfff6e3, transparent: true, opacity: 0.9 }), g = new THREE.Group();
    g.add(new THREE.Mesh(tor, mat), new THREE.Mesh(inner, m2)); g.position.set(r.x, r.y, r.z); g.quaternion.setFromUnitVectors(z, v1.set(r.nx, r.ny, r.nz)); g.scale.setScalar(r.r); scene.add(g);
    Object.assign(r, { g, m: mat, m2, hit: 0, off: false });
  }
}
function resetRings(i) { rings[i].forEach((r) => { r.off = false; r.hit = 0; r.g.visible = true; }); rings[i].done = 0; }
function ringStep(a, b) {
  for (const rs of rings) for (const r of rs) {
    if (r.off) continue;
    const dx = b.x - r.x, dz = b.z - r.z; if (dx * dx + dz * dz > 6400) continue;
    const s0 = (a.x - r.x) * r.nx + (a.y - r.y) * r.ny + (a.z - r.z) * r.nz, s1 = dx * r.nx + (b.y - r.y) * r.ny + dz * r.nz; if (s0 * s1 > 0) continue;
    const k = s0 / (s0 - s1 || 1), d = Math.hypot(lerp(a.x, b.x, k) - r.x, lerp(a.y, b.y, k) - r.y, lerp(a.z, b.z, k) - r.z); if (d > r.r * 1.02) continue;
    const mid = d < r.r * 0.25; r.off = true; r.hit = 1; G.course = r.course;
    award(r.gold ? 500 : mid ? 150 : 100, r.gold ? 'Goldring' : mid ? 'Genau in die Mitte' : 'Ring', r.gold ? 'big' : ''); snd.ring(G.combo, r.gold);
    fx.emit(r.gold ? 30 : 16, r.x, r.y, r.z, { c: r.gold ? [0xffc93c, 0xfff6e3] : [0xff5a2c, 0xffc93c, 0xfff6e3], s: 0.8, v: 14, up: 9, g: 5, l: 0.8, r: r.r * 0.8 });
    const left = rs.filter((x) => !x.off).length, C = COURSES[r.course];
    if (!left) { award(1000, `${C.name} komplett!`, 'big'); snd.win(); rs.done = G.t; G.course = -1; G.next = null; }
    else { G.next = rs.slice(r.i + 1).concat(rs.slice(0, r.i)).find((x) => !x.off); if (left % 4 === 0) hud.feed(`${C.name}: noch ${left}`, 'sm'); }
  }
  for (const q of props.gates) {
    const s0 = (a.x - q.x) * q.nx + (a.z - q.z) * q.nz, s1 = (b.x - q.x) * q.nx + (b.z - q.z) * q.nz; if (s0 * s1 > 0) continue;
    if (Math.abs((b.z - q.z) * q.nx - (b.x - q.x) * q.nz) < q.half && b.y > q.y0 && b.y < q.y1 && G.t - (q.last ?? -99) > 8) { q.last = G.t; award(q.pts, q.name, 'big'); snd.whoosh(); snd.win(); }
  }
}
const bigMap = (on) => { G.big = on; G.bigT = 5; mapT = 1; $('map').classList.toggle('big', on); }; // grosse Karte: nach 5 Sekunden von selbst wieder klein
function pickNext() {
  const p = fl.pos;
  if (G.next && G.course >= 0 && Math.hypot(G.next.x - p.x, G.next.z - p.z) < 2200) return; // angefangene Strecke behalten, solange man in der Nähe ist
  G.course = -1; let best = null, bd = 3200;
  for (const rs of rings) { if (rs.done) continue; const r = rs.find((x) => !x.off); if (!r) continue; const d = Math.hypot(r.x - p.x, r.z - p.z) * (r.course === G.next?.course ? 0.8 : 1); if (d < bd) { bd = d; best = r; } }
  G.next = best;
}

// ---------- Rennen ----------
// Jeder Ring ist ein Checkpoint: verpasst oder gecrasht heisst zurück zum letzten, die Uhr läuft weiter
const rekorde = store.get('rennen', {}), zeit = (t) => `${Math.floor(t / 60)}:${(Math.floor((t % 60) * 100) / 100).toFixed(2).padStart(5, '0')}`, MED = ['', 'Bronze', 'Silber', 'Gold'], medal = (d, t) => (t <= d.med[0] ? 3 : t <= d.med[1] ? 2 : t <= d.med[2] ? 1 : 0);
let rennM = [];
function rennStart(id, on) { // on = Runde im Online-Raum
  if (!on) raumWeg(); const d = RACES.find((r) => r.id === id); if (d.map !== MAP.id) { try { sessionStorage.setItem('air.rennen', JSON.stringify({ map: d.map, start: id })); } catch {} location.reload(); return; }
  const l = linie(d), rs = rennRinge(d, l); rennM.forEach((r) => { r.g.removeFromParent(); r.m.dispose(); r.m2.dispose(); }); rennM = rs; ringMesh(rs); rs.forEach((r) => r.g.children.forEach((m) => { m.renderOrder = 6; })); ringM.forEach((r) => { r.g.visible = false; }); rs.at(-1).gold = true; rs.at(-1).m.color.set(0x22e08a); rs.at(-1).m.emissive.set(0x22e08a);
  Object.assign(G, { mode: 'rennen', score: 0, combo: 0, comboT: 0, course: -1, flown: true, hintT: 0, low: 0, lowAcc: 0, dead: 0, landPend: null, R: { d, l, rs, k: 0, t: 0, los: 4.4, tick: 5, sp: [], back: 0, alt: rekorde[id] } });
  board(); wx.set('klar', true); wx.new = false; clock = d.h; light(); hud.hideLanding(); hud.delta(''); if (on) G.R.los = (on.start - netz.jetzt) / 1000; rennSetz(); play(true); $('ziele').replaceChildren(el('b', d.name), ...zeiten(d)); $('ziele').classList.add('on');
}
// Zurück vor den letzten Ring (oder an den Start)
function rennSetz() {
  const R = G.R, e = einstieg(R.l, R.rs, R.k, fl.colliders); fl.place(e.x, e.y, e.z, e.kurs / DEG, fl.S.cruise * (R.k ? 0.9 : 1), e.steig);
  if (G.on && !R.k) { const [s, h] = [[0, 0], [-7, 0], [7, 0], [0, 4], [-7, 4], [7, 4], [-3.5, 2], [3.5, 2]][G.on.platz]; fl.pos.addScaledVector(fl.r, s); fl.pos.y += h; } // am Start nicht alle im gleichen Punkt
  G.next = R.rs[R.k]; body.classList.remove('woozy'); plane.root.visible = true; input.spinT = 0; $('fade').classList.remove('on'); sync(); camera(0, true); terrain.update(cam.position, 1e9);
}
const rennBack = (t) => { G.R.back++; hud.feed(t, 'warn'); snd.wobble(); rennSetz(); };
function rennFly(dt) {
  const R = G.R, p = fl.pos; input.canSpin = !fl.woozy; const inp = input.read(dt);
  if (R.los > 0) { R.los = G.on ? (G.on.start - netz.jetzt) / 1000 : R.los - dt; const n = Math.ceil(R.los); if (n !== R.tick) { R.tick = n; if (n < 4) { hud.los(n || 'Los!'); snd.tick(!n); } if (!n) $('ziele').classList.remove('on'); } sync(); return; }
  if (G.on) { R.t = Math.max(0, netz.jetzt - G.on.start) / 1000; $('ziele').classList.remove('on'); } else R.t += dt; acc += dt; G.hintT += dt;
  while (acc >= FD && G.state === 'play') { pPos.copy(p); pQ.copy(fl.q); prev.copy(p); fl.step(FD, inp); acc -= FD; if (!fl.dead && rennRing(prev, p)) return; }
  iPos.lerpVectors(pPos, p, clamp(acc / FD, 0, 1)); iQ.slerpQuaternions(pQ, fl.q, clamp(acc / FD, 0, 1));
  if (fl.dead) { G.dead -= dt; if (G.dead < 0.3) $('fade').classList.add('on'); if (G.dead <= 0) { R.back++; rennSetz(); } }
}
function rennRing(a, b) { // true = Bild abbrechen, Flugzeug wurde versetzt
  const R = G.R, r = R.rs[R.k], s0 = (a.x - r.x) * r.nx + (a.y - r.y) * r.ny + (a.z - r.z) * r.nz, s1 = (b.x - r.x) * r.nx + (b.y - r.y) * r.ny + (b.z - r.z) * r.nz, weit = Math.hypot(b.x - r.x, b.y - r.y, b.z - r.z);
  if (s0 >= 0 || s1 < 0) { if (weit > (R.k ? R.d.gap : 500) + 600) { rennBack('Falsche Richtung!'); return true; } return false; }
  const k = s0 / (s0 - s1 || 1), d = Math.hypot(lerp(a.x, b.x, k) - r.x, lerp(a.y, b.y, k) - r.y, lerp(a.z, b.z, k) - r.z); if (d > 420) return false; if (d > r.r * 1.02) { rennBack('Ring verpasst!'); return true; }
  r.off = true; r.hit = 1; R.k++; R.sp.push(R.t); snd.ring(Math.min(R.k, 9), false); fx.emit(14, r.x, r.y, r.z, { c: [0xfff6e3, 0xffc93c], s: 0.8, v: 14, up: 9, g: 5, l: 0.6, r: r.r * 0.8 });
  const alt = R.alt?.sp?.[R.k - 1]; if (alt && R.alt.sp.length === R.rs.length) { const q = R.t - alt; hud.delta(`${q < 0 ? '−' : '+'}${Math.abs(q).toFixed(2)}`, q < 0); }
  G.next = R.rs[R.k] || null; if (!G.next) { rennZiel(); return true; } return false;
}
function rennZiel() {
  const R = G.R, neu = !R.alt || R.t < R.alt.t; R.diff = R.alt ? R.t - R.alt.t : 0; R.neu = neu; if (neu) { rekorde[R.d.id] = { t: R.t, sp: R.sp }; store.set('rennen', rekorde); }
  if (G.on) netz.sag({ t: 'ziel', wert: Math.round(R.t * 1000) }); snd.win(); play(false); G.state = 'over'; home(); zeig(G.on ? 'raum' : 'erg');
}
// Zurück in die normale Welt: eigenes Flugzeug, Wetter, Uhrzeit
function rennWeg() { if (G.mode !== 'rennen') return; G.mode = 'frei'; G.R = null; rennM.forEach((r) => r.g.removeFromParent()); rennM = []; G.next = null; hud.delta(''); board(); wx.set(set.wet, true); wx.new = false; clock = TIMES[set.tod]?.h ?? 9.5; light(); rings.forEach((_, i) => resetRings(i)); }
// Zeiten für Gold, Silber, Bronze und die eigene. t = gerade geflogene Zeit
function zeiten(d, t) {
  const b = rekorde[d.id]?.t, Z = [3, 2, 1].map((m) => { const v = d.med[3 - m], p = el('p', undefined, (t ?? b) <= v ? 'hat' : ''); p.append(el('i', undefined, 'punkt m' + m), el('span', MED[m]), el('b', zeit(v))); return p; });
  if (t === undefined) { const p = el('p', undefined, 'ich'); p.append(el('i', undefined, 'punkt'), el('span', 'Deine Bestzeit'), el('b', b ? zeit(b) : 'noch keine')); Z.push(p); } return Z;
}
let strecke = store.get('strecke', 'canyon');
function rennen() {
  const d = RACES.find((r) => r.id === strecke) || RACES[0]; document.querySelector('#rennen .bild').style.backgroundImage = `url(img/rennen-${d.id}.jpg)`; $('rstufe').textContent = STUFE[d.stufe]; $('rstufe').className = 'stufe s' + d.stufe; $('rname').textContent = d.name; $('rtext').textContent = d.text + '.';
  $('rfakt').replaceChildren(...fakten([['Strecke', dec(d.km) + ' km'], ['Ringe', d.ringe]])); $('rzeiten').replaceChildren(...zeiten(d));
  $('strecken').replaceChildren(...RACES.map((q) => { const r = rekorde[q.id], m = r ? medal(q, r.t) : 0, b = karte(q.name, r ? zeit(r.t) : STUFE[q.stufe], `rennen-${q.id}`, q === d, () => { strecke = q.id; store.set('strecke', strecke); rennen(); }); if (m) b.lastChild.lastChild.prepend(el('i', undefined, 'punkt m' + m)); return b; }));
}
// Bildkarte für die Streifen unten
function karte(name, klein, bild, on, fn) { const b = el('button', undefined, on ? 'on' : ''), f = el('i', undefined, 'foto'), t = el('span'); b.type = 'button'; b.setAttribute('aria-pressed', on); f.style.backgroundImage = `url(img/${bild}.jpg)`; t.append(el('b', name), el('small', klein)); b.append(f, t); b.onclick = fn; return b; }
const fakten = (l) => l.map(([n, v]) => { const d = el('div'); d.append(el('b', v), el('small', n)); return d; });

// ---------- Anflughilfe: schwebende Tore zur nächsten Bahn ----------
function approach() {
  const p = fl.pos; let best = null, bd = 1e9;
  for (const a of AIRPORTS) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd) { bd = d; best = a; } }
  G.port = best; G.portD = bd;
  const l = along(best, p.x, p.z), e = l < 0 ? 1 : -1, d = Math.abs(l) - best.len / 2, hd = (fl.f.x * best.dx + fl.f.z * best.dz) * e;
  const show = !fl.grounded && bd < 1900 && d > 60 && hd > 0.35 && Math.abs(aside(best, p.x, p.z)) < 420 && p.y > best.y - 8 && p.y < best.y + 70 + d * 0.3; G.approach = show && d < 1500;
  hoops.forEach((m, i) => {
    const q = 130 + i * 165, o = m.material; o.opacity = damp(o.opacity, show && q < d + 20 ? 0.75 : 0, 5, 0.1); m.visible = o.opacity > 0.02;
    if (show && m.userData.k !== best.id + e) { m.userData.k = best.id + e; const L = -e * (best.len / 2 + q); m.position.set(best.x + best.dx * L, best.y + 3 + (q + best.len * 0.2) * 0.1, best.z + best.dz * L); m.rotation.y = -best.h * DEG; }
  });
}

// ---------- Kamera ----------
let woo = 0, shake = 0, fov = 60; const cP = V(), cU = new THREE.Vector3(0, 1, 0), cL = V(), up = V(), fwd = V(), off = { b: 0, s: 0 };
function camera(dt, snap = false) {
  fwd.set(0, 0, -1).applyQuaternion(iQ); up.set(0, 1, 0).applyQuaternion(iQ);
  const sp = fl.n, K = fl.S.view, spin = input.v.spin, steep = smooth(0.55, 0.92, Math.abs(fwd.y)), w = spin ? 0.04 : up.y < 0.1 && Math.abs(fl.pr) > 0.4 ? 1 : lerp(0.3, 1, steep);
  plane.pilot.visible = set.cam !== 2;
  const nah = set.cam === 2 ? 0.5 : 1.5; if (cam.near !== nah) { cam.near = nah; cam.updateProjectionMatrix(); } // weiter weg = genauere Tiefe in der Ferne
  if (set.cam === 2) { cam.position.copy(iPos).addScaledVector(up, fl.S.eye[0]).addScaledVector(fwd, fl.S.eye[1]); cU.copy(up); v2.copy(cam.position).addScaledVector(fwd, 50); }
  else {
    v1.set(0, 1, 0).lerp(up, w).normalize(); cU.lerp(v1, snap ? 1 : 1 - Math.exp(-(w > 0.9 ? 3.6 : 5) * dt)).normalize();
    const near = set.cam === 1, D = ((near ? 12.5 : 18.5) + clamp((sp - 60) * 0.05, -1.5, 3)) * K, Hh = (near ? 2.9 : 4.7) * K;
    off.b = snap ? 0 : damp(off.b, clamp(((sp - off.s) / Math.max(dt, 1e-3)) * 0.09, -2.5, 4), 2.2, dt); off.s = sp;
    // Feder relativ zum Flugzeug: weich, aber ohne Zittern bei hohem Tempo
    v3.copy(fwd).multiplyScalar(-(D + off.b)).addScaledVector(cU, Hh); snap ? cP.copy(v3) : cP.lerp(v3, 1 - Math.exp(-(fl.grounded ? 5 : 6.2) * dt)); cam.position.copy(iPos).add(cP);
    cam.position.y = Math.max(cam.position.y, Math.max(0.6, heightAt(cam.position.x, cam.position.z) + 1.4)); HOEHLE?.halt(cam.position);
    v3.copy(fwd).multiplyScalar(16 * K).addScaledVector(cU, (near ? 1.3 : 1.9) * K); snap ? cL.copy(v3) : cL.lerp(v3, 1 - Math.exp(-9 * dt)); v2.copy(iPos).add(cL);
  }
  cam.up.copy(cU); if (woo > 0.01) cam.up.applyAxisAngle(fwd, Math.sin(G.t * 1.9) * 0.2 * woo); cam.lookAt(v2); woo = damp(woo, fl.woozy ? 1 : 0, 2, dt);
  shake = Math.max(0, shake - dt * 1.9); const s = shake * shake * 0.5 + (!fl.grounded && !fl.dead && fl.agl < 16 && sp > 80 ? 0.02 : 0) + (fl.grounded ? 0 : Math.min(0.05, (fl.wx.g || 0) * 0.035));
  if (s > 0.001) { const t = G.t * 31; cam.position.x += Math.sin(t) * s; cam.position.y += Math.sin(t * 1.31 + 2) * s; }
  const want = (innerHeight > innerWidth ? 74 : 58) + clamp((sp - 55) * 0.3, -3, 20); fov = snap ? want : damp(fov, want, 3, dt);
  if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
let zoom = SPECS[set.plane].view;
function orbit() { // Menü: Kamera kreist um das Flugzeug, rechts neben der Tafel
  const a = G.t * 0.22 + 2.4, p = iPos, K = (zoom = damp(zoom, fl.S.view, 5, 0.016)), s = innerWidth > 900 && seite === 'erg' ? 4.6 * K : 0, d = 17 * K; cam.up.set(0, 1, 0); cam.position.set(p.x + Math.cos(a) * d, p.y + (4.2 + Math.sin(a * 0.7)) * K, p.z + Math.sin(a) * d);
  cam.lookAt(p.x - Math.sin(a) * s, p.y + (seite === 'start' ? -1.6 * K : 0.6), p.z + Math.cos(a) * s); if (cam.fov !== 50) { cam.fov = fov = 50; cam.updateProjectionMatrix(); }
}

// ---------- Ablauf ----------
const sync = () => { pPos.copy(fl.pos); pQ.copy(fl.q); iPos.copy(fl.pos); iQ.copy(fl.q); acc = 0; };
const base = () => G.on?.hafen || AIRPORTS.find((a) => a.id === set.home?.[MAP.id]) || AIRPORTS[0]; // Heimatflughafen, je Karte einer
function home() { fl.park(base(), G.on?.vor); if (G.on) G.on.schutz = 4; rolls = 0; body.classList.remove('woozy'); G.dead = 0; G.landPend = null; plane.root.visible = true; $('fade').classList.remove('on'); sync(); }
function play(on) { input.active = on; body.classList.toggle('play', on); snd.hush(!on); if (on) { zeig(''); G.state = 'play'; last = performance.now(); acc = 0; document.activeElement?.blur(); } }
function start(mode, on) { // on = Runde im Online-Raum
  if (!on) raumWeg(); if (!on && MAP.id !== EIGENE) { sessionStorage.setItem('air.los', mode); return heim(); } rennWeg();
  Object.assign(G, { mode, score: 0, combo: 0, comboT: 0, time: 300, course: -1, next: null, flown: false, hintT: 0, low: 0, lowAcc: 0 });
  rings.forEach((_, i) => resetRings(i)); home(); camera(0, true); hud.hideLanding(); play(true);
}
function pause() { if (G.state !== 'play') return; play(false); G.state = 'pause'; zeig('pause'); funk(1); }
function finish() { if (G.on) netz.sag({ t: 'ziel', wert: G.score }); const neu = G.score > store.get('best' + KEY, 0); if (neu) store.set('best' + KEY, G.score); G.last = { s: G.score, neu }; snd.win(); play(false); G.state = 'over'; home(); zeig(G.on ? 'raum' : 'erg'); }

function pick(el, opts, cur, fn) {
  el.replaceChildren(...opts.map(([id, label, color]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = id === cur ? 'on' : ''; b.setAttribute('aria-pressed', id === cur);
    if (color) { b.style.background = color; b.title = label; b.setAttribute('aria-label', label); } else b.textContent = label;
    b.onclick = () => { fn(id); save(); menu(); }; return b;
  }));
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
// ---------- Seiten ----------
const SEITEN = ['start', 'pause', 'erg', 'rennen', 'online', 'raum', 'hangar', 'karten', 'settings']; let seite = '', halle = null;
function zeig(id) { // '' = keine, wir fliegen
  const war = seite; seite = id; if (war === 'settings') listen(null); for (const s of SEITEN) $(s).hidden = s !== id; body.dataset.seite = id; if (id === 'settings') { tabs(); listen(null); msg(MSG0); } if (id === 'karten') welt = MAP.id === EIGENE ? MAP : MAPS[0];
  if (id === 'hangar') { halle ||= new Halle(renderer); halle.a = 0.5; halle.an = false; halle.stell(plane, fl.S); } else if (war === 'hangar') scene.add(plane.root); menu(); $('menu').scrollTop = 0;
}
const heim = () => { try { sessionStorage.removeItem('air.rennen'); } catch {} location.reload(); }; // zurück auf die eigene Karte
const weg = () => { rennWeg(); if (G.state !== 'menu') { G.state = 'menu'; home(); } };
function geh(id) { // Menüband
  if (netz.d && (id === 'online' || id === 'start')) id = 'raum';
  if (G.state === 'pause' && id !== 'start') return zeig(id);
  if (MAP.id !== EIGENE && (id === 'start' || id === 'karten')) { sessionStorage.setItem('air.offen', id); return heim(); }
  if (MAP.id === EIGENE) { try { sessionStorage.removeItem('air.rennen'); } catch {} } weg(); zeig(id);
}
const zurueck = () => (seite === 'raum' && G.state !== 'pause' ? 0 : G.state === 'pause' ? zeig('pause') : geh('start'));
function menu() {
  const P = G.state === 'pause', C = SPECS[set.plane], X = G.mode === 'rennen', pausiert = P && seite !== 'pause'; $('nav').hidden = P; $('zurueck').hidden = !pausiert; for (const b of $('nav').children) { b.hidden = netz.on && ['start', 'rennen', 'karten'].includes(b.dataset.s); const on = b.dataset.s === seite || (seite === 'raum' && b.dataset.s === 'online'); b.className = on ? 'on' : ''; b.setAttribute('aria-current', on ? 'page' : 'false'); }
  if (seite === 'start' && MAPS.includes(MAP)) {
    const n = Object.keys(stamps).length; $('gname').textContent = C.name; $('gort').textContent = `${base().name}, ${MAP.name}` + (n ? `. ${n} von ${AIRPORTS.length} Landebahnen geschafft` : ''); $('best').textContent = num(store.get('best' + KEY, 0));
    const m = RACES.filter((d) => rekorde[d.id] && medal(d, rekorde[d.id].t)).length; $('torenn').querySelector('small').textContent = m ? `${m} von ${RACES.length} Medaillen` : `${RACES.length} Strecken auf Zeit`;
    for (const [id, b] of [['free', 'karte-' + MAP.id], ['hunt', 'modus-jagd'], ['torenn', 'rennen-stadt'], ['toonl', 'modus-online']]) $(id).firstElementChild.style.backgroundImage = `url(img/${b}.jpg)`;
  }
  if (seite === 'pause') {
    $('pinfo').textContent = X ? `${G.R.d.name}, Ring ${G.R.k} von ${G.R.rs.length}, Zeit ${zeit(G.R.t)}` : `${num(G.score)} Punkte` + (G.mode === 'jagd' ? `, noch ${Math.floor(Math.max(0, G.time) / 60)}:${String(Math.ceil(Math.max(0, G.time)) % 60).padStart(2, '0')}` : ''); if (G.on) $('pinfo').textContent += G.mode === 'frei' ? '. Die anderen fliegen weiter.' : '. Die Uhr läuft weiter!'; $('pmed').hidden = !X; if (X) $('pmed').replaceChildren(...zeiten(G.R.d));
    $('pstr').hidden = !X || !!G.on; $('phang').hidden = X; $('pneu').hidden = G.mode === 'frei' || !!G.on; $('praum').hidden = !G.on; $('pmenu').textContent = G.on ? 'Raum verlassen' : 'Hauptmenü';
  }
  if (seite === 'erg') {
    const R = G.R, m = X ? medal(R.d, R.t) : 0; $('estr').hidden = !X; $('ezeiten').hidden = !X; $('emed').hidden = !m; $('emed').textContent = MED[m]; $('emed').className = 'med m' + m; $('ename').textContent = X ? R.d.name : 'Punktejagd'; $('ezahl').textContent = X ? zeit(R.t) : num(G.last.s);
    $('etext').textContent = X ? (R.neu ? (R.diff ? `Neue Bestzeit, ${Math.abs(R.diff).toFixed(2)} s schneller. ` : 'Deine erste Zeit hier. ') : `${R.diff.toFixed(2)} s hinter deiner Bestzeit. `) + (R.back ? `${R.back} Mal zurückgesetzt.` : 'Ohne einen Fehler!') : G.last.neu ? 'Neuer Rekord!' : `Dein Rekord: ${num(store.get('best' + KEY, 0))}`; if (X) $('ezeiten').replaceChildren(...zeiten(R.d, R.t));
  }
  if (seite === 'online') online(); if (seite === 'raum') raum(); if (seite === 'rennen') rennen(); if (seite === 'hangar') hangar(); if (seite === 'karten') karten(); if (seite !== 'settings') return;
  pick($('tod'), [['zyklus', 'Zyklus'], ...Object.entries(TIMES).map(([k, v]) => [k, v.label])], set.tod, (v) => { set.tod = v; if (TIMES[v]) clock = TIMES[v].h; light(); });
  $('todtext').textContent = set.tod === 'zyklus' ? 'Ein ganzer Tag dauert rund 10 Minuten.' : 'Bleibt immer so.';
  $('wet').replaceChildren(...[['zyklus', { label: 'Zyklus' }], ...Object.entries(WX)].map(([id, w]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.w = id; b.className = id === set.wet ? 'on' : ''; b.setAttribute('aria-pressed', id === set.wet); b.innerHTML = `<svg><use href="#w-${id}"/></svg>`; b.append(w.label); b.onclick = () => { set.wet = id; wx.set(id, true); light(); save(); menu(); }; return b; }));
  $('wettext').textContent = set.wet === 'zyklus' ? 'Das Wetter wechselt von selbst, etwa alle anderthalb Minuten.' : WX[set.wet].text + '. Bleibt immer so.';
  pick($('ctrl'), [['tasten', 'Tasten'], ['maus', 'Maus']], set.ctrl, (v) => { set.ctrl = v; });
  pick($('inv'), [[false, 'Normal'], [true, 'Umgekehrt']], set.invert, (v) => { set.invert = v; });
  $('ctrlrow').style.display = input.touch ? 'none' : '';
}
// ---------- Hangar ----------
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const pics = {}, sil = (id, now) => { const i = el('i', undefined, 'sil'); const put = () => { i.style.backgroundImage = pics[id] ||= `url(${shape(id).c.toDataURL()})`; }; if (drawn(id) || now) put(); else { todo.push(put); if (todo.length === 1) setTimeout(work, 30); } return i; };
const todo = [], work = () => { todo.shift()?.(); if (todo.length) setTimeout(work, 16); }; // Umrisse nacheinander zeichnen, damit der Hangar sofort aufgeht
const dec = (v) => v.toLocaleString('de-CH', { maximumFractionDigits: 1 }), kmh = (v) => num(Math.round((v * 3.6) / 10) * 10) + ' km/h';
function choose(id) {
  if (id === set.plane) return; set.plane = id; save(); ichBin(); const old = plane; board();
  if (G.state === 'pause') { fl.lock = Math.max(fl.lock, 0.5); if (fl.grounded) fl.pos.y += fl.S.gear - old.spec.gear; sync(); camera(0, true); } else home(); menu();
}
const fliegt = () => (G.mode === 'rennen' ? 'f16' : set.plane);
function board() { plane.root.removeFromParent(); plane = craft(fliegt()); plane.livery(set.liv); plane.root.visible = !fl.dead; wear(); seite === 'hangar' ? halle.stell(plane, fl.S) : scene.add(plane.root); }
function wear() { fl.S = plane.spec; input.rollT = (Math.PI * 2) / fl.S.spin; }
function hangar() {
  setTimeout(() => $('planes').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  const id = set.plane, s = SPECS[id], [L, W] = s.real || [s.len, s.span], R = [['basis'], ['privat', 'bomber'], ['kampf']];
  $('planes').replaceChildren(...R.flatMap((ks, i) => [el('h2', ['Basis', 'Privatjets und Bomber', 'Kampfjets'][i]), ...Object.entries(SPECS).filter(([, v]) => ks.includes(v.kind)).map(([k, v]) => { const b = el('button'); b.type = 'button'; b.dataset.p = k; b.className = k === id ? 'on' : ''; b.setAttribute('aria-pressed', k === id); b.append(sil(k), v.name.replace(/^(SF-\d|Pilatus|Gulfstream) /, '')); b.onclick = () => choose(k); return b; })]));
  $('part').textContent = KINDS[s.kind]; $('pname').textContent = s.name; $('hlos').textContent = G.state === 'pause' ? 'Weiterfliegen' : netz.on ? 'Zurück zum Raum' : 'Losfliegen'; $('ptext').textContent = s.text;
  $('pbars').replaceChildren(...bars(s).flatMap(([n, v]) => { const t = el('i'); t.append(el('i')); t.firstChild.style.width = Math.round(v * 100) + '%'; return [el('span', n), t]; }));
  $('pfacts').replaceChildren(...fakten([['Länge', dec(L) + ' m'], ['Spannweite', dec(W) + ' m'], ['Vollgas', kmh(s.boost)], ...(s.real ? [['in echt', num(s.real[2]) + ' km/h']] : [['Reisetempo', kmh(s.cruise)]])]));
  // Grössenvergleich von oben, beide im gleichen Massstab
  const o = id === 'moewe' ? 'f16' : 'moewe', A = shape(o), B = shape(id), c = $('cmp'), w = 732, h = 270, g = c.getContext('2d'), k = Math.min((w - 60) / (A.span + B.span), 180 / Math.max(A.len, B.len)); c.width = w; c.height = h; const gap = (w - (A.span + B.span) * k) / 3;
  let x = gap; g.textAlign = 'center'; g.font = '700 38px Archivo, sans-serif'; for (const [q, n, a] of [[A, SPECS[o].name.replace(/^SF-\d /, ''), 0.45], [B, s.name.replace(/^SF-\d /, ''), 1]]) { const z = k / 10; g.globalAlpha = a; g.drawImage(q.c, x, 108 - (q.c.height * z) / 2, q.c.width * z, q.c.height * z); g.globalAlpha = a < 1 ? 0.75 : 1; g.fillStyle = '#fff'; g.fillText(n, x + (q.span * k) / 2, h - 22); x += q.span * k + gap; }
  $('liv').hidden = !!s.real; $('orig').hidden = !s.real; $('orig').textContent = 'Nur in der Originalfarbe.' + (s.k ? ` Im Flug auf ${Math.round(s.k * 100)} % verkleinert, damit es auf die Bahnen passt.` : '');
  pick($('liv'), Object.entries(LIVERIES).map(([k, v]) => [k, v.label || k, '#' + new THREE.Color(v.a).getHexString()]), set.liv, (v) => { set.liv = v; plane.livery(v); ichBin(); });
}
// ---------- Karte und Heimatflughafen ----------
let welt = MAP;
function karten() {
  const da = welt === MAP, H = welt.airports.find((a) => a.id === set.home?.[welt.id]) || welt.airports[0]; document.querySelector('#karten .bild').style.backgroundImage = `url(img/karte-${welt.id}.jpg)`; $('kname').textContent = welt.name; $('ktext').textContent = `${welt.text}. ${welt.airports.length} Flughäfen.`; $('kstart').textContent = da ? 'Losfliegen' : 'Diese Karte laden';
  $('maps').replaceChildren(...MAPS.map((m) => karte(m.name, m === MAP ? 'Geladen' : `${m.airports.length} Flughäfen`, 'karte-' + m.id, m === welt, () => { welt = m; karten(); })));
  pick($('heimat'), welt.airports.map((a) => [a.id, a.name]), H.id, (id) => { set.home = { ...set.home, [welt.id]: id }; if (da && G.state !== 'pause') home(); });
}
$('kstart').onclick = () => { if (welt === MAP) return start('frei'); store.set('map', welt.id); location.reload(); };
for (const b of $('nav').children) b.onclick = () => geh(b.dataset.s);
for (const [id, f] of Object.entries({ zurueck, tohang: () => geh('hangar'), tokarte: () => geh('karten'), torenn: () => geh('rennen'), free: () => start('frei'), hunt: () => start('jagd'), pweiter: () => play(true), pneu: () => (G.mode === 'rennen' ? rennStart(G.R.d.id) : start(G.mode)), phang: () => zeig('hangar'), pset: () => zeig('settings'), pstr: () => geh2('rennen'), pmenu: () => (G.on ? verlassen() : geh2('start')), enoch: () => (G.mode === 'rennen' ? rennStart(G.R.d.id) : start('jagd')), estr: () => geh('rennen'), emenu: () => geh('start'), rstart: () => rennStart(strecke), hlos: () => (G.state === 'pause' ? play(true) : netz.on ? geh('raum') : start('frei')), toonl: () => geh('online'), praum: () => zeig('raum'), bpause: pause })) $(id).onclick = f;
function geh2(id) { if (G.mode === 'rennen') strecke = G.R.d.id; weg(); geh(id); } // aus der Pause ganz hinaus
// Hangar: mit Maus oder Finger drehen, mit dem Rad näher heran
{ const c = $('c'); let x = 0, y = 0, id = null; c.addEventListener('pointerdown', (e) => { if (seite !== 'hangar') return; id = e.pointerId; x = e.clientX; y = e.clientY; halle.zieht = true; halle.va = 0; c.setPointerCapture(id); body.classList.add('zieht'); });
  c.addEventListener('pointermove', (e) => { if (e.pointerId !== id || seite !== 'hangar') return; halle.dreh(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { id = null; if (halle) halle.zieht = false; body.classList.remove('zieht'); }); c.addEventListener('wheel', (e) => { if (seite === 'hangar') halle.naeher(e.deltaY); }, { passive: true }); }
// Pfeile und Enter auf der Rennen- und der Kartenseite
addEventListener('keydown', (e) => { const L = seite === 'rennen' ? [RACES, RACES.findIndex((r) => r.id === strecke)] : seite === 'karten' ? [MAPS, MAPS.indexOf(welt)] : null, d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!L) return; if (d) { const n = L[0][(L[1] + d + L[0].length) % L[0].length]; e.preventDefault(); if (seite === 'rennen') { strecke = n.id; store.set('strecke', strecke); rennen(); } else { welt = n; karten(); } } else if (e.key === 'Enter' && e.target === body) { e.preventDefault(); $(seite === 'rennen' ? 'rstart' : 'kstart').click(); } });
const tonLabel = () => { const off = set.mute || (!set.music && !set.sfx); $('bsnd').innerHTML = `<svg><use href="#i-${off ? 'off' : 'on'}"/></svg>`; $('bskip').hidden = off || !set.music; };
const radio = (f) => { if (set.mute || !set.music) { set.mute = false; set.music = true; } snd.wake(); snd.apply(); tonLabel(); if (snd.radio) f(snd.radio); settings(); };
const sound = () => { if (!set.music && !set.sfx) { set.music = set.sfx = true; set.mute = false; } else set.mute = !set.mute; save(); snd.wake(); snd.apply(); tonLabel(); settings(); };
// Browser erlauben Ton erst nach dem ersten Klick oder Tastendruck
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!set.mute) snd.wake(); }, true);
$('menu').addEventListener('click', (e) => { if (e.target.closest('button')) snd.click(); });

// ---------- Einstellungen ----------
const MSG0 = 'Klick auf ein Feld und drück dann die neue Taste. Esc ist immer Pause.', VOL = [['music', 'smus', 'vmus'], ['sfx', 'ssfx', 'vsfx']]; let wait = null;
const msg = (t) => { $('bindmsg').textContent = t; };
function settings() {
  for (const [k, s, v] of VOL) { const on = set[k] && !set.mute; $(s).setAttribute('aria-checked', on); $(v).value = Math.round(set[k + 'V'] * 100); $(v).disabled = !on; }
  pick($('stat'), STATIONS.map((s) => [s.id, s.name]), set.station, (id) => radio((r) => r.tune(id))); $('radio').classList.toggle('off', !set.music || set.mute);
  $('gfx').replaceChildren(...Object.entries(LEVELS).map(([id, l]) => { const b = document.createElement('button'), t = document.createElement('b'), d = document.createElement('small'); b.type = 'button'; b.className = id === set.gfx ? 'on' : ''; b.setAttribute('aria-pressed', id === set.gfx); t.textContent = l.label; d.textContent = l.text; b.append(t, d); b.onclick = () => quality(id); return b; }));
  $('bind').hidden = input.touch;
  $('binds').replaceChildren(...ACTIONS.map(([id, label]) => {
    const d = document.createElement('div'), n = document.createElement('span'); n.textContent = label; d.append(n);
    for (const i of [0, 1]) { const b = document.createElement('button'), w = wait?.id === id && wait.i === i, t = keyName(set.keys[id][i], set.seen); b.type = 'button'; b.textContent = w ? 'Taste …' : t || '–'; b.className = w ? 'wait' : ''; b.setAttribute('aria-label', `${label}, Taste ${i + 1}: ${t || 'leer'}`); b.onclick = () => listen(w ? null : { id, i, label }); d.append(b); }
    return d;
  }));
}
function listen(w) {
  wait = w; if (w) msg(`Neue Taste für „${w.label}“ drücken (Esc = abbrechen).`);
  input.capture = w && ((code, key) => {
    if (code === 'Escape') { msg(MSG0); return listen(null); }
    if (!allowed(code)) return msg('Diese Taste braucht der Browser selbst. Nimm bitte eine andere.');
    if (key?.length === 1 && key !== ' ') set.seen[code] = key;
    const o = assign(set.keys, w.id, w.i, code), t = keyName(code, set.seen); save(); snd.click(); menu(); listen(null);
    msg(o ? `${t} war schon bei „${ACTIONS.find((a) => a[0] === o)[1]}“. Die beiden Tasten sind jetzt getauscht.` : `${w.label}: ${t}`);
  }); settings();
}
for (const [k, s, v] of VOL) {
  $(s).onclick = () => { if (set.mute) { set.mute = false; for (const [q] of VOL) set[q] = q === k; } else set[k] = !set[k]; save(); snd.wake(); snd.apply(); tonLabel(); settings(); };
  $(v).oninput = () => { set[k + 'V'] = $(v).value / 100; snd.apply(0.03); }; $(v).onchange = () => { save(); if (k === 'sfx') snd.ring(2); };
}
let tab = 'welt'; const tabs = (t = tab) => { tab = t; for (const b of $('tabs').children) { const on = b.dataset.t === t; b.className = on ? 'on' : ''; b.setAttribute('aria-selected', on); $('t-' + b.dataset.t).hidden = !on; } };
for (const b of $('tabs').children) b.onclick = () => { listen(null); tabs(b.dataset.t); $('menu').scrollTop = 0; };
$('rnext').onclick = () => radio((r) => r.skip(1)); $('rprev').onclick = () => radio((r) => r.skip(-1)); $('bskip').onclick = () => { radio((r) => r.skip(1)); $('bskip').blur(); };
$('breset').onclick = () => { set.keys = defaults(); save(); menu(); listen(null); msg('Alle Tasten sind wieder wie am Anfang.'); };
$('bsnd').onclick = () => { sound(); $('bsnd').blur(); };
input.cb.key = (c) => {
  if (c === 'mute') return sound(); if (c === 'next') return radio((r) => r.skip(1)); if (c === 'tune') return radio((r) => r.tune());
  if (c === 'esc' && seite && seite !== 'pause' && seite !== 'start') return zurueck();
  if (c === 'esc' || c === 'pause') return G.state === 'play' ? pause() : G.state === 'pause' ? play(true) : 0;
  if (G.state !== 'play') return;
  if (c === 'cam') { set.cam = (set.cam + 1) % 3; save(); camera(0, true); hud.feed(['Kamera: weit', 'Kamera: nah', 'Kamera: Cockpit'][set.cam], 'sm'); }
  if (c === 'map') bigMap(!G.big);
  if (c === 'home' && G.mode === 'rennen') return G.on ? G.R.los <= 0 && rennSetz() : rennStart(G.R.d.id);
  if (c === 'home') { home(); camera(0, true); }
};
for (const [id, k] of [['tgas', 'gas'], ['tbrk', 'brake']]) {
  const b = $(id); b.onpointerdown = (e) => { e.preventDefault(); input.tb[k] = true; b.classList.add('on'); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => { input.tb[k] = false; b.classList.remove('on'); };
}
$('troll').onpointerdown = () => { if (!input.spinT && !fl.grounded && !fl.woozy) { input.spinT = input.rollT; input.spinD = input.joy.x < 0 ? -1 : 1; } };
input.cb.joy = (x, y, dx, dy, on) => { const s = $('stick'); if (on) { s.style.left = x + 'px'; s.style.top = y + 'px'; } s.style.opacity = on ? 1 : ''; s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; };
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !input.touch) { input.touch = true; body.classList.add('touch'); if (G.state !== 'play' && G.state !== 'load') menu(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.c?.suspend(); } else if (!set.mute) snd.c?.resume(); });

function hints() {
  const k = (a) => `<kbd>${a}</kbd>`, T = input.touch, M = set.ctrl === 'maus', gas = T ? 'Gas' : k(M ? 'Linksklick' : esc(kn('gas'))), brk = T ? 'Bremse' : k(M ? 'Rechtsklick' : esc(kn('brake'))), dir = set.invert ? 'unten' : 'oben', hoch = T ? `Stick nach ${dir}` : M ? `Maus nach ${dir}` : k(esc(kn(set.invert ? 'down' : 'up')));
  let h = '';
  if (G.mode === 'rennen') h = G.R.los > 0 || G.hintT < 5 ? `Flieg durch jeden Ring. Schneller: ${gas}, enge Kurve: ${brk}` : '';
  else if (fl.dead) h = '';
  else if (fl.far) h = 'Da draussen ist nur Meer. Wir drehen um.';
  else if (fl.grounded) h = G.landPend ? `Bremsen: ${brk} halten` : fl.speed < 1 && G.flown ? `Weiter? Halte ${gas}` : fl.speed < fl.S.lift ? `Halte ${gas} für den Start` : `Jetzt abheben: ${hoch}`;
  else if (G.approach && fl.agl > 2) h = fl.speed > fl.S.brake * 1.57 ? `Landen? ${brk} halten und durch die weissen Tore` : fl.agl < 14 ? 'Kurz vor dem Boden die Nase leicht hochziehen' : '';
  else if (G.flown && G.hintT < 12) h = 'Flieg durch die Ringe, jeder Treffer verlängert die Kombo';
  hud.hint(h);
}
function readouts() {
  hud.dials(fl); hud.sky(clock, wx, fl, sky.T.nite > 0.5 && wx.id === 'klar'); const X = G.mode === 'rennen' && G.R; hud.txt('pts', X ? `${X.k}/${X.rs.length}` : num(G.score)); hud.txt('ptsl', X ? 'Ringe' : 'Punkte'); hud.txt('combo', mult() > 1 ? `×${mult()}` : '');
  hud.txt('mode', G.low > 1.5 ? `Tiefflug +${Math.round(G.lowAcc / 10) * 10}` : '');
  if (X) { $('clock').classList.remove('low'); } else if (G.mode === 'jagd') { const s = Math.max(0, Math.ceil(G.time)); hud.txt('clock', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); $('clock').classList.toggle('low', s < 30); } else hud.txt('clock', ''); if (!X) hud.txt('soll', ''); body.classList.toggle('rennt', !!X);
  const C = $('cbar'); C.hidden = !G.combo; C.firstElementChild.style.transform = `scaleX(${G.combo ? clamp(G.comboT / 14, 0, 1) : 0})`;
}

const FD = 1 / 120; let last = performance.now(), acc = 0, slow = 0.016, frames = 0, mapT = 0, apT = 0;
function fly(dt) {
  if (G.mode === 'rennen') return rennFly(dt);
  input.canSpin = !fl.grounded && !fl.woozy; const inp = input.read(dt), p = fl.pos;
  if (G.on && G.mode === 'jagd') { const los = (G.on.start - netz.jetzt) / 1000, n = Math.ceil(los); if (n !== G.on.tick && n > -1 && n < 4) { G.on.tick = n; hud.los(n || 'Los!'); snd.tick(!n); } if (los > 0) { G.time = 300; sync(); return; } G.time = 300 + los; }
  acc += dt;
  while (acc >= FD) { pPos.copy(p); pQ.copy(fl.q); prev.copy(p); fl.step(FD, inp); if (!fl.dead) ringStep(prev, p); acc -= FD; }
  iPos.lerpVectors(pPos, p, acc / FD); iQ.slerpQuaternions(pQ, fl.q, acc / FD);
  if (G.on && (G.on.schutz -= dt) <= 0 && !fl.dead) { const o = andere.stoss(fl); if (o) { netz.sag({ t: 'bumm', id: o.p.id }); rums(o.p.name); } }
  if (G.combo > 0 && (G.comboT -= dt) <= 0) G.combo = 0;
  if (G.flown) G.hintT += dt;
  // Tiefflug zählt, je länger desto mehr
  if (!fl.grounded && !fl.dead && fl.agl < 13 && fl.n > 55 && !G.approach) {
    G.low += dt; if (G.low > 1.5) G.lowAcc += dt * 40 * mult();
    if (fl.agl < 8 && heightAt(p.x, p.z) < 0 && Math.random() < dt * 60) fx.emit(1, p.x - fl.f.x * 5, 0.4, p.z - fl.f.z * 5, { c: [0xffffff], s: 0.9, v: 4, up: 6, g: 14, l: 0.7, r: 3 });
  } else { if (G.lowAcc > 60 && !fl.dead) { const q = Math.round(G.lowAcc / 10) * 10; G.score += q; hud.feed(`Tiefflug +${q}`); G.comboT = Math.max(G.comboT, 8); } G.low = G.lowAcc = 0; }
  for (const b of props.bal) if (G.t - b.last > 20 && b.m.position.distanceTo(p) < 42) { b.last = G.t; award(200, 'Ballon gegrüsst'); }
  if (p.y < 600 && G.t - (G.vul ?? -99) > 25 && Math.hypot(p.x - VOLCANO.x, p.z - VOLCANO.z) < 170) { G.vul = G.t; award(400, 'In den Vulkan getaucht', 'big'); }
  settleLanding(); rings.forEach((rs, i) => { if (rs.done && G.t - rs.done > 45) resetRings(i); });
  if (fl.dead) { G.dead -= dt; if (G.dead < 0.35) $('fade').classList.add('on'); if (G.dead <= 0) { fl.respawn(); body.classList.remove('woozy'); plane.root.visible = true; sync(); camera(0, true); $('fade').classList.remove('on'); } }
  if (G.mode === 'jagd' && G.time <= 5 && G.time > 0 && Math.ceil(G.time) !== G.tick) { G.tick = Math.ceil(G.time); snd.tick(G.tick === 1); }
  if (G.mode === 'jagd' && !G.on && (G.time -= dt) <= 0 && (!(G.landPend && fl.grounded) || G.time < -8)) finish();
}
const still = { pitch: 0, roll: 0, spin: 0, gas: false, brake: false };
function update(dt) {
  if (G.on) funk(0, dt);
  if (seite === 'hangar') { G.t += dt; halle.update(dt, G.t, plane, fl, still); snd.update(fl, false, false, wx.v); return; }
  G.t += dt; const was = G.state === 'play';
  if (G.state !== 'pause') {
    wx.tick(dt, fl.wx, fl.grounded ? 0 : fl.agl); if ((G.on || set.tod === 'zyklus') && G.mode !== 'rennen') clock = (clock + (dt / 30) * (clock > 21.3 || clock < 4.8 ? 2 : 1)) % 24; // nachts läuft die Uhr doppelt so schnell
    if (wx.new) { wx.new = false; if (was) hud.feed(WX[wx.id].news, 'sm'); }
  }
  if (was) fly(dt); const on = G.state === 'play';
  if (on) camera(dt); else if (G.state !== 'pause') orbit();
  plane.root.position.set(0, 0, 0); plane.update(dt, G.t, fl, on ? input.v : still); plane.root.position.add(iPos); plane.root.quaternion.copy(iQ); plane.root.updateMatrixWorld();
  if (G.state !== 'pause') { props.wind.x = fl.wx.x; props.wind.z = fl.wx.z; props.wind.s = wx.speed; props.update(G.t, cam.position); fx.update(dt, plane, fl, cam); life.update(dt, G.t, fl, plane, sky.T.nite, sky.T.lum, (n, p) => award(p, n));
    storm.update(dt, cam, wx.v, fl.wx, on ? fl.vel : v1.set(0, 0, 0), sky.T.lum, (d) => { snd.thunder(d); if (d < 800) { wx.kick = 1; shake = Math.max(shake, 0.6); } }); shade(dt); }
  if (G.on) andere.update(dt, G.t, netz.jetzt, cam, heightAt, (o) => fx.emit(30, o.pos.x, o.pos.y, o.pos.z, { c: [0xfff6e3, 0xd8d2c4, 0xa9a49b], s: 2.3, v: 10, up: 8, g: 1, l: 1.1, r: 2, grow: 2 }));
  sky.update(G.t, cam, iPos, fl.agl); grass?.update(cam, cam.position.y - heightAt(cam.position.x, cam.position.z), G.port || base()); if (Q.rich) props.soft.update(cam, props.cloud.position.x); terrain.update(cam.position, 1); snd.update(fl, on && input.v.gas, on && input.v.brake, wx.v);
  const dk = on ? smooth(0.08, 1, fl.load) * 0.92 : 0; hud.sight(fl.g > 0 ? dk : 0, fl.g > 0 ? 0 : dk);
  for (const r of ringM) {
    if (r.off) { if (r.hit > 0) { r.hit = Math.max(0, r.hit - dt * 2.6); r.g.scale.setScalar(r.r * (1 + (1 - r.hit) * 0.7)); r.m.opacity = r.m2.opacity = r.hit; if (!r.hit) r.g.visible = false; } continue; }
    const n = r === G.next, w = Math.sin(G.t * 5); r.g.scale.setScalar(n ? r.r * (1 + w * 0.035) : r.r); r.m.opacity = 1; r.m2.opacity = 0.9; r.m.emissiveIntensity = n ? 1 + w * 0.35 : 0.4;
  }
  if (G.mode === 'rennen') for (const r of rennM) { // der nächste Ring leuchtet, die zwei danach sieht man gut, der Rest bleibt blass
    if (r.off) { r.hit = Math.max(0, r.hit - dt * 3); r.g.scale.setScalar(r.r * (1 + (1 - r.hit) * 0.6)); r.m.opacity = r.m2.opacity = r.hit; r.g.visible = r.hit > 0; continue; }
    const q = r.i - G.R.k; r.g.visible = q < 6; r.g.scale.setScalar(r.r * (q ? 1 : 1 + Math.sin(G.t * 6) * 0.03)); r.m.opacity = q < 3 ? 1 : 0.45; r.m2.opacity = q < 3 ? 0.9 : 0.3; r.m.emissiveIntensity = q ? 0.35 : 1.15; if (!r.gold) { const c = q ? 0xff5a2c : 0xffd60a; if (r.c !== c) { r.c = c; r.m.color.set(c); r.m.emissive.set(c); } }
  }
  if (!on) return; const X = G.mode === 'rennen'; if (X) { const t = G.R.t, M = G.R.d.med, m = medal(G.R.d, t); hud.txt('clock', zeit(t)); hud.txt('soll', m ? `${MED[m]} bis ${zeit(M[3 - m])}` : 'Keine Medaille mehr'); if (G.sollM !== m) { G.sollM = m; $('soll').className = 'm' + m; } }
  if ((apT += dt) > 0.1) { apT = 0; if (X) { G.port = null; G.approach = false; hoops.forEach((m) => { m.visible = false; m.material.opacity = 0; }); } else { approach(); pickNext(); } hints(); readouts(); if (G.on) rangliste(); }
  if ((mapT += dt) > 0.08) { mapT = 0; hud.map(fl, X ? [rennM] : rings, G.next, G.big, base(), G.on ? mitflieger() : undefined); }
  if (G.big && (G.bigT -= dt) <= 0) bigMap(false);
  cam.updateMatrixWorld(); if (G.on) andere.schilder(cam, fl.pos, !G.big); const n = G.next, P = G.port, fly2 = !fl.grounded && !fl.dead;
  hud.mark('mark-ring', n && fly2 ? v1.set(n.x, n.y, n.z) : null, v2, cam, '', n ? v1.distanceTo(fl.pos) : 0);
  hud.mark('mark-port', fly2 && P && G.portD < 1500 && G.portD > 380 && G.course < 0 ? v3.set(P.x, P.y + 12, P.z) : null, v2, cam, P?.name, G.portD);
}
// Licht zu Uhrzeit und Wetter. dt = 0: sofort alles neu rechnen
function shade(dt) { const T = sky.day(dt, clock, wx.v, storm?.flash || 0, cam.position.y); props?.soft?.light(T); grass?.light(T, sky.u.sun.value.y); if (props) { props.cloudMat.emissiveIntensity = 0.55 * T.lum * (1 - 0.5 * T.cover); props.smokeLow.material.emissiveIntensity = T.lum; } }
function light() { shade(0); if (props?.soft) props.soft.n = 99; }
// Grafikstufe einschalten (geht sofort, ohne neu zu laden)
function effects() {
  film?.c.dispose(); film = null; if (Q.post) film = new Film(renderer, scene, cam); if (Q.refl) mirror ||= new Mirror(); if (Q.grass) grass ||= new Grass(scene); if (grass && !Q.grass) grass.m.visible = false;
  sky.ru.refl.value = Q.refl ? mirror.rt.texture : null; sky.ru.hasR.value = Q.refl ? 1 : 0; if (Q.refl) sky.ru.rmat.value = mirror.mat; renderer.toneMappingExposure = Q.rich ? 0.94 : 0.92; ratio = Math.min(devicePixelRatio, Q.ratio); frames = 0; slow = 0.016; size(); light();
}
let swap = false;
function quality(id) {
  if (id === set.gfx) return; set.gfx = id; save(); settings(); if (swap) return; swap = true; // ein Bild lang zeigen, was gewählt ist, dann umbauen
  setTimeout(() => { setLevel(set.gfx); sky.quality(); props.quality(); terrain.mode(cam.position); scene.traverse((o) => { if (o.material?.userData?.kind) o.material.needsUpdate = true; }); refine(); board(); effects(); last = performance.now(); swap = false; }, 30);
}
const frei = () => { const b = (i) => $(i).getBoundingClientRect(), l = b('planes'), r = b('spec'), hoch = r.top > innerHeight * 0.4; return hoch ? { l: 0, r: 0, o: b('leiste').bottom, u: innerHeight - Math.min(l.top, r.top) } : { l: l.right, r: innerWidth - r.left, o: b('leiste').bottom, u: 40 }; };
function draw() {
  if (seite === 'hangar') return halle.render(innerWidth, innerHeight, frei());
  if (Q.refl && cam.position.y > 0.3) { mirror.render(renderer, scene, cam, [sky.water, grass.m, ...hoops]); }
  film ? film.render(cam, G.state === 'play' && !fl.grounded ? fl.n : 0) : renderer.render(scene, cam);
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); if (dt <= 0) return; last = now; if (G.hold || swap) return;
  update(dt); draw();
  // Langsamer PC? Auflösung automatisch etwas senken, damit es flüssig bleibt
  slow = slow * 0.96 + dt * 0.04; if (++frames > 180 && slow > 0.0225 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.85); size(); frames = 60; slow = 0.0166; }
}
async function boot() {
  tonLabel(); await loadLayout(); await Promise.race([document.fonts.load('900 40px Archivo'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}); // Schrift wird auch auf Flugzeuge und Wände gemalt
  $('loadbild').style.backgroundImage = `url(img/${RENNEN?.start ? 'rennen-' + RENNEN.start : 'karte-' + (MAPS.includes(MAP) ? MAP.id : 'insel')}.jpg)`; const bar = document.querySelector('#load .lauf i'), tick = (p) => { bar.style.width = p + '%'; return new Promise((r) => setTimeout(r)); };
  if (input.touch) body.classList.add('touch');
  for (let j = 0; j < N; j += 64) { buildRows(j, Math.min(N, j + 64)); await tick((j / N) * 60); }
  hud.buildMap(); await tick(66);
  sky = new Sky(scene, renderer); scene.environmentIntensity = 0.75; light(); await tick(72);
  props = new Props(scene); fl.colliders = props.colliders; await tick(82);
  fx = new Fx(scene); life = new Life(scene, fx, props.towns.herds, (...a) => props.solid(...a)); storm = new Storm(scene); props.quality(); scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) patch(o.material); });
  terrain = new Terrain(scene); plane = craft(set.plane); plane.livery(set.liv); wear(); scene.add(plane.root); makeRings();
  const hg = new THREE.TorusGeometry(13, 0.42, 6, 4).rotateZ(Math.PI / 4).scale(1.35, 0.85, 1);
  hoops = [...Array(6)].map(() => { const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  home(); terrain.update(fl.pos, 1e9); await tick(94); if (!RENNEN?.start) { halle = new Halle(renderer); await tick(97); halle.stell(plane, fl.S); halle.update(0.016, 0, plane, fl, still); halle.render(innerWidth, innerHeight, { l: 0, r: 0, o: 0, u: 0 }); scene.add(plane.root); } // Garage vorbereiten, damit sie sofort aufgeht
  effects(); orbit(); renderer.compile(scene, cam); G.state = 'menu'; andere = new Andere(scene, $('schilder')); zeig('start'); const offen = sessionStorage.getItem('air.offen'); if (offen) { sessionStorage.removeItem('air.offen'); if (SEITEN.includes(offen)) zeig(offen); } const los = sessionStorage.getItem('air.los'); if (los) { sessionStorage.removeItem('air.los'); start(los); } else if (!onlineBeimLaden() && RENNEN) { const id = RENNEN.start; sessionStorage.setItem('air.rennen', JSON.stringify({ map: MAP.id })); id ? rennStart(id) : zeig('rennen'); } body.classList.remove('loading'); last = performance.now(); requestAnimationFrame(loop);
}
// ---------- Online ----------
// Ein Raum mit 5 Ziffern. Der Server schickt bei jeder Änderung den ganzen Stand, hier wird nur gezeigt, was dort steht
let andere, gesagt = 0, vorher = []; const WELTEN = Object.fromEntries(MAPS.map((m) => [m.id, m.name])), MODI = [['frei', 'Zusammen fliegen'], ['jagd', 'Punktejagd'], ['rennen', 'Rennen']];
const wer = (id) => netz.d?.leute.find((p) => p.id === id);
const netz = new Netz({
  stand, pos: (d) => andere.pos(d), weg: rausAus,
  bumm: (d) => { const p = wer(d.id); if (p && G.on && G.state === 'play' && !fl.dead && G.on.schutz <= 0) rums(p.name); },
  stockt: (ja) => { G.netzT = ja ? 'Verbindung weg, ich versuche es wieder …' : ''; if (G.state === 'play') hud.feed(ja ? 'Verbindung weg, ich versuche es wieder' : 'Wieder verbunden', 'sm'); if (seite === 'raum') raum(); },
  ruf: (d) => { const ich = d.id === netz.d?.ich.id, o = andere.ruf(d.id, d.i), p = wer(d.id); if (p && G.on && (ich || o)) hud.feed(`${ich ? 'Du' : p.name}: ${RUFE[d.i]}`, 'sm'); },
});
const ses = { get: () => { try { return JSON.parse(sessionStorage.getItem('air.online')); } catch { return null; } }, set: (v) => { try { v ? sessionStorage.setItem('air.online', JSON.stringify(v)) : sessionStorage.removeItem('air.online'); } catch {} } };
const ichBin = () => netz.on && netz.sag({ t: 'flug', flug: set.plane, farbe: set.liv }), rums = (name) => { G.on.mit = name; fl.crash('stoss'); };
const hash = (c) => history.replaceState(null, '', location.pathname + location.search + (c ? '#' + c : '')), codeVon = () => /^#([1-9]\d{4})$/.exec(location.hash)?.[1];
const omsg = (t, err) => { $('omsg').textContent = t; $('omsg').className = err ? 'err' : ''; }, sperr = (an) => { $('orein').disabled = $('oneu').disabled = an; };
function rein(code, key) { omsg('Verbinde …'); sperr(true); netz.auf(code, { name: set.name || '', flug: set.plane, farbe: set.liv, key }); }
function online() { if (!$('oname').value) $('oname').value = set.name || ''; document.querySelector('#online .bild').style.backgroundImage = 'url(img/modus-online.jpg)'; }
const merkName = () => { set.name = $('oname').value.trim(); save(); }; $('oname').onchange = merkName;
$('ocode').oninput = () => { $('ocode').value = $('ocode').value.replace(/\D/g, ''); };
$('oform').onsubmit = (e) => { e.preventDefault(); const c = $('ocode').value; merkName(); if (!/^[1-9]\d{4}$/.test(c)) { omsg('Der Code hat 5 Ziffern, zum Beispiel 25356.', 1); return $('ocode').focus(); } document.activeElement?.blur(); rein(c); };
$('oneu').onclick = async () => { merkName(); omsg('Raum wird erstellt …'); sperr(true); try { rein(await neuerRaum()); } catch (c) { sperr(false); omsg(GRUND[c] || GRUND[0], 1); } };
// Wir sind nicht mehr im Raum. c = Nummer vom Server, undefined = selbst gegangen
function rausAus(c) {
  const t = c === undefined ? '' : GRUND[c] ?? GRUND[0]; raumLeer(); sperr(false);
  if (MAP.id !== EIGENE) { sessionStorage.setItem('air.offen', 'online'); if (t) sessionStorage.setItem('air.omsg', t); return heim(); }
  try { sessionStorage.removeItem('air.rennen'); } catch {} G.state = 'menu'; zeig('online'); omsg(t, !!t);
}
function raumLeer() { ses.set(null); hash(); vorher = []; gesagt = 0; G.netzT = ''; if (G.on) rundeAus(); }
function verlassen() { netz.zu(true); rausAus(); }
function raumWeg() { if (!netz.on) return; netz.zu(true); raumLeer(); }
function stand(d) {
  const r = d.r, ich = d.ich, dabei = ich.platz >= 0; ses.set({ code: r.code, key: d.key }); if (codeVon() !== r.code) hash(r.code); sperr(false); omsg('');
  if (G.on) { for (const p of d.leute) if (p.id !== ich.id && !vorher.some((q) => q.id === p.id)) hud.feed(`${p.name} ist da`, 'sm'); for (const p of vorher) if (!d.leute.some((q) => q.id === p.id)) hud.feed(`${p.name} ist gegangen`, 'sm'); } vorher = d.leute;
  if (G.on && (!dabei || G.on.runde !== r.runde || r.phase === 'lobby')) rundeAus();
  if (dabei && r.phase !== 'lobby') {
    if (MAP.id !== r.welt) { try { sessionStorage.setItem('air.rennen', JSON.stringify({ map: r.welt })); } catch {} netz.on = false; body.classList.add('loading'); return location.reload(); }
    if (!ich.bereit && gesagt !== r.runde) { gesagt = r.runde; netz.sag({ t: 'bereit', runde: r.runde }); }
    if (r.phase === 'flug' && !G.on && ich.ziel === null) rundeAn(d);
  }
  if (G.on) andere.setze(d.leute, ich.id, r.modus === 'rennen'); if (seite === 'raum') raum(); else if (!G.on && (seite === 'online' || seite === 'start')) zeig('raum'); else if (!G.on) menu();
}
function rundeAn(d) {
  const r = d.r, n = AIRPORTS.length, reihen = Math.ceil((Math.max(...d.leute.map((p) => p.platz)) + 1) / n), platz = d.ich.platz; G.state = 'menu'; body.classList.add('online');
  // Jeder auf einem anderen Flughafen. Gibt es mehr Leute als Flughäfen, steht der Nächste 45 m dahinter
  G.on = { runde: r.runde, modus: r.modus, start: r.start, platz, hafen: AIRPORTS[platz % n], vor: (reihen - 1 - Math.floor(platz / n)) * 45, schutz: 4, funk: 0 };
  if (r.modus === 'rennen') return rennStart(r.strecke, G.on);
  start(r.modus, G.on); wx.set('klar', true); wx.new = false; clock = 9.5; for (let s = Math.min(3000, (netz.jetzt - r.start) / 1000); s > 0; s--) clock = (clock + (1 / 30) * (clock > 21.3 || clock < 4.8 ? 2 : 1)) % 24; light(); // gleiche Tageszeit für alle
  hud.feed(`Du startest: ${G.on.hafen.name}`, 'sm');
}
function rundeAus() {
  const X = G.mode === 'rennen'; andere.leer(); G.on = null; body.classList.remove('online'); $('rufe').hidden = $('rang').hidden = true; play(false); G.state = 'menu';
  if (X) rennWeg(); else { G.mode = 'frei'; wx.set(set.wet, true); wx.new = false; clock = TIMES[set.tod]?.h ?? 9.5; light(); rings.forEach((_, i) => resetRings(i)); } hud.hideLanding(); $('ziele').classList.remove('on'); home(); if (netz.on) zeig('raum');
}
// Wie weit bin ich? Punkte, oder Ringe und der Weg bis zum nächsten
const wert = () => { const R = G.R; if (G.mode === 'jagd') return G.score; if (!R) return 0; const n = R.rs[R.k]; return n ? R.k + 0.99 * (1 - clamp(Math.hypot(n.x - fl.pos.x, n.y - fl.pos.y, n.z - fl.pos.z) / R.d.gap, 0, 1)) : R.k; };
// 10 Mal pro Sekunde sagen, wo ich bin. Steht man still, reichen 2 Mal
function funk(sofort, dt = 0) {
  if (!G.on) return; const P = G.state !== 'play', still = P || (fl.grounded && fl.speed < 1); if (G.mode === 'jagd' && G.state !== 'over' && netz.jetzt > G.on.start + 300e3) return finish();
  if (!sofort && (G.on.funk += dt) < (still ? 0.5 : 0.1)) return; G.on.funk = 0; netz.sag(paket(netz.jetzt, fl, input.v, { pause: P, schutz: G.on.schutz > 0 }, wert()));
}
const mitflieger = () => [...andere.l.values()].filter((o) => !o.neu && !o.tot).map((o) => { v1.set(0, 0, -1).applyQuaternion(o.q); return { x: o.pos.x, z: o.pos.z, h: Math.atan2(v1.x, -v1.z), c: FARBEN[o.p.nr] }; });
function rangliste() {
  const d = netz.d, m = G.on.modus; if (!d) return; const L = d.leute.filter((p) => p.platz >= 0).map((p) => ({ p, w: p.id === d.ich.id ? wert() : andere.l.get(p.id)?.wert || 0 })); if (m === 'rennen') L.sort((a, b) => (a.p.ziel ?? 1e9) - (b.p.ziel ?? 1e9) || b.w - a.w); else if (m === 'jagd') L.sort((a, b) => b.w - a.w);
  const k = L.map(({ p, w }) => `${p.nr}${p.name}${p.weg}${p.ziel}${m === 'frei' ? '' : Math.floor(w)}`).join('|'); $('rang').hidden = false; if (G.on.rk === k) return; G.on.rk = k;
  $('rang').replaceChildren(...L.map(({ p, w }, i) => { const e = el('p', undefined, (p.id === d.ich.id ? 'ich' : '') + (p.weg ? ' fort' : '')), f = el('i'); f.style.background = FARBEN[p.nr]; e.append(el('em', m === 'frei' ? '' : String(i + 1)), f, el('span', p.name), el('b', m === 'frei' ? '' : m === 'jagd' ? num(Math.round(w)) : p.ziel !== null ? zeit(p.ziel / 1000) : String(Math.floor(w)))); return e; }));
}
// Raumseite: links Code und Auswahl, rechts die Leute oder das Ergebnis
function raum() {
  const d = netz.d; if (!d) return; const r = d.r, ich = d.ich, host = ich.id === r.host, L = r.phase === 'lobby', X = r.modus === 'rennen', S = RACES.find((q) => q.id === r.strecke), wo = X ? S.name : WELTEN[r.karte], sag = (o) => netz.sag({ t: 'wahl', ...o });
  document.querySelector('#raum .bild').style.backgroundImage = `url(img/${X ? 'rennen-' + r.strecke : 'karte-' + r.karte}.jpg)`; $('rnr').textContent = r.code; $('rwahl').hidden = !host || !L;
  $('rlos').hidden = !host || r.phase === 'laden'; $('rlos').textContent = L ? (r.erg ? 'Nächste Runde starten' : 'Runde starten') : 'Runde für alle beenden'; $('rlos').classList.toggle('zart', !L); $('rzu').hidden = !host; $('rzu').textContent = r.zu ? 'Raum wieder öffnen' : 'Raum abschliessen';
  if (host && L) {
    const wahl = (id, l, cur, f) => $(id).replaceChildren(...l.map(([v, t]) => { const b = el('button', t, v === cur ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-pressed', v === cur); b.onclick = () => f(v); return b; }));
    wahl('rmod', MODI, r.modus, (modus) => sag({ modus })); $('rkt').textContent = X ? 'Strecke' : 'Karte'; if (X) wahl('rkar', RACES.map((q) => [q.id, q.name]), r.strecke, (strecke) => sag({ strecke })); else wahl('rkar', MAPS.map((m) => [m.id, m.name]), r.karte, (karte) => sag({ karte }));
    wahl('rmax', [2, 3, 4, 5, 6, 7, 8].filter((n) => n >= d.leute.length).map((n) => [n, String(n)]), r.max, (max) => sag({ max }));
  }
  const fehlt = d.leute.filter((p) => p.platz >= 0 && !p.bereit).map((p) => p.name), modus = MODI.find((m) => m[0] === r.modus)[1]; let t = `${modus}, ${wo}.`;
  if (G.netzT) t = G.netzT; else if (L) t = host ? { frei: 'Zusammenstösse sind an, also Abstand halten.', jagd: '5 Minuten, wer holt am meisten? Zusammenstösse sind an.', rennen: 'Alle fliegen den F-16. Die anderen sind Geister, man fliegt hindurch.' }[r.modus] : `${modus}, ${wo}. ${wer(r.host)?.name} startet die Runde.`;
  else if (r.phase === 'laden') t = `Gleich geht es los. Warte auf ${fehlt.join(', ') || 'den Start'} …`; else if (ich.platz < 0) t = 'Das Rennen läuft schon. Bei der nächsten Runde bist du dabei.'; else if (ich.ziel !== null) t = X ? `Im Ziel mit ${zeit(ich.ziel / 1000)}! Warte auf die anderen …` : 'Fertig! Warte auf die anderen …';
  if (L && r.zu && !G.netzT) t += ' Der Raum ist abgeschlossen, niemand kann dazukommen.'; $('rinfo').textContent = t;
  const e = L ? r.erg : null, liste = e?.liste || [], rest = d.leute.filter((p) => !liste.some((q) => q.id === p.id)); $('rtitel').textContent = e ? 'Ergebnis: ' + (e.modus === 'rennen' ? RACES.find((q) => q.id === e.strecke).name : 'Punktejagd') : `Im Raum: ${d.leute.length} von ${r.max}`;
  const zeile = (p, q, platz) => {
    const da = wer(p.id), b = el('div', undefined, 'person' + (p.id === ich.id ? ' ich' : '') + (!da || da.weg ? ' fort' : '')), f = el('i', platz ? String(platz) : ''), s = el('span'); f.style.background = FARBEN[p.nr];
    s.append(el('b', p.name), el('small', [p.id === ich.id && 'Du', p.id === r.host && 'Host', !q && SPECS[X ? 'f16' : p.flug]?.name, da ? da.weg && 'Verbindung weg' : 'gegangen'].filter(Boolean).join(', '))); b.append(f, s);
    const w = q ? (q.wert === null ? 'nicht im Ziel' : e.modus === 'rennen' ? zeit(q.wert / 1000) : num(q.wert)) : p.ziel !== null ? (X ? zeit(p.ziel / 1000) : num(p.ziel)) : ''; if (w) b.append(el('strong', w));
    if (host && p.id !== ich.id && da) { const k = el('button', 'Raus', 'plain'); k.type = 'button'; k.setAttribute('aria-label', `${p.name} aus dem Raum nehmen`); k.onclick = () => netz.sag({ t: 'raus', id: p.id }); b.append(k); } return b;
  };
  $('rleute').replaceChildren(...liste.map((q, i) => zeile(q, q, i + 1)), ...rest.map((p) => zeile(p)));
}
$('rlos').onclick = () => netz.sag({ t: netz.d?.r.phase === 'lobby' ? 'los' : 'stopp' }); $('rzu').onclick = () => netz.sag({ t: 'wahl', zu: !netz.d?.r.zu }); $('rraus').onclick = verlassen;
$('rlink').onclick = async () => { const u = location.origin + location.pathname + '#' + netz.d.r.code, teil = input.touch && navigator.share; let ok = true; try { if (teil) await navigator.share({ title: 'Volaro', text: 'Flieg mit mir in Volaro!', url: u }); else await navigator.clipboard.writeText(u); } catch { ok = false; } $('rlink').textContent = ok ? (teil ? 'Geteilt' : 'Kopiert') : u.replace(/^https?:\/\//, ''); setTimeout(() => { $('rlink').textContent = 'Link kopieren'; }, ok ? 1800 : 8000); };
const rufe = (i) => { netz.sag({ t: 'ruf', i }); $('rufe').hidden = true; document.activeElement?.blur(); };
$('rufe').replaceChildren(...RUFE.map((t, i) => { const b = el('button', t); b.type = 'button'; b.prepend(el('kbd', String(i + 1))); b.onclick = () => rufe(i); return b; })); $('bruf').onclick = () => { $('rufe').hidden = !$('rufe').hidden; $('bruf').blur(); };
addEventListener('keydown', (e) => { const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (n && G.on && G.state === 'play' && !e.repeat && !input.action(e.code)) rufe(n[1] - 1); });
addEventListener('hashchange', () => { const c = codeVon(); if (c && c !== netz.d?.r.code && G.state === 'menu') { if (netz.on) verlassen(); hash(c); $('ocode').value = c; geh('online'); } });
// Nach dem Laden: zurück in den Raum (Kartenwechsel, F5) oder einem Link folgen. true = übernimmt die Startseite
function onlineBeimLaden() {
  const s = ses.get(), c = codeVon(), m = sessionStorage.getItem('air.omsg'); if (m) { sessionStorage.removeItem('air.omsg'); zeig('online'); omsg(m, 1); }
  if (s && (!c || c === s.code)) { zeig('online'); $('ocode').value = s.code; rein(s.code, s.key); return true; }
  if (c) { ses.set(null); $('ocode').value = c; zeig('online'); omsg(`Raum ${c}: Gib dir einen Namen und tritt bei.`); return true; } return false;
}
// Nur auf dem eigenen PC: Zugriff für die automatischen Tests
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.air = { zeig, get halle() { return halle; }, choose, craft, snd, get plane() { return plane; }, G, fl, input, cam, renderer, update, render: draw, quality, Q, start, sync, camera, AIRPORTS, heightAt, set, wx, get storm() { return storm; }, get sky() { return sky; }, get life() { return life; }, time: (h) => { clock = h; light(); }, netz, get andere() { return andere; }, get clock() { return clock; }, rennStart, rennSetz, rennZiel, get rings() { return rings; }, get props() { return props; }, get terrain() { return terrain; }, get ratio() { return ratio; } };
boot().catch((e) => { console.error(e); document.querySelector('#load span').textContent = 'Das hat nicht geklappt. Lade die Seite neu. Falls es bleibt: Der Browser braucht WebGL (Hardwarebeschleunigung an).'; });
