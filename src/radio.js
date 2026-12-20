import { SONGS, STATIONS } from './songs.js';

// Bordradio: spielt die Songs eines Senders nacheinander, der nächste wird schon im Voraus gerechnet.
export class Radio {
  constructor(c, out, set, on) {
    this.c = c; this.set = set; this.on = on; this.buf = new Map(); this.src = null; this.token = 0;
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(out);
  }
  get station() { return STATIONS.find((s) => s.id === this.set.station) || STATIONS[0]; }
  get song() { const l = this.station.songs; return SONGS.find((s) => s.id === l[this.set.track % l.length]); }
  at(d) { const l = this.station.songs; return SONGS.find((s) => s.id === l[(((this.set.track + d) % l.length) + l.length) % l.length]); }
  load(song) {
    if (!this.worker) { this.worker = new Worker(new URL('./studio.js', import.meta.url), { type: 'module' }); this.wait = new Map(); this.worker.onmessage = ({ data }) => { const b = this.c.createBuffer(2, data.L.length, data.rate); b.copyToChannel(data.L, 0); b.copyToChannel(data.R, 1); this.wait.get(data.id)?.(b); this.wait.delete(data.id); }; }
    if (!this.buf.has(song.id)) this.buf.set(song.id, new Promise((ok) => { this.wait.set(song.id, ok); this.worker.postMessage(song.id); })); return this.buf.get(song.id);
  }
  stop(fade = 0.35) { const s = this.src; this.token++; this.src = null; if (!s) return; s.n.onended = null; s.g.gain.cancelScheduledValues(this.c.currentTime); s.g.gain.setTargetAtTime(0, this.c.currentTime, fade / 3); s.n.stop(this.c.currentTime + fade * 2); }
  async play() {
    this.stop(); const my = this.token, song = this.song; this.on(song, this.station, !this.buf.has(song.id));
    const b = await this.load(song); if (my !== this.token) return;
    const n = this.c.createBufferSource(), g = this.c.createGain(); n.buffer = b; g.gain.value = 1; n.connect(g).connect(this.lp); n.start(this.c.currentTime + 0.05); n.onended = () => { if (my === this.token) this.skip(1); }; this.src = { n, g }; this.on(song, this.station, false);
    // nur voriger, dieser und nächster Song bleiben im Speicher
    const keep = [this.at(-1).id, song.id, this.at(1).id]; for (const id of this.buf.keys()) if (!keep.includes(id)) this.buf.delete(id);
    setTimeout(() => { if (my === this.token) this.load(this.at(1)); }, 4000);
  }
  skip(d) { const n = this.station.songs.length; this.set.track = (((this.set.track + d) % n) + n) % n; return this.play(); }
  tune(id) { this.set.station = id || STATIONS[(STATIONS.indexOf(this.station) + 1) % STATIONS.length].id; this.set.track = 0; return this.play(); }
  // im Menü klingt es gedämpft, wie aus dem Cockpit nebenan
  mood(flying) { if (this.fl === flying) return; this.fl = flying; this.lp.frequency.setTargetAtTime(flying ? 18000 : 1900, this.c.currentTime, 0.25); }
}
