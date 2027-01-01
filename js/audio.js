// Music and sound effects, synthesised with Web Audio: no files to download and no licences to track.
// Browsers only allow sound after a tap or key, so nothing starts until unlock() runs from one.
(() => {
const KEY = 'lacarrera.audio', def = { music: 45, sfx: 70, track: 'orbita', on: true };
let P; try { P = Object.assign({}, def, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { P = { ...def }; }
let ducked = false, aside = false, hushed = false, ac = null, out, mus, fx, echo, timer = 0, step = 0, next = 0, noise, room = '';   // aside: the jukebox is playing, so this music waits; hushed: something else has its own (aliensound.js)
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* private mode: settings last for this visit */ } };
const hz = n => 440 * 2 ** ((n - 69) / 12);

// chords as MIDI notes; one bar each. bpm counts quarter notes, the sequencer runs in eighths.
const TRACKS = {
  orbita: { name: 'Órbita', bpm: 66, chords: [[45, 57, 60, 64, 67], [41, 53, 57, 60, 64], [48, 55, 60, 64, 67], [43, 55, 59, 62, 69]], arp: [0, 2, 3, 4, 3, 2, 4, 1], drums: 0, wave: 'triangle' },
  noche: { name: 'Turno de noche', bpm: 78, chords: [[38, 53, 57, 60, 64], [43, 53, 59, 62, 65], [36, 52, 55, 59, 62], [45, 52, 55, 60, 64]], arp: [3, -1, 2, -1, 4, 1, -1, 2], drums: 1, wave: 'sine' },
  marea: { name: 'Marea', bpm: 92, chords: [[40, 52, 55, 59, 64], [36, 52, 55, 60, 64], [43, 50, 55, 59, 62], [38, 54, 57, 62, 66]], arp: [0, 2, 4, 2, 3, 2, 4, 3], drums: 2, wave: 'square' },
};

function boot() {
  if (ac) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ac = new AC(); const comp = out = ac.createDynamicsCompressor(); comp.connect(ac.destination);
  mus = ac.createGain(); fx = ac.createGain(); mus.connect(comp); fx.connect(comp);
  echo = ac.createDelay(1.5); echo.delayTime.value = .42; const fb = ac.createGain(), lp = ac.createBiquadFilter(); fb.gain.value = .36; lp.type = 'lowpass'; lp.frequency.value = 1700; echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(mus);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  levels(); return true;
}
function levels() { if (!ac) return; const t = ac.currentTime; mus.gain.setTargetAtTime(P.on && !aside && !hushed ? (P.music / 100) ** 1.6 * (ducked ? .14 : .5) : 0, t, .15); fx.gain.setTargetAtTime(P.on ? (P.sfx / 100) ** 1.6 * .8 : 0, t, .05); }

function tone(out, f, t, len, vol, type = 'sine', o = {}) {
  const v = ac.createOscillator(), a = ac.createGain(); v.type = type; v.frequency.setValueAtTime(f, t); if (o.to) v.frequency.exponentialRampToValueAtTime(o.to, t + len); if (o.det) v.detune.value = o.det;
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(vol, t + (o.atk || .006)); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let last = v; if (o.cut) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.cut; v.connect(f2); last = f2; } last.connect(a); a.connect(out); if (o.send) { const s = ac.createGain(); s.gain.value = o.send; a.connect(s); s.connect(echo); } v.start(t); v.stop(t + len + .05);
}
function hiss(out, t, len, vol, freq, type = 'bandpass', to = 0) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * .5); s.stop(t + len + .02); }

function play(t, K, n) {
  const bar = Math.floor(n / 8), beat = n % 8, ch = K.chords[bar % K.chords.length], e = 30 / K.bpm;
  if (beat === 0) { for (const m of ch.slice(1)) { tone(mus, hz(m), t, e * 9, .05, 'sawtooth', { atk: e * 2, cut: 620, det: -6 }); tone(mus, hz(m), t, e * 9, .05, 'sawtooth', { atk: e * 2, cut: 620, det: 7 }); } tone(mus, hz(ch[0]), t, e * 7, .2, 'triangle', { atk: .04, cut: 420 }); }
  if (beat === 5 && K.drums) tone(mus, hz(ch[0] + 7), t, e * 2, .13, 'triangle', { atk: .02, cut: 420 });
  const a = K.arp[beat]; if (a >= 0 && (bar % 8 !== 7 || beat % 2 === 0)) tone(mus, hz(ch[a] + 12), t, e * 1.7, K.wave === 'square' ? .028 : .07, K.wave, { send: .5, cut: 2400 });
  if (bar % 4 === 2 && beat === 3) tone(mus, hz(ch[4] + 24), t, e * 4, .025, 'sine', { atk: .02, send: .9 });
  if (K.drums) { if (beat === 0 || (K.drums > 1 && beat === 4)) tone(mus, 105, t, .2, .32, 'sine', { to: 42 }); if (beat % 2 === 1) hiss(mus, t, .045, .03, 7500, 'highpass'); if (beat === 4 && K.drums === 1) hiss(mus, t, .12, .06, 1900); }
}
function pump() { if (!ac || ac.state !== 'running') return; const K = TRACKS[P.track] || TRACKS.orbita; if (next < ac.currentTime) next = ac.currentTime + .06; while (next < ac.currentTime + .35) { if (P.on && P.music > 0 && !aside && !hushed) play(next, K, step); step++; next += 30 / K.bpm; } }

const SFX = {
  step: t => hiss(fx, t, .05, .1, room === 'salon' ? 420 : 900 + Math.random() * 500), click: t => tone(fx, 880, t, .05, .09, 'square', { cut: 2600 }),
  open: t => { tone(fx, 330, t, .1, .1, 'triangle'); tone(fx, 495, t + .06, .14, .1, 'triangle'); }, close: t => { tone(fx, 495, t, .08, .08, 'triangle'); tone(fx, 330, t + .05, .1, .08, 'triangle'); },
  door: t => { hiss(fx, t, .32, .16, 500, 'bandpass', 2600); tone(fx, 90, t, .16, .12, 'sine', { to: 60 }); }, use: t => { tone(fx, 660, t, .09, .1, 'triangle'); tone(fx, 990, t + .07, .16, .09, 'triangle'); },
  points: t => [523, 659, 784, 1047].forEach((f, i) => tone(fx, f, t + i * .08, .24, .11, 'triangle', { send: .3 })), deliver: t => [784, 988, 1319].forEach((f, i) => tone(fx, f, t + i * .11, .4, .07, 'sine', { send: .4 })),
  dress: t => { hiss(fx, t, .16, .13, 1200, 'bandpass', 3400); tone(fx, 740, t + .08, .12, .06, 'triangle'); }, wave: t => { hiss(fx, t, 2.6, .3, 160, 'lowpass', 1500); tone(fx, 55, t, 2.4, .2, 'sine', { to: 34 }); }, no: t => tone(fx, 160, t, .16, .12, 'square', { cut: 700, to: 110 }),
  count: t => tone(fx, 620, t, .16, .16, 'square', { cut: 1800 }), tick: t => tone(fx, 1180, t, .04, .08, 'square', { cut: 3000 }), gong: t => [98, 147, 233].forEach((f, i) => tone(fx, f, t, 1.6 - i * .3, .16 - i * .03, 'sine', { send: .5 })), sit: t => { tone(fx, 392, t, .12, .11, 'triangle'); tone(fx, 587, t + .1, .2, .11, 'triangle'); },
  flag: t => { hiss(fx, t, .12, .12, 2400, 'bandpass', 900); tone(fx, 247, t, .14, .1, 'square', { cut: 900 }); }, bell: t => [0, .34].forEach(d => { tone(fx, 1319, t + d, .9, .13, 'sine', { send: .5 }); tone(fx, 2637, t + d, .4, .04, 'sine'); }),
  golpe: t => { hiss(fx, t, .16, .3, 1500, 'bandpass', 300); tone(fx, 180, t, .34, .22, 'sawtooth', { cut: 800, to: 40 }); }, alarma: t => [0, .42, .84].forEach(d => { tone(fx, 466, t + d, .2, .12, 'square', { cut: 1500 }); tone(fx, 349, t + d + .2, .2, .12, 'square', { cut: 1500 }); }), reunion: t => [0, .22, .44].forEach((d, i) => tone(fx, [392, 392, 587][i], t + d, .34, .15, 'square', { cut: 1900, send: .4 })),
  jump: t => tone(fx, 330, t, .16, .09, 'square', { cut: 1500, to: 620 }), chip: t => { tone(fx, 988, t, .05, .08, 'square', { cut: 3200 }); tone(fx, 1319, t + .05, .1, .08, 'square', { cut: 3200 }); }, crash: t => { hiss(fx, t, .5, .26, 900, 'lowpass', 160); tone(fx, 140, t, .4, .16, 'sawtooth', { cut: 700, to: 48 }); }, drop: t => tone(fx, 300, t, .09, .14, 'triangle', { to: 190 }),
};
window.Sound = {
  TRACKS, get prefs() { return P; }, get running() { return !!ac && ac.state === 'running'; },
  unlock() { if (!P.on || !boot()) return; if (ac.state !== 'running') ac.resume(); if (!timer) timer = setInterval(pump, 90); },
  set(k, v) { P[k] = v; save(); if (k === 'track') { step = 0; } if (k === 'on' && v) this.unlock(); levels(); },
  room(id) { room = id; }, duck(v) { ducked = v; levels(); }, aside(v) { if (aside !== v) { aside = v; levels(); } }, hush(v) { if (hushed !== v) { hushed = v; levels(); } }, get kit() { return ac && { ac, out, fx, tone, hiss }; }, fx(k) { if (ac && ac.state === 'running' && P.on && P.sfx > 0 && SFX[k]) SFX[k](ac.currentTime + .005); },
};
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (P.on) ac.resume(); });
})();
