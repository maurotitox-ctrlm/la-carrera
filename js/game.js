// The living part: camera, the member's own character, everyone else's routines, things to use, and drawing.
(() => {
const { T, W, H, PW, PH } = World, S2 = Sprites;
const cv = document.getElementById('st'), cx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let S = null, meId = null, preview = null, view = 'station', fade = 0;
const actors = {}, keys = new Set(), FX = [], seen = new Set();
const cam = { x: 24 * T, y: 20 * T, z: 0, tz: 0, free: false };
let near = null, roomId = '', hover = null, last = performance.now(), dpr = 1, stepAcc = 0;
const on = {};                              // callbacks set by ui.js: use(kind, data), room(room), prompt(item), pick(id)
const emit = (k, ...a) => on[k] && on[k](...a);

// ---------------------------------------------------------------- game facts
const pts = p => { const r = S.rules, s = p.stats; return s.respuestas * r.respuesta + s.llamadas * r.llamada + s.clientes * r.cliente + Math.floor(s.cop / r.cop_por_punto); };
const lvl = x => 1 + Math.floor(Math.sqrt(x / 5));
const recent = (t, ms) => !!t && Date.now() - new Date(t) < ms;
const working = p => !!p.working && recent(p.workingSince, 12e5);
const audited = p => !!p.auditing && recent(p.auditingSince, 12e5);
const asleep = p => !p.ceo && !(actors[p.id] && actors[p.id].online) && !working(p) && !recent(p.lastActive, 3 * 864e5);
const clean = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, '').replace(/\s*\[MENSAJE CITADO\][\s\S]*$/, '').replace(/\s{2,}/g, ' ').trim();
const lookOf = p => (preview && preview.id === p.id && S2.decode(preview.code)) ? preview.code : S2.codeOf(p);

// ---------------------------------------------------------------- people
const foot = (tx, ty) => [tx * T + 12, ty * T + 18];
const tileOf = a => [Math.floor(a.x / T), Math.floor((a.y - 4) / T)];
function sync(state) {
  S = state; let i = 0; const crew = S.players.filter(p => !p.ceo); World.placeDesks(crew.length);
  for (const p of S.players) {
    const d = p.ceo ? World.CEO_SEAT : World.DESKS[i++ % World.DESKS.length], cxp = p.ceo ? 24 * T : d.sx * T + 12;
    let a = actors[p.id]; if (!a) { a = actors[p.id] = { x: cxp, y: d.sy * T + 14, dir: 'u', path: [], next: performance.now() + 2e3 + Math.random() * 9e3, seat: true, walk: 0 }; }
    a.p = p; a.desk = d; a.sx = cxp; a.sy = d.sy * T + 14;
  }
  for (const id of Object.keys(actors)) if (!S.players.some(p => p.id === id)) delete actors[id];
  for (const a of Object.values(actors)) { const g = a.p.lastGain; if (!g || !g.pts) continue; const k = a.p.id + g.t; if (seen.has(k)) continue; seen.add(k);
    if (recent(g.t, 9e5)) { FX.push({ a, txt: `+${g.pts} PTS`, t0: performance.now() }); Sound.fx('points'); if (a.p.id !== meId && !a.live) { a.party = performance.now() + 14e3; go(a, World.SPOTS.ranking); } } }
}
function go(a, [tx, ty], then) { const [x, y] = tileOf(a); a.path = World.path(x, y, tx, ty); a.seat = false; a.sofa = null; a.then = then || null; return a.path.length > 0; }
function toSeat(a) { if (a.seat || a.goingHome) return; a.goingHome = true; go(a, [a.desk.sx, a.desk.sy], () => { a.x = a.sx; a.y = a.sy; a.seat = true; a.goingHome = false; a.dir = 'u'; }); if (!a.path.length) { a.x = a.sx; a.y = a.sy; a.seat = true; a.goingHome = false; a.dir = 'u'; } }
const HAUNTS = [[19, 26], [28, 26], [23, 26], [6, 35], [9, 36], [42, 6], [37, 8], [40, 38], [24, 14], [42, 22], [7, 26], [24, 35], [14, 14], [34, 13]];
function routine(a, now) {   // everyone except the visitor's own character
  if (a.path.length) return;
  if (working(a.p) || asleep(a.p)) return toSeat(a);
  if (audited(a.p)) { const [x, y] = tileOf(a), [jx, jy] = World.SPOTS.juez; if (Math.abs(x - jx) + Math.abs(y - jy) > 1) go(a, World.SPOTS.juez, () => { a.dir = 'u'; }); return; }
  if (a.party && now < a.party) return; a.party = 0;
  if (now < a.next) return; a.next = now + 9e3 + Math.random() * 2e4;
  if (!a.seat && Math.random() < .55) return toSeat(a);
  if (Math.random() < .5) { const h = HAUNTS[Math.random() * HAUNTS.length | 0], t = World.nearest(h[0] + (Math.random() * 3 | 0) - 1, h[1] + (Math.random() * 3 | 0) - 1); if (t) go(a, t, () => { a.dir = 'dlr'[Math.random() * 3 | 0]; }); }
}
function remote(a, dt) {   // someone connected from another device: glide to where they say they are
  const q = a.live, dx = q.x - a.x, dy = q.y - a.y, d = Math.hypot(dx, dy); a.path = []; a.then = null; a.goingHome = false; a.party = 0; a.dir = q.d;
  if (d > 110) { a.x = q.x; a.y = q.y; } else if (d > .5) { const k = Math.min(d, dt * Math.max(.105, d / 170)); a.x += dx / d * k; a.y += dy / d * k; }
  a.moving = !!q.w || d > 1.5; a.seat = q.s === 1 && !a.moving; a.sofa = q.s === 2 && !a.moving;
}
function follow(a, dt, speed) {
  let left = speed * dt; a.moving = false;
  while (a.path.length && left > 0) { const [gx, gy] = foot(...a.path[0]), dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy); a.moving = true;
    if (d > .4) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u');
    if (d <= left) { a.x = gx; a.y = gy; left -= d; a.path.shift(); } else { a.x += dx / d * left; a.y += dy / d * left; left = 0; } }
  if (!a.path.length && a.then) { const f = a.then; a.then = null; f(); }
}
const open = (x, y) => World.free(Math.floor(x / T), Math.floor(y / T));
const fits = (x, y) => open(x - 7, y - 7) && open(x + 7, y - 7) && open(x - 7, y - 1) && open(x + 7, y - 1);
function steer(a, dt) {
  let dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); if (!dx && !dy) return false;
  cam.free = false; a.path = []; a.then = null; a.goingHome = false;
  if (a.seat || a.sofa) { a.seat = false; a.sofa = null; const n = World.nearest(...tileOf(a)); if (n) [a.x, a.y] = foot(...n); }
  if (!fits(a.x, a.y)) { const n = World.nearest(...tileOf(a)); if (n) [a.x, a.y] = foot(...n); }
  a.dir = dx ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); const k = .105 * dt / Math.hypot(dx, dy), nx = a.x + dx * k, ny = a.y + dy * k; let moved = false;
  if (fits(nx, a.y)) { moved = moved || nx !== a.x; a.x = nx; } if (fits(a.x, ny)) { moved = moved || ny !== a.y; a.y = ny; } a.moving = moved; return true;
}

// ---------------------------------------------------------------- things to use. (x, y) in tiles, r = reach in pixels
const ITEMS = [
  { k: 'juez', x: 7, y: 6.6, name: 'Hablar con El Juez', at: [7, 7] }, { k: 'mando', x: 19, y: 4, name: 'Ver el estado de la temporada', at: [19, 4] }, { k: 'mando', x: 28, y: 4, name: 'Ver el estado de la temporada', at: [28, 4] },
  { k: 'tsunami', x: 41, y: 7.6, name: 'Mirar por el telescopio', at: [41, 7] }, { k: 'espejo', x: 3.2, y: 18.6, name: 'Cambiar de apariencia', at: [3, 18], r: 40 },
  { k: 'ideas', x: 18.5, y: 26, name: 'Abrir el tablero de ideas', at: [18, 26] }, { k: 'ranking', x: 28.5, y: 26, name: 'Abrir el ranking', at: [28, 26] },
  { k: 'arca', x: 42.5, y: 26.6, name: 'Ver quién sube al arca', at: [42, 26], r: 44 }, { k: 'rocola', x: 12.8, y: 33.6, name: 'Elegir la música', at: [12, 33] }, { k: 'cafe', x: 14.9, y: 33.6, name: 'Servirte un café', at: [14, 33] },
  { k: 'guia', x: 20.8, y: 35.4, name: 'Leer cómo se juega', at: [20, 35] }, { k: 'archivo', x: 40, y: 37.4, name: 'Pedirle a Mao las entregas', at: [40, 37], r: 40 },
  { k: 'sofa', x: 4, y: 35.4, name: 'Sentarte', at: [4, 35], r: 24 }, { k: 'sofa', x: 6, y: 35.4, name: 'Sentarte', at: [6, 35], r: 24 },
];
function nearest(a) {
  let best = null, bd = 1e9; const test = (x, y, r, it) => { const d = Math.hypot(a.x - x, a.y - 6 - y); if (d < r && d < bd) { bd = d; best = it; } };
  for (const it of ITEMS) test(it.x * T + 12, it.y * T + 6, it.r || 34, it);
  test(a.sx, a.desk.sy * T + 12, 30, { k: 'puesto', name: a.seat ? 'Dar trabajo a tu agente' : 'Usar tu puesto' });
  for (const b of Object.values(actors)) if (b !== a) test(b.x, b.y - 6, 26, { k: 'persona', id: b.p.id, name: `Ver a ${b.p.alias || b.p.name}` });
  return best;
}
function use(it) {
  if (!it) return; const a = actors[meId];
  if (a) { if (it.k === 'sofa') { a.x = it.x * T + 12; a.y = 35 * T + 5; a.sofa = true; a.dir = 'd'; Sound.fx('use'); return; }
    if (it.k === 'cafe') { FX.push({ a, txt: 'CAFÉ SERVIDO', t0: performance.now() }); a.cup = performance.now() + 9e4; Sound.fx('use'); return; }
    if (it.k === 'puesto') { a.x = a.sx; a.y = a.sy; a.seat = true; a.path = []; a.dir = 'u'; } }
  if (it.k === 'tsunami') return setView('tsunami'); emit('use', it.k, it);
}
function walkAndUse(it) { const a = actors[meId]; if (!a) return use(it); cam.free = false; go(a, it.at, () => { a.dir = 'u'; use(it); }); if (!a.path.length && a.then) { a.then = null; use(it); } }

// ---------------------------------------------------------------- camera
const fitZoom = () => Math.max(.25, Math.min(cv.width / PW, cv.height / PH));
const zoomSteps = () => [fitZoom(), ...[1, 2, 3, 4, 5, 6].filter(z => z > fitZoom() * 1.15 && z <= 3 * dpr)];
const homeZoom = () => { const want = 2 * dpr; return zoomSteps().reduce((b, z) => Math.abs(z - want) < Math.abs(b - want) ? z : b); };
function zoom(d) { const s = zoomSteps(); let i = 0; s.forEach((z, k) => { if (Math.abs(z - cam.tz) < Math.abs(s[i] - cam.tz)) i = k; }); cam.tz = s[Math.max(0, Math.min(s.length - 1, i + d))]; if (d < 0 && cam.tz === s[0]) cam.free = true; else if (!meId) cam.free = true; else if (d > 0) cam.free = false; }
function resize() { const r = cv.getBoundingClientRect(); dpr = Math.min(3, window.devicePixelRatio || 1); const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (cv.width === w && cv.height === h) return; const overview = !cam.tz || (cam.tz <= cam.fit * 1.02); cv.width = w; cv.height = h; cam.fit = fitZoom(); if (overview) cam.z = cam.tz = meId ? homeZoom() : fitZoom(); }
function moveCam(dt) {
  const a = actors[meId]; if (a && !cam.free) { const k = calm.matches ? 1 : 1 - Math.exp(-dt / 170); cam.x += (a.x - cam.x) * k; cam.y += (a.y - 14 - cam.y) * k; }
  cam.z += (cam.tz - cam.z) * (calm.matches ? 1 : 1 - Math.exp(-dt / 130)); if (Math.abs(cam.z - cam.tz) < .004) cam.z = cam.tz;
  const hw = cv.width / cam.z / 2, hh = cv.height / cam.z / 2, pad = 20; cam.x = hw * 2 >= PW ? PW / 2 : Math.max(hw - pad, Math.min(PW - hw + pad, cam.x)); cam.y = hh * 2 >= PH ? PH / 2 : Math.max(hh - pad, Math.min(PH - hh + pad, cam.y));
}
const toWorld = (px, py) => [(px - cv.width / 2) / cam.z + cam.x, (py - cv.height / 2) / cam.z + cam.y];

// ---------------------------------------------------------------- drawing
let TX = [];
const label = (x, y, txt, col, o = {}) => TX.push({ x, y, txt, col, ...o });
const px = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
function screens(t) {
  const I = Tsunami.info(S), w = (x, y, s, c, z = 10) => label(x, y, s, c, { size: z, plain: true, min: 1.6 });
  w(17 * T + 52, 36, `ESCUDO ${Math.round(I.shield * 100)}%`, '#ffd34a'); px(17 * T + 10, 46, 84, 5, '#2a2008'); px(17 * T + 10, 46, Math.round(84 * I.shield), 5, '#ffaa33');
  w(26 * T + 52, 36, I.arrived ? 'IMPACTO' : `${I.left} DÍAS`, '#7fe9ff', 13); w(26 * T + 52, 49, I.name.toUpperCase(), '#8fb9c4', 9);
  const X = 21.6 * T + 4; for (let i = 0; i < 26; i++) px(X + (i * 37 % 86), 31 + (i * 23 % 24), 1, 1, i % 3 ? '#4a5a6a' : '#ffd9a3'); const r = 6 + 16 * I.f; cx.strokeStyle = '#39b6c9'; cx.lineWidth = 1; cx.beginPath(); cx.arc(X + 10, 43, r, -.9, .9); cx.stroke(); px(X + 64, 41, 6, 5, '#ffaa33');
  // the observatory window: the real wave, closer every month
  const ox = 35 * T, oy = 28, ow = 11 * T, oh = 32; px(ox - 3, oy - 3, ow + 6, oh + 6, '#5b616a'); cx.save(); cx.beginPath(); cx.rect(ox, oy, ow, oh); cx.clip(); const g = cx.createLinearGradient(0, oy, 0, oy + oh); g.addColorStop(0, '#02040a'); g.addColorStop(1, '#0b2632'); cx.fillStyle = g; cx.fillRect(ox, oy, ow, oh);
  for (let i = 0; i < 40; i++) px(ox + (i * 71 % ow), oy + (i * 29 % 20), 1, 1, i % 4 ? 'rgba(255,217,163,.5)' : '#fff'); px(ox, oy + 24, ow, 8, '#06222c'); const wh = 5 + 24 * I.f, ww = 40 + 120 * I.f; cx.fillStyle = '#0f6f86'; cx.beginPath(); cx.moveTo(ox, oy + 26); cx.lineTo(ox, oy + 26 - wh); for (let x = 0; x <= ww; x += 3) cx.lineTo(ox + x, oy + 26 - wh * (1 - (x / ww) ** 1.6) - Math.sin(x * .2 + t / 500)); cx.lineTo(ox + ww, oy + 26); cx.fill();
  for (let x = 0; x < ww; x += 4) px(ox + x, Math.round(oy + 25 - wh * (1 - (x / ww) ** 1.6) - Math.sin(x * .2 + t / 500)), 3, 1, '#a6f1ff'); cx.restore(); for (const x of [ox + ow / 3, ox + ow * 2 / 3]) px(Math.round(x) - 2, oy, 4, oh, '#5b616a');
  px(62, 16 * T + 8, 52, 36, '#8a8f96'); px(62 + 3, 16 * T + 11, 46, 30, '#5d7d88'); px(62 + 6, 16 * T + 13, 9, 26, '#7fa3ae'); px(62 + 18, 16 * T + 13, 3, 26, '#7fa3ae');
}
function desk(a, t) { const d = a.desk, ceo = a.p.ceo, spr = ceo ? World.ceoDesk : World.deskSprite, x = d.x * T - 1, y = (d.y + 1) * T - 49; cx.drawImage(spr, x, y);
  const w = spr.width - 18, busy = working(a.p); if (busy) { px(x + 9, y + 5, w, 18, '#241503'); for (let i = 0; i < 5; i++) { const n = (S2.hash(a.p.id + i + Math.floor(t / 420)) % 34) + 8; px(x + 11, y + 7 + i * 3, Math.min(n, w - 6), 1, i % 3 ? '#ffaa33' : '#ffd9a3'); } } else if (!asleep(a.p)) { px(x + 11, y + 8, 14, 1, '#3f7f56'); px(x + 11, y + 11, 24, 1, '#2f5f41'); px(x + 11, y + 14, 9, 1, '#3f7f56'); } }
function person(a, t, dim) {
  const p = a.p, sit = (a.seat || a.sofa) && !a.moving, fr = a.moving ? Math.floor(a.walk / 7) % 4 : 0, spr = S2.sprite(lookOf(p), a.dir, fr, sit ? 'sit' : 'stand', p.ceo), x = Math.round(a.x) - 12, y = Math.round(a.y) - S2.FOOT;
  if (!sit) { cx.fillStyle = 'rgba(0,0,0,.38)'; cx.beginPath(); cx.ellipse(a.x, a.y - 1, 9, 3, 0, 0, 7); cx.fill(); }
  if (p.id === meId) { cx.strokeStyle = '#ffd34a'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(a.x, a.y - 1, 11, 4.5, 0, 0, 7); cx.stroke(); }
  cx.globalAlpha = dim ? .62 : 1; cx.drawImage(spr, x, y); if (a.seat && !a.moving) cx.drawImage(World.chairSprite, Math.round(a.x) - 11, Math.round(a.y) - 15); if (a.cup && t < a.cup) { px(x + 20, y + 24, 4, 4, '#e6e2d8'); px(x + 21, y + 24, 2, 1, '#3a1f10'); } cx.globalAlpha = 1;
}
const CAPS = []; for (const y of [19, 21, 23, 25]) for (const x of [44, 40, 45, 39, 46]) CAPS.push([x, y]);
let capsBlocked = 0;
function capsule(p, [x, y], arca) { const X = x * T + 1, Y = (y + 1) * T - 42, k = Math.min(1, pts(p) / arca), ok = k >= 1; px(X, Y, 22, 42, '#15181a'); px(X + 1, Y + 1, 20, 40, '#4a5158'); px(X + 1, Y + 1, 20, 1, '#8a929a'); px(X + 3, Y + 4, 16, 28, ok ? '#1d5a44' : '#101c1a'); const h = Math.round(28 * k); px(X + 3, Y + 32 - h, 16, h, ok ? '#3fb487' : '#23604c'); px(X + 5, Y + 6, 2, 20, 'rgba(210,255,235,.28)'); px(X + 3, Y + 35, 16, 3, '#17191b'); px(X + 4, Y + 36, Math.round(14 * k), 1, ok ? '#7bc88a' : '#ffaa33'); if (ok) cx.drawImage(S2.sprite(S2.codeOf(p), 'd', 0, 'stand', p.ceo), 0, 0, 24, 30, X, Y + 5, 22, 27); }
function holo(x, y, c, title, rows) { const X = x * T, Y = y * T - 62, w = 96, h = 46; cx.globalAlpha = .16; px(X, Y, w, h, c); cx.globalAlpha = .7; px(X, Y, w, 1, c); px(X, Y + h - 1, w, 1, c); cx.globalAlpha = 1; label(X + w / 2, Y + 7, title, c, { size: 10, plain: true, min: 1.6 }); rows.forEach((r, i) => label(X + w / 2, Y + 18 + i * 9, r, '#ffe7c2', { size: 9, plain: true, min: 1.6 })); }

// microphone beside the head: grey and crossed = listening, gold = open, green with waves = talking
function micMark(a, t) { const x = Math.round(a.x) + 13, y = Math.round(a.y) - 38, talk = a.talk > t, c = talk ? '#9be3a8' : a.voice === 2 ? '#ffd34a' : '#8f979e'; px(x - 2, y - 2, 11, 14, 'rgba(8,7,6,.86)'); px(x + 2, y, 3, 6, c); px(x, y + 4, 1, 3, c); px(x + 6, y + 4, 1, 3, c); px(x + 1, y + 7, 5, 1, c); px(x + 3, y + 8, 1, 2, c); if (a.voice === 1) for (let i = 0; i < 8; i++) px(x + i, y + 8 - i, 1, 1, '#ff7a6b'); if (talk) { const k = calm.matches ? 1 : Math.floor(t / 160) % 2; px(x + 10, y + 1, 1, 5, c); if (k) px(x + 12, y - 1, 1, 9, c); } }

function drawStation(t) {
  const z = cam.z, ox = Math.round(cv.width / 2 - cam.x * z), oy = Math.round(cv.height / 2 - cam.y * z); TX = [];
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.fillStyle = '#040506'; cx.fillRect(0, 0, cv.width, cv.height); cx.setTransform(z, 0, 0, z, ox, oy);
  cx.drawImage(World.base, 0, 0); screens(t);
  const L = [], add = (b, f) => L.push([b, f]), all = Object.values(actors), arca = Tsunami.info(S).arca;
  for (const p of World.props) add(p.base, () => cx.drawImage(p.c, p.x, p.y));
  for (const a of all) { add((a.desk.y + 1) * T - 2, () => desk(a, t)); if (!(a.seat && !a.moving)) add(a.sy - 6, () => cx.drawImage(World.chairSprite, Math.round(a.sx) - 11, Math.round(a.sy) - 15)); add(a.y + (a.sofa ? 30 : 0), () => person(a, t, asleep(a.p))); }
  S.players.slice(0, CAPS.length).forEach((p, i) => add((CAPS[i][1] + 1) * T, () => capsule(p, CAPS[i], arca)));
  add(5 * T, () => cx.drawImage(S2.juez(t), 7 * T - 15, 5 * T - 38 + 4)); add(36 * T, () => cx.drawImage(S2.mao(calm.matches ? 0 : t), 40 * T - 14, 36 * T - 38 + 4));
  L.sort((a, b) => a[0] - b[0]); for (const [, f] of L) f();
  cx.globalCompositeOperation = 'multiply'; cx.imageSmoothingEnabled = true; cx.drawImage(World.light, 0, 0, PW, PH); cx.globalCompositeOperation = 'lighter';
  for (const a of all) if (working(a.p)) { const x = a.sx, y = a.desk.y * T - 8, r = cx.createRadialGradient(x, y, 2, x, y, 62); r.addColorStop(0, 'rgba(255,170,51,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = r; cx.fillRect(x - 62, y - 62, 124, 124); }
  cx.globalCompositeOperation = 'source-over'; cx.imageSmoothingEnabled = false;
  const rank = [...S.players].sort((a, b) => pts(b) - pts(a)).slice(0, 3), ideas = S.players.filter(p => p.idea), voting = ideas.filter(p => p.ideaStatus === 'auditoria').length;
  holo(27, 25.6, '#ffaa33', 'RANKING', rank.map((p, i) => `${i + 1}. ${(p.alias || p.name).slice(0, 10)} · ${pts(p)}`)); holo(17, 25.6, '#ffd34a', 'IDEAS', [`${ideas.length} registradas`, `${voting} en votación`, `${ideas.filter(p => p.ideaStatus === 'aprobada').length} aprobadas`]);
  if (meId && near && near.at) { const y = near.y * T - 34 + (calm.matches ? 0 : Math.sin(t / 260) * 2), x = near.x * T + 12; px(x - 3, y, 6, 6, '#190f02'); px(x - 2, y + 1, 4, 4, '#ffd34a'); }
  for (const a of all) if (a.voice) micMark(a, t);
  label(7 * T, 5 * T - 40, 'EL JUEZ', '#d9b98a'); label(40 * T, 36 * T - 41, 'MAO MERIN', '#ffd34a');
  for (const a of all) { const p = a.p, me = p.id === meId, zz = asleep(p); label(a.x, a.y + 7, (p.alias || p.name).toUpperCase() + (p.ceo ? ' · CEO' : ''), me ? '#ffffff' : a.online ? '#a9efb6' : p.ceo ? '#ffd34a' : zz ? '#a08a68' : '#ffd9a3', { me, on: a.online });
    if (zz && !a.moving) { const k = calm.matches ? 2 : Math.floor(t / 800) % 3; label(a.x + 12 + k * 2, a.y - 36 - k * 4, 'z'.repeat(k + 1), '#a08a68', { plain: true, size: 11 }); }
    const say = working(p) ? clean(p.workingOn) || 'Trabajando' : audited(p) ? 'El Juez revisa su idea' : recent(p.lastActive, 216e5) ? clean(p.status) : ''; if (say) label(a.x, a.y - 43 - (p.ceo ? 6 : 0), say.length > 30 ? say.slice(0, 29) + '…' : say, '#190f02', { bubble: true }); }
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i], age = (t - f.t0) / 1000; if (age > 4) { FX.splice(i, 1); continue; } label(f.a.x, f.a.y - 52 - age * 7, f.txt, '#9be3a8', { size: 13 }); }
  if (z < 1.6 * dpr || cam.free) for (const r of World.ROOMS) if (r.id !== 'pasillo') label((r.x + r.w / 2) * T, (r.y - 1.45) * T, r.name.toUpperCase(), '#f0c98a', { size: 12, room: true });
  text(z, ox, oy);
}
// names at screen resolution so they stay sharp; bubbles rise until they are clear of other text, or are dropped
function text(z, ox, oy) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.textAlign = 'center'; cx.textBaseline = 'middle'; const boxes = [], hit = r => boxes.some(o => r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]), base = Math.max(13 * dpr, Math.min(19 * dpr, 9 * z));
  const at = q => [ox + q.x * z, oy + q.y * z], order = q => q.me ? 0 : q.room ? 1 : 2;
  for (const q of TX.filter(q => q.plain)) { if (q.min && z < q.min) continue; const [x, y] = at(q); cx.font = `${Math.round((q.size || 10) * z)}px VT323`; cx.fillStyle = q.col; cx.fillText(q.txt, Math.round(x), Math.round(y)); }
  for (const q of TX.filter(q => !q.plain && !q.bubble).sort((a, b) => order(a) - order(b))) { const f = Math.round(base * ((q.size || 11) / 11)); cx.font = f + 'px VT323'; const [x, y0] = at(q), dot = q.on ? f * .55 : 0, w = cx.measureText(q.txt).width + f * .55 + dot, h = f * .95; let y = y0, n = 0; while (hit([x - w / 2, y - h / 2, w, h]) && n < 4) { y += h + 1; n++; } if (n === 4 && !q.me) continue; boxes.push([x - w / 2, y - h / 2, w, h]);
    cx.fillStyle = q.me ? '#7a4a08' : 'rgba(8,7,6,.86)'; cx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); if (dot) { const d = Math.round(f * .36); cx.fillStyle = '#4fe07a'; cx.fillRect(Math.round(x - w / 2 + f * .28), Math.round(y - d / 2), d, d); } cx.fillStyle = q.col; cx.fillText(q.txt, Math.round(x + dot / 2), Math.round(y + 1)); }
  if (z < 1.2 * dpr) return; cx.font = Math.round(base) + 'px VT323';
  for (const q of TX.filter(q => q.bubble).sort((a, b) => b.y - a.y)) { const [x, y0] = at(q), w = cx.measureText(q.txt).width + base * .8, h = base * 1.15; let y = y0, n = 0; while (hit([x - w / 2 - 2, y - h / 2 - 1, w + 4, h + 2]) && n < 3) { y -= h + 3; n++; } if (hit([x - w / 2 - 2, y - h / 2 - 1, w + 4, h + 2])) continue; boxes.push([x - w / 2, y - h / 2, w, h]); cx.fillStyle = '#ffd9a3'; cx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); cx.fillRect(Math.round(x - 2 * dpr), Math.round(y + h / 2), 4 * dpr, 4 * dpr); cx.fillStyle = q.col; cx.fillText(q.txt, Math.round(x), Math.round(y + 1)); }
}
// a still of the whole station, for the tsunami view and the small map
const mini = document.createElement('canvas'); mini.width = PW / 4; mini.height = PH / 4;
function paintMini() { const g = mini.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.drawImage(World.base, 0, 0, mini.width, mini.height); for (const p of World.props) g.drawImage(p.c, p.x / 4, p.y / 4, p.c.width / 4, p.c.height / 4); g.globalCompositeOperation = 'multiply'; g.drawImage(World.light, 0, 0, mini.width, mini.height); g.globalCompositeOperation = 'source-over'; }

function setView(v) { if (view === v) return; view = v; fade = 1; keys.clear(); if (v === 'tsunami') Sound.fx('wave'); else Sound.fx('close'); emit('view', v); }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(60, t - last); last = t; if (!S) return; resize();
  if (S.players.length > capsBlocked) { for (const [x, y] of CAPS.slice(capsBlocked, S.players.length)) World.blockTile(x, y); capsBlocked = S.players.length; }
  const me = actors[meId];
  for (const a of Object.values(actors)) { if (a === me) { if (view !== 'station' || !steer(a, dt)) follow(a, dt, .105); } else if (a.live) remote(a, dt); else { routine(a, t); follow(a, dt, .046); } if (a.moving) a.walk += dt * (a === me || a.live ? .055 : .035); }
  if (me) { if (me.moving) { stepAcc += dt; if (stepAcc > 270) { stepAcc = 0; Sound.fx('step'); } } const r = World.roomAt(...tileOf(me)), id = r ? r.id : roomId; if (id !== roomId) { if (roomId) Sound.fx('door'); roomId = id; Sound.room(id); emit('room', r); }
    const n = me.moving && me.path.length ? null : nearest(me), key = n ? n.k + (n.id || '') + n.name : ''; if (key !== (near ? near.k + (near.id || '') + near.name : '')) { near = n; emit('prompt', n); } }
  moveCam(dt); if (view === 'tsunami') Tsunami.draw(cv, cx, S, mini, t, dt, dpr); else drawStation(t);
  if (fade > 0) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = `rgba(3,2,1,${fade.toFixed(3)})`; cx.fillRect(0, 0, cv.width, cv.height); fade = Math.max(0, fade - dt / 420); }
  emit('frame', t);
}

// ---------------------------------------------------------------- input
const KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]');
addEventListener('keydown', e => { if (e.key === 'Escape' && view === 'tsunami') return setView('station'); if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYMAP[e.code]; const inList = e.target.closest && e.target.closest('.side'); if (k && meId && view === 'station' && !(inList && e.code.startsWith('Arrow'))) { keys.add(k); e.preventDefault(); } if (e.code === 'KeyE' && near && view === 'station') use(near); if (e.key === '+') zoom(1); if (e.key === '-') zoom(-1); });
addEventListener('keyup', e => keys.delete(KEYMAP[e.code])); addEventListener('blur', () => keys.clear());
const touches = new Map(); let drag = null, pinch = 0;
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, at(e)); drag = { p: at(e), cx: cam.x, cy: cam.y, moved: false }; pinch = 0; });
cv.addEventListener('pointermove', e => { const p = at(e); if (!touches.has(e.pointerId)) { hoverAt(p); return; } touches.set(e.pointerId, p); if (view !== 'station') return;
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { if (d / pinch > 1.3) { zoom(1); pinch = d; } else if (d / pinch < .75) { zoom(-1); pinch = d; } } else pinch = d; if (drag) drag.moved = true; return; }
  if (drag) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (Math.hypot(dx, dy) > 8 * dpr) drag.moved = true; if (drag.moved) { cam.free = true; cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; } } });
const lift = e => { touches.delete(e.pointerId); if (!drag) return; const d = drag; if (!touches.size) drag = null; if (!d.moved && e.type === 'pointerup') tap(at(e)); };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
cv.addEventListener('wheel', e => { e.preventDefault(); if (view === 'tsunami') return; const now = performance.now(); if (now - (cv._w || 0) < 160) return; cv._w = now; zoom(e.deltaY > 0 ? -1 : 1); }, { passive: false });
function target(p) { const [x, y] = toWorld(...p); for (const a of Object.values(actors)) if (a.p.id !== meId && Math.abs(a.x - x) < 13 && y < a.y + 10 && y > a.y - 40) return { k: 'persona', id: a.p.id }; let best = null, bd = 40; for (const it of ITEMS) { const d = Math.hypot(it.x * T + 12 - x, it.y * T - 14 - y); if (d < bd) { bd = d; best = it; } } const me = actors[meId]; if (me && Math.hypot(me.sx - x, me.sy - 20 - y) < 34) return { k: 'puesto', at: [me.desk.sx, me.desk.sy], name: 'Usar tu puesto' }; return best; }
function hoverAt(p) { if (view !== 'station' || !S) { cv.style.cursor = 'pointer'; return; } hover = target(p); cv.style.cursor = hover ? 'pointer' : 'default'; }
function tap(p) { if (view === 'tsunami') return setView('station'); if (!S) return; const it = target(p); if (it && it.k === 'persona') return emit('use', 'persona', it); if (it) return walkAndUse(it); const me = actors[meId]; if (!me) return; const [x, y] = toWorld(...p), tx = Math.floor(x / T), ty = Math.floor(y / T), n = World.free(tx, ty) ? [tx, ty] : World.nearest(tx, ty); if (n) { cam.free = false; go(me, n); } }

window.Game = {
  on, sync, setView, zoom, use: () => use(near), pts, lvl, working, audited, asleep, clean, lookOf, recent, actors, mini, cam, ITEMS,
  get state() { return S; }, get view() { return view; }, get me() { return meId; }, get room() { return meId ? roomId : ''; }, sendHome(id) { const a = actors[id]; if (a && id !== meId) { a.live = null; a.sofa = null; toSeat(a); } }, get near() { return near; }, get overview() { return cam.tz <= fitZoom() * 1.05; },
  enter(id) { meId = id && actors[id] ? id : null; near = null; roomId = ''; const a = actors[meId]; if (a) { a.path = []; a.then = null; a.goingHome = false; a.party = 0; cam.free = false; cam.x = a.x; cam.y = a.y; resize(); cam.tz = homeZoom(); } else { cam.free = true; cam.tz = fitZoom(); } emit('prompt', null); },
  tryLook(id, code) { preview = id && code ? { id, code } : null; },
  walkTo(roomIdent) { const r = World.ROOMS.find(q => q.id === roomIdent), a = actors[meId]; if (!r) return; if (view !== 'station') setView('station'); const taken = (x, y) => Object.values(actors).some(b => { if (b === a) return false; const [bx, by] = tileOf(b); return Math.abs(bx - x) < 2 && Math.abs(by - y) < 2; }); let c = World.nearest(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)); for (let i = 0; i < 24; i++) { const x = Math.floor(r.x + 1 + Math.random() * (r.w - 2)), y = Math.floor(r.y + 1 + Math.random() * (r.h - 2)); if (World.free(x, y) && !taken(x, y)) { c = [x, y]; break; } } if (a) { cam.free = false; go(a, c); } else { cam.free = true; cam.x = (r.x + r.w / 2) * T; cam.y = (r.y + r.h / 2) * T; cam.tz = Math.max(cam.tz, homeZoom()); } },
  focus(id) { const a = actors[id]; if (a) { cam.free = true; cam.x = a.x; cam.y = a.y; cam.tz = homeZoom(); } }, press(k, v) { v ? keys.add(k) : keys.delete(k); },
  start() { paintMini(); requestAnimationFrame(frame); },
};
})();
