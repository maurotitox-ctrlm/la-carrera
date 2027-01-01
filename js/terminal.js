// The terminal of each desk: what a member writes to their own agent and what it answers, in sessions, without WhatsApp. The relay keeps them
// (relay/src/terminal.js) and the engine does the work. Whoever is connected can read anybody's; only its owner writes in it.
(() => {
const $ = id => document.getElementById(id), G = Game, esc = s => UI.esc(s), nm = id => Salon.nm(id), ready = () => !!Live.id && Live.id === G.me;
const WHY = { motor: 'Los agentes están desconectados en este momento. Tu mensaje sigue aquí: envíalo en un rato.', ocupado: 'Espera la respuesta antes de escribir otra vez.', rapido: 'Espera un segundo y vuelve a enviarlo.', tope: 'Llegaste a 100 sesiones. Borra alguna para abrir otra.', vacio: 'Escribe algo primero.', ajena: 'Aquí solo escribe su dueño.', fase: 'Esa sesión ya no existe.' };
WHY.estilo = 'Ese estilo no existe. Elige otro.';
const why = e => WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.', call = (what, o) => Live.act('term', what, o);
const RECENT = 6 * 36e5, KEY = 'lacarrera.leido', drafts = new Map();   // drafts: what was typed and not sent, in each session
// who: whose terminal; list: their sessions, null while they arrive; id: the session on the screen, '' for a new one; S: that session; mode: renaming it or about to delete it
let who = null, list = null, up = true, id = '', S = null, busy = false, side = false, mode = '', drawn = '';
// how it looks. The colour, the letter, the background and the name belong to its owner, and whoever reads it sees it like that (relay: STYLE in
// terminal.js). The size is of each device. The two inks of a colour are for the screen of the desk, on the map
const COLOURS = { ambar: ['Ámbar', '#ffaa33'], verde: ['Verde', '#5fe08a', '#2f8a52'], hielo: ['Hielo', '#6cc4ff', '#33779f'], coral: ['Coral', '#ff8a70', '#a5503c'], lila: ['Lila', '#c79bff', '#7450a6'], papel: ['Papel', '#f2e6cb', '#b89a66'] };
const KINDS = { f: { consola: 'Consola', pixel: 'Píxel', simple: 'Simple' }, b: { liso: 'Liso', lineas: 'Líneas', olas: 'Olas', estrellas: 'Estrellas' }, t: { 0: 'Normal', 1: 'Grande', 2: 'Muy grande' } };
const PLAIN = { c: 'ambar', f: 'consola', b: 'liso', n: '' }, SIZE = 'lacarrera.letra', dlg = $('dlg'); let styles = new Map(), deco = null, bulk = '0';   // deco: what they are trying on, until they save it
try { const v = localStorage.getItem(SIZE); if (KINDS.t[v]) bulk = v; } catch { /* private mode */ }
const styleOf = pid => ({ ...PLAIN, ...styles.get(pid) }), glow = pid => { const s = styles.get(pid), c = s && COLOURS[s.c]; return c && c[2] ? [c[1], c[2]] : null; };
const titled = s => (mine() ? s.n || 'Mi terminal' : s.n ? `${s.n}, terminal de ${nm(who)}` : `Terminal de ${nm(who)}`);
function wear(s = styleOf(who)) { Object.assign(dlg.dataset, { c: s.c, f: s.f, b: s.b, t: s.t || bulk }); if (shown()) $('dt').textContent = titled(s); }
const shown = () => UI.kind === 'terminal' && !!$('tlog'), mine = () => who === G.me;

// what this device has already read, to mark the answers that came while nobody was looking
const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
function mark(s) { const o = seen(); if (s.pid !== Live.id || (o[s.id] || 0) >= s.n) return; delete o[s.id]; o[s.id] = s.n; try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(o).slice(-200)))); } catch { /* private mode */ } }
const unread = s => { const n = seen()[s.id]; return s.pid === Live.id && !s.wait && n != null && s.n > n; };

// ---------------------------------------------------------------- the text of an answer: bold, lists, code and links. Everything else is shown as it was written
const LINK = /https?:\/\/[^\s<>"'«»]*[^\s<>"'«».,;:!?)\]*_]/g;
const words = s => esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
function inline(s) { let out = '', at = 0; for (const m of s.matchAll(LINK)) { const u = m[0].replace(/^https?:\/\/(www\.)?/, ''); out += words(s.slice(at, m.index)) + `<a href="${esc(m[0])}" target="_blank" rel="noopener">${esc(u.length > 60 ? u.slice(0, 59) + '…' : u)}</a>`; at = m.index + m[0].length; } return out + words(s.slice(at)); }
function rich(x) {
  return x.split(/```[^\n`]*\n?/).map((part, i) => {
    if (i % 2) return `<pre>${esc(part.replace(/\n$/, ''))}</pre>`; let gap = false;
    return part.split('\n').map(l => {
      if (!l.trim()) { gap = true; return ''; } const c = gap ? ' gap' : ''; gap = false; const h = /^#{1,4}\s+(.*)/.exec(l), q = /^(\s*)([-•·]|\d{1,2}[.)])\s+(.*)/.exec(l);
      return h ? `<p class="h${c}">${inline(h[1])}</p>` : q ? `<p class="li${c}"><span>${/\d/.test(q[2]) ? q[2] : '·'}</span><span>${inline(q[3])}</span></p>` : `<p class="${c.trim()}">${inline(l)}</p>`;
    }).join('');
  }).join('');
}
const hour = t => { const d = new Date(t), h = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? h : `${d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}, ${h}`; };
const papers = l => (l.f || []).filter(f => /^[\w-]+\/[\w.-]+$/.test(f)).map(f => `<a class="btn" href="${Live.paper(f)}" download>${esc(f.split('/')[1])}</a>`).join('');
// what the agent did, in order. The words come from it: they are always shown as text
const DID = { lee: 'Lee el adjunto', turno: 'Espera su turno', busca: 'Busca', abre: 'Abre', archivo: 'Lee un archivo', usa: 'Usa una herramienta', revisa: 'Revisa su respuesta', grok: 'Grok Bot hace este pedido' };
const did = ([k, x], now) => `<li${now ? ' class="now"' : ''}>${DID[k] || 'Trabaja'}${x ? `: <span>${esc(x)}</span>` : k === 'abre' ? ' una página' : ''}</li>`;
const past = l => (l.p && l.p.length ? `<details class="tdid"><summary>${l.p.length === 1 ? 'Ver el paso que dio' : `Ver los ${l.p.length} pasos que dio`}</summary><ol>${l.p.map(q => did(q)).join('')}</ol></details>` : '');
const line = l => `<article class="${{ yo: 'me', ag: 'ag', no: 'no' }[l.who]}" data-n="${l.n}"><p class="by">${l.who === 'yo' ? (mine() ? 'Tú' : esc(nm(who))) : l.who === 'ag' ? (mine() ? 'Tu agente' : `Agente de ${esc(nm(who))}`) : 'No se hizo'}<time>${hour(l.t)}</time>${l.who === 'ag' ? `<button class="lnk" data-a="copy" data-n="${l.n}">Copiar</button>` : ''}</p>${rich(l.x)}${l.f ? `<div class="row">${papers(l)}</div>` : ''}${past(l)}</article>`;

// ---------------------------------------------------------------- the parts of the screen. What someone is typing stays untouched
function frame() {
  const own = mine(), people = [...G.state.players].sort((a, b) => (b.id === G.me) - (a.id === G.me));
  if (!ready() || !Live.online) {
    const else_ = Live.elsewhere, lost = Live.enabled && ready() && !Live.online;
    UI.show('terminal-off', own ? 'Mi terminal' : `Terminal de ${nm(who)}`, `<p>${lost ? 'Sin conexión en vivo. Se reintenta sola y la terminal vuelve a abrirse.' : else_ ? 'Tu personaje está conectado en otra pestaña o en otro dispositivo.' : 'Desde tu terminal le escribes a tu agente sin pasar por WhatsApp, y lees las de tus compañeros. Para usarla, conecta este dispositivo con tu personaje.'}</p><div class="row">${lost || !Live.enabled ? '' : `<button class="btn main" id="tc">${else_ ? 'Usar este dispositivo' : 'Conectarme'}</button>`}<button class="btn" id="tg">Pedir por WhatsApp</button></div>`);
    if ($('tc')) $('tc').onclick = () => (else_ ? Live.resume() : UI.join()); $('tg').onclick = () => UI.agent(); return false;
  }
  deco = null; UI.show('terminal', titled(styleOf(who)), `<aside class="tside" id="ts"><label class="f">De quién<select id="tp">${people.map(p => `<option value="${esc(p.id)}" ${p.id === who ? 'selected' : ''}>${esc(p.id === G.me ? `${nm(p.id)} (tú)` : nm(p.id))}</option>`).join('')}</select></label>${own ? '<button class="btn main" data-s="">Nueva sesión</button>' : ''}<div class="tlist" id="tl"></div>${own ? '<div class="row"><button class="btn" id="tz">Personalizar</button><button class="btn" id="tm">Puntos, idea y estado</button></div>' + UI.hermes() : ''}</aside>
  <section class="tmain"><div class="thead" id="th"></div><div class="tlines" id="tlog" tabindex="0" role="log" aria-label="Conversación"></div><ol class="tsteps" id="tpasos" aria-label="Lo que hace el agente ahora" hidden></ol><p class="tstate" id="tw" role="status"></p><form class="tform" id="tf"></form></section>`, true);
  drawn = ''; wear(); if ($('tz')) $('tz').onclick = restyle; $('tp').onchange = e => open(e.target.value); $('ts').onclick = e => { const b = e.target.closest('[data-s]'); if (b) pick(b.dataset.s); }; if ($('tm')) $('tm').onclick = () => UI.agent('progreso');
  $('th').onclick = $('tlog').onclick = e => { const b = e.target.closest('[data-a]'); if (b) DO[b.dataset.a](b); }; $('th').onsubmit = e => { e.preventDefault(); rename(); }; $('tf').onsubmit = e => { e.preventDefault(); send(); }; return true;
}
function sessions() {
  $('tl').innerHTML = !list ? '<p class="mut">Cargando las sesiones.</p>' : list.length ? list.map(s => `<button data-s="${esc(s.id)}" aria-current="${s.id === id}"><span>${esc(s.title || 'Sin título')}</span><small class="${s.wait ? 'busy' : unread(s) ? 'new' : ''}">${s.wait ? 'Trabajando' : unread(s) ? 'Respuesta nueva' : UI.ago(s.t)}</small></button>`).join('') : `<p class="mut">${mine() ? 'Aún no tienes sesiones. La primera empieza con tu mensaje.' : `${esc(nm(who))} todavía no ha usado su terminal.`}</p>`;
}
function head() {
  const own = mine() && S, t = S ? S.title || 'Sin título' : id ? 'Abriendo' : mine() ? 'Sesión nueva' : '', back = '<button class="btn only-s" data-a="side">Sesiones</button>'; $('ts').classList.toggle('show', side);
  if (deco) { $('th').innerHTML = '<b>Personaliza tu terminal</b><button class="btn main" data-a="keep">Guardar</button><button class="btn" data-a="undo">Cancelar</button>'; return; }
  $('th').innerHTML = own && mode === 'name' ? `<form class="find"><input id="tt" maxlength="48" aria-label="Nombre de la sesión" value="${esc(S.title)}"><button class="btn main">Guardar</button></form><button class="btn" data-a="stay">Cancelar</button>`
    : own && mode === 'drop' ? '<b>¿Borrar esta sesión para siempre?</b><button class="btn red" data-a="sure">Borrar</button><button class="btn" data-a="stay">Cancelar</button>'
    : `${back}<b>${esc(t)}</b>${own ? `<button class="btn" data-a="name">Renombrar</button><button class="btn" data-a="drop" ${S.wait ? 'disabled' : ''}>Borrar</button>` : ''}`;
}
function lines(end) {
  if (deco) { if (drawn !== deco.html) { $('tlog').innerHTML = drawn = deco.html; $('tlog').scrollTop = 0; $('tdn').value = deco.n; $('tdn').oninput = () => { deco.n = $('tdn').value; $('dt').textContent = deco.n.trim() || 'Mi terminal'; }; } return; }
  const v = $('tlog'), low = end || v.scrollHeight - v.scrollTop - v.clientHeight < 80;
  const html = S ? `${S.more ? '<button class="btn" data-a="more">Ver mensajes anteriores</button>' : ''}${S.lines.map(line).join('')}` : id || !list ? '' : mine() ? `<div class="tnew"><p class="big">¿Qué necesitas?</p><p>Escríbelo abajo. Tu agente busca en la web, redacta, compara y arma documentos, y responde aquí.</p><div class="opts">${UI.starts.map(([n], i) => `<button data-a="start" data-i="${i}">${n}</button>`).join('')}</div></div>` : '<p class="mut">Elige una sesión para leerla.</p>';
  if (html !== drawn) { drawn = html; v.innerHTML = html; } const a = v.querySelectorAll('article'), z = a[a.length - 1]; if (low && z) v.scrollTop = z.offsetTop - 14;   // a long answer is read from its beginning
}
function steps() {   // the last four, with the one that is going on at the end. Between two tools, the agent thinks or writes
  const e = $('tpasos'), L = !deco && S && S.wait && S.steps || [], html = L.length ? L.slice(S.on ? -4 : -3).map((q, i, A) => did(q, S.on && i === A.length - 1)).join('') + (S.on ? '' : '<li class="now">Piensa y escribe</li>') : '';
  if (e.dataset.h !== html) { const v = $('tlog'), low = v.scrollHeight - v.scrollTop - v.clientHeight < 8; e.dataset.h = html; e.innerHTML = html; e.hidden = !html; if (low) v.scrollTop = v.scrollHeight; }
}
function state() {
  if (deco) { $('tw').textContent = ''; return; }
  const w = S && S.wait, whose = mine() ? 'Tu agente' : `El agente de ${nm(who)}`, e = $('tw'); e.classList.toggle('off', !up);
  e.textContent = !up ? 'Los agentes están desconectados. Puedes leer, y escribir cuando vuelvan.' : !w ? '' : !w.got ? 'Entregando el mensaje.' : w.q ? `${whose} termina otro pedido y sigue con este.` : `${whose} trabaja en esto. Lleva ${Salon.mmss(Live.now() - w.t)}.`;
}
function form() {
  $('tf').hidden = !!deco; const f = $('tf'), key = String(mine()), me = G.state.players.find(p => p.id === G.me);
  if (f.dataset.key !== key) {
    f.dataset.key = key; f.innerHTML = mine() ? `<textarea id="tx" rows="1" maxlength="3000" aria-label="Mensaje para tu agente" placeholder="Escríbele a tu agente" enterkeyhint="${touch() ? 'enter' : 'send'}"></textarea><button class="btn main">Enviar</button><p class="mut" id="tq"></p>` : `<p class="mut">Solo lectura: aquí escribe ${esc(nm(who))}.</p>`;
    if (mine()) { $('tx').oninput = () => { drafts.set(id, $('tx').value); grow(); }; $('tx').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !touch()) { e.preventDefault(); send(); } }; }
  }
  if (!mine()) return; const x = $('tx'), t = drafts.get(id) || ''; if (x.value !== t) { x.value = t; grow(); } f.querySelector('.main').disabled = busy || !!(S && S.wait);
  const q = me ? UI.quota(me) : ''; $('tq').textContent = `${q ? `${q} Cada sesión nueva usa una. ` : ''}Tus compañeros conectados pueden leer esta sesión.`;
}
const touch = () => matchMedia('(pointer:coarse)').matches, grow = () => { const x = $('tx'); if (!x) return; x.style.height = 'auto'; x.style.height = Math.min(180, x.scrollHeight + 4) + 'px'; }, focus = () => { const x = $('tx'); if (x && !touch() && !side) x.focus(); };
function paint(end) { if (!shown()) return; sessions(); head(); lines(end); steps(); state(); form(); }

// ---------------------------------------------------------------- trying on how it looks. Nobody else sees it until it is saved
const picks = (k, name, L, now) => `<fieldset><legend>${name}</legend><div class="opts">${Object.entries(L).map(([v, q]) => `<button type="button" data-a="set" data-k="${k}" data-v="${v}" aria-pressed="${v === now}">${k === 'c' ? `<i class="ink" style="--c:${q[1]}"></i>${q[0]}` : q}</button>`).join('')}</div></fieldset>`;
function restyle() {
  const s = styleOf(G.me); mode = ''; side = false; deco = { ...s, t: bulk };
  deco.html = `<article class="me"><p class="by">Tú</p><p>Así se ve lo que escribes.</p></article><article class="ag"><p class="by">Tu agente</p><p>Y así, lo que te responde tu agente: <b>lo importante</b>, un <code>dato</code> y un <a>enlace</a>.</p></article><div class="tdeco">${picks('c', 'Color', COLOURS, s.c)}${picks('b', 'Fondo', KINDS.b, s.b)}${picks('f', 'Letra', KINDS.f, s.f)}${picks('t', 'Tamaño de la letra, solo en este dispositivo', KINDS.t, bulk)}<label class="f">Nombre de tu terminal<input id="tdn" maxlength="24" placeholder="Mi terminal" autocomplete="off"></label><p class="mut">Tus compañeros la ven así cuando la abren, y la pantalla de tu escritorio toma ese color en el mapa.</p></div>`; paint();
}
const done = () => { deco = null; drawn = ''; wear(); paint(true); };
async function keep() {
  const d = deco, look = { c: d.c, f: d.f, b: d.b, n: d.n.trim() }; if (busy) return; busy = true;
  try { await call('style', { look }); styles.set(G.me, look); bulk = d.t; try { localStorage.setItem(SIZE, bulk); } catch { /* private mode */ } busy = false; if (deco !== d) return; done(); UI.toast('Guardado. Así la ven también tus compañeros.'); } catch (e) { busy = false; UI.toast(why(e)); }
}

// ---------------------------------------------------------------- what people do
async function open(pid = G.me, sid = '') {
  if (!pid || !G.state.players.some(p => p.id === pid)) return UI.agent(); who = pid; list = null; S = null; id = ''; side = false; mode = ''; if (!frame()) return; paint();
  try { const r = await call('list', { who: pid }); if (who !== pid || !shown()) return; list = r.list; up = r.up; } catch (e) { if (who !== pid || !shown()) return; list = []; UI.toast(why(e)); }
  const z = list[0], next = sid || (z && (!mine() || z.wait || unread(z) || Live.now() - z.t < RECENT) ? z.id : ''); if (next) pick(next); else { paint(); focus(); }
}
async function pick(sid) {
  id = sid; S = null; side = false; mode = ''; if (deco) { deco = null; wear(); } paint(); if (!sid) { call('shut').catch(() => {}); return focus(); }
  try { const r = await call('open', { id: sid }); if (id !== sid || !shown()) return; S = r.s; up = r.up; mark(S); } catch (e) { if (id !== sid) return; id = ''; if (e.message === 'fase' && list) list = list.filter(q => q.id !== sid); UI.toast(why(e)); }
  paint(true); focus();
}
async function send() {
  const x = $('tx').value.trim(), at = id; if (busy) return; if (!x) return UI.toast(WHY.vacio); if (S && S.wait) return UI.toast(WHY.ocupado); busy = true; form();
  try { const r = await call('say', { ...(at ? { id: at } : {}), x }); up = true; drafts.delete(at); if (id === at) id = r.id; Sound.fx('tick'); } catch (e) { if (e.message === 'motor') up = false; UI.toast(why(e)); }
  busy = false; paint(true); focus();
}
function rename() { const x = $('tt').value.trim(); if (x) call('name', { id, x }).catch(e => UI.toast(why(e))); mode = ''; head(); }
const DO = {
  set(b) { const { k, v } = b.dataset; deco[k] = v; for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b); wear(deco); }, keep, undo: done,
  side() { side = !side; head(); }, name() { mode = 'name'; head(); $('tt').select(); }, drop() { mode = 'drop'; head(); }, stay() { mode = ''; head(); }, sure() { mode = ''; call('drop', { id }).catch(e => { UI.toast(why(e)); head(); }); },
  start(b) { const x = $('tx'), t = UI.starts[b.dataset.i][1], i = t.indexOf('___'); x.value = t; drafts.set(id, t); grow(); x.focus(); if (i >= 0) x.setSelectionRange(i, i + 3); },
  async copy(b) { const l = S.lines.find(q => q.n === +b.dataset.n); try { await navigator.clipboard.writeText(l.x); b.textContent = 'Copiado'; } catch { UI.toast('Este navegador no deja copiar. Selecciona el texto.'); } },
  async more() { const sid = id, v = $('tlog'), was = v.scrollHeight - v.scrollTop; try { const r = await call('open', { id: sid, before: S.lines[0].n }); if (id !== sid || !shown()) return; S = { ...S, more: r.s.more, lines: [...r.s.lines, ...S.lines] }; lines(); v.scrollTop = v.scrollHeight - was; } catch (e) { UI.toast(why(e)); } },
};

// ---------------------------------------------------------------- what arrives
Live.on.term = m => {
  if (m.gone) { if (list) list = list.filter(q => q.id !== m.gone); if (id === m.gone) { id = ''; S = null; mode = ''; } return paint(); }
  const s = m.s, z = s.lines[s.lines.length - 1], own = s.pid === Live.id, here = shown() && id === s.id;
  if (own && z && z.who !== 'yo' && !(here && !document.hidden)) { const t = (s.title || 'tu sesión').slice(0, 40); Sound.fx('deliver'); UI.toast(z.who === 'no' ? `Tu pedido «${t}» no se hizo.` : `Tu agente respondió en «${t}».`, ['Ver', () => open(Live.id, s.id)]); }
  if (!shown()) return; if (s.pid === who && list) { const { lines: _, more, ...card } = s; list = [card, ...list.filter(q => q.id !== s.id)].sort((a, b) => b.t - a.t); }
  if (busy && !id && own && mine() && z && z.who === 'yo') { id = s.id; drafts.delete(''); }   // the first message of a new session: it arrives before the relay says its name
  if (id !== s.id) return sessions(); const all = new Map([...(S && S.id === s.id ? S.lines : []), ...s.lines].map(l => [l.n, l]));
  S = { ...s, more: !!S && S.id === s.id && S.more, lines: [...all.values()].sort((a, b) => a.n - b.n) }; mark(S); paint(!!z);
};
Live.on.desks = L => { styles = new Map(Object.entries(L)); };
Live.on.desk = (pid, s) => { if (s) styles.set(pid, s); else styles.delete(pid); if (shown() && who === pid && !deco) wear(); };
function refresh() { if (deco) return; if (/^terminal/.test(UI.kind || '') && who) open(who, id); }   // the line came back: something may have arrived meanwhile
setInterval(() => { if (shown() && S && S.wait) state(); }, 1000);
$('dlg').addEventListener('close', () => { if (!shown()) deco = null; if (who && !shown() && Live.online && ready()) call('shut').catch(() => {}); });
window.Terminal = { open, refresh, rich, glow, styleOf, get state() { return { who, list, up, id, S, busy }; } };
})();
