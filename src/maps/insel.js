// Karte 1: die erste Insel. x = Osten, z = Süden, Höhen in Metern über dem Wasser
const canyon = [[4900, -420], [4150, -700], [3500, -700], [3000, -420], [2560, -560], [2150, -820], [1700, -900], [1250, -640], [950, -260], [620, 60], [250, 320]];
const fjord = [[-4600, -2500], [-3700, -2300], [-3050, -1850], [-2350, -1750], [-1800, -1300], [-1250, -950]];
const V = { x: 2150, z: 2150, rim: 230, floor: 395 }, spiral = [];
for (let i = 0; i <= 9; i++) { const t = i / 9, a = -2.4 + t * Math.PI * 2.25, r = 1150 - 560 * t; spiral.push([V.x + Math.cos(a) * r, V.z + Math.sin(a) * r, 190 + 520 * t]); }
spiral.push([V.x - 330, V.z + 260, 735], [V.x - 120, V.z + 95, 640], [V.x + 60, V.z - 50, 545]);
const path = (p, y, g) => p.map(([x, z]) => [x, z, y, g]);
export default {
  id: 'insel', name: 'Big Island', text: 'Volcano, canyon and desert',
  land: [{ x: 0, z: 0, r: 4050, sx: 0.94, rand: 420 }],
  ranges: [{ p: [[-3300, -900], [-2300, -1500], [-1300, -2300], [100, -2700], [1100, -2900]], w: 1250, k: 1 }],
  desert: true, volcano: V, snow: [455, 590], pine: 190,
  canyons: [canyon], fjords: [{ p: fjord, w: 400 }],
  rivers: [[[-250, 650], [-520, 1080], [-420, 1560], [-560, 2150], [-380, 2800], [-600, 3600], [-500, 4600]]],
  // Seen: r = ungefährer Radius, sx < 1 macht sie breiter
  lakes: [
    { name: 'Great Lake', x: 10, z: 400, r: 760, sx: 0.8 }, { name: 'West Lake', x: -2360, z: 1420, r: 520, sx: 0.9 }, { name: 'South Lake', x: 740, z: 2740, r: 450, sx: 0.95 },
    { name: 'Forest Lake', x: -1330, z: 2430, r: 330, sx: 0.85 }, { name: 'Mountain Lake', x: -520, z: -900, r: 360, sx: 0.75 }, { name: 'East Lake', x: 3380, z: 1480, r: 360, sx: 1 },
  ],
  islet: { x: -230, z: 330 },
  // h = Kompass-Richtung der Bahn in Grad. fall = wie weit das flache Stück in die Umgebung ausläuft.
  airports: [
    { id: 'heim', name: 'Home Base', x: -900, z: 1500, y: 34, h: 25, len: 640, wid: 34, fall: 260, mult: 1, color: 0xff6a2b, big: true },
    { id: 'strand', name: 'Beach Strip', x: -2150, z: 2750, y: 9, h: 115, len: 560, wid: 30, fall: 160, mult: 1.2, color: 0x2fb5c9 },
    { id: 'canyon', name: 'Canyon Strip', x: 1650, z: -260, y: 128, h: 80, len: 480, wid: 28, fall: 170, mult: 1.4, color: 0xd9a441, ground: 'sand' },
    { id: 'tafel', name: 'Table Mountain', x: 2750, z: -1750, y: 345, h: 150, len: 440, wid: 28, fall: 95, mult: 1.7, color: 0xb5483a, ground: 'sand' },
    { id: 'insel', name: 'Seagull Cape', x: -4250, z: 300, y: 14, h: 170, len: 420, wid: 26, fall: 120, mult: 1.6, color: 0x3f7fd1 },
    { id: 'gipfel', name: 'Summit Strip', x: -650, z: -2350, y: 600, h: 55, len: 400, wid: 26, fall: 120, mult: 2.2, color: 0xd43f4f, ground: 'fels' },
  ],
  // Orte: Boden wird im Kreis r eben gemacht, die Höhe ergibt sich aus der Umgebung. h = Drehung in Grad
  places: [
    { kind: 'stadt', name: 'Lake City', x: -1330, z: 1010, r: 200, h: 18 }, { kind: 'stadt', name: 'Southport', x: 1640, z: 3330, r: 190, h: -12 },
    { kind: 'dorf', name: 'Beachville', x: -1560, z: 3130, r: 125, h: 25 }, { kind: 'dorf', name: 'Shoreville', x: 620, z: 1330, r: 130, h: -8 }, { kind: 'dorf', name: 'Westville', x: -3500, z: 620, r: 125, h: 70 },
    { kind: 'dorf', name: 'Hillville', x: -1700, z: -370, r: 110, h: 35, style: 'alp' }, { kind: 'dorf', name: 'Northville', x: -2500, z: -2850, r: 105, h: -20, style: 'alp' }, { kind: 'dorf', name: 'Clayton', x: 2520, z: 420, r: 115, h: 12, style: 'lehm' },
    { kind: 'dorf', name: 'Eastville', x: 3600, z: 2250, r: 105, h: 40 },
    { kind: 'hof', x: -2950, z: 2080, r: 135, h: 30 }, { kind: 'hof', x: -1830, z: 2150, r: 135, h: -25 }, { kind: 'hof', x: -2700, z: 560, r: 135, h: 10 }, { kind: 'hof', x: 180, z: 1980, r: 135, h: 50 }, { kind: 'hof', x: 1000, z: 2000, r: 130, h: -35 },
    { kind: 'hof', x: 160, z: 3420, r: 135, h: 5 }, { kind: 'hof', x: -980, z: 3350, r: 130, h: 80 }, { kind: 'hof', x: 900, z: 3620, r: 120, h: 20 }, { kind: 'hof', x: -1250, z: 150, r: 130, h: -15 }, { kind: 'hof', x: -3350, z: 1250, r: 120, h: 0 },
  ],
  // Ring-Strecken. Punkte: [x, z, Höhe]. 'g' = Höhe über Boden/Wasser, sonst absolut.
  courses: [
    { id: 'tal', name: 'Lake Loop', n: 9, r: 21, closed: true, goldAt: 5, pts: [[-780, 900, 70, 'g'], [-520, 260, 75, 'g'], [-60, -150, 70, 'g'], [480, 60, 70, 'g'], [760, 560, 75, 'g'], [480, 1080, 70, 'g'], [-120, 1230, 70, 'g']] },
    { id: 'canyon', name: 'Canyon Sprint', n: 17, r: 17, goldAt: 16, pts: path(canyon.slice(1, 10), 38) },
    { id: 'fjord', name: 'Fjord Flight', n: 10, r: 18, goldAt: 9, pts: path(fjord, 42) },
    { id: 'gipfel', name: 'Mountain Range', n: 9, r: 20, goldAt: 4, wide: true, pts: [[-2900, -700, 70, 'g'], [-2350, -1080, 85, 'g'], [-1850, -2100, 80, 'g'], [-1150, -2900, 80, 'g'], [-150, -3050, 80, 'g'], [700, -2650, 80, 'g'], [1300, -2150, 80, 'g']] },
    { id: 'kueste', name: 'Coast Flight', n: 11, r: 18, goldAt: 8, pts: [[-3900, 1150, 24], [-3650, 1650, 20], [-3450, 2150, 18], [-3150, 2750, 18], [-2650, 3300, 18], [-1900, 3650, 18], [-1150, 4050, 22]] },
    { id: 'vulkan', name: 'Volcano Spiral', n: 13, r: 20, goldAt: 12, steep: true, pts: spiral },
  ],
  bridge: { p: canyon, at: 5 }, arches: [{ x: -3480, z: 2080, ry: 0.5 }], lighthouse: { from: -4700, to: -3000, z: 950 },
  mills: [0, 1, 2, 3, 4, 5].map((k) => [-2050 + k * 130, 480 + (k % 2) * 110]),
  balloons: [[-1500, 2150, 210], [200, 1750, 260], [1250, 900, 330], [-2500, 350, 260], [2400, -1050, 480]],
  birds: [['moewe', 22, -3700, 1350, 45, 210], ['moewe', 26, -600, 3850, 50, 260], ['moewe', 18, 3900, 900, 55, 240], ['moewe', 16, -4300, -1200, 50, 200], ['gans', 17, 100, 600, 110, 520], ['gans', 13, -1900, 1500, 130, 640], ['gans', 15, 900, 2500, 120, 560], ['flamingo', 19, 350, 350, 32, 300], ['kraehe', 18, -2300, -1300, 70, 230], ['kraehe', 14, 800, -2500, 80, 260], ['papagei', 20, -900, 2500, 45, 200], ['papagei', 16, -1250, 900, 50, 190], ['adler', 2, -1700, -2100, 160, 120], ['adler', 2, 2600, -900, 150, 130], ['adler', 2, 1200, 1500, 190, 140]],
};
