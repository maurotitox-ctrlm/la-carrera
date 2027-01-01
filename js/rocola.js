// The jukebox of the Salon. Anyone connected asks for a song by its name or with a YouTube link, and everybody hears it at the same
// second, in any room. Only the sound: YouTube's player works out of sight, and comes out just while this device needs a tap on it
// or there is an advert to skip. Mauro knows that YouTube does not allow hiding it and may cut the key; the television uses the same one.
(() => {
const $ = id => document.getElementById(id), G = Game, KEY = 'lacarrera.rocola', { ready, esc, nm } = Deck, host = $('djbox'), rock = $('rock');
const crew = () => Live.people.size + (Live.id ? 1 : 0), from = s => `${s.list ? 'De la lista de' : 'La pidió'} ${esc(nm(s.who))}`, watching = () => !!window.Tele && Tele.on;
let hears; try { hears = localStorage.getItem(KEY) !== 'no'; } catch { hears = true; }   // whether this device wants the music
let peek = false;   // the video is out for a moment
const need = () => Math.floor(crew() / 2) + 1, art = d => `<svg viewBox="0 0 10 10" width="20" height="20" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="${d}"/></svg>`;
const ICON = { ask: art('M4 1h2v3h3v2H6v3H4V6H1V4h3z'), skip: art('M1 1h1v8H1zM2 2h1v6H2zM3 3h1v4H3zM4 4h1v2H4zM5 1h1v8H5zM6 2h1v6H6zM7 3h1v4H7zM8 4h1v2H8zM9 1h1v8H9z'), off: art('M1 1h2v1h1v1h2V2h1V1h2v2H8v1H7v2h1v1h1v2H7V8H6V7H4v1H3v1H1V7h1V6h1V4H2V3H1z') };
const slim = v => { rock.classList.toggle('slim', v); rock.parentNode.classList.toggle('slim', v); };   // one line, while nothing is needed from this person
const playing = () => { const m = Live.music; return m && m.on && m.on.at ? m.on : null; }, song = () => (hears && Sound.prefs.on && !watching() ? playing() : null);
const P = Deck.player({ id: 'dj', host, hidden: true, song, paint: () => paint(), fail: s => { UI.toast(`YouTube no deja oír «${s.title}» en este dispositivo. Pide otra versión.`); Live.act('music', 'fail', { s: s.n }).catch(() => {}); } });

const T = { label: 'Canción o enlace de YouTube', hint: 'Nirvana Come As You Are', guest: 'Para poner música tienes que estar conectado.', foot: 'Con el enlace de una lista de YouTube, sus canciones suenan una tras otra.', offline: 'La rocola necesita la conexión en vivo y ahora no la hay. Se reintenta sola.', now: 'Suena ahora', none: 'No suena nada. La primera canción empieza de inmediato.',
  left: n => (n === 1 ? 'Queda 1 canción' : `Quedan ${n} canciones`), count: n => (n === 1 ? '1 canción' : `${n} canciones`), first: 'Lo que se pida suelto suena antes.', both: ['Ese enlace abre una canción dentro de una lista. ¿Qué pongo?', 'Solo la canción'], other: '¿No era esa? Cámbiala por otra:',
  why: { nada: 'No encontré esa canción. Prueba con el nombre y el artista.', vacia: 'Esa lista no tiene canciones que se puedan poner aquí.', larga: 'Dura más de 15 minutos. Busca una versión más corta.', repetida: 'Esa canción ya está sonando o en la fila.', tope: 'Ya tienes 5 canciones en la fila. Espera a que suene una.', fase: 'Esa canción ya cambió.', tarde: 'Ya lleva más de un minuto y no se puede cambiar. Pide la otra y luego salta esta.', llave: 'La rocola todavía no está activada.', salon: 'Acércate a la rocola para poner música.' } };
const D = Deck.desk({ op: 'music', kind: 'rocola', title: 'Rocola', state: () => Live.music, need, T, who: from, changed: () => paint(), top: notice, more: () => '' });

function sync() {
  const s = song(), on = !!s || watching(); G.show.juke = !!playing(); Sound.aside(watching() || (!!s && Deck.agreed)); rock.classList.toggle('ask', !Deck.agreed && !watching());
  if (rock.hidden === on) { rock.hidden = !on; rock.parentNode.classList.toggle('music', on); }
  P.sync();
}
function show(v) { if (v === peek) return; peek = v; rock.classList.toggle('peek', v); host.setAttribute('aria-hidden', String(!v)); }
function paint() {
  const s = song(), m = Live.music, n = P.now; show(peek && !!s && (n.ad || n.blocked)); if (!s) return slim(false); $('disc').classList.toggle('still', n.state !== 1);
  if (!Deck.agreed) slim(false); if (!Deck.agreed) return Deck.draw(`<p>${esc(nm(s.who))} puso música en la rocola.</p><small>Suena con YouTube. Si la oyes, aceptas las ${Deck.TERMS} y el <button class="lnk" data-r="notice">aviso de privacidad</button>.</small><div class="row"><button class="btn main" data-r="yes">Oírla</button><button class="btn" data-r="off">Ahora no</button></div>`, { notice: () => Deck.privacy(), yes: Deck.agree, off });
  const note = P.resting ? 'No se pudo abrir YouTube en este dispositivo. Se reintenta solo.' : n.broken === s.n ? 'YouTube no deja oírla en este dispositivo.' : n.blocked ? (peek ? 'Toca el video para oírla.' : P.stuck ? 'Este navegador pide tocar el video para empezar.' : 'Toca la pantalla para oírla.') : n.ad ? (peek ? 'Sáltalo si te deja.' : 'Anuncio de YouTube.') : n.paused ? 'En pausa en este dispositivo.' : from(s);
  const out = peek ? '' : n.ad ? '<button class="btn main" data-r="peek">Ver para saltarlo</button>' : n.blocked && P.stuck ? '<button class="btn main" data-r="peek">Mostrar el video</button>' : '';
  const plain = !out && !n.paused && note === from(s), key = (k, text, more = '') => `<button class="btn" data-r="${k}" title="${text}" ${more}>${ICON[k]}<span class="vh">${text}</span></button>`; slim(plain);
  if (plain) return Deck.draw(`<div class="song"><p>${Deck.link(s)}</p><small>${Deck.icon('watch?v=' + esc(s.id))}${note}</small></div><div class="row">${key('ask', 'Pedir otra')}${ready() ? key('skip', D.skipText(s, m), `${s.who === Live.id ? '' : `data-n="${m.skips}/${need()}"`} ${D.skipOff(s, m)}`) : ''}${key('off', 'Cerrar')}</div>`, { ask: panel, skip: D.skip, off });
  Deck.draw(`<p>${Deck.link(s)}</p><small>${Deck.icon('watch?v=' + esc(s.id))}${note}</small><div class="row">${out}${n.paused ? '<button class="btn main" data-r="play">Seguir oyendo</button>' : ''}<button class="btn" data-r="ask">Pedir otra</button>${ready() ? `<button class="btn" data-r="skip" ${D.skipOff(s, m)}>${D.skipText(s, m)}</button>` : ''}<button class="btn" data-r="off" title="Dejar de oír la rocola en este dispositivo">Cerrar</button></div>`, { peek: () => { show(true); paint(); }, play: P.resume, ask: panel, skip: D.skip, off });
}
function hear(v) { hears = v; if (v) P.unpause(); try { v ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'no'); } catch { /* private mode */ } refresh(); }
function off() { hear(false); UI.toast('Apagaste la rocola en este dispositivo.', ['Volver a oírla', () => hear(true)]); }
function refresh() { sync(); paint(); D.list(); }

function panel() {
  if (Live.online && !Live.music) return UI.route('sonido');   // the relay has no key yet
  if (!Deck.agreed) return Deck.privacy(panel);
  if (ready() && G.room !== 'salon') { UI.close(); return G.useItem('rocola'); }   // the character walks there, and the panel opens on arrival
  D.open();
}
// why this device would stay silent while the jukebox plays, and how it is mended
const deaf = () => (!Sound.prefs.on ? ['El sonido está apagado en este dispositivo.', 'Encender el sonido'] : !hears ? ['Apagaste la rocola en este dispositivo.', 'Volver a oírla'] : watching() ? ['Mientras ves la tele no oyes la rocola.', 'Dejar la tele'] : !Sound.prefs.music ? ['El volumen de la música está en cero en este dispositivo.', 'Subirlo'] : null);
function mend() { if (Sound.prefs.on && hears && watching()) return Tele.watch(false); Sound.set('on', true); if (!Sound.prefs.music) Sound.set('music', 45); UI.mute(); hear(true); }
function notice(b) {   // the person may be asking for music that this device will not play
  const t = deaf(); b.hidden = !t; b.innerHTML = t ? `<p>${t[0]}</p><div class="row"><button class="btn" id="qo">${t[1]}</button></div>` : '';
  if (t) $('qo').onclick = mend;
}
Live.on.music = refresh;
Live.on.juke = (k, x) => {   // what became of a song this person asked Ultron for
  const t = deaf(), song = `«${x}»`; if (k === 'busca') return UI.toast(`Ultron busca ${song} para la rocola.`);
  if (k === 'no') return UI.toast(`Ultron no pudo poner la canción. ${D.why({ message: x })}`);
  if (k === 'fila') return UI.toast(`${song} quedó en la fila de la rocola.`);
  if (t) return UI.toast(`Suena ${song}, pero aquí no la oyes. ${t[0]}`, [t[1], mend]);
  UI.toast(Deck.agreed ? `Suena ${song}. La pidió Ultron.` : `Suena ${song}. Toca «Oírla» para escucharla en este dispositivo.`);
};
setInterval(() => { P.pulse(); sync(); paint(); }, 1000);
window.Rocola = { panel, hear, refresh, privacy: () => Deck.privacy(), get agreed() { return Deck.agreed; }, get hears() { return hears; }, get tv() { return P.tv; }, get now() { return { ...P.now, peek }; } };
})();
