// Karte 2: Japan. Ein grosser Schneevulkan, Kirschblüten, Ahornwälder, Hochhaus-Städte, kleine Dörfer, viel Leben auf dem Meer
const F = { x: -100, z: -500, h: 1120, r: 2200 }, spiral = [];
for (let i = 0; i <= 10; i++) { const t = i / 10, a = 1.7 + t * Math.PI * 2.3, r = 1500 - 1130 * t; spiral.push([F.x + Math.cos(a) * r, F.z + Math.sin(a) * r, 300 + 800 * t]); }
spiral.push([F.x - 60, F.z - 190, 1230], [F.x, F.z + 10, 1215]);
const kreis = (x, z, r, n, y) => [...Array(n)].map((_, i) => [x + Math.cos((i / n) * 6.283) * r, z + Math.sin((i / n) * 6.283) * r, y, 'g']);
export default {
  id: 'japan', name: 'Sakura Isles', text: 'Cherry blossoms and big cities',
  land: [
    { x: -100, z: -300, r: 1950, sx: 0.95 }, { x: -1900, z: 950, r: 1250, sx: 0.9 }, { x: -2950, z: 1950, r: 900, sx: 1 }, { x: 1500, z: -1150, r: 1300, sx: 1 }, { x: 2600, z: -2150, r: 1150, sx: 1 }, { x: 1450, z: 950, r: 1050, sx: 1 },
    { x: 400, z: 3050, r: 680, sx: 0.8 }, { x: 3350, z: 1350, r: 720, sx: 1 }, { x: -2950, z: -1700, r: 850, sx: 1 }, { x: -700, z: -3500, r: 640, sx: 0.75 }, { x: 2500, z: 3150, r: 420, sx: 1 },
  ],
  base: [30, 40, 10], fuji: F, blossom: true, wald: 0.07,
  ranges: [{ p: [[1100, -1750], [1900, -2450], [2500, -2850]], w: 750, k: 0.45 }, { p: [[-2500, 600], [-2150, 1750]], w: 600, k: 0.14 }, { p: [[-3250, -1950], [-2850, -2150]], w: 600, k: 0.35 }, { p: [[3650, 1150], [3550, 1600]], w: 450, k: 0.2 }],
  desert: false, volcano: null, snow: [530, 690, 0.3, 0.55], pine: 260,
  canyons: [], fjords: [], rivers: [[[800, 560], [640, 900], [520, 1350], [420, 1900], [300, 2300]]],
  lakes: [{ name: 'Mirror Lake', x: 900, z: 300, r: 330, sx: 0.85 }, { name: 'Crane Lake', x: -1330, z: 60, r: 320, sx: 0.9 }, { name: 'North Lake', x: 380, z: -1780, r: 290, sx: 0.8 }],
  airports: [
    { id: 'hikari', name: 'Hikari', x: -1350, z: 1420, y: 20, h: 310, len: 640, wid: 34, fall: 220, mult: 1, color: 0x0072fe, big: true },
    { id: 'sakura', name: 'Sakura Field', x: 1750, z: 820, y: 34, h: 25, len: 540, wid: 30, fall: 170, mult: 1.2, color: 0xff8fb8 },
    { id: 'umikaze', name: 'Umikaze', x: 1600, z: -1180, y: 62, h: 320, len: 560, wid: 30, fall: 180, mult: 1.2, color: 0x22b573 },
    { id: 'momiji', name: 'Momiji Bay', x: -2950, z: 2150, y: 18, h: 280, len: 480, wid: 28, fall: 150, mult: 1.4, color: 0xe5532d },
    { id: 'torii', name: 'Torii Island', x: 380, z: 3080, y: 14, h: 255, len: 440, wid: 26, fall: 130, mult: 1.5, color: 0xd43f2f },
    { id: 'tsuru', name: 'Tsuru Island', x: 3200, z: 1300, y: 22, h: 5, len: 440, wid: 26, fall: 130, mult: 1.5, color: 0xfacc15 },
    { id: 'kita', name: 'Kitakaze', x: -2750, z: -1500, y: 24, h: 150, len: 460, wid: 28, fall: 140, mult: 1.5, color: 0x2fb5c9 },
    { id: 'yuki', name: 'Yuki Reef', x: -700, z: -3480, y: 12, h: 85, len: 420, wid: 26, fall: 120, mult: 1.6, color: 0x8b5cf6 },
    { id: 'kumo', name: 'Kumo Terrace', x: -930, z: -930, y: 450, h: 207, len: 400, wid: 26, fall: 110, mult: 2.2, color: 0xb5483a, ground: 'fels' },
  ],
  places: [
    { kind: 'metro', name: 'Hikari City', x: -300, z: 1230, r: 310, h: 8, y: 30 }, { kind: 'metro', name: 'Umikaze City', x: 2480, z: -1650, r: 240, h: -25 },
    { kind: 'dorf', name: 'Sakura-mura', x: 1180, z: 1250, r: 125, h: 15, style: 'japan' }, { kind: 'dorf', name: 'Kawabe', x: -1750, z: 560, r: 120, h: -25, style: 'japan' }, { kind: 'dorf', name: 'Momiji', x: -2480, z: 1530, r: 115, h: 40, y: 64, style: 'japan' },
    { kind: 'dorf', name: 'Takemura', x: 1680, z: -230, r: 115, h: 70, y: 60, style: 'japan' }, { kind: 'dorf', name: 'Hanamachi', x: 2020, z: 1330, r: 105, h: 5, style: 'japan' }, { kind: 'dorf', name: 'Tsurumi', x: 3080, z: 1800, r: 95, h: 40, style: 'japan' },
    { kind: 'dorf', name: 'Kitamura', x: -3080, z: -1180, r: 100, h: 30, style: 'japan' }, { kind: 'dorf', name: 'Shimaura', x: 60, z: 2820, r: 95, h: -10, style: 'japan' }, { kind: 'dorf', name: 'Yukimura', x: -330, z: -2000, r: 100, h: 0, y: 70, style: 'japan' },
    { kind: 'hof', x: -2000, z: 1080, r: 130, h: 20, style: 'japan' }, { kind: 'hof', x: -960, z: 720, r: 120, h: -15, style: 'japan' }, { kind: 'hof', x: 1340, z: 560, r: 120, h: 35, style: 'japan' }, { kind: 'hof', x: 1970, z: -520, r: 115, h: 50, style: 'japan' }, { kind: 'hof', x: -3350, z: 1700, r: 110, h: 10, style: 'japan' }, { kind: 'hof', x: 3050, z: -2150, r: 120, h: -20, style: 'japan' },
  ],
  // Strassen und Waldwege. "Name+" / "Name-" = Ende der Hauptstrasse eines Ortes, "id@" = Flughafen, Zahlen = Punkte
  roads: [
    { w: 8, p: ['Momiji+', [-2180, 1170], [-2080, 880], 'Kawabe-'] }, { w: 8, p: ['Kawabe+', [-1400, 720], [-1150, 900], [-850, 1060], 'Hikari City-'] }, { w: 8, p: ['hikari@', [-1080, 1150], [-850, 1060]] },
    { w: 8, p: ['Hikari City+', [250, 1180], [600, 1230], 'Sakura-mura-'] }, { w: 8, p: ['Sakura-mura+', [1500, 1260], [1750, 1370], 'Hanamachi-'] }, { w: 8, p: ['sakura@', [1960, 1000], [2180, 1180], 'Hanamachi+'] },
    { w: 8, p: ['Hanamachi+', [2400, 1420], [2750, 1560], [2900, 1720], 'Tsurumi-'] }, { w: 8, p: ['Sakura-mura+', [1480, 1050], [1480, 700], [1560, 350], [1620, 50], 'Takemura-'] },
    { w: 8, p: ['Takemura+', [1760, -480], [2060, -780], [2160, -1250], 'Umikaze City-'] }, { w: 8, p: ['umikaze@', [1960, -1130], [2160, -1250]] }, { w: 6, p: ['Momiji-', [-2720, 1720], 'momiji@'] }, { w: 6, p: ['torii@', [250, 2900], 'Shimaura+'] }, { w: 6, p: ['kita@', [-2850, -1250], 'Kitamura+'] },
    { w: 3.6, weg: true, p: [[-1150, 900], [-1060, 450], [-900, 200], [-960, -150], [-1180, -420], [-1240, -800], 'kumo@'] }, { w: 3.6, weg: true, p: [[-900, 200], [-560, 420], [-150, 520], [250, 380], [520, 60], [800, -120], [1080, -110], [1350, -80], 'Takemura-'] },
    { w: 3.6, weg: true, p: [[-150, 520], [-260, 300], [-40, 180], [-230, 60], [0, -50], [-190, -140], [-30, -230]] }, { w: 3.6, weg: true, p: ['Yukimura+', [-100, -1760], [60, -1480], [420, -1320], [800, -1060], [1150, -850], [1350, -450], [1350, -80]] },
    { w: 3.6, weg: true, p: [[-1240, -800], [-1150, -1300], [-800, -1700], 'Yukimura-'] }, { w: 3.6, weg: true, p: ['Kawabe-', [-2150, 300], [-2350, 700], [-2080, 880]] },
  ],
  courses: [
    { id: 'fuji', name: 'Around the Summit', n: 15, r: 22, goldAt: 14, steep: true, pts: spiral },
    { id: 'stadt', name: 'Skyline Loop', n: 10, r: 20, closed: true, goldAt: 5, pts: kreis(-300, 1230, 430, 8, 95) },
    { id: 'torii', name: 'Torii Flight', n: 12, r: 20, goldAt: 11, pts: [[-1500, 2500, 24], [-800, 2350, 24], [-250, 2150, 24], [-650, 2850, 24], [-500, 3450, 24], [100, 3850, 24], [900, 3900, 24], [1400, 3450, 24], [1450, 2900, 24]] },
    { id: 'kueste', name: 'Bamboo Coast', n: 13, r: 20, goldAt: 9, pts: [[3000, -700, 24], [2850, -250, 24], [2700, 250, 24], [2780, 750, 26], [2620, 1250, 60], [2600, 1900, 26], [3000, 2400, 24], [3700, 2450, 24], [4300, 1900, 24], [4350, 1200, 24]] },
    { id: 'blueten', name: 'Blossom Trail', n: 10, r: 20, goldAt: 9, pts: [[-1250, -350, 85, 'g'], [-1300, 80, 75, 'g'], [-1350, 600, 75, 'g'], [-1850, 850, 75, 'g'], [-2300, 1150, 80, 'g'], [-2650, 1700, 75, 'g'], [-3000, 2250, 75, 'g'], [-2900, 2900, 60, 'g']] },
  ],
  bridge: null, arches: [{ x: 1750, z: 2500, ry: 0.4 }], lighthouse: { from: -4000, to: -2000, z: 2350 },
  torii: [{ x: -250, z: 2240, h: 0, s: 1 }, { x: 1500, z: 3120, h: 80, s: 0.8 }, { x: -2050, z: -1250, h: 70, s: 0.9 }],
  mills: [], balloons: [[-900, 1750, 240], [800, 950, 260], [1700, 250, 320], [-1900, 200, 260], [2000, -1400, 330]], sail: 70,
  // Schiffsrouten: geschlossene Runden auf dem Meer
  ships: [[[-700, 2250], [-1500, 2900], [-900, 3900], [400, 4200], [1500, 3700], [1600, 2500], [700, 2100]], [[2850, 350], [3000, -500], [4000, -900], [4550, 300], [4500, 1900], [3700, 2600], [2800, 2500], [2450, 2250], [2900, 2350], [4100, 2250], [4300, 600], [3400, 250]], [[-2050, -900], [-1900, -2000], [-1700, -3000], [-2600, -3200], [-4100, -2400], [-4150, -900], [-3000, -450]]],
  birds: [['kranich', 14, -1300, 60, 60, 300], ['kranich', 12, 900, 300, 60, 280], ['kranich', 12, 1300, 700, 90, 380], ['kranich', 11, -2100, 1100, 90, 360], ['moewe', 26, -300, 2000, 45, 260], ['moewe', 24, 1000, 2500, 45, 260], ['moewe', 22, 2800, 900, 45, 240], ['moewe', 22, -2100, -600, 45, 260], ['moewe', 18, 2900, -900, 45, 220], ['moewe', 16, 300, 3600, 45, 240], ['moewe', 16, -2100, 2400, 45, 220], ['gans', 15, 0, 900, 190, 620], ['papagei', 16, 1500, 1500, 45, 180], ['kraehe', 16, -2500, 1500, 60, 220], ['adler', 2, -100, -500, 160, 480], ['adler', 2, 2200, -2600, 160, 140]],
};
