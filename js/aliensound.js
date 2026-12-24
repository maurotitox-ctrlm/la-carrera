// The sounds of the alien event. The music and the voices are Mauro's files (assets/alien-*.mp3); the effects are synthesised, and
// so are a music and voices that only play if a file does not load. They reach every room, the Salon included, and each person's own
// settings rule: the switch, the music volume and the effects volume.
(() => {
let K = null, bus, band, space, air, timer = 0, next = 0, beat = 0, kind = 'gris', seed = 7, level = 0, alive = false;   // level: how present the music is, 0 to 1
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = L => L[Math.floor(rnd() * L.length)], hz = n => 440 * 2 ** ((n - 69) / 12);
const tone = (...a) => K.tone(...a), hiss = (...a) => K.hiss(...a), now = () => K.ac.currentTime + .01;

function hall(ac, secs, soft) {   // the echo of a big empty place
  const n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const k = 1 - i / n; low += (Math.random() * 2 - 1 - low) * (soft * k + .04); d[i] = low * k * k * k; } }
  const v = ac.createConvolver(); v.buffer = b; return v;
}
function ready() {   // null while the browser or the person keep the sound off
  const k = Sound.kit; if (!k || k.ac.state !== 'running' || !Sound.prefs.on) return null; if (K) return K; K = k; const ac = k.ac, gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  bus = gain(0); bus.connect(k.out); band = gain(1); space = hall(ac, 2.6, .5); const wet = gain(.9); band.connect(bus); band.connect(space); space.connect(wet); wet.connect(bus);
  air = gain(1); const far = hall(ac, 1.7, .7), wet2 = gain(.5); air.connect(k.fx); air.connect(far); far.connect(wet2); wet2.connect(k.fx); return K;
}
// where a sound comes from: vol 0 to 1, pan -1 to 1
function from(o = {}) { const g = K.ac.createGain(); g.gain.value = o.vol == null ? 1 : o.vol; if (K.ac.createStereoPanner) { const p = K.ac.createStereoPanner(); p.pan.value = o.pan || 0; g.connect(p); p.connect(air); } else g.connect(air); return g; }

// one syllable of a throat that is not human: a buzz cut by another, through two or three resonances that slide
function syl(out, t, len, f0, f1, vol, o) {
  const ac = K.ac, v = ac.createOscillator(), m = ac.createOscillator(), deep = ac.createGain(), cut = ac.createGain(), env = ac.createGain(), d = o.deep == null ? .5 : o.deep;
  v.type = o.wave || 'sawtooth'; v.frequency.setValueAtTime(f0, t); if (o.mid) v.frequency.exponentialRampToValueAtTime(o.mid, t + len * .45); v.frequency.exponentialRampToValueAtTime(f1, t + len);
  m.frequency.value = o.ring; deep.gain.value = d; cut.gain.value = 1 - d; m.connect(deep); deep.connect(cut.gain); v.connect(cut);
  for (const [a, b, g, q] of o.forms) { const f = ac.createBiquadFilter(), h = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len); h.gain.value = g; cut.connect(f); f.connect(h); h.connect(env); }
  env.gain.setValueAtTime(.0001, t); env.gain.linearRampToValueAtTime(vol, t + Math.min(o.atk || .03, len * .4)); env.gain.linearRampToValueAtTime(vol * .7, t + len * .7); env.gain.linearRampToValueAtTime(.0001, t + len); env.connect(out);
  for (const s of [v, m]) { s.start(t); s.stop(t + len + .03); }
}
function wail(t, a, b, len, vol, wave = 'sine', top = 2600) {   // a held note that slides to another, trembling
  const ac = K.ac, v = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(); v.type = wave; v.frequency.setValueAtTime(hz(a), t); v.frequency.setValueAtTime(hz(a), t + len * .3); v.frequency.exponentialRampToValueAtTime(hz(b), t + len * .62);
  l.frequency.value = 5.2; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(hz(b) * .018, t + len * .8); l.connect(d); d.connect(v.frequency); f.type = 'lowpass'; f.frequency.value = top;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + len * .35); g.gain.linearRampToValueAtTime(vol * .7, t + len * .75); g.gain.linearRampToValueAtTime(.0001, t + len); v.connect(f); f.connect(g); g.connect(band); for (const s of [v, l]) { s.start(t); s.stop(t + len + .05); }
}

// ---------------------------------------------------------------- the files
const LOOP = [.6, 87.8541];   // the track repeats every 87.2541 s
const CUES = {   // where each phrase starts in alien-voces.mp3 and how long it lasts
  gris: [[0.2, 2.44], [2.94, 1.74], [4.98, 1.39], [6.67, 2.12], [9.09, 1.55], [10.94, 1.73]],
  emperador: [[12.97, 1.04], [14.31, 1.05], [15.66, 1.6], [17.56, 1.21], [19.07, 2.21], [21.58, 0.89], [22.77, 4.51], [27.58, 4.29], [32.17, 0.79]],
}, ORDERS = { 4: 4, 7: 6, 6: 7 };   // which of the Emperor's phrases goes with each clear sentence, by its number of words: the long ones, kept for the ship
const files = {}; let song = null;   // files: undefined, 'wait', 'no' or the sound itself
function load(name) { if (files[name]) return; files[name] = 'wait'; fetch(`assets/alien-${name}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then(b => K.ac.decodeAudioData(b)).then(b => { files[name] = b; }).catch(() => { files[name] = 'no'; }); }
const has = name => files[name] instanceof AudioBuffer;
function turn(on) {   // the music, from its beginning each time he comes
  if (on && !song) { song = K.ac.createBufferSource(); song.buffer = files.musica; song.loop = true; [song.loopStart, song.loopEnd] = LOOP; song.connect(bus); song.start(); }
  else if (!on && song) { song.stop(K.ac.currentTime + (Sound.prefs.on ? 2 : .05)); song = null; }
}
function say(out, t, [at, len], vol) { const v = K.ac.createBufferSource(), g = K.ac.createGain(); v.buffer = files.voces; g.gain.value = vol; v.connect(g); g.connect(out); v.start(t, at, len); }

// ---------------------------------------------------------------- the music that plays if the file does not load. Eight steps to the bar
const HIGH = [62, 63, 66, 68, 69, 72, 74, 75], CHORDS = [[38, 45, 50, 53], [39, 46, 51, 54], [37, 44, 49, 52], [38, 44, 50, 56]];
const SCORE = {
  gris: [.58, (t, at, bar, e) => {   // a slow heart, a bass that never settles and something singing far away
    if (at === 0) { for (const d of [-8, 7]) tone(band, hz(38), t, e * 9, .085, 'sawtooth', { atk: e * 2.4, cut: 260, det: d }); tone(band, hz(bar % 4 === 3 ? 57 : 56), t, e * 9, .018, 'sawtooth', { atk: e * 3, cut: 900 }); }
    if (at % 4 === 0) { tone(bus, 78, t, .3, .34, 'sine', { to: 36 }); tone(bus, 66, t + .27, .26, .2, 'sine', { to: 33 }); }
    if (at === 2) tone(band, hz([50, 51, 50, 56, 50, 49, 51, 56][bar % 8]), t, e * 2.6, .14, 'triangle', { atk: .05, cut: 460 }); if (at === 5) tone(band, hz([56, 50, 57, 51][bar % 4]), t, e * 1.6, .09, 'triangle', { atk: .04, cut: 460 });
    if (at % 2 && rnd() < .7) tone(space, 2100 + rnd() * 1700, t + rnd() * .2, .07, .03);
    if (at === 3 && bar % 2) wail(t, pick(HIGH) + 12, pick(HIGH) + 12, e * (4 + rnd() * 3), .05); if (at === 0 && bar % 4 === 2) for (const m of [81, 82, 87]) tone(space, hz(m), t, e * 8, .014, 'sawtooth', { atk: e * 4, cut: 2600 });
  }],
  emperador: [.68, (t, at, bar, e) => {   // the same dread, with an organ, drums and a horn: he is someone important
    const L = CHORDS[bar % 4]; if (at === 0) for (const m of L) { tone(band, hz(m), t, e * 8.4, .04, 'square', { atk: .3, cut: 620, det: -5 }); tone(band, hz(m), t, e * 8.4, .032, 'sawtooth', { atk: .3, cut: 760, det: 6 }); }
    if (at === 0 || at === 3 || at === 4) { tone(bus, 92, t, .5, at === 3 ? .22 : .36, 'sine', { to: 42 }); hiss(bus, t, .12, .05, 320, 'lowpass'); }
    if (at === 2 || at === 6) syl(band, t, e * 2.3, hz(L[2] + 12), hz(L[2] + 12), .16, { ring: 5.4, deep: .12, atk: .4, forms: [[650, 600, 1, 6], [1080, 1000, .6, 8], [2500, 2400, .14, 9]] });
    if (at === 4 && bar % 2 === 0) wail(t, 50, 56, e * 4, .1, 'sawtooth', 700); if (at % 2) tone(space, hz(74 + [0, 1, 6, 7][bar % 4]), t, 1.4, .025, 'triangle');
  }],
  nave: [.62, (t, at, bar, e) => {   // aboard: engines, a pulse in the ears and metal
    if (at === 0) { tone(band, 41, t, e * 9, .2, 'sawtooth', { atk: 1, cut: 150 }); tone(band, 43.5, t, e * 9, .16, 'sawtooth', { atk: 1.4, cut: 170 }); wail(t, 74 + bar % 3, 68 + bar % 5, e * 7, .028); }
    if (at % 4 === 0) { tone(bus, 70, t, .28, .3, 'sine', { to: 34 }); tone(bus, 60, t + .25, .24, .18, 'sine', { to: 31 }); } if (rnd() < .4) tone(space, 700 + rnd() * 2600, t + rnd() * .3, .4, .02, 'triangle'); if (at === 6 && bar % 2) hiss(space, t, 1.6, .05, 300, 'bandpass', 2200);
  }],
};
function pump() {
  if (!ready()) { if (song) turn(false); return; } load('musica'); load('voces'); const P = Sound.prefs, talking = window.Live && Live.V && Live.V.on; bus.gain.setTargetAtTime(alive ? (P.music / 100) ** 1.6 * .85 * level * (talking ? .35 : 1) : 0, K.ac.currentTime, .3);
  if (has('musica')) return turn(alive && (level > .02 || !!song)); if (!alive || level < .02 || files.musica === 'wait') return; const [e, play] = SCORE[kind], T = K.ac.currentTime; if (next < T) next = T + .06; while (next < T + .4) { play(next, beat % 8, Math.floor(beat / 8), e); beat++; next += e; }
}

// ---------------------------------------------------------------- voices and effects
const FX = {
  talk(out, t, who) {
    if (has('voces')) return say(out, t, who === 'emperador' ? pick(CUES.emperador.filter(q => q[1] < 2)) : pick(CUES.gris), .6);
    if (who === 'emperador') {   // a long howl over a rumble, and a few low words
      const len = 1.4 + rnd() * .9; syl(out, t, len, 235, 205, .42, { mid: 500 + rnd() * 60, ring: 23, deep: .34, atk: .2, forms: [[500, 760, 1, 4], [1150, 1700, .5, 6], [2700, 2300, .16, 8]] }); tone(out, 60, t, len + .3, .34, 'sawtooth', { atk: .3, cut: 160, to: 42 }); t += len + .12;
      for (let i = 0, n = 2 + Math.floor(rnd() * 2); i < n; i++) { const l = .2 + rnd() * .2, f = 150 - i * 12 + rnd() * 24; syl(out, t, l, f, f * .72, .5, { ring: 31, deep: .45, forms: [[420 + rnd() * 200, 380, 1, 5], [900 + rnd() * 500, 1100, .5, 7], [2300, 2000, .15, 8]] }); t += l + .06; } return;
    }
    for (let i = 0, n = 3 + Math.floor(rnd() * 3); i < n; i++) { const l = .09 + rnd() * .17, f = 470 - i * 34 + rnd() * 70; syl(out, t, l, f, f * (.5 + rnd() * .26), .5, { ring: 37 + rnd() * 34, forms: [[720 + rnd() * 480, 520 + rnd() * 300, 1, 6], [1900 + rnd() * 900, 1300 + rnd() * 700, .6, 8], [3500, 2700, .25, 9]] }); hiss(out, t, l, .05, 2700); t += l + .02 + rnd() * .07; }
  },
  decree(out, t, n) { if (has('voces')) return say(out, t, CUES.emperador[ORDERS[n] ?? 4], .8); tone(out, 48, t, n * .3 + .8, .32, 'sawtooth', { atk: .2, cut: 140, to: 40 }); for (let i = 0; i < n; i++) { const l = .16 + rnd() * .1, f = 128 + rnd() * 26; syl(out, t + i * .3, l, f, f * .84, .55, { ring: 19, deep: .3, forms: [[380 + rnd() * 380, 420 + rnd() * 300, 1, 5], [950 + rnd() * 900, 1000 + rnd() * 600, .5, 7], [2500, 2200, .12, 8]] }); } },
  fall(out, t) { tone(out, 420, t, 1.6, .22, 'sawtooth', { cut: 900, to: 30 }); hiss(out, t, 1.3, .2, 1800, 'lowpass', 90); hiss(out, t, .04, .3, 2400); tone(out, 47, t + .5, 3.4, .2, 'sawtooth', { atk: .8, cut: 120 }); },
  black(out, t) { hiss(out, t, .05, .34, 1900); tone(out, 96, t, .9, .4, 'sine', { to: 26 }); hiss(out, t + .02, .7, .12, 500, 'lowpass', 60); },
  rise(out, t) { tone(out, 46, t, 1.9, .18, 'sawtooth', { atk: .2, cut: 900, to: 380 }); hiss(out, t, 1.6, .06, 200, 'bandpass', 2400); [523, 784].forEach((f, i) => tone(out, f, t + 1.7 + i * .12, .5, .08, 'triangle')); },
  arrive(out, t, way) {
    if (way === 'light') [523, 554, 831, 1109, 1175].forEach((f, i) => tone(out, f, t + i * .22, 2.6 - i * .2, .05, 'sine', { atk: .5, to: f * .97 })); else if (way === 'hole') { hiss(out, t, 2.2, .3, 120, 'bandpass', 1500); tone(out, 30, t, 2.4, .36, 'sawtooth', { atk: 1, cut: 170, to: 74 }); }
    else if (way === 'lock') { hiss(out, t, 1.7, .22, 3600, 'highpass', 900); tone(out, 150, t + .05, .2, .3, 'square', { cut: 500, to: 60 }); tone(out, 118, t + 1.5, .3, .26, 'square', { cut: 420, to: 52 }); } else for (const m of [73, 74, 79, 80]) tone(out, hz(m), t + .8, 1.5, .05, 'sawtooth', { atk: .02, cut: 3400 });
  },
  leave(out, t, way) { if (way === 'fade') return this.blink(out, t, false); if (way === 'hole') return this.arrive(out, t, 'hole'); tone(out, 180, t, 3, .1, 'sawtooth', { atk: .6, cut: 1200, to: 1450 }); tone(out, 183, t, 3, .1, 'sawtooth', { atk: .6, cut: 1200, to: 1480 }); hiss(out, t + 1, 2, .14, 260, 'bandpass', 2600); if (way === 'ship') tone(out, 52, t, 3.6, .4, 'sawtooth', { atk: 1, cut: 200, to: 88 }); },
  blink(out, t, back) { tone(out, back ? 110 : 1900, t, .4, .16, 'sine', { to: back ? 1500 : 80 }); hiss(out, t, .36, .16, back ? 300 : 3000, 'bandpass', back ? 3200 : 260); },
  aim(out, t) { syl(out, t, .75, 110, 350, .4, { ring: 17, deep: .4, atk: .3, forms: [[300, 1400, 1, 3], [900, 3000, .4, 5]] }); },
  beam(out, t, len) { for (const d of [0, 5]) syl(out, t, len, 330 + d, 980 + d * 2, .26, { ring: 13 + d, deep: .42, atk: .15, forms: [[500, 1500, 1, 2], [1800, 4200, .5, 4]] }); tone(out, 82, t, len, .16, 'sawtooth', { atk: .2, cut: 260, to: 164 }); },
  zap(out, t) { tone(out, 1500, t, .28, .2, 'sine', { to: 80 }); tone(out, 120, t + .05, .3, .34, 'sine', { to: 38 }); hiss(out, t, .16, .14, 3200, 'highpass'); },
  yelp(out, t, n) { const f = 470 + n * 53 % 330; tone(out, f, t, .1, .13, 'square', { cut: 1900, to: f * 1.7 }); tone(out, f * 1.6, t + .09, .17, .11, 'square', { cut: 1700, to: f * .8 }); },
  bump(out, t) { tone(out, 175, t, .16, .32, 'sine', { to: 58 }); hiss(out, t, .07, .2, 900); tone(out, 250, t + .07, .12, .1, 'triangle', { to: 430 }); tone(out, 430, t + .19, .15, .08, 'triangle', { to: 290 }); },
  trip(out, t) { tone(out, 720, t, .3, .1, 'triangle', { to: 170 }); tone(out, 120, t + .28, .16, .34, 'sine', { to: 46 }); hiss(out, t + .28, .1, .18, 600); },
  foot(out, t) { hiss(out, t, .05, .1, 620, 'bandpass', 260); tone(out, 74, t, .1, .16, 'sine', { to: 44 }); },
  heart(out, t) { tone(out, 74, t, .2, .5, 'sine', { to: 36 }); tone(out, 62, t + .19, .2, .34, 'sine', { to: 32 }); },
};
window.AlienSound = {
  start(k, s) { kind = k; seed = 1 + s % 2147483646; level = 0; beat = 0; next = 0; alive = true; Sound.hush(true); if (!timer) timer = setInterval(pump, 90); },
  stop() { alive = false; pump(); Sound.hush(false); setTimeout(() => { if (!alive) { clearInterval(timer); timer = 0; } }, 3e3); },
  tune(k) { kind = k; beat = 0; }, level(v) { level = v; }, get kind() { return alive ? kind : ''; }, get level01() { return level; }, get files() { return { musica: has('musica'), voces: has('voces'), playing: !!song }; },
  play(name, o, ...rest) { if (ready()) FX[name](from(o), now(), ...rest); },
};
})();
