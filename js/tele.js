// The television of the Salon. Someone puts a video and everyone who comes up to it sees the same second. It has its own queue in
// the relay, apart from the jukebox, and whoever watches stops hearing the jukebox meanwhile.
(() => {
const $ = id => document.getElementById(id), G = Game, { ready, esc, nm } = Deck;
const app = document.querySelector('.app'), box = document.querySelector('.tv'), scr = box.querySelector('.scr'), OVER = '.hud,.voice.in:not(.low),.low>*,.social .tray.open', dots = () => Math.min(3, devicePixelRatio || 1);
let tele = false, back = -1e4, placed = '', following = false, asking = false, told = 0;
const video = () => { const m = Live.tele; return m && m.on && m.on.at ? m.on : null; }, by = s => `${s.list ? 'De la lista de' : 'Lo puso'} ${esc(nm(s.who))}`;
const P = Deck.player({ id: 'tv', host: scr, song: () => (tele && Sound.prefs.on ? video() : null), paint: () => paint(), fail: s => Live.act('tele', 'fail', { s: s.n }).catch(() => {}) });

const T = { label: 'Video o enlace de YouTube', hint: 'Pega un enlace o escribe qué buscar', guest: 'Para poner un video tienes que estar conectado.', foot: 'Quienes estén en el Salón lo ven al mismo segundo. Un video puede durar hasta 4 horas.', offline: 'La tele necesita la conexión en vivo y ahora no la hay. Se reintenta sola.', now: 'En la tele', none: 'La tele está libre. El primer video empieza de inmediato.',
  left: n => (n === 1 ? 'Queda 1 video' : `Quedan ${n} videos`), count: n => (n === 1 ? '1 video' : `${n} videos`), first: 'Lo que se pida suelto se ve antes.', both: ['Ese enlace abre un video dentro de una lista. ¿Qué pongo?', 'Solo el video'], other: '¿No era ese? Cámbialo por otro:', acts: { tele: () => { UI.close(); go(); } },
  why: { nada: 'No encontré ese video. Prueba con otras palabras.', vacia: 'Esa lista no tiene videos que se puedan poner aquí.', larga: 'Dura más de 4 horas. Busca una versión más corta.', repetida: 'Ese video ya está puesto o en la fila.', tope: 'Ya tienes 5 videos en la fila. Espera a que pase uno.', fase: 'Ese video ya cambió.', tarde: 'Ya lleva más de un minuto y no se puede cambiar. Pide el otro y luego salta este.', llave: 'La tele todavía no está activada.', salon: 'Acércate a la tele para poner un video.' } };
const D = Deck.desk({ op: 'tele', kind: 'tele', title: 'Tele', state: () => Live.tele, need: m => m.need, T, who: by, changed: () => paint(), top: b => { b.hidden = true; }, more: m => (m.held || tele ? '' : '<div class="row"><button class="btn main" data-q="tele">Ver la tele</button></div>') });

const go = () => (ready() ? G.useItem('tele') : watch(true));   // the character walks up to it
function use() { if (asking) { asking = false; return panel(); } if (tele) return watch(false); return video() ? watch(true) : panel(); }
function panel() {
  if (!Live.tele) return UI.toast('La tele necesita la conexión en vivo y ahora no la hay.'); if (!Deck.agreed) return Deck.privacy(panel);
  if (ready() && G.room !== 'salon') { UI.close(); asking = true; return G.useItem('tele'); }
  D.open();
}
// Full screen is ours: YouTube's own button only comes with its time bar, and that would take people out of the common second. The
// whole box grows and not its inside (.scr), which has to be empty when the next video starts. An iPhone does not allow it
const can = !!(document.fullscreenEnabled && box.requestFullscreen), full = () => document.fullscreenElement === box;
const ICON = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5"/></svg>';
async function grow() {
  try { await box.requestFullscreen({ navigationUI: 'hide' }); } catch { return UI.toast('Este navegador no deja ponerla en pantalla completa.'); }
  try { await screen.orientation.lock('landscape'); } catch { /* a computer, or a phone that decides by itself */ }
}
const shrink = () => { if (full()) document.exitFullscreen().catch(() => {}); };
document.addEventListener('fullscreenchange', () => { back = performance.now(); placed = null; });
addEventListener('keydown', e => { if (!full()) return; e.stopPropagation(); if (e.key === 'Escape') shrink(); }, true);   // a stray key must not make the character walk away from it
function paint() {
  const s = video(); if (!tele || !s) return; const n = P.now, m = Live.tele;
  const note = P.resting ? 'No se pudo abrir YouTube en este dispositivo. Se reintenta solo.' : n.broken === s.n ? 'YouTube no deja verlo en este dispositivo.' : n.blocked ? 'Toca el video para verlo.' : n.ad ? 'Anuncio de YouTube. Sáltalo si te deja.' : n.paused ? 'En pausa en este dispositivo.' : by(s);
  Deck.draw(`<p>${Deck.link(s)}</p><small>${Deck.icon('watch?v=' + esc(s.id))}${note}</small><div class="row"><button class="btn main" data-r="tele">Dejar la tele</button>${can ? `<button class="btn ico" data-r="full" title="Pantalla completa" aria-label="Pantalla completa">${ICON}</button>` : ''}${n.paused ? '<button class="btn main" data-r="play">Seguir viendo</button>' : ''}<button class="btn" data-r="ask">Poner otro</button>${ready() && !n.paused ? `<button class="btn" data-r="skip" ${D.skipOff(s, m)}>${D.skipText(s, m)}</button>` : ''}</div>`, { tele: () => watch(false), full: grow, play: P.resume, ask: panel, skip: D.skip });
}

// ---------------------------------------------------------------- the picture
// The player stays where it is in the page, because moving it would load it again: it is only placed over the screen drawn on the
// map, and the camera is set so both match. When something would cover it, it goes back beside the map meanwhile
function spot() {   // the biggest place for the picture with nothing on top of it, in pixels of the canvas
  const q = World.TELE, s = $('st').getBoundingClientRect(), d = dots(), over = [...document.querySelectorAll(OVER)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top]);
  const low = Math.min(s.height, ...over.filter(r => r[1] > s.height / 2).map(r => r[1])), least = Math.ceil(200 / q.h * d), most = Math.floor(Math.min((s.width - 12) / q.w, low / 98) * d);   // 98: from the picture to the name under whoever stands in front
  for (let z = Math.max(least, most); z >= least; z--) {
    const w = q.w * z / d, h = q.h * z / d; if (w > s.width - 8) continue;
    for (const y of [10, 4, ...over.map(r => r[3] + 6)]) for (const x of [(s.width - w) / 2, 6, s.width - w - 6]) if (y + h <= s.height - 4 && over.every(r => r[2] <= x || x + w <= r[0] || r[3] <= y || y + h <= r[1])) return { z, x: Math.round(x * d), y: Math.round(y * d) };
  }
  return null;
}
function place() { let q = spot(); if (!q && !app.classList.contains('tight')) { app.classList.add('tight'); q = spot(); } return q; }   // no room: the title takes one line, and writing and asking step aside
function put(q) {
  const W = World.TELE, s = $('st').getBoundingClientRect(), d = dots(), css = q ? `position:fixed;left:${s.left + q.x / d}px;top:${s.top + q.y / d}px;width:${W.w * q.z / d}px;height:${W.h * q.z / d}px` : ''; if (css === placed) return;
  placed = css; box.style.cssText = css; const r = document.documentElement.style; if (q) r.setProperty('--tele', `${Math.round(s.top + (q.y + W.h * q.z) / d + 8)}px`); else r.removeProperty('--tele');   // the notices go below the picture
}
function watch(v) {
  if (v && !video()) return; if (v && !Deck.agreed) return Deck.privacy(() => watch(true)); if (v && !Sound.prefs.on) return UI.toast('El sonido está apagado en este dispositivo.', ['Encender el sonido', () => { Sound.set('on', true); UI.mute(); watch(true); }]);
  if (v === tele) return; tele = v; if (v) P.unpause(); app.classList.remove('tight'); app.classList.toggle('tele', v);
  if (!v) { shrink(); G.watch(null); put(null); P.sync(); return Rocola.refresh(); }   // the jukebox comes back at the second where the others are
  Rocola.refresh(); paint(); placed = null; box.style.position = 'fixed'; const q = place(); put(q);   // measured without the room it takes beside the map
  if (!q) { watch(false); return UI.toast('En esta pantalla no cabe la tele.'); }
  G.watch(q); P.sync(); if (!following) { following = true; requestAnimationFrame(follow); }
}
function follow() {
  if (!tele) { following = false; return; } requestAnimationFrame(follow);
  if (!Sound.prefs.on) return watch(false); if (!video()) { const m = Live.tele; watch(false); return UI.toast(!m ? 'Se cortó la conexión de la tele.' : m.held ? 'La tele se detiene por ahora. Después sigue donde iba.' : 'No hay más videos en la tele.'); }
  if (full() || performance.now() - back < 500) return;   // on the way back the page takes a moment to have its size again
  if (document.querySelector('dialog[open],.crewbox.show,.sidebox.show')) return put(null);
  if (!placed) box.style.position = 'fixed'; const q = place(); if (!q) { placed = null; return watch(false); } G.watch(q); put(q);
}
G.on.tele = v => { if (!v) watch(false); };
addEventListener('resize', () => { if (tele) app.classList.remove('tight'); });   // a phone that turns may have room again
function refresh() { G.show.tv = Live.tele ? !!video() : null; P.sync(); paint(); D.list(); }
Live.on.tele = () => {
  refresh(); const s = video(); if (!s || s.n === told) return; told = s.n;   // those who are in the Salon hear about it once
  if (!tele && !s.list && s.who !== Live.id && G.room === 'salon' && Live.now() - s.at < 2e4) UI.toast(`${nm(s.who)} puso un video en la tele.`, ['Ver', go]);
};
setInterval(() => { P.pulse(); P.sync(); paint(); }, 1000);
window.Tele = { panel, use, watch, refresh, get on() { return tele; }, get full() { return full(); }, get tv() { return P.tv; }, get now() { return P.now; } };
})();
