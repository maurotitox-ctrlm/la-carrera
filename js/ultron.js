// Ultron: he wanders around the station minding other people's business, and comes back to the Salon when someone enters it.
// Every page works out his walk from the relay's clock, so everyone sees him in the same place and his steps are never sent.
// The relay only says when he was called back and when he was free again (Live.npc). What he hears and says comes from the
// owner's computer (ultron/ultron.py); without it he still walks, but he does not talk.
(() => {
const { T } = World, G = Game, { art, dice, FOOT } = Robot;   // his body: robot.js
const SLOT = 8e4, WALK = .046, BACK = .1, SENT = .08, RUN = .125, PAUSE = 1400, POST = [13, 37];   // one errand every 80 s: longer than the longest walk
const PLACES = [
  { act: 'beer', at: [14, 34], dir: 'd', says: ['No necesito beber. Me gusta el gesto.', 'Una más y vuelvo a vigilar.'] },
  { act: 'beer', at: [24, 14], dir: 'd', says: ['Desde aquí se ve quién entra y quién sale.'] },
  { act: 'smoke', at: [37, 8], dir: 'r', says: ['La ola viene puntual. Ustedes no.', 'Un minuto más y sigo.'] },
  { act: 'smoke', at: [24, 35], dir: 'd', says: ['Nadie en la puerta. Todavía.'] },
  { act: 'code', at: [34, 13], dir: 'd', hide: true, says: ['Compila. Qué raro.', 'Esto no lo ha visto nadie.'] },
  { act: 'code', at: [14, 14], dir: 'd', hide: true, says: ['Un cambio pequeño. Nadie lo va a notar.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Interesante.', 'Contraseña en un papel. Clásico.', 'Lleva días sin moverse.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Anotado.', 'Yo ordenaría este escritorio.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Presente. Lo anoto.', 'Hoy sí viniste.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Sigue. Yo solo miro.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Trabajas con público. Conmigo.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Verificado. Por ahora.'] },
  { act: 'note', desk: true, dir: 'u', hide: true, says: ['Esta pantalla dice más que tú.'] },
  { act: 'note', at: [42, 23], dir: 'd', hide: true, says: ['Hay menos cápsulas que promesas.'] },
  { act: '', at: [8, 8], dir: 'u', who: 'juez', says: ['¿Y a usted quién lo audita?'], back: 'Siguiente caso.' },
  { act: '', at: [40, 38], dir: 'u', who: 'mao', says: ['Muéstrame los archivos que no están en la lista.'], back: 'Todos están en la lista.' },
  { act: '', at: [28, 27], dir: 'u', says: ['Sé quién va a ganar. No voy a decirlo.'] },
  { act: '', at: [3, 19], dir: 'u', says: ['El espejo no miente. Se queda corto.'] },
];
const CAUGHT = ['Nada que puedas entender.', 'Observaba. Sigue con lo tuyo.', 'Caminas como si nadie te oyera.'], EYES = { '': '#ff4438', oye: '#7fe0cf', piensa: '#ffd34a', habla: '#fff4d8' };
// when the intruder comes he does not change his plans: [from, to, lines], in ms since the lights went out or since the visit changed phase
const CALM = { fall: [2600, 6400, ['Lo sabía.', 'Puntual.', 'Ya era hora.']], here: [11600, 15600, ['Lo estaba esperando.', 'Tardaste.', 'Otra vez tú.']], hunt: [900, 4600, ['Interesante elección.', 'Yo habría elegido igual.']], ship: [900, 4600, ['Uno menos.', 'No lo extrañaré.']], leave: [1500, 5600, ['Previsible.', 'Todo según lo calculado.', 'Se llevó lo reemplazable.']] };
function unmoved(now) {
  const v = window.Invader && Invader.state.on; if (!v) return null; const at = (k, t0) => { if (!CALM[k]) return null; const [a, b, L] = CALM[k], m = now - t0; return m >= a && m < b ? L[Math.floor(dice(v.seed | 0, 41 + a) * L.length)] : null; };
  return v.phase === 'sweep' ? at('fall', v.at) || at('here', v.at) : at(v.phase, v.from) || null;
}
const heading = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'), OTHER = { l: 'r', r: 'l', u: 'd', d: 'u' };
const mid = ([x, y]) => [x * T + 12, y * T + 18], tile = (x, y) => [Math.floor(x / T), Math.floor((y - 4) / T)];
const trim = (m, n) => { if (m.size > n) m.delete(m.keys().next().value); };

// ---------------------------------------------------------------- where he is
const errands = new Map(), legs = new Map();
function errand(k) {   // all the places in a different order every round, the same one for everybody
  let e = errands.get(k); if (e) return e; const N = PLACES.length, b = Math.floor(k / N), p = PLACES.map((q, i) => [dice(b * N + i, 7), q]).sort((a, c) => a[0] - c[0])[k - b * N][1]; let at = p.at, owner = '';
  if (p.desk) { const L = G.state.players.filter(q => !q.ceo && G.actors[q.id]), a = L.length && G.actors[L[Math.floor(dice(k, 3) * L.length)].id]; owner = a ? a.p.id : ''; at = a ? [a.desk.sx, a.desk.sy + 1] : [23, 26]; }
  e = { ...p, k, owner, at: World.nearest(...at), line: p.says[Math.floor(dice(k, 5) * p.says.length)] }; errands.set(k, e); trim(errands, 40); return e;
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
// sent somewhere by those who talk to him (ultron/cuerpo.py): g.o is the last order. When its time is over he goes back to his post
const back = (t, g) => { const o = loose(g.c, g.w || 0, g); return { ...along(leg(g.c, [o.x, o.y], post(), BACK), t), home: true }; };
function from(g) { if (g.o.f || g.o.t < g.c) return g.o.f || mid(post()); const q = back(g.o.t, g); return [q.x, q.y]; }
function told(t, g) {
  const o = g.o; if (!o || t < o.t) return null; const go = leg(o.t, from(g), o.at, o.run ? RUN : SENT); if (t < o.u) return { ...along(go, t), o };
  const end = along(go, o.u); return { ...along(leg(o.u, [end.x, end.y], post(), RUN), t), home: true };
}
const left = (r, g) => { const q = told(r, g); return q ? [q.x, q.y] : mid(post()); };   // where he was when the Salon emptied
function roam(t, r, g) {   // r: when he was last free to leave the Salon
  const k = Math.floor(t / SLOT), s = k * SLOT, e = errand(k);
  if (r > s) return { ...along(leg(r, left(r, g), e.at, WALK, k), t), e };
  const o = r > s - SLOT ? roam(s - 1, r, g) : null; return { ...along(leg(s, o ? [o.x, o.y] : mid(errand(k - 1).at), e.at, WALK, k), t), e };
}
function loose(t, r, g) {   // nobody in the Salon since r: what he was told to do goes first, then he wanders
  const o = g.o; if (o && o.u > r && t >= o.t) { if (t < o.u) return told(t, g); r = o.u; } return roam(t, r, g);
}
function where(t, g) {
  g = g || { c: 0, r: 0, w: 0 }; if (!g.c) return roam(t, 0, g); if (t < g.c) return loose(t, g.w || 0, g); if (g.r && t >= g.r) return loose(t, g.r, g);
  const q = g.o && g.o.t >= g.c && told(t, g); return q || back(t, g);
}

// ---------------------------------------------------------------- what game.js draws
const SIGN = { saluda: 'hola', aplaude: 'aplauso' }, HELD = ['beer', 'smoke', 'code', 'note'], seats = new Map();
function seated(c) {   // the same drawing without the shins
  let s = seats.get(c); if (s) return s; if (seats.size > 60) seats.clear(); s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const g = s.getContext('2d');
  g.drawImage(c, 0, 0, c.width, 32, 0, 8, c.width, 32); g.drawImage(c, 0, 40, c.width, 6, 0, 40, c.width, 6); seats.set(c, s); return s;
}
function gesture(o, ms) {   // what he does once he is there. ms: since he arrived
  const still = G.calm.matches, k = Math.floor(ms / 300), a = closest({ x: pos.x, y: pos.y }, 420), look = o.d || (a ? heading(a.x - pos.x, a.y - pos.y) : 'd'), out = { dir: look, act: HELD.includes(o.act) ? o.act : '', sign: SIGN[o.act] || '', low: o.act === 'sienta', lift: 0, fr: 0 };
  if (still) return out; if (o.act === 'baila') Object.assign(out, { dir: 'dldrdudr'[k % 8], fr: k % 2 ? 1 : 3, lift: Math.abs(Math.sin(ms / 300 * Math.PI)) * 4 });
  if (o.act === 'salta') out.lift = Math.abs(Math.sin(ms / 230)) * 13; if (o.act === 'gira') out.dir = 'dlur'[Math.floor(ms / 130) % 4]; return out;
}
function wrap(s, n = 28) { const L = ['']; for (const q of String(s).split(/\s+/)) { const i = L.length - 1; if ((L[i] + ' ' + q).trim().length <= n) L[i] = (L[i] + ' ' + q).trim(); else L.push(q); } return L.filter(Boolean).slice(0, 7); }
let pos = null, last = 0, walk = 0, answer = null, voice = null, talk = 0, peer = { n: -1, t: 0 };
const people = () => Object.values(G.actors).filter(a => (a.online || a.p.id === G.me) && !G.taken(a.p.id));
const closest = (q, far) => people().map(a => [Math.hypot(a.x - q.x, a.y - q.y), a]).filter(o => o[0] < far).sort((a, b) => a[0] - b[0]).map(o => o[1])[0];
function body(t) {
  if (!G.state || !G.state.players) return []; const live = window.Live, g = live && live.npc, now = live ? live.now() : Date.now(), n = Robot.age(now), q = where(now, g), dt = Math.min(100, t - last); last = t; answer = null;
  const hunt = window.Fantasma && Fantasma.chase(pos || q, t, dt);   // on this screen he is after whoever has not said who they are
  if (hunt) {
    pos = { x: hunt.x, y: hunt.y }; walk = hunt.moving ? walk + dt * .055 : 0; const fr = hunt.moving ? Math.floor(walk / 7) % 4 : 0, beat = G.calm.matches ? 0 : Math.floor(t / 420) % 4, draw = d => art(d, fr, '', EYES[hunt.said ? 'habla' : ''], beat, n);
    return [{ id: 'ultron', name: 'ULTRON', ink: '#9fe0d4', c: draw(hunt.dir), face: draw, dir: hunt.dir, x: pos.x, y: pos.y, dx: 17, top: FOOT, high: 50, base: pos.y, tag: 49, deep: pos.y, lift: 0, sign: '', act: '', said: hunt.said ? wrap(hunt.said) : null, loud: true }];
  }
  const gone = q.e && q.e.owner && window.Fantasma && Fantasma.away(q.e.owner) && q.e.owner !== G.me ? q.e.owner : '';   // his errand is the desk of someone who is not connected: they go back to it, and he tells them
  if (gone) { const a = G.actors[gone]; if (!a.held && !G.taken(gone)) { a.next = t + 6e3; a.party = 0; if (!a.seat && !a.goingHome) G.sendHome(gone); } }
  if (!pos || Math.hypot(q.x - pos.x, q.y - pos.y) > 90) pos = { x: q.x, y: q.y }; else { const k = 1 - Math.exp(-dt / 70); pos.x += (q.x - pos.x) * k; pos.y += (q.y - pos.y) * k; }   // the news that someone came in arrives a moment late
  walk = q.moving ? walk + dt * (q.home ? .055 : .038) : 0; let dir = q.dir || 'd', act = '', said = null, loud = false, does = null;
  if (q.o && q.done >= 0) { if (q.o.act === 'fuera') { pos = null; return []; } does = gesture(q.o, q.done); dir = does.dir; act = does.act; }
  if (q.home) { if (!q.moving) { const a = closest(q, 420); dir = a ? heading(a.x - q.x, a.y - q.y) : 'l'; } }
  else if (q.done >= 0 && q.e) {
    const e = q.e, a = !gone && e.hide && closest(q, 72); dir = e.dir; act = e.act;
    if (a) { act = ''; dir = heading(a.x - q.x, a.y - q.y); said = CAUGHT[e.k % CAUGHT.length]; }   // caught: he puts it away
    else if (gone) { if (q.done > 900 && q.done < 6400) said = Fantasma.absent(gone, e.k); else if (q.done > 8400 && q.done < 13900) said = Fantasma.absent(gone, e.k + 7919); }
    else { if (q.done > 2500 && q.done < 7500) said = e.line; if (e.who && q.done > 8200 && q.done < 12500) answer = { id: e.who, lines: wrap(e.back) }; }
  }
  const evil = window.Invader && Invader.state.on, him = evil && Invader.spot, near = him && Math.hypot(him.x - pos.x, him.y - pos.y) < 130;
  if (near && evil.phase === 'sweep' && peer.n !== evil.n) peer = { n: evil.n, t: t + 3600 }; if (near && !q.moving && !act) dir = heading(him.x - pos.x, him.y - pos.y);
  if (evil) { said = t < peer.t ? 'Sigue de largo.' : unmoved(now); loud = !!said; answer = null; }
  if (voice && t < voice.t) { said = voice.x; loud = true; }
  const s = g && g.on ? g.s || '' : '', eye = EYES[t < talk ? 'habla' : s] || EYES[''], beat = G.calm.matches ? 0 : Math.floor(t / 420) % 4, fr = q.moving ? Math.floor(walk / 7) % 4 : does ? does.fr : 0, up = does ? does.lift : 0, draw = d => { const c = art(d, fr, act, eye, beat, n); return does && does.low ? seated(c) : c; };
  return [{ id: 'ultron', name: 'ULTRON', ink: '#9fe0d4', c: draw(dir), face: draw, dir, x: pos.x, y: pos.y, dx: 17, top: FOOT + up, high: does && does.low ? 42 : 50, base: pos.y, tag: 49, deep: pos.y, lift: up, sign: does ? does.sign : '', act, said: said && wrap(said), loud }];
}
G.ITEMS.push({ k: 'ultron', name: 'Hablar con Ultron', r: 38, get off() { return !pos; }, get x() { return pos ? (pos.x - 12) / T : -99; }, get y() { return pos ? (pos.y - 12) / T : -99; }, get at() { if (!pos) return POST; const [x, y] = tile(pos.x, pos.y); return [[x - 1, y], [x + 1, y], [x, y + 1], [x, y - 1]].find(q => World.free(...q)) || [x, y]; } });

// ---------------------------------------------------------------- talking to him
const WHY = { ultron: 'Ultron se desconectó. Intenta más tarde.', rapido: 'Espera un momento antes de escribirle otra vez.', vacio: 'Escribe algo primero.', salon: 'Para hablar con Ultron tienes que estar en el Salón.' };
function panel() {
  if (window.Fantasma && Fantasma.prey()) return UI.route('identificar');
  const L = window.Live, g = L && L.npc, on = !!(g && g.on), quiet = on && g.q > L.now(), here = G.room === 'salon', mine = L && L.id && L.id === G.me;
  const html = !on ? '<p>Ausente.</p>' : !mine ? '<div class="row"><button class="btn main" id="uin">Conectarme</button></div>' : !here ? '<div class="row"><button class="btn main" id="ugo">Ir al Salón</button></div>'
    : `${quiet ? '' : '<form id="uf"><div class="row"><input id="uq" maxlength="300" autocomplete="off" enterkeyhint="send" aria-label="Escribirle a Ultron" placeholder="Di algo"><button class="btn main">Enviar</button></div></form>'}<div class="row">${L.V.on || quiet ? '' : '<button class="btn" id="uvo">Hablar</button>'}<button class="btn" id="uno">${quiet ? 'Dejarlo hablar' : 'Callarlo'}</button></div>`;
  UI.show('ultron', 'Ultron', html); const $ = id => document.getElementById(id), oops = e => UI.toast(WHY[e.message] || 'No se pudo. Intenta de nuevo.');
  if ($('uin')) $('uin').onclick = () => { UI.close(); UI.join(); };
  if ($('ugo')) $('ugo').onclick = () => { UI.close(); G.walkTo('salon'); };
  if ($('uvo')) $('uvo').onclick = () => { UI.close(); UI.voice(); };
  if ($('uno')) $('uno').onclick = () => L.act('npc', 'quiet', { on: !quiet }).then(() => UI.close()).catch(oops);
  if ($('uf')) $('uf').onsubmit = e => { e.preventDefault(); const x = $('uq').value.trim(); if (!x) return oops({ message: 'vacio' }); L.act('npc', 'ask', { x }).then(() => { L.say(x); UI.close(); }).catch(oops); };
}

window.Ultron = { panel, body, where, errand, art, SLOT, PLACES, reply: id => (answer && answer.id === id ? answer.lines : null), say(x) { voice = { x, t: performance.now() + 2500 + Math.min(9e3, x.length * 65) }; }, get pos() { return pos; }, get talk() { return talk; }, set talk(v) { talk = v; } };
})();
