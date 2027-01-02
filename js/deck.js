// What the jukebox (rocola.js) and the television (tele.js) of the Salon share: YouTube's player kept at the second where the
// others are, the panel where people ask, and the notice. The relay decides what plays and since when (music.js).
(() => {
const $ = id => document.getElementById(id), G = Game, OK = 'lacarrera.aviso', esc = s => UI.esc(s), nm = id => Salon.nm(id);
const ready = () => !!Live.id && Live.id === G.me;
const TERMS = '<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">condiciones de YouTube</a>', icon = to => `<a href="https://www.youtube.com/${to}" target="_blank" rel="noopener"><img class="yt" src="assets/youtube.svg" width="26" height="18" alt="YouTube"></a>`;
const link = s => `<a href="https://www.youtube.com/watch?v=${esc(s.id)}" target="_blank" rel="noopener">${esc(s.title)}</a>`;
let agreed; try { agreed = localStorage.getItem(OK) === 'si'; } catch { agreed = false; }   // whether someone accepted the notice on this device

// ---------------------------------------------------------------- the player
const START = 1.5;   // what a video takes to load. The relay starts a new one that much later, and whoever arrives in the middle aims that far ahead
// A new player for every song, started inside an empty box that is out of sight (inside the visible page the adverts come back): that way YouTube puts no adverts before it (measured on Dec 28 2026:
// 0 of 38 songs, against nearly all of them when one player loads song after song). An iPhone may ask for a tap for every new
// player, so there one player is kept
const FRESH = !(/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
let api = null;
const script = () => api || (api = new Promise((ok, no) => {
  const late = setTimeout(() => no(new Error('tiempo')), 15e3), done = () => { clearTimeout(late); ok(window.YT); }; if (window.YT && window.YT.Player) return done();
  window.YT = undefined; window.onYouTubeIframeAPIReady = done; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => no(new Error('youtube')); document.head.append(s);   // with an old YT around, YouTube's script would do nothing the second time
}).catch(e => { api = null; throw e; }));
// id: the element it replaces; host: the box around it; hidden: the box stays empty while it plays; song: what should be playing here now, or null; paint: something changed; fail: this device cannot play it
function player({ id, host, hidden, song, paint, fail }) {
  // loaded: number of the song it has; paused: someone stopped it on this device; blocked: the browser waits for a tap, and taps: how many it got;
  // lead: how far ahead to aim when it has to jump, because every jump costs this device a moment;
  // ad: the last moment an advert was seen. YouTube does not say it: the song is 'not started' and yet its time moves
  let tv = null, up = false, born = 0, rest = 0, loaded = 0, state = -1, paused = false, blocked = false, taps = 0, broken = 0, again = 0, moved = 0, fixes = 0, lead = .5, vol = -1, clock = 0, ticks = 0, ad = -1e5, took = START;   // took: what the last new player needed to start
  const advert = () => state === -1 && performance.now() - ad < 3e3;
  const boot = v => { if (v || !hidden) host.classList.toggle('boot', v && FRESH); }, wait = () => { blocked = true; boot(false); paint(); };
  function drop() { try { tv.destroy(); } catch { /* it never got that far */ } tv = null; up = blocked = false; loaded = clock = ticks = 0; state = vol = -1; ad = -1e5; if (!$(id)) host.innerHTML = `<div id="${id}"></div>`; }
  function failed() { drop(); rest = performance.now() + 2e4; paint(); }
  function create() {
    const t = performance.now(); if (tv) { if (t - born > 25e3) failed(); return; } if (t < rest) return;
    const s = FRESH ? song() : null, gone = () => (Live.now() - s.at) / 1e3; if (FRESH && (!s || gone() * 1e3 > s.len - 1500)) return;
    const me = tv = {}; let mine; born = t; boot(true);
    script().then(YT => {
      if (tv !== me) return; const on = f => e => { if (tv === mine) f(e.data); }, vars = { autoplay: FRESH ? 0 : 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin }, o = { width: '100%', height: '100%', playerVars: vars };
      if (s) { o.videoId = s.id; const at = Math.round(gone() + took); if (at > 0) vars.start = at; born = performance.now(); }
      o.events = { onReady: on(() => { up = true; tv.getIframe().tabIndex = -1; if (s) { loaded = s.n; taps = fixes = 0; moved = performance.now(); } sync(); if (s && up && loaded === s.n && !paused) tv.playVideo(); }), onStateChange: on(change), onError: on(wrong), onAutoplayBlocked: on(wait) };
      mine = tv = new YT.Player(id, o);
    }).catch(() => { if (tv === me) failed(); });
  }
  function sync() {
    const s = song(); if (!s && loaded) { loaded = 0; state = -1; blocked = false; if (up) tv.stopVideo(); }
    if (!s || !agreed) return; if (!up) return create();
    const t = performance.now(), at = (Live.now() - s.at) / 1e3, v = Math.round(Sound.prefs.music * (Live.V.on ? .3 : 1)); if (v !== vol) tv.setVolume(vol = v);   // lower while they talk
    if (FRESH && loaded !== s.n) { drop(); create(); return paint(); }
    if (loaded !== s.n) {
      loaded = s.n; blocked = false; taps = fixes = 0; moved = t; state = -1; if (at * 1e3 < s.len - 1500) tv[paused ? 'cueVideoById' : 'loadVideoById']({ videoId: s.id, startSeconds: Math.max(0, at + START) }); return paint();
    }
    if (at * 1e3 > s.len) return;
    if (!paused && !blocked && (state === -1 || state === 5) && t - Math.max(moved, ad) > 6e3) { if (!FRESH || again === s.n) return wait(); again = s.n; drop(); create(); return paint(); }   // once more with another player. Then it waits for a tap, which not every browser says
    if (state !== 1 || t - moved < 5e3) return;
    const d = tv.getCurrentTime() - at; if (Math.abs(d) < (fixes < 3 ? 2 : 6)) return;   // from one home to another nobody notices two seconds, and everybody notices a jump. A slow phone stops chasing
    if (fixes && Math.abs(d) < 4) lead = Math.max(0, Math.min(3, lead - d)); fixes++; moved = t; tv.seekTo(at + lead, true);
  }
  function pulse() {   // once a second
    const now = up && loaded && tv.getCurrentTime() || 0; ticks = state === -1 && now > clock && now - clock < 3 ? ticks + 1 : 0; clock = now;   // it moves as a clock does. A jump is the player going to the second where the song starts
    if (ticks > 1) { ad = performance.now(); blocked = false; boot(false); }
  }
  function change(v) {
    if (!loaded) return; state = v; if (v === 1) { if (FRESH && !fixes && !taps && moved > born && performance.now() - ad > 6e4) took = Math.min(6, (performance.now() - born) / 1e3); born = Infinity; paused = blocked = false; taps = 0; boot(false); }
    if (v === 2) setTimeout(() => { if (state === 2 && loaded && !document.hidden) { paused = true; paint(); } }, 500);   // stopped by hand. A phone that turns its screen off stops it too, and that does not count
    paint();
  }
  function wrong(code) {
    const s = song(); if (!s || loaded !== s.n) return; if (code === 5 && again !== s.n) { again = s.n; loaded = 0; return; }   // the player itself tripped: once more
    broken = s.n; paint(); if (ready()) fail(s);
  }
  function resume() { const s = song(); paused = false; if (up && s && loaded === s.n) { moved = performance.now(); tv.seekTo(Math.max(0, (Live.now() - s.at) / 1e3 + lead), true); tv.playVideo(); } paint(); }   // where the others are, not where it was left
  document.addEventListener('visibilitychange', () => { if (!document.hidden && up && loaded && state === 2 && !paused) resume(); });
  addEventListener('pointerdown', () => { if (up && blocked) { taps++; resume(); } }, { capture: true });
  addEventListener('blur', () => setTimeout(() => { const f = up && tv.getIframe(); if (f && document.activeElement === f) { f.blur(); window.focus(); } }, 250));   // a tap on the video must not take the keyboard away from the character
  return { sync, pulse, resume, unpause() { paused = false; }, get tv() { return up ? tv : null; }, get resting() { return performance.now() < rest; }, get stuck() { return blocked && taps > 0 && performance.now() - moved > 2500; }, get now() { return { loaded, state, paused, blocked, broken, fixes, lead, ad: advert() }; } };
}

// ---------------------------------------------------------------- the box beside the map. The jukebox and the television take turns in it
let drawn = '', acts = {};
function draw(html, what) {
  acts = what; if (html === drawn) return; drawn = html; const box = $('tune'), had = box.contains(document.activeElement) && document.activeElement.dataset.r; box.innerHTML = html; if (had) { const b = box.querySelector(`[data-r="${had}"]`); if (b) b.focus(); }
}
$('tune').onclick = e => { const b = e.target.closest('[data-r]'); if (b && acts[b.dataset.r]) acts[b.dataset.r](); };
new ResizeObserver(() => document.documentElement.style.setProperty('--rock', $('rock').offsetHeight + 'px')).observe($('rock'));   // the panels leave this much room, so they never cover it

// ---------------------------------------------------------------- the notice
// YouTube asks for a privacy notice that is always at hand and accepted before the first use. Until then this device does not
// open its player and shows nothing that came from it
function agree() { agreed = true; try { localStorage.setItem(OK, 'si'); } catch { /* private mode */ } Rocola.refresh(); Tele.refresh(); }
function privacy(next) {
  UI.show('privacidad', 'Privacidad', `<p>La rocola y la tele usan los servicios de la API de YouTube. Al usarlas aceptas este aviso y las ${TERMS}. Lo que hace Google con los datos está en su <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">política de privacidad</a>.</p>${agreed ? '' : '<div class="row"><button class="btn main" id="qa">Aceptar</button></div>'}
  <h3>Qué recibe YouTube</h3><p>Lo que se busca en la rocola y en la tele, sin el nombre de quien lo busca. Cuando suena una canción o abres un video en tu dispositivo, YouTube también recibe tu dirección IP, puede guardar cookies y puede poner anuncios. La rocola usa su reproductor sin mostrar el video.</p>
  <h3>Qué guarda la estación</h3><p>Tu personaje, tus puntos, tu actividad en el juego, tus ideas, cuándo viste tus novedades por última vez y lo que pides en la rocola y en la tele, hasta que se reproduce. Las capturas y los PDF que adjuntas a tus puntos o a tu idea se guardan como los archivos de tu terminal. Las búsquedas se guardan sin tu nombre durante 29 días como máximo. En tu dispositivo quedan tus ajustes y tu conexión. La voz no se guarda. El chat de la estación guarda los últimos 60 mensajes y cada uno se borra a las 24 horas. Las sesiones de tu terminal se guardan hasta que las borres, y los archivos que te entrega tu agente duran 60 días como máximo. De lo que hablas con Ultron quedan unas notas cortas en el computador de Mauro, para que te recuerde. En el grupo, <b>!memoria</b> dice cuántas hay, <b>!memoria borrar ultron</b> las borra y <b>!memoria apagar</b> hace que no guarde más.</p>
  <h3>Quién lo ve</h3><p>Esta página es pública: cualquiera que la abra ve los personajes, los puntos, la actividad, el escenario, las partidas de ajedrez y lo que suena o se ve en la tele. La voz solo llega a los miembros conectados. El chat lo leen ellos y los miembros que se conecten mientras el mensaje siga guardado. También pueden leer las sesiones de las terminales. Tu agente trabaja con Claude, de Anthropic, o con Grok, de xAI, que reciben lo que le escribes. Cuando Ultron está en la voz, el computador del CEO convierte en texto lo que se dice y lo envía a Claude, de Anthropic, para poder responder. La estación no guarda ese texto. Si lo nombras en el chat desde el Salón, ese mensaje también va a Claude. GitHub publica la página y Cloudflare lleva la conexión en vivo y la voz, así que ambos reciben tu dirección IP.</p>
  <p>Para preguntar algo o pedir que se borre, escríbele al CEO en el grupo de WhatsApp.</p>`);
  if (!agreed) $('qa').onclick = () => { agree(); UI.close(); if (next) next(); };
}

// ---------------------------------------------------------------- asking
const WHY = { sitio: 'Ese enlace no sirve aquí. Pega uno de YouTube o escribe el nombre.', privada: 'No se puede abrir esa lista. Tiene que ser pública o no listada, y las mezclas automáticas de YouTube no sirven.', bloqueada: 'YouTube no deja reproducir ese video fuera de su sitio. Prueba con otra versión.', lleno: 'La fila está llena.', lista: 'Ya hay una lista puesta. La cambia quien la puso.', rol: 'Esa lista la quita quien la puso.', cupo: 'Hoy ya se usaron todas las búsquedas por nombre. Con un enlace de YouTube sí puedes.', youtube: 'YouTube no respondió. Intenta de nuevo.', rapido: 'Espera un segundo y vuelve a intentar.' };
// op: jukebox or television in the relay; kind, title: of the panel; state: what the relay says; need: votes to skip; T: its words; who: 'La pidió Ana'; top: lines above the form; more: under what plays; changed: repaint the box
function desk({ op, kind, title, state, need, T, who, top, more, changed }) {
  let busy = false, voted = 0; const el = id => (UI.kind === kind ? $(id) : null), why = e => T.why[e.message] || WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.';
  const skipText = (s, m) => (s.who === Live.id ? 'Saltar' : `Saltar (${m.skips} de ${need(m)})`), skipOff = (s, m) => (voted === s.n && m.skips ? 'disabled' : '');
  function skip() { const s = state() && state().on; if (!s) return; voted = s.n; Live.act(op, 'skip', { s: s.n }).catch(e => { voted = 0; UI.toast(why(e)); changed(); list(); }); }
  function open() {
    UI.show(kind, title, `<div id="qh"></div>${ready() ? `<form class="find" id="qf"><label class="f">${T.label}<input id="qq" maxlength="300" autocomplete="off" enterkeyhint="search" placeholder="${T.hint}"></label><button class="btn main" id="qb">Poner</button></form><div id="qr" role="status"></div>` : `<p>${T.guest}</p><div class="row"><button class="btn main" id="qc">Conectarme</button></div>`}<div id="ql"></div><p class="mut">${icon('')}${T.foot} Al usarla aceptas las ${TERMS} y el <button class="lnk" id="qp">aviso de privacidad</button>.</p>`);
    $('qp').onclick = () => privacy();
    if ($('qc')) $('qc').onclick = () => { if (Live.elsewhere) { Live.resume(); UI.close(); } else UI.join(); };
    if ($('qf')) { $('qf').onsubmit = e => { e.preventDefault(); const q = $('qq').value.trim(); if (q) ask(q); }; $('qq').focus(); }
    $('ql').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const k = b.dataset.q; if (k === 'skip') return skip(); if (T.acts && T.acts[k]) return T.acts[k](); b.disabled = true; Live.act(op, k, { s: b.dataset.s }).catch(x => { UI.toast(why(x)); list(); }); };
    list();
  }
  function list() {
    const box = el('ql'), m = state(); if (!box) return; top($('qh')); if (!m) { box.innerHTML = `<p>${T.offline}</p>`; return; }
    const s = m.on, L = m.list, none = '<span></span>', btn = (k, t, o = '') => (ready() ? `<button class="btn" data-q="${k}" ${o}>${t}</button>` : none), row = (q, n, b) => `<div class="rank"><span>${n}</span><span>${link(q)}<small>${esc(q.by)}. ${who(q)}</small></span>${b}</div>`;
    box.innerHTML = `${s ? `<h3>${m.held ? (Live.alien && Live.alien.on ? 'En pausa mientras haya un intruso' : 'En pausa mientras usan el escenario') : T.now}</h3>${row(s, '', btn('skip', skipText(s, m), skipOff(s, m)))}${more(m)}` : `<p>${T.none}</p>`}${m.queue.length ? `<h3>En la fila</h3>${m.queue.map((q, i) => row(q, `${i + 1}.`, q.who === Live.id ? btn('drop', 'Quitar', `data-s="${q.n}"`) : none)).join('')}` : ''}${L ? `<h3>Lista: ${esc(L.title)}</h3><div class="rank"><span></span><span>${T.left(L.left)}. Sigue ${esc(L.next[0])}.<small>La puso ${esc(nm(L.who))}. ${T.first}</small></span>${L.who === Live.id || !Live.isOn(L.who) ? btn('unlist', 'Quitar') : none}</div>` : ''}`;
  }
  async function ask(q, only) {
    if (busy) return; const set = v => { busy = v; const b = el('qb'); if (b) { b.disabled = v; b.textContent = v ? 'Buscando' : 'Poner'; } }, out = h => { const b = el('qr'); if (b) b.innerHTML = h; return b; };
    set(true); out('');
    try {
      const r = await Live.act(op, 'add', { q, only });
      if (r.both) { const b = out(`<p>${T.both[0]}</p><div class="row"><button class="btn main" data-only="song">${T.both[1]}</button><button class="btn" data-only="list">Toda la lista</button></div>`); if (b) b.querySelectorAll('[data-only]').forEach(k => { k.onclick = () => ask(q, k.dataset.only); }); return; }
      if (el('qq')) $('qq').value = ''; if (!r.list) return done(r);
      const t = `Lista puesta: ${r.list.title}, ${T.count(r.list.count)}.`; if (!out(`<p>${esc(t)}</p>`)) UI.toast(t);
    } catch (e) { if (!out(`<p>${esc(why(e))}</p>`)) UI.toast(why(e)); } finally { set(false); }
  }
  function done(r) {   // the first match goes in at once; the others stay at hand in case it was not that one
    const on = () => state() && state().on && state().on.n === r.s, t = `${on() ? T.now : 'Quedó en la fila'}: ${r.song.title}`, box = el('qr'); if (!box) return UI.toast(t);
    box.innerHTML = `<p>${esc(t)}</p>${r.more.length ? `<p class="mut">${T.other}</p><div class="opts stack">${r.more.map(q => `<button data-id="${esc(q.id)}">${esc(q.title)}<small>${esc(q.by)}</small></button>`).join('')}</div>` : ''}`;
    box.querySelectorAll('[data-id]').forEach(b => { b.onclick = () => { b.disabled = true; Live.act(op, 'swap', { s: r.s, id: b.dataset.id }).then(x => done({ ...x, more: [r.song, ...r.more].filter(q => q.id !== x.song.id) })).catch(e => { b.disabled = false; UI.toast(e.message === 'fase' && on() ? T.why.tarde : why(e)); }); }; });
  }
  return { open, list, skip, skipText, skipOff, why };
}
window.Deck = { player, desk, draw, privacy, agree, ready, esc, nm, icon, link, TERMS, get agreed() { return agreed; } };
})();
