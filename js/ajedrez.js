// Chess at the table of the Salon: finding a rival, the board, the clocks, the ranking and practice against the computer.
// The relay checks every move and keeps the clocks (club.js); chess.js here is the same rules file, to show where a piece can go.
(() => {
const $ = id => document.getElementById(id), G = Game, esc = s => UI.esc(s), nm = id => Salon.nm(id), ready = () => Live.id && Live.id === G.me, src = document.currentScript.src, ver = new URL(src).search;
const TEMPO = { rapida: ['10 min', '10 minutos por jugador y 5 segundos más por jugada'], corta: ['5 min', '5 minutos por jugador y 3 segundos más por jugada'], larga: ['30 min', '30 minutos por jugador y 10 segundos más por jugada'], lenta: ['24 h por jugada', 'Sin prisa: cada quien tiene 24 horas para cada jugada'] };
const LEVEL = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil' }, PIECE = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
const WHY = { salon: 'Para proponer una partida tienes que estar en el Salón.', jugando: 'Ya tienes una partida con reloj en curso.', muchas: 'Llegaste al máximo de partidas a la vez.', repetida: 'Eso ya lo propusiste.', tarde: 'Esa partida ya no está disponible.', rival: 'Tu rival ya está en otra partida.', jugada: 'Esa jugada no se puede.', turno: 'No es tu turno.', fin: 'Esa partida ya terminó.', fase: 'El tablero acaba de cambiar.', op: 'El ajedrez todavía no está disponible. Recarga la página.' };
const END = { mate: 'jaque mate', abandono: 'abandono', tiempo: 'tiempo', ahogado: 'rey ahogado', material: 'faltan piezas para dar mate', repeticion: 'posición repetida tres veces', cincuenta: 'cincuenta jugadas sin capturas ni peones', acuerdo: 'acuerdo' };
let R = null, at = { k: 'home' }, sel = -1, promo = null, sure = 0, busy = false, turned = false, form = { tempo: 'rapida', to: '', rated: true }, level = 'medio';
const rules = async () => R || (R = await import('./chess.js' + ver)), slow = g => g.tempo === 'lenta', club = () => Live.chess, side = g => g.p.indexOf(Live.id), myTurn = g => ready() && side(g) === g.s.t;
const act = async (op, o) => { if (busy) return false; busy = true; try { await Live.act('chess', op, o); return true; } catch (e) { UI.toast(WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.'); return false; } finally { busy = false; paint(); } };

// ---------------------------------------------------------------- the pieces, drawn here
const ART = {
  p: '............. ............. .....###..... ....#####.... ....#####.... .....###..... ....#####.... .....###..... .....###..... ....#####.... ...#######... ..#########.. ..#########..',
  r: '............. ..##.###.##.. ..#########.. ..#########.. ...#######... ....#####.... ....#####.... ....#####.... ....#####.... ...#######... ..#########.. .###########. .###########.',
  n: '.....#.#..... ....#####.... ...#######... ..##o#######. .###########. .#####.#####. ..##..######. .....######.. ....######... ...#######... ..#########.. .###########. .###########.',
  b: '......#...... .....###..... ....###o#.... ...###o###... ...##o####... ...#######... ....#####.... .....###..... ....#####.... .....###..... ...#######... .###########. .###########.',
  q: '......#...... .#....#....#. .#...###...#. .##..###..##. .##.#####.##. ..#########.. ..#########.. ...#######... ....#####.... ....#####.... ...#######... ..#########.. .###########.',
  k: '......#...... .....###..... ......#...... ..##.###.##.. .#####o#####. .#####o#####. .###########. ..#########.. ...#######... ....#####.... ...#######... ..#########.. .###########.',
};
const INK = [['#ffeccb', '#fff9ea', '#d6ad74', '#2b1708'], ['#37304a', '#6d6390', '#211c2f', '#0a0810']], drawn = {};
function piece(p) {   // a picture for the page, kept after the first time
  if (drawn[p]) return drawn[p]; const c = document.createElement('canvas'), g = c.getContext('2d'), rows = ART[p.toLowerCase()].split(' '), [mid, lit, low, edge] = INK[p < 'a' ? 0 : 1], full = (x, y) => (rows[y] || '')[x] === '#'; c.width = c.height = 15;
  rows.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; g.fillStyle = edge; g.fillRect(x, y + 1, 3, 1); g.fillRect(x + 1, y, 1, 3); }));
  rows.forEach((r, y) => [...r].forEach((q, x) => { if (q !== '#') return; g.fillStyle = !full(x - 1, y) ? lit : !full(x + 1, y) || y === 12 ? low : mid; g.fillRect(x + 1, y + 1, 1, 1); })); return drawn[p] = c.toDataURL();
}
const icon = p => `<i class="pz" style="background-image:url(${piece(p)})"></i>`;

// ---------------------------------------------------------------- the board
// v = {s: position, last, black: seen from the black side, mine: may move now}
function board(v) {
  const go = v.mine && sel >= 0 ? new Set(R.moves(v.s, sel).map(m => m.t)) : new Set(), king = R.check(v.s) ? v.s.b.indexOf(v.s.t ? 'k' : 'K') : -1, can = v.mine ? new Set(R.moves(v.s).map(m => m.f)) : new Set();
  return `<div class="chess ${v.mine ? 'mine' : ''}" role="group" aria-label="Tablero">${Array.from({ length: 64 }, (_, i) => { const q = v.black ? 63 - i : i, p = v.s.b[q], c = i & 7, r = i >> 3, name = R.square(q);
    return `<button data-q="${q}" class="${(q + (q >> 3)) & 1 ? 'dk' : ''} ${v.last && v.last.includes(q) ? 'last' : ''} ${q === sel ? 'sel' : ''} ${go.has(q) ? (p === '.' ? 'to' : 'hit') : ''} ${q === king ? 'chk' : ''}" aria-label="${name}${p === '.' ? '' : `, ${PIECE[p.toLowerCase()]} ${p < 'a' ? 'blanco' : 'negro'}`}${go.has(q) ? ', se puede mover aquí' : ''}" ${can.has(q) || go.has(q) ? '' : 'aria-disabled="true"'}>${p === '.' ? '' : icon(p)}${c ? '' : `<small>${name[1]}</small>`}${r === 7 ? `<small class="f">${name[0]}</small>` : ''}</button>`; }).join('')}</div>`;
}
function touch(q, v, play) {   // first the piece, then the square
  if (!v.mine) return; const L = sel >= 0 ? R.moves(v.s, sel).filter(m => m.t === q) : [];
  if (L.length) { const f = sel; if (L[0].p) { promo = { f, t: q }; return paint(); } sel = -1; return play({ f, t: q }); }
  sel = q !== sel && R.side(v.s.b[q]) === v.s.t ? q : -1; promo = null; paint();
}
const crown = v => (promo ? `<div class="row crown" role="group" aria-label="Elige en qué se convierte el peón">${['q', 'r', 'b', 'n'].map(p => `<button class="btn" data-p="${p}">${icon(v.s.t ? p : p.toUpperCase())}${PIECE[p][0].toUpperCase() + PIECE[p].slice(1)}</button>`).join('')}</div>` : '');
const sheet = w => (w.length ? `<ol class="moves" tabindex="0" aria-label="Jugadas">${Array.from({ length: Math.ceil(w.length / 2) }, (_, i) => `<li>${esc(w[2 * i])} ${esc(w[2 * i + 1] || '')}</li>`).join('')}</ol>` : '');

// ---------------------------------------------------------------- the clocks
function clock(g, i) { const now = Live.now(), ms = g.s.t === i ? g.due - now : g.left[i]; if (g.s.t === i && g.early) return Salon.mmss(Math.max(0, ms)); return slow(g) ? (g.s.t === i ? span(ms) : '') : Salon.mmss(Math.max(0, ms)); }
const span = ms => { const m = Math.max(0, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
let ticked = 0;
setInterval(() => { if (!window.UI || UI.kind !== 'chess' || at.k !== 'game' || !club()) return; const g = club().games.find(x => x.n === at.n); if (!g) return; $('cb').querySelectorAll('[data-k]').forEach(e => { const i = +e.dataset.k, t = clock(g, i), hot = !slow(g) && g.s.t === i && g.due - Live.now() < 2e4; if (e.textContent !== t) e.textContent = t; e.classList.toggle('hot', hot); if (hot && myTurn(g)) { const s = Math.ceil((g.due - Live.now()) / 1e3); if (s > 0 && s <= 5 && s !== ticked) { ticked = s; Sound.fx('tick'); } } }); }, 250);

// ---------------------------------------------------------------- one game
const elo = id => { const q = club() && club().table.find(x => x.id === id); return q ? q.r : 1200; };
const seat = (id, i, g, live) => `<div class="pl ${live && g.s.t === i ? 'now' : ''}">${icon(i ? 'k' : 'K')}<span>${esc(nm(id))}<small>${elo(id)}${!live && g.plus ? ` (${g.plus[i] > 0 ? '+' : ''}${g.plus[i]})` : ''}</small></span>${live ? `<b data-k="${i}">${clock(g, i)}</b>` : `<b>${g.won === 2 ? '½' : g.won === i ? '1' : g.won === null ? '' : '0'}</b>`}</div>`;
const result = g => { const i = side(g); return g.won === null ? 'La partida se canceló y no cuenta.' : g.won === 2 ? `Tablas: ${END[g.why]}.` : `${i < 0 || !ready() ? `Ganó ${esc(nm(g.p[g.won]))}` : g.won === i ? 'Ganaste' : 'Perdiste'} por ${END[g.why]}.`; };
function status(g) {
  const i = ready() ? side(g) : -1, chk = R.check(g.s) ? 'Jaque. ' : ''; if (g.draw >= 0) return i < 0 ? `${esc(nm(g.p[g.draw]))} ofrece tablas.` : g.draw === i ? `${chk}Ofreciste tablas.` : `${chk}${esc(nm(g.p[g.draw]))} te ofrece tablas.`;
  return chk + (i === g.s.t ? 'Tu turno.' : `Turno de ${esc(nm(g.p[g.s.t]))}.`) + (g.early ? ' Hay un minuto para la primera jugada.' : '');
}
function game(g, live) {
  const i = ready() ? side(g) : -1, s = live ? g.s : { ...R.read(R.START), b: g.b, t: g.w.length & 1, c: '', e: -1 }, black = (i === 1) !== turned, v = { s, last: g.last, black, mine: live && i === g.s.t && !busy }, top = black ? 0 : 1;
  const nudge = live && slow(g) && i >= 0 && i !== g.s.t ? `<a class="btn" target="_blank" rel="noopener" href="${UI.waLink(`${nm(g.p[1 - i])}, te toca en nuestra partida de ajedrez: ${location.origin + location.pathname}`)}">Avisarle por WhatsApp</a>` : '';
  $('cb').innerHTML = `<div class="match"><div class="bd">${seat(g.p[top], top, g, live)}${board(v)}${seat(g.p[1 - top], 1 - top, g, live)}</div><div class="info"><p class="big" role="status">${live ? status(g) : result(g)}</p>${crown(v)}<p class="mut">${TEMPO[g.tempo][0]}. ${g.rated ? 'Cuenta para el ranking.' : 'Amistosa.'}${i < 0 && live ? ' Estás mirando.' : ''}</p>${sheet(g.w)}<div class="row">${live && i >= 0 ? `${g.draw === 1 - i ? '<button class="btn main" data-a="draw">Aceptar tablas</button><button class="btn" data-a="nodraw">Seguir jugando</button>' : ''}${nudge}${g.w.length >= 2 && g.draw < 0 ? '<button class="btn" data-a="draw">Ofrecer tablas</button>' : ''}<button class="btn ${sure ? 'red' : ''}" data-a="resign">${g.w.length < 2 ? 'Cancelar la partida' : sure ? 'Sí, abandonar' : 'Abandonar'}</button>` : ''}${!live && i >= 0 && ready() ? '<button class="btn main" data-a="rematch">Revancha</button>' : ''}<button class="btn" data-a="turn">Girar tablero</button><button class="btn" data-a="home">Volver a la lista</button></div></div></div>`;
  const send = m => act('move', { g: g.n, k: g.w.length, from: m.f, to: m.t, p: m.p });
  wire(v, send, { draw: () => act('draw', { g: g.n }), nodraw: () => act('nodraw', { g: g.n }), resign: () => { if (g.w.length >= 2 && !sure) { sure = setTimeout(() => { sure = 0; paint(); }, 4e3); return paint(); } clearTimeout(sure); sure = 0; act('resign', { g: g.n }); }, rematch: () => act('open', { tempo: g.tempo, rated: g.rated, to: g.p[1 - i] }).then(ok => { if (ok) { UI.toast(`Le propusiste la revancha a ${nm(g.p[1 - i])}.`); go({ k: 'home' }); } }) });
}
function wire(v, play, more) {
  const box = $('cb'), list = box.querySelector('.moves'); if (list) list.scrollTop = 1e6;
  box.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => touch(+b.dataset.q, v, play); }); box.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => { const m = { ...promo, p: b.dataset.p }; promo = null; sel = -1; play(m); }; });
  const all = { turn: () => { turned = !turned; paint(); }, home: () => go({ k: 'home' }), ...more }; box.querySelectorAll('button[data-a]').forEach(b => { b.onclick = () => all[b.dataset.a](b); });
}
const go = to => { at = to; sel = -1; promo = null; turned = false; clearTimeout(sure); sure = 0; paint(); $('db').scrollTop = 0; };

// ---------------------------------------------------------------- finding a rival, games under way and the ranking
const chips = (k, L, cur) => `<div class="opts">${L.map(([v, n]) => `<button data-${k}="${v}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`;
const row = (a, small, btns) => `<div class="rank seat"><span>${a}<small>${small}</small></span><span class="row">${btns}</span></div>`;
function home() {
  const c = club(), me = ready() ? Live.id : null, mine = me ? c.games.filter(g => g.p.includes(me)).sort((a, b) => myTurn(b) - myTurn(a) || a.due - b.due) : [], rest = c.games.filter(g => !mine.includes(g)), offers = c.open.filter(o => !o.to || o.to === me || o.by === me), inside = G.room === 'salon';
  const say = o => `${TEMPO[o.tempo][0]}. ${o.rated ? 'Cuenta para el ranking' : 'Amistosa'}`, crew = G.state.players.filter(p => p.id !== me && p.lastActive);
  const how = !Live.enabled ? '' : !me ? '<p>Para jugar con los demás entra con tu enlace de !entrar. Mirar y practicar no lo necesitan.</p><div class="row"><button class="btn main" data-a="link">Conectarme</button></div>' : !inside ? '<p>Para proponer una partida ve al Salón. Aceptar y jugar se puede desde cualquier sala.</p><div class="row"><button class="btn main" data-a="walk">Ir al Salón</button></div>'
    : `<fieldset><legend>Tiempo</legend>${chips('tempo', Object.entries(TEMPO).map(([k, v]) => [k, v[0]]), form.tempo)}<p class="mut">${TEMPO[form.tempo][1]}.</p></fieldset><label class="f">Rival<select id="cr"><option value="">Quien quiera jugar</option>${crew.map(p => `<option value="${esc(p.id)}" ${p.id === form.to ? 'selected' : ''}>${esc(nm(p.id))}${G.actors[p.id] && G.actors[p.id].online ? ', en línea' : ''}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" id="cq2" ${form.rated ? 'checked' : ''}> Cuenta para el ranking</label><div class="row"><button class="btn main" data-a="open">${form.to ? 'Retar' : 'Buscar rival'}</button></div>`;
  $('cb').innerHTML = `${mine.length ? `<section><h3>Tus partidas</h3>${mine.map(g => row(`Contra ${esc(nm(g.p[1 - side(g)]))}`, `${myTurn(g) ? 'Te toca' : 'Esperas su jugada'}. ${TEMPO[g.tempo][0]}`, `<button class="btn ${myTurn(g) ? 'main' : ''}" data-g="${g.n}">${myTurn(g) ? 'Jugar' : 'Ver'}</button>`)).join('')}</section>` : ''}
  ${offers.length ? `<section><h3>Buscan rival</h3>${offers.map(o => (o.by === me ? row(o.to ? `Retaste a ${esc(nm(o.to))}` : 'Buscas rival', say(o), `<a class="btn" target="_blank" rel="noopener" href="${UI.waLink(`${o.to ? nm(o.to) + ', te reto' : '¿Quién me juega'} una partida de ajedrez en el Salón${o.to ? '' : '?'} ${location.origin + location.pathname}`)}">Avisar por WhatsApp</a><button class="btn" data-no="${o.n}">Cancelar</button>`) : row(o.to ? `${esc(nm(o.by))} te reta` : esc(nm(o.by)), `${elo(o.by)} de Elo. ${say(o)}`, me ? `<button class="btn main" data-yes="${o.n}">Aceptar</button>${o.to ? `<button class="btn" data-no="${o.n}">No, gracias</button>` : ''}` : ''))).join('')}</section>` : ''}
  <div class="two"><section><h3>Partida nueva</h3>${how}</section><section><h3>Practicar contra el computador</h3><p>No cuenta para el ranking.</p>${chips('level', Object.entries(LEVEL), level)}<div class="row"><button class="btn" data-a="cpu">${P && !P.over ? 'Seguir la práctica' : 'Practicar'}</button>${P && !P.over ? '<button class="btn" data-a="again">Empezar otra</button>' : ''}</div></section></div>
  ${rest.length ? `<section><h3>En juego ahora</h3>${rest.map(g => row(`${esc(nm(g.p[0]))} y ${esc(nm(g.p[1]))}`, `${TEMPO[g.tempo][0]}. ${g.w.length} jugadas`, `<button class="btn" data-g="${g.n}">Mirar</button>`)).join('')}</section>` : ''}
  <section><h3>Ranking de ajedrez</h3>${c.table.length ? c.table.map((q, i) => `<div class="rank"><span>${i + 1}.</span><span>${esc(nm(q.id))}<small>${q.w} ganadas, ${q.d} tablas, ${q.l} perdidas</small></span><b>${q.r}</b></div>`).join('') : '<p class="mut">Todavía no hay partidas. Todos empiezan con 1200 de Elo.</p>'}<p class="mut">Va aparte de los puntos de La Carrera.</p></section>
  ${c.done.length ? `<section><h3>Últimas partidas</h3>${c.done.slice(0, 6).map(g => row(`${esc(nm(g.p[0]))} y ${esc(nm(g.p[1]))}`, g.won === null ? 'Cancelada' : g.won === 2 ? `Tablas: ${END[g.why]}` : `Ganó ${esc(nm(g.p[g.won]))} por ${END[g.why]}`, g.w.length ? `<button class="btn" data-g="${g.n}">Ver</button>` : '')).join('')}</section>` : ''}`;
  const box = $('cb'), q = (k, f) => box.querySelectorAll(`button[data-${k}]`).forEach(b => { b.onclick = () => f(b.dataset[k]); });
  q('g', n => go({ k: 'game', n: +n })); q('yes', n => act('accept', { g: +n })); q('no', n => act('cancel', { g: +n })); q('tempo', v => { form.tempo = v; paint(); }); q('level', v => { level = v; paint(); });
  const does = { link: () => (Live.elsewhere ? Live.resume() : UI.join()), walk: () => { UI.close(); G.walkTo('salon'); }, open: () => act('open', { tempo: form.tempo, rated: form.rated, to: form.to || null }), cpu: () => { if (!P || P.over) begin(); go({ k: 'cpu' }); think(); }, again: () => { begin(); go({ k: 'cpu' }); think(); } }; q('a', a => does[a]());
  if ($('cr')) $('cr').onchange = e => { form.to = e.target.value; paint(); }; if ($('cq2')) $('cq2').onchange = e => { form.rated = e.target.checked; };
}

// ---------------------------------------------------------------- practice: it stays on this device
let P = null, bot = null, asked = 0, waiting = false; const KEY = 'lacarrera.ajedrez';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ me: P.me, level: P.level, m: P.m })); } catch { /* private mode */ } };
function build(me, lv, m) { P = { me, level: lv, m: [], s: R.read(R.START), w: [], last: null, seen: {}, over: null }; P.seen[R.key(P.s)] = 1; for (const x of m) push(x); }
function push(m) { const r = R.play(P.s, m); P.s = r.s; P.w.push(r.w); P.last = [r.m.f, r.m.t]; P.m.push(r.m); const k = R.key(r.s); P.seen[k] = (P.seen[k] || 0) + 1; P.over = R.ending(r.s, P.seen[k]); }
function begin() { asked++; waiting = false; build(P ? 1 - P.me : 0, level, []); save(); }
function think() {
  if (!P || P.over || P.s.t === P.me || waiting) return; const id = ++asked, t0 = performance.now(); waiting = true;
  if (!bot) { bot = new Worker(new URL('rival.js' + ver, src), { type: 'module' }); bot.onerror = () => { bot = null; waiting = false; if (UI.kind === 'chess' && at.k === 'cpu') UI.toast('El computador no pudo jugar en este navegador.'); }; }
  const job = { id, s: P.s, level: P.level, seen: P.seen };
  bot.onmessage = e => { if (e.data.up) { bot.up = true; return bot.postMessage(job); } if (e.data.id !== asked) return; setTimeout(() => { if (id !== asked) return; waiting = false; push(e.data.m); save(); if (UI.kind === 'chess') Sound.fx(P.over ? (P.over.won === P.me ? 'points' : 'no') : 'drop'); paint(); }, Math.max(0, 500 - (performance.now() - t0))); };
  if (bot.up) bot.postMessage(job);   // what is sent before it has loaded is lost, so the first one waits for its signal
}
function cpu() {
  const v = { s: P.s, last: P.last, black: (P.me === 1) !== turned, mine: !P.over && P.s.t === P.me }, o = P.over, tell = o ? (o.won === 2 ? `Tablas: ${END[o.why]}.` : `${o.won === P.me ? 'Ganaste' : 'Perdiste'} por ${END[o.why]}.`) : `${R.check(P.s) ? 'Jaque. ' : ''}${v.mine ? 'Tu turno.' : 'El computador piensa.'}`;
  $('cb').innerHTML = `<div class="match"><div class="bd">${board(v)}</div><div class="info"><p class="big" role="status">${tell}</p>${crown(v)}<p class="mut">Práctica, nivel ${LEVEL[P.level].toLowerCase()}. Juegas con las ${P.me ? 'negras' : 'blancas'}.</p>${sheet(P.w)}<div class="row">${o ? '<button class="btn main" data-a="again">Otra partida</button>' : ''}${P.m.length > P.me ? '<button class="btn" data-a="undo">Deshacer</button>' : ''}<button class="btn" data-a="turn">Girar tablero</button><button class="btn" data-a="home">Volver a la lista</button></div></div></div>`;
  wire(v, m => { push(m); save(); Sound.fx(P.over && P.over.won === P.me ? 'points' : 'drop'); paint(); think(); }, { again: () => { begin(); go({ k: 'cpu' }); think(); }, undo: () => { asked++; waiting = false; sel = -1; promo = null; const m = P.m.slice(0, -1); while (m.length && (m.length & 1) !== P.me) m.pop(); build(P.me, P.level, m); save(); paint(); think(); } });
}

// ---------------------------------------------------------------- the panel
function paint() {
  const box = $('cb'); if (!box || !R || UI.kind !== 'chess') return; const a = document.activeElement, had = a && box.contains(a) ? (a.id ? '#' + a.id : Object.entries(a.dataset).map(([k, v]) => `[data-${k}="${v}"]`)[0]) : null;
  if (at.k === 'cpu' && P) cpu(); else if (!club()) box.innerHTML = '<p>El ajedrez entre personas necesita la conexión en vivo y ahora no la hay. Se reintenta sola.</p><div class="row"><button class="btn" id="cz">Practicar contra el computador</button></div>';
  else { const g = at.k === 'game' && club().games.find(x => x.n === at.n), d = at.k === 'game' && !g && club().done.find(x => x.n === at.n); if (g) game(g, true); else if (d) game(d, false); else { at = { k: 'home' }; home(); } }
  if ($('cz')) $('cz').onclick = () => { if (!P || P.over) begin(); go({ k: 'cpu' }); think(); };
  if (had) { const b = box.querySelector(had); if (b) b.focus({ preventScroll: true }); }
}
async function show(to) {
  try { await rules(); } catch { return UI.toast('No se pudo abrir el ajedrez. Revisa tu conexión.'); }
  if (!P) try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && LEVEL[q.level]) { build(q.me ? 1 : 0, q.level, q.m); level = q.level; } } catch { P = null; }
  const c = club(), live = c && ready() && c.games.find(g => !slow(g) && g.p.includes(Live.id)); UI.show('chess', 'Ajedrez', '<div id="cb"></div>', true); go(to || (live ? { k: 'game', n: live.n } : { k: 'home' })); if (at.k === 'cpu') think();
}

// ---------------------------------------------------------------- the small board on the table: the live game, or the latest one
const tiny = document.createElement('canvas'); tiny.width = 18; tiny.height = 10;
function onTable(c) {
  const g = c && (c.games.find(x => !slow(x)) || c.games[c.games.length - 1]); if (!g) return null; const z = tiny.getContext('2d'); z.clearRect(0, 0, 18, 10);
  for (let q = 0; q < 64; q++) { const p = g.s.b[q]; if (p !== '.') { z.fillStyle = p < 'a' ? '#fff4dc' : '#17131f'; z.fillRect(1 + (q >> 3) * 2, 1 + (7 - (q & 7)), 1, 1); } } return tiny;   // white sits on the right
}
Live.on.chess = (c, was) => {
  G.show.chess = onTable(c); Salon.settle(); const me = ready() ? Live.id : null;
  if (c && me && was) {
    for (const g of c.games) {
      if (!g.p.includes(me)) continue; const old = was.games.find(x => x.n === g.n), rival = nm(g.p[1 - side(g)]), seen = UI.kind === 'chess' && at.k === 'game' && at.n === g.n;
      if (!old) { Sound.fx('gong'); if (UI.kind === 'chess' && at.k === 'home') { at = { k: 'game', n: g.n }; sel = -1; } else if (!UI.kind && !slow(g)) show({ k: 'game', n: g.n }); else UI.toast(`Empezó tu partida con ${rival}.`, ['Jugar', () => show({ k: 'game', n: g.n })]); }
      else if (g.w.length !== old.w.length) { if (seen) { sel = -1; promo = null; Sound.fx('drop'); } else if (g.s.t === side(g)) { Sound.fx('drop'); UI.toast(`${rival} jugó ${g.w[g.w.length - 1]}. Te toca.`, ['Jugar', () => show({ k: 'game', n: g.n })]); } }
      else if (g.draw !== old.draw && g.draw === 1 - side(g) && !seen) UI.toast(`${rival} te ofrece tablas.`, ['Ver', () => show({ k: 'game', n: g.n })]);
    }
    for (const g of was.games) if (g.p.includes(me) && !c.games.some(x => x.n === g.n)) { const d = c.done.find(x => x.n === g.n); if (!d) continue; const won = d.won === side(d); if (d.won !== null) Sound.fx(won ? 'points' : d.won === 2 ? 'gong' : 'no'); if (!(UI.kind === 'chess' && at.k === 'game' && at.n === g.n)) UI.toast(`Ajedrez con ${nm(d.p[1 - side(d)])}. ${result(d)}`, ['Ver', () => show({ k: 'game', n: d.n })]); }
    for (const o of c.open) if (o.by !== me && !was.open.some(x => x.n === o.n) && (o.to === me || !o.to) && UI.kind !== 'chess') UI.toast(o.to ? `${nm(o.by)} te reta a una partida de ajedrez.` : `${nm(o.by)} busca rival para ajedrez.`, ['Ver', () => show({ k: 'home' })]);
  } else if (c && me) { const n = c.games.filter(myTurn).length, dare = c.open.filter(o => o.to === me).length; if (n || dare) UI.toast(n ? `Te toca en ${n === 1 ? 'una partida' : n + ' partidas'} de ajedrez.` : 'Te retaron a una partida de ajedrez.', ['Ver', () => show({ k: 'home' })]); }
  paint();
};
window.Ajedrez = { show, get practice() { return P; }, get at() { return at; } };
})();
