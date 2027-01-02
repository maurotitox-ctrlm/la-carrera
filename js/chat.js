// The chat of the station: what anybody connected writes reaches everybody connected, wherever they are, on the map, through their own eyes and in the
// middle of a fight. The last lines show for a moment over the place; the button, or T, opens all of it. The relay keeps the last 60 lines for a day.
(() => {
const G = Game, $ = id => document.getElementById(id), ULTRON = '_ultron', esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const STAY = 9000, box = $('chat'), log = $('cl0'), form = $('cf0'), inp = $('ci0'); let looked = 0, open = false, unread = 0, extra = [], seen = 0, busy = '';   // extra: what Ultron answers, which only reaches whoever is in the Salon
const nm = id => { if (id === ULTRON) return 'Ultron'; const p = (G.state ? G.state.players : []).find(q => q.id === id); return p ? p.alias || p.name : 'Alguien'; };
const ready = () => !!Live.id && Live.id === G.me && Live.online, hidden = () => !ready() || (window.Impostor && Impostor.playing) || !!document.querySelector('.nave,.vuelo');
const mine = x => { const p = (G.state ? G.state.players : []).find(q => q.id === G.me); return !!p && new RegExp(`(^|[^a-z0-9_])@?${plain(p.alias || p.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9_]|$)`).test(plain(x)); };
const clock = t => new Date(t).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }), all = () => [...Live.chat, ...extra].filter(q => Live.now() - q.at < 864e5).sort((a, b) => a.at - b.at).slice(-80);

function row(q) { const old = Live.now() - q.at > STAY, me = q.id === Live.id; return `<li class="${[old ? 'old' : '', me ? 'me' : '', q.id === ULTRON ? 'ultron' : '', !me && mine(q.x) ? 'you' : ''].filter(Boolean).join(' ')}"><button type="button" data-at="${esc(nm(q.id))}" ${open ? '' : 'tabindex="-1"'}>${esc(nm(q.id))}</button><time>${clock(q.at)}</time><span>${esc(q.x)}</span></li>`; }
function draw() {
  const L = open ? all() : all().filter(q => Live.now() - q.at < STAY).slice(-4), low = log.scrollHeight - log.scrollTop - log.clientHeight < 40, key = open + L.map(q => q.at + q.id + (Live.now() - q.at > STAY)).join(); if (key === busy) return; busy = key;
  log.innerHTML = L.map(row).join('') || (open ? '<li class="none">Nadie ha escrito hoy. Lo que escribas lo leen todos los que estén conectados.</li>' : ''); if (open && low) log.scrollTop = log.scrollHeight;
}
function badge() { for (const b of document.querySelectorAll('[data-s=write],.asalto .talk')) if (unread) b.dataset.n = unread > 9 ? '9+' : unread; else delete b.dataset.n; }
// over the television there is one line to write, below the picture: nothing may cover it. What the others write is read over them or comes as a notice
const covers = () => { const f = G.tele && document.querySelector('.tv iframe'), r = f && f.getBoundingClientRect(), b = box.getBoundingClientRect(); return !!r && r.width > 0 && !(b.right <= r.left || r.right <= b.left || b.bottom <= r.top || r.bottom <= b.top); };
const missed = (id, x, game) => { if ((game || box.hidden || G.tele) && !G.visible(id)) UI.toast(`${nm(id)}: ${x.length > 140 ? x.slice(0, 138).trimEnd() + '...' : x}`); };   // a line that would not be seen anywhere
function place() {   // it goes with the screen that is in front
  const f = document.querySelector('.asalto:not(.filming) .see'), home = f || document.querySelector('main.stage'); if (box.parentNode !== home) home.append(box); box.classList.toggle('battle', !!f); const off = hidden(); if (open && (off || covers())) shut(); box.hidden = off; if (!off) draw(); badge();
}
function show() {
  const full = document.fullscreenElement; if (full && !full.contains(box)) return; if (hidden()) return UI.join(); place(); open = true; unread = 0; looked = Live.now(); box.classList.add('open'); if (covers()) { shut(); return UI.toast('En esta pantalla no cabe el chat junto a la tele.'); } busy = ''; draw(); log.scrollTop = log.scrollHeight; badge(); if (document.pointerLockElement) document.exitPointerLock(); inp.focus();
}
function shut() { open = false; box.classList.remove('open'); inp.blur(); busy = ''; draw(); const a = window.Asalto && Asalto.on && Asalto.state; if (a) a.cv.focus(); }
function send() {
  const x = inp.value.trim(); if (!x) return shut(); if (!Live.say(x)) return UI.toast('No salió. Revisa tu conexión e intenta de nuevo.'); inp.value = '';
  if (/(^|[^a-z])@?ultron([^a-z]|$)/.test(plain(x)) && G.room === 'salon' && !(window.Asalto && Asalto.on)) Live.act('npc', 'ask', { x }).catch(() => {});   // in the Salon he also reads
  if (box.classList.contains('battle') || G.tele) shut();
}
form.onsubmit = e => { e.preventDefault(); send(); }; $('cx0').onclick = shut;
inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); shut(); } };
log.onclick = e => { const b = e.target.closest('[data-at]'); if (!b || !open) return; const t = `@${b.dataset.at} `; if (!inp.value.includes(t)) inp.value = (inp.value ? inp.value.trimEnd() + ' ' : '') + t; inp.focus(); };
Live.on.chat = (L, q) => { if (q && q.id !== Live.id) { const you = mine(q.x); if (!open) unread++; if (!(window.Asalto && Asalto.on || G.tele) || you) Sound.fx(you ? 'bell' : 'chip'); } if (!q) { unread = 0; extra = []; } place(); };
Live.on.npcsay = x => { extra = [...extra, { id: ULTRON, x, at: Live.now() - (Live.V.on ? STAY : 0) }].slice(-20); place(); };   // with the voice on he is already heard
setInterval(() => { place(); }, 400);
window.Chat = { open: show, close: shut, missed, names: mine, get looked() { return open ? Live.now() : looked; }, get on() { return open; }, get unread() { return unread; } };
})();
