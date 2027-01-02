// Panels, the member's entry, forms that write the WhatsApp command, the wardrobe, and loading the live state.
// Whoever is connected changes the game from here: the relay knows whose device this is and the engine applies the rules of the command of
// the same name (page_order in carrera.py). Without a connection, the page writes the command and WhatsApp proves who sends it. Picking a character only tells this device which one is yours; the private link from
// !entrar connects it (live.js), so the others see you walk and you can talk in the Salon.
(() => {
const $ = id => document.getElementById(id), { ROOMS } = World;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const G = Game, clean = s => esc(G.clean(s)), S = () => G.state, P = id => S().players.find(p => p.id === id), me = () => (G.me ? P(G.me) : null);
const store = { get(k) { try { return localStorage.getItem('lacarrera.' + k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('lacarrera.' + k) : localStorage.setItem('lacarrera.' + k, v); } catch { /* private mode */ } } };
const ago = t => { if (!t) return 'nunca'; const m = (Date.now() - new Date(t)) / 6e4; return m < 1 ? 'ahora' : m < 60 ? `${Math.floor(m)} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`; };
const name = p => p.alias || p.name, ref = p => (/\d/.test(name(p)) ? p.id : name(p)), plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const STATUS = { auditoria: 'En votación', aprobada: 'Aprobada', descartada: 'No pasó', duplicada: 'Duplicada' };
let tab = 'feed', toastT = 0, current = null, failed = 0;

function toast(m, act) {   // act = [label, f]: a notice that can be answered with one tap
  const t = $('toast'); (dlg.open ? dlg : document.body).append(t); t.textContent = m; if (act) { const b = document.createElement('button'); b.textContent = act[0]; b.onclick = () => { t.hidden = true; act[1](); }; t.append(b); } t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, act ? 9e3 : 3400 + Math.min(3e3, m.length * 25));
}
const dlg = $('dlg');
function show(kind, title, html, wide) { dlg.dataset.kind = kind; $('db').oninput = null; if (current === 'espejo' && kind !== 'espejo') G.tryLook(...pendingArgs()); current = kind; $('dt').textContent = title; $('db').innerHTML = html; dlg.classList.toggle('wide', !!wide); if (!dlg.open) { dlg.showModal(); Sound.fx('open'); } if (!$('toast').hidden) dlg.append($('toast')); $('db').scrollTop = 0; hideSheets(); }
function close() { if (dlg.open) dlg.close(); }
dlg.addEventListener('close', () => { if (dlg.open) return; /* late event: another panel is already up */ if (current === 'espejo') G.tryLook(...pendingArgs()); current = null; document.body.append($('toast')); Sound.fx('close'); });
let pressed = null; dlg.addEventListener('pointerdown', e => { pressed = e.target; }); dlg.addEventListener('click', e => { if (e.target === dlg && pressed === dlg) close(); });   // selecting text and letting go outside does not close it
 $('dx').onclick = close;
const hideSheets = () => ['crewbox', 'sidebox'].forEach(i => $(i).classList.remove('show'));

// ---------------------------------------------------------------- sending a command
const waLink = t => 'https://wa.me/?text=' + encodeURIComponent(t);
const direct = () => !!Live.id && Live.id === G.me && Live.online && !Live.elsewhere;
// label: what the button says for whoever is connected. Without one it always goes by WhatsApp: entering, or claiming a character
const sender = (id, label, room = 'ARQUITECTOS // TSUNAMI') => (label && direct() ? `<div class="row"><button class="btn main" id="${id}Do">${label}</button></div><p class="note" id="${id}Why" role="status" hidden></p>` : `<div class="cmd" id="${id}c" aria-live="polite"></div><div class="row"><a class="btn main" id="${id}a" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn" id="${id}b">Copiar</button></div><p class="mut">Elige el grupo ${room} y envía. El bot responde ahí.${label && Live.enabled ? ' Cuando estás conectado, esto se hace aquí con un botón.' : ''}</p>`);
const WHYNOT = { motor: 'El bot está desconectado en este momento. Lo que escribiste sigue aquí: inténtalo en un rato.', rapido: 'Espera un segundo y vuelve a tocar el botón.', tiempo: 'No llegó la confirmación. Vuelve a tocar el botón: si ya había quedado, no se repite.', red: 'Se cortó la conexión. Lo que escribiste sigue aquí: inténtalo cuando vuelva.' };
const whynot = e => e.say || WHYNOT[e.message] || Terminal.WHY[e.message] || 'No se pudo. Intenta de nuevo.';
let member = 0, unsure = new WeakMap(), sentUp = new WeakMap();
const guard = m => { if (m !== member || !direct()) throw new Error('red'); };
// two buttons in a row: the second one waits its turn, but never sends as somebody else
const give = async (c, o, m = member) => { guard(m); try { return await Live.act('do', c, o); } catch (e) { if (e.message !== 'rapido') throw e; await new Promise(r => setTimeout(r, 450)); guard(m); return Live.act('do', c, o); } };
// Each form owns its unanswered presses. A fresh form is a new intention, even with exactly the same numbers.
async function order(t, files = [], form = order) {
  const [, c, x] = /^!(\S+)\s*([\s\S]*)$/.exec(t), k = JSON.stringify([G.me, t, files]), ops = unsure.get(form) || new Map(), u = ops.get(k) || crypto.randomUUID();
  unsure.set(form, ops); ops.set(k, u);
  const r = await give(c, { x, u, f: files }); if (ops.get(k) === u) ops.delete(k);
  if (!r.ok) throw Object.assign(new Error('no'), { say: r.x }); return r;
}
async function attached(f, m) {
  const cache = sentUp; if (!cache.has(f)) { const q = await Terminal.prepare(f); guard(m); const k = await Live.upload(q.name, q.file); guard(m); cache.set(f, `${k}/${q.name}`); }
  return [cache.get(f)];
}
// o.go: what the button does, if it is not an order; o.file: the input with something to attach; o.done: what happens next, instead of closing
function press(id, get, o) {
  const b = $(id + 'Do'), note = $(id + 'Why'), label = b.textContent, input = o.file && $(o.file), m = member, here = () => m === member && dlg.open && b.isConnected;
  let busy = false; const paint = () => { const t = get(); b.dataset.cmd = t; b.disabled = busy || !t; }, tell = x => { note.textContent = x; note.hidden = !x; };
  $('db').oninput = () => { tell(''); paint(); }; b.onclick = async () => {
    if (busy || !here()) return; const t = get(), f = input && input.files[0]; if (!t) return; busy = true; tell(''); b.textContent = 'Enviando'; paint();
    try {
      const files = f ? await attached(f, m) : []; guard(m);
      const r = await ((o.go && o.go(t, here)) || order(t, files, b)); if (m !== member) return;
      if (o.retire) o.retire(); if (!here()) return;
      Sound.fx('points'); if (o.done) o.done(r, t); else { close(); toast(r.x); }
    } catch (e) { if (m === member) { if (f && e.message === 'archivo') sentUp.delete(f); tell(whynot(e)); } }
    finally { busy = false; b.textContent = label; if (here()) paint(); else b.disabled = false; }
  }; paint(); return paint;
}
function wire(id, get, o = {}) { if ($(id + 'Do')) return press(id, get, o); const paint = () => { const t = get(); $(id + 'c').textContent = t || 'Completa los datos para armar el mensaje.'; const a = $(id + 'a'); if (t) { a.href = waLink(t); a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); } $(id + 'b').disabled = !t; };
  $('db').oninput = paint; $(id + 'b').onclick = async () => { try { await navigator.clipboard.writeText(get()); toast('Copiado. Pégalo en el grupo.'); } catch { const r = document.createRange(); r.selectNodeContents($(id + 'c')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Mantén presionado el texto para copiarlo.'); } }; paint(); return paint; }
function sendOne(title, cmd, note, label) { show('cmd', title, `<p>${esc(note)}</p>${sender('k', label)}`); wire('k', () => cmd); }

// ---------------------------------------------------------------- entering
const pic = (p, crown) => { const c = Sprites.portrait(G.lookOf(p), crown ?? p.ceo); c.setAttribute('aria-hidden', 'true'); return c; };
function login() {
  show('login', '¿Quién eres?', `${Live.enabled ? '<p>Tu personaje está unido a tu WhatsApp. Envía !entrar en el grupo y el bot te manda un enlace privado: con él entras como tú en este dispositivo.</p><div class="row"><button class="btn main" id="wc">Identificarme</button></div><p>Los personajes están bloqueados hasta que te identifiques. Mientras tanto recorres la estación como un fantasma que solo ves tú.</p>' : '<p>Elige tu personaje para moverlo por la estación y dar órdenes a tu agente.</p>'}<div class="who" id="wl"></div><div class="row"><button class="btn" id="wn">Soy nuevo en el grupo</button><button class="btn" id="wv">Solo mirar</button></div><p class="mut">${Live.enabled ? 'Este dispositivo te recuerda: solo te identificas una vez.' : 'Este dispositivo recuerda tu elección.'} Nadie puede actuar por ti: ${Live.enabled ? 'solo un dispositivo que entró con tu enlace puede cambiar algo de tu personaje' : 'los cambios se envían desde tu WhatsApp y el bot comprueba quién los manda'}.</p>`);
  for (const p of S().players) { const b = document.createElement('button'); b.append(pic(p)); b.insertAdjacentHTML('beforeend', `<span>${esc(name(p))}</span><small>${!p.lastActive && !p.ceo ? 'Sin reclamar' : Live.enabled ? 'Bloqueado' : p.ceo ? 'CEO' : 'Nivel ' + G.lvl(G.pts(p))}</small>`); if (Live.enabled) b.className = 'lock'; b.onclick = () => pickOne(p); $('wl').append(b); }
  if ($('wc')) $('wc').onclick = join; $('wn').onclick = newcomer; $('wv').onclick = () => { store.set('me', 'visita'); enter(null); close(); };
}
// a character is only for its owner, and only the bot knows whose each number is. Without the relay there is nothing to connect to, so it is just chosen
const pickOne = p => (Live.enabled ? claim(p) : enter(p.id, true));
function claim(p) {
  if (!p.lastActive && !p.ceo) return sendOne(`${name(p)} no tiene dueño`, `!soy ${ref(p)}`, 'Envía este mensaje en el grupo y el personaje queda unido a tu número. Después envía !entrar para conectarte.');
  sendOne(`Entrar como ${name(p)}`, `!entrar ${ref(p)}`, `Envía este mensaje en el grupo desde el WhatsApp de ${name(p)}. El bot revisa el número y manda un enlace por privado: ábrelo en este mismo dispositivo antes de 15 minutos. Si este personaje no es el tuyo, el bot te lo dice y te manda el enlace del tuyo.`);
}
const join = () => sendOne('Conectarte en vivo', '!entrar', 'Envía este mensaje en el grupo. El bot te manda un enlace por privado: ábrelo en este mismo dispositivo antes de 15 minutos. Solo se hace una vez: después este dispositivo entra solo. Mientras estés conectado, cualquiera que abra la página verá tu personaje en línea.');
function newcomer() { show('new', 'Crear tu personaje', `<p>Escribe tu nombre. El bot crea tu personaje y tu agente en cerca de un minuto.</p><label class="f">Tu nombre<input id="nn" maxlength="30" autocomplete="given-name"></label>${sender('n')}`); wire('n', () => { const v = $('nn').value.trim(); return v ? `!soy nuevo ${v}` : ''; }); $('nn').focus(); }
function enter(id, say) {
  if (id !== G.me) {
    member++; trip++; unsure = new WeakMap(); sentUp = new WeakMap();
    close(); $('db').oninput = null; $('db').replaceChildren(); $('toast').hidden = true; $('toast').replaceChildren();
    if (window.Terminal && Terminal.reset) Terminal.reset();
  }
  G.enter(id); G.tryLook(...pendingArgs()); const p = me(); if (p) store.set('me', p.id); $('who').textContent = p ? name(p) : 'Entrar'; eye(false); tools(); Salon.refresh(); $('hint').textContent = p ? 'WASD para caminar, E para usar, V para ver desde tus ojos' : 'Arrastra para mover el mapa'; crew(); roomCard(null);
  if (p && say) { close(); if (!p.lastActive) sendOne(`Reclama a ${name(p)}`, `!soy ${ref(p)}`, 'Este personaje todavía no tiene dueño. Envía este mensaje en el grupo para que quede unido a tu número.'); else toast(`Hola, ${name(p)}.`); }
}
function account() { const p = me(); if (!p) return login(); const L = Live.id === p.id; show('account', name(p), `<p>${L ? 'Conectado en vivo: los demás te ven en la estación.' : Live.elsewhere ? 'Tu personaje está conectado en otra pestaña o en otro dispositivo.' : 'Estás usando este personaje solo en este dispositivo. Los demás no te ven caminar.'}</p><div class="row">${L || !Live.enabled ? '' : `<button class="btn main" id="a0">${Live.elsewhere ? 'Conectarme aquí' : 'Conectarme en vivo'}</button>`}<button class="btn" id="a1">Ver mi ficha</button>${L ? '' : '<button class="btn" id="a2">Cambiar de personaje</button>'}<button class="btn" id="a3">${L ? 'Desconectar este dispositivo' : 'Salir'}</button></div>`); const o = (i, f) => { if ($(i)) $(i).onclick = f; }; o('a0', () => { if (Live.elsewhere) { Live.resume(); close(); } else join(); }); o('a1', () => person(p.id)); o('a2', login); o('a3', () => { store.set('me', 'visita'); if (L) Live.logout(); enter(null); close(); }); }

// ---------------------------------------------------------------- panels
// the four grades of an idea. Every question reads the same way: 1 is bad for the idea, 5 is good
const AXES = [['Saturación', '¿Hay espacio en el mercado?', 'Muy lleno', 'Casi libre'], ['Asimetría', '¿Se gana mucho arriesgando poco?', 'Poco', 'Mucho'], ['Foso', '¿Es difícil de copiar?', 'Se copia fácil', 'Muy difícil'], ['Velocidad', '¿Cobra pronto?', 'En meses', 'Esta semana']];
const dec = n => String(n).replace('.', ','), until = (t, votes) => { const m = (new Date(t) - Date.now()) / 6e4; return m <= 0 ? (votes ? 'cierra en cualquier momento' : 'cierra con el primer voto') : m < 90 ? `cierra en ${Math.ceil(m)} min` : `cierra en ${Math.round(m / 60)} h`; };
function ideaCard(p) {
  const a = p.audit, open = p.ideaStatus === 'auditoria', voted = a && G.me && a.voted.includes(G.me), pass = dec(S().rules.idea_pasa || 3.5);
  return `<div class="it idea"><b>${esc(name(p))}</b> <span class="tag ${esc(p.ideaStatus)}">${STATUS[p.ideaStatus] || clean(p.ideaStatus)}${p.ideaScore ? ' con ' + esc(dec(p.ideaScore)) : ''}</span><p>${clean(p.idea)}</p>${open && a ? `<div class="meter" role="img" aria-label="${a.voted.length} de ${a.of} votos"><i style="--w:${Math.min(100, a.voted.length / a.of * 100)}%"></i></div><p class="mut">${a.voted.length} de ${a.of} votos, ${until(a.closes, a.voted.length)}. Pasa con ${pass}.</p>` : ''}${!open && p.ideaMarks ? `<div class="bars" aria-label="Promedio por criterio">${AXES.map(([n], i) => `<span>${n}</span><i style="--w:${p.ideaMarks[i] * 20}%"></i><span>${dec(p.ideaMarks[i])}</span>`).join('')}</div>` : ''}${open && p.id !== G.me ? `<button class="btn ${voted ? '' : 'main'}" data-vote="${esc(p.id)}">${voted ? 'Cambiar mi voto' : 'Calificar'}</button>` : ''}${p.id === G.me && p.ideaStatus === 'aprobada' && direct() ? `<button class="btn" data-trial="${esc(p.id)}">Preparar una prueba</button>` : ''}</div>`;
}
const pesos = p => '$' + Number(p.stats.cop || 0).toLocaleString('es-CO');
const rankRows = () => [...S().players].sort((a, b) => G.pts(b) - G.pts(a)).map((p, i) => `<div class="rank"><span>${i + 1}.</span><span>${esc(name(p))}<small>${plural(p.stats.llamadas, 'llamada', 'llamadas')}, ${plural(p.stats.clientes, 'cliente', 'clientes')}${p.stats.cop > 0 ? `, ${pesos(p)} COP` : ''}${p.verifiedPts ? `, ${p.verifiedPts} pts verificados` : ''}</small></span><b>${G.pts(p)} pts</b></div>`).join('');
const ideasHtml = () => S().players.filter(p => p.idea).map(ideaCard).join('') || '<p>Todavía no hay ideas. La primera se registra desde “Mi agente”, en la pestaña Idea.</p>';
const bindVotes = root => {
  root.querySelectorAll('[data-vote]').forEach(b => { b.onclick = () => vote(b.dataset.vote); });
  root.querySelectorAll('[data-trial]').forEach(b => { b.onclick = () => trial(b.dataset.trial); });
};
// The agent already knows its owner's idea. No notes, contacts or past sales go into a shared session.
const TRIALS = [
  ['Primer contacto', 'Para mi idea aprobada, prepara un mensaje breve de primer contacto. Haz una pregunta para entender la necesidad y propone un siguiente paso.'],
  ['Ensayo de llamada', 'Para mi idea aprobada, hagamos un ensayo de llamada. Tú eres un posible cliente. Hazme una pregunta a la vez y al final dime qué puedo mejorar.'],
  ['Revisión de oferta', 'Para mi idea aprobada, ayúdame a revisar la oferta. Pregúntame qué ofrezco, a quién y a qué precio. Después propón una prueba pequeña para saber si alguien pagaría.'],
];
function trial(id) {
  const p = me(), can = () => direct() && G.me === id && me()?.ideaStatus === 'aprobada' && me().idea === p.idea;
  if (!p || !can()) return;
  show('prueba', 'Preparar una prueba', `<p>Elige un borrador para tu terminal. Puedes editarlo antes de enviarlo.</p><div class="row">${TRIALS.map(([n], i) => `<button class="btn" data-try="${i}">${n}</button>`).join('')}</div><p class="mut">Solo al enviar se abre una sesión que tus compañeros pueden leer.</p>`);
  $('db').querySelectorAll('[data-try]').forEach(b => { b.onclick = () => { if (can()) desk(TRIALS[b.dataset.try][1]); else toast('Vuelve a abrir tu ficha para revisar la idea.'); }; });
}
// the owner's own way to Hermes: a link that his PC or his Android phone hands to the app there. Nothing of Hermes passes through this page
const HERMES_APP = [[/Windows/, 'hermes://launch', 'PC'], [/Android/, 'intent://launch#Intent;scheme=hermes;package=ai.nousresearch.hermes.mobile;end', 'celular']];
const hermes = () => { const p = P(G.me), app = p && p.ceo && Live.id === p.id && HERMES_APP.find(x => x[0].test(navigator.userAgent)); return app ? `<a class="btn" href="${app[1]}" title="Abre la app de Hermes en este ${app[2]}">Abrir Hermes</a>` : ''; };
// their own terminal is at their own desk: from anywhere else their character walks there first. Whoever is in the voice or in a game stays where they are
let trip = 0;
function desk(draft) {
  const a = G.actors[G.me], n = ++trip, f = Live.four, playing = (window.Asalto && Asalto.on) || (f && f.won == null && f.p.includes(G.me) && f.p.every(Boolean)); let done = false; const go = () => { if (done || n !== trip) return; done = true; if (typeof draft === 'string') Terminal.draft(draft); else Terminal.open(); };
  if (!a || Live.id !== G.me || !Live.online || Live.V.on || playing || G.playing || G.scene || (window.Mision && Mision.on) || a.hurry) return go();
  close(); const how = G.toDesk(() => { if (done || n !== trip) return; $('toast').hidden = true; if (!dlg.open) go(); }); if (how !== 'va') return go(); if (!done) toast('Tu personaje va a su puesto.', ['Abrir ya', go]);
}
function totals(p) {
  const id = p.id, s = p.stats, n = G.pts(p);
  return `<p class="mut">${p.ceo ? 'CEO, ' : ''}nivel ${G.lvl(n)}, ${n} puntos${p.verifiedPts ? ` (${p.verifiedPts} verificados)` : ''}. Última actividad: ${ago(p.lastActive)}.</p>${Live.enabled ? `<p>${Live.isOn(id) ? '<span class="live">En línea ahora.</span> Lo que ves en el mapa es su movimiento real.' : G.taken(id) ? 'Se lo llevó el alienígena. Vuelve cuando se conecte.' : 'Ausente. Su personaje se mueve solo.'}</p>` : ''}
  <div class="stats"><div><b>${s.llamadas}</b>Llamadas</div><div><b>${s.respuestas}</b>Respuestas</div><div><b>${s.clientes}</b>Clientes</div><div><b>${p.prospects || 0}</b>Prospectos</div></div>
  <p style="overflow-wrap:anywhere">${s.cop > 0 ? `<b>${pesos(p)} COP</b> en ventas declaradas.` : 'Todavía sin ventas declaradas.'}</p>`;
}
function refreshTotals() {
  if (!dlg.open) return;
  if (current === 'ranking') $('db').innerHTML = rankRows();
  const v = $('ptot'), p = v && P(v.dataset.pid); if (p && current === 'person') v.innerHTML = totals(p);
}
function person(id) {
  const p = P(id); if (!p) return; const mine = id === G.me;
  show('person', name(p), `<div id="ptot" data-pid="${esc(id)}">${totals(p)}</div>
  ${p.idea ? ideaCard(p) : '<p>Sin idea registrada.</p>'}<p>${G.working(p) ? 'Su agente trabaja en: ' + clean(p.workingOn) : clean(p.status) || 'Sin estado.'}</p>
  <div class="row">${mine ? '<button class="btn main" id="p1">Mi terminal</button><button class="btn" id="p2">Apariencia</button>' + hermes() : `${G.me ? '<button class="btn main" id="p5">Ir a su lado</button>' : ''}<button class="btn" id="p3">Ver en el mapa</button><button class="btn" id="p6">Ver su terminal</button>${G.me ? '' : '<button class="btn main" id="p4">Este soy yo</button>'}`}</div>${deliveries(p)}`);
  bindVotes($('db')); bindMore(p); const on = (i, f) => { if ($(i)) $(i).onclick = f; }; on('p1', desk); on('p6', () => Terminal.open(id)); on('p2', wardrobe); on('p3', () => { close(); G.focus(id); }); on('p5', () => { close(); G.walkTo2(id); }); on('p4', () => pickOne(p));
}
const plain = t => esc(String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\*([^*\n]+)\*/g, '$1').replace(/^\s*[-•]\s+/gm, '· ')).replace(/https?:\/\/(?:(?!&(?:quot|#39|lt|gt);)[^\s<])*(?!&(?:quot|#39|lt|gt);)[^\s<.,;:)\]]/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 46)}</a>`);
const delivery = (d, i, own, title) => `<details><summary>${d.ok ? '' : 'Falló. '}${title}${clean(d.task).slice(0, 90)} (${ago(d.t)})</summary><div>${plain(d.text || d.summary)}</div>${own && d.ok ? `<button class="btn" data-more="${i}">Seguir con esto</button>` : ''}</details>`;
const deliveries = p => `<h3>${p.id === G.me ? 'Lo que ya entregó' : 'Entregas de su agente'}</h3>${(p.deliverables || []).map((d, i) => delivery(d, i, p.id === G.me, '')).join('') || '<p class="mut">Aún no hay entregas.</p>'}`;
function given(p, t) { person(p.id); const e = $('db').querySelectorAll('details')[(p.deliverables || []).findIndex(d => d.t === t)]; if (e) { e.open = true; e.scrollIntoView({ block: 'start' }); } }   // one of them, open
const bindMore = p => $('db').querySelectorAll('[data-more]').forEach(b => {
  const d = p.deliverables[b.dataset.more]; if (!d || !d.ok || p.id !== G.me) return;
  const task = G.clean(d.task).slice(0, 80);   // the delivery on this card, even if another one arrives before the click
  b.onclick = () => { if (p.id === G.me) agent('tarea', `Sigue con tu entrega «${task}»: `); };
});

function vote(id) {
  const p = P(id); if (!p) return; const v = [0, 0, 0, 0];
  show('vote', `Calificar la idea de ${name(p)}`, `<p class="big">${clean(p.idea)}</p>${AXES.map(([n, q, lo, hi], i) => `<fieldset class="axis"><legend>${q} <small>${n}</small></legend><div class="five">${[1, 2, 3, 4, 5].map(k => `<button data-v="${i}${k}" aria-pressed="false" aria-label="${q} ${k} de 5">${k}</button>`).join('')}</div><div class="ends"><span>${lo}</span><span>${hi}</span></div></fieldset>`).join('')}<p id="vm" role="status"></p><p class="mut">También puedes tocar una opción en la encuesta que el bot publicó en el grupo: pone la misma nota en las cuatro.</p><div class="send">${sender('v', 'Votar')}</div>`);
  const paint = wire('v', () => (v.every(Boolean) ? `!voto @${ref(p)} ${v.join(' ')}` : '')), say = () => { const n = v.filter(Boolean).length, m = v.reduce((a, b) => a + b, 0) / 4; $('vm').textContent = n < 4 ? `Faltan ${4 - n} ${n === 3 ? 'nota' : 'notas'}.` : `Tu promedio es ${dec(Math.round(m * 100) / 100)}. La idea pasa con ${dec(S().rules.idea_pasa || 3.5)}.`; }; say();
  $('db').querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { const [i, k] = b.dataset.v; v[i] = +k; b.parentNode.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); paint(); say(); }; });
}

// ---------------------------------------------------------------- the agent's menu: ask, log progress, idea, status
const STARTS = [['Buscar clientes', 'Busca 10 negocios de ___ en ___ que tengan WhatsApp'], ['Mensaje de venta', 'Escribe un mensaje corto de WhatsApp para ofrecer ___ a ___'], ['Revisar un enlace', 'Lee este enlace y dime qué me sirve para mi idea: ___'], ['Estudiar la competencia', 'Compara 5 competidores de mi idea: precio, promesa y qué les falta']];
const chips = (id, L, cur) => `<div class="opts" id="${id}">${L.map(([v, n]) => `<button data-o="${v}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`, pick = (id, f) => { $(id).onclick = e => { const b = e.target.closest('[data-o]'); if (!b) return; $(id).querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); f(b.dataset.o); }; };
const text = i => $(i).value.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const FORMS = {
  tarea: ['Pedir', (p, pre) => (direct() ? asking(p, pre) : `<label class="f">¿Qué necesitas?<textarea id="f1" rows="4" maxlength="${p.ceo ? 12000 : 3000}" placeholder="Busca 10 barberías en Pasto con WhatsApp">${esc(pre || '')}</textarea></label><p class="mut">Tu agente también lee fotos, notas de voz y PDF: en el grupo, responde a ese mensaje con !tarea y lo que necesitas.</p>${p.pass ? `<fieldset><legend>Con qué modelo</legend>${chips('fe', [['', 'El de siempre'], ['pase', 'El del CEO, una sola vez']], '')}</fieldset>` : ''}<fieldset><legend>Empezar con un ejemplo</legend><div class="opts">${STARTS.map(([n], i) => `<button data-start="${i}">${n}</button>`).join('')}</div></fieldset><fieldset><legend>Cómo lo recibes</legend>${chips('fo', [['', 'Mensaje en el grupo'], ['pdf', 'Documento en PDF']], '')}</fieldset><fieldset id="fw"><legend>Cuándo</legend>${chips('f2', [['', 'Ahora'], ['hoy', 'Hoy'], ['mañana', 'Mañana'], ['diario', 'Todos los días']], '')}</fieldset><label class="f" id="f3l" hidden>Hora<input type="time" id="f3" value="08:00"></label><p class="mut" id="f3n" role="status" hidden></p>`),
    w => { const t = text('f1'), once = w.e === 'pase', pdf = !once && w.o === 'pdf', when = pdf || once ? '' : w.t; $('fo').parentNode.hidden = once; $('fw').hidden = pdf || once; $('f3l').hidden = $('f3n').hidden = !when; const gone = when === 'hoy' && $('f3').value <= clock(); $('f3n').textContent = gone ? 'Esa hora ya pasó hoy. Pon una más tarde.' : direct() ? 'A esa hora tu agente lo hace y el resultado llega al grupo de WhatsApp.' : 'Con !agenda ves lo programado y con !cancelar lo quitas.'; return t && !gone && !(pdf && t.length < 8) && !t.includes('___') ? (once ? '!singularidad ' + t : direct() && !when ? '!ahora ' + t + (pdf ? '\n\nEntrégalo en un documento PDF.' : '') : pdf ? '!documento ' + t.replace(/\n/g, ' ') : `!tarea ${when ? `${when} ${$('f3').value || '08:00'} ` : ''}${t}`) : ''; }],
  progreso: ['Sumar puntos', () => `<div class="nums">${[['llamadas', 'Llamadas', 150], ['respuestas', 'Respuestas', 300], ['clientes', 'Clientes que pagaron', 30], ['cop', 'Pesos recibidos', 50000000]].map(([k, n, m]) => `<label class="f">${n}<input type="number" min="0" max="${m}" inputmode="numeric" id="g_${k}"></label>`).join('')}</div>${direct() ? '<label class="f">Captura, para que queden verificados (opcional)<input type="file" id="proof" accept="image/*,.pdf"></label>' : ''}<p id="gp" role="status"></p>${direct() ? '<p class="mut">Si te equivocas, puedes deshacer lo último durante 30 minutos.</p><div class="row"><button class="btn" id="undo">Deshacer lo último</button></div>' : '<p class="mut">Si adjuntas una captura al enviarlo, los puntos quedan verificados. Con !deshacer borras el último durante 30 minutos.</p>'}`, () => { const v = k => Math.max(0, Math.floor(+$('g_' + k).value || 0)), a = [], r = S().rules, over = ['llamadas', 'respuestas', 'clientes', 'cop'].find(k => v(k) > +$('g_' + k).max); if (over || (v('cop') && v('cop') < 1000)) { $('gp').textContent = over ? `El máximo por mensaje es ${(+$('g_' + over).max).toLocaleString('es-CO')} ${over === 'cop' ? 'pesos' : over}.` : 'El mínimo es 1.000 pesos.'; return ''; } if (v('llamadas')) a.push(plural(v('llamadas'), 'llamada', 'llamadas')); if (v('respuestas')) a.push(plural(v('respuestas'), 'respuesta', 'respuestas')); if (v('clientes')) a.push(plural(v('clientes'), 'cliente', 'clientes')); if (v('cop') >= 1000) a.push(v('cop') + ' pesos'); $('gp').textContent = `Suma ${v('llamadas') * r.llamada + v('respuestas') * r.respuesta + v('clientes') * r.cliente + Math.floor(v('cop') / r.cop_por_punto)} puntos.`; return a.length ? '!progreso ' + a.join(', ') : ''; }],
  idea: ['Mi idea', p => `${p.idea ? `${ideaCard(p)}<div class="row"><button class="btn" id="fj">Pedir revisión de El Juez</button></div>` : ''}<label class="f">${p.idea ? 'Cambiarla por otra' : 'Describe tu idea'}<textarea id="f1" rows="3" maxlength="1500" placeholder="Chatbot de citas para barberías"></textarea></label>${direct() ? '<label class="f">PDF con más detalle (opcional)<input type="file" id="proof" accept=".pdf"></label>' : ''}<p class="mut">El grupo la califica durante 48 horas y pasa con ${dec(S().rules.idea_pasa || 3.5)}. En los listados se ven las primeras palabras; tu agente y El Juez leen todo, también el PDF que adjuntes${direct() ? '' : ' al enviarla'}.${p.idea ? ' Si la tuya ya tiene votos no se puede cambiar, y después de un rechazo hay que esperar una semana.' : ''}</p>`, () => { const t = text('f1').replace(/\n/g, ' '); return t ? '!idea ' + t : ''; }],
  estado: ['Mi estado', p => `<label class="f">Lo que se lee sobre tu personaje<input id="f1" maxlength="60" placeholder="Llamando clientes" value="${esc(G.clean(p.status) === 'Entrega lista' ? '' : G.clean(p.status))}"></label>`, () => { const t = $('f1').value.trim(); return t ? '!estado ' + t : ''; }],
};
const asking = (p, pre) => `<label class="f">¿Qué necesitas?<textarea id="f1" rows="4" maxlength="3000" placeholder="Busca 10 barberías en Pasto con WhatsApp">${esc(pre || '')}</textarea></label><fieldset><legend>Empezar con un ejemplo</legend><div class="opts">${STARTS.map(([n], i) => `<button data-start="${i}">${n}</button>`).join('')}</div></fieldset>${p.pass ? `<fieldset><legend>Con qué modelo</legend>${chips('fe', [['', 'El de siempre'], ['pase', 'El del CEO, una sola vez']], '')}</fieldset>` : ''}<fieldset><legend>Cómo lo recibes</legend>${chips('fo', [['', 'Respuesta'], ['pdf', 'Documento en PDF']], '')}</fieldset><fieldset id="fw"><legend>Cuándo</legend>${chips('f2', [['', 'Ahora'], ['hoy', 'Hoy'], ['mañana', 'Mañana'], ['diario', 'Todos los días']], '')}</fieldset><label class="f" id="f3l" hidden>Hora<input type="time" id="f3" value="08:00"></label><p class="mut" id="f3n" role="status" hidden></p>${p.ceo ? '<p class="mut">Desde aquí tu agente no entra a tu PC. Si lo necesitas, pídelo por WhatsApp con !tarea.</p>' : ''}`;
async function plans(box = $('plans')) {   // the answer belongs to this form, even while another tab is in front of it
  if (!box) return; const m = member, request = box.request = (box.request || 0) + 1;
  let L; try { L = (await give('agenda')).rows || []; } catch { return; } if (m !== member || box.request !== request) return;
  box.innerHTML = L.length ? `<h3>Programado y en fila</h3>${L.map(q => `<div class="it plan"><span><b>${esc(q.when)}</b><br>${esc(q.task)}</span><button class="btn" data-off="${+q.id}">Quitar</button></div>`).join('')}` : '';
  box.querySelectorAll('[data-off]').forEach(b => { b.onclick = async () => {
    if (m !== member || b.disabled) return; b.disabled = true;
    try { const r = await order(`!cancelar ${b.dataset.off}`, [], b); if (m === member && b.isConnected) toast(r.x); }
    catch (e) { if (m === member) { b.disabled = false; if (b.isConnected) toast(whynot(e)); } return; }
    if (m === member) plans(box);
  }; });
}
const undo = () => { const m = member; return order('!deshacer', [], undo).then(r => { if (m === member) toast(r.x); }, e => { if (m === member) toast(whynot(e)); }); };
const clock = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
function quota(p) { if (p.ceo) return ''; const q = p.today, max = q ? q.max : 5, n = max - (q && q.d === day() ? q.n : 0); if (!max) return 'Tus tareas están en pausa por ahora.'; return n > 0 ? `Te ${n === 1 ? 'queda 1 tarea' : `quedan ${n} tareas`} hoy.` : 'Ya usaste tus tareas de hoy. Mañana tienes más.'; }
function agent(kind = 'tarea', pre = '', tabs = new Map()) {
  const p = me(); if (!p) return login(); const db = $('db'), saved = tabs.get(kind);
  // Keep the actual controls and their closures. A file input cannot be rebuilt from its displayed name.
  if (saved) { tabs.delete(kind); db.replaceChildren(...saved.nodes); db.oninput = saved.input; db.scrollTop = saved.top; return; }
  const F = FORMS[kind], w = { o: '', t: '' }, busy = G.working(p);
  show('agent', 'Mi agente', `<p class="state ${busy ? 'busy' : ''}"><b>${busy ? 'Trabajando' : 'Libre'}</b> ${busy ? `${clean(p.workingOn)} (desde hace ${ago(p.workingSince).replace('ahora', 'un momento')})` : quota(p)}</p><div class="seg" role="group" aria-label="Qué quieres hacer">${Object.entries(FORMS).map(([k, f]) => `<button aria-pressed="${k === kind}" data-f="${k}">${f[0]}</button>`).join('')}</div>${F[1](p, pre)}${direct() ? '<div class="send">' : ''}${sender('f', { tarea: 'Enviar a mi agente', progreso: 'Sumar', idea: 'Presentar mi idea', estado: 'Guardar' }[kind])}${direct() ? '</div><div class="plans" id="plans"></div>' : ''}${kind === 'tarea' ? deliveries(p) : ''}`);
  db.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => {
    if (b.dataset.f === kind || !b.isConnected || G.me !== p.id) return;
    tabs.set(kind, { nodes: [...db.childNodes], input: db.oninput, top: db.scrollTop }); agent(b.dataset.f, '', tabs);
  }; });
  const now = t => t.startsWith('!ahora '), opts = kind === 'tarea' ? { go: (t, here) => now(t) && Terminal.ask(t.slice(7), here), done: (r, t) => { if (!now(t)) { close(); toast(r.x); } } } : kind === 'progreso' ? { file: 'proof', done: r => { close(); toast(r.x, ['Deshacer', undo]); } } : { file: 'proof' };
  const paint = wire('f', () => F[2](w), { ...opts, retire: () => tabs.delete(kind) }); bindMore(p); if (kind === 'idea') bindVotes(db); if (kind === 'tarea' && direct()) plans(); if ($('undo')) $('undo').onclick = undo; if ($('fj')) $('fj').onclick = judge; if (kind !== 'tarea') return;
  if ($('fe')) pick('fe', v => { w.e = v; paint(); }); pick('fo', v => { w.o = v; paint(); }); pick('f2', v => { w.t = v; if (v === 'hoy' && $('f3').value <= clock()) { const h = +clock().slice(0, 2) + 1; $('f3').value = h > 23 ? '23:59' : `${String(h).padStart(2, '0')}:00`; } paint(); }); const blank = () => { const e = $('f1'), i = e.value.indexOf('___'); e.focus(); if (i >= 0) e.setSelectionRange(i, i + 3); else e.setSelectionRange(e.value.length, e.value.length); };
  $('db').querySelectorAll('[data-start]').forEach(b => { b.onclick = () => { $('f1').value = STARTS[b.dataset.start][1]; paint(); blank(); }; }); if (pre) blank();
}
function judge() { const p = me(); if (!p) return login(); if (!p.idea) return show('juez', 'El Juez', '<p>El Juez revisa ideas ya registradas. La tuya todavía no está.</p><div class="row"><button class="btn main" id="j1">Registrar mi idea</button></div>'), void ($('j1').onclick = () => agent('idea')); sendOne('El Juez', '!juez', `El Juez busca evidencia en la web sobre “${G.clean(p.idea)}” y da un veredicto de referencia en 2 a 5 minutos. Los votos que cuentan son los del grupo.`, 'Pedir la revisión'); }
function season() { const I = Tsunami.info(S()); show('season', 'La temporada', `<div class="stats"><div><b>${Math.max(0, I.left)}</b>Días para el impacto</div><div><b>${Math.round(I.shield * 100)}%</b>Escudo</div><div><b>${I.team}</b>de ${I.goal} puntos</div><div><b>${I.ark}</b>En el arca</div></div><p>Fase ${I.phase + 1} de ${I.nph}: ${esc(I.name)}. El tsunami digital llega el ${esc(I.date.toLowerCase())}: las IA se mejoran solas y llega la singularidad.</p><p>Los puntos de todos cargan el escudo. Si llega al 100 %, la estación resiste. Con ${I.arca} puntos propios subes al arca.</p><div class="row"><button class="btn main" id="s1">Ver la ola</button></div>`); $('s1').onclick = () => { close(); G.setView('tsunami'); }; }
function ark() { const I = Tsunami.info(S()); show('ark', 'El arca', `<p>Cada cápsula se llena con los puntos de su dueño. Con ${I.arca} puntos queda sellada y esa persona sube al arca el día del impacto.</p>${[...S().players].sort((a, b) => G.pts(b) - G.pts(a)).map(p => `<div class="rank"><span></span><span>${esc(name(p))}</span><b>${G.pts(p) >= I.arca ? 'A bordo' : `faltan ${I.arca - G.pts(p)}`}</b></div>`).join('')}`); }
function archive() {
  const L = S().players.flatMap(p => (p.deliverables || []).filter(d => d.ok).map(d => ({ ...d, who: name(p) }))).sort((a, b) => b.t.localeCompare(a.t));
  show('archive', 'Archivo de entregas', L.length ? `<label class="f">Buscar<input id="aq" type="search" placeholder="Una persona, un tema o una empresa"></label><div id="al"></div>` : '<p>Todavía no hay entregas. Aparecen aquí cuando un agente termina una tarea.</p>', true); if (!L.length) return;
  const low = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), all = L.map(d => low(`${d.who} ${d.task} ${d.text || d.summary}`)), paint = () => { const q = low($('aq').value).split(/\s+/).filter(Boolean), hit = L.filter((_, i) => q.every(w => all[i].includes(w))); $('al').innerHTML = hit.map(d => delivery(d, 0, false, esc(d.who) + ': ')).join('') || '<p>Nada coincide con esa búsqueda.</p>'; }; $('aq').oninput = paint; paint();
}
function bot(id) {   // someone of the bots' office
  const b = Bots.of(id), p = me(); if (!b) return; if (b.on && !p) return login(); const n = Bots.busy(S()).length, face = '<div id="bf" class="fig"></div>';
  show('bot', 'Bot', `${face}<p>${esc(b.job)}</p>${b.on ? `<p class="state ${n ? 'busy' : ''}"><b>${n ? 'Trabajando' : 'Libre'}</b> ${Bots.busy(S()).includes(p.id) ? 'Está con tu pedido. Cuando lo entregue puedes hacerle otro.' : (n ? 'Está con otro pedido, pero también recibe el tuyo. ' : '') + (p.ceo ? '' : (n => n ? `Tienes ${n} ${n === 1 ? 'pedido' : 'pedidos'} al día, aparte de tus tareas.` : 'Tus pedidos están en pausa por ahora.')(p.grokMax ?? 3))}</p><label class="f">¿Qué necesitas?<textarea id="f1" rows="4" maxlength="3000" placeholder="Compara tres programas de agenda para barberías y ponlos en una tabla"></textarea></label>${sender('q', 'Enviar el pedido', 'Taller')}` : `<p class="state ${Bots.work(S(), id).length ? 'busy' : ''}"><b>${Bots.work(S(), id).length ? 'Trabajando' : 'Libre'}</b> Trabaja cuando llega un pedido grande.</p>` + '<div class="row"><button class="btn main" id="bt">Hacer un pedido</button></div>'}`);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 28; c.height = 38; c.style.cssText = 'width:84px;height:114px;image-rendering:pixelated'; c.setAttribute('aria-hidden', 'true'); g.drawImage(Bots.art(id, 0, false), 0, 0); $('bf').append(c);
  if (b.on) wire('q', () => { const t = text('f1'); return t ? '!grok ' + t : ''; }); else $('bt').onclick = () => bot('taller');
}
function sound() { const a = Sound.prefs; show('sound', 'Música y sonido', `<label class="row" style="align-items:center"><input type="checkbox" id="z0" ${a.on ? 'checked' : ''}> Sonido activado</label>${Live.music ? `<label class="row" style="align-items:center"><input type="checkbox" id="z3" ${Rocola.hears ? 'checked' : ''}> Oír la rocola en este dispositivo</label>` : ''}<fieldset><legend>${Live.music ? 'Música de la estación, cuando la rocola no suena' : 'Música'}</legend><div class="opts">${Object.entries(Sound.TRACKS).map(([k, t]) => `<button aria-pressed="${k === a.track}" data-t="${k}">${t.name}</button>`).join('')}</div></fieldset><label class="f">Volumen de la música<input type="range" id="z1" min="0" max="100" value="${a.music}"></label><label class="f">Volumen de los efectos<input type="range" id="z2" min="0" max="100" value="${a.sfx}"></label><fieldset><legend>Animaciones</legend><label class="row" style="align-items:center"><input type="checkbox" id="z4" ${G.calm.matches ? '' : 'checked'}> Animaciones completas</label>${G.calm.asked ? '<p class="mut">Este dispositivo pide menos movimiento, por eso empiezan reducidas.</p>' : ''}</fieldset>`);
  $('z4').onchange = e => G.calm.full(e.target.checked);
  $('z0').onchange = e => { Sound.set('on', e.target.checked); mute(); }; if ($('z3')) $('z3').onchange = e => Rocola.hear(e.target.checked); $('z1').oninput = e => Sound.set('music', +e.target.value); $('z2').oninput = e => Sound.set('sfx', +e.target.value); $('z2').onchange = () => Sound.fx('points'); $('db').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { Sound.set('track', b.dataset.t); $('db').querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; }); }
const mute = () => { const on = Sound.prefs.on; $('snd').textContent = on ? 'SON' : 'OFF'; $('snd').setAttribute('aria-label', on ? 'Sonido activado. Abrir ajustes' : 'Sonido apagado. Abrir ajustes'); };
function rooms() { show('rooms', 'Salas', `<p>${G.me || G.spirit ? 'Elige una sala y tu personaje camina hasta allá.' : 'Elige una sala para verla de cerca.'}</p><div class="row">${ROOMS.filter(r => r.id !== 'pasillo').map(r => `<button class="btn" style="display:block" data-r="${r.id}">${r.name}<br><span class="mut">${r.about}</span></button>`).join('')}</div>`, true); $('db').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { close(); G.walkTo(b.dataset.r); }; }); }
function guide() {
  const r = S().rules, I = Tsunami.info(S()); show('guide', 'Cómo se juega', `<p>Cada persona trabaja una idea de negocio con su propio agente de IA. Gana quien más avance en ventas reales antes del ${esc(I.date.toLowerCase())}.</p>
  <h3>Puntos</h3><p>${r.respuesta} por respuesta, ${r.llamada} por llamada, ${r.cliente} por cliente que paga y 1 por cada $${r.cop_por_punto.toLocaleString('es-CO')}.</p>
  <h3>Ideas</h3><p>El grupo califica cada idea durante 48 horas y pasa con ${dec(r.idea_pasa || 3.5)}. Basta con tocar la encuesta del bot; en el tablero de ideas puedes poner una nota por criterio.</p>
  <h3>En la estación</h3><p>Camina con las flechas, con WASD o tocando el piso. Acércate a un objeto y pulsa E, o tócalo. Con V, o con el botón del ojo, ves todo desde los ojos de tu personaje. En Apariencia eliges ropa y mascota. Tu escritorio es el del borde dorado, y el botón Terminal te lleva hasta él. Ahí está tu terminal: le escribes a tu agente y él te responde, sin pasar por WhatsApp y con las sesiones que quieras. Tus compañeros conectados pueden leerlas, pero solo tú escribes en ellas. Conectado, todo se hace aquí con un botón: apariencia, votos, puntos, idea, estado y pedidos, y los demás lo ven al instante. Los comandos del grupo siguen funcionando. En el Archivo, detrás de Mao Merin, está la oficina de los bots: allí haces tus pedidos.</p>
  <h3>En vivo</h3><p>Con !entrar el bot te manda un enlace privado y quedas conectado en ese dispositivo: los demás te ven caminar, reaccionar (teclas 1 a 6) y escribir. El botón Chat, o la tecla T, abre el chat de la estación: lo que escribes les llega a todos los conectados, estén donde estén. El punto verde marca a quien está conectado; los demás personajes se mueven solos.</p>
  <h3>El Salón</h3><p>Aquí se habla por voz. En el escenario cualquiera puede abrir un debate o una ronda de pitch y moderarla. ${Live.music ? 'En la rocola cualquiera pone una canción o una lista de YouTube y la oyen todos. En la tele, junto a la puerta, se pone un video y lo ven al mismo tiempo quienes estén en el Salón. ' : ''}En las mesas se juega ajedrez y cuatro en línea, y en la máquina, Rompeolas. El impostor se juega por toda la estación, de 4 a 12, y los robots completan si faltan personas. El ajedrez tiene su propio ranking y partidas con 24 horas por jugada para jugar sin coincidir. La campana avisa a todos los conectados. El audio no se graba.</p>
  <h3>Ultron</h3><p>Da vueltas por la estación y vuelve al Salón cuando alguien entra. En la voz, háblale como a cualquiera; para que se calle, díselo. También puedes acercarte y escribirle, o nombrarlo en el chat desde el Salón. Pídele que camine, baile, te siga, salga o juegue contigo. Si le pides un trabajo para tu agente, te lee el encargo y sale cuando dices que sí: cuenta como una !tarea tuya. Cuando hay alguien en la voz, él la escucha: lo que se habla se convierte en texto en el computador de Mauro y ese texto va a Claude, que piensa la respuesta. El audio y la conversación no se guardan. Al terminar anota lo que le contaste de ti, para recordarte la próxima vez: se borra con <b>!memoria borrar ultron</b> y se apaga con <b>!memoria apagar</b>.</p>
  <p>Quien pasa 3 días sin actividad se duerme en su puesto.</p><div class="row"><button class="btn main" id="h1">Ver las salas</button></div>`); $('h1').onclick = rooms;
}
function more() { show('more', 'Más', `<div class="row">${direct() ? '<button class="btn" data-m="novedades">Novedades</button>' : ''}<button class="btn" data-m="mapa">Salas</button><button class="btn" data-m="stage">Escenario</button><button class="btn" data-m="impostor">El impostor</button><button class="btn" data-m="chess">Ajedrez</button><button class="btn" data-m="tsunami">Tsunami</button><button class="btn" data-m="ranking">Ranking</button><button class="btn" data-m="guia">Cómo se juega</button>${Live.music ? '<button class="btn" data-m="rocola">Rocola</button>' : ''}${Live.tele ? '<button class="btn" data-m="video">Tele</button>' : ''}<button class="btn" data-m="sonido">Sonido</button><button class="btn" data-m="privacidad">Privacidad</button></div>`); $('db').querySelectorAll('[data-m]').forEach(b => { b.onclick = () => route(b.dataset.m); }); }

// ---------------------------------------------------------------- wardrobe
const pending = () => { try { return JSON.parse(store.get('look') || 'null'); } catch { return null; } };
const pendingArgs = () => { const q = pending(); return q && q.id === G.me ? [q.id, q.code] : [null, null]; };
function wardrobe() {
  const p = me(); if (!p) return login(); const F = Sprites.cat.fields, at = k => F.findIndex(f => f.k === k), PET = at('pet'), TONE = at('petColor'); let idx = [...Sprites.full(G.lookOf(p))].map(c => parseInt(c, 36)), dir = 0;
  show('espejo', 'Apariencia', `<div class="dress"><div class="fig"><canvas id="fig" width="58" height="52" role="img" aria-label="Vista previa de tu personaje"></canvas><div class="row"><button class="btn" id="d1">Girar</button><button class="btn" id="d2">Al azar</button></div></div><div>${F.map((f, i) => `<fieldset ${i === TONE ? 'id="tone"' : ''}><legend>${f.n}</legend><div class="opts ${i === PET ? 'pets' : ''}">${f.o.map((o, k) => (o.only && !(p.gifts || []).includes(o.only) ? '' : `<button data-i="${i}" data-k="${k}" aria-label="${f.n}: ${o.n}" ${o.c ? `class="sw" style="--c:${o.c}" title="${o.n}"` : ''}>${o.c ? '' : o.n}</button>`)).join('')}</div></fieldset>`).join('')}</div></div><div class="send">${sender('l', 'Guardar')}</div>`, true);
  const code = () => Sprites.encode(idx), tint = () => F[TONE].o[idx[TONE]].c, faces = [...$('db').querySelectorAll(`[data-i="${PET}"]`)].slice(1).map(b => { const c = document.createElement('canvas'); c.width = 22; c.height = 18; c.dataset.k = b.dataset.k; b.prepend(c); return c; }); let send;
  const paint = () => { const c = $('fig'), g = c.getContext('2d'), kind = idx[PET]; g.clearRect(0, 0, 58, 52); g.drawImage(Sprites.sprite(code(), 'drul'[dir], 0, 'stand', p.ceo), kind ? 7 : 17, 11); if (kind) { const h = Pets.heightOf({ kind }, 0, true); g.drawImage(Pets.sprite(kind, tint(), 'w0', true), 33, 47 - Pets.GROUND - h); } faces.forEach(q => { const z = q.getContext('2d'); z.clearRect(0, 0, 22, 18); z.drawImage(Pets.sprite(+q.dataset.k, tint(), 'w0'), 0, 0); }); $('tone').hidden = !kind; $('db').querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', idx[b.dataset.i] === +b.dataset.k)); G.tryLook(p.id, code()); if (send) send(); };
  $('db').querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { idx[b.dataset.i] = +b.dataset.k; Sound.fx('dress'); paint(); }; });
  $('d1').onclick = () => { dir = (dir + 1) % 4; paint(); }; $('d2').onclick = () => { idx = F.map((f, i) => { if (i === PET || i === TONE) return idx[i]; const L = f.o.map((q, k) => k).filter(k => !f.o[k].only || (p.gifts || []).includes(f.o[k].only)); return L[Math.random() * L.length | 0]; }); Sound.fx('dress'); paint(); };
  send = wire('l', () => `!apariencia ${code()}`, { done: (r, t) => { p.look = t.split(' ')[1]; const q = me(); if (q) q.look = p.look; store.set('look', null); G.tryLook(null); close(); crew(); toast(r.x); } }); if ($('lDo')) return paint(); const keep = () => { store.set('look', JSON.stringify({ id: p.id, code: code() })); toast('Envía el mensaje en el grupo para que todos vean el cambio.'); }; $('la').addEventListener('click', keep); $('lb').addEventListener('click', keep); paint();
}
function settleLook() { const q = pending(); if (!q) return; const p = P(q.id); if (p && p.look === q.code) { store.set('look', null); if (q.id === G.me) { G.tryLook(null); toast('Tu nueva apariencia ya la ven todos.'); Sound.fx('points'); } } }

// ---------------------------------------------------------------- frame around the map
const route = k => ({ identificar: () => (me() ? claim(me()) : login()), puesto: desk, espejo: wardrobe, mapa: rooms, tsunami: () => { close(); G.setView(G.view === 'tsunami' ? 'station' : 'tsunami'); }, guia: guide, mas: more, juez: judge, mando: season, ideas: () => { show('ideas', 'Tablero de ideas', ideasHtml()); bindVotes($('db')); }, ranking: () => show('ranking', 'Ranking', rankRows()), arca: ark, rocola: () => Rocola.panel(), privacidad: () => Rocola.privacy(), tele: () => Tele.use(), video: () => Tele.panel(), sonido: sound, novedades: () => Novedades.open(), archivo: archive, stage: () => Salon.panel(), bell: () => Salon.ring(), four: () => Juegos.four(), chess: () => Ajedrez.show(), impostor: () => Impostor.panel(), mision: () => Mision.panel(), arcade: () => Juegos.arcade(), ultron: () => Ultron.panel() }[k] || (() => {}))();
G.on.use = (k, it) => (k === 'imp' ? Impostor.use(it) : k === 'terminal' ? Terminal.open(it.id) : k === 'persona' ? person(it.id) : k === 'bot' ? bot(it.id) : route(k));
G.on.prompt = it => { const b = $('prompt'); b.hidden = !it || G.view !== 'station' || G.scene || (it.k === 'stage' && !!Live.stage); if (it) b.innerHTML = `<kbd class="hide-s">E</kbd>${esc(it.name)}`; };
G.on.room = r => { roomCard(r); voice(); Salon.refresh(); };
const eye = v => { $('eye').setAttribute('aria-pressed', v); $('eye').title = $('eye').ariaLabel = v ? 'Volver al mapa (V)' : 'Ver desde los ojos de tu personaje (V)'; }, tools = () => { const map = G.view === 'station'; $('zin').hidden = $('zout').hidden = !map || G.first || G.scene; $('eye').hidden = !map || !G.me; G.on.prompt(G.near); };
const fingers = () => matchMedia('(pointer:coarse)').matches, ways = on => { $('hint').textContent = on ? 'Esc suelta el mouse, V vuelve al mapa' : 'Clic para mirar con el mouse, WASD para caminar, V para volver'; }; let hinted = '';
G.on.first = v => {
  eye(v); tools(); document.querySelector('.app').classList.toggle('eyes', v); if (v) { hinted = $('hint').textContent; ways(false); } else $('hint').textContent = hinted;
  if (v && !store.get('camara')) { store.set('camara', '1'); toast(fingers() ? 'Con el pulgar izquierdo caminas y con el derecho miras. Toca a alguien para ver su ficha.' : 'Haz clic y mira con el mouse. Caminas con WASD, usas las cosas con E, sueltas el mouse con Esc y vuelves al mapa con V.'); }
}; G.on.aim = v => { if (G.first) ways(v); }; $('eye').onclick = () => G.setFirst(!G.first);
G.on.view = v => { $('room').hidden = v !== 'station'; tools(); $('tsu').textContent = v === 'station' ? 'Tsunami' : 'Volver'; G.on.prompt(G.near); voice(); Salon.refresh(); };

// ---------------------------------------------------------------- live and voice
const WHY = { salon: 'Para hablar tienes que estar en el Salón.', navegador: 'Este navegador no permite voz. Abre la página en Chrome, Edge o Safari.', NotAllowedError: 'El navegador no dio permiso para usar el micrófono. Actívalo en los permisos del sitio.', NotFoundError: 'No encontré un micrófono en este dispositivo.', NotReadableError: 'Otra aplicación está usando el micrófono.', turno: 'Ahora hablan quienes están en la mesa. Tu micrófono se abre cuando te toque.' };
const why = e => { if (e.message !== 'fuera') toast((WHY[e.name] || WHY[e.message] || 'No se pudo conectar la voz. Intenta de nuevo.') + (Live.V.on && !Live.V.mic && e.message !== 'turno' ? ' Por ahora solo escuchas.' : '')); };
let voiceKey = '';
const micIcon = on => `<svg viewBox="0 0 10 10" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M4 0h2v5H4zM2 3h1v3H2zM7 3h1v3H7zM3 6h4v1H3zM4 7h2v2H4zM3 9h4v1H3z"/>${on ? '' : `<path fill="#ff7a6b" d="${Array.from({ length: 9 }, (_, i) => `M${i} ${8 - i}h2v1h-2z`).join('')}"/>`}</svg>`;
function voice() {
  const box = $('voice'), show = Live.enabled && G.view === 'station' && G.room === 'salon' && G.me, v = Live.V, quiet = v.on && !Live.mayTalk(), low = !v.on || !!Live.stage, n = Live.inVoice(), ready = Live.id && Live.id === G.me, key = [show, ready, v.on, v.busy, v.mic, v.blocked, n, Live.canVoice, Live.online, quiet, low].join(); if (key === voiceKey) return; voiceKey = key; box.hidden = !show; box.className = 'voice ' + (!v.on ? 'ask' : low ? 'in low' : 'in'); const home = low ? $('low') : $('low').parentNode; if (box.parentNode !== home) home.insertBefore(box, low ? $('social') : null); if (!show) return;
  const had = document.activeElement && document.activeElement.dataset.v, count = n ? `${n} en la voz` : 'Nadie en la voz';
  const micLabel = v.mic ? 'Silenciar tu micrófono y seguir escuchando (M)' : 'Activar tu micrófono (M)';
  box.innerHTML = !ready ? '<small>Voz del Salón</small><button class="btn main" data-v="link">Conectarme para hablar</button>' : !Live.online || !Live.canVoice ? '<small>Voz no disponible en este momento</small>'
    : quiet ? `<small><span class="hide-s">${window.Impostor && Impostor.playing ? (Live.imp.phase === 'meet' ? 'Solo escuchas' : 'En silencio hasta la reunión') : v.held ? 'Micrófono en pausa: habla la mesa' : 'Habla la mesa'}</span><span class="only-s">${micIcon(false)}En pausa</span></small><button class="btn" data-v="leave" aria-label="Salir de la voz" title="Salir de la voz">Salir</button>`
    : v.on ? `<small class="${v.blocked ? '' : 'hide-s'}">${v.blocked ? 'Toca para oír' : count}</small><button class="btn ${v.mic ? 'on' : ''}" data-v="mic" aria-label="${micLabel}" title="${micLabel}" ${v.busy ? 'disabled' : ''}>${micIcon(v.mic)}<span>${v.mic ? 'Silenciar' : 'Activar'}</span></button><button class="btn" data-v="leave" aria-label="Salir de la voz" title="Salir de la voz">Salir</button>`
    : `<small>${count}</small><button class="btn main" data-v="join" title="Entras con el micrófono activo" ${v.busy ? 'disabled' : ''}>${v.busy ? 'Conectando' : 'Unirme a la voz'}</button>${v.busy ? '' : '<button class="btn" data-v="listen" title="Entras con el micrófono apagado y lo activas cuando quieras">Solo escuchar</button>'}`;
  if (had) { const b = box.querySelector(`[data-v="${had}"]`) || box.querySelector('button'); if (b) b.focus(); }
}
$('voice').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; ({ link: () => (Live.elsewhere ? Live.resume() : join()), join: () => Live.join().then(() => Live.mic(true)).catch(why), listen: () => Live.join().catch(why), leave: () => Live.leave(), mic: () => Live.mic(!Live.V.mic).catch(why) })[b.dataset.v](); };
addEventListener('keydown', e => { if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open],.nave') || !Live.V.on || !Live.mayTalk()) return; Live.mic(!Live.V.mic).catch(why); });
Live.on.change = () => { if (!S()) return; Salon.refresh(); crew(); voice(); missed(); };
Live.on.hush = v => toast(v ? (window.Impostor && Impostor.playing ? 'Tu micrófono queda en pausa hasta la reunión.' : 'Empezó la ronda: tu micrófono queda en pausa hasta que puedas hablar.') : 'Tu micrófono está abierto otra vez.');
// the rare visit: its files arrive only when he does. Later on it is enough to know whom he took
const assets = new Map(), asset = f => { if (!assets.has(f)) assets.set(f, new Promise((ok, no) => { const s = document.createElement('script'); s.src = `js/${f}.js${(/\?.*/.exec(document.querySelector('script[src*="js/ui.js"]').src) || [''])[0]}`; s.onload = ok; s.onerror = () => { assets.delete(f); no(new Error(f)); }; document.head.append(s); })); return assets.get(f); };
let visit = null; Live.on.alien = async g => { visit = g && g.on; G.away = g && g.away; if (visit) kind = visit.kind; if (!S()) return; crew(); raids(g); attack(); if (visit && !window.Invader) try { for (const f of ['chase', 'alienart', 'aliensound', 'alien']) await asset(f); } catch { return; } if (window.Invader) Invader.set(visit); };
// the fight: while he is around, whoever is connected may go out and save one person. The relay says who fights, and what became of it
const DARK = 9000; let kind = 'gris', known = null;   // ms until he is inside; known: the fights already told. The button is there while he can be seen, and goes with him
const same = (g, r) => !!r && r.n === (g.on || g.away || {}).n, raider = id => { const g = Live.alien, r = g && same(g, g.raids) && g.raids.list[id]; return !!r && !r.end && Live.now() - r.at < 45e4; }, called = id => (id === 'juez' ? 'El Juez' : P(id) ? name(P(id)) : 'alguien');
function hostages() {   // whom he takes in this visit: real people who are not connected, and nobody he already had from before
  const g = Live.alien, o = g && g.on, a = g && g.away; if (!o && !a) return []; const was = o ? o.out && { at: o.out.at, ids: [...o.out.here, ...o.out.back] } : a.was, late = (p, t) => Date.parse(p.joined) > t;
  return S().players.filter(p => p.id !== G.me && p.lastActive && !Live.isOn(p.id) && !(o ? o.here.includes(p.id) || o.log.some(q => q[1] === p.id) || (o.saved || []).includes(p.id) : a.here.includes(p.id) || a.back.includes(p.id) || late(p, a.at)) && (!was || was.ids.includes(p.id) || late(p, was.at)));
}
function mayFight() {
  const g = Live.alien, o = g && g.on, now = Live.now(); if (!g || !S() || !G.me || Live.id !== G.me || !Live.online || Live.elsewhere || (window.Asalto && Asalto.on)) return false;
  if (!o || now < o.at + DARK || o.phase === 'ship' || (o.phase === 'hunt' && o.who === G.me) || (o.phase === 'leave' && !(window.Invader ? Invader.spot : now - o.from < 4500))) return false; return !(same(g, g.raids) && g.raids.list[G.me]);
}
const attack = () => { $('fight').hidden = going || !mayFight() || (window.Mision && Mision.on) || G.view !== 'station'; }; setInterval(attack, 150);
function raids(g) {   // what the others do
  const r = g && same(g, g.raids) ? g.raids : null, old = known; known = r ? structuredClone(r) : { n: 0, list: {} }; if (!r || !old || visit) return;   // while he is here nothing is written on the screen
  for (const [id, q] of Object.entries(r.list)) { const was = old.n === r.n && old.list[id]; if (id === G.me || !P(id)) continue; if (!was && !q.end) toast(`${called(id)} salió a pelear contra el alien.`); else if (q.end === 1 && !(was && was.end)) toast(`${called(id)} salvó a ${called(q.who)}.`); else if (q.end === 3 && !(was && was.end)) toast(`${called(id)} se rindió. El alien se fue antes de terminar.`); }
}
const GONE = 'Ya se fue.', REFUSED = { lleno: 'Ya son seis en la pelea.', tarde: GONE, repetido: 'Ya peleaste en esta visita.', elegido: 'Ahora viene por ti: no puedes salir a pelear.' };
let going = false;
async function fight() {   // pressing the button is going out: from there, fight or give up
  if (going) return; if (!mayFight()) return attack(); going = true; attack(); try { await goOut(); } finally { going = false; attack(); }
}
async function goOut() {
  try { for (const f of ['alienart', 'aliensound', 'raid', 'cine', 'asalto', 'escuadra']) await asset(f); } catch { return toast('No se pudo abrir la pelea. Revisa tu internet.'); }
  if (Asalto.on || !mayFight()) return; const L = hostages().map(p => p.id), look = Sprites.decode(G.lookOf(me())) || {}; let g = null; try { g = (await Live.act('alien', 'raid', { v: 1, crew: L })).g; } catch (e) { return toast(REFUSED[e.message] || 'No se pudo empezar la pelea. Intenta de nuevo.'); } const { seed, crew } = g; Escuadra.enter(g); if (!AlienSound.kind) AlienSound.start(kind, seed);   // with nobody to take, he goes for El Juez
  Asalto.open({ kind, seed, crew, name: called, sprite: (id, dir, pose = 'stand') => (id === 'juez' ? Sprites.juez(0) : P(id) ? Sprites.sprite(G.lookOf(P(id)), dir, 0, pose, P(id).ceo) : null), skin: look.skin || '#c98f63', suit: look.color || '#33415c',
    net: Escuadra.net, use: Escuadra.use, team: Escuadra.others, peers: Escuadra.peers, prize: () => Escuadra.saved(G.me), safe: () => Escuadra.all, pause: on => Live.act('alien', 'pause', { on }).catch(() => {}), won: async () => true, fell() {},   // who was saved and who fell is written down by the relay
    gaveUp: () => { const left = window.Invader ? Invader.spared : []; Live.act('alien', 'giveup', { left }).catch(() => {}); return L.filter(id => !left.includes(id)); }, left: () => { Escuadra.leave(); if (!window.Invader || !Invader.state.on) AlienSound.stop(); window.UI.crew(); attack(); } });
}
$('fight').onclick = fight;
// taken by the Emperor with the page closed or in another tab: they can still see what happened, once per device
const replay = async () => { try { for (const f of ['alienart', 'aliensound', 'nave']) await asset(f); } catch { return toast('No se pudo abrir. Revisa tu internet.'); } if (Nave.on) return; AlienSound.start('nave', 7); Nave.open(Live.now(), () => AlienSound.stop()); };
const missed = () => { const p = me(); if (!p || Live.id !== p.id || !(p.gifts || []).includes('rocky') || store.get('nave') || visit || document.hidden) return; store.set('nave', '1'); toast('El Emperador te llevó a su nave mientras no mirabas.', ['Ver qué pasó', replay]); };
G.on.haunt = v => { if (v) $('hint').textContent = 'WASD o un toque para moverte, E para identificarte'; else if (!G.me) $('hint').textContent = 'Arrastra para mover el mapa'; if (!v) roomCard(null); tools(); };
let dropped = false; Live.on.link = v => { if (v) Terminal.refresh(); if (!v && G.me && !Live.elsewhere) { dropped = true; toast('Se cayó la conexión en vivo. Se reintenta sola.'); } else if (v && dropped) { dropped = false; toast('Conexión en vivo recuperada.'); } };
Live.on.me = id => { if (P(id) && G.me !== id) enter(id); };
Live.on.arrive = id => { const p = P(id); if (p && G.me && id !== G.me) toast(`${name(p)} entró a la estación.`); };
Live.on.expired = () => toast('Tu conexión venció. Envía !entrar en el grupo para volver a conectarte.');
Live.on.out = () => toast('Este dispositivo quedó desconectado. Envía !entrar en el grupo para volver.');
Live.on.elsewhere = () => toast('Te conectaste en otra pestaña o dispositivo. Aquí solo quedas mirando.', ['Seguir aquí', () => Live.resume()]);
Live.on.lost = () => toast('Se cortó la voz. Vuelve a unirte desde el Salón.');
async function byLink() { const m = /entrar=([\w.-]+)/.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname + location.search); try { const id = await Live.login(m[1]); if (P(id)) { close(); enter(id); toast(`Hola, ${name(P(id))}. Ya estás en vivo.`); } return true; } catch (e) { toast(e.message === 'enlace' ? 'Ese enlace ya se usó o venció. Pide otro con !entrar.' : 'No se pudo conectar. Revisa tu internet y pide otro enlace con !entrar.'); return false; } }
addEventListener('hashchange', () => { if (S()) byLink(); });
function roomCard(r) { const q = r || (G.me ? null : { name: 'Estación completa', about: 'Entra con tu personaje para recorrerla' }); if (q) $('room').innerHTML = `<b>${q.name}</b>${r ? `<span>${q.about}</span>` : ''}`; }
$('prompt').onclick = () => G.use(); $('zin').onclick = () => G.zoom(1); $('zout').onclick = () => G.zoom(-1); $('snd').onclick = sound; $('who').onclick = account;
document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => route(b.dataset.open); });
document.querySelectorAll('[data-show]').forEach(b => { b.onclick = () => { const e = $(b.dataset.show), was = e.classList.contains('show'); hideSheets(); if (!was) e.classList.add('show'); }; });
$('st').addEventListener('pointerdown', hideSheets);
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => Sound.unlock(), { capture: true });
document.addEventListener('click', e => { if (e.target.closest('button,a.btn,summary')) Sound.fx('click'); });
const mc = $('map').firstElementChild, mg = mc.getContext('2d'); let mapAt = 0, framed = false;
$('map').onclick = e => { const r = mc.getBoundingClientRect(); if (!e.clientX) return rooms(); const x = (e.clientX - r.left) / r.width * World.W, y = (e.clientY - r.top) / r.height * World.H, q = ROOMS.find(o => x >= o.x && x < o.x + o.w && y >= o.y - 2 && y < o.y + o.h); if (q) G.walkTo(q.id); };
G.on.frame = t => { const off = G.view !== 'station' || G.overview || G.scene || G.tele; if ($('map').hidden !== off || !framed) { framed = true; $('map').hidden = off; $('low').parentNode.classList.toggle('nomap', off); } if (t - mapAt < 200 || G.view !== 'station') return; mapAt = t; mg.imageSmoothingEnabled = true; mg.drawImage(G.mini, 0, 0); const own = !G.playing && G.actors[G.me]; if (own) { const x = own.sx / 4, y = own.sy / 4; mg.fillStyle = '#ffd34a'; mg.fillRect(x - 11, y - 14, 22, 16); mg.fillStyle = '#1a1108'; mg.fillRect(x - 7, y - 10, 14, 8); } for (const a of Object.values(G.actors)) { if (G.taken(a.p.id) || (G.playing && a.p.id !== G.me)) continue; const mine = a.p.id === G.me; mg.fillStyle = mine ? '#ffffff' : a.online ? '#4fe07a' : '#ffaa33'; const s = mine ? 8 : a.online ? 7 : 5; mg.fillRect(a.x / 4 - s / 2, a.y / 4 - s, s, s); } if (G.spirit) { mg.fillStyle = '#cfe0ff'; mg.fillRect(G.spirit.x / 4 - 4, G.spirit.y / 4 - 8, 8, 8); } if (G.playing) G.playing.mini(mg); const q = window.Invader && Invader.spot; if (q) { mg.fillStyle = '#050806'; mg.fillRect(q.x / 4 - 5, q.y / 4 - 17, 10, 18); mg.fillStyle = '#8dffb4'; mg.fillRect(q.x / 4 - 4, q.y / 4 - 16, 8, 16); } };

function crew() {
  const live = S().players.filter(p => Live.isOn(p.id)).length; $('crewn').textContent = live ? `${live} en línea` : plural(S().players.length, 'persona', 'personas'); const box = $('crew'), keep = document.activeElement && document.activeElement.dataset.id; box.textContent = '';
  for (const p of S().players) { const b = document.createElement('button'), w = G.working(p), L = Live.isOn(p.id), a = G.actors[p.id], z = !L && G.asleep(p), st = L ? (raider(p.id) || (window.Mision && Mision.has(p.id)) ? 'Peleando' : a && a.role ? 'En escena' : a && a.voice ? 'En la voz' : 'En línea') : G.taken(p.id) ? 'Abducido' : w ? 'Agente trabajando' : G.audited(p) ? 'Con El Juez' : z ? (p.lastActive ? 'Dormido' : 'Sin reclamar') : 'Ausente'; b.className = 'crew' + (p.id === G.me ? ' me' : ''); b.dataset.id = p.id; b.append(pic(p)); b.insertAdjacentHTML('beforeend', `<span><span class="n">${esc(name(p))}</span><br><span class="s ${L ? 'on' : w ? 'busy' : ''}">${p.ceo ? 'CEO, ' + st.toLowerCase() : st}</span></span><span class="p">${G.pts(p)} pts<small>nivel ${G.lvl(G.pts(p))}</small></span>`); b.onclick = () => person(p.id); box.append(b); if (keep === p.id) b.focus(); }
}
function side() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); const who = id => { const p = P(id); return p ? name(p) : id === 'juez' ? 'El Juez' : id === 'mao' ? 'Mao Merin' : id; };
  $('side').innerHTML = tab === 'rank' ? rankRows() : tab === 'ideas' ? ideasHtml() : [...(S().feed || [])].reverse().slice(0, 60).map(f => `<div class="it"><time datetime="${esc(f.t)}">${ago(f.t)}</time><b>${esc(who(f.who))}</b><p>${clean(f.text)}</p></div>`).join('') || '<p>Sin actividad todavía.</p>'; bindVotes($('side'));
}
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; side(); }; b.onkeydown = e => { const L = [...document.querySelectorAll('[data-tab]')], n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { const q = L[(L.indexOf(b) + n + L.length) % L.length]; q.click(); q.focus(); } }; });

let lastRaw = '', delivered = null, base = null, rows = [], generation = 0; const newer = new Map();   // newer, rows: what was changed after the file that is published, as the relay tells it. The answers of the agents only come in the file
// Old publications have only a timestamp. A numeric revision breaks ties within the same second.
const revision = s => Number.isFinite(s.revision) ? s.revision : Number.isFinite(s.rev) ? s.rev : null;
const compare = (a, b) => Date.parse(a.updated ?? a.u) - Date.parse(b.updated ?? b.u) || (revision(a) ?? -1) - (revision(b) ?? -1);
function whole() {
  const s = structuredClone(base), u = s.updated;
  for (const [id, q] of newer) { if (compare(q, base) <= 0) { newer.delete(id); continue; } const i = s.players.findIndex(p => p.id === id); if (i < 0) s.players.push({ ...q.p, deliverables: [] }); else s.players[i] = { ...q.p, deliverables: s.players[i].deliverables }; if (Date.parse(q.u) > Date.parse(s.updated)) s.updated = q.u; }
  rows = rows.filter(f => Date.parse(f.t) > Date.parse(u)); if (rows.length) s.feed = [...(s.feed || []), ...rows].sort((a, b) => a.t.localeCompare(b.t)).slice(-80); return s;
}
function renew() { const s = whole(), gone = G.me && !s.players.some(p => p.id === G.me); G.sync(s); Live.refresh(); if (gone) enter(null); crew(); side(); refreshTotals(); settleLook(); missed(); facts(); }
function facts() { const I = Tsunami.info(S()); $('season').innerHTML = I.arrived ? '<b>Llegó la singularidad</b>' : `Tsunami en <b>${plural(I.left, 'día', 'días')}</b>, fase ${I.phase + 1}: ${esc(I.name)}`; $('shield').innerHTML = `Escudo <b>${Math.round(I.shield * 100)}%</b>`; $('upd').textContent = 'Actualizado: ' + ago(S().updated); }
Live.on.fresh = (L, feed) => {
  for (const q of L) { const was = newer.get(q.p.id); if (!was || compare(q, was) >= 0) newer.set(q.p.id, { u: q.u, p: q.p, revision: revision(q) }); } rows = [...rows, ...feed.filter(f => !rows.some(x => x.t === f.t && x.who === f.who && x.text === f.text))].slice(-40); if (base && (L.length || feed.length)) renew();
};
async function load() {
  const request = ++generation;
  try {
    const r = await fetch('state.json?t=' + Date.now(), { cache: 'no-store' }); if (request !== generation) return false;
    if (!r.ok) throw new Error('HTTP ' + r.status); const raw = await r.text(); if (request !== generation) return false;
    if (raw !== lastRaw) {
      const s = JSON.parse(raw); if (!Array.isArray(s.players) || !Number.isFinite(Date.parse(s.updated))) throw new Error('state');
      if (base && compare(s, base) < 0) return false;
      base = s; lastRaw = raw; renew();
      const n = s.players.reduce((m, p) => ((p.deliverables || [])[0]?.t > m ? p.deliverables[0].t : m), ''); if (delivered !== null && n > delivered) { Sound.fx('deliver'); toast('Un agente terminó una entrega.'); } delivered = n; }
    else { crew(); $('side').querySelectorAll('time').forEach(t => { t.textContent = ago(t.dateTime); }); }
    failed = 0; facts(); return true;
  } catch (e) { if (request !== generation) return false; failed++; console.warn('state', e); $('upd').textContent = S() ? 'Sin conexión, reintentando' : 'No se pudo cargar'; if (!S()) roomCardError(); else if (failed === 2) toast('Sin conexión. La estación se actualiza sola cuando vuelva.'); return false; }
}
function roomCardError() { $('room').innerHTML = '<b>Sin conexión</b><span>No se pudo cargar la estación. Se reintenta cada 20 segundos.</span>'; }
let started = false;
async function begin() { if (started || !S()) return; started = true; const ticket = location.hash.includes('entrar='); const h = /soy=([a-z0-9_-]+)/i.exec(location.hash), saved = store.get('me'); if (h) history.replaceState(null, '', location.pathname + location.search); const mine = saved && P(saved), link = !mine && h && P(h[1].toLowerCase()) ? h[1].toLowerCase() : null; G.start(); if (mine) enter(saved); else if (link) { enter(link); if (Live.enabled) toast(`Ves a ${name(P(link))} sin conectar. Identifícate para entrar de verdad.`, ['Identificarme', () => claim(P(link))]); else toast(`Entraste como ${name(P(link))}. Si no eres tú, cámbialo arriba a la derecha.`); } else { enter(null); if (saved !== 'visita' && !ticket) login(); } if (!ticket || !await byLink()) Live.connect(); }
async function boot() {
  mute(); try { Sprites.setCatalogue(await (await fetch('look.json', { cache: 'no-cache' })).json()); await document.fonts.load('16px VT323').catch(() => {}); } catch (e) { console.warn('catalogue', e); roomCardError(); setTimeout(boot, 2e4); return; }
  if (await load()) begin(); setInterval(async () => { if (document.hidden) return; if (await load()) begin(); }, 2e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) load().then(ok => ok && begin()); });
}
if (!window.reopening) boot();   // index.html: a file is missing and the page is opening again
window.UI = { direct, order, vote, person, given, hermes, fight, mayFight, voice: () => Live.join().then(() => Live.mic(true)).catch(why), asset, aboard: () => store.set('nave', '1'), route, enter, close, show, toast, tools, crew, esc, join, waLink, mute, agent, ago, quota, starts: STARTS, get kind() { return dlg.open ? current : null; } };
})();
