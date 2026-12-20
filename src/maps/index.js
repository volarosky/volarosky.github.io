import insel from './insel.js';
import japan from './japan.js';
import western from './western.js';
import neo from './neo.js';
import eis from './eis.js';
// Alle Karten zum Auswählen. Welche gespielt wird, steht im Speicher des Browsers (in den Prüfskripten: MAP=japan)
export const MAPS = [insel, japan, western];
let id; try { id = JSON.parse(localStorage.getItem('air.map')); } catch {}
if (typeof window === 'undefined') id = globalThis.process?.env.MAP;
export const EIGENE = (MAPS.find((m) => m.id === id) || insel).id;
// Ein Rennen darf für die Dauer des Besuchs eine andere Karte laden, auch die zwei, die es nur dort gibt
let renn; try { renn = JSON.parse(sessionStorage.getItem('air.rennen')); } catch {}
export const RENNEN = renn || null;
export const MAP = [...MAPS, neo, eis].find((m) => m.id === (renn?.map ?? id)) || insel;
// Rekord und Stempel gelten je Karte; die erste Karte behält die alten Namen
export const KEY = MAP === insel ? '' : '.' + MAP.id;
