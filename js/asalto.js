// The raid aboard his ship, on this screen: what raid.js works out, seen through the eyes of whoever went. The place is drawn here and
// looked at with the same eyes as the station (FP.make). It knows nothing about the relay: ui.js says who, and what to do at the end.
// Loaded only when somebody goes (see fight() in ui.js). His music goes on, and so do his voices and effects.
(() => {
const R = Raid, Z = AlienArt, Snd = AlienSound, G = Game, { T, W, H } = R, PW = W * T, PH = H * T, { shade, outline } = Sprites, calm = G.calm;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), see = (dir, v) => { const r = turn(v, dir), q = Math.abs(r); return q < .8 ? 'u' : q > 2.34 ? 'd' : r > 0 ? 'r' : 'l'; };
const paint = (w, h, f) => { const c = Z.canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); f((x, y, a, b, k) => { g.fillStyle = k; g.fillRect(x, y, a, b); }, g); return c; };
const px = c => ({ w: c.width, h: c.height, d: new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer) });
const LOOK = { hangar: ['#4a4840', '#ffb054'], nudo: ['#36474a', '#7fe0d0'], motor: ['#4d3a30', '#ff8a3c'], lab: ['#364a3a', '#8dffb4'], celdas: ['#4a3536', '#ff6a5a'], '': ['#3b4246', '#9fb4b8'] };

// ---------------------------------------------------------------- the place
function wallArt(id) {
  const [c, l] = LOOK[id] || LOOK[''];
  return paint(144, 48, (r, g) => {
    for (let y = 0; y < 48; y++) r(0, y, 144, 1, shade(c, y < 6 ? -.42 : y > 41 ? -.5 : .08 - Math.abs(y - 20) * .013));
    for (let i = 0; i < 6; i++) {
      const x = i * 24 + 7; if (i % 3 === 0) { r(x, 12, 15, 20, shade(c, -.45)); for (let j = 0; j < 5; j++) r(x + 2, 14 + j * 4, 11, 1, shade(c, .12)); }
      else if (i % 3 === 1) { r(x, 12, 15, 18, shade(c, -.6)); r(x + 1, 13, 13, 16, '#04090a'); Z.write(g, 'qz', x + 2, 14, 1, l); Z.write(g, 'mk', x + 2, 22, 1, l); }
      else { r(x + 2, 9, 4, 29, shade(c, -.25)); r(x + 2, 9, 1, 29, shade(c, .25)); r(x + 9, 9, 3, 29, shade(c, -.32)); r(x + 9, 9, 1, 29, shade(c, .2)); r(x, 20, 14, 3, shade(c, -.55)); }
    }
    for (let x = 0; x < 144; x += 24) { r(x, 0, 5, 48, shade(c, -.18)); r(x, 0, 1, 48, shade(c, .3)); r(x + 4, 0, 1, 48, shade(c, -.6)); }   // ribs, like the inside of an animal
    r(0, 6, 144, 2, shade(c, -.6)); r(0, 37, 144, 4, shade(c, -.6)); r(0, 38, 144, 1, l);
  });
}
function place() {
  const base = paint(PW, PH, (r, g) => {
    let s = 99; const n = () => (s = s * 16807 % 2147483647) / 2147483647; r(0, 0, PW, PH, '#07090a');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (R.floor[y * W + x]) {
      const q = R.ROOMS.find(o => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h), c = LOOK[q ? q.id : ''][0], X = x * T, Y = y * T; r(X, Y, T, T, shade(c, -.16 + (n() - .5) * .07)); if (x % 2 === 0) r(X, Y, 1, T, shade(c, -.5)); if (y % 2 === 0) r(X, Y, T, 1, shade(c, -.5));
      for (let i = 0; i < 4; i++) r(X + (n() * 22 | 0), Y + (n() * 22 | 0), 2, 1, shade(c, n() < .5 ? -.32 : .06)); if (!q && y % 2) r(X + 3, Y + 11, T - 6, 2, shade(c, -.45));
    }
    r(108, 491, 840, 2, '#c07a2a'); r(527, 420, 2, 450, '#c07a2a');   // a line of light on the floor joins the hangar with the three shields
    g.strokeStyle = '#c07a2a'; g.lineWidth = 2; for (const a of [44, 52]) { g.beginPath(); g.ellipse(528, 864, a, a * .7, 0, 0, 7); g.stroke(); }
  });
  const light = paint(PW / 4, PH / 4, (r, g) => {
    r(0, 0, PW / 4, PH / 4, '#8f999b'); g.globalCompositeOperation = 'lighter';
    for (const q of R.ROOMS) for (const a of [.22, .78]) for (const b of [.25, .78]) { const x = (q.x + q.w * a) * 6, y = (q.y + q.h * b) * 6, k = g.createRadialGradient(x, y, 1, x, y, 30); k.addColorStop(0, LOOK[q.id][1]); k.addColorStop(.5, shade(LOOK[q.id][1], -.7)); k.addColorStop(1, '#000000'); g.globalAlpha = .5; g.fillStyle = k; g.fillRect(x - 30, y - 30, 60, 60); }
  });
  return { T, W, H, PW, PH, isFloor: R.floor, face: new Uint8Array(W * H), base, light, ROOMS: R.ROOMS, wallArt };
}
let view = null;

// ---------------------------------------------------------------- what stands in it. Everything fixed is made of solid blocks
const { slab, box } = FP, round = (x, y, r, z0, z1, c) => slab(x - r, x + r, y - r, y + r, z0, z1, c, { round: true });
const doorArt = px(paint(96, 48, r => { r(0, 0, 96, 48, '#4a5054'); for (let y = 0; y < 48; y += 8) { r(0, y, 96, 1, '#6d767b'); r(0, y + 7, 96, 1, '#24282b'); } r(46, 0, 4, 48, '#14171a'); for (const x of [6, 82]) { r(x, 4, 8, 40, '#33393d'); r(x + 2, 8, 4, 32, '#c23b30'); } r(36, 18, 24, 12, '#14171a'); r(39, 21, 18, 6, '#ff6a5a'); }));
const bars = (w, on) => px(paint(w, 40, r => { r(0, 0, w, 40, on ? 'rgba(255,244,214,.55)' : 'rgba(255,176,84,.24)'); for (let x = 1; x < w; x += 6) r(x, 0, 2, 40, on ? '#ffffff' : '#ffb054'); r(0, 0, w, 2, '#ffe0a8'); r(0, 38, w, 2, '#ffe0a8'); }));
const cage = px(paint(24, 40, r => { r(0, 0, 24, 40, 'rgba(120,220,255,.14)'); for (const x of [3, 11, 19]) r(x, 0, 2, 40, '#7fc4d8'); r(0, 19, 24, 2, '#7fc4d8'); }));
const cellOf = c => box([slab(c.x - 15, c.x + 15, 24, 47, 0, 3, '#3d474c'), slab(c.x - 15, c.x + 15, 24, 47, 43, 47, '#3d474c'), slab(c.x - 15, c.x + 15, 24, 27, 3, 43, '#59686e'), slab(c.x - 15, c.x - 12, 27, 47, 3, 43, '#4b585e'), slab(c.x + 12, c.x + 15, 27, 47, 3, 43, '#4b585e'), slab(c.x - 12, c.x + 12, 46, 47, 3, 43, '#59686e', { front: cage, back: cage })]);
const footOf = e => (e.k === 'nodo' ? box([round(e.x, e.y, 14, 0, 5, '#4c555b'), round(e.x, e.y, 10, 5, 9, '#363d42'), round(e.x, e.y, 10, 33, 37, '#363d42'), round(e.x, e.y, 13, 37, 42, '#4c555b')]) : box([round(e.x, e.y, 10, 0, 4, '#363d42'), round(e.x, e.y, 6, 4, 18, '#59646b')]));
const coreOf = (e, c) => ({ ...box([round(e.x, e.y, 6, 9, 33, c)]), glow: true });
const fences = new WeakMap(), boxes = new WeakMap(), once = (m, k, f) => { let v = m.get(k); if (!v) m.set(k, v = f()); return v; };
const fence = b => once(fences, b, () => [false, true].map(on => { const t = bars(b.long, on), h = b.long / 2; return { ...box([b.flat ? slab(b.x - h, b.x + h, b.y - 2, b.y + 2, 0, 46, '#ffb054', { front: t, back: t }) : slab(b.x - 2, b.x + 2, b.y - h, b.y + h, 0, 46, '#ffb054', { left: t, right: t })]), glow: true }; }))[b.hit > 0 ? 1 : 0];
const crate = { vida: paint(18, 13, r => { r(0, 0, 18, 13, '#d9e2dc'); r(0, 0, 18, 2, '#ffffff'); r(0, 11, 18, 2, '#8d9a92'); r(7, 3, 4, 8, '#2f9a55'); r(5, 5, 8, 4, '#2f9a55'); }), carga: paint(18, 13, r => { r(0, 0, 18, 13, '#5a4a2c'); r(0, 0, 18, 2, '#8a7242'); r(0, 11, 18, 2, '#33290f'); for (const x of [3, 8, 13]) { r(x, 3, 3, 7, '#ffaa33'); r(x, 3, 3, 1, '#ffe0a8'); } }) };
const gift = q => once(boxes, q, () => ({ ...FP.solid({ c: crate[q.k], x: q.x - 9, at: q.y + 6, tall: 12, deep: 11 }), glow: true }));

// ---------------------------------------------------------------- whoever moves
const drone = dir => { const c = paint(30, 24, r => { const M = '#7d8a92'; for (let j = 0; j < 16; j++) { const w = Math.round(9 * Math.sqrt(1 - ((j - 7.5) / 8.4) ** 2)); r(15 - w, 3 + j, w * 2, 1, shade(M, .2 - j * .045)); } r(2, 9, 5, 4, '#4b555c'); r(23, 9, 5, 4, '#4b555c'); r(1, 7, 2, 8, '#ffaa33'); r(27, 7, 2, 8, '#ffaa33'); r(12, 19, 6, 2, '#8dffb4'); if (dir === 'd') { r(10, 7, 10, 7, '#0a0f10'); r(12, 8, 6, 5, '#ff6a5a'); r(13, 9, 2, 2, '#ffffff'); } else if (dir !== 'u') { const x = dir === 'r' ? 18 : 6; r(x, 7, 6, 7, '#0a0f10'); r(x + (dir === 'r' ? 2 : 0), 8, 4, 5, '#ff6a5a'); } }); outline(c, [6, 10, 8]); return c; };
const turret = dir => { const c = paint(28, 20, r => { r(6, 3, 16, 13, '#6b767d'); r(6, 3, 16, 2, '#97a3aa'); r(6, 14, 16, 2, '#3b4348'); if (dir === 'd') { r(9, 6, 10, 7, '#0a0f10'); r(10, 8, 3, 3, '#ffaa33'); r(15, 8, 3, 3, '#ffaa33'); } else if (dir === 'u') r(9, 6, 10, 6, '#4b555c'); else { const x = dir === 'r' ? 20 : 1; r(x, 7, 7, 3, '#4b555c'); r(x, 11, 7, 3, '#4b555c'); r(dir === 'r' ? 26 : 1, 7, 1, 7, '#ffaa33'); } }); outline(c, [6, 10, 8]); return c; };
const DRONE = Object.fromEntries([...'udlr'].map(d => [d, drone(d)])), TURRET = Object.fromEntries([...'udlr'].map(d => [d, turret(d)]));
const ball = (n, c, lit) => paint(n, n, r => { for (let j = 0; j < n; j++) { const k = (j + .5) / n * 2 - 1, w = Math.round(n / 2 * Math.sqrt(1 - k * k)); r(n / 2 - w, j, w * 2, 1, c); const v = Math.round(w * .55); if (Math.abs(k) < .6) r(n / 2 - v, j, v * 2, 1, lit); } });
const SHOT = { gris: ball(10, '#3fbf77', '#d8ffe6'), jefe: ball(14, '#d9772a', '#fff0cf') }, dots = {}, dot = c => dots[c] || (dots[c] = paint(3, 3, r => r(0, 0, 3, 3, c)));
const shell = (w, h, c) => paint(w, h, (r, g) => { for (const [k, a] of [[1, .5], [.93, .16]]) { g.globalCompositeOperation = k < 1 ? 'destination-out' : 'source-over'; if (k < 1) { g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 * k, h / 2 * k, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; } g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 * k, h / 2 * k, 0, 0, 7); g.fill(); } });
const HALO = { nodo: shell(44, 46, '127,224,208'), jefe: shell(52, 48, '255,176,84') }, whites = new WeakMap();
const white = c => once(whites, c, () => { const k = Z.canvas(c.width, c.height), g = k.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, k.width, k.height); return k; });
const GUN = paint(74, 52, r => {   // what the station has at hand: a welder with too much charge
  r(24, 26, 28, 26, '#2b3034'); r(26, 26, 5, 26, '#4a5258'); r(46, 26, 5, 26, '#171a1d'); r(30, 8, 16, 26, '#59646b'); r(30, 8, 3, 26, '#8b989f'); r(43, 8, 3, 26, '#343b40'); for (let i = 0; i < 4; i++) { r(27, 11 + i * 6, 22, 3, '#c07a2a'); r(27, 11 + i * 6, 22, 1, '#ffd9a0'); } r(33, 2, 10, 8, '#22272a'); r(35, 1, 6, 4, '#ffb054');
  r(8, 38, 18, 14, '#c98f63'); r(8, 38, 18, 3, '#e2ad80'); for (const x of [13, 19]) r(x, 41, 1, 9, '#8f5f3c'); r(50, 40, 18, 12, '#c98f63'); r(50, 40, 18, 3, '#e2ad80'); r(4, 48, 14, 4, '#33415c'); r(60, 48, 14, 4, '#33415c');
}); outline(GUN);

// ---------------------------------------------------------------- the screen
let S = null;   // everything about the raid that is on: {g, o, box, ...}
const el = k => S.box.querySelector(k), put = (k, v) => { if (S.shown[k] !== v) { S.shown[k] = v; el(k).textContent = v; } }, list = L => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} y ${L.at(-1)}`);
const spot = (x, y) => { const P = S.g.P, d = Math.hypot(x - P.x, y - P.y); return { vol: .3 + .7 / (1 + (d / 240) ** 2), pan: Math.sin(turn(S.a, Math.atan2(y - P.y, x - P.x))) * .7 }; };
function sfx(f) { const k = Sound.kit; if (k && k.ac.state === 'running' && Sound.prefs.on && Sound.prefs.sfx > 0) f(k.tone, k.hiss, k.fx, k.ac.currentTime + .005); }
function say(txt, ms = 3600) { put('.say', txt); S.quiet = performance.now() + ms; }

function card(title, lines, buttons) {
  const c = el('.card'); c.textContent = ''; const h = document.createElement('h2'); h.id = 'asaltoh'; h.textContent = title; c.append(h);
  for (const t of lines) { const p = document.createElement('p'); p.textContent = t; c.append(p); } const row = document.createElement('div'); row.className = 'row'; for (const [t, f, main] of buttons) { const b = document.createElement('button'); b.className = main ? 'btn main' : 'btn'; b.textContent = t; b.onclick = f; row.append(b); } c.append(row);
  S.box.classList.add('carded'); S.keys.clear(); S.fire = false; row.querySelector('.main').focus();
}
const uncard = () => { S.box.classList.remove('carded'); el('.card').textContent = ''; };
const lock = () => { if (!S.touch) try { const p = S.cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* without it, dragging turns the view */ } };

// o = {kind, seed, who, others, name: f(id), sprite: f(id, dir), go: when they press the button, won, fell, left: at the very end}
function open(o) {
  if (S) return; if (!view) view = FP.make(place()); UI.close(); const b = document.createElement('div'); b.className = 'asalto'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', 'A bordo de la nave');
  b.innerHTML = `<div class="see"><canvas aria-hidden="true"></canvas><div class="aim" aria-hidden="true"></div><div class="top3"><div class="goal"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1 18 18 10 13 2 18Z" fill="currentColor"/></svg><span class="todo"></span></div><button class="btn out">Salir</button></div><div class="foe" hidden><span class="enemy"></span><i><b></b></i></div>
<p class="say" role="status"></p><div class="hold" hidden><span class="holdt"></span><i><b></b></i></div><div class="stick" aria-hidden="true" hidden><i></i></div><button class="btn red shoot" aria-label="Disparar">Disparar</button><button class="btn main use" hidden>Abrir la celda</button></div>
<div class="stat"><div><small>Salud</small><b class="hp"></b></div><canvas class="mug" width="26" height="22" aria-hidden="true"></canvas><div><small>Carga</small><b class="am"></b></div><div><small>Escudos</small><b class="sh"></b></div><div><small>Tiempo</small><b class="tm"></b></div></div><div class="veil"><div class="frame card"></div></div>`;
  document.body.append(b); const app = document.querySelector('.app'), off = new AbortController(); app.inert = true; document.body.classList.add('aboard');
  const g = R.run({ seed: o.seed, who: o.who, others: o.others }); S = { o, g, box: b, app, off, cv: b.querySelector('.see canvas'), a: g.P.a, keys: new Set(), fire: false, use: false, stick: null, look: null, touch: matchMedia('(pointer:coarse)').matches, shown: {}, quiet: 0, on: false, over: false, acc: 0, last: 0, n: 0, legs: new Map(), bits: [], ray: null, kick: 0, beat: 0, way: null, raf: 0, from: 0, gate: box([slab(480, 576, 313, 335, 0, 48, '#4a5054', { front: doorArt, back: doorArt })]), feet: new Map(), cells: g.cells.map(cellOf) };
  b.classList.toggle('touch', S.touch); wire(); mug(false); const n = o.others.length;
  card('A bordo de la nave', [`Vas por ${o.name(o.who)}.${n ? ` En las celdas hay ${n === 1 ? 'otra persona' : `otras ${n} personas`}.` : ''}`, 'Tres escudos mantienen cerradas las celdas. A cada uno lo alimentan dos torretas.', S.touch ? 'Mueve el dedo a la izquierda para caminar y a la derecha para mirar.' : 'W, A, S y D para moverte, el ratón para mirar y clic para disparar. También sirven las flechas y la barra espaciadora.'], [['Pelear', begin, true], ['Volver', () => close()]]);
  S.last = performance.now(); S.raf = requestAnimationFrame(frame);
}
async function begin() {
  if (S.busy) return; S.busy = true; lock(); const s = S; try { await s.o.go(); } catch (e) { if (S === s) { free(); s.o.no(e); close(); } return; } if (S !== s) return;
  uncard(); S.on = true; S.from = performance.now(); S.last = S.from; S.acc = 0; S.cv.focus(); say('Sigue la flecha hasta el primer escudo.', 5000); Snd.play('arrive', { vol: .8 }, 'lock');
}
const free = () => { if (document.pointerLockElement) document.exitPointerLock(); };
function pause() { if (!S || !S.on || S.over || S.box.classList.contains('carded')) return; free(); card('¿Salir de la nave?', ['Si sales, pierdes el intento de esta visita. Puedes parar un momento, pero la nave no espera más de cinco minutos.'], [['Seguir peleando', () => { uncard(); lock(); S.last = performance.now(); }, true], ['Salir', () => { S.over = true; S.o.fell(); close(); }]]); }
function close() { if (!S) return; const s = S; free(); cancelAnimationFrame(s.raf); s.off.abort(); s.box.remove(); s.app.inert = false; document.body.classList.remove('aboard'); S = null; s.o.left(); }
async function finish(end) {
  const s = S, o = s.o; s.over = true; free(); const rest = o.others.map(o.name), back = [['Volver a la estación', close, true]];
  if (end !== 'salva') { o.fell(); Snd.play(end === 'caes' ? 'black' : 'leave', { vol: 1 }, 'ship'); return card(end === 'caes' ? 'Te sacaron de la nave' : 'Se acabó el tiempo', [end === 'caes' ? `No alcanzaste a llegar a ${o.name(o.who)}.` : 'La nave despegó antes de que abrieras la celda.', 'Puedes volver a intentarlo en la próxima visita.'], back); }
  say('Celda abierta.'); let ok = false; try { ok = !!(await o.won()); } catch { ok = false; } if (S !== s) return; if (ok) Snd.play('rise', { vol: 1 });
  card(ok ? `Trajiste a ${o.name(o.who)}` : 'La celda se abrió tarde', [ok ? 'Ya está otra vez en la estación.' : 'La estación no recibió el rescate a tiempo.', ...(rest.length ? [`El alien se llevó a ${list(rest)}. ${rest.length > 1 ? 'Vuelven cuando se conecten' : 'Vuelve cuando se conecte'}.`] : [])], back);
}

// ---------------------------------------------------------------- hands
function wire() {
  const s = S, at = { signal: s.off.signal }, cv = s.cv; cv.tabIndex = -1; const USED = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE'];
  addEventListener('keydown', e => {
    if (e.code === 'KeyM') return; e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (!s.on) return close(); if (!s.over) pause(); return; } if (s.box.classList.contains('carded') || !USED.includes(e.code)) return; e.preventDefault(); s.keys.add(e.code);
  }, { ...at, capture: true });
  addEventListener('keyup', e => { s.keys.delete(e.code); }, { ...at, capture: true }); addEventListener('blur', () => { s.keys.clear(); s.fire = false; }, at); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, at);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === cv) s.locked = true; else if (s.locked) { s.locked = false; s.fire = false; pause(); } }, at);
  const live = () => s.on && !s.over && !s.box.classList.contains('carded'), swing = dx => { s.a += dx; };
  cv.addEventListener('pointerdown', e => {
    if (!live()) return; if (e.pointerType === 'mouse') { if (!s.locked) lock(); s.held = true; s.fire = e.button === 0; return; } s.touch = true; s.box.classList.add('touch'); cv.setPointerCapture(e.pointerId); const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < r.width * .45 && !s.stick) { s.stick = { id: e.pointerId, x, y, dx: 0, dy: 0 }; const k = el('.stick'); k.hidden = false; k.style.left = `${x}px`; k.style.top = `${y}px`; k.firstElementChild.style.transform = ''; } else s.look = { id: e.pointerId, x: e.clientX };
  }, at);
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (live() && (s.locked || s.held)) swing(clamp(e.movementX, -120, 120) * .0024); return; } const q = s.stick; if (q && q.id === e.pointerId) { const r = cv.getBoundingClientRect(), dx = e.clientX - r.left - q.x, dy = e.clientY - r.top - q.y, m = Math.max(1, Math.hypot(dx, dy) / 44); q.dx = dx / m / 44; q.dy = dy / m / 44; el('.stick i').style.transform = `translate(${dx / m}px,${dy / m}px)`; }
    if (s.look && s.look.id === e.pointerId) { if (live()) swing((e.clientX - s.look.x) / cv.clientWidth * (cv.clientWidth > cv.clientHeight ? 3.4 : 2.6)); s.look.x = e.clientX; }
  }, at);
  const up = e => { if (e.pointerType === 'mouse') { s.held = s.fire = false; } if (s.stick && s.stick.id === e.pointerId) { s.stick = null; el('.stick').hidden = true; } if (s.look && s.look.id === e.pointerId) { s.look = null; s.fire = false; } if (s.useId === e.pointerId) { s.useId = null; s.use = false; } }; addEventListener('pointerup', up, at); addEventListener('pointercancel', up, at);
  el('.shoot').addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType !== 'mouse') s.look = { id: e.pointerId, x: e.clientX }; s.fire = true; }, at);   // the same finger shoots and turns
  el('.use').addEventListener('pointerdown', e => { e.preventDefault(); s.useId = e.pointerId; s.use = true; }, at); el('.out').onclick = () => (s.on ? pause() : close()); s.box.addEventListener('contextmenu', e => e.preventDefault(), at);
}
function hands() {   // what they are asking for at this step
  const k = (...c) => (c.some(q => S.keys.has(q)) ? 1 : 0), q = S.stick; S.a += (k('ArrowRight') - k('ArrowLeft')) * 2.5 * R.STEP;
  return { a: S.a, f: q ? -q.dy : k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), s: q ? q.dx : k('KeyD') - k('KeyA'), fire: S.fire || S.keys.has('Space'), use: S.use || S.keys.has('KeyE'), help: S.touch };
}

// ---------------------------------------------------------------- what happened: how it sounds and what is said
const burst = (x, y, z, n, c, v = 60) => { for (let i = 0; i < n && S.bits.length < 90; i++) { const a = Math.random() * 6.283, k = v * (.3 + Math.random() * .7); S.bits.push({ x, y, z, vx: Math.cos(a) * k, vy: Math.sin(a) * k, vz: (Math.random() - .2) * v, t: .3 + Math.random() * .4, c }); } };
const boss = () => (S.o.kind === 'emperador' ? 'el Emperador' : 'el alien');
const HEAR = {
  tiro(e) { S.ray = { x: e.x, y: e.y, t: .07 }; S.kick = 1; burst(e.x, e.y, 22, e.hit ? 4 : 2, e.full ? '#ffd9a0' : '#9fb4b8', 40); sfx((t, h, o, n) => { t(o, e.full ? 760 : 420, n, .13, .13, 'square', { to: 130, cut: 2600 }); h(o, n, .08, .12, 1800, 'bandpass', 500); }); },
  rebota(e) { sfx((t, h, o, n) => t(o, 1700, n, .1, .07, 'triangle', { to: 1100 })); if (!S.told) { S.told = 1; say(e.id && S.g.E.some(q => q.id === e.id && q.k === 'jefe') ? 'Está protegido. Acaba primero con su ayuda.' : 'El escudo aguanta mientras queden torretas que lo alimenten.'); } },
  cae(e) { burst(e.x, e.y, 20, 14, e.who === 'gris' ? '#8dffb4' : '#ffb054', 90); Snd.play('zap', spot(e.x, e.y)); if (e.who === 'gris') Snd.play('talk', spot(e.x, e.y), 'gris'); },
  expuesto() { say('Ya nada lo alimenta. Dispárale al escudo.'); }, nodo(e) { Snd.play('rise', { vol: 1 }); if (e.left) say(e.left === 1 ? 'Cayó un escudo. Queda uno.' : `Cayó un escudo. Quedan ${e.left}.`); },
  abre() { say('Cayeron los tres escudos. Las celdas están abiertas: sube por todos.', 5200); Snd.play('arrive', { vol: 1 }, 'lock'); }, jefe() { say(`Llegó ${boss()} y cerró la compuerta detrás de ti.`, 5200); Snd.play('arrive', { vol: 1 }, 'hole'); Snd.play('talk', { vol: 1 }, S.o.kind); },
  llega(e) { burst(e.x, e.y, 18, 7, '#8dffb4', 50); Snd.play('blink', spot(e.x, e.y), true); }, salta(e) { burst(e.x, e.y, 22, 9, '#8dffb4', 60); Snd.play('blink', spot(e.x, e.y), false); },
  apagon() { say('Cortó la luz.'); Snd.play('fall', { vol: .8 }); }, muro(e) { say('Levantó un muro de luz. Se rompe a tiros.'); Snd.play('aim', spot(e.x, e.y)); }, roto(e) { burst(e.x, e.y, 24, 16, '#ffd9a0', 90); Snd.play('zap', spot(e.x, e.y)); }, flanco() { say('Vienen por los lados.'); Snd.play('talk', { vol: .7 }, S.o.kind); }, refuerzo() { say('Pidió refuerzos.'); Snd.play('talk', { vol: .7 }, S.o.kind); },
  dispara(e) { const o = spot(e.x, e.y); sfx((t, h, q, n) => t(q, e.who === 'jefe' ? 210 : 340, n, .2, .16 * o.vol, 'sawtooth', { to: 90, cut: 1400 })); }, apunta(e) { Snd.play('aim', spot(e.x, e.y)); }, rayo(e) { say('Te está jalando. Escóndete detrás de una columna.', 2400); Snd.play('beam', spot(e.x, e.y), 1.7); },
  escudo() { say('Se protegió. Acaba con su ayuda.'); S.told = 1; Snd.play('talk', { vol: 1 }, S.o.kind); }, baja() { say('Quedó sin protección. Ahora.'); }, lleva(e) { say(`Se llevó a ${list(e.ids.map(S.o.name))}.`, 4600); Snd.play('beam', { vol: .9 }, 1); }, retira() { const r = S.o.others.length; say(r ? `Se va con los demás. ${S.o.name(S.o.who)} sigue en su celda.` : `Se va. ${S.o.name(S.o.who)} sigue en su celda.`, 6000); Snd.play('leave', { vol: 1 }, 'ship'); },
  chispa(e) { burst(e.x, e.y, 20, 2, '#8dffb4', 30); }, herida() { mug(true); Snd.play('bump', { vol: .9 }); }, toma(e) { say(e.what === 'vida' ? 'Más salud.' : 'Más carga.', 1300); Sound.fx('chip'); }, fin() {},
};
function mug(hurt) { const c = el('.mug'), g = c.getContext('2d'), a = S.o.sprite(G.me, 'd'); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 26, 22); if (a) g.drawImage(a, Math.round((a.width - 26) / 2), 0, 26, 22, 0, 0, 26, 22); if (hurt) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(194,59,48,.55)'; g.fillRect(0, 0, 26, 22); } S.sore = hurt ? performance.now() + 350 : 0; }

// ---------------------------------------------------------------- one frame
const TALL = { helper: .44, gris: .6, emperador: .47 };
function alien(e, kind, s, t) {   // kind: which of the two; s: how tall
  const m = S.legs.get(e.id) || { x: e.x, y: e.y, d: 0, still: 9 }, d = Math.hypot(e.x - m.x, e.y - m.y); m.still = d > .05 ? 0 : m.still + 1; if (d < 30) m.d += d; m.x = e.x; m.y = e.y; S.legs.set(e.id, m); const K = Z.KIND[kind], leg = m.still > 5 ? -1 : Math.floor(m.d / (K.stride * 2 / .6 * s) * Z.STEPS) % Z.STEPS, gun = e.aim > 0 || e.pull > 0 ? 5 : e.awake ? 2 : 0;
  return { c: v => { const c = Z.sprite(kind, see(e.dir, v), leg, gun, 0, t % 4300 < 120 ? 1 : 0); return e.hit > 0 ? white(c) : c; }, x: e.x, y: e.y, tall: Z.CH * s, wide: Z.CW * s, foot: (Z.CH - Z.FLOOR) * s, glow: e.k === 'jefe' };
}
function things(t) {
  const g = S.g, L = [...S.cells], sway = calm.matches ? 0 : 1; if (g.shutGate) L.push(S.gate); for (const b of g.walls()) L.push(fence(b)); for (const q of g.gifts) L.push(gift(q));
  for (const c of g.cells) if (!c.gone) { const a = S.o.sprite(c.id, 'd'); if (a) L.push({ c: a, x: c.x, y: c.y + 2, foot: 2, lift: 3, tall: a.height * .92, wide: a.width * .92 }); }
  for (const e of g.E) {
    if (e.k === 'nodo' || e.k === 'torreta') { let f = S.feet.get(e.id); if (!f) S.feet.set(e.id, f = footOf(e)); L.push(f); }
    if (e.k === 'nodo') { const fed = g.fed(e), c = e.hit > 0 ? '#ffffff' : fed ? '#7fe0d0' : e.hp > 75 ? '#ffb054' : '#ff6a5a'; L.push(once(S.cores || (S.cores = new Map()), e.id + c, () => coreOf(e, c))); if (fed) L.push({ c: HALO.nodo, x: e.x, y: e.y, near: 16, glow: true }); }
    else if (e.k === 'torreta') L.push({ c: v => { const c = TURRET[see(e.dir, v)]; return e.hit > 0 || (e.aim > 0 && t % 160 < 80) ? white(c) : c; }, x: e.x, y: e.y, lift: 16, near: 7 });
    else if (e.k === 'dron') L.push({ c: v => { const c = DRONE[see(e.dir, v)]; return e.hit > 0 ? white(c) : c; }, x: e.x, y: e.y, lift: 17 + Math.sin(t / 260 + e.id) * 2 * sway });
    else if (e.k === 'gris') L.push(alien(e, 'gris', TALL.helper, t)); else { L.push(alien(e, S.o.kind, TALL[S.o.kind], t)); if (e.m === 'escudo') L.push({ c: HALO.jefe, x: e.x, y: e.y, near: 4, glow: true }); }
  }
  for (const b of g.shots) L.push({ c: b.big || S.o.kind === 'emperador' ? SHOT.jefe : SHOT.gris, x: b.x, y: b.y, lift: 17, glow: true }); for (const b of S.bits) L.push({ c: dot(b.c), x: b.x, y: b.y, lift: b.z, glow: true }); return L;
}
function frame(now) {
  const s = S; if (!s) return; s.raf = requestAnimationFrame(frame); const dt = clamp((now - s.last) / 1000, 0, .25), g = s.g, still = s.box.classList.contains('carded'); s.last = now; Snd.level(1);
  if (s.on && !s.over && !still) { s.acc += dt; for (let i = 0; i < 16 && s.acc >= R.STEP && !g.end; i++) { s.acc -= R.STEP; g.step(hands()); } if (s.acc > .1) s.acc = 0; for (const e of g.take()) if (HEAR[e.k]) HEAR[e.k](e); }
  if (s.on && !s.over && now - s.from > 322e3) g.late = true; for (const b of s.bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = clamp(b.z + b.vz * dt, 1, 44); b.vz -= 160 * dt; } s.bits = s.bits.filter(b => b.t > 0 && g.open(b.x, b.y)); s.kick = Math.max(0, s.kick - dt * 6); if (s.ray && (s.ray.t -= dt) <= 0) s.ray = null;
  draw(now, dt); if (++s.n % 6 === 1) hud(now); if (s.sore && now > s.sore) mug(false); if (s.on && !s.over && (g.end || g.late)) finish(g.end || 'tarde');
}
function draw(t) {
  const { cv, g } = S, P = g.P, d = Math.min(1.5, devicePixelRatio || 1), w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const x = cv.getContext('2d'), K = Math.max(1, Math.round(w / (w > h ? 430 : 250))), wob = calm.matches || !P.moving ? 0 : Math.sin(P.walk * .11), hy = .46 + (calm.matches ? 0 : P.hurt * .03 * Math.sin(t / 22)); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  view.draw(cv, x, { x: P.x, y: P.y, a: S.a, h: 28 + wob * .8, hor: hy }, things(t)); const cy = h * hy, mx = w / 2 + wob * 5 * K, my = h - GUN.height * 2 * K * .7 + Math.abs(wob) * 3 * K + S.kick * 7 * K;
  const b = g.E.find(e => e.k === 'jefe'); if (b && b.pull > 0) { const q = view.at(b.x, b.y, 24); if (q) { x.globalCompositeOperation = 'lighter'; const k = x.createLinearGradient(q.x, q.y, w / 2, h); k.addColorStop(0, `rgba(${Z.KIND[S.o.kind].beam},.7)`); k.addColorStop(1, `rgba(${Z.KIND[S.o.kind].beam},.12)`); x.fillStyle = k; x.beginPath(); x.moveTo(q.x - 3 * K, q.y); x.lineTo(q.x + 3 * K, q.y); x.lineTo(w * .82, h); x.lineTo(w * .18, h); x.fill(); x.globalCompositeOperation = 'source-over'; } }
  if (S.ray) { const q = view.at(S.ray.x, S.ray.y, 22), ex = q ? q.x : w / 2, ey = q ? q.y : cy; x.globalCompositeOperation = 'lighter'; for (const [a, c] of [[5, 'rgba(255,150,50,.35)'], [2, 'rgba(255,240,200,.95)']]) { x.strokeStyle = c; x.lineWidth = a * K; x.beginPath(); x.moveTo(mx, my + 6 * K); x.lineTo(ex, ey); x.stroke(); } x.globalCompositeOperation = 'source-over'; }
  if (g.dark > 0) { const a = clamp(g.dark) * .86, k = x.createRadialGradient(w / 2, cy, h * .06, w / 2, cy, Math.max(w, h) * .5); k.addColorStop(0, `rgba(2,5,5,${a * .25})`); k.addColorStop(.5, `rgba(2,5,5,${a * .85})`); k.addColorStop(1, `rgba(2,5,5,${a})`); x.fillStyle = k; x.fillRect(0, 0, w, h); }
  if (S.on) { x.imageSmoothingEnabled = false; x.drawImage(GUN, Math.round(mx - GUN.width * K), Math.round(my), GUN.width * 2 * K, GUN.height * 2 * K); }
  const sore = Math.max(P.hurt, P.hp < 30 && S.on ? .16 : 0); if (sore > 0) { const k = x.createRadialGradient(w / 2, h / 2, h * .25, w / 2, h / 2, Math.max(w, h) * .62); k.addColorStop(0, 'rgba(170,20,10,0)'); k.addColorStop(1, `rgba(190,24,12,${clamp(sore * 1.5, 0, .7)})`); x.fillStyle = k; x.fillRect(0, 0, w, h); }
}
const TODO = { torreta: 'Derriba las torretas que alimentan el escudo', nodo: 'Destruye el escudo', celdas: 'Sube a las celdas', escudo: 'Acaba con su ayuda' };
function hud(now) {
  const g = S.g, P = g.P, q = g.goal(), b = g.E.find(e => e.k === 'jefe'), left = Math.max(0, Math.ceil(R.LIMIT - g.t)); put('.hp', String(Math.ceil(P.hp))); put('.am', String(P.ammo)); put('.sh', String(g.nodes)); put('.tm', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); el('.hp').classList.toggle('low', P.hp < 30); el('.am').classList.toggle('low', P.ammo < 8);
  put('.todo', q.k === 'libre' ? `Abre la celda de ${S.o.name(S.o.who)}` : q.k === 'jefe' ? `Derrota ${S.o.kind === 'emperador' ? 'al Emperador' : 'al alien'}` : TODO[q.k]); if (S.n % 12 === 1) S.way = g.way(q.x, q.y) || g.walls()[0] || q; const near = Math.hypot(q.x - P.x, q.y - P.y) < 130 && g.sight(P, q), to = near ? q : S.way; el('.goal svg').style.transform = `rotate(${turn(S.a, Math.atan2(to.y - P.y, to.x - P.x)).toFixed(2)}rad)`;
  el('.foe').hidden = !b; if (b) { put('.enemy', S.o.kind === 'emperador' ? 'El Emperador' : 'El alien'); el('.foe b').style.width = `${clamp(b.hp / R.KIND.jefe.hp) * 100}%`; }
  const c = g.cells[0], by = g.stage === 'libre' && Math.hypot(P.x - c.x, P.y - c.y - 14) < 40; el('.use').hidden = !by || !S.touch; el('.hold').hidden = !by; if (by) { put('.holdt', g.hold > 0 ? 'Abriendo la celda' : S.touch ? 'Mantén presionado «Abrir la celda»' : 'Mantén presionada la tecla E'); el('.hold b').style.width = `${g.hold * 100}%`; }
  if (S.quiet && now > S.quiet) { S.quiet = 0; put('.say', ''); } if (S.on && !S.over && P.hp < 30 && now > S.beat) { S.beat = now + 850; Snd.play('heart'); }
}
window.Asalto = { open, close, get on() { return !!S; }, get state() { return S; } };
})();
