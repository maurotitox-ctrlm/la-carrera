// El impostor on the page: the group that waits, what each person sees while they play, the tasks, the meeting and the end.
// The rules and every secret live in the relay (relay/src/impostor.js); this file only knows what the relay told this person.
(() => {
const $ = id => document.getElementById(id), G = Game, { T, W, H } = World, S2 = Sprites, esc = s => UI.esc(s);
// the same places as in relay/src/impostor.js: [room, x, y, what it is called, its small game]. tests/impostor.mjs compares them
const JOBS = {
  escudo: ['puente', 19, 4, 'Conectar los cables del escudo', 'cables'], rumbo: ['puente', 28, 4, 'Corregir el rumbo', 'rumbo'], lente: ['observatorio', 41, 7, 'Enfocar el telescopio', 'foco'], actas: ['tribunal', 7, 7, 'Ordenar las actas', 'orden'],
  trajes: ['vestuario', 3, 18, 'Emparejar los trajes', 'pares'], tablero: ['sala', 18, 26, 'Repetir la señal del tablero', 'senal'], datos: ['sala', 28, 26, 'Enviar los datos', 'enviar'], capsula: ['arca', 42, 26, 'Llenar una cápsula', 'llenar'],
  rocola: ['salon', 12, 33, 'Afinar la rocola', 'senal'], cafe: ['salon', 14, 33, 'Servir el café', 'llenar'], esclusa: ['esclusa', 20, 35, 'Cerrar la esclusa', 'palancas'], entregas: ['archivo', 40, 37, 'Archivar las entregas', 'orden'],
};
const PANELS = { luces: [[28, 4]], escudo: [[7, 7], [42, 26]] }, BELL = [7, 32], REACH = 62, BODY = 115, MIN = 4;
const IN = { tribunal: 'el Tribunal', puente: 'el Puente', observatorio: 'el Observatorio', vestuario: 'el Vestuario', sala: 'la Sala', arca: 'el Arca', salon: 'el Salón', esclusa: 'la Esclusa', archivo: 'el Archivo', pasillo: 'el pasillo' };
const WHY = { empezado: 'La partida ya empezó.', pocos: 'Hacen falta al menos cuatro. Activa los robots para completar.', lleno: 'Ya son doce, no cabe nadie más.', lejos: 'Acércate un poco más.', espera: 'Todavía no se puede.', usada: 'Ya usaste tu reunión.', escudo: 'Primero hay que reparar el escudo.', alien: 'Ahora no: hay un intruso en la estación.', escenario: 'Hay un debate o un pitch en curso.', ocupado: 'Ya hay una partida abierta.', rapido: 'Espera un momento.', fase: 'Eso acaba de cambiar.', quien: 'Ya no está a tu alcance.', votado: 'Ya votaste.', rol: 'Desde tu lugar no se puede.' };
const ready = () => !!Live.id && Live.id === G.me, now = () => Live.now(), foot = (x, y) => ({ x: x * T + 12, y: y * T + 18 }), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
let g = null, spoke = 0, log = [], splash = 0, joined = 0;   // spoke: how they were in the voice before walking away, 1 listening, 2 with the microphone; log: what is said at the meeting; splash: until when their role is shown
const send = (op, o) => Live.act('impostor', op, o).catch(e => { UI.toast(WHY[e.message] || Salon.WHY[e.message] || 'No se pudo. Intenta de nuevo.'); throw e; }), quietly = p => p.catch(() => {});
const mine = () => !!g && !!g.me, on = () => mine() && (g.phase === 'play' || g.phase === 'meet'), dead = () => mine() && !!g.me.dead, bad = () => mine() && g.me.role === 'imp';

// ---------------------------------------------------------------- the robots that complete the group
const CREW = { 'robot-1': ['Tuerca', '#39b6c9'], 'robot-2': ['Chispa', '#ffd34a'], 'robot-3': ['Bujía', '#ff7a6b'], 'robot-4': ['Cobre', '#c98a4a'], 'robot-5': ['Remache', '#7bc88a'] };
const nm = id => (CREW[id] ? CREW[id][0] : Salon.nm(id)), arts = new Map(), extras = new Map();
function robot(id, dir, fr, sit) {
  const key = id + dir + fr + sit; let c = arts.get(key); if (c) return c; c = document.createElement('canvas'); c.width = S2.SW; c.height = S2.SH; const x = c.getContext('2d'), r = (a, b, w, h, q) => { x.fillStyle = q; x.fillRect(a, b, w, h); }, col = CREW[id][1], b = S2.FOOT - (sit ? -3 : fr % 2 ? 1 : 0), lit = S2.shade(col, .4), low = S2.shade(col, -.4);
  if (!sit) for (const [lx, up] of [[8, fr === 1], [13, fr === 3]]) { r(lx, b - 6, 3, up ? 4 : 6, '#6b737a'); r(lx - 1, b - (up ? 3 : 1), 5, 1, '#3a4046'); }
  r(6, b - 16, 12, 10, col); r(6, b - 16, 12, 1, lit); r(6, b - 7, 12, 1, low); if (dir === 'd') { r(9, b - 13, 6, 4, '#1b2226'); r(10, b - 12, 2, 1, lit); r(13, b - 11, 1, 1, lit); } else if (dir === 'u') r(8, b - 14, 8, 5, low); else r(dir === 'l' ? 7 : 14, b - 13, 3, 5, low);
  r(4, b - 14, 2, 6, '#8a929a'); r(18, b - 14, 2, 6, '#8a929a'); r(5, b - 27, 14, 10, '#cfd6da'); r(5, b - 27, 14, 1, '#f2f6f8'); r(5, b - 18, 14, 1, '#8a929a');
  if (dir === 'd') { r(7, b - 25, 10, 5, '#10181c'); r(9, b - 23, 2, 2, col); r(13, b - 23, 2, 2, col); } else if (dir !== 'u') { const v = dir === 'l' ? 5 : 12; r(v, b - 25, 7, 5, '#10181c'); r(v + (dir === 'l' ? 1 : 4), b - 23, 2, 2, col); }
  r(11, b - 30, 2, 3, '#8a929a'); r(10, b - 32, 4, 2, col); arts.set(key, S2.outline(c)); return arts.get(key);
}
const faceOf = id => { const p = G.state && G.state.players.find(q => q.id === id), c = document.createElement('canvas'); if (p) return S2.portrait(G.lookOf(p), p.ceo); c.width = c.height = 24; if (CREW[id]) c.getContext('2d').drawImage(robot(id, 'd', 0, false), 0, S2.FOOT - 33, 24, 24, 0, 0, 24, 24); return c; };
function along(path, t) { let i = path.length - 1; while (i > 0 && path[i][2] > t) i--; const p = path[i], q = path[i + 1]; if (!q || t <= p[2]) return { x: p[0], y: p[1] }; const k = (t - p[2]) / (q[2] - p[2]); return { x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, dx: q[0] - p[0], dy: q[1] - p[1] }; }
function walkers(dt) {   // where each robot is now, from the route the relay sent
  const t = now(); for (const id of extras.keys()) if (!g.bots[id]) extras.delete(id);
  for (const [id, path] of Object.entries(g.bots)) {
    if (!path.length) continue; let a = extras.get(id); if (!a) extras.set(id, a = { p: { id, name: CREW[id][0], lastActive: new Date().toISOString(), joined: '2100-01-01' /* the alien never took a robot */ }, path: [], dir: 'd', walk: 0, art: (d, f, s) => robot(id, d, f, s) });
    const q = along(path, t); a.moving = q.dx != null; if (a.moving) { a.dir = Math.abs(q.dx) > Math.abs(q.dy) ? (q.dx > 0 ? 'r' : 'l') : q.dy > 0 ? 'd' : 'u'; a.walk += dt * .05; } a.x = q.x; a.y = q.y;
  }
}

// ---------------------------------------------------------------- what they see: as far as the light reaches, and nothing behind a wall
const floor = (x, y) => { x = Math.floor(x / T); y = Math.floor(y / T); return x >= 0 && y >= 0 && x < W && y < H && !!World.isFloor[y * W + x]; };
const sight = () => (dead() || g.phase !== 'play' ? 1e6 : bad() ? 200 : g.sab && g.sab.k === 'luces' ? 84 : 172);
function clear(a, b) { const n = Math.ceil(dist(a, b) / 6); for (let i = 1; i < n; i++) if (!floor(a.x + (b.x - a.x) * i / n, a.y - 4 + (b.y - a.y) * i / n)) return false; return true; }
const self = () => G.actors[G.me], sees = p => { const me = self(), r = sight(); return r > 9e3 || (!!me && dist(me, p) <= r && clear(me, p)); };
const bodies = () => (g.me.bodies || []).filter(sees), others = () => [...Object.values(G.actors), ...extras.values()].filter(a => a.p.id !== G.me && shows(a));
function shows(a) {
  const id = a.p.id; if (!g.p.includes(id)) return false; a.dim = !!g.gone[id]; a.tint = bad() && (g.me.mates || []).includes(id) ? '#ff9b8f' : ''; if (id === G.me) { a.dim = dead(); return true; }
  if (g.gone[id] && (!dead() || g.gone[id] === 'left')) return false; return !(g.me.bodies || []).some(b => b.id === id) && sees(a);
}
const fog = document.createElement('canvas'), fx = fog.getContext('2d');
function veil(cx, cv, z, ox, oy) {
  const r = sight(), me = self(); if (r > 9e3 || !me) return; const k = .25, w = Math.ceil(cv.width * k), h = Math.ceil(cv.height * k), X = me.x, Y = me.y - 6; if (fog.width !== w || fog.height !== h) { fog.width = w; fog.height = h; }
  fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, w, h); fx.fillStyle = 'rgba(2,3,7,.95)'; fx.fillRect(0, 0, w, h); fx.globalCompositeOperation = 'destination-out';
  const at = (x, y) => [(ox + x * z) * k, (oy + y * z) * k], [mx, my] = at(X, Y), q = fx.createRadialGradient(mx, my, 1, mx, my, r * z * k); q.addColorStop(0, '#000'); q.addColorStop(.7, 'rgba(0,0,0,.96)'); q.addColorStop(1, 'rgba(0,0,0,0)'); fx.fillStyle = q; fx.beginPath();
  for (let i = 0; i < 200; i++) { const a = i / 200 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let d = 6; while (d < r && floor(X + c * d, Y + s * d)) d += 5; d += s < 0 ? 8 - 38 * s : 8; fx[i ? 'lineTo' : 'moveTo'](...at(X + c * d, Y + s * d)); }   // the front of a wall is seen from the room under it
  fx.closePath(); fx.fill(); cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = true; cx.drawImage(fog, 0, 0, cv.width, cv.height); cx.restore();
}

// ---------------------------------------------------------------- what they can use, and whom they can reach
const todo = () => g.me.tasks.filter(k => !g.me.done.includes(k));
function items() {
  if (g.phase !== 'play') return []; const L = [], add = (id, [x, y], name, run) => L.push({ k: 'imp', id, x, y: y - .4, at: [x, y], name, run });
  if (g.sab && !dead()) PANELS[g.sab.k].forEach((q, i) => { if (!g.sab.fix.includes(i)) add('fix' + i, q, g.sab.k === 'luces' ? 'Encender las luces' : 'Reparar el escudo', () => repair(g.sab && g.sab.k, i)); });
  for (const k of todo()) if (!L.some(q => q.at[0] === JOBS[k][1] && q.at[1] === JOBS[k][2])) add(k, JOBS[k].slice(1, 3), JOBS[k][3], () => task(k));
  if (!dead() && g.me.bell && !(g.sab && g.sab.k === 'escudo')) add('bell', BELL, 'Convocar una reunión', () => quietly(send('bell'))); return L;
}
const near = a => items().map(it => [dist(a, foot(...it.at)), it]).filter(q => q[0] < 36).sort((a, b) => a[0] - b[0]).map(q => q[1])[0] || null;
const target = (x, y) => items().find(it => Math.hypot(it.at[0] * T + 12 - x, it.at[1] * T - y) < 32) || null;
const prey = () => { const me = self(); return me && others().filter(a => !(g.me.mates || []).includes(a.p.id) && dist(a, me) <= REACH - 6 && clear(me, a)).sort((a, b) => dist(a, me) - dist(b, me))[0]; };
const found = () => { const me = self(); return me && bodies().filter(b => dist(b, me) <= BODY - 8).sort((a, b) => dist(a, me) - dist(b, me))[0]; };
const DO = {
  kill() { const a = bad() && !dead() && now() >= g.me.cool && prey(); if (a) quietly(send('kill', { who: a.p.id }).then(() => Sound.fx('golpe'))); }, report() { const b = !dead() && found(); if (b) quietly(send('report', { who: b.id })); },
  luces: () => quietly(send('sabotage', { k: 'luces' })), escudo: () => quietly(send('sabotage', { k: 'escudo' })), exit: () => { UI.show('salir', 'Salir de la partida', '<p>Los demás siguen jugando sin ti y no podrás volver a entrar hasta la siguiente.</p><div class="row"><button class="btn main" id="ix">Salir</button><button class="btn" id="iy">Quedarme</button></div>'); $('ix').onclick = () => { UI.close(); quietly(send('leave')); }; $('iy').onclick = UI.close; },
};

// ---------------------------------------------------------------- drawing over the station
const px = (cx, x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
function paint(add, cx, t, person) {
  for (const a of extras.values()) if (shows(a)) add(a.y, () => person(a, t, a.dim));
  for (const b of bodies()) add(b.y - 8, () => {
    const p = G.state.players.find(q => q.id === b.id), c = CREW[b.id] ? robot(b.id, 'd', 0, false) : p && S2.sprite(G.lookOf(p), 'd', 0, 'stand', p.ceo); if (!c) return;
    cx.fillStyle = CREW[b.id] ? 'rgba(20,30,34,.7)' : 'rgba(122,22,18,.75)'; cx.beginPath(); cx.ellipse(b.x + 3, b.y - 2, 20, 6, 0, 0, 7); cx.fill(); cx.save(); cx.translate(b.x, b.y - 8); cx.rotate(Math.PI / 2); cx.drawImage(c, -c.width / 2, -c.height * .55); cx.restore();
  });
  if (!dead() || !bad()) for (const it of items()) { const x = it.at[0] * T + 12, y = it.at[1] * T - 26, hot = it.id.startsWith('fix'); if (it.id !== 'bell') add(9e5, () => { px(cx, x - 4, y, 8, 12, '#190f02'); px(cx, x - 1, y + 2, 2, 5, hot ? '#ff7a6b' : '#ffd34a'); px(cx, x - 1, y + 8, 2, 2, hot ? '#ff7a6b' : '#ffd34a'); }); }
}
function mini(m) { for (const it of items()) { if (it.id === 'bell') continue; const hot = it.id.startsWith('fix'); m.fillStyle = '#190f02'; m.fillRect(it.at[0] * 6 - 4, it.at[1] * 6 - 4, 13, 13); m.fillStyle = hot ? '#ff7a6b' : '#ffd34a'; m.fillRect(it.at[0] * 6 - 2, it.at[1] * 6 - 2, 9, 9); } }
const PLAY = { extras, shows, paint, veil, near, target, mini, step: (t, dt) => { if (g) walkers(dt); }, lit: (x, y) => { const me = self(); return !me || Math.hypot(me.x - x, me.y - y) < sight(); }, get still() { return !g || g.phase === 'meet' || now() < splash; } };

// ---------------------------------------------------------------- the small games. Each one fills its box and calls win once
const button = (n, a = '') => `<button class="btn" ${a}>${n}</button>`, mix = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return L; }, all = (b, q) => [...b.querySelectorAll(q)], WIRE = [['A', '#ff7a6b'], ['B', '#39b6c9'], ['C', '#ffd34a'], ['D', '#7bc88a']];
const GAMES = {
  cables(b, win) {
    let from = null, n = 0; const col = s => `<div class="wire">${mix(WIRE).map(([k, c]) => `<button class="btn" data-${s}="${k}" style="--c:${c}">${k}</button>`).join('')}</div>`; b.innerHTML = `<p>Une cada cable con su par: primero el de la izquierda y luego el de la derecha.</p><div class="wires">${col('l')}<svg aria-hidden="true"></svg>${col('r')}</div>`;
    b.onclick = e => { const q = e.target.closest('button'); if (!q || q.disabled) return; if (q.dataset.l) { from = q; all(b, '[data-l]').forEach(o => o.classList.toggle('on', o === q)); return; } if (!from) return; if (q.dataset.r !== from.dataset.l) return Sound.fx('no'); const s = b.querySelector('svg'), z = s.getBoundingClientRect(), y = o => { const r = o.getBoundingClientRect(); return r.top + r.height / 2 - z.top; }; s.insertAdjacentHTML('beforeend', `<line x1="0" y1="${y(from)}" x2="${z.width}" y2="${y(q)}" stroke="${from.style.getPropertyValue('--c')}" stroke-width="6"/>`); from.disabled = q.disabled = true; from.classList.remove('on'); from = null; Sound.fx('chip'); if (++n === 4) win(); };
  },
  rumbo(b, win) { slide(b, win, 'Mueve el control hasta la marca y déjalo quieto.', (v, goal) => `<div class="dial"><i style="left:${goal}%"></i><b style="left:${v}%"></b></div>`); },
  foco(b, win) { slide(b, win, 'Mueve el control hasta que la estrella se vea nítida y déjalo quieto.', (v, goal) => `<div class="lens"><span style="filter:blur(${Math.min(14, Math.abs(v - goal) / 3).toFixed(1)}px)"></span></div>`); },
  orden(b, win, n = 8) { let k = 1; b.innerHTML = `<p>Tócalos en orden, del 1 al ${n}.</p><div class="keys">${mix(Array.from({ length: n }, (_, i) => i + 1)).map(i => button(i, `data-n="${i}"`)).join('')}</div>`; b.onclick = e => { const q = e.target.closest('[data-n]'); if (!q || q.disabled) return; if (+q.dataset.n !== k) { k = 1; all(b, '[data-n]').forEach(o => { o.disabled = false; }); return Sound.fx('no'); } q.disabled = true; Sound.fx('tick'); if (++k > n) win(); }; },
  senal(b, win) {
    const seq = Array.from({ length: 4 }, () => Math.random() * 4 | 0); let i = 0, busy = true; b.innerHTML = `<p id="gs" role="status">Mira la señal.</p><div class="pads">${WIRE.map(([k, c], n) => `<button class="btn" data-n="${n}" style="--c:${c}">${k}</button>`).join('')}</div>`; const pads = all(b, '[data-n]'), say = t => { const e = b.querySelector('#gs'); if (e) e.textContent = t; }, flash = q => { q.classList.add('lit'); Sound.fx('chip'); setTimeout(() => q.classList.remove('lit'), 300); };
    const showIt = () => { busy = true; i = 0; say('Mira la señal.'); seq.forEach((q, n) => setTimeout(() => { if (b.isConnected) flash(pads[q]); }, 500 + n * 560)); setTimeout(() => { busy = false; say('Repítela.'); }, 600 + seq.length * 560); }; showIt();
    b.onclick = e => { const q = e.target.closest('[data-n]'); if (!q || busy) return; if (+q.dataset.n !== seq[i]) { Sound.fx('no'); return showIt(); } flash(q); if (++i === seq.length) { busy = true; win(); } };
  },
  llenar(b, win) {
    const lo = 62 + Math.random() * 14; let v = 0, down = false, last = performance.now(), over = false; b.innerHTML = `<p>Mantén pulsado y suelta cuando el nivel quede entre las dos líneas.</p><div class="tank"><i style="bottom:${lo}%;height:14%"></i><b></b></div>${button('Llenar', 'id="gf"')}`; const f = b.querySelector('#gf'), lvl = b.querySelector('.tank b');
    const stop = () => { if (!down) return; down = false; if (v >= lo && v <= lo + 14) { over = true; win(); } else { v = 0; Sound.fx('no'); } }, start = e => { if (over || down || (e.type === 'keydown' && !/^(Enter| )$/.test(e.key))) return; e.preventDefault(); down = true; }; f.onpointerdown = f.onkeydown = start; f.onpointerup = f.onkeyup = f.onpointerleave = f.onpointercancel = f.onblur = stop; f.oncontextmenu = e => e.preventDefault();
    const go = t => { if (!b.isConnected) return; if (down) { v = Math.min(100, v + (t - last) * .034); if (v >= 100) stop(); } last = t; lvl.style.height = v + '%'; if (!over) requestAnimationFrame(go); }; requestAnimationFrame(go);
  },
  pares(b, win) {
    let a = null, busy = false, n = 0; const L = mix([...WIRE.slice(0, 3), ...WIRE.slice(0, 3)]); b.innerHTML = `<p>Encuentra los tres pares.</p><div class="keys three">${L.map((q, i) => `<button class="btn" data-n="${i}" aria-label="Carta ${i + 1}">?</button>`).join('')}</div>`; const show = (q, v) => { const [k, c] = L[q.dataset.n]; q.textContent = v ? k : '?'; q.style.color = v ? c : ''; };
    b.onclick = e => { const q = e.target.closest('[data-n]'); if (!q || busy || q === a || q.disabled) return; show(q, true); Sound.fx('tick'); if (!a) { a = q; return; } const p = a; a = null; if (L[p.dataset.n] === L[q.dataset.n]) { p.disabled = q.disabled = true; if (++n === 3) win(); return; } busy = true; setTimeout(() => { show(p, false); show(q, false); busy = false; }, 650); };
  },
  palancas(b, win) { const goal = Array.from({ length: 5 }, () => Math.random() < .5), v = goal.map(() => Math.random() < .5); if (v.every((q, i) => q === goal[i])) v[0] = !v[0]; const row = (L, tag) => L.map((q, i) => (tag ? `<button class="btn ${q ? 'on' : ''}" data-n="${i}" aria-pressed="${q}">${q ? 'Arriba' : 'Abajo'}</button>` : `<span class="${q ? 'on' : ''}">${q ? 'Arriba' : 'Abajo'}</span>`)).join(''), draw = () => { b.innerHTML = `<p>Deja las palancas como dice la fila de arriba.</p><div class="lev">${row(goal)}${row(v, 1)}</div>`; }; draw(); b.onclick = e => { const q = e.target.closest('[data-n]'); if (!q) return; const i = +q.dataset.n; v[i] = !v[i]; draw(); all(b, '[data-n]')[i].focus(); Sound.fx('tick'); if (v.every((x, k) => x === goal[k])) { b.onclick = null; win(); } }; },
  enviar(b, win) { b.innerHTML = `<p>El envío tarda unos segundos. Si cierras, empieza de nuevo.</p><div class="meter"><i style="--w:0%"></i></div>${button('Enviar', 'id="gf"')}`; b.querySelector('#gf').onclick = e => { e.target.disabled = true; const t0 = performance.now(), bar = b.querySelector('.meter i'), go = t => { if (!b.isConnected) return; const k = Math.min(1, (t - t0) / 6500); bar.style.setProperty('--w', k * 100 + '%'); if (k < 1) requestAnimationFrame(go); else win(); }; requestAnimationFrame(go); }; },
};
function slide(b, win, words, draw) {
  const goal = 12 + Math.random() * 76, first = goal > 50 ? 4 : 96; let v = first, since = 0, over = false; b.innerHTML = `<p>${words}</p><div id="gd"></div><input type="range" min="0" max="100" step="1" value="${first}" aria-label="Control">`; const d = b.querySelector('#gd'), r = b.querySelector('input'); d.innerHTML = draw(v, goal); r.oninput = () => { v = +r.value; since = 0; };
  const go = t => { if (!b.isConnected || over) return; d.innerHTML = draw(v, goal); if (Math.abs(v - goal) <= 3) { since = since || t; if (t - since > 700) { over = true; return win(); } } else since = 0; requestAnimationFrame(go); }; requestAnimationFrame(go);
}
function open(title, game, win, ...more) { UI.show('tarea', title, '<div class="tarea" id="gt"></div>'); GAMES[game]($('gt'), () => { Sound.fx('points'); setTimeout(() => { if (UI.kind === 'tarea') UI.close(); }, 420); win(); }, ...more); const f = $('gt').querySelector('input,button'); if (f) f.focus(); }
const task = k => open(JOBS[k][3], JOBS[k][4], () => { if (bad()) UI.toast('Fingiste la tarea. No suma en la barra.'); else quietly(send('task', { k })); });
const repair = (k, i) => k && open(k === 'luces' ? 'Encender las luces' : 'Reparar el escudo', k === 'luces' ? 'palancas' : 'orden', () => quietly(send('fix', { i })), 5);

// ---------------------------------------------------------------- what is on the screen while they play
const kept = {}, put = (id, html) => { if (kept[id] === html) return false; kept[id] = html; $(id).innerHTML = html; return true; }, secs = t => Math.max(0, Math.ceil((t - now()) / 1e3)), pct = () => (g.prog && g.prog.total ? Math.round(g.prog.done / g.prog.total * 100) : 0);
function hud() {
  const live = on() && g.phase === 'play', box = $('job'); document.querySelector('.app').classList.toggle('playing', on()); box.hidden = $('duty').hidden = !live; $('alarm').hidden = !live || !g.sab; if (!live) return;
  const L = g.me.tasks.map(k => `<li class="${g.me.done.includes(k) ? 'done' : ''}">${JOBS[k][3]}<small>${IN[JOBS[k][0]].replace(/^(el|la) /, '')}</small></li>`).join(''), left = todo().length;
  put('jobt', `<span class="${bad() ? 'bad' : ''}">${dead() ? 'Eliminado' : bad() ? 'Impostor' : 'Tripulante'}: ${g.me.done.length} de ${g.me.tasks.length} tareas</span><span class="meter" role="img" aria-label="Tareas de todos: ${pct()} %"><i style="--w:${pct()}%"></i></span>`);
  put('jobin', `<p class="mut">${dead() ? (bad() ? 'Mira cómo termina.' : 'Tus tareas siguen contando.') : bad() ? ((g.me.mates || []).length ? `Contigo está ${esc(g.me.mates.map(nm).join(' y '))}.` : 'Elimina sin que te vean. Estas tareas las finges.') : left ? `Te ${left === 1 ? 'falta 1 tarea' : `faltan ${left} tareas`}.` : 'Terminaste. Vigila a los demás.'}</p><ul>${L}</ul>`);
  if (g.sab) put('alarm', g.sab.k === 'luces' ? 'Se apagaron las luces. El panel está en el Puente.' : `El escudo cae en ${secs(g.sab.until)} s. Faltan ${PANELS.escudo.length - g.sab.fix.length} de 2 paneles: ${[...PANELS.escudo.keys()].filter(i => !g.sab.fix.includes(i)).map(i => ['Tribunal', 'Arca'][i]).join(' y ')}.`);
  const B = [], add = (a, n, k, off, red) => B.push(`<button class="btn ${red ? 'red' : ''}" data-d="${a}" ${off ? 'disabled' : ''}>${k ? `<kbd class="hide-s">${k}</kbd>` : ''}${n}</button>`);
  if (!dead()) { if (bad()) { const w = secs(g.me.cool); add('kill', w ? `Eliminar en ${w}` : 'Eliminar', 'Q', w || !prey(), 1); const s = secs(g.me.sabAt); if (!g.sab) { add('luces', s ? `Luces en ${s}` : 'Apagar luces', '', s); add('escudo', s ? `Escudo en ${s}` : 'Dañar escudo', '', s); } } add('report', 'Reportar', 'R', !found(), 0); }
  add('exit', 'Salir', '', 0); put('duty', B.join(''));
}
$('duty').onclick = e => { const b = e.target.closest('[data-d]'); if (b) DO[b.dataset.d](); };
addEventListener('keydown', e => { if (!on() || g.phase !== 'play' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.code === 'KeyQ') DO.kill(); if (e.code === 'KeyR') DO.report(); });

// ---------------------------------------------------------------- the meeting
const said = q => ({ vi: () => `Vi a ${nm(q.who)} atacar a alguien.`, cuerpo: () => `Encontré a ${nm(q.who)} en ${IN[q.room]}.${q.beside ? ` ${nm(q.beside)} estaba al lado.` : ''}`, con: () => `Estuve con ${nm(q.who)} en ${IN[q.room]}.`, estaba: () => `Yo estaba en ${IN[q.room]}.`, raro: () => `${nm(q.who)} estaba actuando raro.` }[q.k] || (() => ''))();
function room() {
  const box = $('meet'), role = on() && now() < splash, meet = on() && g.phase === 'meet'; box.hidden = !role && !meet; box.classList.toggle('role', role && !meet); if (box.hidden) { kept.mh = kept.mg = kept.ml = kept.mf = null; return; }
  if (!meet) { put('mh', `<h2 class="${bad() ? 'bad' : ''}">${bad() ? 'Eres el impostor' : 'Eres tripulante'}</h2><p>${bad() ? `Elimina a los demás sin que te vean y finge tus tareas.${(g.me.mates || []).length ? ` Contigo está ${esc(g.me.mates.map(nm).join(' y '))}.` : ''}` : `Haz tus tareas y descubre a ${g.p.length >= 8 ? 'los dos impostores' : 'quien finge las suyas'}.`}</p>`); put('mg', ''); put('ml', ''); put('mf', ''); return; }
  const M = g.meet, R = M.res, talk = now() < M.talk, t = R ? R.until : talk ? M.talk : M.end, may = !dead() && !talk && !R && !M.voted.includes(G.me), out = R && R.out;
  put('mh', `<div><h2>${M.why === 'cuerpo' ? `${esc(nm(M.by))} encontró a ${esc(nm(M.who))}` : `${esc(nm(M.by))} convocó una reunión`}</h2><p>${R ? (out ? `<b>${esc(nm(out))}</b> salió de la estación. ${R.imp ? 'Era impostor.' : 'No era impostor.'}` : 'Nadie sale: no hubo acuerdo.') : talk ? 'Hablen: ¿quién es el impostor?' : dead() ? 'Votan quienes siguen en juego.' : may ? 'Vota por quien sospeches.' : 'Tu voto quedó. Faltan los demás.'}</p></div><span class="clock" role="timer">${secs(t)}</span>`);
  if (put('mg', g.p.map(id => { const off = !!g.gone[id], n = R && R.n[id]; return `<button class="btn ${off ? 'off' : ''} ${out === id ? 'red on' : ''}" data-w="${esc(id)}" ${may && !off && id !== G.me ? '' : 'disabled'}><span class="pic"></span><span>${esc(nm(id))}${id === G.me ? ' (tú)' : ''}<small>${M.fell.includes(id) ? 'Eliminado ahora' : g.gone[id] === 'left' ? 'Se fue' : g.gone[id] === 'vote' ? 'Expulsado' : off ? 'Eliminado' : R ? (n ? `${n} ${n === 1 ? 'voto' : 'votos'}` : 'Sin votos') : M.voted.includes(id) ? 'Ya votó' : ''}</small></span></button>`; }).join('') + `<button class="btn skip" data-w="skip" ${may ? '' : 'disabled'}>Saltar el voto${R && R.n.skip ? ` (${R.n.skip})` : ''}</button>`)) all($('mg'), '[data-w]').forEach(b => { const p = b.querySelector('.pic'); if (p) { const c = faceOf(b.dataset.w); c.setAttribute('aria-hidden', 'true'); p.append(c); } });
  const L = [...M.lines.map(q => ({ id: q.id, t: q.t, x: said(q) })), ...log].sort((a, b) => a.t - b.t); if (put('ml', L.map(q => `<p><b>${esc(nm(q.id))}</b> ${esc(q.x)}</p>`).join('') || '<p class="mut">Usen la voz del Salón o escriban aquí.</p>')) $('ml').scrollTop = 1e6;
  if (put('mf', dead() ? '<p class="mut">Lo que escribas aquí solo lo leen los eliminados.</p><input id="mx" maxlength="140" autocomplete="off" aria-label="Mensaje para los eliminados"><button class="btn">Enviar</button>' : '<input id="mx" maxlength="140" autocomplete="off" enterkeyhint="send" aria-label="Mensaje para la reunión" placeholder="Escribe a la reunión"><button class="btn">Enviar</button>') && !matchMedia('(pointer:coarse)').matches) $('mx').focus();
}
$('mg').onclick = e => { const b = e.target.closest('[data-w]'); if (b && !b.disabled) quietly(send('vote', { who: b.dataset.w }).then(() => Sound.fx('tick'))); };
$('mf').onsubmit = e => { e.preventDefault(); const x = $('mx').value.trim(); if (!x) return; if (!Live.say(x)) return UI.toast(Salon.WHY.red); log.push({ id: G.me, t: now(), x }); $('mx').value = ''; room(); };
const heard = Live.on.said; Live.on.said = (id, x) => { if (on() && g.phase === 'meet') { log.push({ id, t: now(), x }); room(); } else heard(id, x); };

// ---------------------------------------------------------------- before and after
const HOW = '<div class="how"><p>La estación entera es el tablero. La tripulación gana si termina sus tareas o expulsa al impostor. El impostor gana si quedan tantos impostores como tripulantes, o si el escudo cae.</p><p>Camina con WASD o las flechas; en el celular, arrastra el dedo sobre el mapa. Con E usas lo que tengas cerca, con R reportas un cuerpo y con Q, si eres el impostor, eliminas. Durante la partida nadie habla: se habla y se vota en las reuniones.</p></div>';
function panel() {
  const L = g && g.phase === 'lobby', inside = L && mine(), host = inside && g.host === G.me, end = g && g.phase === 'end', people = L ? g.p : [];
  const faces = ids => `<div class="who still">${ids.map(id => `<div data-f="${esc(id)}"><span>${esc(nm(id))}</span></div>`).join('')}</div>`;
  let html; if (!Live.enabled || !Live.online) html = `${HOW}<p>Sin conexión en vivo no se puede jugar. Se reintenta sola.</p>`;
  else if (!ready()) html = `${HOW}<div class="row"><button class="btn main" data-p="link">Conectarme para jugar</button></div>`;
  else if (end) html = `<p class="big">${g.won === 'crew' ? 'Ganó la tripulación' : 'Ganó el impostor'}</p><p>${{ tareas: 'Terminaron todas las tareas.', expulsado: 'No queda ningún impostor.', solos: 'Quedaron tantos impostores como tripulantes.', escudo: 'Nadie reparó el escudo a tiempo.' }[g.why] || ''} ${g.imp.length > 1 ? 'Los impostores eran' : 'El impostor era'} <b>${esc(g.imp.map(nm).join(' y '))}</b>.</p>${faces(g.imp)}<div class="row">${mine() ? '<button class="btn main" data-p="again">Jugar otra vez</button>' : '<button class="btn main" data-p="open">Abrir otra partida</button>'}</div>`;
  else if (on()) html = HOW;
  else if (g && !L) html = `${HOW}<p>Hay una partida en curso con ${g.p.length} en juego. Al terminar puedes entrar a la siguiente.</p>`;
  else if (!g) html = `${HOW}<div class="row"><button class="btn main" data-p="open">Abrir una partida</button></div><p class="mut">Se juega de 4 a 12. Si faltan personas, los robots completan hasta seis.</p>`;
  else html = `<h3>En la sala: ${people.length}</h3>${faces(people)}${host ? `<label class="row" style="align-items:center"><input type="checkbox" id="if" ${g.fill ? 'checked' : ''}> Completar hasta seis con robots</label>` : `<p>${g.fill && people.length < 6 ? 'Los robots completan hasta seis. ' : ''}${inside ? `Empieza cuando ${esc(nm(g.host))} quiera.` : ''}</p>`}<div class="row">${host ? `<button class="btn main" data-p="start" ${!g.fill && people.length < MIN ? 'disabled' : ''}>Empezar</button>` : inside ? '' : '<button class="btn main" data-p="join">Entrar</button>'}${inside ? '<button class="btn" data-p="leave">Salir</button>' : ''}</div>${host && !g.fill && people.length < MIN ? '<p class="mut">Sin robots hacen falta al menos cuatro personas.</p>' : ''}${HOW}`;
  UI.show('impostor', 'El impostor', html); all($('db'), '[data-f]').forEach(b => { const c = faceOf(b.dataset.f); c.setAttribute('aria-hidden', 'true'); b.prepend(c); });
  all($('db'), '[data-p]').forEach(b => { b.onclick = () => { const p = b.dataset.p; if (p === 'link') return Live.elsewhere ? Live.resume() : UI.join(); b.disabled = true; send(p).catch(() => { b.disabled = false; }); }; }); if ($('if')) $('if').onchange = e => quietly(send('fill', { on: e.target.checked }));
}

// ---------------------------------------------------------------- when something changes
const seat = () => World.STAGE.seats[g.p.indexOf(G.me) % 12];
function enter(was) {   // their place at the table, and the game around it
  const old = !!was && !!was.me && was.n === g.n; if (!old || was.phase === 'lobby') { G.play(PLAY); if (was && was.phase === 'lobby') { UI.close(); G.put(seat()); $('job').firstElementChild.open = innerWidth > 900 && innerHeight > 640; splash = now() + 4200; spoke = Live.V.on ? (Live.V.mic || Live.V.held ? 2 : 1) : 0; Sound.fx(bad() ? 'gong' : 'bell'); } }
  if (g.phase === 'meet' && !(old && was.phase === 'meet')) { UI.close(); log = []; G.put(seat(), true); Sound.fx('reunion'); joined = 0; }
  if (g.phase === 'play' && old && was.phase === 'meet') { G.put(seat()); if (Live.V.on) spoke = Live.V.mic || Live.V.held ? 2 : 1; }
  if (old && !was.me.dead && g.me.dead && g.gone[G.me] !== 'vote') { Sound.fx('golpe'); UI.close(); UI.toast('Te eliminaron. Los demás no lo saben: no puedes avisar.'); }
  if (g.sab && !(old && was.sab)) Sound.fx('alarma'); if (old && was.prog && g.prog && g.prog.done > was.prog.done && g.phase === 'play') Sound.fx('tick');
}
Live.on.imp = (v, was) => {
  g = v; const playing = on(); if (playing) enter(was); else if (G.playing) { G.play(null); extras.clear(); G.standUp(); splash = 0; }
  if (!playing && was && was.me && was.phase !== 'end' && g && g.phase === 'end') { Sound.fx(g.won === (was.me.role === 'imp' ? 'imp' : 'crew') ? 'points' : 'gong'); panel(); } else if (UI.kind === 'impostor') { if (g && playing) UI.close(); else panel(); }
  if (g && g.phase === 'lobby' && (!was || was.phase !== 'lobby') && !g.me && ready()) UI.toast(`${nm(g.host)} abrió una partida de El impostor.`, ['Ver', panel]);
  hud(); room(); Salon.refresh();
};
setInterval(() => {
  if (!on()) return; hud(); room();
  if (g.phase === 'meet' && spoke && !joined && !Live.V.on && G.room === 'salon') { joined = 1; Live.join().then(() => { if (spoke === 2 && Live.mayTalk()) return Live.mic(true); }).catch(() => {}); }   // whoever was in the voice comes back to it at the table
}, 200);
window.Impostor = { panel, JOBS, PANELS, GAMES, DO, items, prey, found, near, sees, use: it => { if (it.run) it.run(); }, get state() { return g; }, get mute() { return on() && !Live.mayTalk() && !(dead() && g.phase === 'meet'); }, get playing() { return on(); }, extras };
})();
