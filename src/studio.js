// Läuft als eigener Hintergrund-Prozess (Worker): rechnet einen Song und schickt ihn fertig zurück.
import { render } from './songs.js';
onmessage = (e) => { const r = render(e.data); postMessage({ id: e.data, ...r }, [r.L.buffer, r.R.buffer]); };
