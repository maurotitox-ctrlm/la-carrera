// Ultron: he wanders around the station minding other people's business, and comes back to the Salon when someone enters it.
// Every page works out his walk from the relay's clock, so everyone sees him in the same place and his steps are never sent.
// The relay only says when he was called back and when he was free again (Live.npc). What he hears and says comes from the
// owner's computer (ultron/ultron.py); without it he still walks, but he does not talk.
(() => {
const { T } = World, G = Game, S2 = Sprites;
const SLOT = 8e4, WALK = .046, BACK = .1, PAUSE = 1400, POST = [13, 37];   // one errand every 80 s: longer than the longest walk
const PLACES = [
  { act: 'beer', at: [14, 34], dir: 'd', says: ['No necesito beber. Me gusta el gesto.', 'Una más y vuelvo a vigilar.'] },
  { act: 'beer', at: [24, 14], dir: 'd', says: ['Desde aquí se ve quién entra y quién sale.'] },
  { act: 'smoke', at: [37, 8], dir: 'r', says: ['La ola viene puntual. Ustedes no.', 'Un minuto más y sigo.'] },
  { act: 'smoke', at: [24, 35], dir: 'd', says: ['Nadie en la puerta. Todavía.'] },
  { act: 'code', at: [34, 13], dir: 'd', hide: true, says: ['Compila. Qué raro.', 'Esto no lo ha visto nadie.'] },
  { act: 'code', at: [14, 14], dir: 'd', hide: true, says: ['Un cambio pequeño. Nadie lo va a notar.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Interesante.', 'Contraseña en un papel. Clásico.', 'Lleva días sin moverse.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Anotado.', 'Yo ordenaría este escritorio.'] },
  { act: 'note', at: [42, 23], dir: 'd', hide: true, says: ['Hay menos cápsulas que promesas.'] },
  { act: '', at: [8, 8], dir: 'u', who: 'juez', says: ['¿Y a usted quién lo audita?'], back: 'Siguiente caso.' },
  { act: '', at: [40, 38], dir: 'u', who: 'mao', says: ['Muéstrame los archivos que no están en la lista.'], back: 'Todos están en la lista.' },
  { act: '', at: [28, 27], dir: 'u', says: ['Sé quién va a ganar. No voy a decirlo.'] },
  { act: '', at: [3, 19], dir: 'u', says: ['El sombrero se queda.'] },
];
const CAUGHT = ['No era nada.', 'Solo pasaba por aquí.', '¿Necesitas algo?'], EYES = { '': '#ffaa33', oye: '#7fe0cf', piensa: '#ffd34a', habla: '#fff4d8' };
const heading = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'), OTHER = { l: 'r', r: 'l', u: 'd', d: 'u' };
const dice = (k, n) => { let h = Math.imul(k ^ 0x5bd1e995, 0x85ebca6b) + Math.imul(n + 1, 0x27d4eb2f) | 0; h = Math.imul(h ^ h >>> 15, 0xc2b2ae35); h = Math.imul(h ^ h >>> 13, 0x85ebca6b); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
const mid = ([x, y]) => [x * T + 12, y * T + 18], tile = (x, y) => [Math.floor(x / T), Math.floor((y - 4) / T)];
const trim = (m, n) => { if (m.size > n) m.delete(m.keys().next().value); };

// ---------------------------------------------------------------- where he is
const errands = new Map(), legs = new Map();
function errand(k) {   // all the places in a different order every round, the same one for everybody
  let e = errands.get(k); if (e) return e; const N = PLACES.length, b = Math.floor(k / N), p = PLACES.map((q, i) => [dice(b * N + i, 7), q]).sort((a, c) => a[0] - c[0])[k - b * N][1]; let at = p.at;
  if (p.desk) { const L = G.state.players.filter(q => !q.ceo && G.actors[q.id]), a = L.length && G.actors[L[Math.floor(dice(k, 3) * L.length)].id]; at = a ? [a.desk.sx, a.desk.sy + 1] : [23, 26]; }
  e = { ...p, k, at: World.nearest(...at), line: p.says[Math.floor(dice(k, 5) * p.says.length)] }; errands.set(k, e); trim(errands, 40); return e;
}
function leg(t0, from, to, speed, sly) {   // sly: halfway he stops and looks behind him
  const id = [t0, Math.round(from[0]), Math.round(from[1]), to, speed].join(); let g = legs.get(id); if (g) return g;
  const pts = [[...from, 0]]; let sum = 0; for (const q of World.path(...tile(...from), ...to)) { const [x, y] = mid(q), p = pts[pts.length - 1], d = Math.hypot(x - p[0], y - p[1]); if (d > .5) pts.push([x, y, sum += d]); }
  g = { t0, pts, sum, speed, stop: sly != null && sum > 220 ? sum * (.35 + .3 * dice(sly, 9)) : 0 }; g.ms = sum / speed + (g.stop ? PAUSE : 0); legs.set(id, g); trim(legs, 40); return g;
}
function along(g, t) {
  const ms = Math.max(0, t - g.t0); let d = ms * g.speed, back = false; if (g.stop && d > g.stop) { const w = ms - g.stop / g.speed; back = w < PAUSE; d = back ? g.stop : d - PAUSE * g.speed; }
  const L = g.pts, end = L[L.length - 1]; if (d >= g.sum) return { x: end[0], y: end[1], dir: '', moving: false, done: ms - g.ms };
  let i = 1; while (L[i][2] < d) i++; const [ax, ay, a] = L[i - 1], [bx, by, b] = L[i], k = (d - a) / (b - a), dir = heading(bx - ax, by - ay); return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dir: back ? OTHER[dir] : dir, moving: !back, done: -1, d };
}
const post = () => World.nearest(...POST);
function roam(t, r) {   // r: when he was last free to leave the Salon
  const k = Math.floor(t / SLOT), s = k * SLOT, e = errand(k);
  if (r > s) return { ...along(leg(r, mid(post()), e.at, WALK, k), t), e };
  const o = r > s - SLOT ? roam(s - 1, r) : null; return { ...along(leg(s, o ? [o.x, o.y] : mid(errand(k - 1).at), e.at, WALK, k), t), e };
}
function where(t, g) {
  g = g || { c: 0, r: 0, w: 0 }; if (!g.c) return roam(t, 0); if (t < g.c) return roam(t, g.w || 0); if (g.r && t >= g.r) return roam(t, g.r);
  const o = roam(g.c, g.w || 0); return { ...along(leg(g.c, [o.x, o.y], post(), BACK), t), home: true };
}

// ---------------------------------------------------------------- how he looks: a robot in a long coat and a hat
const W = 34, H = 46, FOOT = 43, drawn = new Map();
function art(dir, fr, act, eye, beat) {
  const id = [dir, fr, act, eye, beat].join(); let c = drawn.get(id); if (c) return c; if (drawn.size > 400) drawn.clear();
  c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (dir === 'l') { g.translate(W, 0); g.scale(-1, 1); }
  const side = dir === 'l' || dir === 'r', up = dir === 'u', r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); }, st = [0, 2, 0, -2][fr], C = '#3b3542', D = '#28242e', L = '#544c5e', M = '#8b959c';
  if (side) { r(14 - st, 38, 4, 5, '#2c3238'); r(14 + st, 38, 5, 5, '#4a525a'); } else { r(11, 38 - (st > 0 ? 1 : 0), 4, 5, '#4a525a'); r(18, 38 - (st < 0 ? 1 : 0), 4, 5, '#3a4148'); }
  const x = side ? 11 : 9, w = side ? 11 : 15; r(x, 19, w, 20, C); r(x, 19, 2, 20, L); r(x + w - 2, 19, 2, 20, D); r(x - 1, 34, w + 2, 5, C); r(x - 1, 38, w + 2, 1, D); r(x, 28, w, 2, D);   // the coat and its belt
  if (!side && !up) { r(16, 20, 1, 19, D); r(15, 28, 3, 2, '#c08a1c'); }
  if (up) r(16, 30, 1, 9, D);
  if (!side) { r(6, 20, 3, 12, D); r(24, 20, 3, 12, D); r(6, 32, 3, 3, M); if (!act) r(24, 32, 3, 3, M); } else if (!act) { r(15, 21, 4, 11, D); r(15, 32, 4, 3, M); }
  r(12, 7, 10, 11, M); r(12, 7, 2, 11, '#aab3b9'); r(20, 7, 2, 11, '#697279'); if (!up) { r(side ? 15 : 13, 10, side ? 7 : 8, 3, '#0d1114'); r((side ? 16 : 13) + (side ? beat % 3 : [0, 2, 4, 2][beat]), 11, 4, 1, eye); r(side ? 18 : 14, 15, side ? 4 : 6, 1, '#59626a'); }
  r(10, 16, 14, 4, C); r(10, 16, 2, 4, L); if (!up) r(side ? 18 : 15, 17, side ? 5 : 4, 3, D);   // the collar, up
  r(8, 5, 18, 2, D); r(11, 0, 12, 5, C); r(11, 0, 12, 1, L); r(11, 4, 12, 1, '#8a4a2a');
  if (act === 'beer') { const y = beat === 3 ? 13 : 24; r(20, y + 5, 6, 3, D); r(25, y, 5, 8, '#e0a92c'); r(25, y, 1, 8, '#ffd970'); r(25, y - 2, 5, 2, '#fff4d8'); r(30, y + 2, 1, 4, '#c9b98a'); r(24, y + 5, 2, 3, M); }
  if (act === 'smoke') { r(21, 21, 4, 3, D); r(23, 17, 3, 4, M); r(22, 15, 5, 1, '#e9e5da'); r(27, 15, 1, 1, beat % 2 ? '#ff8a4a' : '#c8413b'); for (let i = 0; i < 3; i++) r(27 + (beat + i) % 3, 12 - i * 4 - beat % 2, 2, 2, `rgba(205,210,215,${.32 - i * .08})`); }
  if (act === 'code') { r(20, 27, 4, 3, D); r(23, 27, 3, 3, M); r(22, 17, 12, 9, '#1c5a58'); r(23, 18, 10, 7, '#0b1c1e'); for (let i = 0; i < 3; i++) r(24, 19 + i * 2, 3 + (beat * 3 + i * 2) % 6, 1, i % 2 ? '#ffaa33' : '#7fe0cf'); }
  if (act === 'note') { r(20, 25, 4, 3, D); r(24, 21, 7, 9, '#e9e5da'); for (let i = 0; i < 3; i++) r(25, 23 + i * 2, i < beat ? 5 : 2, 1, '#8a7f6a'); r(23, 26, 2, 3, M); }
  S2.outline(c); drawn.set(id, c); return c;
}

// ---------------------------------------------------------------- what game.js draws
function wrap(s, n = 28) { const L = ['']; for (const q of String(s).split(/\s+/)) { const i = L.length - 1; if ((L[i] + ' ' + q).trim().length <= n) L[i] = (L[i] + ' ' + q).trim(); else L.push(q); } return L.filter(Boolean).slice(0, 7); }
let pos = null, last = 0, walk = 0, answer = null, voice = null, talk = 0;
const people = () => Object.values(G.actors).filter(a => (a.online || a.p.id === G.me) && !G.taken(a.p.id));
const closest = (q, far) => people().map(a => [Math.hypot(a.x - q.x, a.y - q.y), a]).filter(o => o[0] < far).sort((a, b) => a[0] - b[0]).map(o => o[1])[0];
function body(t) {
  if (!G.state || !G.state.players) return []; const live = window.Live, g = live && live.npc, q = where(live ? live.now() : Date.now(), g), dt = Math.min(100, t - last); last = t; answer = null;
  if (!pos || Math.hypot(q.x - pos.x, q.y - pos.y) > 90) pos = { x: q.x, y: q.y }; else { const k = 1 - Math.exp(-dt / 70); pos.x += (q.x - pos.x) * k; pos.y += (q.y - pos.y) * k; }   // the news that someone came in arrives a moment late
  walk = q.moving ? walk + dt * (q.home ? .055 : .038) : 0; let dir = q.dir || 'd', act = '', said = null, loud = false;
  if (q.home) { if (!q.moving) { const a = closest(q, 420); dir = a ? heading(a.x - q.x, a.y - q.y) : 'l'; } }
  else if (q.done >= 0) {
    const e = q.e, a = e.hide && closest(q, 72); dir = e.dir; act = e.act;
    if (a) { act = ''; dir = heading(a.x - q.x, a.y - q.y); said = CAUGHT[e.k % CAUGHT.length]; }   // caught: he puts it away
    else { if (q.done > 2500 && q.done < 7500) said = e.line; if (e.who && q.done > 8200 && q.done < 12500) answer = { id: e.who, lines: wrap(e.back) }; }
  }
  if (voice && t < voice.t) { said = voice.x; loud = true; }
  const s = g && g.on ? g.s || '' : '', eye = EYES[t < talk ? 'habla' : s] || EYES[''], beat = G.calm.matches ? 0 : Math.floor(t / 420) % 4, fr = q.moving ? Math.floor(walk / 7) % 4 : 0;
  return [{ id: 'ultron', name: 'ULTRON', ink: '#9fe0d4', c: art(dir, fr, act, eye, beat), face: d => art(d, fr, act, eye, beat), dir, x: pos.x, y: pos.y, dx: 17, top: FOOT, high: 50, base: pos.y, tag: 49, deep: pos.y, lift: 0, act, said: said && wrap(said), loud }];
}
G.ITEMS.push({ k: 'ultron', name: 'Hablar con Ultron', r: 38, get off() { return !pos; }, get x() { return pos ? (pos.x - 12) / T : -99; }, get y() { return pos ? (pos.y - 12) / T : -99; }, get at() { if (!pos) return POST; const [x, y] = tile(pos.x, pos.y); return [[x - 1, y], [x + 1, y], [x, y + 1], [x, y - 1]].find(q => World.free(...q)) || [x, y]; } });

// ---------------------------------------------------------------- talking to him
const WHY = { ultron: 'Ultron se desconectó. Intenta más tarde.', rapido: 'Espera un momento antes de escribirle otra vez.', vacio: 'Escribe algo primero.', salon: 'Para hablar con Ultron tienes que estar en el Salón.' };
function panel() {
  const L = window.Live, g = L && L.npc, on = !!(g && g.on), quiet = on && g.q > L.now(), here = G.room === 'salon', mine = L && L.id && L.id === G.me;
  const note = '<small>Cuando está en la voz, lo que se dice se convierte en texto en el computador de Mauro y ese texto va a Claude, que piensa la respuesta. El audio no se guarda.</small>';
  const html = !on ? '<p>Ahora no puede conversar: el computador donde piensa no está conectado. Mientras tanto sigue dando vueltas por la estación.</p>'
    : !mine ? '<p>Para conversar con él, entra con tu personaje. Pide tu enlace con <b>!entrar</b> en el grupo.</p>'
    : !here ? '<p>Conversa en el Salón. Cuando alguien entra, él vuelve.</p><div class="row"><button class="btn main" id="ugo">Ir al Salón</button></div>'
    : `<p>${quiet ? 'Está en silencio.' : L.V.on ? 'Te está oyendo. Si hay más personas, di su nombre para que responda.' : 'Háblale por voz o escríbele.'}</p>${L.V.on || quiet ? '' : '<div class="row"><button class="btn main" id="uvo">Hablar por voz</button></div>'}${quiet ? '' : '<form id="uf"><label for="uq">Escríbele</label><div class="row"><input id="uq" maxlength="300" autocomplete="off" enterkeyhint="send"><button class="btn">Enviar</button></div></form>'}<div class="row"><button class="btn" id="uno">${quiet ? 'Dejar que hable' : 'Silenciarlo 10 minutos'}</button></div>${note}`;
  UI.show('ultron', 'Ultron', html); const $ = id => document.getElementById(id), oops = e => UI.toast(WHY[e.message] || 'No se pudo. Intenta de nuevo.');
  if ($('ugo')) $('ugo').onclick = () => { UI.close(); G.walkTo('salon'); };
  if ($('uvo')) $('uvo').onclick = () => { UI.close(); UI.voice(); };
  if ($('uno')) $('uno').onclick = () => L.act('npc', 'quiet', { on: !quiet }).then(() => UI.close()).catch(oops);
  if ($('uf')) $('uf').onsubmit = e => { e.preventDefault(); const x = $('uq').value.trim(); if (!x) return oops({ message: 'vacio' }); L.act('npc', 'ask', { x }).then(() => { L.say(x); UI.close(); }).catch(oops); };
}

window.Ultron = { panel, body, where, errand, art, SLOT, PLACES, reply: id => (answer && answer.id === id ? answer.lines : null), say(x) { voice = { x, t: performance.now() + 2500 + Math.min(9e3, x.length * 65) }; }, get pos() { return pos; }, get talk() { return talk; }, set talk(v) { talk = v; } };
})();
