// Games inside the Salon: Rompeolas, the arcade machine (one button, shared records), and cuatro en línea at the table,
// where the relay checks every move and whoever is around can watch.
(() => {
const $ = id => document.getElementById(id), G = Game, esc = s => UI.esc(s), ready = () => Live.id && Live.id === G.me, nm = id => Salon.nm(id);

// ---------------------------------------------------------------- Rompeolas: ride ahead of the wave and jump what floats
const W = 320, H = 180, PX = 70;
let R = null, raf = 0, best = 0; try { best = +localStorage.getItem('lacarrera.rompeolas') || 0; } catch { /* private mode */ }
const sea = (x, t) => 134 + 6 * Math.sin(x / 47) + 3 * Math.sin(x / 21 + t / 900), KINDS = { caja: [16, 13, 0], doble: [31, 13, 0], mastil: [8, 25, 0], dron: [17, 9, 40] };   // width, height, height over the water
const STARS = Array.from({ length: 46 }, (_, i) => { const q = k => { const s = Math.sin((i + 1) * k) * 43758.5; return s - Math.floor(s); }; return [q(12.98) * 320, q(78.23) * 88, q(37.7) < .8 ? '#3c4c5c' : '#ffd9a3']; });
const begin = () => ({ t: 0, x: 0, v: 104, h: 0, vy: 0, up: false, air: false, obs: [], chips: [], bits: [], next: 250, n: 0, got: 0, over: 0, seed: Math.random() * 1e3 });
function spawn(r) {
  const s = r.t / 1e3, L = ['caja', 'caja', ...(s > 8 ? ['mastil'] : []), ...(s > 16 ? ['dron', 'doble'] : []), ...(s > 40 ? ['doble', 'mastil', 'dron'] : [])], k = L[Math.random() * L.length | 0], x = r.x + W + 30; r.obs.push({ k, x });
  if (Math.random() < .62) for (let i = 0; i < 3; i++) r.chips.push({ x: x + (i - 1) * 24 + KINDS[k][0] / 2, h: k === 'dron' ? 12 : 44 + (i === 1 ? 9 : 0) }); r.next = r.x + r.v * (Math.max(.86, 1.4 - s / 130) + Math.random() * Math.max(.45, .95 - s / 160));
}
function advance(r, dt) {   // dt in seconds
  r.t += dt * 1e3; r.v = Math.min(228, 104 + r.t / 1e3 * 1.45); r.x += r.v * dt; if (r.x + W > r.next + W) spawn(r); r.n += r.v * dt / 12;
  if (r.air) { r.vy -= (r.up && r.vy > 0 ? 430 : 900) * dt; r.h += r.vy * dt; if (r.h <= 0) { r.h = 0; r.air = false; splash(r, 6); } }
  const me = r.x + PX; for (const o of r.obs) { const [w, h, a] = KINDS[o.k]; if (me + 4 > o.x + 2 && me - 6 < o.x + w - 2 && r.h < a + h - 3 && r.h + 27 > a + 2) return end(r); }
  r.chips = r.chips.filter(c => { if (Math.abs(c.x - me) < 11 && c.h > r.h - 4 && c.h < r.h + 34) { r.got++; r.n += 10; Sound.fx('chip'); return false; } return c.x > r.x - 20; }); r.obs = r.obs.filter(o => o.x > r.x - 40);
}
function splash(r, n) { for (let i = 0; i < n; i++) r.bits.push({ x: r.x + PX - 4 + Math.random() * 10, y: sea(r.x + PX, r.t) - r.h, vx: -40 + Math.random() * 90, vy: -30 - Math.random() * 90, t: .5 + Math.random() * .4 }); }
function end(r) { r.over = performance.now(); r.n = Math.floor(r.n); splash(r, 26); Sound.fx('crash'); const old = best; best = Math.max(best, r.n); try { localStorage.setItem('lacarrera.rompeolas', best); } catch { /* private mode */ } result(r.n, r.n > old, null); if (r.live) Live.act('arcade', 'end', { pts: r.n }).then(q => { if (R === r) result(r.n, q.record, q.best); }).catch(() => {}); }
function result(n, record, top) { const o = $('ro'); if (!o) return; o.hidden = false; o.innerHTML = `<p class="big">${n} puntos</p><p>${record ? 'Es tu mejor marca.' : `Tu mejor marca es ${top || best}.`}</p><button class="btn main" id="rs">Jugar otra vez</button>`; $('rs').onclick = start; setTimeout(() => { if ($('rs')) $('rs').focus(); }, 350); }
function start() { R = begin(); R.live = ready() && G.room === 'salon' && Live.online; if (R.live) Live.act('arcade', 'start').catch(() => { if (R) R.live = false; }); $('ro').hidden = true; $('rc').focus(); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
let last = 0;
function loop(t) { if (!$('rc')) { R = null; return; } const dt = Math.min(.04, (t - last) / 1e3); last = t; if (R && !R.over) advance(R, dt); if (R) { for (const b of R.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 320 * dt; b.t -= dt; } R.bits = R.bits.filter(b => b.t > 0); } paint(t); if (R && (!R.over || R.bits.length)) raf = requestAnimationFrame(loop); }
function paint(t) {
  const c = $('rc').getContext('2d'), r = R || { x: 0, t: 0, h: 0, obs: [], chips: [], bits: [], n: 0, v: 0 }, p = (x, y, w, h, q) => { c.fillStyle = q; c.fillRect(Math.round(x), Math.round(y), w, h); };
  p(0, 0, W, H, '#04070d'); p(0, 60, W, 50, '#07131c'); p(0, 92, W, 40, '#0a2029'); for (const [sx, sy, sc] of STARS) p(((sx - r.x * .04) % W + W) % W, sy, 1, 1, sc);
  for (let i = 0; i < 5; i++) { const x = ((i * 90 - r.x * .18) % 450 + 450) % 450 - 60; p(x, 104 - i % 3 * 5, 26, 30, '#0b1a22'); p(x + 5, 98 - i % 3 * 5, 9, 8, '#0b1a22'); p(x + 8, 110, 2, 2, '#7a5418'); p(x + 16, 116, 2, 2, '#7a5418'); }   // stations that did not make it
  for (let x = 0; x < W; x += 2) p(x, 122 + 4 * Math.sin((x + r.x * .5) / 31), 2, 60, '#0c3b49');
  for (let x = 0; x < 54; x += 2) { const y = 26 + (x / 54) ** 1.7 * 104 + Math.sin(x / 5 + t / 160) * 2; p(x, y, 2, H, x % 6 ? '#0e5f74' : '#0b4f61'); p(x, y, 2, 2, '#bdf6ff'); if (x % 8 === 0) p(x, y + 14 + (t / 9 + x * 7) % 70, 1, 4, '#39c6df'); }   // the tsunami, right behind
  for (const o of r.obs) { const [w, h, a] = KINDS[o.k], x = o.x - r.x, y = sea(o.x + w / 2, r.t) - a - h; if (o.k === 'dron') { p(x + 3, y + 2, w - 6, 6, '#4a525b'); p(x + 3, y + 2, w - 6, 1, '#8a949e'); p(x + w / 2 - 1, y + 4, 3, 3, '#ff5c4d'); const q = Math.floor(t / 60) % 2 * 3; p(x + q, y, 7 - q, 1, '#c3cbd2'); p(x + w - 7, y, 7 - q, 1, '#c3cbd2'); } else if (o.k === 'mastil') { p(x + 2, y, 4, h + 4, '#8a5c38'); p(x, y, 8, 4, '#c8413b'); p(x, y + 11, 8, 3, '#e6e2d8'); } else for (let i = 0; i < w - 2; i += 15) { p(x + i, y, 15, h + 3, i ? '#8a4a1c' : '#b3452f'); p(x + i, y, 15, 1, '#e0826a'); for (let j = 3; j < 13; j += 3) p(x + i + j, y + 2, 1, h - 2, 'rgba(0,0,0,.35)'); } }
  for (const q of r.chips) { const x = q.x - r.x, y = sea(q.x, r.t) - q.h - 3; p(x - 3, y, 7, 7, '#ffaa33'); p(x - 2, y + 1, 5, 5, '#ffd34a'); p(x - 1, y + 2, 3, 3, '#7a4a08'); }
  const me = G.actors[G.me], y = sea(r.x + PX, r.t) - r.h; if (!(r.over && t - r.over > 260)) { c.drawImage(Sprites.sprite(me ? G.lookOf(me.p) : '2010a000', 'r', r.air ? 1 : 0, 'stand', me && me.p.ceo), PX - 12, Math.round(y) - 38); p(PX - 14, y - 3, 27, 3, '#d98a1f'); p(PX - 14, y - 3, 27, 1, '#ffd08a'); p(PX + 12, y - 5, 3, 3, '#d98a1f'); }
  for (let x = 0; x < W; x += 2) { const q = sea(x + r.x, r.t); if (x < 40 && q > 200) continue; p(x, q, 2, H, '#127b92'); p(x, q, 2, 2, '#8ff0ff'); if ((x + (r.x | 0)) % 22 < 2) p(x, q + 7, 5, 1, '#3fc0d6'); if ((x + (r.x | 0)) % 34 < 2) p(x, q + 17, 7, 1, '#0e6276'); } for (const b of r.bits) p(b.x - r.x, b.y, 2, 2, '#d6fbff');
  const s = $('rn'); if (s) { const v = String(Math.floor(r.n)); if (s.textContent !== v) s.textContent = v; }
}
const jump = v => { if (!R || R.over) return; R.up = v; if (v && !R.air) { R.air = true; R.vy = 236; Sound.fx('jump'); } };
const table = () => `<h3>Récords del Salón</h3>${Live.top.length ? Live.top.slice(0, 5).map((r, i) => `<div class="rank"><span>${i + 1}.</span><span>${esc(nm(r.id))}</span><b>${r.n}</b></div>`).join('') : '<p class="mut">Todavía no hay récords.</p>'}${ready() ? '' : '<p class="mut">Conéctate con !entrar para que tu marca quede en la tabla.</p>'}`;
function arcade() {
  R = null; UI.show('arcade', 'Rompeolas', `<div class="play"><canvas id="rc" width="${W}" height="${H}" tabindex="0" aria-label="Juego Rompeolas. Espacio para saltar"></canvas><span class="pts" id="rn">0</span><div class="over" id="ro"><p class="big">Adelántate a la ola</p><p>Espacio, clic o toque para saltar. Si lo mantienes, saltas más alto.</p><button class="btn main" id="rs">Jugar</button></div></div><div id="rt">${table()}</div>`);
  $('rs').onclick = start; $('rs').focus(); const c = $('rc'); c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); jump(true); }; c.onpointerup = c.onpointercancel = () => jump(false); paint(0);
}
const JUMP = ['Space', 'ArrowUp', 'KeyW'];
addEventListener('keydown', e => { if (UI.kind === 'arcade' && R && !R.over && JUMP.includes(e.code)) { e.preventDefault(); if (!e.repeat) jump(true); } }); addEventListener('keyup', e => { if (JUMP.includes(e.code)) jump(false); });
Live.on.top = (by, n) => { G.show.top = Live.top; if ($('rt')) $('rt').innerHTML = table(); if (by && by !== Live.id && G.room === 'salon') UI.toast(`${nm(by)} hizo ${n} puntos en Rompeolas.`); };

// ---------------------------------------------------------------- cuatro en línea
const C = ['#ffaa33', '#39b6c9']; let mini = null, asked = '';
const send = (op, o) => Live.act('four', op, o).catch(e => { UI.toast(e.message === 'ocupado' ? 'La mesa ya tiene dos jugadores.' : Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.'); throw e; });
function state(g) {
  const i = g.p.indexOf(Live.id), n = k => (g.p[k] ? esc(nm(g.p[k])) : '');
  if (g.p.includes(null)) return g.p[0] || g.p[1] ? (i >= 0 ? 'Esperando rival.' : `${n(g.p[0] ? 0 : 1)} espera rival.`) : 'La mesa está libre.';
  return g.won === 2 ? 'Empate.' : g.won != null ? (g.won === i ? 'Ganaste.' : `Ganó ${n(g.won)}.`) : g.turn === i ? 'Tu turno: elige una columna.' : `Turno de ${n(g.turn)}.`;
}
function four() { UI.show('four', 'Cuatro en línea', '<div id="fb"></div>'); board(); }
function board() {
  const g = Live.four, box = $('fb'); if (!box) return; if (!g) { box.innerHTML = '<p>La mesa necesita la conexión en vivo y ahora no la hay. Se reintenta sola.</p>'; return; }
  const i = g.p.indexOf(Live.id), playing = i >= 0 && !g.p.includes(null) && g.won === null && g.turn === i, had = document.activeElement && document.activeElement.dataset.c, seat = k => `<span class="pl ${g.won === null && !g.p.includes(null) && g.turn === k ? 'now' : ''}"><i style="--c:${C[k]}"></i>${g.p[k] ? esc(nm(g.p[k])) : 'Silla libre'}<b>${g.wins[k]}</b></span>`;
  box.innerHTML = `<div class="vs">${seat(0)}${seat(1)}</div><p class="big" role="status">${state(g)}</p><div class="four ${playing ? 'mine' : ''}">${Array.from({ length: 7 }, (_, c) => `<button data-c="${c}" aria-label="Columna ${c + 1}" ${playing && g.b[c] === '.' ? '' : 'disabled'}>${Array.from({ length: 6 }, (_, r) => { const q = r * 7 + c, v = g.b[q]; return `<i class="${g.line.includes(q) ? 'win' : ''} ${q === g.last ? 'last' : ''}" ${v === '.' ? '' : `style="--c:${C[v]}"`}></i>`; }).join('')}</button>`).join('')}</div><div class="row">${i >= 0 ? `${g.won !== null && !g.p.includes(null) ? '<button class="btn main" data-g="again">Otra partida</button>' : ''}${g.p.includes(null) ? `<a class="btn" target="_blank" rel="noopener" href="${UI.waLink('Estoy en el Salón y busco rival para cuatro en línea: ' + location.origin + location.pathname)}">Invitar por WhatsApp</a>` : ''}<button class="btn" data-g="leave">Levantarme</button>` : !g.p.includes(null) ? '<p class="mut">Estás mirando la partida.</p>' : ready() ? '<button class="btn main" data-g="sit">Sentarme a jugar</button>' : '<button class="btn main" data-g="link">Conectarme para jugar</button>'}</div>`;
  box.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { b.disabled = true; send('play', { c: +b.dataset.c }).catch(board); }; }); box.querySelectorAll('button[data-g]').forEach(b => { b.onclick = () => { if (b.dataset.g === 'link') return Live.elsewhere ? Live.resume() : UI.join(); b.disabled = true; send(b.dataset.g).catch(board); }; });
  if (had != null) { const b = box.querySelector(`[data-c="${had}"]:not([disabled])`); if (b) b.focus(); }
}
function onTable(g) {   // the same board, small, standing on the table for whoever walks by
  if (!g || (!g.p[0] && !g.p[1])) return null; if (!mini) { mini = document.createElement('canvas'); mini.width = 18; mini.height = 17; } const c = mini.getContext('2d'), p = (x, y, w, h, q) => { c.fillStyle = q; c.fillRect(x, y, w, h); };
  c.clearRect(0, 0, 18, 17); p(0, 0, 18, 15, '#090808'); p(1, 1, 16, 13, '#2c3f6e'); p(0, 15, 4, 2, '#090808'); p(14, 15, 4, 2, '#090808'); for (let q = 0; q < 42; q++) p(2 + q % 7 * 2, 2 + (q / 7 | 0) * 2, 1, 1, g.b[q] === '.' ? '#121b33' : C[g.b[q]]); return mini;
}
Live.on.four = (g, was) => {
  G.show.board = onTable(g); Salon.settle(); if ($('fb')) board(); if (!g || !was || G.room !== 'salon') return; const i = g.p.indexOf(Live.id);
  if (g.last !== was.last && g.last >= 0) Sound.fx('drop'); if (i >= 0 && g.won !== null && was.won === null) Sound.fx(g.won === i ? 'points' : 'no');
  const k = g.turn + g.b; if (i >= 0 && !$('fb') && g.won === null && !g.p.includes(null) && g.turn === i && k !== asked) { asked = k; UI.toast('Es tu turno en cuatro en línea.', ['Jugar', four]); }
};
window.Juegos = { arcade, four, get run() { return R; }, KINDS, sea, advance, begin };
})();
