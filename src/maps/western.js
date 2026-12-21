// Karte 3: Wilder Westen. Im Westen ein hohes Plateau mit sechs tiefen Canyons, im Osten Prärie mit Cowboy-Städten
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// Punkte zu einer weichen Kurve mit festen Abständen machen
export const kurve = (P, step = 30) => { const g = (k) => P[Math.max(0, Math.min(P.length - 1, k))], out = [P[0]]; let acc = 0, last = P[0]; for (let i = 0; i < P.length - 1; i++) for (let k = 1; k <= 60; k++) { const q = [0, 1].map((e) => cr(g(i - 1)[e], g(i)[e], g(i + 1)[e], g(i + 2)[e], k / 60)); acc += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; if (acc >= step) { acc = 0; out.push(q); } } return out; };
// w = halbe Breite am Boden, W = Breite der Wand, f = Höhe des Bodens
const C = {
  rio: { name: 'Rio Grande Canyon', w: 72, W: 105, f: -7, p: kurve([[-4900, -900], [-3950, -700], [-3200, -1050], [-2500, -750], [-1900, -250], [-1200, -380], [-600, 100], [100, 50], [750, 330]]) },
  pass: { name: 'Cowboy Pass', w: 48, W: 85, f: 20, p: kurve([[950, -1620], [300, -1380], [-150, -1680], [-620, -1300], [-480, -800], [-950, -600], [-1200, -380]]) },
  schlange: { name: 'Rattlesnake Canyon', w: 36, W: 70, f: 16, p: kurve([[-2500, -750], [-2680, -1250], [-2260, -1580], [-2620, -1980], [-2180, -2300], [-2480, -2750], [-2020, -3080], [-1500, -2850], [-1050, -3200], [-900, -3900]]) },
  geister: { name: 'Ghost Canyon', w: 32, W: 64, f: 18, p: kurve([[-3200, -1050], [-3560, -1520], [-3240, -1980], [-3600, -2420], [-3200, -2800], [-3000, -3500]]) },
  nadel: { name: 'Needle’s Eye', w: 22, W: 52, f: 14, p: kurve([[-1900, -250], [-2080, 220], [-1720, 560], [-2020, 930], [-1600, 1200], [-1880, 1600], [-1420, 1850], [-1300, 2500]]) },
  teufel: { name: 'Devil’s Throat', w: 17, W: 46, f: 14, p: kurve([[-600, 100], [-860, 480], [-500, 740], [-800, 1060], [-430, 1330], [-640, 1700], [-310, 2010], [-150, 2550]]) },
};
const ringe = (id, n, r, y, von = 0, bis = 1) => { const p = C[id].p, a = Math.round((p.length - 1) * von), b = Math.round((p.length - 1) * bis); return { id, name: C[id].name, n, r, goldAt: n - 1, pts: p.slice(a, b + 1).map(([x, z]) => [x, z, Math.max(0, C[id].f) + y]) }; };
export default {
  id: 'western', name: 'Wild West', text: 'Deep canyons and prairie',
  land: [{ x: 0, z: -150, r: 4650, sx: 0.96, rand: 300 }], base: [44, 30, 8],
  western: { rand: 520, sued: 2250, hoch: 232 }, schluchten: Object.values(C), dry: [150, 1250], wald: -0.17, tau: true,
  colors: { grass: 0xd2b060, grass2: 0xb89a4c, lush: 0x96994a, alp: 0xcdae5e, bed: 0xa8a070 },
  buttes: [[-3300, 2650, 190, 260], [-2750, 3350, 130, 210], [-1650, 3050, 150, 240], [-900, 3450, 110, 190], [-2050, 3750, 100, 170], [-3800, 2000, 140, 230], [380, 3520, 100, 170], [900, 3300, 90, 130], [1500, -2900, 170, 210], [2300, -3250, 110, 150], [900, -3500, 130, 190]],
  ranges: [], desert: true, volcano: null, snow: [1500, 1600], pine: 900,
  canyons: [], fjords: [], rivers: [[[700, 320], [1150, 60], [1500, -260], [2100, -330], [2650, -60], [3300, -160], [3900, 80], [4900, -60]]],
  lakes: [{ name: 'Buffalo Lake', x: 2750, z: 1080, r: 300, sx: 0.8 }, { name: 'Oasis', x: -2350, z: 3020, r: 150, sx: 1 }],
  airports: [
    { id: 'dusty', name: 'Dusty Creek', x: 1500, z: 800, y: 46, h: 12, len: 640, wid: 34, fall: 240, mult: 1, color: 0xff6a2b, big: true },
    { id: 'longhorn', name: 'Longhorn', x: 2950, z: -1450, y: 52, h: 200, len: 560, wid: 30, fall: 190, mult: 1.2, color: 0xb5483a },
    { id: 'silver', name: 'Silver City', x: 1750, z: -1900, y: 50, h: 195, len: 540, wid: 30, fall: 180, mult: 1.2, color: 0x8f9ca6 },
    { id: 'kueste', name: 'Coyote Bay', x: 3600, z: 1750, y: 22, h: 330, len: 480, wid: 28, fall: 160, mult: 1.4, color: 0x2fb5c9 },
    { id: 'kaktus', name: 'Cactus Field', x: -1900, z: 2650, y: 40, h: 85, len: 520, wid: 28, fall: 170, mult: 1.4, color: 0x22b573, ground: 'sand' },
    { id: 'adler', name: 'Eagle Cliff', x: -1120, z: -1400, y: 238, h: 8, len: 460, wid: 28, fall: 130, mult: 1.6, color: 0xfacc15, ground: 'sand' },
    { id: 'geier', name: 'Vulture’s Nest', x: -3300, z: 500, y: 240, h: 60, len: 440, wid: 26, fall: 120, mult: 1.7, color: 0xd43f4f, ground: 'sand' },
    { id: 'mesa', name: 'High Mesa', x: -1650, z: -3500, y: 300, h: 95, len: 400, wid: 26, fall: 90, mult: 2, color: 0x8b5cf6, ground: 'sand' },
  ],
  places: [
    { kind: 'dorf', name: 'Dusty Creek', x: 1620, z: 1480, r: 165, h: 8, style: 'western' }, { kind: 'dorf', name: 'Silver City', x: 1480, z: -1330, r: 150, h: -15, style: 'western' }, { kind: 'dorf', name: 'Last Chance', x: 3500, z: 800, r: 125, h: 35, style: 'western' },
    { kind: 'dorf', name: 'Rattlesnake', x: -430, z: 3130, r: 120, h: 10, style: 'western' }, { kind: 'dorf', name: 'Eagle Rock', x: -420, z: -2420, r: 120, h: 12, style: 'western' },
    { kind: 'hof', x: 2250, z: 620, r: 135, h: 25 }, { kind: 'hof', x: 2250, z: 1900, r: 135, h: -20 }, { kind: 'hof', x: 3350, z: -620, r: 130, h: 10 }, { kind: 'hof', x: 2180, z: -860, r: 135, h: 40 }, { kind: 'hof', x: 2500, z: -2350, r: 130, h: -30 }, { kind: 'hof', x: 1250, z: 2350, r: 130, h: 5 }, { kind: 'hof', x: 2050, z: 2850, r: 130, h: 60 }, { kind: 'hof', x: 3050, z: 2300, r: 120, h: 15 },
  ],
  roads: [
    { w: 7, p: ['Silver City+', [1850, -1080], [1830, -600], [1780, -150], [1950, 250], [1900, 600], 'dusty@'] }, { w: 7, p: ['dusty@', [1680, 1130], [1500, 1280], 'Dusty Creek-'] }, { w: 7, p: ['Dusty Creek+', [2100, 1500], [2550, 1420], [3100, 1250], 'Last Chance-'] }, { w: 7, p: ['Last Chance+', [3700, 1000], [3480, 1380], 'kueste@'] },
    { w: 7, p: ['Dusty Creek-', [1200, 1850], [950, 2500], [500, 2850], [60, 3000], 'Rattlesnake+'] }, { w: 7, p: ['Rattlesnake-', [-800, 2950], [-1250, 2780], 'kaktus@'] }, { w: 7, p: ['Silver City-', [1250, -1600], 'silver@'] }, { w: 7, p: ['Silver City+', [2150, -1350], [2600, -1500], 'longhorn@'] },
    { w: 4.4, rail: true, p: [[-300, -2080], [-900, -2180], [-1650, -2150], [-1900, -1500], [-1700, -850], [-1480, -50], [-1150, 560], [-420, 420], [-60, -300], [-60, -1000], [60, -1900], [-300, -2080]] },
  ],
  courses: [ringe('rio', 24, 22, 42, 0.03, 0.97), ringe('pass', 15, 19, 34, 0.04, 0.96), ringe('schlange', 30, 17, 34, 0.04, 0.86), ringe('geister', 16, 16, 34, 0.04, 0.88), ringe('nadel', 32, 14, 32, 0.05, 0.9), ringe('teufel', 34, 13, 32, 0.05, 0.9),
    { id: 'praerie', name: 'Prairie Ride', n: 14, r: 21, closed: true, goldAt: 7, pts: [[1200, 500, 45, 'g'], [1750, -300, 45, 'g'], [2500, -700, 45, 'g'], [3300, -300, 45, 'g'], [3200, 700, 45, 'g'], [2600, 1600, 45, 'g'], [1800, 2100, 45, 'g'], [1050, 1500, 45, 'g']] }],
  bridge: null, arches: [{ x: 700, z: 1250, ry: 0.3, land: true, s: 1.25 }, { x: -1300, z: 2950, ry: 1.1, land: true, s: 1.4 }, { x: 1250, z: -2500, ry: -0.5, land: true, s: 1.2 }], lighthouse: null,
  mills: [], balloons: [[1300, 1500, 240], [2500, 400, 280], [-1000, 900, 400], [-2900, 2500, 260], [2100, -1500, 260]],
  pumpen: [[1150, 1250], [1090, 1330], [1210, 1370], [2750, -900], [2830, -960], [2700, -1010], [750, 2300], [820, 2380], [-1150, 2450], [-1080, 2530]],
  herden: [[1850, 1150, 210, 15], [2650, 150, 230, 16], [1250, -700, 190, 13], [2900, -2000, 220, 14], [2650, 2050, 200, 14], [950, 1850, 190, 12], [3500, 250, 170, 11], [-1450, 2350, 170, 10]],
  birds: [['adler', 2, -1900, -250, 150, 160], ['adler', 2, -2500, -1900, 140, 150], ['adler', 2, -700, 900, 150, 150], ['adler', 2, -3400, -1800, 140, 140], ['adler', 2, -2800, 3000, 170, 180], ['kraehe', 18, 1600, 1500, 60, 220], ['kraehe', 14, 1500, -1350, 60, 200], ['kraehe', 12, -400, -2400, 60, 180], ['gans', 15, 2750, 1080, 90, 420], ['gans', 13, 2200, -300, 90, 480], ['moewe', 18, 4400, 600, 45, 220], ['moewe', 16, 3900, 2400, 45, 220]],
};
