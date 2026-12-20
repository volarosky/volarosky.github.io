// Nur für das Rennen «Eishöhle»: verschneite Insel, ein Riss im Gletscher, darüber Eis. x, z, Höhe der Höhlenmitte
import { pfad } from './pfad.js';
const weg = pfad([[-3000, 900, 45], [-2500, 780, 48], [-2050, 520, 56], [-1800, 50, 66], [-1480, -350, 82], [-1030, -470, 76], [-700, -150, 60], [-520, 300, 58], [-150, 580, 66], [280, 480, 80], [520, 90, 92], [700, -330, 80], [1080, -560, 62], [1480, -380, 55], [1680, 40, 57], [2050, 380, 62], [2550, 520, 52], [3000, 620, 45]]);
export default {
  id: 'eis', name: 'Gletscher', text: 'Nur im Rennen', eis: true, weg,
  hoehle: { p: weg, R: 29, seg: [[0.155, 0.455], [0.535, 0.83]] },
  land: [{ x: 0, z: 0, r: 2450, sx: 0.95, rand: 260 }], base: [196, 26, 8], ranges: [{ p: [[-1200, 1500], [300, 1750], [1300, 1400]], w: 800, k: 0.8 }, { p: [[-900, -1500], [700, -1700]], w: 800, k: 0.9 }], wald: -0.6, tau: true,
  schluchten: [{ name: 'Gletscherspalte', w: 50, W: 42, f: 5, p: weg }],
  desert: false, volcano: null, snow: [-60, -40, 0.42, 0.66], pine: -1, colors: { sand: 0xeaf4fa, bed: 0x7fb2c8, rock: 0x8fb9d0, rock2: 0x5f93b5, grass: 0xf2f8fc, grass2: 0xe6f1f8, lush: 0xdcebf5, alp: 0xf2f8fc },
  canyons: [], fjords: [], rivers: [], lakes: [], buttes: [],
  airports: [{ id: 'polar', name: 'Polarstation', x: -100, z: 1150, y: 200, h: 80, len: 520, wid: 30, fall: 200, mult: 1, color: 0x2fb5c9, big: true }],
  places: [], courses: [], bridge: null, arches: [], lighthouse: null, mills: [], balloons: [], sail: 1, birds: [['moewe', 14, -2800, 1200, 60, 200], ['moewe', 14, 2800, 900, 60, 200]],
};
