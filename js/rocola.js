// The jukebox of the Salon. Anyone connected asks for a song by its name or with a YouTube link, and everybody hears it at
// the same second. The relay decides what plays and since when (music.js); this file shows it, plays it and keeps it in time.
// The sound comes from YouTube's own player, whose rules are: always in sight, at least 200 by 200 pixels, nothing on top.
(() => {
const $ = id => document.getElementById(id), G = Game, KEY = 'lacarrera.rocola', esc = s => UI.esc(s), nm = id => Salon.nm(id);
const ready = () => !!Live.id && Live.id === G.me, crew = () => Live.people.size + (Live.id ? 1 : 0);
const WHY = { nada: 'No encontré esa canción. Prueba con el nombre y el artista.', sitio: 'Ese enlace no sirve aquí. Pega uno de YouTube o escribe el nombre.', privada: 'No se puede abrir esa lista. Tiene que ser pública o no listada, y las mezclas automáticas de YouTube no sirven.', vacia: 'Esa lista no tiene canciones que se puedan poner aquí.', bloqueada: 'YouTube no deja reproducir esa fuera de su sitio. Prueba con otra versión.', larga: 'Dura más de 15 minutos. Busca una versión más corta.',
  repetida: 'Esa canción ya está sonando o en la fila.', tope: 'Ya tienes 5 canciones en la fila. Espera a que suene una.', lleno: 'La fila está llena.', lista: 'Ya hay una lista puesta. La cambia quien la puso.', rol: 'Esa lista la quita quien la puso.', fase: 'Esa canción ya cambió.', cupo: 'Hoy ya se usaron todas las búsquedas por nombre. Con un enlace de YouTube sí puedes.', llave: 'La rocola todavía no está activada.', youtube: 'YouTube no respondió. Intenta de nuevo.', rapido: 'Espera un segundo y vuelve a intentar.', salon: 'Acércate a la rocola para poner música.' };
const why = e => WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.';
const link = s => `<a href="https://www.youtube.com/watch?v=${esc(s.id)}" target="_blank" rel="noopener">${esc(s.title)}</a>`, from = s => `${s.list ? 'De la lista de' : 'La pidió'} ${esc(nm(s.who))}`;
let hears; try { hears = localStorage.getItem(KEY) !== 'no'; } catch { hears = true; }   // whether this device wants the music

// ---------------------------------------------------------------- the player
// loaded: number of the song it has; paused: someone stopped it on this device; blocked: the browser waits for a tap;
// lead: how far ahead to aim when it has to jump, because every jump costs this device a moment
let tv = null, up = false, born = 0, rest = 0, loaded = 0, state = -1, paused = false, blocked = false, broken = 0, again = 0, moved = 0, fixes = 0, lead = .5, vol = -1;
const song = () => { const m = Live.music; return m && m.on && m.on.at ? m.on : null; };
const script = () => new Promise((ok, no) => {
  const late = setTimeout(() => no(new Error('tiempo')), 15e3), done = () => { clearTimeout(late); ok(window.YT); }; if (window.YT && window.YT.Player) return done();
  window.YT = undefined; window.onYouTubeIframeAPIReady = done; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => no(new Error('youtube')); document.head.append(s);   // with an old YT around, YouTube's script would do nothing the second time
});
function failed() { try { tv.destroy(); } catch { /* it never got that far */ } tv = null; up = false; loaded = 0; vol = -1; rest = performance.now() + 2e4; if (!$('tv')) document.querySelector('.tv').innerHTML = '<div id="tv"></div>'; paint(); }
function create() {
  const t = performance.now(); if (tv) { if (t - born > 25e3) failed(); return; } if (t < rest) return; tv = {}; born = t;
  script().then(YT => { tv = new YT.Player('tv', { width: '100%', height: '100%', playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin }, events: { onReady: () => { up = true; sync(); }, onStateChange: e => change(e.data), onError: e => wrong(e.data), onAutoplayBlocked: () => { blocked = true; paint(); } } }); })
    .catch(failed);
}
function sync() {
  const s = hears && Sound.prefs.on ? song() : null, box = $('rock'); G.show.juke = !!song(); Sound.aside(!!s);
  if (!s && loaded) { loaded = 0; if (up) tv.stopVideo(); }
  if (box.hidden === !!s) { box.hidden = !s; box.parentNode.classList.toggle('music', !!s); }
  if (!s) return; if (!up) return create();
  const t = performance.now(), at = (Live.now() - s.at) / 1e3, v = Math.round(Sound.prefs.music * (Live.V.on ? .3 : 1)); if (v !== vol) tv.setVolume(vol = v);   // lower while they talk
  if (loaded !== s.n) {
    loaded = s.n; blocked = false; fixes = 0; moved = t; state = -1; if (at * 1e3 < s.len - 1500) tv[paused ? 'cueVideoById' : 'loadVideoById']({ videoId: s.id, startSeconds: Math.max(0, at) }); return paint();
  }
  if (at * 1e3 > s.len) return;
  if (!paused && !blocked && (state === -1 || state === 5) && t - moved > 6e3) { blocked = true; return paint(); }   // not every browser says that it is waiting for a tap
  if (state !== 1 || t - moved < 5e3) return;
  const d = tv.getCurrentTime() - at; if (Math.abs(d) < (fixes < 3 ? 2 : 6)) return;   // from one home to another nobody notices two seconds, and everybody notices a jump. A slow phone stops chasing
  if (fixes && Math.abs(d) < 4) lead = Math.max(0, Math.min(3, lead - d)); fixes++; moved = t; tv.seekTo(at + lead, true);
}
function change(v) {
  state = v; if (v === 1) paused = blocked = false;
  if (v === 2) setTimeout(() => { if (state === 2 && loaded && !document.hidden) { paused = true; paint(); } }, 500);   // stopped by hand. A phone that turns its screen off stops it too, and that does not count
  paint();
}
function wrong(code) {
  const s = song(); if (!s || loaded !== s.n) return; if (code === 5 && again !== s.n) { again = s.n; loaded = 0; return; }   // the player itself tripped: once more
  broken = s.n; paint(); if (ready()) Live.act('music', 'fail', { s: s.n }).catch(() => {});
}
function resume() { const s = song(); paused = false; if (up && s && loaded === s.n) { moved = performance.now(); tv.seekTo(Math.max(0, (Live.now() - s.at) / 1e3 + lead), true); tv.playVideo(); } paint(); }   // where the others are, not where it was left
document.addEventListener('visibilitychange', () => { if (!document.hidden && up && loaded && state === 2 && !paused) resume(); });
addEventListener('pointerdown', () => { if (up && blocked) resume(); }, { capture: true });
addEventListener('blur', () => setTimeout(() => { const f = up && tv.getIframe(); if (f && document.activeElement === f) { f.blur(); window.focus(); } }, 250));   // a tap on the video must not take the keyboard away from the character
function hear(v) { hears = v; if (v) paused = false; try { v ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'no'); } catch { /* private mode */ } sync(); paint(); list(); }

// ---------------------------------------------------------------- beside the video
let drawn = '', voted = 0;
const skipText = (s, m) => (s.who === Live.id ? 'Saltar' : `Saltar (${m.skips} de ${Math.floor(crew() / 2) + 1})`), skipOff = (s, m) => (voted === s.n && m.skips ? 'disabled' : '');
function paint() {
  const s = song(), m = Live.music, box = $('tune'); if (!s || $('rock').hidden) return;
  const note = performance.now() < rest ? 'No se pudo abrir YouTube en este dispositivo. Se reintenta solo.' : broken === s.n ? 'YouTube no deja oírla en este dispositivo.' : blocked ? 'Toca el video para oírla.' : paused ? 'En pausa en este dispositivo.' : from(s);
  const html = `<p>${link(s)}</p><small>${note}</small><div class="row">${paused ? '<button class="btn main" data-r="play">Seguir oyendo</button>' : ''}<button class="btn" data-r="ask">Pedir otra</button>${ready() ? `<button class="btn" data-r="skip" ${skipOff(s, m)}>${skipText(s, m)}</button>` : ''}<button class="btn" data-r="off" title="Dejar de oír la rocola en este dispositivo">Cerrar</button></div>`;
  if (html === drawn) return; drawn = html; const had = box.contains(document.activeElement) && document.activeElement.dataset.r; box.innerHTML = html; if (had) { const b = box.querySelector(`[data-r="${had}"]`); if (b) b.focus(); }
}
function skip() { const s = Live.music && Live.music.on; if (!s) return; voted = s.n; Live.act('music', 'skip', { s: s.n }).catch(e => { voted = 0; UI.toast(why(e)); paint(); list(); }); }
$('tune').onclick = e => { const b = e.target.closest('[data-r]'); if (b) ({ play: resume, ask: panel, skip, off: () => { hear(false); UI.toast('Apagaste la rocola en este dispositivo.', ['Volver a oírla', () => hear(true)]); } })[b.dataset.r](); };

// ---------------------------------------------------------------- asking for music
let busy = false;
function panel() {
  if (Live.online && !Live.music) return UI.route('sonido');   // the relay has no key yet
  if (ready() && G.room !== 'salon') { UI.close(); return G.useItem('rocola'); }   // the character walks there, and the panel opens on arrival
  UI.show('rocola', 'Rocola', `<div id="qh"></div>${ready() ? '<form class="find" id="qf"><label class="f">Canción o enlace de YouTube<input id="qq" maxlength="300" autocomplete="off" enterkeyhint="search" placeholder="Karol G Provenza"></label><button class="btn main" id="qb">Poner</button></form><div id="qr" role="status"></div>' : '<p>Para poner música tienes que estar conectado.</p><div class="row"><button class="btn main" id="qc">Conectarme</button></div>'}<div id="ql"></div><p class="mut">Con el enlace de una lista de YouTube, sus canciones suenan una tras otra. La música viene de YouTube: al usar la rocola aceptas sus <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">condiciones</a> y la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">política de privacidad de Google</a>.</p>`);
  if ($('qc')) $('qc').onclick = () => { if (Live.elsewhere) { Live.resume(); UI.close(); } else UI.join(); };
  if ($('qf')) { $('qf').onsubmit = e => { e.preventDefault(); const q = $('qq').value.trim(); if (q) ask(q); }; $('qq').focus(); }
  $('ql').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; if (b.dataset.q === 'skip') return skip(); b.disabled = true; Live.act('music', b.dataset.q, { s: b.dataset.s }).catch(x => { UI.toast(why(x)); list(); }); };
  list();
}
function notice() {   // the person may be asking for music that this device will not play
  const b = $('qh'), t = !Sound.prefs.on ? ['El sonido está apagado en este dispositivo.', 'Encender el sonido'] : !hears ? ['Apagaste la rocola en este dispositivo.', 'Volver a oírla'] : null; b.hidden = !t; b.innerHTML = t ? `<p>${t[0]}</p><div class="row"><button class="btn" id="qo">${t[1]}</button></div>` : '';
  if (t) $('qo').onclick = () => { Sound.set('on', true); UI.mute(); hear(true); };
}
function list() {
  const box = $('ql'), m = Live.music; if (!box) return; notice(); if (!m) { box.innerHTML = '<p>La rocola necesita la conexión en vivo y ahora no la hay. Se reintenta sola.</p>'; return; }
  const s = m.on, L = m.list, none = '<span></span>', btn = (k, t, o = '') => (ready() ? `<button class="btn" data-q="${k}" ${o}>${t}</button>` : none), row = (q, n, b) => `<div class="rank"><span>${n}</span><span>${link(q)}<small>${esc(q.by)}. ${from(q)}</small></span>${b}</div>`;
  box.innerHTML = `${s ? `<h3>${m.held ? 'En pausa mientras usan el escenario' : 'Suena ahora'}</h3>${row(s, '', btn('skip', skipText(s, m), skipOff(s, m)))}` : '<p>No suena nada. La primera canción empieza de inmediato.</p>'}${m.queue.length ? `<h3>En la fila</h3>${m.queue.map((q, i) => row(q, `${i + 1}.`, q.who === Live.id ? btn('drop', 'Quitar', `data-s="${q.n}"`) : none)).join('')}` : ''}${L ? `<h3>Lista: ${esc(L.title)}</h3><div class="rank"><span></span><span>${L.left === 1 ? 'Queda 1 canción' : `Quedan ${L.left} canciones`}. Sigue ${esc(L.next[0])}.<small>La puso ${esc(nm(L.who))}. Lo que se pida suelto suena antes.</small></span>${L.who === Live.id || !Live.isOn(L.who) ? btn('unlist', 'Quitar') : none}</div>` : ''}`;
}
async function ask(q, only) {
  if (busy) return; const set = v => { busy = v; const b = $('qb'); if (b) { b.disabled = v; b.textContent = v ? 'Buscando' : 'Poner'; } }, out = h => { const b = $('qr'); if (b) b.innerHTML = h; return b; };
  set(true); out('');
  try {
    const r = await Live.act('music', 'add', { q, only });
    if (r.both) { const b = out('<p>Ese enlace abre una canción dentro de una lista. ¿Qué pongo?</p><div class="row"><button class="btn main" data-only="song">Solo la canción</button><button class="btn" data-only="list">Toda la lista</button></div>'); if (b) b.querySelectorAll('[data-only]').forEach(k => { k.onclick = () => ask(q, k.dataset.only); }); return; }
    if ($('qq')) $('qq').value = ''; if (!r.list) return done(r);
    const t = `Lista puesta: ${r.list.title}, ${r.list.count === 1 ? '1 canción' : r.list.count + ' canciones'}.`; if (!out(`<p>${esc(t)}</p>`)) UI.toast(t);
  } catch (e) { if (!out(`<p>${esc(why(e))}</p>`)) UI.toast(why(e)); } finally { set(false); }
}
function done(r) {   // the first match goes in at once; the others stay at hand in case it was not that one
  const now = Live.music && Live.music.on && Live.music.on.n === r.s, t = `${now ? 'Suena ahora' : 'Quedó en la fila'}: ${r.song.title}`, box = $('qr'); if (!box) return UI.toast(t);
  box.innerHTML = `<p>${esc(t)}</p>${r.more.length ? `<p class="mut">¿No era esa? Cámbiala por otra:</p><div class="opts stack">${r.more.map(q => `<button data-id="${esc(q.id)}">${esc(q.title)}<small>${esc(q.by)}</small></button>`).join('')}</div>` : ''}`;
  box.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => { b.disabled = true; Live.act('music', 'swap', { s: r.s, id: b.dataset.id }).then(x => done({ ...x, more: [r.song, ...r.more].filter(q => q.id !== x.song.id) })).catch(e => { b.disabled = false; UI.toast(why(e)); }); }; });
}

new ResizeObserver(() => document.documentElement.style.setProperty('--rock', $('rock').offsetHeight + 'px')).observe($('rock'));   // the panels leave this much room, so they never cover the player
Live.on.music = () => { sync(); paint(); list(); };
setInterval(() => { sync(); paint(); }, 1000);
window.Rocola = { panel, hear, get hears() { return hears; }, get tv() { return up ? tv : null; }, get now() { return { loaded, state, paused, blocked, broken, fixes, lead }; } };
})();
