// Nur für das Rennen «Megacity»: eine flache Insel voller Hochhäuser. Entlang von weg bleibt eine Schneise frei
import { pfad, glatt } from './pfad.js';
const weg = glatt(pfad([[-2150, 850, 60], [-1650, 780, 58], [-1200, 700, 48], [-830, 430, 44], [-760, 0, 52], [-920, -400, 72], [-700, -780, 66], [-270, -830, 46], [-20, -500, 40], [-90, -80, 46], [-130, 330, 66], [50, 680, 64], [390, 700, 52], [630, 400, 42], [640, 0, 42], [690, -340, 58], [880, -600, 74], [1180, -560, 76], [1310, -270, 64], [1290, 30, 52], [1290, 360, 44], [1530, 660, 44], [2000, 760, 50]]), 20);
export default {
  id: 'neo', name: 'Neon City', text: 'Nur im Rennen', weg, frei: 27, bruecken: [0.2, 0.335, 0.44, 0.56, 0.665, 0.8],
  land: [{ x: 0, z: 0, r: 1850, sx: 1, rand: 120 }], base: [14, 6, 2], ranges: [], wald: -0.6, tau: true,
  desert: false, volcano: null, snow: [1500, 1600], pine: 900, colors: { grass: 0x5f7a52, grass2: 0x4d6a4a, lush: 0x3f5f44 },
  canyons: [], fjords: [], rivers: [], lakes: [], buttes: [],
  airports: [{ id: 'neon', name: 'Neon Airport', x: 0, z: 1480, y: 14, h: 90, len: 560, wid: 32, fall: 120, mult: 1, color: 0x0072fe, big: true }],
  places: [{ kind: 'mega', name: 'Neon City', x: 0, z: 0, r: 1230, h: 0, y: 14 }],
  courses: [], bridge: null, arches: [], lighthouse: null, mills: [], balloons: [], birds: [],
};
