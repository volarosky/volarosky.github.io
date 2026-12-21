// Tastenbelegung: zwei Tasten pro Aktion, frei wählbar
export const ACTIONS = [
  ['up', 'Nose up', ['KeyW', 'ArrowUp']], ['down', 'Nose down', ['KeyS', 'ArrowDown']], ['left', 'Left', ['KeyA', 'ArrowLeft']], ['right', 'Right', ['KeyD', 'ArrowRight']],
  ['gas', 'Throttle', ['ShiftLeft', 'ShiftRight']], ['brake', 'Brake', ['Space', '']], ['rollL', 'Roll left', ['KeyQ', '']], ['rollR', 'Roll right', ['KeyE', '']],
  ['cam', 'Camera', ['KeyC', '']], ['map', 'Map', ['KeyM', 'Tab']], ['home', 'Back to home airport', ['KeyR', '']], ['pause', 'Pause', ['KeyP', '']], ['mute', 'Sound on/off', ['KeyN', '']], ['next', 'Next song', ['KeyX', '']], ['tune', 'Change station', ['KeyV', '']],
];
export const defaults = () => Object.fromEntries(ACTIONS.map(([id, , k]) => [id, [...k]]));
// Gespeicherte Belegung prüfen: fehlt etwas, gilt der Standard
export function clean(k) {
  const ok = (id) => Array.isArray(k?.[id]) && k[id].length === 2 && k[id].every((c) => typeof c === 'string'), used = ACTIONS.flatMap(([id]) => (ok(id) ? k[id] : []));
  return Object.fromEntries(ACTIONS.map(([id, , d]) => [id, ok(id) ? [...k[id]] : d.map((c) => (used.includes(c) ? '' : c))]));
}

const NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Backspace: 'Backspace', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'Page ↑', PageDown: 'Page ↓', NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num .' };
// Buchstaben so zeigen, wie sie auf DIESER Tastatur stehen (Schweiz: Y und Z sind vertauscht)
let layout = null;
export const loadLayout = async () => { try { layout = await navigator.keyboard.getLayoutMap(); } catch {} };
export const keyName = (c, seen) => (!c ? '' : NAMES[c] || (c.startsWith('Numpad') ? c.replace('Numpad', 'Num ') : (layout?.get(c) || seen?.[c] || c.replace(/^Key|^Digit/, '')).toUpperCase()));
// Esc bleibt immer Pause; Strg, Alt, Windows und F-Tasten gehören dem Browser
export const allowed = (c) => !!c && !/^(Escape|Control|Alt|Meta|ContextMenu|F\d|Print|Scroll|Pause|NumLock|CapsLock|Audio|Media|Browser|Launch)/.test(c);
// Taste setzen. Ist sie schon vergeben, tauschen die beiden Plätze.
export function assign(keys, id, slot, code) {
  const old = keys[id][slot]; let other = null; if (old === code) return null;
  for (const [a] of ACTIONS) keys[a].forEach((c, i) => { if (c === code) { keys[a][i] = old; other = a; } });
  keys[id][slot] = code; return other === id ? null : other;
}
