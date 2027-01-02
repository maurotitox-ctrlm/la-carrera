// What is new for whoever comes back: answers of their agent, ideas that still need their vote, who named them in the chat, and what the group did
// meanwhile. A button with a number, and one notice when they arrive; it never opens by itself. The relay remembers when each one last looked, so a
// phone does not repeat what was already seen on a computer.
(() => {
const G = Game, $ = id => document.getElementById(id), DAY = 864e5, VOTE = 2 * DAY, TOLD = 'lacarrera.avisado'; let read = null, list = [], first = true, came = 0;   // read: when they last looked, null until the relay says it
const esc = s => UI.esc(s), nm = id => { const p = G.state.players.find(q => q.id === id); return p ? p.alias || p.name : id === 'juez' ? 'El Juez' : id === 'mao' ? 'Mao Merin' : 'Alguien'; }, cut = (s, n) => { const t = G.clean(s); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const ready = () => UI.direct() && read !== null && !!G.state, since = () => read || Live.now() - 3 * DAY, me = () => G.state.players.find(p => p.id === G.me);

function mine() {   // what is for them, the newest first. Each one has its time and, when there is something to do, a button
  const p = me(), from = since(), L = []; if (!p) return L;
  for (const s of list) if (s.t > from && !s.wait && !Terminal.isRead(s)) L.push({ t: s.t, x: `Tu agente respondió en «${cut(s.title || 'tu sesión', 50)}».`, go: ['Leer', () => Terminal.open(G.me, s.id)] });
  for (const d of p.deliverables || []) {   // term: it was read at their terminal, and the session already says it
    const t = Date.parse(d.t); if (t > from && !d.term) L.push({ t, x: d.kind === 'juez' ? (d.ok ? 'El Juez revisó tu idea.' : 'El Juez no pudo terminar la revisión de tu idea.') : `${d.ok ? 'Tu agente entregó' : 'No se pudo hacer'}: ${cut(d.task, 80)}`, go: ['Ver', () => UI.given(me(), d.t)] }); }
  for (const q of G.state.players) { const a = q.audit; if (q.id !== G.me && q.ideaStatus === 'auditoria' && a && !a.voted.includes(G.me)) L.push({ t: Date.parse(a.closes) - VOTE, x: `${nm(q.id)} presentó una idea: «${cut(q.idea, 70)}». Falta tu voto.`, go: ['Calificar', () => UI.vote(q.id)] }); }
  const feed = (G.state.feed || []).filter(f => Date.parse(f.t) > from), own = p.alias || p.name, end = feed.filter(f => f.who === 'juez' && f.text.startsWith(`Auditoría de ${own}:`)).pop(), votes = feed.filter(f => f.who !== G.me && G.clean(f.text) === `votó la idea de ${own}`);
  if (end) L.push({ t: Date.parse(end.t), x: `${cut(end.text, 120)}` }); else if (votes.length) { const who = [...new Set(votes.map(f => nm(f.who)))]; L.push({ t: Date.parse(votes[votes.length - 1].t), x: who.length === 1 ? `${who[0]} votó tu idea.` : `${who.length} personas votaron tu idea.` }); }
  const named = Live.chat.filter(q => q.id !== G.me && q.at > Math.max(from, Chat.looked) && Chat.names(q.x)); for (const q of named.slice(-3)) L.push({ t: q.at, x: `${nm(q.id)} te nombró en el chat: «${cut(q.x, 90)}»`, go: ['Abrir el chat', () => { UI.close(); Chat.open(); }] });
  return L.sort((a, b) => b.t - a.t);
}
const count = () => (ready() ? mine().filter(q => q.t > since()).length : 0);
const others = () => (G.state.feed || []).filter(f => f.who !== G.me && Date.parse(f.t) > since()).reverse().slice(0, 8);

function badge() {
  const b = $('news'), on = ready(), n = count(); if (b.hidden !== !on) b.hidden = !on; const k = String(n); if (!on || b.dataset.n === k) return; b.dataset.n = k; b.classList.toggle('main', n > 0); b.classList.toggle('hide-s', !n);
  b.innerHTML = n ? `<span class="hide-s">Novedades</span> ${n > 9 ? '9+' : n}<span class="only-s">${n === 1 ? 'nueva' : 'nuevas'}</span>` : 'Novedades'; b.setAttribute('aria-label', n ? `${n} ${n === 1 ? 'novedad' : 'novedades'}` : 'Novedades');
}
// one notice, when they arrive, and not again for the same things. Never over a game, a panel or the alien
function notice() {
  if (!first || !ready() || !came || Date.now() - came < 2500 || document.hidden || UI.kind || !$('toast').hidden || (Live.alien && Live.alien.on) || Live.stage || (window.Impostor && Impostor.playing) || document.querySelector('.asalto,.nave,.vuelo')) return;
  first = false; const L = mine().filter(q => q.t > since()), last = L.length ? L[0].t : 0; let told = 0; try { told = +localStorage.getItem(TOLD) || 0; if (last > told) localStorage.setItem(TOLD, last); } catch { /* private mode */ }
  if (last > told) UI.toast(L.length === 1 ? L[0].x : `Tienes ${L.length} novedades.`, L.length === 1 && L[0].go ? L[0].go : ['Ver', open]);
}
async function sessions() { try { list = await Terminal.sessions(); } catch { /* the next look */ } }

async function open() {
  if (!UI.direct()) return UI.join(); await sessions(); const L = mine(), O = others();
  $('toast').hidden = true; UI.show('novedades', 'Novedades', `${L.length ? `<div class="news">${L.map((q, i) => `<div class="it plan"><span>${esc(q.x)}<br><small class="mut">${UI.ago(q.t)}</small></span>${q.go ? `<button class="btn" data-go="${i}">${q.go[0]}</button>` : ''}</div>`).join('')}</div>` : '<p>No tienes nada pendiente.</p>'}
  <h3>En el grupo</h3>${O.length ? O.map(f => `<div class="it"><time datetime="${esc(f.t)}">${UI.ago(f.t)}</time><b>${esc(nm(f.who))}</b><p>${esc(G.clean(f.text))}</p></div>`).join('') : '<p class="mut">Sin actividad desde tu última visita.</p>'}`);
  $('db').querySelectorAll('[data-go]').forEach(b => { b.onclick = () => L[b.dataset.go].go[1](); });
  Live.act('news', 'read').then(r => { read = r.at; badge(); }).catch(() => {});
}
Live.on.read = at => { read = at; came = came || Date.now(); sessions().then(badge); };
$('news').onclick = () => open(); setInterval(() => { if (!G.state) return; badge(); notice(); }, 1000); setInterval(() => { if (ready() && !document.hidden) sessions(); }, 6e4);
window.Novedades = { open, get count() { return count(); }, get items() { return mine(); }, get read() { return read; } };
})();
