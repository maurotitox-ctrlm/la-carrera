// The alien event on this screen. The relay says when he comes, which one and with what seed; chase.js works out who does what,
// and this file shows it: the lights, the fog, him, the people who run, the sounds and, for whoever the Emperor takes, the ship.
// Loaded only when he comes (see Live.on.alien in ui.js). game.js calls the functions at the bottom while he is here.
(() => {
const { T, PW, PH } = World, G = Game, Z = AlienArt, { STEP, LIFT, AIM } = Chase;
const far = () => !!window.Asalto && Asalto.on, Snd = { start: AlienSound.start, stop() { if (!far()) AlienSound.stop(); }, level(v) { if (!far()) AlienSound.level(v); }, play(...a) { if (!far()) AlienSound.play(...a); } };   // from his ship the station is not heard, and his music goes on until the fight ends
const DARK = 9000, RAISE = LIFT * STEP, CAUGHT = RAISE + 500, LOW = 6;   // ms before he appears; ms he takes to lift someone, and until he turns to go; LOW: fog and darkness are painted this many times smaller
const calm = G.calm, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k;
const tileOf = q => [Math.floor(q.x / T), Math.floor((q.y - 4) / T)], pick = (L, n) => L[(Math.imul(n + 7, 2654435761) >>> 8) % L.length];
const OUTS = ['light', 'hole', 'ship', 'fade'], STAFF = { juez: [168, 122], mao: [960, 860] };
const TONE = { gris: { dark: [88, 114, 110], fog: [96, 176, 132], lamp: '255,40,24', glow: '150,255,190' }, emperador: { dark: [118, 90, 104], fog: [168, 92, 74], lamp: '255,60,20', glow: '255,176,84' } };
const SAYS = {
  fright: ['¿Qué es eso?', '¡Corran!', '¡Ahí viene!', '¡Por acá no!', '¿Quién apagó la luz?', '¡Suelten todo!', '¡Al arca!'], bump: [['¡Muévete!', '¡Quítate tú!'], ['¡Ay!', '¡Perdón!'], ['¡Por ahí no!', '¡Por acá tampoco!']],
  trip: ['¡Me caí!', '¡Espérenme!'], aim: ['No, no, no.', '¡Suéltame!', '¡Avísenle a mi agente!', '¡Yo no fui!'], juez: 'Orden en la sala.', mao: 'Esto no está en mi manual.',
};
const TIN = 'mao', WALK = .07;   // a bot: he frightens it and leaves it there, and afterwards it walks back to its desk
const SCRAWL = ['te veo', 'falta uno', 'no corras', 'quedan pocos', 'ven aca', 'quien no entra se va', 'huele a cafe'];   // what he says, in his own letters
let on = null, E = null, drops = [], home = null;   // on: what the relay says; E: what this page makes of it; drops: whoever has just been put back; home: Mao Merin on the way to his desk

const ms = () => Live.now() - on.at, since = () => Live.now() - on.from, going = () => (on.phase === 'leave' ? since() : on.phase === 'ship' ? since() - CAUGHT : -1);   // going: ms since he turned to go; below 0, not yet
const volume = () => { const g = going(); return g >= 0 ? 1 - ease((g - 4200) / 3200) : ease((ms() - 1500) / 6500); };   // of his music
const nm = id => { const p = G.state.players.find(q => q.id === id); return p ? p.alias || p.name : 'alguien'; };
const once = (k, yes, f) => { if (yes && !E.did.has(k)) { E.did.add(k); f(); } };
const place = (x, y) => { const v = (G.first && G.actors[G.me]) || G.cam, d = Math.hypot(x - v.x, y - v.y); return { vol: .55 + .45 / (1 + (d / 420) ** 2), pan: clamp((x - v.x) / 520, -.8, .8) }; };   // heard everywhere, louder close by

// ---------------------------------------------------------------- what the relay says
function set(o) {
  if (!o) { if (on) end(); return; }
  if (!on || on.n !== o.n) { if (on) end(); home = null; on = o; E = { run: null, cast: null, who: new Map(), ear: -1, f: 0, k: 0, b: 0, p: null, tip: [0, 0], beam: null, gun: 0, walk: 0, foot: 0, lx: 0, ly: 0, h: null, sign: null, cries: new Map(), did: new Set(), asked: 0, beat: 0 }; Snd.start(o.kind, o.seed); G.guest(Invader); return; }
  if (o.log.length !== on.log.length) E.run = null;   // someone connected: worked out again from the start, so they are safe from the same step on every screen
  on = o;
}
function end() {
  const t = performance.now(), who = on.phase === 'ship' ? on.who : '';
  for (const a of Object.values(G.actors)) { if (a.gone && a.p.id !== who) Object.assign(a, { x: a.sx, y: a.sy, dir: 'u', seat: true, path: [] }); a.gone = a.held = false; a.fx = null; }
  if (E.run) for (const [id, [x, y]] of Object.entries(STAFF)) { const v = E.who.get(id); if (v.m === 'gone') drops.push({ x, y, t0: t }); else if (id === TIN && v.m !== 'work') home = { x: v.x, y: v.y, dir: 'd', path: [...World.path(...tileOf(v), ...World.nearest(...tileOf({ x, y }))).map(q => [q[0] * T + 12, q[1] * T + 18]), [x, y]] }; } const a = G.actors[who]; if (a) { drops.push({ x: a.x, y: a.y, t0: t }); if (G.me !== who) UI.toast(`${nm(who)} volvió a la estación.`); }
  Snd.stop(); on = null; E = null;
}
// everyone whose owner was not connected when he came and who was not away already, each from their own seat, so that every screen starts from the same place
const lost = p => { const o = on.out; return !!o && !o.here.includes(p.id) && !o.back.includes(p.id) && !(Date.parse(p.joined) > o.at); };
const crowd = () => [...G.state.players.filter(p => !on.here.includes(p.id) && !lost(p)).map(p => { const a = G.actors[p.id]; return { id: p.id, x: a.sx, y: a.sy, dir: 'u' }; }), ...Object.entries(STAFF).map(([id, [x, y]]) => ({ id, x, y, dir: 'd', bot: id === TIN }))];
function back(dt) {   // one step of his way to the desk
  let go = dt * WALK; while (home && go > 0) { const [x, y] = home.path[0], dx = x - home.x, dy = y - home.y, d = Math.hypot(dx, dy); if (d > .4) home.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; if (d > go) { home.x += dx / d * go; home.y += dy / d * go; return; } home.x = x; home.y = y; go -= d; home.path.shift(); if (!home.path.length) home = null; }
}

// ---------------------------------------------------------------- one frame
function lights(m, g) {   // k: how dark the station is; b: total darkness, for a moment, while everyone is put in their seat
  let k = 1, b = 0; const still = calm.matches;
  if (g >= 0) { k = 1 - ease((g - 5400) / 2600); if (!still && g > 5400 && g < 7800 && Math.floor(g / 260) % 4 === 1) k = Math.min(1, k + .35); }
  else if (m < DARK) { k = .5 * ease((m - 250) / 900) + .5 * ease((m - 5200) / 1500); if (!still && m > 900 && m < 7400 && [1, 4].includes(Math.floor(m / 230) % 9)) k *= .45; b = ease((m - DARK + 800) / 450); }
  else b = 1 - ease((m - DARK) / 700);
  E.k = k; E.b = b;
}
function step(t, dt) {
  drops = drops.filter(d => t - d.t0 < 1600); if (home) back(dt); if (!on) { if (!drops.length && !home) G.guest(null); return; }
  if (Live.now() > on.until + 25e3) return set(null);   // the connection fell and nobody said how it ended
  const m = ms(), g = going(), mine = !!Live.id && Live.id === G.me; lights(m, g); E.beam = null; if (!document.querySelector('.nave')) Snd.level(volume());
  once('fall', m > 250 && m < 2500, () => { Snd.play('fall'); UI.toast('Se fue la luz en toda la estación.'); }); once('black', m > DARK - 800 && m < DARK, () => Snd.play('black'));
  if (m < DARK) return;
  if (!E.run) { E.cast = E.cast || crowd(); E.run = Chase.run({ seed: on.seed, kind: on.kind, log: on.log, dark: DARK }, E.cast); E.who = new Map(E.run.V.map(v => [v.id, v])); }
  const at = on.phase === 'sweep' ? (m - DARK) / STEP : on.cut ? Math.max(0, (on.cut - DARK) / STEP) : 9e3, n = Math.floor(at); E.run.to(n); E.f = E.run.over ? 1 : at - n; if (E.ear < 0) E.ear = m < DARK + 1500 ? 0 : E.run.i;
  for (const e of E.run.ev) if (e.i > E.ear) hear(e, t); E.ear = Math.max(E.ear, E.run.i);
  once('way', m < DARK + 900, () => Snd.play('arrive', place(E.run.A.x, E.run.A.y), E.run.way));
  once('warn', m > DARK + 3300 && on.phase === 'sweep', () => (G.me && !mine ? UI.toast('Hay un intruso, y va por quienes no están conectados. Tú tampoco lo estás.', ['Conectarme', UI.join]) : UI.mayFight() ? UI.toast('Hay un intruso. Va por quienes no están conectados. Puedes salir a pelear y salvar a una persona.', ['Pelear', UI.fight]) : UI.toast('Hay un intruso. Va por quienes no están conectados.')));
  if (E.run.over && on.phase === 'sweep' && Live.id && t - E.asked > 2500) { E.asked = t; Live.act('alien', 'done', { e: on.n }).catch(() => {}); }
  E.p = on.phase === 'sweep' ? roam() : on.phase === 'hunt' ? stalk(t, dt) : part(g); dress(E.p, t, dt); news(t, g, mine);
}
function news(t, g, mine) {
  const left = on.until - Live.now(), o = place(E.p.x, E.p.y);
  if (on.phase === 'hunt') {
    once('hunt' + on.who, left > 4e3, () => { Snd.play('talk', o, on.kind); E.sign = { txt: 'ese', t0: t }; UI.toast(on.who === G.me ? 'El Emperador te eligió.' : `El Emperador va por ${nm(on.who)}.`); if (mine && on.who === Live.id) UI.asset('nave').catch(() => {}); }); once('aim' + on.who, left < 1300, () => Snd.play('aim', o));
    if (on.who === G.me && t > E.beat) { E.beat = t + 380 + clamp(left / 16e3) * 620; Snd.play('heart'); }
  }
  if (on.phase === 'ship') {
    once('lift', since() < 900, () => Snd.play('beam', o, RAISE / 1000)); once('zap', since() > RAISE && since() < RAISE + 900, () => { Snd.play('zap', o); if (on.who !== G.me) UI.toast(`El Emperador se llevó a ${nm(on.who)}.`); });
    once('nave', mine && on.who === Live.id && since() > RAISE + 250 && since() < 40e3, () => { const from = on.from + RAISE + 250; UI.close(); UI.asset('nave').then(() => Nave.open(from, () => Live.act('alien', 'back').catch(() => {}))).catch(() => {}); });
  }
  const way = OUTS[(on.seed >>> 4) % OUTS.length]; once('bye', g > 2300 && g < 4e3, () => Snd.play('leave', o, way)); once('tin', g > 6e3 && g < 9e3, () => cry(TIN, 'Ya salí. Sigo en el inventario.', t));
  const u = window.Ultron && Ultron.pos; once('peer', !!u && on.phase === 'sweep' && E.p.a > .5 && Math.hypot(u.x - E.p.x, u.y - E.p.y) < 130, () => { E.sign = { txt: 'tu otra vez', t0: t }; }); once('rise', g > 5400 && g < 7e3, () => Snd.play('rise'));   // peer: the two know each other
  once('count', on.phase === 'leave' && g > 6200 && g < 9500, () => { const n = E.run.V.filter(v => v.m === 'gone' && !(v.id in STAFF) && !(on.saved || []).includes(v.id)).length; UI.toast(n ? `Se fue y se llevó a ${n === 1 ? 'una persona' : `${n} personas`}. ${n === 1 ? 'Vuelve cuando se conecte' : 'Vuelven cuando se conecten'}.` : 'Se fue sin llevarse a nadie.'); });
}

// ---------------------------------------------------------------- him: {x, y, dir, moving, a: how solid, up: above the floor, sink: into the hole, tear: breaking up, want: the tool, 0 to 5}
const stance = (x, y, dir, o) => ({ x, y, dir, moving: false, a: 1, up: 0, sink: 0, tear: 0, want: 0, ray: 0, hole: 0, steam: 0, ship: -1, ...o });
function roam() {   // as the chase has him
  const q = E.run.A, n = Math.max(0, E.run.i - 1 + E.f - q.s), p = stance(mix(q.px, q.x, E.f), mix(q.py, q.y, E.f), q.dir, { moving: q.moving });
  if (q.m === 'aim') p.want = clamp(n / AIM) * 5; else if (q.m === 'pull') p.want = 5; else if (q.m === 'over') p.dir = 'd'; else if (q.m === 'out') p.a = 1 - (p.tear = clamp(n / 11)); else if (q.m === 'in') p.a = 1 - (p.tear = 1 - clamp(n / 11));
  else if (q.m === 'enter') { const k = clamp(n / 56), w = E.run.way; if (w === 'light') { p.up = (1 - ease(k)) * 64; p.a = clamp(k * 3); p.ray = 1 - clamp((k - .75) / .25); } else if (w === 'hole') { p.hole = Math.min(ease(k / .25), 1 - clamp((k - .88) / .12)); p.sink = 1 - ease((k - .25) / .55); } else if (w === 'lock') { p.a = clamp(k * 2.2); p.steam = 1 - k; } else p.a = k < .3 ? 0 : 1; }
  return p;
}
function stalk(t, dt) {   // the Emperor after the one he wants, wherever they go: he always arrives when the relay says
  const h = E.h || (E.h = { x: E.run.A.x, y: E.run.A.y, dir: 'd', path: [], next: 0 }), v = G.actors[on.who], left = on.until - Live.now(), p = stance(h.x, h.y, h.dir, { want: left < 1300 ? 5 : left < 2800 ? 2 : 0 }); if (!v) return p;
  if (t > h.next) { h.next = t + 260; h.path = World.path(...tileOf(h), ...tileOf(v)); }
  if (since() > 1700 && Math.hypot(v.x - h.x, v.y - h.y) > 52 && h.path.length) {
    const speed = clamp((h.path.length * T - 52) / Math.max(260, left - 1400), .03, .36); let go = speed * dt; p.moving = true; if (speed > .16) p.up = 5;   // too far to walk: he glides
    while (h.path.length && go > 0) { const gx = h.path[0][0] * T + 12, gy = h.path[0][1] * T + 18, dx = gx - h.x, dy = gy - h.y, d = Math.hypot(dx, dy); if (d > .4) h.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; if (d <= go) { h.x = gx; h.y = gy; go -= d; h.path.shift(); } else { h.x += dx / d * go; h.y += dy / d * go; go = 0; } }
  } else h.dir = Chase.facing(h, v);
  return Object.assign(p, { x: h.x, y: h.y, dir: h.dir });
}
const beside = v => { const [x, y] = tileOf(v), q = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 0], [-1, 0]].map(([a, b]) => [x + a, y + b]).find(q => World.free(...q)) || [x, y]; return { x: q[0] * T + 12, y: q[1] * T + 18, dir: 'd', path: [], next: 0 }; };
function part(g) {   // lifting the one he chose, and then away, each time in one of four ways
  const v = G.actors[on.who], o = E.h || E.run.A; if (g < 0 && v && Math.hypot(v.x - o.x, v.y - o.y) > 96) E.h = beside(v);   // this page arrived late, or they ran until the last moment
  const h = E.h || E.run.A, p = stance(h.x, h.y, 'd'); if (g < 0) { p.want = 5; if (v) p.dir = Chase.facing(h, v); return p; }
  const way = OUTS[(on.seed >>> 4) % OUTS.length], q = clamp((g - 2400) / 3000); if (g > 5600) p.a = 0;
  if (way === 'light') { p.up = q * q * 190; p.a = Math.min(p.a, 1 - clamp((q - .7) / .3)); p.ray = Math.min(clamp((g - 1500) / 700), 1 - clamp((g - 5000) / 700)); }
  else if (way === 'hole') { p.hole = Math.min(ease((g - 1700) / 600), 1 - clamp((g - 5200) / 500)); p.sink = ease((g - 2500) / 2300); }
  else if (way === 'ship') { p.ship = g; p.ray = Math.min(clamp((g - 2500) / 400), 1 - clamp((g - 5100) / 400)); p.up = ease((g - 3000) / 2000) * 150; if (g > 4900) p.a = 0; }
  else { p.tear = clamp((g - 3000) / 700); p.a = Math.min(p.a, 1 - p.tear); }
  return p;
}
function dress(p, t, dt) {   // which drawing, and where the end of his tool is
  const d = Math.hypot(p.x - E.lx, p.y - E.ly), K = Z.KIND[on.kind], cycle = K.stride * 2 / .6; if (d < 40) E.walk += d; E.lx = p.x; E.ly = p.y; E.gun += (p.want - E.gun) * (1 - Math.exp(-dt / 90)); const walks = p.moving && p.up < 3, foot = Math.floor(E.walk / cycle * 2);
  p.leg = walks ? Math.floor(E.walk / cycle * Z.STEPS) % Z.STEPS : -1; p.gun = Math.round(E.gun); p.tilt = walks || calm.matches ? 0 : Math.round(Math.sin(t / 1100) * 1.6); p.shut = !walks && !calm.matches && t % 4700 < 140 ? 1 : 0;
  p.spr = Z.sprite(on.kind, p.dir, p.leg, p.gun, p.tilt, p.shut); E.tip = [p.x + p.spr.tip[0], p.y - p.up + p.spr.tip[1]]; if (walks && foot !== E.foot) { const o = place(p.x, p.y); if (o.vol > .72) Snd.play('foot', o); } E.foot = foot;
}

// ---------------------------------------------------------------- the others
function raise(x, y, q) {   // in the beam: first they float, then the tool swallows them. q: 0 to 1
  const e = clamp((q - .5) / .5) ** 2.4, w = calm.matches ? 0 : 1, f = { dx: (E.tip[0] - x) * e + Math.sin(q * 17) * 2.5 * w * (1 - e), up: mix(ease(q / .45) * 22, y - 15 - E.tip[1], e), rot: w * (Math.sin(q * 21) * .2 * (1 - e) + e * 4), k: 1 - .92 * e };
  E.beam = { x: x + f.dx, y: y - 15 - f.up, k: f.k, gx: x, gy: y, up: 15 + f.up }; return f;
}
function body(v, t) {   // how the chase has someone at this moment
  const n = Math.max(0, E.run.i - 1 + E.f - v.s), x = mix(v.px, v.x, E.f), y = mix(v.py, v.y, E.f), w = calm.matches ? 0 : 1, side = v.id.length % 2 ? 1 : -1, A = E.run.A; let fx = null; if (v.m === 'gone') return { gone: true, x, y };
  if (v.m === 'start') fx = { up: w * Math.sin(clamp(n / 7) * Math.PI) * 6, mark: true }; else if (v.m === 'hide') fx = { low: true, dx: w * Math.sin(t / 26 + side) * .7 }; else if (v.m === 'bump') fx = { rot: w * side * .3 * (1 - clamp(n / 12)), stars: true };
  else if (v.m === 'trip') { const k = 1 - clamp((n - 42) / 14); fx = { rot: side * Math.PI / 2 * k, up: -9 * k, lie: k > .5, stars: k > .5 }; }
  else if (v.m === 'held') fx = A.t === v && A.m === 'pull' ? raise(x, y, clamp((E.run.i - 1 + E.f - A.s) / LIFT)) : { dx: w * Math.sin(t / 19) * .9, up: 1 };
  return { x, y, dir: v.dir, moving: v.moving && !on.cut, work: v.m === 'work', fx };
}
function holds(a, t, dt) {   // true when this character is his business and not their owner's
  a.fx = null; a.gone = false; if (!on) return false; const id = a.p.id;
  if (id === on.who && on.phase === 'ship') { a.path = []; a.then = null; a.moving = false; const q = since() / RAISE; if (q < 1) a.fx = raise(a.x, a.y, q); else a.gone = true; return true; }
  if (a.online || on.here.includes(id)) return false; if (ms() < DARK) { G.rush(a, dt); return true; }
  const v = E.who.get(id); if (!v || v.m === 'safe') return false; const b = body(v, t);
  Object.assign(a, { path: [], then: null, goal: null, goingHome: false, party: 0, sofa: false, chair: null, seat: !!b.work, x: b.x, y: b.y, moving: !!b.moving, gone: !!b.gone, fx: b.fx || null }); if (b.dir) a.dir = b.dir; return true;
}
const staff = (id, t) => { if (id === TIN && home) return { x: home.x, y: home.y, dir: home.dir, moving: true, fx: null }; const v = on && E.run && E.who.get(id); return !v || v.m === 'work' ? null : body(v, t); };
const loud = t => Object.values(G.actors).filter(a => a.said && a.said.t > t).length;
function cry(id, txt, t) { if (id in STAFF) E.cries.set(id, { txt, t1: t + 2200 }); else if (G.actors[id]) G.actors[id].said = { lines: [txt], t: t + 1700 }; }
function hear(e, t) {   // something happened in the chase: how it sounds and what is said
  const id = e.ids[0], v = E.who.get(id) || E.run.A, o = place(v.x, v.y);
  if (e.k === 'scan') { E.sign = { txt: 'este no respira', t0: t }; Snd.play('talk', o, on.kind); cry(id, 'Soy personal de archivo.', t); }
  else if (e.k === 'talk') { Snd.play('talk', o, on.kind); E.sign = { txt: pick(SCRAWL, e.i), t0: t }; }
  else if (e.k === 'fright') { Snd.play('yelp', o, id.length * 7 + id.charCodeAt(0)); if (id in STAFF) cry(id, SAYS[id], t); else if (loud(t) < 3) cry(id, pick(SAYS.fright, e.i), t); }
  else if (e.k === 'bump') { Snd.play('bump', o); if (loud(t) < 4) { const L = pick(SAYS.bump, e.i); e.ids.forEach((q, i) => cry(q, L[i], t)); } }
  else if (e.k === 'trip') { Snd.play('trip', o); cry(id, pick(SAYS.trip, e.i), t); } else if (e.k === 'aim') { Snd.play('aim', o); cry(id, pick(SAYS.aim, e.i), t); }
  else if (e.k === 'beam') Snd.play('beam', o, RAISE / 1000); else if (e.k === 'gone') { Snd.play('zap', o); UI.crew(); } else if (e.k === 'in' || e.k === 'out') Snd.play('blink', o, e.k === 'in');
}

// ---------------------------------------------------------------- drawing. Darkness and fog are painted small and stretched, which is what they need and costs a phone very little
let dark = null, dg, mist, mg, hull = null; const fogs = {}, glows = {};
function buffers(cv) { const w = Math.ceil(cv.width / LOW), h = Math.ceil(cv.height / LOW); if (!dark) { dark = Z.canvas(w, h); dg = dark.getContext('2d'); mist = Z.canvas(w, h); mg = mist.getContext('2d'); } if (dark.width !== w || dark.height !== h) { dark.width = mist.width = w; dark.height = mist.height = h; } }
function glow(c) { if (glows[c]) return glows[c]; const k = glows[c] = Z.canvas(64, 64), g = k.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); for (const [q, a] of [[0, 1], [.35, .5], [.7, .14], [1, 0]]) r.addColorStop(q, `rgba(${c},${a})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return k; }
function layer(name, dx, dy, s, a, w, h) { const f = fogs[name] || (fogs[name] = mg.createPattern(name === 'black' ? Z.fog(256, [4, 8, 9], 77, .36, .74, 5) : Z.fog(320, TONE[name].fog, 1234, .42, .82, 6), 'repeat')); mg.save(); mg.globalAlpha = a; mg.translate(dx, dy); mg.scale(s, s); mg.fillStyle = f; mg.fillRect(-dx / s, -dy / s, w / s, h / s); mg.restore(); }
const outline = () => { if (!hull) { hull = new Path2D(); for (const r of World.ROOMS) hull.rect(r.x * T, (r.y - 2) * T, r.w * T, (r.h + 2) * T); for (const [x, y, w, h] of World.DOORS) hull.rect(x * T, y * T, w * T, h * T); } return hull; };
// whoever is still on the station: a small light goes with each of them and the fog opens, or nobody would see them run
const people = () => [...(E.run ? E.run.V.filter(v => !['gone', 'safe', 'held'].includes(v.m)) : []), ...Object.values(G.actors).filter(a => a.online && !a.gone && a.p.id !== G.me), ...(window.Ultron && Ultron.pos ? [Ultron.pos] : [])];
const shadeOf = (k, more = 1) => `rgb(${TONE[on.kind].dark.map(v => Math.round(mix(255, Math.min(255, v * more), k))).join()})`;

function paint(add, cx, t) {   // him and the hole, among the people and the furniture
  const p = E && E.p; if (!p) return; if (p.hole > 0) add(1, () => { cx.fillStyle = `rgba(${TONE[on.kind].glow},.55)`; cx.beginPath(); cx.ellipse(p.x, p.y - 2, 37 * p.hole, 15 * p.hole, 0, 0, 7); cx.fill(); cx.fillStyle = '#010202'; cx.beginPath(); cx.ellipse(p.x, p.y - 2, 34 * p.hole, 13 * p.hole, 0, 0, 7); cx.fill(); });
  if (p.a > .02) add(p.y + .4, () => {
    const x = Math.round(p.x) - Z.MID, y = Math.round(p.y - p.up) - Z.FLOOR; if (p.up < 40 && !p.sink) { cx.fillStyle = `rgba(0,0,0,${.42 * p.a * (1 - p.up / 40)})`; cx.beginPath(); cx.ellipse(p.x, p.y - 1, 13, 4, 0, 0, 7); cx.fill(); }
    cx.save(); cx.globalAlpha = p.a;
    if (p.sink > 0) { cx.beginPath(); cx.rect(x - 10, y - 20, Z.CW + 20, Z.FLOOR + 22); cx.clip(); cx.drawImage(p.spr, x, y + Math.round(p.sink * 100)); }
    else if (p.tear > 0 && !calm.matches) for (let j = 0; j < Z.CH; j += 5) cx.drawImage(p.spr, 0, j, Z.CW, Math.min(5, Z.CH - j), x + Math.round(Math.sin(j * 1.9 + t / 37) * p.tear * 20), y + j, Z.CW, Math.min(5, Z.CH - j));
    else cx.drawImage(p.spr, x, y); cx.restore();
  });
}
const column = (cx, x, y, k, c) => { cx.globalAlpha = .7 * k; cx.drawImage(glow(c), x - 34, y - 330, 68, 372); cx.globalAlpha = .55 * k; cx.drawImage(glow(c), x - 13, y - 330, 26, 360); cx.globalAlpha = .8 * k; cx.drawImage(glow(c), x - 44, y - 17, 88, 32); cx.globalAlpha = 1; };
function cone(cx, x0, y0, b, w, c, t) {   // from the tool to whoever is in the beam
  const dx = b.x - x0, dy = b.y - y0, d = Math.max(1, Math.hypot(dx, dy)), W = w; w = Math.min(w, d * .4); const nx = -dy / d, ny = dx / d, g = cx.createLinearGradient(x0, y0, b.x, b.y); g.addColorStop(0, `rgba(${c},.75)`); g.addColorStop(1, `rgba(${c},.2)`); cx.fillStyle = g; cx.beginPath(); cx.moveTo(x0 + nx * w * .12, y0 + ny * w * .12); cx.lineTo(b.x + nx * w, b.y + ny * w); cx.lineTo(b.x - nx * w, b.y - ny * w); cx.lineTo(x0 - nx * w * .12, y0 - ny * w * .12); cx.fill();
  cx.lineWidth = w * .12; for (let i = 0; i < 4; i++) { const e = calm.matches ? (i + .5) / 4 : 1 - (t / 620 + i / 4) % 1, u = w * e; cx.strokeStyle = `rgba(${c},${.6 * (1 - e) + .1})`; cx.beginPath(); cx.moveTo(x0 + dx * e + nx * u, y0 + dy * e + ny * u); cx.lineTo(x0 + dx * e - nx * u, y0 + dy * e - ny * u); cx.stroke(); }
  cx.globalAlpha = .4; cx.drawImage(glow(c), b.x - W * 2, b.y - W * 2, W * 4, W * 4); cx.globalAlpha = 1;   // whoever is inside has to be seen
}
function shine(cx, t) {   // everything that gives light, over the darkness
  const p = E && E.p, c = on && TONE[on.kind].glow; cx.save(); cx.globalCompositeOperation = 'lighter'; for (const d of drops) column(cx, d.x, d.y, 1 - clamp((t - d.t0) / 1600), '170,235,205');
  if (p) {
    if (p.ray > 0) column(cx, p.x, p.y, p.ray, c); if (p.hole > 0) { cx.globalAlpha = .5 * p.hole; cx.drawImage(glow(c), p.x - 60, p.y - 30, 120, 56); cx.globalAlpha = 1; } if (E.beam) cone(cx, ...E.tip, E.beam, 5 + 13 * E.beam.k, c, t);
    cx.globalCompositeOperation = 'source-over'; if (p.steam > 0) for (let i = 0; i < 7; i++) { const r = 20 + 46 * (1 - p.steam) + i * 3, u = i * 1.9; cx.globalAlpha = .55 * p.steam; cx.drawImage(glow('205,218,220'), p.x + Math.cos(u) * r * .8 - r, p.y - 24 + Math.sin(u) * r * .4 - r, r * 2, r * 2); }
    if (p.ship >= 0 && p.ship < 7200) { const q = p.ship, x = p.x + (ease((q - 300) / 2100) - 1) * 620 + clamp((q - 5400) / 1500) ** 2 * 900, y = p.y - 262 + (calm.matches ? 0 : Math.sin(q / 420) * 3) - clamp((q - 5400) / 1500) ** 2 * 260; cx.globalAlpha = .3; cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(x, p.y, 120, 26, 0, 0, 7); cx.fill(); cx.globalAlpha = 1; cx.drawImage(Z.ship(1.3), Math.round(x) - 143, Math.round(y)); }
    if (E.sign && p.a > .5) { const age = t - E.sign.t0, k = Math.min(1, age / 150, (1900 - age) / 400); if (k > 0) { const w = E.sign.txt.length * 6.4; cx.globalAlpha = k; cx.fillStyle = 'rgba(3,8,6,.78)'; cx.fillRect(Math.round(p.x - w / 2) - 5, Math.round(p.y - p.up) - (on.kind === 'gris' ? 89 : 112), w + 9, 14); Z.write(cx, E.sign.txt, Math.round(p.x - w / 2), Math.round(p.y - p.up) - (on.kind === 'gris' ? 85 : 108), 1, `rgb(${c})`); } else if (age > 1900) E.sign = null; }
  }
  cx.restore();
}
function veil(cx, cv, z, ox, oy, t) {   // on the map, after the lamps of the station
  const k = E ? E.k : 0; if (k > .01) {
    const Q = TONE[on.kind], p = E.p, me = G.actors[G.me], L = people(), beat = calm.matches ? .6 : .5 + .5 * Math.sin(t / 900), drift = calm.matches ? 0 : t, spot = (x, y, r, c, a) => { dg.globalAlpha = a; dg.drawImage(glow(c), x - r, y - r, r * 2, r * 2); }; buffers(cv);
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'source-over'; dg.globalAlpha = 1; dg.fillStyle = shadeOf(k); dg.fillRect(0, 0, dark.width, dark.height); dg.setTransform(z / LOW, 0, 0, z / LOW, ox / LOW, oy / LOW); dg.globalCompositeOperation = 'lighter';
    for (const [x, y, w] of World.DOORS) spot((x + w / 2) * T, (y + .5) * T, 88, Q.lamp, .5 * k * beat); if (me && !me.gone) spot(me.x, me.y - 14, 125, '205,212,205', .4 * k); for (const q of L) spot(q.x, q.y - 14, 66, '205,212,205', .4 * k); if (p && p.a > 0) spot(p.x, p.y - 34, 165, Q.glow, .75 * k * p.a); if (E.beam) spot(E.beam.x, E.beam.y, 120, Q.glow, .8 * k);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'multiply'; cx.imageSmoothingEnabled = true; cx.drawImage(dark, 0, 0, dark.width * LOW, dark.height * LOW);
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, mist.width, mist.height); mg.save(); mg.setTransform(z / LOW, 0, 0, z / LOW, ox / LOW, oy / LOW); mg.clip(outline()); layer('black', drift * .008, drift * .003, 2.4, .6 * k, PW, PH); layer(on.kind, -drift * .013, drift * .005, 1.9, .55 * k, PW, PH);
    mg.globalCompositeOperation = 'destination-out'; const open = (x, y, w, h, a) => { mg.globalAlpha = a; mg.drawImage(glow(Q.glow), x - w / 2, y - h / 2, w, h); }; for (const q of L) open(q.x, q.y - 16, 90, 90, .6); if (p && p.a > 0) open(p.x, p.y - p.up - 40, 150, 170, .85 * p.a); mg.restore();
    cx.globalCompositeOperation = 'source-over'; cx.drawImage(mist, 0, 0, mist.width * LOW, mist.height * LOW); cx.imageSmoothingEnabled = false; cx.setTransform(z, 0, 0, z, ox, oy);
  }
  shine(cx, t);
}
function words(label, t) {   // over the names: fright, stars after a crash, and what El Juez and Mao Merin say
  if (!on) return; for (const a of Object.values(G.actors)) if (a.fx && !a.gone) signs(label, a.x, a.y, a.fx, t);
  for (const id in STAFF) { const o = staff(id, t), c = E.cries.get(id); if (!o || o.gone) continue; if (o.fx) signs(label, o.x, o.y, o.fx, t); if (c && t < c.t1) label(o.x, o.y - 54, '', '#190f02', { bubble: true, loud: true, lines: [c.txt] }); }
}
function signs(label, x, y, fx, t) { if (fx.mark) label(x, y - 50, '!', '#ffd34a', { size: 18, plain: true, raw: true }); if (fx.stars) for (let i = 0; i < 3; i++) { const u = (calm.matches ? 0 : t / 170) + i * 2.1; label(x + Math.cos(u) * 11, y - (fx.lie ? 18 : 42) + Math.sin(u) * 4, '+', '#ffd34a', { size: 11, plain: true, raw: true }); } }
function scrawl(cx, q, x, y, z) {   // the screens of the station speak his language
  if (!on || q.raw || E.k < .4) return false; const s = (q.size || 10) * z * .062, txt = q.txt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\d/g, d => 'qwrtpsdfgh'[d]); Z.write(cx, txt, x - txt.length * 3.2 * s, y - 3.5 * s, s, q.col); return true;
}
// through the eyes of someone: the ceiling is low, so he is drawn as tall as it allows
const SIZE = { gris: .66, emperador: .52 };
function stand(L, see) {
  const p = E && E.p; if (!p || p.a < .5 || p.sink > .7) return; const s = SIZE[on.kind], up = Math.min(24, p.up * .35), b = E.beam; let art = null;
  L.push({ c: v => (art = Z.sprite(on.kind, see(p.dir, v), p.leg, p.gun, p.tilt, p.shut)), x: p.x, y: p.y, tall: Z.CH * s, wide: Z.CW * s, foot: (Z.CH - Z.FLOOR) * s, lift: up, glow: true });
  if (b) L.push({ x: (p.x + b.x) / 2, y: (p.y + b.gy) / 2, paint: g => { const q = FP.at(p.x, p.y, up), to = FP.at(b.x, b.gy, b.up); if (!q || !to || !art) return; g.globalCompositeOperation = 'lighter'; cone(g, q.x + (art.tip[0] + Z.MID - Z.CW / 2) * s * q.k, q.y + art.tip[1] * s * q.k, to, (5 + 13 * b.k) * to.k, TONE[on.kind].glow, performance.now()); } });   // between the two, so that whoever is in front covers it
}
function haze(cx, cv, ang, t) {
  const k = E ? E.k : 0; if (k > .01) {
    buffers(cv); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'multiply'; cx.fillStyle = shadeOf(k, 1.5); cx.fillRect(0, 0, cv.width, cv.height); if (E.ang == null) { E.ang = ang; E.turn = 0; } E.turn += Math.atan2(Math.sin(ang - E.ang), Math.cos(ang - E.ang)); E.ang = ang; const w = mist.width, h = mist.height, turn = -E.turn * w / 1.3, drift = calm.matches ? 0 : t;
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, w, h); layer('black', turn + drift * .006, 0, .6, .5 * k, w, h); layer(on.kind, turn * 1.15 - drift * .01, h * .2, .42, .42 * k, w, h); cx.globalCompositeOperation = 'source-over'; cx.imageSmoothingEnabled = true; cx.drawImage(mist, 0, 0, w * LOW, h * LOW); cx.imageSmoothingEnabled = false;
  }
  if (on && on.phase === 'ship' && on.who === G.me) { cx.globalAlpha = .9 * ease(since() / RAISE) * (1 - clamp((since() - RAISE - 1500) / 1000)); cx.fillStyle = `rgb(${TONE[on.kind].glow})`; cx.fillRect(0, 0, cv.width, cv.height); cx.globalAlpha = 1; }   // from inside the beam
}

const Invader = window.Invader = { set, step, holds, staff, paint, veil, words, scrawl, stand, haze, get black() { return E ? E.b : 0; }, get spot() { return E && E.p && E.p.a > .3 ? E.p : null; }, get state() { return { on, E }; }, get spared() { return on && on.phase === 'sweep' && E && E.run ? E.run.V.filter(v => !(v.id in STAFF) && v.m !== 'gone').map(v => v.id) : []; } };   // spared: whoever he has not lifted yet
})();
