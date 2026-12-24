// The jukebox of the Salon. Anyone connected asks for a song by its name or with a YouTube link, and everybody hears it at
// the same second. The relay decides what plays and since when (music.js); this file shows it, plays it and keeps it in time.
// The sound comes from YouTube's own player, whose rules are: always in sight, at least 200 by 200 pixels, nothing on top.
(() => {
const $ = id => document.getElementById(id), G = Game, KEY = 'lacarrera.rocola', OK = 'lacarrera.aviso', esc = s => UI.esc(s), nm = id => Salon.nm(id);
const ready = () => !!Live.id && Live.id === G.me, crew = () => Live.people.size + (Live.id ? 1 : 0);
const WHY = { nada: 'No encontré esa canción. Prueba con el nombre y el artista.', sitio: 'Ese enlace no sirve aquí. Pega uno de YouTube o escribe el nombre.', privada: 'No se puede abrir esa lista. Tiene que ser pública o no listada, y las mezclas automáticas de YouTube no sirven.', vacia: 'Esa lista no tiene canciones que se puedan poner aquí.', bloqueada: 'YouTube no deja reproducir esa fuera de su sitio. Prueba con otra versión.', larga: 'Dura más de 15 minutos. Busca una versión más corta.',
  repetida: 'Esa canción ya está sonando o en la fila.', tope: 'Ya tienes 5 canciones en la fila. Espera a que suene una.', lleno: 'La fila está llena.', lista: 'Ya hay una lista puesta. La cambia quien la puso.', rol: 'Esa lista la quita quien la puso.', fase: 'Esa canción ya cambió.', tarde: 'Ya lleva más de un minuto y no se puede cambiar. Pide la otra y luego salta esta.', cupo: 'Hoy ya se usaron todas las búsquedas por nombre. Con un enlace de YouTube sí puedes.', llave: 'La rocola todavía no está activada.', youtube: 'YouTube no respondió. Intenta de nuevo.', rapido: 'Espera un segundo y vuelve a intentar.', salon: 'Acércate a la rocola para poner música.' };
const why = e => WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.';
const TERMS = '<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">condiciones de YouTube</a>', icon = to => `<a href="https://www.youtube.com/${to}" target="_blank" rel="noopener"><img class="yt" src="assets/youtube.svg" width="26" height="18" alt="YouTube"></a>`;   // YouTube asks for both: its terms and its icon, next to what comes from it
const link = s => `<a href="https://www.youtube.com/watch?v=${esc(s.id)}" target="_blank" rel="noopener">${esc(s.title)}</a>`, from = s => `${s.list ? 'De la lista de' : 'La pidió'} ${esc(nm(s.who))}`;
let hears; try { hears = localStorage.getItem(KEY) !== 'no'; } catch { hears = true; }   // whether this device wants the music
let agreed; try { agreed = localStorage.getItem(OK) === 'si'; } catch { agreed = false; }   // whether someone accepted the notice on this device

// ---------------------------------------------------------------- the player
// loaded: number of the song it has; paused: someone stopped it on this device; blocked: the browser waits for a tap;
// lead: how far ahead to aim when it has to jump, because every jump costs this device a moment;
// ad: the last moment an advert was seen. YouTube does not say it: the song is 'not started' and yet its time moves
let tv = null, up = false, born = 0, rest = 0, loaded = 0, state = -1, paused = false, blocked = false, broken = 0, again = 0, moved = 0, fixes = 0, lead = .5, vol = -1, clock = 0, ticks = 0, ad = -1e5;
const START = 1.5;   // what a video takes to load. The relay starts a new song that much later, and whoever arrives in the middle aims that far ahead
const advert = () => state === -1 && performance.now() - ad < 3e3;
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
  const s = hears && Sound.prefs.on ? song() : null, box = $('rock'); G.show.juke = !!song(); Sound.aside(!!s && agreed); box.classList.toggle('ask', !agreed);
  if (!s && loaded) { loaded = 0; if (up) tv.stopVideo(); }
  if (box.hidden === !!s) { box.hidden = !s; box.parentNode.classList.toggle('music', !!s); }
  if (!s || !agreed) return; if (!up) return create();
  const t = performance.now(), at = (Live.now() - s.at) / 1e3, v = Math.round(Sound.prefs.music * (Live.V.on ? .3 : 1)); if (v !== vol) tv.setVolume(vol = v);   // lower while they talk
  if (loaded !== s.n) {
    loaded = s.n; blocked = false; fixes = 0; moved = t; state = -1; if (at * 1e3 < s.len - 1500) tv[paused ? 'cueVideoById' : 'loadVideoById']({ videoId: s.id, startSeconds: Math.max(0, at + START) }); return paint();
  }
  if (at * 1e3 > s.len) return;
  if (!paused && !blocked && (state === -1 || state === 5) && t - Math.max(moved, ad) > 6e3) { blocked = true; return paint(); }   // not every browser says that it is waiting for a tap
  if (state !== 1 || t - moved < 5e3) return;
  const d = tv.getCurrentTime() - at; if (Math.abs(d) < (fixes < 3 ? 2 : 6)) return;   // from one home to another nobody notices two seconds, and everybody notices a jump. A slow phone stops chasing
  if (fixes && Math.abs(d) < 4) lead = Math.max(0, Math.min(3, lead - d)); fixes++; moved = t; tv.seekTo(at + lead, true);
}
function pulse() {   // once a second
  const now = up && loaded && tv.getCurrentTime() || 0; ticks = state === -1 && now !== clock ? ticks + 1 : 0; clock = now;
  if (ticks > 1) { ad = performance.now(); blocked = false; }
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
  const note = performance.now() < rest ? 'No se pudo abrir YouTube en este dispositivo. Se reintenta solo.' : broken === s.n ? 'YouTube no deja oírla en este dispositivo.' : blocked ? 'Toca el video para oírla.' : advert() ? 'Anuncio de YouTube. Sáltalo si te deja.' : paused ? 'En pausa en este dispositivo.' : from(s);
  const html = !agreed ? `<p>${esc(nm(s.who))} puso música en la rocola.</p><small>Suena con YouTube. Si la oyes, aceptas las ${TERMS} y el <button class="lnk" data-r="notice">aviso de privacidad</button>.</small><div class="row"><button class="btn main" data-r="yes">Oírla</button><button class="btn" data-r="off">Ahora no</button></div>`
    : `<p>${link(s)}</p><small>${icon('watch?v=' + esc(s.id))}${note}</small><div class="row">${tele ? '<button class="btn main" data-r="tele">Dejar la tele</button>' : ''}${paused ? '<button class="btn main" data-r="play">Seguir oyendo</button>' : ''}<button class="btn" data-r="ask">Pedir otra</button>${ready() && !(tele && paused) ? `<button class="btn" data-r="skip" ${skipOff(s, m)}>${skipText(s, m)}</button>` : ''}${tele ? '' : '<button class="btn" data-r="off" title="Dejar de oír la rocola en este dispositivo">Cerrar</button>'}</div>`;
  if (html === drawn) return; drawn = html; const had = box.contains(document.activeElement) && document.activeElement.dataset.r; box.innerHTML = html; if (had) { const b = box.querySelector(`[data-r="${had}"]`); if (b) b.focus(); }
}
function skip() { const s = Live.music && Live.music.on; if (!s) return; voted = s.n; Live.act('music', 'skip', { s: s.n }).catch(e => { voted = 0; UI.toast(why(e)); paint(); list(); }); }
$('tune').onclick = e => { const b = e.target.closest('[data-r]'); if (b) ({ play: resume, ask: panel, skip, tele: () => watch(false), yes: agree, notice: () => privacy(), off: () => { hear(false); UI.toast('Apagaste la rocola en este dispositivo.', ['Volver a oírla', () => hear(true)]); } })[b.dataset.r](); };

// ---------------------------------------------------------------- the television of the Salon
// Whoever comes up to it sees the video on its screen. The player stays where it is in the page, because moving it would load it
// again: it is only placed over the screen drawn on the map. When something would cover it, it goes back beside the map meanwhile
const app = document.querySelector('.app'), box = document.querySelector('.tv'), OVER = '.hud,.voice.in:not(.low),.low>*,.social .tray.open', dots = () => Math.min(3, devicePixelRatio || 1); let tele = false, placed = '', following = false;
function spot() {   // the biggest place for the picture with nothing on top of it, in pixels of the canvas
  const q = World.TELE, s = $('st').getBoundingClientRect(), d = dots(), over = [...document.querySelectorAll(OVER)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [r.left - s.left, r.top - s.top, r.right - s.left, r.bottom - s.top]);
  const low = Math.min(s.height, ...over.filter(r => r[1] > s.height / 2).map(r => r[1])), least = Math.ceil(200 / q.h * d), most = Math.floor(Math.min((s.width - 12) / q.w, low / 98) * d);   // 98: from the picture to the name under whoever stands in front
  for (let z = Math.max(least, most); z >= least; z--) {
    const w = q.w * z / d, h = q.h * z / d; if (w > s.width - 8) continue;
    for (const y of [10, 4, ...over.map(r => r[3] + 6)]) for (const x of [(s.width - w) / 2, 6, s.width - w - 6]) if (y + h <= s.height - 4 && over.every(r => r[2] <= x || x + w <= r[0] || r[3] <= y || y + h <= r[1])) return { z, x: Math.round(x * d), y: Math.round(y * d) };
  }
  return null;
}
function place() { let q = spot(); if (!q && !app.classList.contains('tight')) { app.classList.add('tight'); q = spot(); } return q; }   // no room: the song takes one line, and writing and asking step aside
function put(q) {
  const T = World.TELE, s = $('st').getBoundingClientRect(), d = dots(), css = q ? `position:fixed;left:${s.left + q.x / d}px;top:${s.top + q.y / d}px;width:${T.w * q.z / d}px;height:${T.h * q.z / d}px` : ''; if (css === placed) return;
  placed = css; box.style.cssText = css; const r = document.documentElement.style; if (q) r.setProperty('--tele', `${Math.round(s.top + (q.y + T.h * q.z) / d + 8)}px`); else r.removeProperty('--tele');   // the notices go below the picture
}
function watch(v) {
  if (v && !song()) return; if (v && !agreed) return privacy(() => watch(true)); if (v && !Sound.prefs.on) return UI.toast('El sonido está apagado en este dispositivo.', ['Encender el sonido', () => { Sound.set('on', true); UI.mute(); watch(true); }]);
  if (v && !hears) hear(true); if (v === tele) return; tele = v; app.classList.remove('tight'); app.classList.toggle('tele', v); paint(); if (!v) { G.watch(null); return put(null); }
  placed = null; box.style.position = 'fixed'; const q = place(); put(q);   // measured without the room it takes beside the map
  if (!q) { watch(false); return UI.toast('En esta pantalla no cabe la tele. El video se ve junto al mapa.'); }
  G.watch(q); if (!following) { following = true; requestAnimationFrame(follow); }
}
function follow() {
  if (!tele) { following = false; return; } requestAnimationFrame(follow); if ($('rock').hidden) return watch(false);
  if (document.querySelector('dialog[open],.crewbox.show,.sidebox.show')) return put(null);
  if (!placed) box.style.position = 'fixed'; const q = place(); if (!q) { placed = null; return watch(false); } G.watch(q); put(q);
}
G.on.tele = v => { if (!v) watch(false); };

// ---------------------------------------------------------------- the notice
// YouTube asks for a privacy notice that is always at hand and accepted before the first use. Until then this device does not
// open its player and shows nothing that came from it
function agree() { agreed = true; try { localStorage.setItem(OK, 'si'); } catch { /* private mode */ } sync(); paint(); }
function privacy(next) {
  UI.show('privacidad', 'Privacidad', `<p>La rocola usa los servicios de la API de YouTube. Al usarla aceptas este aviso y las ${TERMS}. Lo que hace Google con los datos está en su <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">política de privacidad</a>.</p>${agreed ? '' : '<div class="row"><button class="btn main" id="qa">Aceptar</button></div>'}
  <h3>Qué recibe YouTube</h3><p>Lo que se busca en la rocola, sin el nombre de quien lo busca. Cuando el video se abre en tu dispositivo, YouTube también recibe tu dirección IP, puede guardar cookies y puede mostrar anuncios.</p>
  <h3>Qué guarda la estación</h3><p>Tu personaje, tus puntos, tu actividad en el juego, tus ideas y las canciones que pides, hasta que suenan. Las búsquedas se guardan sin tu nombre durante 29 días como máximo. En tu dispositivo quedan tus ajustes y tu conexión. Lo que escribes en esta página y la voz no se guardan.</p>
  <h3>Quién lo ve</h3><p>Esta página es pública: cualquiera que la abra ve los personajes, los puntos, la actividad, el escenario y lo que suena. Lo que se escribe aquí y la voz solo llegan a quienes están conectados. GitHub publica la página y Cloudflare lleva la conexión en vivo y la voz, así que ambos reciben tu dirección IP.</p>
  <p>Para preguntar algo o pedir que se borre, escríbele al CEO en el grupo de WhatsApp.</p>`);
  if (!agreed) $('qa').onclick = () => { agree(); UI.close(); if (next) next(); };
}

// ---------------------------------------------------------------- asking for music
let busy = false;
function panel() {
  if (Live.online && !Live.music) return UI.route('sonido');   // the relay has no key yet
  if (!agreed) return privacy(panel);
  if (ready() && G.room !== 'salon') { UI.close(); return G.useItem('rocola'); }   // the character walks there, and the panel opens on arrival
  UI.show('rocola', 'Rocola', `<div id="qh"></div>${ready() ? '<form class="find" id="qf"><label class="f">Canción o enlace de YouTube<input id="qq" maxlength="300" autocomplete="off" enterkeyhint="search" placeholder="Karol G Provenza"></label><button class="btn main" id="qb">Poner</button></form><div id="qr" role="status"></div>' : '<p>Para poner música tienes que estar conectado.</p><div class="row"><button class="btn main" id="qc">Conectarme</button></div>'}<div id="ql"></div><p class="mut">${icon('')}Con el enlace de una lista de YouTube, sus canciones suenan una tras otra. Al usar la rocola aceptas las ${TERMS} y el <button class="lnk" id="qp">aviso de privacidad</button>.</p>`);
  $('qp').onclick = () => privacy();
  if ($('qc')) $('qc').onclick = () => { if (Live.elsewhere) { Live.resume(); UI.close(); } else UI.join(); };
  if ($('qf')) { $('qf').onsubmit = e => { e.preventDefault(); const q = $('qq').value.trim(); if (q) ask(q); }; $('qq').focus(); }
  $('ql').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; if (b.dataset.q === 'skip') return skip(); if (b.dataset.q === 'tele') { UI.close(); return ready() ? G.useItem('tele') : watch(true); } b.disabled = true; Live.act('music', b.dataset.q, { s: b.dataset.s }).catch(x => { UI.toast(why(x)); list(); }); };
  list();
}
function notice() {   // the person may be asking for music that this device will not play
  const b = $('qh'), t = !Sound.prefs.on ? ['El sonido está apagado en este dispositivo.', 'Encender el sonido'] : !hears ? ['Apagaste la rocola en este dispositivo.', 'Volver a oírla'] : null; b.hidden = !t; b.innerHTML = t ? `<p>${t[0]}</p><div class="row"><button class="btn" id="qo">${t[1]}</button></div>` : '';
  if (t) $('qo').onclick = () => { Sound.set('on', true); UI.mute(); hear(true); };
}
function list() {
  const box = $('ql'), m = Live.music; if (!box) return; notice(); if (!m) { box.innerHTML = '<p>La rocola necesita la conexión en vivo y ahora no la hay. Se reintenta sola.</p>'; return; }
  const s = m.on, L = m.list, none = '<span></span>', btn = (k, t, o = '') => (ready() ? `<button class="btn" data-q="${k}" ${o}>${t}</button>` : none), row = (q, n, b) => `<div class="rank"><span>${n}</span><span>${link(q)}<small>${esc(q.by)}. ${from(q)}</small></span>${b}</div>`;
  box.innerHTML = `${s ? `<h3>${m.held ? (Live.alien && Live.alien.on ? 'En pausa mientras haya un intruso' : 'En pausa mientras usan el escenario') : 'Suena ahora'}</h3>${row(s, '', btn('skip', skipText(s, m), skipOff(s, m)))}${m.held || tele ? '' : '<div class="row"><button class="btn" data-q="tele">Ver el video en la tele</button></div>'}` : '<p>No suena nada. La primera canción empieza de inmediato.</p>'}${m.queue.length ? `<h3>En la fila</h3>${m.queue.map((q, i) => row(q, `${i + 1}.`, q.who === Live.id ? btn('drop', 'Quitar', `data-s="${q.n}"`) : none)).join('')}` : ''}${L ? `<h3>Lista: ${esc(L.title)}</h3><div class="rank"><span></span><span>${L.left === 1 ? 'Queda 1 canción' : `Quedan ${L.left} canciones`}. Sigue ${esc(L.next[0])}.<small>La puso ${esc(nm(L.who))}. Lo que se pida suelto suena antes.</small></span>${L.who === Live.id || !Live.isOn(L.who) ? btn('unlist', 'Quitar') : none}</div>` : ''}`;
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
  box.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => { b.disabled = true; Live.act('music', 'swap', { s: r.s, id: b.dataset.id }).then(x => done({ ...x, more: [r.song, ...r.more].filter(q => q.id !== x.song.id) })).catch(e => { b.disabled = false; UI.toast(e.message === 'fase' && Live.music && Live.music.on && Live.music.on.n === r.s ? WHY.tarde : why(e)); }); }; });
}

new ResizeObserver(() => document.documentElement.style.setProperty('--rock', $('rock').offsetHeight + 'px')).observe($('rock'));   // the panels leave this much room, so they never cover the player
Live.on.music = () => { sync(); paint(); list(); };
setInterval(() => { pulse(); sync(); paint(); }, 1000);
window.Rocola = { panel, hear, privacy: () => privacy(), tele: () => watch(!tele), get agreed() { return agreed; }, get hears() { return hears; }, get tv() { return up ? tv : null; }, get now() { return { loaded, state, paused, blocked, broken, fixes, lead, tele, ad: advert() }; } };
})();
