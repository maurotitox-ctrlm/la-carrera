// Panels, the member's entry, forms that write the WhatsApp command, the wardrobe, and loading the live state.
// The page never changes the game by itself: every change is a command the member sends in the group, where
// WhatsApp proves who they are. Picking a character only tells this device which one is yours; the private link from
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

function toast(m) { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200); }
const dlg = $('dlg');
function show(kind, title, html, wide) { $('db').oninput = null; if (current === 'espejo' && kind !== 'espejo') G.tryLook(...pendingArgs()); current = kind; $('dt').textContent = title; $('db').innerHTML = html; dlg.classList.toggle('wide', !!wide); if (!dlg.open) { dlg.showModal(); Sound.fx('open'); } $('db').scrollTop = 0; hideSheets(); }
function close() { if (dlg.open) dlg.close(); }
dlg.addEventListener('close', () => { if (dlg.open) return; /* late event: another panel is already up */ if (current === 'espejo') G.tryLook(...pendingArgs()); current = null; Sound.fx('close'); });
dlg.addEventListener('click', e => { if (e.target === dlg) close(); }); $('dx').onclick = close;
const hideSheets = () => ['crewbox', 'sidebox'].forEach(i => $(i).classList.remove('show'));

// ---------------------------------------------------------------- sending a command
const waLink = t => 'https://wa.me/?text=' + encodeURIComponent(t);
const sender = id => `<div class="cmd" id="${id}c" aria-live="polite"></div><div class="row"><a class="btn main" id="${id}a" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="btn" id="${id}b">Copiar</button></div><p class="mut">Elige el grupo ARQUITECTOS // TSUNAMI y envía. El bot responde ahí.</p>`;
function wire(id, get) { const paint = () => { const t = get(); $(id + 'c').textContent = t || 'Completa los datos para armar el mensaje.'; const a = $(id + 'a'); if (t) { a.href = waLink(t); a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); } $(id + 'b').disabled = !t; };
  $('db').oninput = paint; $(id + 'b').onclick = async () => { try { await navigator.clipboard.writeText(get()); toast('Copiado. Pégalo en el grupo.'); } catch { const r = document.createRange(); r.selectNodeContents($(id + 'c')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Mantén presionado el texto para copiarlo.'); } }; paint(); return paint; }
function sendOne(title, cmd, note) { show('cmd', title, `<p>${esc(note)}</p>${sender('k')}`); wire('k', () => cmd); }

// ---------------------------------------------------------------- entering
const pic = (p, crown) => { const c = Sprites.portrait(G.lookOf(p), crown ?? p.ceo); c.setAttribute('aria-hidden', 'true'); return c; };
function login() {
  show('login', '¿Quién eres?', `${Live.enabled ? '<p>Conéctate con tu WhatsApp para que los demás te vean caminar en vivo y para hablar en el Salón.</p><div class="row"><button class="btn main" id="wc">Conectarme</button></div><p>O elige tu personaje y recorre la estación sin conectarte. Así tu recorrido solo lo ves tú.</p>' : '<p>Elige tu personaje para moverlo por la estación y dar órdenes a tu agente.</p>'}<div class="who" id="wl"></div><div class="row"><button class="btn" id="wn">Soy nuevo en el grupo</button><button class="btn" id="wv">Solo mirar</button></div><p class="mut">Este dispositivo recuerda tu elección. Nadie puede actuar por ti: los cambios se envían desde tu WhatsApp y el bot comprueba quién los manda.</p>`);
  for (const p of S().players) { const b = document.createElement('button'); b.append(pic(p)); b.insertAdjacentHTML('beforeend', `<span>${esc(name(p))}</span><small>${p.ceo ? 'CEO' : p.lastActive ? 'Nivel ' + G.lvl(G.pts(p)) : 'Sin reclamar'}</small>`); b.onclick = () => enter(p.id, true); $('wl').append(b); }
  if ($('wc')) $('wc').onclick = join; $('wn').onclick = newcomer; $('wv').onclick = () => { store.set('me', 'visita'); enter(null); close(); };
}
const join = () => sendOne('Conectarte en vivo', '!entrar', 'Envía este mensaje en el grupo. El bot te manda un enlace por privado: ábrelo en este mismo dispositivo antes de 15 minutos. Solo se hace una vez: después este dispositivo entra solo. Mientras estés conectado, cualquiera que abra la página verá tu personaje en línea.');
function newcomer() { show('new', 'Crear tu personaje', `<p>Escribe tu nombre. El bot crea tu personaje y tu agente en cerca de un minuto.</p><label class="f">Tu nombre<input id="nn" maxlength="30" autocomplete="given-name"></label>${sender('n')}`); wire('n', () => { const v = $('nn').value.trim(); return v ? `!soy nuevo ${v}` : ''; }); $('nn').focus(); }
function enter(id, say) {
  G.enter(id); G.tryLook(...pendingArgs()); const p = me(); if (p) store.set('me', p.id); $('who').textContent = p ? name(p) : 'Entrar'; $('hint').textContent = p ? 'Flechas o WASD para caminar, E para usar' : 'Arrastra para mover el mapa'; crew(); roomCard(null);
  if (p && say) { close(); if (!p.lastActive) sendOne(`Reclama a ${name(p)}`, `!soy ${ref(p)}`, 'Este personaje todavía no tiene dueño. Envía este mensaje en el grupo para que quede unido a tu número.'); else toast(`Hola, ${name(p)}.`); }
}
function account() { const p = me(); if (!p) return login(); const L = Live.id === p.id; show('account', name(p), `<p>${L ? 'Conectado en vivo: los demás te ven en la estación.' : Live.elsewhere ? 'Tu personaje está conectado en otra pestaña o en otro dispositivo.' : 'Estás usando este personaje solo en este dispositivo. Los demás no te ven caminar.'}</p><div class="row">${L || !Live.enabled ? '' : `<button class="btn main" id="a0">${Live.elsewhere ? 'Conectarme aquí' : 'Conectarme en vivo'}</button>`}<button class="btn" id="a1">Ver mi ficha</button>${L ? '' : '<button class="btn" id="a2">Cambiar de personaje</button>'}<button class="btn" id="a3">${L ? 'Desconectar este dispositivo' : 'Salir'}</button></div>`); const o = (i, f) => { if ($(i)) $(i).onclick = f; }; o('a0', () => { if (Live.elsewhere) { Live.resume(); close(); } else join(); }); o('a1', () => person(p.id)); o('a2', login); o('a3', () => { store.set('me', 'visita'); if (L) Live.logout(); enter(null); close(); }); }

// ---------------------------------------------------------------- panels
const ideaCard = p => `<div class="it"><b>${esc(name(p))}</b> <span class="tag ${esc(p.ideaStatus)}">${STATUS[p.ideaStatus] || clean(p.ideaStatus)}${p.ideaScore ? ' ' + esc(String(p.ideaScore).replace('.', ',')) : ''}</span><p>${clean(p.idea)}</p>${p.ideaStatus === 'auditoria' && p.id !== G.me ? `<button class="btn" data-vote="${esc(p.id)}">Votar</button>` : ''}</div>`;
const rankRows = () => [...S().players].sort((a, b) => G.pts(b) - G.pts(a)).map((p, i) => `<div class="rank"><span>${i + 1}.</span><span>${esc(name(p))}<small>${plural(p.stats.llamadas, 'llamada', 'llamadas')}, ${plural(p.stats.clientes, 'cliente', 'clientes')}${p.verifiedPts ? `, ${p.verifiedPts} pts verificados` : ''}</small></span><b>${G.pts(p)} pts</b></div>`).join('');
const ideasHtml = () => S().players.filter(p => p.idea).map(ideaCard).join('') || '<p>Todavía no hay ideas. La primera se registra desde “Mi agente”, en la pestaña Idea.</p>';
const bindVotes = root => root.querySelectorAll('[data-vote]').forEach(b => { b.onclick = () => vote(b.dataset.vote); });
function person(id) {
  const p = P(id); if (!p) return; const s = p.stats, n = G.pts(p), mine = id === G.me;
  show('person', name(p), `<p class="mut">${p.ceo ? 'CEO, ' : ''}nivel ${G.lvl(n)}, ${n} puntos${p.verifiedPts ? ` (${p.verifiedPts} verificados)` : ''}. Última actividad: ${ago(p.lastActive)}.</p>${Live.enabled ? `<p>${Live.isOn(id) ? '<span class="live">En línea ahora.</span> Lo que ves en el mapa es su movimiento real.' : 'Ausente. Su personaje se mueve solo.'}</p>` : ''}
  <div class="stats"><div><b>${s.llamadas}</b>Llamadas</div><div><b>${s.respuestas}</b>Respuestas</div><div><b>${s.clientes}</b>Clientes</div><div><b>${(s.cop / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M</b>COP</div><div><b>${p.prospects || 0}</b>Prospectos</div></div>
  ${p.idea ? ideaCard(p) : '<p>Sin idea registrada.</p>'}<p>${G.working(p) ? 'Su agente trabaja en: ' + clean(p.workingOn) : clean(p.status) || 'Sin estado.'}</p>
  <div class="row">${mine ? '<button class="btn main" id="p1">Mi agente</button><button class="btn" id="p2">Apariencia</button>' : `<button class="btn" id="p3">Verlo en el mapa</button>${G.me ? '' : '<button class="btn main" id="p4">Este soy yo</button>'}`}</div>${deliveries(p)}`);
  bindVotes($('db')); const on = (i, f) => { if ($(i)) $(i).onclick = f; }; on('p1', () => agent()); on('p2', wardrobe); on('p3', () => { close(); G.focus(id); }); on('p4', () => enter(id, true));
}
const deliveries = p => `<h3>Entregas de su agente</h3>${(p.deliverables || []).map(d => `<details><summary>${d.ok ? '' : 'Falló. '}${clean(d.task).slice(0, 90)} (${ago(d.t)})</summary><div>${clean2(d.text || d.summary)}</div></details>`).join('') || '<p class="mut">Aún no hay entregas.</p>'}`;
const clean2 = t => esc(String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\*([^*\n]+)\*/g, '$1'));
function vote(id) {
  const p = P(id); if (!p) return; const q = [['Saturación', 'Qué tan libre está el mercado'], ['Asimetría', 'Cuánto se gana frente a lo que se arriesga'], ['Foso', 'Qué tan difícil es copiarla'], ['Velocidad', 'Qué tan rápido llega el primer pago']];
  show('vote', `Votar la idea de ${name(p)}`, `<p>${clean(p.idea)}</p><p class="mut">Si el bot publicó la encuesta de esta idea en el grupo, basta con tocar una opción ahí. Aquí puedes dar la nota detallada.</p><div class="nums">${q.map(([n, d], i) => `<label class="f">${n}<select id="v${i}"><option value="">Nota</option>${[1, 2, 3, 4, 5].map(k => `<option>${k}</option>`).join('')}</select><small>${d}</small></label>`).join('')}</div>${sender('v')}`);
  wire('v', () => { const v = q.map((_, i) => $('v' + i).value); return v.every(Boolean) ? `!voto @${ref(p)} ${v.join(' ')}` : ''; });
}
const FORMS = {
  tarea: ['Tarea', () => `<label class="f">¿Qué debe hacer tu agente?<textarea id="f1" maxlength="500" placeholder="Busca 10 barberías en Pasto con WhatsApp"></textarea></label><label class="f">¿Cuándo?<select id="f2"><option value="">Ahora</option><option value="hoy">Hoy a una hora</option><option value="mañana">Mañana</option><option value="diario">Todos los días</option></select></label><label class="f" id="f3l" hidden>Hora<input type="time" id="f3" value="08:00"></label>`, () => { const w = $('f2').value; $('f3l').hidden = !w; const t = $('f1').value.trim().replace(/\s+/g, ' '); return t ? `!tarea ${w ? `${w} ${$('f3').value || '08:00'} ` : ''}${t}` : ''; }],
  progreso: ['Progreso', () => `<div class="nums">${[['llamadas', 'Llamadas', 150], ['respuestas', 'Respuestas', 300], ['clientes', 'Clientes que pagaron', 30], ['cop', 'Pesos recibidos', 50000000]].map(([k, n, m]) => `<label class="f">${n}<input type="number" min="0" max="${m}" inputmode="numeric" id="g_${k}"></label>`).join('')}</div><p class="mut" id="gp"></p><p class="mut">Adjunta una captura al enviarlo y los puntos quedan verificados.</p>`, () => { const v = k => Math.max(0, Math.floor(+$('g_' + k).value || 0)), a = [], r = S().rules; if (v('llamadas')) a.push(plural(v('llamadas'), 'llamada', 'llamadas')); if (v('respuestas')) a.push(plural(v('respuestas'), 'respuesta', 'respuestas')); if (v('clientes')) a.push(plural(v('clientes'), 'cliente', 'clientes')); if (v('cop') >= 1000) a.push(v('cop') + ' pesos'); $('gp').textContent = `Suma ${v('llamadas') * r.llamada + v('respuestas') * r.respuesta + v('clientes') * r.cliente + Math.floor(v('cop') / r.cop_por_punto)} puntos.`; return a.length ? '!progreso ' + a.join(', ') : ''; }],
  estado: ['Estado', () => `<label class="f">Lo que se lee sobre tu personaje<input id="f1" maxlength="60" placeholder="Llamando clientes"></label>`, () => { const t = $('f1').value.trim(); return t ? '!estado ' + t : ''; }],
  idea: ['Idea', () => `<label class="f">Tu idea en una línea<textarea id="f1" maxlength="90" placeholder="Chatbot de citas para barberías"></textarea></label><p class="mut">El grupo la vota durante 48 horas y pasa con 3,5 o más. Si adjuntas un PDF, El Juez lo lee.</p>`, () => { const t = $('f1').value.trim().replace(/\s+/g, ' '); return t ? '!idea ' + t : ''; }],
  documento: ['Documento', () => `<label class="f">¿Qué documento necesitas? Llega al grupo en PDF.<textarea id="f1" maxlength="500" placeholder="Propuesta de chatbot para Barbería El Corte, 150 mil al mes"></textarea></label>`, () => { const t = $('f1').value.trim().replace(/\s+/g, ' '); return t ? '!documento ' + t : ''; }],
};
function agent(kind = 'tarea') {
  const p = me(); if (!p) return login(); const F = FORMS[kind];
  show('agent', 'Mi agente', `<p class="mut">${G.working(p) ? 'Ahora trabaja en: ' + clean(p.workingOn) : 'Tu agente está libre.'}</p><div class="opts" role="group" aria-label="Qué quieres hacer">${Object.entries(FORMS).map(([k, f]) => `<button aria-pressed="${k === kind}" data-f="${k}">${f[0]}</button>`).join('')}</div>${F[1]()}${sender('f')}${deliveries(p)}`);
  $('db').querySelectorAll('[data-f]').forEach(b => { b.onclick = () => agent(b.dataset.f); }); wire('f', F[2]);
}
function judge() { const p = me(); if (!p) return login(); if (!p.idea) return show('juez', 'El Juez', '<p>Para revisar una idea primero hay que registrarla.</p><div class="row"><button class="btn main" id="j1">Registrar mi idea</button></div>'), void ($('j1').onclick = () => agent('idea')); sendOne('El Juez', '!juez', `El Juez busca evidencia en la web sobre “${G.clean(p.idea)}” y da un veredicto de referencia en 2 a 5 minutos. Los votos que cuentan son los del grupo.`); }
function season() { const I = Tsunami.info(S()); show('season', 'La temporada', `<div class="stats"><div><b>${Math.max(0, I.left)}</b>Días para el impacto</div><div><b>${Math.round(I.shield * 100)}%</b>Escudo</div><div><b>${I.team}</b>de ${I.goal} puntos</div><div><b>${I.ark}</b>En el arca</div></div><p>Fase ${I.phase + 1} de ${I.nph}: ${esc(I.name)}. El tsunami digital llega el ${esc(I.date.toLowerCase())}: las IA se mejoran solas y llega la singularidad.</p><p>Los puntos de todos cargan el escudo. Si llega al 100 %, la estación resiste. Con ${I.arca} puntos propios subes al arca.</p><div class="row"><button class="btn main" id="s1">Ver la ola</button></div>`); $('s1').onclick = () => { close(); G.setView('tsunami'); }; }
function ark() { const I = Tsunami.info(S()); show('ark', 'El arca', `<p>Cada cápsula se llena con los puntos de su dueño. Con ${I.arca} puntos queda sellada y esa persona sube al arca el día del impacto.</p>${[...S().players].sort((a, b) => G.pts(b) - G.pts(a)).map(p => `<div class="rank"><span></span><span>${esc(name(p))}</span><b>${G.pts(p) >= I.arca ? 'A bordo' : `faltan ${I.arca - G.pts(p)}`}</b></div>`).join('')}`); }
function archive() { const L = S().players.flatMap(p => (p.deliverables || []).filter(d => d.ok).map(d => ({ ...d, who: name(p) }))).sort((a, b) => b.t.localeCompare(a.t)); show('archive', 'Archivo de entregas', L.map(d => `<details><summary>${esc(d.who)}: ${clean(d.task).slice(0, 80)} (${ago(d.t)})</summary><div>${clean2(d.text || d.summary)}</div></details>`).join('') || '<p>Todavía no hay entregas. Aparecen aquí cuando un agente termina una tarea.</p>', true); }
function sound() { const a = Sound.prefs; show('sound', 'Música y sonido', `<label class="row" style="align-items:center"><input type="checkbox" id="z0" ${a.on ? 'checked' : ''}> Sonido activado</label><fieldset><legend>Música</legend><div class="opts">${Object.entries(Sound.TRACKS).map(([k, t]) => `<button aria-pressed="${k === a.track}" data-t="${k}">${t.name}</button>`).join('')}</div></fieldset><label class="f">Volumen de la música<input type="range" id="z1" min="0" max="100" value="${a.music}"></label><label class="f">Volumen de los efectos<input type="range" id="z2" min="0" max="100" value="${a.sfx}"></label>`);
  $('z0').onchange = e => { Sound.set('on', e.target.checked); mute(); }; $('z1').oninput = e => Sound.set('music', +e.target.value); $('z2').oninput = e => Sound.set('sfx', +e.target.value); $('z2').onchange = () => Sound.fx('points'); $('db').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { Sound.set('track', b.dataset.t); $('db').querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; }); }
const mute = () => { const on = Sound.prefs.on; $('snd').textContent = on ? 'SON' : 'OFF'; $('snd').setAttribute('aria-label', on ? 'Sonido activado. Abrir ajustes' : 'Sonido apagado. Abrir ajustes'); };
function rooms() { show('rooms', 'Salas', `<p>${G.me ? 'Elige una sala y tu personaje camina hasta allá.' : 'Elige una sala para verla de cerca.'}</p><div class="row">${ROOMS.filter(r => r.id !== 'pasillo').map(r => `<button class="btn" style="display:block" data-r="${r.id}">${r.name}<br><span class="mut">${r.about}</span></button>`).join('')}</div>`, true); $('db').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => { close(); G.walkTo(b.dataset.r); }; }); }
function guide() { const r = S().rules; show('guide', 'Cómo se juega', `<p>Cada persona trabaja una idea de negocio con su propio agente de IA. Gana quien más avance en ventas reales antes del ${esc(Tsunami.info(S()).date.toLowerCase())}.</p><h3>Puntos</h3><p>${r.respuesta} por respuesta, ${r.llamada} por llamada, ${r.cliente} por cliente que paga y 1 por cada $${r.cop_por_punto.toLocaleString('es-CO')}.</p><h3>Ideas</h3><p>El grupo vota cada idea durante 48 horas en la encuesta del bot. Pasa con 3,5 o más.</p><h3>En la estación</h3><p>Camina con las flechas, con WASD o tocando el piso. Acércate a un objeto y pulsa E, o tócalo. Lo que envías por WhatsApp lo ven todos en cerca de un minuto.</p><h3>En vivo y por voz</h3><p>Con !entrar el bot te manda un enlace privado. Al abrirlo quedas conectado: los demás te ven caminar. Quien está conectado lleva un punto verde junto al nombre; los demás personajes se mueven solos. En el Salón puedes unirte a la voz y te oye solo quien está ahí. Al unirte se activa tu micrófono y lo puedes apagar cuando quieras. Nada se graba.</p><p>Quien pasa 3 días sin actividad se duerme en su puesto.</p><div class="row"><button class="btn main" id="h1">Ver las salas</button></div>`); $('h1').onclick = rooms; }
function more() { show('more', 'Más', `<div class="row"><button class="btn" data-m="mapa">Salas</button><button class="btn" data-m="tsunami">Tsunami</button><button class="btn" data-m="ranking">Ranking</button><button class="btn" data-m="guia">Cómo se juega</button><button class="btn" data-m="rocola">Música y sonido</button></div>`); $('db').querySelectorAll('[data-m]').forEach(b => { b.onclick = () => route(b.dataset.m); }); }

// ---------------------------------------------------------------- wardrobe
const pending = () => { try { return JSON.parse(store.get('look') || 'null'); } catch { return null; } };
const pendingArgs = () => { const q = pending(); return q && q.id === G.me ? [q.id, q.code] : [null, null]; };
function wardrobe() {
  const p = me(); if (!p) return login(); const F = Sprites.cat.fields; let idx = [...G.lookOf(p)].map(c => parseInt(c, 36)), dir = 0;
  show('espejo', 'Apariencia', `<div class="dress"><div class="fig"><canvas id="fig" width="40" height="52" role="img" aria-label="Vista previa de tu personaje"></canvas><div class="row"><button class="btn" id="d1">Girar</button><button class="btn" id="d2">Al azar</button></div></div><div>${F.map((f, i) => `<fieldset><legend>${f.n}</legend><div class="opts">${f.o.map((o, k) => `<button data-i="${i}" data-k="${k}" aria-label="${f.n}: ${o.n}" ${o.c ? `class="sw" style="--c:${o.c}" title="${o.n}"` : ''}>${o.c ? '' : o.n}</button>`).join('')}</div></fieldset>`).join('')}</div></div><div class="send">${sender('l')}</div>`, true);
  const code = () => Sprites.encode(idx); let send;
  const paint = () => { const c = $('fig'), g = c.getContext('2d'); g.clearRect(0, 0, 40, 52); g.drawImage(Sprites.sprite(code(), 'drul'[dir], 0, 'stand', p.ceo), 8, 11); $('db').querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', idx[b.dataset.i] === +b.dataset.k)); G.tryLook(p.id, code()); if (send) send(); };
  $('db').querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { idx[b.dataset.i] = +b.dataset.k; Sound.fx('dress'); paint(); }; });
  $('d1').onclick = () => { dir = (dir + 1) % 4; paint(); }; $('d2').onclick = () => { idx = F.map(f => Math.random() * f.o.length | 0); Sound.fx('dress'); paint(); };
  send = wire('l', () => `!apariencia ${code()}`); const keep = () => { store.set('look', JSON.stringify({ id: p.id, code: code() })); toast('Envía el mensaje en el grupo para que todos vean el cambio.'); }; $('la').addEventListener('click', keep); $('lb').addEventListener('click', keep); paint();
}
function settleLook() { const q = pending(); if (!q) return; const p = P(q.id); if (p && p.look === q.code) { store.set('look', null); if (q.id === G.me) { G.tryLook(null); toast('Tu nueva apariencia ya la ven todos.'); Sound.fx('points'); } } }

// ---------------------------------------------------------------- frame around the map
const route = k => ({ puesto: () => agent(), espejo: wardrobe, mapa: rooms, tsunami: () => { close(); G.setView(G.view === 'tsunami' ? 'station' : 'tsunami'); }, guia: guide, mas: more, juez: judge, mando: season, ideas: () => { show('ideas', 'Tablero de ideas', ideasHtml()); bindVotes($('db')); }, ranking: () => show('ranking', 'Ranking', rankRows()), arca: ark, rocola: sound, archivo: archive }[k] || (() => {}))();
G.on.use = (k, it) => (k === 'persona' ? person(it.id) : route(k));
G.on.prompt = it => { const b = $('prompt'); b.hidden = !it || G.view !== 'station'; if (it) b.innerHTML = `<kbd class="hide-s">E</kbd>${esc(it.name)}`; };
G.on.room = r => { roomCard(r); voice(); };
G.on.view = v => { $('room').hidden = $('zin').hidden = $('zout').hidden = v !== 'station'; $('tsu').textContent = v === 'station' ? 'Tsunami' : 'Volver'; G.on.prompt(G.near); voice(); };

// ---------------------------------------------------------------- live and voice
const WHY = { salon: 'Para hablar tienes que estar en el Salón.', navegador: 'Este navegador no permite voz. Abre la página en Chrome, Edge o Safari.', NotAllowedError: 'El navegador no dio permiso para usar el micrófono. Actívalo en los permisos del sitio.', NotFoundError: 'No encontré un micrófono en este dispositivo.', NotReadableError: 'Otra aplicación está usando el micrófono.' };
const why = e => { if (e.message !== 'fuera') toast((WHY[e.name] || WHY[e.message] || 'No se pudo conectar la voz. Intenta de nuevo.') + (Live.V.on && !Live.V.mic ? ' Por ahora solo escuchas.' : '')); };
let voiceKey = '';
const micIcon = on => `<svg viewBox="0 0 10 10" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M4 0h2v5H4zM2 3h1v3H2zM7 3h1v3H7zM3 6h4v1H3zM4 7h2v2H4zM3 9h4v1H3z"/>${on ? '' : `<path fill="#ff7a6b" d="${Array.from({ length: 9 }, (_, i) => `M${i} ${8 - i}h2v1h-2z`).join('')}"/>`}</svg>`;
function voice() {
  const box = $('voice'), show = Live.enabled && G.view === 'station' && G.room === 'salon' && G.me, v = Live.V, n = Live.inVoice(), ready = Live.id && Live.id === G.me, key = [show, ready, v.on, v.busy, v.mic, v.blocked, n, Live.canVoice, Live.online].join(); if (key === voiceKey) return; voiceKey = key; box.hidden = !show; box.className = 'voice ' + (v.on ? 'in' : 'ask'); if (!show) return;
  const had = document.activeElement && document.activeElement.dataset.v, count = n ? `${n} en la voz` : 'Nadie en la voz';
  const micLabel = v.mic ? 'Apagar micrófono' : 'Activar micrófono';
  box.innerHTML = !ready ? '<small>Voz del Salón</small><button class="btn main" data-v="link">Conectarme para hablar</button>' : !Live.online || !Live.canVoice ? '<small>Voz no disponible en este momento</small>'
    : v.on ? `<small class="${v.blocked ? '' : 'hide-s'}">${v.blocked ? 'Toca para oír' : count}</small><button class="btn ${v.mic ? 'on' : ''}" data-v="mic" aria-label="${micLabel}" title="${micLabel}" ${v.busy ? 'disabled' : ''}>${micIcon(v.mic)}${v.mic || v.busy ? '' : 'Hablar'}</button><button class="btn" data-v="leave" aria-label="Salir de la voz" title="Salir de la voz">Salir</button>`
    : `<small>${count}</small><button class="btn main" data-v="join" title="Entras con el micrófono activo" ${v.busy ? 'disabled' : ''}>${v.busy ? 'Conectando' : 'Unirme a la voz'}</button>`;
  if (had) { const b = box.querySelector(`[data-v="${had}"]`) || box.querySelector('button'); if (b) b.focus(); }
}
$('voice').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; ({ link: () => (Live.elsewhere ? Live.resume() : join()), join: () => Live.join().then(() => Live.mic(true)).catch(why), leave: () => Live.leave(), mic: () => Live.mic(!Live.V.mic).catch(why) })[b.dataset.v](); };
Live.on.change = () => { if (!S()) return; crew(); voice(); };
Live.on.me = id => { if (P(id) && G.me !== id) enter(id); };
Live.on.arrive = id => { const p = P(id); if (p && G.me && id !== G.me) toast(`${name(p)} entró a la estación.`); };
Live.on.expired = () => toast('Tu conexión venció. Envía !entrar en el grupo para volver a conectarte.');
Live.on.out = () => toast('Este dispositivo quedó desconectado. Envía !entrar en el grupo para volver.');
Live.on.elsewhere = () => toast('Te conectaste en otra pestaña o dispositivo. Aquí solo quedas mirando.');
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
const mc = $('map').firstElementChild, mg = mc.getContext('2d'); let mapAt = 0;
$('map').onclick = e => { const r = mc.getBoundingClientRect(); if (!e.clientX) return rooms(); const x = (e.clientX - r.left) / r.width * World.W, y = (e.clientY - r.top) / r.height * World.H, q = ROOMS.find(o => x >= o.x && x < o.x + o.w && y >= o.y - 2 && y < o.y + o.h); if (q) G.walkTo(q.id); };
G.on.frame = t => { $('map').hidden = G.view !== 'station' || G.overview; if (t - mapAt < 200 || G.view !== 'station') return; mapAt = t; mg.imageSmoothingEnabled = true; mg.drawImage(G.mini, 0, 0, 288, 240); for (const a of Object.values(G.actors)) { const mine = a.p.id === G.me; mg.fillStyle = mine ? '#ffffff' : a.online ? '#4fe07a' : '#ffaa33'; const s = mine ? 8 : a.online ? 7 : 5; mg.fillRect(a.x / 4 - s / 2, a.y / 4 - s, s, s); } };

function crew() {
  const live = S().players.filter(p => Live.isOn(p.id)).length; $('crewn').textContent = live ? `${live} en línea` : plural(S().players.length, 'persona', 'personas'); const box = $('crew'), keep = document.activeElement && document.activeElement.dataset.id; box.textContent = '';
  for (const p of S().players) { const b = document.createElement('button'), w = G.working(p), L = Live.isOn(p.id), a = G.actors[p.id], z = !L && G.asleep(p), st = L ? (a && a.voice ? 'En la voz' : 'En línea') : w ? 'Agente trabajando' : G.audited(p) ? 'Con El Juez' : z ? (p.lastActive ? 'Dormido' : 'Sin reclamar') : 'Ausente'; b.className = 'crew' + (p.id === G.me ? ' me' : ''); b.dataset.id = p.id; b.append(pic(p)); b.insertAdjacentHTML('beforeend', `<span><span class="n">${esc(name(p))}</span><br><span class="s ${L ? 'on' : w ? 'busy' : ''}">${p.ceo ? 'CEO, ' + st.toLowerCase() : st}</span></span><span class="p">${G.pts(p)} pts<small>nivel ${G.lvl(G.pts(p))}</small></span>`); b.onclick = () => person(p.id); box.append(b); if (keep === p.id) b.focus(); }
}
function side() {
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); const who = id => { const p = P(id); return p ? name(p) : id === 'juez' ? 'El Juez' : id === 'mao' ? 'Mao Merin' : id; };
  $('side').innerHTML = tab === 'rank' ? rankRows() : tab === 'ideas' ? ideasHtml() : [...(S().feed || [])].reverse().slice(0, 60).map(f => `<div class="it"><time datetime="${esc(f.t)}">${ago(f.t)}</time><b>${esc(who(f.who))}</b><p>${clean(f.text)}</p></div>`).join('') || '<p>Sin actividad todavía.</p>'; bindVotes($('side'));
}
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; side(); }; });

let lastRaw = '', delivered = null;
async function load() {
  try {
    const r = await fetch('state.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const raw = await r.text(); failed = 0;
    if (raw !== lastRaw) { const s = JSON.parse(raw); lastRaw = raw; const gone = G.me && !s.players.some(p => p.id === G.me); G.sync(s); Live.refresh(); if (gone) enter(null); crew(); side(); settleLook();
      const n = s.players.reduce((m, p) => ((p.deliverables || [])[0]?.t > m ? p.deliverables[0].t : m), ''); if (delivered !== null && n > delivered) { Sound.fx('deliver'); toast('Un agente terminó una entrega.'); } delivered = n; }
    else { crew(); }
    const I = Tsunami.info(S()); $('season').innerHTML = I.arrived ? '<b>Llegó la singularidad</b>' : `Tsunami en <b>${plural(I.left, 'día', 'días')}</b>, fase ${I.phase + 1}: ${esc(I.name)}`; $('shield').innerHTML = `Escudo <b>${Math.round(I.shield * 100)}%</b>`; $('upd').textContent = 'Actualizado: ' + ago(S().updated);
    return true;
  } catch (e) { failed++; console.warn('state', e); $('upd').textContent = S() ? 'Sin conexión, reintentando' : 'No se pudo cargar'; if (!S()) roomCardError(); return false; }
}
function roomCardError() { $('room').innerHTML = '<b>Sin conexión</b><span>No se pudo cargar la estación. Se reintenta cada 20 segundos.</span>'; }
let started = false;
async function begin() { if (started || !S()) return; started = true; const ticket = location.hash.includes('entrar='); const h = /soy=([a-z0-9_-]+)/i.exec(location.hash), saved = store.get('me'); if (h) history.replaceState(null, '', location.pathname + location.search); const mine = saved && P(saved), link = !mine && h && P(h[1].toLowerCase()) ? h[1].toLowerCase() : null; G.start(); if (mine) enter(saved); else if (link) { enter(link); toast(`Entraste como ${name(P(link))}. Si no eres tú, cámbialo arriba a la derecha.`); } else { enter(null); if (saved !== 'visita' && !ticket) login(); } if (!ticket || !await byLink()) Live.connect(); }
async function boot() {
  mute(); try { Sprites.setCatalogue(await (await fetch('look.json', { cache: 'no-cache' })).json()); await document.fonts.load('16px VT323').catch(() => {}); } catch (e) { console.warn('catalogue', e); roomCardError(); setTimeout(boot, 2e4); return; }
  if (await load()) begin(); setInterval(async () => { if (document.hidden) return; if (await load()) begin(); }, 2e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) load().then(ok => ok && begin()); });
}
boot();
window.UI = { route, enter, close };
})();
