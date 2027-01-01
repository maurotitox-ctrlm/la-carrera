// The way to the Emperor, before and around the fight: the notice that it is open, the group that gathers at the airlock, and passing on what the relay
// says to vuelo.js, which is loaded only when somebody takes off.
(() => {
const $ = id => document.getElementById(id), G = Game, esc = s => UI.esc(s), nm = id => Salon.nm(id), ready = () => !!Live.id && Live.id === G.me;
const WHY = { empezado: 'Ya despegaron.', lleno: 'La nave lleva a cuatro, y ya van completos.', pocos: 'Falta al menos una persona más. Con Ultron solo no alcanza.', alien: 'Ahora no: hay un intruso en la estación.', escenario: 'Hay un debate o un pitch en curso.', partida: 'Hay una partida de El impostor en curso.', cerrada: 'Ultron todavía no tiene un plan.', fase: 'Eso acaba de cambiar.', rol: 'Eso lo hace quien reunió al grupo.' }, LEVELS = ['vuelo', 'abordaje', 'trono', 'huida'];
let v = null, busy = false, seen = 0; const m = () => v && v.m, mine = () => ready() && !!m() && m().crew.includes(G.me), ended = () => !!m() && ['gana', 'pierde'].includes(m().phase), on = () => mine() && m().phase !== 'sala' && seen !== m().n;   // seen: the one this person left, or whose end they already saw
const send = what => Live.act('mision', what).catch(e => { UI.toast(WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.'); });
G.ITEMS.push({ k: 'mision', x: 24, y: 37.3, r: 46, at: [24, 36], name: 'Ir por el Emperador', get off() { return !v || (!v.open && (!v.m || ended())); } });

function panel() {
  const g = ended() ? null : m(), wait = g && g.phase === 'sala', inside = wait && mine(), host = inside && g.host === G.me, faces = L => `<div class="who still">${L.map(id => `<div data-f="${esc(id)}"><span>${esc(nm(id))}</span></div>`).join('')}<div data-f="_ultron"><span>Ultron</span></div></div>`;
  const how = '<p>«Ya me cansé de limpiar lo que dejan entrar. Sé dónde está su nave y sé quién manda», dice Ultron.</p><p>Ultron pilotea la nave de la esclusa. Van de dos a cuatro personas: hay que pasar su flota, abordar la nave nodriza y llegar hasta el Emperador. Dura unos diez minutos, y nadie puede sumarse después de despegar.</p>';
  const html = !ready() || !Live.online ? `${how}<div class="row"><button class="btn main" data-m="link">Conectarme</button></div>` : g && !wait ? `<p>${esc(g.crew.map(nm).join(', '))} ya ${g.crew.length > 1 ? 'salieron' : 'salió'} con Ultron. Cuando vuelvan se puede salir otra vez.</p>` : !g ? (v && v.open ? `${how}<div class="row"><button class="btn main" data-m="open">Reunir al grupo</button></div>` : '<p>Ultron todavía no tiene un plan.</p>')
    : `${inside ? '' : how}<h3>A bordo: ${g.crew.length} de 4</h3>${faces(g.crew)}<p>${g.crew.length < 2 ? 'Falta al menos una persona más para despegar.' : host ? 'Pueden despegar cuando quieran.' : `Despega ${esc(nm(g.host))}.`}</p><div class="row">${host ? `<button class="btn main" data-m="start" ${g.crew.length < 2 ? 'disabled' : ''}>Despegar</button>` : inside ? '' : '<button class="btn main" data-m="join">Subir a la nave</button>'}${inside ? '<button class="btn" data-m="leave">Bajarme</button>' : ''}</div>`;
  UI.show('mision', 'Ir por el Emperador', html); for (const d of $('db').querySelectorAll('[data-f]')) { const id = d.dataset.f, p = G.state.players.find(q => q.id === id); let c = p && Sprites.portrait(G.lookOf(p), p.ceo); if (!c) { c = document.createElement('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(Robot.art('d', 0, '', '#ff3a2c', 0, Robot.age(Live.now())), 5, 0, 24, 24, 0, 0, 24, 24); } c.setAttribute('aria-hidden', 'true'); d.prepend(c); }
  $('db').querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { if (b.dataset.m === 'link') return Live.elsewhere ? Live.resume() : UI.join(); b.disabled = true; send(b.dataset.m).then(() => { if (b.isConnected) b.disabled = false; }); }; });
}
async function fight(g) {   // what it needs arrives now, while the first scene plays
  if (busy) return; busy = true; try { for (const f of ['alienart', 'aliensound', 'raid', 'cine', 'asalto', 'emperador', 'vuelo']) await UI.asset(f); } catch { busy = false; seen = m() ? m().n : 0; send('leave'); return UI.toast('No se pudo cargar la misión. Revisa tu internet.'); } busy = false; const now = m(), p = G.state.players.find(q => q.id === G.me), look = Sprites.decode(G.lookOf(p)) || {}; if (!now || !on()) return;
  Vuelo.sync(now, { name: nm, sprite: (id, dir, pose = 'stand') => { const q = G.state.players.find(k => k.id === id); return q ? Sprites.sprite(G.lookOf(q), dir, 0, pose, q.ceo) : null; }, skin: look.skin || '#c98f63', suit: look.color || '#33415c', leave: () => { seen = m() ? m().n : 0; send('leave'); }, done: () => { if (ended()) seen = m().n; UI.crew(); } });
}
Live.on.mis = g => {
  const was = v, old = was && was.m; v = g; if (!G.state) return; const n = m(); if (g && g.open && was && !was.open && !n && ready()) UI.toast('Ultron tiene un plan contra el Emperador. Está en la Esclusa.', ['Ver', panel]);
  if (n && n.phase === 'sala' && !(old && old.n === n.n) && !mine() && ready()) UI.toast(`${nm(n.host)} reúne gente para ir por el Emperador.`, ['Ver', panel]); if (UI.kind === 'mision') { if (on()) UI.close(); else panel(); }
  if (on()) { if (window.Vuelo && Vuelo.on) Vuelo.sync(n); else fight(n); } else if (window.Vuelo && Vuelo.on) Vuelo.stop(); if (!old !== !n || (old && n && (old.phase !== n.phase || old.crew.length !== n.crew.length))) UI.crew();
};
Live.on.mz = q => { if (window.Vuelo) Vuelo.hear(q); };
window.Mision = { panel, LEVELS, has: id => !!m() && LEVELS.includes(m().phase) && m().crew.includes(id), get on() { return on(); }, get state() { return v; } };
})();
