// The Salon's stage as people see it: the claim, the clock, what each person can do right now, the host's panel, fact
// cards, reactions, written messages and the bell. The rules live in the relay (stage.js); this file shows and asks.
(() => {
const $ = id => document.getElementById(id), G = Game, { STAGE, FOUR, CHESS, T } = World;
const esc = s => UI.esc(s), nm = id => { if (id === '_ultron') return 'Ultron'; const a = G.actors[id]; return a ? a.p.alias || a.p.name : String(id); }, who = id => `<b>${esc(nm(id))}</b>`, list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1e3)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const WHY = { alien: 'Ahora no: hay un intruso en la estación.', partida: 'Ahora no: hay una partida de El impostor.', mision: 'Ahora no: hay gente peleando contra el Emperador.', moderador: 'Eso lo hace quien modera.', defensor: 'Falta quien defienda.', retadores: 'Falta al menos una persona en el círculo.', afirmaciones: 'Escribe al menos una afirmación.', oradores: 'Falta que alguien se anote para presentar.', publico: 'Falta al menos una persona que escuche.', ocupado: 'Alguien llegó primero.', lleno: 'No quedan sillas.', ausente: 'Esa persona ya no está en el Salón.', espera: 'Ya tuviste la silla. Vuelves cuando pasen los demás.', escudo: 'Las banderas se activan a los 15 segundos.', fase: 'Eso acaba de cambiar.', rol: 'Desde tu lugar no se puede.', salon: 'Tienes que estar en el Salón.', titulo: 'La tarjeta necesita un título.', red: 'Sin conexión. Se reintenta sola.', tiempo: 'No hubo respuesta. Intenta de nuevo.', debate: 'Primero sal del escenario.', rival: 'Falta tu rival.', turno: 'No es tu turno.', columna: 'Esa columna está llena.' };
const oops = e => UI.toast(WHY[e.message] || 'No se pudo. Intenta de nuevo.');

// ---------------------------------------------------------------- places: the character walks to the chair the stage gives it
const aim = (q, o) => ({ ...q, look: Math.atan2(o && o.y ? o.y - q.y : STAGE.y - q.y, (o && o.x ? o.x : STAGE.x) - q.x), ...(o && o.stand ? { stand: true } : {}) });
const SEAT = { star: aim(STAGE.star), chair: aim(STAGE.chair), host: aim(STAGE.host, { stand: true }), ring: STAGE.seats.map(q => aim(q)), four: FOUR.seats.map(q => aim(q, FOUR)), chess: CHESS.seats.map(q => aim(q, CHESS)) };
let mine = null;
function placeOf(s, id) {
  if (s) {
    if (s.kind === 'pitch') { if (s.star === id) return SEAT.host; if (s.host === id) return SEAT.star; }
    else { if (s.star === id) return SEAT.star; if (s.chair === id) return SEAT.chair; if (s.host === id) return SEAT.host; }
    if (id in s.seats) return SEAT.ring[s.seats[id]];
  }
  const i = Live.four ? Live.four.p.indexOf(id) : -1; if (i >= 0) return SEAT.four[i];
  const g = Live.chess && Live.chess.games.find(q => q.tempo !== 'lenta'), k = g ? g.p.indexOf(id) : -1; return k < 0 ? null : SEAT.chess[k];   // the table is for the first live game; the others are played standing
}
const ready = () => Live.id && Live.id === G.me, here = () => G.view === 'station' && (G.room === 'salon' || (G.scene && !G.me));
function settle() { const q = ready() ? placeOf(Live.stage, Live.id) : null; if (q === mine) return; const was = mine; mine = q; if (q) G.sitAt(q); else if (was) G.standUp(); }
let cast = '';
function marks() { const s = Live.stage; let key = ''; for (const [id, a] of Object.entries(G.actors)) { a.role = !s || s.phase === 'end' ? '' : s.star === id ? (s.kind === 'pitch' ? 'PRESENTA' : 'DEFIENDE') : s.chair === id ? 'RETA' : s.host === id ? 'MODERA' : ''; a.flag = !!s && s.flags.includes(id); if (a.role) key += id + a.role; } if (key !== cast) { cast = key; UI.crew(); } }
const inSalon = id => { const a = G.actors[id], r = a && a.online && World.roomAt(Math.floor(a.x / T), Math.floor((a.y - 4) / T)); return !!r && r.id === 'salon'; };

// ---------------------------------------------------------------- what is happening, in words
const GONE = { banderas: n => `El círculo sacó a ${n}.`, moderador: n => `Quien modera retiró a ${n}.`, propia: n => `${n} cedió la silla.`, salida: n => `${n} salió.` };
const lastWord = s => (s.last && Live.now() - s.last.t < 9e3 && GONE[s.last.why] ? GONE[s.last.why](who(s.last.id)) + ' ' : '');
const missing = s => (s.kind === 'pitch' ? [!s.order.length && 'alguien que presente', new Set([...Object.keys(s.seats), s.host]).size < 2 && 'alguien que escuche'] : [!s.star && 'quien defienda', !Object.keys(s.seats).length && 'retadores en el círculo', !s.claims.length && 'las afirmaciones']).filter(Boolean);
function words(s) {   // [heading, big text, status]
  const c = s.claims[s.at], n = `Afirmación ${s.at + 1} de ${s.claims.length}`, idea = s.star && G.actors[s.star] ? G.clean(G.actors[s.star].p.idea) : '';
  if (s.phase === 'lobby') { const m = missing(s); return [s.kind === 'pitch' ? 'Ronda de pitch' : 'Debate', s.kind === 'pitch' ? (s.order.length ? `Presentan ${list(s.order.map(nm))}` : 'Cada persona presenta su idea y el resto la califica') : s.claims[0] || 'Una persona defiende sus afirmaciones frente al círculo', m.length ? `Falta: ${list(m)}.` : `Todo listo. ${s.host ? who(s.host) + ' da inicio.' : 'Falta quien modere.'}`]; }
  if (s.phase === 'end') return s.kind === 'pitch' ? ['Ronda de pitch terminada', s.results && s.results[0] && s.results[0].avg ? `Mejor nota: ${nm(s.results[0].id)}, ${String(s.results[0].avg).replace('.', ',')}` : 'Sin calificaciones', ''] : ['Debate terminado', s.star ? `${nm(s.star)} defendió ${s.log.filter(l => l.c != null).length === 1 ? 'una afirmación' : s.log.filter(l => l.c != null).length + ' afirmaciones'}` : '', ''];
  if (s.kind === 'pitch') { const t = `Turno ${s.at + 1} de ${s.order.length}`; return { count: [t, idea || nm(s.star), `${who(s.star)} va a presentar.`], talk: [t, idea || nm(s.star), `${who(s.star)} presenta.`], ask: [t, idea || nm(s.star), `Preguntas para ${who(s.star)}. Cualquiera puede hablar.`], vote: [t, idea || nm(s.star), `¿Qué nota le das? ${s.voted.length} de ${s.voters} ya calificaron.`] }[s.phase]; }
  if (s.final && (s.phase === 'count' || s.phase === 'final')) return ['Final, uno a uno', s.final.claim, s.phase === 'count' ? `${who(s.final.id)} pasa a la mesa.` : `${who(s.star)} y ${who(s.final.id)}, sin banderas ni interrupciones.`];
  return { claim: [n, c, `${who(s.star)} la defiende. ${s.host ? who(s.host) + ' abre la silla con la cuenta de tres.' : 'Falta quien modere.'}`], count: [n, c, lastWord(s) + (s.called ? `${who(s.called)} pasa a la silla.` : 'La silla se abre al terminar la cuenta.')], open: [n, c, 'Silla libre: la toma quien llegue primero.'],
    duel: [n, c, `${who(s.star)} defiende, ${who(s.chair)} reta.`], pick: ['Final, uno a uno', 'Diez minutos sin interrupciones', `${who(s.star)} elige a quién enfrentar y sobre qué.`] }[s.phase];
}

// ---------------------------------------------------------------- what this person can do now: [label, action, options]
function moves(s) {
  const me = Live.id, A = [], host = s.host === me, star = s.star === me, ring = me in s.seats, now = Live.now(), pitch = s.kind === 'pitch', add = (n, a, o = {}) => A.push([n, a, o]);
  if (!ready()) return [[Live.elsewhere ? 'Usar este dispositivo' : 'Conectarme para participar', 'link', { main: 1 }]];
  if (!s.host && s.phase !== 'end') add('Moderar', 'host', { main: 1 });
  if (s.phase === 'lobby') {
    if (host) add('Empezar', 'start', { main: !missing(s).length, off: missing(s).length });
    if (pitch) add(s.order.includes(me) ? 'Ya no presento' : 'Presentar mi idea', 'speak', { main: !host && !ring && !s.order.includes(me) }); else if (!s.star) add('Defender', 'star', { main: !host });
    if (!ring && !star) add(pitch ? 'Escuchar' : 'Sentarme en el círculo', 'join', { main: !host && !pitch }); add(host || star ? 'Preparar' : 'Detalles', 'panel'); if (!host && (ring || star)) add('Salir', 'quit'); return A;
  }
  if (s.phase === 'end') { add('Ver resumen', 'panel', { main: 1 }); if (host) add('Cerrar', 'end'); return A; }
  if (!host && !star && !ring && s.phase !== 'pick' && s.phase !== 'final') add(pitch ? 'Sentarme a escuchar' : 'Sentarme en el círculo', 'join', { main: 1 });
  if (pitch) { if (s.phase === 'vote' && !star && (ring || host)) for (const n of [1, 2, 3, 4, 5]) add(String(n), 'score', { v: n, on: s.mine === n, say: `Nota ${n} de 5` }); if (host) { add(s.phase === 'vote' ? 'Siguiente' : 'Pasar', 'next'); if (s.clock) add(s.clock.end ? 'Pausar' : 'Seguir', 'pause', { v: s.clock.end ? 1 : 0 }); } }
  else {
    if (s.phase === 'claim' && (host || star)) add('Contar 3, 2, 1', 'count', { main: 1 });
    if (s.phase === 'open' && ring) add(s.can.includes(me) ? 'Tomar la silla' : 'Ya pasaste en esta ronda', 'take', { main: 1, off: !s.can.includes(me) });
    if (s.phase === 'duel') { if (ring && s.chair !== me) { const w = s.sat + 15e3 - now, up = s.flags.includes(me); add(up ? 'Bajar bandera' : w > 0 ? `Bandera en ${Math.ceil(w / 1e3)} s` : 'Levantar bandera', 'flag', { v: up ? 0 : 1, off: w > 0, red: 1, on: up }); } if (s.chair === me) add('Ceder la silla', 'yield'); if (host) add(`Retirar a ${nm(s.chair)}`, 'remove'); }
    if (s.phase === 'pick' && (star || host)) add('Elegir rival', 'panel', { main: 1 });
    if (host && s.clock) add(s.clock.end ? 'Pausar' : 'Seguir', 'pause', { v: s.clock.end ? 1 : 0 });
  }
  const a = G.actors[me]; if (mine && !mine.stand && !a.chair && !a.path.length) add('Volver a mi silla', 'seat'); add(host ? 'Moderar' : 'Detalles', 'panel'); return A;
}
const DO = {
  link: () => (Live.elsewhere ? Live.resume() : UI.join()), seat: () => mine && G.sitAt(mine), panel: () => panel(), scene: () => { loose = false; G.setScene(true); }, go: () => (G.me ? G.walkTo('salon') : G.setScene(true)),
  score: v => ask('score', { v: +v }).then(() => { if (Live.stage) { Live.stage.mine = +v; score = { star: Live.stage.star, v: +v }; } paint(); }), flag: v => ask('flag', { on: v === '1' }), pause: v => ask('pause', { on: v === '1' }), start: () => saveSetup().then(() => ask('start')),
};
const ask = (op, o) => Live.act('stage', op, o).catch(e => { oops(e); throw e; });
async function run(b) { const a = b.dataset.a; b.disabled = true; try { await (DO[a] ? DO[a](b.dataset.v) : ask(a)); } catch { /* already explained */ } b.disabled = b.hasAttribute('data-off'); }

// ---------------------------------------------------------------- the panel over the map
let loose = false, wasIn = '', shown = '', did = '', bars = '', beep = 0, score = null, tray = false, writing = false;
const button = ([n, a, o]) => `<button class="btn ${o.main && !o.off ? 'main' : ''} ${o.red ? 'red' : ''} ${o.on ? 'on' : ''}" data-a="${a}" ${o.v != null ? `data-v="${o.v}"` : ''} ${o.off ? 'data-off disabled' : ''} ${o.say ? `aria-label="${o.say}"` : ''} ${o.on != null ? `aria-pressed="${!!o.on}"` : ''}>${esc(n)}</button>`;
const KIND = { contexto: 'Contexto', estudio: 'Estudio', contradato: 'Contradato' }, num = v => v.toLocaleString('es-CO', { maximumFractionDigits: 2 });
const source = t => (/^https?:\/\/[^\s"<>]+$/i.test(t) ? `<a href="${esc(t)}" target="_blank" rel="noopener">${esc(t.replace(/^https?:\/\/(www\.)?/i, '').slice(0, 44))}</a>` : esc(t));
function cardHtml(c) { const top = Math.max(1e-9, ...c.bars.map(b => b.v)); return `<div class="fact-h"><span class="k ${c.k}">${KIND[c.k]}</span><b>${esc(c.title)}</b></div>${c.text ? `<p>${esc(c.text)}</p>` : ''}${c.bars.length ? `<div class="bars">${c.bars.map(b => `<span>${esc(b.n)}</span><i style="--w:${(b.v / top * 100).toFixed(1)}%"></i><span>${num(b.v)}</span>`).join('')}</div>` : ''}<small>${c.src ? 'Fuente: ' + source(c.src) + '. ' : 'Sin fuente. '}La trajo ${esc(nm(c.by))}.</small>`; }
function put(id, html, old) { if (html !== old) { const had = document.activeElement && $(id).contains(document.activeElement) ? document.activeElement.dataset : null; $(id).innerHTML = html; if (had && had.a) { const b = [...$(id).querySelectorAll('[data-a]')].find(q => q.dataset.a === had.a && q.dataset.v === had.v); if (b) b.focus(); } } return html; }
function paint() {
  const s = Live.stage, on = here() && !!s, box = $('hud'); if (s && s.phase === 'vote' && score && score.star === s.star) s.mine = score.v; box.hidden = !on; $('room').classList.toggle('off', on);
  if (on) {
    const [h, big, st] = words(s), left = s.clock ? (s.clock.end ? s.clock.end - Live.now() : s.clock.left) : 0, hot = s.clock && s.clock.end && left < 11e3, c = s.card && s.cards.find(q => q.id === s.card); box.classList.toggle('has-card', !!c);
    const hold = s.clock && !s.clock.end ? (s.hold && s.hold !== 'moderador' ? `Reloj detenido: ${who(s.hold)} perdió la conexión.` : 'Reloj en pausa.') : '', flags = s.phase === 'duel' ? `<span class="flags" aria-label="Banderas: ${s.flags.length} de ${s.need}">${Array.from({ length: s.need }, (_, i) => `<i class="${i < s.flags.length ? 'up' : ''}"></i>`).join('')}</span>` : '';
    shown = put('hudin', `<div class="hud-m"><p class="hud-h"><span>${h}</span>${flags}</p><p class="hud-q">${esc(big)}</p>${st || hold ? `<p class="hud-s">${hold || st}</p>` : ''}</div>${c ? `<div class="fact-c">${cardHtml(c)}</div>` : ''}`, shown);
    const k = $('hclock'); k.hidden = !s.clock; k.className = 'clock' + (hot ? ' hot' : '') + (s.clock && !s.clock.end ? ' held' : ''); if (s.clock) k.textContent = mmss(left);
  }
  const L = on ? moves(s) : s && G.view === 'station' && s.phase !== 'end' ? [[`${s.kind === 'pitch' ? 'Ronda de pitch' : 'Debate'} en el Salón. ${G.me ? 'Ir' : 'Ver'}`, 'go', { main: 1 }]] : []; if (on && loose && s.phase !== 'lobby') L.push(['Ver la mesa', 'scene', {}]);
  did = put('acts', L.map(button).join(''), did); $('acts').hidden = !L.length; social();
}
function clockwork() {   // the display on the table, the 3-2-1 and its sounds
  const s = Live.stage, D = G.show; D.dim = !!s && !['lobby', 'end'].includes(s.phase); D.clock = s && s.clock && D.dim ? mmss(s.clock.end ? s.clock.end - Live.now() : s.clock.left) : ''; D.hot = !!(s && s.clock && s.clock.end && s.clock.end - Live.now() < 11e3); D.count = s && s.phase === 'count' ? Math.max(1, Math.min(3, Math.ceil((s.count - Live.now()) / 1e3))) : 0;
  if (!here()) { beep = 0; return; } const left = D.hot ? Math.ceil((s.clock.end - Live.now()) / 1e3) : 0, b = D.count || (left > 0 && left <= 5 ? -left : 0); if (b && b !== beep) Sound.fx(D.count ? 'count' : 'tick'); beep = b;
}
setInterval(() => { if (!G.state) return; clockwork(); if (Live.stage && G.view === 'station') paint(); }, 200);
const flat = matchMedia('(max-height:500px) and (orientation:landscape)');   // a phone on its side: panels to the left, the stage to the right
const fit = () => { const h = $('hud'), on = !h.hidden, tools = document.querySelector('.tools'), side = on && flat.matches, P = G.pads; P.l = side ? h.offsetLeft + h.offsetWidth : 0; P.r = side ? 58 : 0; P.t = side ? 4 : on ? Math.max(h.offsetTop + h.offsetHeight, tools.offsetTop + tools.offsetHeight) : 0; P.b = side ? 4 : $('low').offsetHeight + 18; for (const e of [h, $('job')]) e.style.setProperty('--low', $('low').offsetHeight + 'px'); }; new ResizeObserver(fit).observe($('hud')); new ResizeObserver(fit).observe($('low'));
function frame() { const s = Live.stage; if (G.room !== wasIn) { wasIn = G.room; loose = false; } if (!s || !here()) { if (G.scene && !(s && !G.me)) G.setScene(false); return; } if (!['lobby', 'end'].includes(s.phase)) { if (!loose && !G.scene) G.setScene(true); } else if (G.scene && G.me) G.setScene(false); }
G.on.scene = v => { UI.tools(); if (!v && Live.stage && here() && !['lobby', 'end'].includes(Live.stage.phase)) loose = true; paint(); };
function refresh() { if (!G.state) return; marks(); settle(); clockwork(); paint(); fit(); frame(); }
const under = s => !!s && !['lobby', 'end'].includes(s.phase);
Live.on.stage = (s, was) => {
  if (!s || !was || s.kind !== was.kind) loose = false; if (s && s.phase !== 'vote') score = null;
  if (s && was && here()) {
    if (s.phase === 'duel' && was.phase !== 'duel') Sound.fx('sit'); if (s.flags.length > was.flags.length) Sound.fx('flag'); if (['claim', 'final', 'talk'].includes(s.phase) && (s.phase !== was.phase || s.at !== was.at)) Sound.fx('gong'); if (s.phase === 'end' && was.phase !== 'end') Sound.fx('points'); if (s.card && s.card !== was.card) Sound.fx('open');
    if (s.host === Live.id && s.cards.length && s.cardN > was.cardN && s.cards[s.cards.length - 1].by !== Live.id) UI.toast(`${nm(s.cards[s.cards.length - 1].by)} propone una tarjeta. Está en Moderar.`);
  }
  if (s && !was && ready() && s.host !== Live.id && G.room !== 'salon') UI.toast(`${nm(s.host)} abrió ${s.kind === 'pitch' ? 'una ronda de pitch' : 'un debate'} en el Salón.`);
  refresh(); if (ready() && !mine && under(s) && !under(was)) G.clearStage(); if (UI.kind === 'stage') live();
};

// ---------------------------------------------------------------- the panel: open, prepare, moderate, summary
const TIMES = { debate: [2, 3, 5, 8, 10, 15, 20], pitch: [1, 2, 3, 5] }, chips = (k, L, cur) => `<div class="opts">${L.map(([v, n, off]) => `<button data-${k}="${esc(v)}" aria-pressed="${v === cur}" ${off ? 'disabled' : ''}>${esc(n)}</button>`).join('')}</div>`;
function panel() {
  const s = Live.stage; if (!s) return offer(); const host = s.host === Live.id, star = s.star === Live.id, lobby = s.phase === 'lobby', edit = lobby && ready() && (host || star), pitch = s.kind === 'pitch';
  UI.show('stage', pitch ? 'Ronda de pitch' : 'Debate', `<div id="sl"></div>${edit ? `${pitch ? '' : `<label class="f">Afirmaciones, una por línea (hasta 8)<textarea id="sc" rows="5" maxlength="1200" placeholder="La IA va a reemplazar a las agencias de marketing pequeñas\nUn cliente que paga vale más que cien seguidores">${esc(s.claims.join('\n'))}</textarea></label>`}<fieldset><legend>${pitch ? 'Tiempo para presentar' : 'Tiempo por afirmación'}</legend><div id="st2">${chips('t', TIMES[s.kind].map(m => [String(m * 60), `${m} min`]), String(s.secs))}</div></fieldset>` : ''}<div id="sa"></div>${!lobby && s.phase !== 'end' && ready() ? composer(host) : ''}`, true);
  if (edit) { const box = $('st2'); box.onclick = e => { const b = e.target.closest('[data-t]'); if (b) { box.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); ask('set', { secs: +b.dataset.t }).catch(() => {}); } }; if ($('sc')) $('sc').onchange = () => saveSetup().catch(() => {}); }
  if ($('cq')) wireCard(); live();
}
const saveSetup = () => { const e = $('sc'); return e && UI.kind === 'stage' && Live.stage && Live.stage.phase === 'lobby' ? ask('set', { claims: e.value.split('\n').map(q => q.trim()).filter(Boolean) }) : Promise.resolve(); };
function live() {   // the parts that change while the panel is open; what someone is typing stays untouched
  const s = Live.stage, top = $('sl'); if (!s) { if (top) UI.close(); return; } if (!top) return panel();
  const host = s.host === Live.id, star = s.star === Live.id, pitch = s.kind === 'pitch', lobby = s.phase === 'lobby', ringers = Object.keys(s.seats), me = Live.id, look = [lobby, s.phase === 'end', host, lobby && star].join(), old = top.dataset.look; top.dataset.look = look; if (old && old !== look) return panel();   // another kind of panel
  if ($('sc') && document.activeElement !== $('sc')) $('sc').value = s.claims.join('\n');
  const [h, big, st] = words(s), chair = id => (s.chair === id ? 'En la silla' : s.away[id] ? 'Sin conexión' : s.out.includes(id) ? 'Ya pasó' : pitch && s.order.includes(id) ? 'Presenta' : pitch ? 'Escucha' : 'En el círculo');
  if (s.phase === 'end') { $('sl').innerHTML = `<p class="big">${esc(big)}</p>${summary(s)}`; $('sa').innerHTML = `<div class="row"><a class="btn main" target="_blank" rel="noopener" href="${UI.waLink(shareText(s))}">Compartir en el grupo</a>${host ? '<button class="btn" data-a="end">Cerrar el escenario</button>' : ''}</div>`; return bind(); }
  $('sl').innerHTML = `<p><b>${h}.</b> ${st}</p>${lobby && !(ready() && (host || star)) ? `<div class="how">${pitch ? `<p>Cada persona presenta durante ${s.secs / 60} min, responde preguntas dos minutos y el resto califica de 1 a 5.</p>` : `<p>Una persona defiende cada afirmación desde la mesa. Quien modera cuenta tres y el primero del círculo en tomar la silla la reta, con ${s.secs / 60} min por afirmación. El círculo puede sacar a quien reta si más de la mitad levanta la bandera roja. Al final hay diez minutos uno a uno.</p>`}${s.claims.length ? `<ol>${s.claims.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : ''}</div>` : ''}`;
  const near = Object.keys(G.actors).filter(id => inSalon(id)), pickers = s.phase === 'pick' && (star || host), call = host && ['claim', 'open', 'count'].includes(s.phase) && !s.final, rows = [...new Set([...ringers, ...s.order])];
  $('sa').innerHTML = `${lobby && host && !pitch ? `<fieldset><legend>Quién defiende</legend>${near.length ? chips('star', near.map(id => [id, nm(id)]), s.star) : '<p class="mut">Nadie conectado en el Salón todavía.</p>'}</fieldset>` : ''}
  ${pickers ? `<label class="f">Afirmación final<input id="pf" maxlength="140" value="${esc($('pf') ? $('pf').value : s.claims[s.claims.length - 1] || '')}"></label>` : ''}
  <h3>${pitch ? 'Quiénes participan' : 'El círculo'}</h3>${rows.length ? rows.map(id => `<div class="rank seat"><span>${esc(nm(id))}<small>${chair(id)}</small></span><span class="row">${pickers && !s.away[id] ? `<button class="btn main" data-pick="${esc(id)}">Elegir</button>` : ''}${call && s.chair !== id && !s.away[id] ? `<button class="btn" data-call="${esc(id)}">Llamar a la silla</button>` : ''}${host && id !== me && s.phase !== 'final' ? `<button class="btn" data-oust="${esc(id)}">Sacar del círculo</button>` : ''}</span></div>`).join('') : `<p class="mut">${pitch ? 'Nadie se ha anotado.' : 'El círculo está vacío.'}</p>`}
  <div class="row">${moves(s).filter(m => m[1] !== 'panel' && m[1] !== 'score').map(button).join('')}${host && !lobby && !pitch && ['claim', 'open', 'duel', 'count'].includes(s.phase) && !s.final ? `<button class="btn" data-a="next">${s.at + 1 < s.claims.length ? 'Siguiente afirmación' : 'Pasar a la final'}</button>` : ''}${host && s.clock ? '<button class="btn" data-a="more">Un minuto más</button>' : ''}${host ? `<button class="btn" data-a="end">${lobby ? 'Cancelar' : 'Terminar'}</button>` : ''}${ready() && role(s, me) && !lobby && !host ? '<button class="btn" data-a="quit">Salir del escenario</button>' : ''}${host && !lobby ? '<button class="btn" data-a="quit">Dejar de moderar</button>' : ''}</div>`;
  if ($('cl')) $('cl').innerHTML = s.cards.length ? `<h3>Tarjetas</h3>${[...s.cards].reverse().map(c => `<div class="it fact-c">${cardHtml(c)}${host ? `<div class="row"><button class="btn" data-show="${s.card === c.id ? 0 : c.id}">${s.card === c.id ? 'Ocultar' : 'Mostrar a todos'}</button></div>` : ''}</div>`).join('')}` : ''; bind();
}
const role = (s, id) => s.host === id || s.star === id || id in s.seats;
function bind() { const q = (k, f) => $('db').querySelectorAll(`[data-${k}]`).forEach(b => { b.onclick = () => f(b.dataset[k]); }), quietly = p => p.catch(() => {}); $('db').querySelectorAll('[data-a]').forEach(b => { b.onclick = () => run(b); }); q('star', id => quietly(ask('star', { id }))); q('call', id => { quietly(ask('call', { id })); UI.close(); }); q('oust', id => quietly(ask('oust', { id }))); q('pick', id => { quietly(ask('pick', { id, claim: $('pf').value })); UI.close(); }); q('show', id => quietly(ask('show', { id: +id }))); }
const summary = s => (s.kind === 'pitch' ? (s.results || []).map((r, i) => `<div class="rank"><span>${i + 1}.</span><span>${esc(nm(r.id))}<small>${r.n} ${r.n === 1 ? 'voto' : 'votos'}</small></span><b>${r.avg ? String(r.avg).replace('.', ',') : 'Sin nota'}</b></div>`).join('') : `<ol class="log">${s.log.map(l => `<li><b>${esc(l.f || s.claims[l.c])}</b><br><span class="mut">${l.f ? 'Final con ' + esc(nm(l.who[0])) : l.who.length ? 'Retaron ' + esc(list(l.who.map(nm))) : 'Nadie tomó la silla'}</span></li>`).join('')}</ol>`);
const shareText = s => (s.kind === 'pitch' ? ['Ronda de pitch en el Salón', ...(s.results || []).map((r, i) => `${i + 1}. ${nm(r.id)}: ${r.avg ? String(r.avg).replace('.', ',') : 'sin nota'}`)] : ['Debate en el Salón', `Defendió ${s.star ? nm(s.star) : 'nadie'}`, ...s.log.map((l, i) => (l.f ? `Final: ${l.f}. Con ${nm(l.who[0])}` : `${i + 1}. ${s.claims[l.c]}${l.who.length ? `. Retaron ${list(l.who.map(nm))}` : ''}`))]).join('\n');
function offer() {
  const go = !G.me || G.room !== 'salon', block = !Live.enabled ? '' : !ready() ? '<div class="row"><button class="btn main" data-a="link">Conectarme</button></div><p class="mut">Para abrir o participar hay que entrar con tu enlace de !entrar. Mirar no lo necesita.</p>' : go ? '<div class="row"><button class="btn main" id="og">Ir al Salón</button></div>' : '';
  UI.show('stage', 'El escenario', `<div class="two"><section><h3>Debate</h3><p>Alguien defiende sus afirmaciones en la mesa. El círculo lo reta por turnos, con reloj, y saca con bandera roja a quien no aporte. Cierra con diez minutos uno a uno.</p>${block ? '' : '<button class="btn main" data-open="debate">Abrir un debate</button>'}</section><section><h3>Ronda de pitch</h3><p>Cada persona presenta su idea desde el atril, responde preguntas y recibe una nota de 1 a 5 de quienes escuchan.</p>${block ? '' : '<button class="btn main" data-open="pitch">Abrir una ronda</button>'}</section></div>${block}<p class="mut">Quien lo abre modera. Funciona mejor con todos en la voz del Salón: durante la ronda solo quedan abiertos los micrófonos de la mesa.</p>`, true);
  bind(); if ($('og')) $('og').onclick = () => { UI.close(); G.walkTo('salon'); }; $('db').querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { b.disabled = true; Live.act('stage', 'open', { kind: b.dataset.open }).then(panel).catch(e => { b.disabled = false; UI.toast(e.message === 'ocupado' ? 'Ya hay algo en el escenario.' : WHY[e.message] || 'No se pudo abrir.'); }); }; });
}

// ---------------------------------------------------------------- fact cards
const composer = host => `<details class="compose"><summary>${host ? 'Nueva tarjeta de datos' : 'Proponer una tarjeta de datos'}</summary><div><div id="ck">${chips('k', Object.entries(KIND), 'contexto')}</div><label class="f">Título<input id="cq" maxlength="70" placeholder="Qué demuestra el dato"></label><label class="f">Explicación<textarea id="ct" maxlength="220" rows="2"></textarea></label><label class="f">Cifras para la gráfica, una por línea (hasta 4)<textarea id="cb" rows="2" placeholder="2024 = 12,5\n2025 = 19"></textarea></label><label class="f">Fuente o enlace<input id="cs" maxlength="160"></label><button class="btn main" id="cg">${host ? 'Mostrar a todos' : 'Enviar a quien modera'}</button></div></details><div id="cl"></div>`;
const figure = t => { t = t.replace(/[^\d.,]/g, ''); if (/,/.test(t) && /\./.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/,/.test(t)) t = t.replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); return parseFloat(t); };
const readBars = t => t.split('\n').map(l => /^\s*(.+?)\s*[=:]\s*(.+)$/.exec(l)).filter(Boolean).map(m => ({ n: m[1], v: figure(m[2]) })).filter(b => b.v >= 0).slice(0, 4);
function wireCard() { let k = 'contexto'; $('ck').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { k = b.dataset.k; $('ck').querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); } }; $('cg').onclick = () => { const host = Live.stage && Live.stage.host === Live.id; $('cg').disabled = true; ask('card', { k, title: $('cq').value, text: $('ct').value, src: $('cs').value, bars: readBars($('cb').value) }).then(() => { for (const i of ['cq', 'ct', 'cb', 'cs']) $(i).value = ''; if (host) UI.close(); else UI.toast('Enviada. Quien modera decide si se muestra.'); }).catch(() => {}).finally(() => { if ($('cg')) $('cg').disabled = false; }); }; }

// ---------------------------------------------------------------- reactions, messages and the bell
const REACT = [['hola', 'Saludar'], ['aplauso', 'Aplaudir'], ['si', 'De acuerdo'], ['no', 'En desacuerdo'], ['risa', 'Reír'], ['mano', 'Pedir la palabra']];
function social() {
  const on = ready() && Live.online && G.view === 'station' && !(window.Impostor && Impostor.playing), stage = !!Live.stage && here(), key = [on, tray, writing, stage].join(); $('social').hidden = !on; if (key === bars) return; bars = key; if (!on) { tray = writing = false; return; }
  $('social').innerHTML = writing ? '<input id="sx" maxlength="140" aria-label="Mensaje para quienes están en la estación" placeholder="Escribe y pulsa Enter" autocomplete="off" enterkeyhint="send"><button class="btn" data-s="send">Enviar</button><button class="btn x" data-s="shut" aria-label="Cancelar">×</button>' : `<span class="tray ${tray || (stage && innerWidth > 900) ? 'open' : ''}" role="group" aria-label="Reacciones">${REACT.map(([k, n], i) => `<button class="btn" data-r="${k}" aria-label="${n}" title="${n} (${i + 1})"></button>`).join('')}</span><button class="btn ${stage ? 'only-s' : ''}" data-s="tray" aria-expanded="${tray}">Reaccionar</button><button class="btn" data-s="write" title="Escribir (T)">Escribir</button>`;
  $('social').querySelectorAll('[data-r]').forEach(b => { const c = document.createElement('canvas'), g = G.sign(b.dataset.r); c.width = 13; c.height = 12; c.getContext('2d').drawImage(g, 0, 0); b.append(c); });
}
const write = v => { writing = v; tray = false; social(); if (v) { const x = $('sx'); x.focus(); x.onkeydown = e => { if (e.key === 'Enter') sendSay(); if (e.key === 'Escape') { e.stopPropagation(); write(false); } }; } }, sendSay = () => { const v = $('sx').value.trim(); if (v && !Live.say(v)) return UI.toast(WHY.red); write(false); };
$('social').onclick = e => { const r = e.target.closest('[data-r]'), b = e.target.closest('[data-s]'); if (r) { Live.react(r.dataset.r); tray = false; social(); } else if (b) ({ tray: () => { tray = !tray; social(); }, write: () => write(true), shut: () => write(false), send: sendSay })[b.dataset.s](); };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !ready() || (window.Impostor && Impostor.playing) || G.view !== 'station' || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const n = /^Digit([1-6])$/.exec(e.code); if (n) Live.react(REACT[n[1] - 1][0]); else if (e.code === 'KeyT') { e.preventDefault(); write(true); } });
$('acts').onclick = e => { const b = e.target.closest('[data-a]'); if (b) run(b); };
Live.on.said = (id, x) => { if (!G.visible(id)) UI.toast(`${nm(id)}: ${x}`); };
Live.on.bell = id => { Sound.fx('bell'); if (id !== Live.id && G.room !== 'salon') UI.toast(`${nm(id)} llama a todos al Salón.`, G.me ? ['Ir', () => G.walkTo('salon')] : null); };
function ring() { if (!ready()) return UI.join(); if (Impostor.playing) return; Live.act('bell', 'ring').then(() => UI.toast('Sonó para todos los conectados.')).catch(e => UI.toast(e.message === 'espera' ? `La campana descansa ${e.left > 60 ? Math.ceil(e.left / 60) + ' min' : e.left + ' s'} más.` : WHY[e.message] || 'No se pudo.')); }
window.Salon = { refresh, panel, ring, settle, nm, WHY, mmss, get place() { return mine; } };
})();
