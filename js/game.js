// The living part: camera, the member's own character, everyone else's routines, things to use, and drawing.
(() => {
const { T, W, H, PW, PH, STAGE, FOUR, CHESS, TELE } = World, S2 = Sprites;
const cv = document.getElementById('st'), main = cv.getContext('2d'); let cx = main;   // cx points elsewhere only while the wall screens are painted for the first-person view
// less motion: what the device asks for, unless the person chose otherwise in the sound panel
const asksLess = matchMedia('(prefers-reduced-motion: reduce)'); let motionPick = null; try { motionPick = localStorage.getItem('lacarrera.motion'); } catch { /* private mode */ }
const calm = { get matches() { return motionPick ? motionPick === 'less' : asksLess.matches; }, get asked() { return asksLess.matches; }, full(v) { motionPick = v ? 'full' : 'less'; try { localStorage.setItem('lacarrera.motion', motionPick); } catch { /* private mode */ } } };
let S = null, meId = null, preview = null, view = 'station', fade = 0;
const actors = {}, keys = new Set(), FX = [], seen = new Set();
const cam = { x: 24 * T, y: 20 * T, z: 0, tz: 0, free: false };
const pads = { t: 0, b: 0, l: 0, r: 0 }, show = { clock: '', count: 0, dim: false, board: null, chess: null, top: [], juke: false, tv: null };   // tv: null without connection, true with a video on. Set by salon.js, juegos.js, rocola.js and tele.js: room taken by their panels, and what the Salon displays
let scene = false, dimK = 0, first = false, ang = 0, looked = false;   // scene: the camera frames the stage; first: first-person view, looking towards ang; looked: they chose where to look, so walking no longer turns the view
let near = null, nearKey = '', roomId = '', hover = null, last = performance.now(), dpr = 1, stepAcc = 0;
let ghost = null;                           // fantasma.js: the body of whoever has not said who they are. It is not one of the actors: only this screen knows it
const self = () => actors[meId] || ghost, IDENT = { k: 'identificar', name: 'Identificarme' };
const faint = a => !play && !a.online && !!(window.Live && Live.linked);   // whoever is not connected is see-through. Without the relay it is not known, so nobody is
function haunt(v) {
  if (!v === !ghost || (v && meId)) return; near = null; emit('prompt', null);
  if (!v) { ghost = null; roomId = ''; if (!meId && !scene && !tele) { cam.free = true; cam.tz = fitZoom(); } emit('haunt', false); return; }
  const [x, y] = foot(...World.nearest(24, 36)), who = 'Sin identificar'; ghost = { p: { id: '_fantasma', name: who, alias: who }, spirit: true, art: (...q) => Fantasma.art(...q), fx: { up: 3 }, x, y, sx: x, sy: y, dir: 'u', path: [], then: null, seat: false, walk: 0 };
  if (!scene && !tele) { cam.free = false; cam.x = x; cam.y = y; resize(); cam.tz = homeZoom(); } emit('haunt', true);
}
let guest = null, away = null;              // guest: alien.js, while he is here; away: whoever he took, until they come back
const taken = a => !!a.gone || (!!away && !a.online && a.p.id !== meId && !away.here.includes(a.p.id) && !away.back.includes(a.p.id) && !(Date.parse(a.p.joined) > away.at));   // whoever joined later was never taken
let tele = null, stood = null;              // watching the television of the Salon: {x, y, z}, where its picture goes on the canvas and how big; stood: where this person was then
let play = null, stick = null;               // play: impostor.js, while this person plays it: who is drawn, what can be used and how far they see; stick: where a finger pushes them
const on = {};                              // callbacks set by ui.js: use(kind, data), room(room), prompt(item), pick(id)
const emit = (k, ...a) => on[k] && on[k](...a);

// ---------------------------------------------------------------- game facts
let scores = new Map(), boardRows = [], capsules = [], looks = new WeakMap(), catalogue = null;
const pts = p => scores.get(p) ?? Tsunami.points(p, S.rules);
const lvl = x => 1 + Math.floor(Math.sqrt(x / 5));
const recent = (t, ms) => !!t && Date.now() - new Date(t) < ms;
const working = p => !!p.working && recent(p.workingSince, p.ceo ? 75e5 : 12e5);   // the CEO's can take two hours
const audited = p => !!p.auditing && recent(p.auditingSince, 12e5);
const asleep = p => !p.ceo && !(actors[p.id] && (actors[p.id].online || actors[p.id].held)) && !working(p) && !recent(p.lastActive, 3 * 864e5);
const clean = s => String(s ?? '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, '').replace(/\s*\[MENSAJE CITADO\][\s\S]*$/, '').replace(/\s{2,}/g, ' ').trim();
function prepareLooks() {
  catalogue = S2.cat; looks = new WeakMap(); worn.clear(); vats.clear();
  if (S && catalogue) for (const p of S.players) looks.set(p, preview && preview.id === p.id && S2.decode(preview.code) ? preview.code : S2.codeOf(p));
}
const lookOf = p => { if (catalogue !== S2.cat) prepareLooks(); return looks.get(p) ?? S2.codeOf(p); };
const worn = new Map(), dress = p => { const code = lookOf(p); let d = worn.get(code); if (!d) { if (worn.size > 200) worn.clear(); worn.set(code, d = S2.decode(code)); } return d; };

// ---------------------------------------------------------------- people
const foot = (tx, ty) => [tx * T + 12, ty * T + 18];
const tileOf = a => [Math.floor(a.x / T), Math.floor((a.y - 4) / T)];
// By their order in the list and nothing else: two people who loaded the page at different times must see the same places.
const places = (people, slots) => new Map(people.slice(0, slots.length).map((p, i) => [p.id, slots[i]]));
const deskBase = p => p.ceo ? World.ceoDesk : World.deskSprite;
function updateMark(a) {
  const p = a.p, base = deskBase(p), paid = p.stats.clientes > 0, unit = S.rules.cop_por_punto, rest = unit > 0 ? Math.max(0, Number(p.stats.cop) || 0) % unit : 0;
  const m = a.mark; if (m && m.base === base && m.paid === paid && m.rest === rest && m.unit === unit) return;
  a.mark = { base, paid, rest, unit, c: S2.markDesk(base, paid, rest ? rest / unit : 0) };
}
function sync(state) {
  S = state; scores = Tsunami.prepare(S); prepareLooks(); boardRows = buildBoards();
  const crew = S.players.filter(p => !p.ceo), desks = places(crew, World.DESKS), caps = places(S.players, CAPS);
  capsules = S.players.filter(p => caps.has(p.id)).map(p => ({ p, at: caps.get(p.id) }));
  World.placeDesks(crew.length, capsules.map(q => q.at));
  for (const p of S.players) {
    const d = p.ceo ? World.CEO_SEAT : desks.get(p.id) || World.DESKS[crew.indexOf(p) % World.DESKS.length], cxp = p.ceo ? 24 * T : d.sx * T + 12;
    let a = actors[p.id]; if (!a) { a = actors[p.id] = { x: cxp, y: d.sy * T + 14, dir: 'u', path: [], next: performance.now() + 2e3 + Math.random() * 9e3, seat: true, walk: 0 }; }
    const changed = a.desk && a.desk !== d, sitting = a.seat && !a.moving && !a.path.length && !a.sofa && !a.chair && a.x === a.sx && a.y === a.sy;
    a.p = p; a.desk = d; a.cap = caps.get(p.id); a.sx = cxp; a.sy = d.sy * T + 14; updateMark(a);
    if (changed && sitting && !a.live && !a.held && !play) { a.x = a.sx; a.y = a.sy; }
    if (!play && !a.live && !a.held && a.path.length && ((changed && (a.goingHome || a.hurry)) || a.path.some(t => !World.free(...t)))) {
      const home = a.goingHome || a.hurry, dest = home ? [d.sx, d.sy] : a.path[a.path.length - 1], [x, y] = tileOf(a);
      a.path = World.path(x, y, ...dest);
      if (!a.path.length) { const then = a.then; a.then = null; a.goingHome = a.hurry = false; if (then && x === dest[0] && y === dest[1]) then(); }
    }
  }
  for (const id of Object.keys(actors)) if (!S.players.some(p => p.id === id)) delete actors[id];
  for (const a of Object.values(actors)) { const g = a.p.lastGain; if (!g || !g.pts) continue; const k = a.p.id + g.t; if (seen.has(k)) continue; seen.add(k);
    if (recent(g.t, 9e5)) { FX.push({ a, txt: `+${g.pts} PTS`, t0: performance.now() }); Sound.fx('points'); if (a.p.id !== meId && !a.live) { a.party = performance.now() + 14e3; go(a, World.SPOTS.ranking); } } }
}
function go(a, [tx, ty], then) { if (a === self()) looked = false; const [x, y] = tileOf(a); a.path = World.path(x, y, tx, ty); a.seat = a.hurry = a.goingHome = false; a.sofa = a.chair = a.goal = null; a.then = then || null; return a.path.length > 0; }
function toSeat(a) {
  if (a.seat || (a.goingHome && a.path.length)) return;
  const land = () => { a.x = a.sx; a.y = a.sy; a.seat = true; a.goingHome = false; a.dir = 'u'; };
  if (go(a, [a.desk.sx, a.desk.sy], land)) { a.goingHome = true; return; }
  a.then = null; const [x, y] = tileOf(a); if (x === a.desk.sx && y === a.desk.sy) land();
}
const HAUNTS = [[2, 37], [13, 36], [14, 43], [19, 26], [28, 26], [23, 26], [42, 6], [37, 8], [40, 38], [24, 14], [42, 22], [7, 26], [24, 35], [14, 14], [34, 13]];
const byStage = q => q[0] < 16 && q[1] > 31;
function routine(a, now) {   // everyone except the visitor's own character
  if (taken(a)) { Object.assign(a, { path: [], then: null, goingHome: false, x: a.sx, y: a.sy, dir: 'u', seat: true }); return; }
  if (show.dim && !a.seat && !a.goingHome && (byStage(tileOf(a)) || byStage(a.path[a.path.length - 1] || [0, 0]))) return toSeat(a);   // nobody wanders through a debate
  if (a.path.length) return;
  if (working(a.p) || asleep(a.p)) return toSeat(a);
  if (audited(a.p)) { const [x, y] = tileOf(a), [jx, jy] = World.SPOTS.juez; if (Math.abs(x - jx) + Math.abs(y - jy) > 1) go(a, World.SPOTS.juez, () => { a.dir = 'u'; }); return; }
  if (a.party && now < a.party) return; a.party = 0;
  if (now < a.next) return; a.next = now + 9e3 + Math.random() * 2e4;
  if (!a.seat && Math.random() < .55) return toSeat(a);
  if (Math.random() < .5) { const L = HAUNTS.slice(show.dim ? 3 : 0), h = L[Math.random() * L.length | 0], t = World.nearest(h[0] + (Math.random() * 3 | 0) - 1, h[1] + (Math.random() * 3 | 0) - 1); if (t) go(a, t, () => { a.dir = 'dlr'[Math.random() * 3 | 0]; }); }
}
// someone connected from another device, along the trail they really walked. They are drawn a moment behind, so there is
// always a next step to walk to; how far behind depends on how unevenly their messages arrive, and changes slowly
function remote(a, t, dt) {
  const tr = a.live, want = 135 + Math.min(340, tr.late || 0); a.lag = a.lag == null ? want : a.lag + Math.max(-dt * .05, Math.min(dt * .25, want - a.lag)); const at = t - a.lag; a.path = []; a.then = null; a.goingHome = false; a.party = 0; while (tr.length > 1 && tr[1].t <= at) tr.shift();
  const p = tr[0], q = tr[1]; let { x, y } = p; if (q && Math.hypot(q.x - x, q.y - y) < 110) { const k = Math.max(0, Math.min(1, (at - p.t) / (q.t - p.t))); x += (q.x - x) * k; y += (q.y - y) * k; }
  if (Math.hypot(x - a.x, y - a.y) > .2) a.stepT = t + 110; a.x = x; a.y = y; a.moving = t < (a.stepT || 0); a.dir = (q || p).d; const rest = a.moving ? 0 : p.s; a.seat = rest === 1; a.sofa = rest === 2; a.chair = rest === 3;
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
function rise(a) { a.path = []; a.then = a.goal = null; a.goingHome = a.hurry = false; if (a.seat || a.sofa || a.chair || !fits(a.x, a.y)) { a.seat = false; a.sofa = a.chair = null; const n = World.nearest(...tileOf(a)); if (n) [a.x, a.y] = foot(...n); } }
function stride(a, dx, dy, dt, speed) { const k = speed * dt / Math.hypot(dx, dy), nx = a.x + dx * k, ny = a.y + dy * k; let moved = false; if (fits(nx, a.y)) { moved = nx !== a.x; a.x = nx; } if (fits(a.x, ny)) { moved = moved || ny !== a.y; a.y = ny; } a.moving = moved; return true; }
function steer(a, dt) {
  let dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0); if (!dx && !dy && stick) [dx, dy] = stick; if ((!dx && !dy) || (play && play.still)) return false;
  cam.free = false; rise(a); a.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); return stride(a, dx, dy, dt, .105);
}
// first person, as in the fight with the alien: the mouse looks once it is caught with a click, W and S walk, A and D step sideways and the side
// arrows turn; with the fingers, the left one walks and the right one looks. Starting and stopping take a moment, so the view does not jerk
const PACE = .122, reach = (v, a, b) => Math.max(a, Math.min(b, v)); let aimed = false, freed = -1e9, pitch = 0, joy = null, eyeing = null, held = null, vf = 0, vs = 0, sway = 0;   // aimed: the mouse is caught; joy, eyeing: the finger that walks and the one that looks; held: the button of the mouse; vf, vs: speed forwards and sideways
const swing = (dx, dy) => { ang += dx; looked = true; pitch = reach(pitch - dy * cv.width / cv.height / (cv.width > cv.height ? 1.48 : 1.2), -.34, .36); };
const letGo = () => { if (document.pointerLockElement === cv) document.exitPointerLock(); joy = eyeing = held = null; vf = vs = 0; };
function catchMouse() { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* without it, dragging turns the view */ } }
document.addEventListener('pointerlockchange', () => { const v = document.pointerLockElement === cv; if (v === aimed) return; aimed = v; held = null; if (!v) freed = performance.now(); emit('aim', v); });
function use1() { const q = FP.pick(cv.width / 2, cv.height * eyeLine()), a = actors[meId], b = actors[q.id]; if (a && b && Math.hypot(b.x - a.x, b.y - a.y) < 260) return emit('use', 'persona', { id: q.id }); if (q.item) return walkAndUse(q.item); if (near && near.k !== 'persona') use(near); }   // what they are looking at, or what they have at hand
const heading = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 }, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), dirOf = a => { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) ? (c > 0 ? 'r' : 'l') : (s > 0 ? 'd' : 'u'); };
function steerFirst(a, dt) {
  const k = (...c) => (c.some(q => codes.has(q)) ? 1 : 0), turn = k('ArrowRight') - k('ArrowLeft'), f = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), s = k('KeyD') - k('KeyA'), q = joy && joy.on, F = q ? -joy.dy : f, S1 = q ? joy.dx : s, m = Math.hypot(F, S1), go1 = m > .08, rest = a.path.length || a.seat || a.sofa || a.chair; ang += turn * dt * .0026; if (turn) looked = true;
  if (!go1 && rest) { vf = vs = 0; return false; } const e = calm.matches ? 1 : 1 - Math.exp(-dt / 70), n = Math.max(1, m); vf += ((go1 ? F / n : 0) - vf) * e; vs += ((go1 ? S1 / n : 0) - vs) * e; const v = Math.min(1, Math.hypot(vf, vs));
  if (!go1 && v < .07) { vf = vs = 0; if (looked) a.dir = dirOf(ang); return false; }
  if (go1) rise(a); a.dir = dirOf(ang); return stride(a, Math.cos(ang) * vf - Math.sin(ang) * vs, Math.sin(ang) * vf + Math.cos(ang) * vs, dt, (play ? .1 : PACE) * v);   // in a game everybody walks at the same pace
}
function setFirst(v) { v = !!v && !!actors[meId] && !play; if (v === first) return; first = v; fine.reset(); letGo(); pitch = 0; keys.clear(); codes.clear(); fade = 1; cam.free = false; if (v) { const a = actors[meId]; ang = a.chair && a.chair.look != null ? a.chair.look : heading[a.dir]; if (view !== 'station') setView('station'); } Sound.fx('open'); emit('first', v); }

// ---------------------------------------------------------------- things to use. (x, y) in tiles, r = reach in pixels
const ITEMS = [
  { k: 'juez', x: 7, y: 6.6, name: 'Hablar con El Juez', at: [7, 7] }, { k: 'mando', x: 19, y: 4, name: 'Ver el estado de la temporada', at: [19, 4] }, { k: 'mando', x: 28, y: 4, name: 'Ver el estado de la temporada', at: [28, 4] },
  { k: 'tsunami', x: 41, y: 7.6, name: 'Mirar por el telescopio', at: [41, 7] }, { k: 'espejo', x: 3.2, y: 18.6, name: 'Cambiar de apariencia', at: [3, 18], r: 40 },
  { k: 'ideas', x: 18.5, y: 26, name: 'Abrir el tablero de ideas', at: [18, 26] }, { k: 'ranking', x: 28.5, y: 26, name: 'Abrir el ranking', at: [28, 26] },
  { k: 'arca', x: 42.5, y: 26.6, name: 'Ver quién sube al arca', at: [42, 26], r: 44 }, { k: 'bell', x: 7, y: 32.2, name: 'Tocar la campana', at: [7, 32], r: 26 },
  { k: 'tele', x: 3, y: 32.2, r: 36, get name() { return tele ? 'Dejar la tele' : show.tv ? 'Ver la tele' : 'Poner un video'; }, get off() { return show.tv == null; }, get at() { return front(); } },
  { k: 'arcade', x: 8.2, y: 33.5, name: 'Jugar Rompeolas', at: [8, 33] }, { k: 'rocola', x: 12.2, y: 33.5, get name() { return window.Live && Live.music ? 'Poner una canción' : 'Elegir la música'; }, at: [12, 33] }, { k: 'cafe', x: 14.3, y: 33.5, name: 'Servirte un café', at: [14, 33] },
  { k: 'four', x: 9, y: 35.3, name: 'Jugar cuatro en línea', at: [9, 35], r: 28 }, { k: 'four', x: 12, y: 35.3, name: 'Jugar cuatro en línea', at: [12, 35], r: 28 }, { k: 'chess', x: 4.5, y: 36.3, name: 'Jugar ajedrez', at: [4, 37], r: 38 }, { k: 'stage', x: 8, y: 36.6, name: 'Usar el escenario', at: [8, 36], r: 30 },
  { k: 'guia', x: 20.8, y: 35.4, name: 'Leer cómo se juega', at: [20, 35] }, { k: 'archivo', x: 40, y: 37.4, name: 'Pedirle a Mao las entregas', at: [40, 37], r: 40 },
  ...Bots.LIST.map(b => ({ k: 'bot', id: b.id, x: b.x / T - .5, y: b.desk[1], name: b.on ? 'Pedirle un trabajo a este bot' : 'Ver qué hace este bot', at: [Math.floor(b.x / T), b.desk[1] + 1], r: 40 })),
  { k: 'sofa', x: 3.6, y: 35.2, name: 'Sentarte', at: [3, 35], r: 22, sit: 98 }, { k: 'sofa', x: 5.4, y: 35.2, name: 'Sentarte', at: [5, 35], r: 22, sit: 142 },
];
// a place in front of the television. Whoever stands on one keeps it, although others walk by; the rest take the first where nobody is or is going to be
function front() {
  const L = [[3, 33], [4, 33], [2, 33]], me = actors[meId], on = (q, [x, y]) => Math.abs(q.x - x * T - 12) < 12 && Math.abs(q.y - y * T - 18) < 14, rest = Object.values(actors).filter(a => a !== me), mine = me && !me.path.length && L.find(s => on(me, s));
  if (mine && !rest.some(a => !a.moving && on(a, mine))) return mine;
  return L.find(s => !rest.some(a => on(a, s) || (a.live && on(a.live[a.live.length - 1], s)))) || L[0];
}
function nearest(a) {
  if (play) return play.near(a);
  if (a.chair && show.dim) return null;   // sitting in a debate
  let best = null, bd = 1e9; const test = (x, y, r, it) => { const d = Math.hypot(a.x - x, a.y - 6 - y); if (d < r && d < bd) { bd = d; best = it; } };
  const shy = window.Fantasma && Fantasma.prey(); for (const it of ITEMS) if (!it.off && !(shy && it.k === 'ultron')) test(it.x * T + 12, it.y * T + 6, it.r || 34, it);
  test(a.sx, a.desk.sy * T + 12, 30, { k: 'puesto', name: 'Abrir tu terminal' });
  for (const b of Object.values(actors)) if (b !== a) test(b.sx, b.desk.sy * T + 12, 26, { k: 'terminal', id: b.p.id, name: `Ver la terminal de ${b.p.alias || b.p.name}` });
  for (const b of Object.values(actors)) if (b !== a && !taken(b)) test(b.x, b.y - 6, 26, { k: 'persona', id: b.p.id, name: `Ver a ${b.p.alias || b.p.name}` });
  return best;
}
function use(it) {
  if (!it) return; const a = actors[meId];
  if (a) { if (it.k === 'sofa') { a.x = it.sit; a.y = 35 * T + 5; a.sofa = true; a.chair = null; a.dir = 'd'; Sound.fx('use'); return; }
    if (it.k === 'cafe') { FX.push({ a, txt: 'CAFÉ SERVIDO', t0: performance.now() }); a.cup = performance.now() + 9e4; Sound.fx('use'); return; }
    if (it.k === 'puesto') { a.x = a.sx; a.y = a.sy; a.seat = true; a.sofa = a.chair = null; a.path = []; a.dir = 'u'; ang = heading.u; } }
  if (it.k === 'tsunami') return setView('tsunami'); emit('use', it.k, it);
}
function walkAndUse(it) { const a = actors[meId]; if (!a) return use(it); cam.free = false; go(a, it.at, () => { a.dir = 'u'; use(it); }); if (!a.path.length && a.then) { a.then = null; use(it); } }

// a chair of the Salon: walk there and sit. q = {x, y, dir, look, stand} in world pixels
function sitAt(q) { const a = actors[meId]; if (!a || a.chair === q || a.goal === q) return; const land = () => { a.goal = null; a.x = q.x; a.y = q.y; a.dir = q.dir; a.path = []; a.chair = q.stand ? null : q; ang = q.look != null ? q.look : heading[q.dir]; }; cam.free = false; go(a, [Math.floor(q.x / T), Math.floor((q.y - 4) / T)], land); a.goal = q; if (!a.path.length && a.then) { a.then = null; land(); } }

// ---------------------------------------------------------------- reactions and written messages above the head
const INK = { s: '#e0ac69', d: '#16120f', g: '#7bc88a', r: '#ff7a6b', y: '#ffd34a', w: '#f4efe4', b: '#3f7fc9' }, SIGNS = {
  hola: '...s.s..... .s.s.s.s... .s.s.s.s... .s.s.s.s... .sssssss.s. .ssssssss.. .sssssss... ..sssss.... ..bbbbb.... ..bbbbb....',
  aplauso: '.y...y...y. ..y.....y.. ........... ...ss.ss... ..sss.sss.. ..sss.sss.. ..sss.sss.. ...ss.ss... ...bb.bb... ...bb.bb...',
  si: '........... .........gg ........gg. .......gg.. gg....gg... .gg..gg.... ..gggg..... ...gg...... ........... ...........',
  no: '........... .rr.....rr. ..rr...rr.. ...rr.rr... ....rrr.... ...rr.rr... ..rr...rr.. .rr.....rr. ........... ...........',
  risa: '...yyyyy... ..yyyyyyy.. .yydyyydyy. .ydydydydy. .yyyyyyyyy. .yydddddyy. .yydwwwdyy. .yyydddyyy. ..yyyyyyy.. ...yyyyy...',
  mano: '....s...... ..s.s.s.... ..s.s.s.s.. ..s.s.s.s.. ..sssssss.. .ssssssss.. ..ssssss... ...ssss.... ...rrrr.... ...rrrr....',
};
const drawn = {};
function sign(k) { if (drawn[k]) return drawn[k]; const c = document.createElement('canvas'); c.width = 13; c.height = 12; const g = c.getContext('2d'); SIGNS[k].split(' ').forEach((r, y) => [...r].forEach((q, x) => { if (INK[q]) { g.fillStyle = INK[q]; g.fillRect(x + 1, y + 1, 1, 1); } })); return drawn[k] = S2.outline(c); }
const flagArt = (() => { const c = document.createElement('canvas'); c.width = 15; c.height = 24; const g = c.getContext('2d'); g.fillStyle = '#cfd3d6'; g.fillRect(1, 1, 2, 22); g.fillStyle = '#d8352f'; g.fillRect(3, 1, 11, 8); g.fillStyle = '#ff6a5c'; g.fillRect(3, 1, 11, 1); g.fillStyle = '#9c1f1b'; g.fillRect(3, 8, 7, 1); return S2.outline(c); })();
function react(id, k) { const a = actors[id], t = performance.now(); if (a && SIGNS[k]) a.sign = { k, t0: t, t1: t + (k === 'mano' ? 8e3 : 2400) }; }
function say(id, x) { const a = actors[id]; if (a) a.said = { lines: wrap(clean(x), 26), t: performance.now() + 4e3 + Math.min(5e3, x.length * 60) }; }
function wrap(s, n) { const L = ['']; for (let q of s.split(' ')) { while (q.length > n) { L.push(q.slice(0, n)); q = q.slice(n); } const i = L.length - 1; if ((L[i] + ' ' + q).trim().length <= n) L[i] = (L[i] + ' ' + q).trim(); else L.push(q); } return L.filter(Boolean).slice(0, 7); }

// ---------------------------------------------------------------- camera
// the stage: podium, table and the twelve seats, between the panels at the top and the bottom of the screen
const SCENE = { x: 204, y: 973, w: 344, h: 262 };
function sceneCam() { const w = Math.max(cv.width * .3, cv.width - (pads.l + pads.r) * dpr), h = Math.max(cv.height * .3, cv.height - (pads.t + pads.b) * dpr), raw = Math.min(w / SCENE.w, h / SCENE.h, 3 * dpr), whole = Math.floor(raw), z = whole && raw / whole < 1.18 ? whole : raw; return [SCENE.x - (pads.l - pads.r) * dpr / 2 / z, SCENE.y - (pads.t - pads.b) * dpr / 2 / z, z]; }
function setScene(v) { v = !!v; if (v === scene) return; scene = v; if (v) cam.free = false; else { cam.free = !self(); cam.tz = self() ? homeZoom() : fitZoom(); resize(); } emit('scene', v); }
// the television. q: where tele.js wants the picture on the canvas, because the video goes exactly over it; null to leave
function watch(q) {
  const was = !!tele, a = self(); tele = q || null; if (was === !!tele) return; fade = 1;
  if (tele) { setScene(false); if (first) setFirst(false); if (view !== 'station') setView('station'); cam.free = false; keys.clear(); if (a) { a.path = []; a.then = null; } stood = a ? [a.x, a.y] : null; }
  else { cam.free = !a; cam.z = cam.tz = a ? homeZoom() : fitZoom(); if (a) { cam.x = a.x; cam.y = a.y - 14; } }
  emit('tele', !!tele);
}
const fitZoom = () => Math.max(.25, Math.min(cv.width / PW, cv.height / PH));
const zoomSteps = () => [fitZoom(), ...[1, 2, 3, 4, 5, 6].filter(z => z > fitZoom() * 1.15 && z <= 3 * dpr)];
const homeZoom = () => { const want = 2 * dpr; return zoomSteps().reduce((b, z) => Math.abs(z - want) < Math.abs(b - want) ? z : b); };
function zoom(d) { if (first) return; if (tele) { if (d < 0) watch(null); return; } if (scene) setScene(false); const s = zoomSteps(); let i = 0; s.forEach((z, k) => { if (Math.abs(z - cam.tz) < Math.abs(s[i] - cam.tz)) i = k; }); cam.tz = s[Math.max(0, Math.min(s.length - 1, i + d))]; if (d < 0 && cam.tz === s[0]) cam.free = true; else if (!self()) cam.free = true; else if (d > 0) cam.free = false; }
function resize() { const r = cv.getBoundingClientRect(); dpr = Math.min(3, window.devicePixelRatio || 1); const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr)); if (cv.width === w && cv.height === h && cam.fit) return;
  const initial = !cam.tz, overview = !initial && cam.free && cam.tz <= cam.fit * 1.02, atFit = cam.tz <= cam.fit * 1.02;
  cv.width = w; cv.height = h; cam.fit = fitZoom(); fine.reset();
  if (!scene && (initial || atFit)) cam.z = cam.tz = overview || !self() ? cam.fit : homeZoom(); }
function moveCam(dt) {
  if (tele) { cam.z = tele.z; cam.x = TELE.x + (cv.width / 2 - tele.x) / tele.z; cam.y = TELE.y + (cv.height / 2 - tele.y) / tele.z; return; }
  if (scene) { const k = calm.matches ? 1 : 1 - Math.exp(-dt / 200), [x, y, z] = sceneCam(); cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.z += (z - cam.z) * k; if (Math.abs(cam.z - z) < .004) cam.z = z; return; }
  const a = self(); if (a && !cam.free) { const k = calm.matches ? 1 : 1 - Math.exp(-dt / 170); cam.x += (a.x - cam.x) * k; cam.y += (a.y - 14 - cam.y) * k; }
  cam.z += (cam.tz - cam.z) * (calm.matches ? 1 : 1 - Math.exp(-dt / 130)); if (Math.abs(cam.z - cam.tz) < .004) cam.z = cam.tz;
  if (play && !cam.free) return;   // the person is always in the middle: what is beyond the edge is dark anyway
  const hw = cv.width / cam.z / 2, hh = cv.height / cam.z / 2, pad = 20; cam.x = hw * 2 >= PW ? PW / 2 : Math.max(hw - pad, Math.min(PW - hw + pad, cam.x)); cam.y = hh * 2 >= PH ? PH / 2 : Math.max(hh - pad, Math.min(PH - hh + Math.max(pad, pads.b * dpr / cam.z), cam.y));
}
const toWorld = (px, py) => [(px - cv.width / 2) / cam.z + cam.x, (py - cv.height / 2) / cam.z + cam.y];

// ---------------------------------------------------------------- drawing
let TX = [];
const label = (x, y, txt, col, o = {}) => { if (play && o.plain && !play.lit(x, y)) return; TX.push({ x, y, txt, col, ...o }); };
const px = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
function screens(t) {
  if (calm.matches) t = 0;
  const I = Tsunami.info(S), w = (x, y, s, c, z = 10) => label(x, y, s, c, { size: z, plain: true, min: 1.6 });
  w(17 * T + 52, 36, `ESCUDO ${I.percent}%`, '#ffd34a'); px(17 * T + 10, 46, 84, 5, '#2a2008'); px(17 * T + 10, 46, I.fill(84), 5, '#ffaa33');
  w(26 * T + 52, 36, I.arrived ? 'IMPACTO' : `${I.left} DÍAS`, '#7fe9ff', 13); w(26 * T + 52, 49, I.name.toUpperCase(), '#8fb9c4', 9);
  const X = 21.6 * T + 4; for (let i = 0; i < 26; i++) px(X + (i * 37 % 86), 31 + (i * 23 % 24), 1, 1, i % 3 ? '#4a5a6a' : '#ffd9a3'); const r = 6 + 16 * I.f; cx.strokeStyle = '#39b6c9'; cx.lineWidth = 1; cx.beginPath(); cx.arc(X + 10, 43, r, -.9, .9); cx.stroke(); px(X + 64, 41, 6, 5, '#ffaa33');
  // the observatory window: the real wave, closer every month
  const ox = 35 * T, oy = 28, ow = 11 * T, oh = 32; px(ox - 3, oy - 3, ow + 6, oh + 6, '#5b616a'); cx.save(); cx.beginPath(); cx.rect(ox, oy, ow, oh); cx.clip(); const g = cx.createLinearGradient(0, oy, 0, oy + oh); g.addColorStop(0, '#02040a'); g.addColorStop(1, '#0b2632'); cx.fillStyle = g; cx.fillRect(ox, oy, ow, oh);
  for (let i = 0; i < 40; i++) px(ox + (i * 71 % ow), oy + (i * 29 % 20), 1, 1, i % 4 ? 'rgba(255,217,163,.5)' : '#fff'); px(ox, oy + 24, ow, 8, '#06222c'); const wh = 5 + 24 * I.f, ww = 40 + 120 * I.f; cx.fillStyle = '#0f6f86'; cx.beginPath(); cx.moveTo(ox, oy + 26); cx.lineTo(ox, oy + 26 - wh); for (let x = 0; x <= ww; x += 3) cx.lineTo(ox + x, oy + 26 - wh * (1 - (x / ww) ** 1.6) - Math.sin(x * .2 + t / 500)); cx.lineTo(ox + ww, oy + 26); cx.fill();
  for (let x = 0; x < ww; x += 4) px(ox + x, Math.round(oy + 25 - wh * (1 - (x / ww) ** 1.6) - Math.sin(x * .2 + t / 500)), 3, 1, '#a6f1ff'); cx.restore(); for (const x of [ox + ow / 3, ox + ow * 2 / 3]) px(Math.round(x) - 2, oy, 4, oh, '#5b616a');
}
// their own desk is marked only for them, with the gold of the ring under their feet: the edge of the bench, the floor around the chair. The sign (or
// the arrow, when the desk is out of the picture) is for whoever walks into that room: a few seconds, and only the first times. Anywhere else, nothing
const GOLD = '#ffd34a', away2 = a => !!a && !play && !scene && !tele && !(a.seat && !a.moving); let post = '', hintEnd = 0; const HINT_MS = 4200, HINTS = 5, HINT_KEY = 'lacarrera.puesto', hint = (a, t) => t < hintEnd && away2(a);
function nudge(a, id, t) {   // they have just walked into the room id
  hintEnd = 0; const r = World.roomAt(a.desk.sx, a.desk.sy); if (!r || r.id !== id || a.hurry || !away2(a)) return; const at = a.desk.sx + ',' + a.desk.sy; let n = 0;
  try { const q = JSON.parse(localStorage.getItem(HINT_KEY) || '{}'); n = q.at === at ? +q.n || 0 : 0; if (n >= HINTS) return; localStorage.setItem(HINT_KEY, JSON.stringify({ at, n: n + 1 })); } catch { /* private mode */ } hintEnd = t + HINT_MS;
}
function ground(a, lit) { const k = lit ? '#ffd34a' : '#a9701b', x = Math.round(a.sx) - 18, y = Math.round(a.sy) - 14, w = 36, h = 27; for (const [i, j, p, q] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) { px(p > 0 ? x + i : x + i - 7, q > 0 ? y + j : y + j - 2, 7, 2, k); px(p > 0 ? x + i : x + i - 2, q > 0 ? y + j : y + j - 7, 2, 7, k); } }
function pointer(a, z, ox, oy) {
  const x = ox + a.sx * z, y = oy + (a.desk.y * T - 10) * z, wide = cv.width > 620 * dpr, l = (pads.l + 52) * dpr, r = cv.width - (pads.r + 108) * dpr, u = (pads.t + (wide ? 102 : 74)) * dpr, b = Math.max(u + 30 * dpr, cv.height - (pads.b + (wide ? 176 : 136)) * dpr);   /* clear of the room's card, the tools and the small map */ if (x > pads.l * dpr + 20 * dpr && x < cv.width - (pads.r + 20) * dpr && y > (pads.t + 20) * dpr && y < cv.height - (pads.b + 20) * dpr) return 'puesto';
  const mx = (l + r) / 2, my = (u + b) / 2, dx = x - mx, dy = y - my, k = Math.min((r - l) / 2 / Math.max(1, Math.abs(dx)), (b - u) / 2 / Math.max(1, Math.abs(dy))), X = Math.round(mx + dx * k), Y = Math.round(my + dy * k), f = Math.round(17 * dpr), s = 5 * dpr, side = Math.abs(dx) * k >= (r - l) / 2 - 1;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.font = f + 'px VT323'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const w = cx.measureText('TU PUESTO').width + 12 * dpr, h = f * 1.15; cx.fillStyle = 'rgba(8,7,6,.86)'; cx.fillRect(Math.round(X - w / 2), Math.round(Y - h / 2), Math.round(w), Math.round(h)); cx.fillStyle = GOLD; cx.fillText('TU PUESTO', X, Y + 1);
  cx.beginPath(); if (side) { const q = Math.sign(dx), e = X + q * (w / 2 + 3 * dpr); cx.moveTo(e, Y - s); cx.lineTo(e + q * s * 1.5, Y); cx.lineTo(e, Y + s); } else { const q = Math.sign(dy), e = Y + q * (h / 2 + 3 * dpr); cx.moveTo(X - s, e); cx.lineTo(X, e + q * s * 1.5); cx.lineTo(X + s, e); } cx.fill(); return 'borde';
}
function desk(a, t) { const d = a.desk, ceo = a.p.ceo, spr = play || tele ? deskBase(a.p) : a.mark.c, x = d.x * T - 1, y = (d.y + 1) * T - 49, hue = window.Terminal && Terminal.glow(a.p.id); cx.drawImage(spr, x, y); if (a.p.id === meId) px(x + 1, y + 27, spr.width - 2, 2, GOLD);
  const w = spr.width - 18, busy = working(a.p); if (busy) { px(x + 9, y + 5, w, 18, '#241503'); for (let i = 0; i < 5; i++) { const n = (S2.hash(a.p.id + i + Math.floor(t / 420)) % 34) + 8; px(x + 11, y + 7 + i * 3, Math.min(n, w - 6), 1, i % 3 ? '#ffaa33' : '#ffd9a3'); } } else if (!asleep(a.p)) { const [c, e] = hue || ['#3f7f56', '#2f5f41']; px(x + 11, y + 8, 14, 1, c); px(x + 11, y + 11, 24, 1, e); px(x + 11, y + 14, 9, 1, c); } }
// fx: what the chase does to someone. dx, up: moved from their place; rot, k: turned and shrunk around the waist; low: crouching
function figure(c, x, y, f) { if (!f) return cx.drawImage(c, x, y); const k = f.k == null ? 1 : f.k, h = Math.round(c.height * .55); cx.save(); cx.translate(x + c.width / 2 + (f.dx || 0), y + h - (f.up || 0)); cx.rotate(f.rot || 0); cx.scale(k, k); cx.drawImage(c, -c.width / 2, -h); cx.restore(); }
// El Juez and Mao Merin: in their place, unless the chase has them somewhere else
const STAFF = [{ id: 'juez', name: 'EL JUEZ', ink: '#d9b98a', x: 168, y: 122, dx: 15, top: 36, high: 42, base: 5 * T, tag: 43 }, { id: 'mao', name: 'MAO MERIN', ink: '#a5f3f0', x: 960, y: 860, dx: 14, top: 30, high: 37, base: 36 * T, tag: 52, deep: 36 * T - 14, lift: 8 },
  ...Bots.LIST.map(b => ({ id: b.id, name: '' /* none of them carries one: Mauro wants them anonymous */, ink: b.ink, x: b.x, y: b.y, dx: 14, top: 35, high: 41, base: b.y, tag: 41, bot: b }))];
function working4(ids) { const L = ids.map(id => actors[id] && actors[id].p).filter(Boolean); return L.length ? [`Trabaja para ${L.length > 1 ? L.length + ' personas' : (L[0].alias || L[0].name).slice(0, 14)}`] : null; }   // what Taller says over its desk
const staff = t => {
  // Jobs expire by the clock, independently of the last state update.
  const busy = Bots.busy(S), shared = busy.some(id => (S.grok4 || []).includes(id)), words = working4(busy);
  return STAFF.map(q => { const o = guest && guest.staff(q.id, t), said = q.bot && q.bot.on ? words : null, c = q.bot ? Bots.art(q.id, calm.matches ? 0 : t, q.bot.on ? busy.length > 0 : shared) : q.id === 'juez' ? S2.juez(t) : S2.mao(calm.matches ? 0 : t); return !o ? { ...q, c, said, deep: q.deep || q.y } : o.gone ? null : { ...q, c, x: o.x, y: o.y, top: 36, high: 43, base: o.y, tag: 43, deep: o.y, lift: 0, fx: o.fx }; }).filter(Boolean).concat(window.Ultron ? Ultron.body(t) : []);
}, small = q => !!(q.fx && q.fx.k < .8);
function person(a, t, dim) {
  const p = a.p, sit = ((a.seat || a.sofa || a.chair) && !a.moving) || !!(a.fx && a.fx.low), fr = a.moving ? Math.floor(a.walk / 7) % 4 : 0, spr = a.art ? a.art(a.dir, fr, sit) : S2.sprite(lookOf(p), a.dir, fr, sit ? 'sit' : 'stand', p.ceo), x = Math.round(a.x) - 12, y = Math.round(a.y) - S2.FOOT;
  if (!sit) { cx.fillStyle = 'rgba(0,0,0,.38)'; cx.beginPath(); cx.ellipse(a.x, a.y - 1, 9, 3, 0, 0, 7); cx.fill(); }
  if (p.id === meId || a.spirit) { cx.strokeStyle = '#ffd34a'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(a.x, a.y - 1, 11, 4.5, 0, 0, 7); cx.stroke(); }
  const thin = a.spirit || faint(a); cx.globalAlpha = a.spirit ? .74 : thin ? .5 : dim ? .62 : 1; figure(spr, x, y, a.fx); if (thin) cx.globalAlpha = 1; if (a.seat && !a.moving) cx.drawImage(World.chairSprite, Math.round(a.x) - 11, Math.round(a.y) - 15); if (a.cup && t < a.cup) { px(x + 20, y + 24, 4, 4, '#e6e2d8'); px(x + 21, y + 24, 2, 1, '#3a1f10'); } if (a.flag) cx.drawImage(flagArt, x + 17, y - 5); cx.globalAlpha = 1;
}
const CAPS = []; for (const y of [19, 21, 23, 25]) for (const x of [44, 40, 45, 39, 46]) CAPS.push([x, y]);
const vats = new Map(), markedVats = new WeakMap();
function income(a) {
  if (!a || !a.mark || !a.mark.rest || play || tele || scene || cam.free || Math.hypot(a.x - a.sx, a.y - a.sy) > 2 * T) return '';
  return `+1 PTO CON $${String(a.mark.unit - a.mark.rest).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} MÁS`;
}
function arkHere(a, arca) {
  if (!a || !a.cap || play || tele || scene || cam.free || a.held || a.path.length || World.roomAt(...tileOf(a))?.id !== 'arca') return null;
  const left = Math.max(0, arca - pts(a.p)), r = S.rules, lines = [left ? `FALTAN ${left} ${left === 1 ? 'PTO' : 'PTS'}` : 'TU CÁPSULA'];
  if (left && left <= r.cliente && r.llamada > 0 && r.respuesta > 0) {
    const n = Math.ceil(left / r.llamada), m = Math.ceil(left / r.respuesta);
    lines.push(`${n} LLAMADA${n === 1 ? '' : 'S'} O ${m} RESPUESTA${m === 1 ? '' : 'S'}`);
  }
  return { id: a.p.id, x: a.cap[0] * T + 12, y: (a.cap[1] + 1) * T - 4, lines };
}
function ownVat(c) {
  let k = markedVats.get(c); if (k) return k;
  k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const g = k.getContext('2d'); g.drawImage(c, 0, 0); g.fillStyle = GOLD;
  for (const x of [0, 16]) for (const y of [0, 40]) { g.fillRect(x, y, 6, 2); g.fillRect(x ? 20 : 0, y ? 35 : 0, 2, 7); }
  markedVats.set(c, k); return k;
}
function vat(p, arca, here) { const c = capsuleArt(p, pts(p) / arca); return here && here.id === p.id ? ownVat(c) : c; }
function capsuleArt(p, k) {
  k = Math.min(1, k); const ok = k >= 1, code = ok ? lookOf(p) : '', key = ok ? code + p.ceo : Math.round(28 * k); let c = vats.get(key); if (c) return c; if (vats.size > 80) vats.clear(); c = document.createElement('canvas'); c.width = 22; c.height = 42; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); }, h = Math.round(28 * k);
  r(0, 0, 22, 42, '#15181a'); r(1, 1, 20, 40, '#4a5158'); r(1, 1, 20, 1, '#8a929a'); r(3, 4, 16, 28, ok ? '#1d5a44' : '#101c1a'); r(3, 32 - h, 16, h, ok ? '#3fb487' : '#23604c'); r(5, 6, 2, 20, 'rgba(210,255,235,.28)'); r(3, 35, 16, 3, '#17191b'); r(4, 36, Math.round(14 * k), 1, ok ? '#7bc88a' : '#ffaa33');
  if (ok) g.drawImage(S2.sprite(code, 'd', 0, 'stand', p.ceo), 0, 0, 24, 30, 0, 5, 22, 27); vats.set(key, c); return c;
}
function buildBoards() {
  const rank = [...S.players].sort((a, b) => pts(b) - pts(a)).slice(0, 3), ideas = S.players.filter(p => p.idea), n = k => ideas.filter(p => p.ideaStatus === k).length;
  const board = (k, x, col, title, rows) => [x * T, 25.6 * T, col, title, rows, ITEMS.find(i => i.k === k)];
  return [board('ranking', 29, '#ffaa33', 'RANKING', rank.map((p, i) => `${i + 1}. ${(p.alias || p.name).slice(0, 10)} · ${pts(p)}`)),
    board('ideas', 19, '#ffd34a', 'IDEAS', [`${ideas.length} registradas`, `${n('auditoria')} en votación`, `${n('aprobada')} aprobadas`])];
}
const boards = () => boardRows;
function holoRect(x, y) { const w = 96, h = 46; return { w, h, X: x - w / 2, Y: y - h - 16 }; }
function holo(x, y, c, title, rows) { const { w, h, X, Y } = holoRect(x, y); cx.globalAlpha = .16; px(X, Y, w, h, c); cx.globalAlpha = .7; px(X, Y, w, 1, c); px(X, Y + h - 1, w, 1, c); cx.globalAlpha = 1; label(x, Y + 7, title, c, { size: 10, plain: true, min: 1.6 }); rows.forEach((r, i) => label(x, Y + 18 + i * 9, r, '#ffe7c2', { size: 9, plain: true, min: 1.6 })); }

// microphone beside the head: grey and crossed = listening, gold = open, green with waves = talking
function micMark(a, t) { const x = Math.round(a.x) + 13, y = Math.round(a.y) - 38, talk = a.talk > t, c = talk ? '#9be3a8' : a.voice === 2 ? '#ffd34a' : '#8f979e'; px(x - 2, y - 2, 11, 14, 'rgba(8,7,6,.86)'); px(x + 2, y, 3, 6, c); px(x, y + 4, 1, 3, c); px(x + 6, y + 4, 1, 3, c); px(x + 1, y + 7, 5, 1, c); px(x + 3, y + 8, 1, 2, c); if (a.voice === 1) for (let i = 0; i < 8; i++) px(x + i, y + 8 - i, 1, 1, '#ff7a6b'); if (talk) { const k = calm.matches ? 1 : Math.floor(t / 160) % 2; px(x + 10, y + 1, 1, 5, c); if (k) px(x + 12, y - 1, 1, 9, c); } }

const nameOf = a => (a.p.alias || a.p.name).toUpperCase() + (a.role ? ' · ' + a.role : a.p.ceo ? ' · CEO' : ''), tone = a => (play && a.tint ? a.tint : a.p.id === meId ? '#ffffff' : a.online ? '#a9efb6' : a.p.ceo ? '#ffd34a' : asleep(a.p) ? '#a08a68' : '#ffd9a3');
const liftOf = (a, t) => (calm.matches ? 6 : Math.min(6, (t - a.sign.t0) / 40));
const lane = () => [tele.y + TELE.h * tele.z + 8 * dpr, cv.height - pads.b * dpr];   // watching the television, a written message goes between the picture and the buttons
function inView(a) {   // is this person on the screen, and what they wrote too? If not, salon.js shows it as a notice
  const x = (a.x - cam.x) * cam.z + cv.width / 2, y = (a.y - 30 - cam.y) * cam.z + cv.height / 2; if (!(x > 0 && y > 0 && x < cv.width && y < cv.height)) return false;
  if (!tele || !a.said) return true; const [top, low] = lane(); return low - top >= (a.said.lines.length * 1.02 + .14) * 19 * dpr;
}
function bubble(a, x, y, t, down) {   // what they just wrote, or what their agent is doing
  if (a.said && t < a.said.t) { if (!tele || inView(a)) label(x, y, '', '#190f02', { bubble: true, loud: true, down, lines: a.said.lines }); return; } if (scene || tele || play || (a.chair && show.dim) || (window.Fantasma && Fantasma.prey() === a)) return;   // whoever Ultron is after: his words are the ones to read
  const p = a.p, s = working(p) ? clean(p.workingOn) || 'Trabajando' : audited(p) ? 'El Juez revisa su idea' : recent(p.lastActive, 216e5) ? clean(p.status) : ''; if (s) label(x, y, '', '#190f02', { bubble: true, lines: [s.length > 30 ? s.slice(0, 29) + '…' : s] });
}
function records() { return show.top.length ? [['RÉCORD', '#ffaa33'], ...show.top.slice(0, 2).map(r => [`${(actors[r.id] ? actors[r.id].p.alias || actors[r.id].p.name : '?').slice(0, 7)} ${r.n}`, '#ffe7c2'])].map((q, i) => [258, 30 * T + 16 + i * 8, ...q]) : []; }   // the screen beside the arcade

function juke(t) { for (let i = 0; i < 6; i++) { const h = calm.matches ? 4 + i % 3 * 2 : 2 + Math.round(3.5 * (1 + Math.sin(t / (150 + i * 23) + i * 1.7))); px(293 + i * 4, 756, 3, 10, '#ffaa33'); px(293 + i * 4, 766 - h, 3, h, i % 2 ? '#2b6e64' : '#7a2f12'); } }   // the window of the jukebox moves while there is music
const teleArt = document.createElement('canvas'), teleCx = teleArt.getContext('2d'), SEA = [['#2c7da0', 16, 5, 900], ['#1f5f80', 22, 4, 1300], ['#163f58', 28, 3, 1900]]; teleArt.width = TELE.w; teleArt.height = TELE.h;
function telly(t) {   // and the television shows the sea of the station, until someone comes to watch the video
  const { w, h } = TELE, k = calm.matches ? 0 : t, r = (x, y, a, b, c) => { teleCx.fillStyle = c; teleCx.fillRect(x, y, a, b); }; r(0, 0, w, h, '#2a1a2e'); r(0, 9, w, 12, '#5a2f2a'); r(34, 5, 12, 12, '#ffaa33'); r(36, 3, 8, 16, '#ffaa33'); r(32, 7, 16, 8, '#ffaa33');
  for (const [c, top, up, s] of SEA) for (let i = 0; i < w; i += 2) { const q = Math.round(top + up * Math.sin(i / 7 + k / s)); r(i, q, 2, h - q, c); }
  return teleArt;
}

function drawStation(t) {
  const z = cam.z, ox = Math.round(cv.width / 2 - cam.x * z), oy = Math.round(cv.height / 2 - cam.y * z); TX = [];
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.fillStyle = '#040506'; cx.fillRect(0, 0, cv.width, cv.height); cx.setTransform(z, 0, 0, z, ox, oy);
  cx.drawImage(World.base, 0, 0); screens(t); for (const [x, y, s, c] of records()) label(x, y, s, c, { size: 8, plain: true, min: 1.8 });
  const L = [], add = (b, f) => L.push([b, f]), every = Object.values(actors), all = play ? every.filter(play.shows) : every, arca = Tsunami.info(S).arca;
  const own = play ? null : actors[meId], far = hint(own, t), amount = income(own), here = arkHere(own, arca); post = ''; if (own) ground(own, far);
  for (const p of World.props) add(p.base, () => cx.drawImage(p.c, p.x, p.y));
  for (const a of every) { const off = taken(a) || (play && !all.includes(a)); add((a.desk.y + 1) * T - 2, () => desk(a, t)); if (off || !(a.seat && !a.moving)) add(a.sy - 6, () => cx.drawImage(World.chairSprite, Math.round(a.sx) - 11, Math.round(a.sy) - 15)); if (off) continue; add(a.y + (a.sofa ? 30 : 0), () => person(a, t, play ? a.dim : asleep(a.p))); if (a.pet && !play) add(a.pet.y - 1, () => Pets.draw(cx, a, t, calm.matches)); }
  const soul = play ? null : ghost; if (soul) add(soul.y, () => person(soul, t));
  if (play) { play.paint(add, cx, t, person); all.push(...[...play.extras.values()].filter(play.shows)); }
  for (const { p, at: [x, y] } of capsules) add((y + 1) * T, () => cx.drawImage(vat(p, arca, here), x * T + 1, (y + 1) * T - 42));
  const crew = play ? [] : staff(t); for (const q of crew) add(q.base, () => figure(q.c, Math.round(q.x) - q.dx, Math.round(q.y) - q.top, q.fx)); if (guest) guest.paint(add, cx, t);
  if (show.board) add(FOUR.y - 1, () => cx.drawImage(show.board, FOUR.x - 9, FOUR.y - 28));
  if (show.chess) add(37 * T - 1, () => cx.drawImage(show.chess, CHESS.x - 9, 36 * T));
  if (show.juke) add(33 * T + .5, () => juke(t));
  L.sort((a, b) => a[0] - b[0]); for (const [, f] of L) f();
  cx.globalCompositeOperation = 'multiply'; cx.imageSmoothingEnabled = true; cx.drawImage(World.light, 0, 0, PW, PH);
  if (dimK > .02) { const r = cx.createRadialGradient(204, 985, 70, 204, 975, 250), c = (v, k) => Math.round(255 - (255 - v) * k * dimK); r.addColorStop(0, '#fff'); r.addColorStop(.5, `rgb(${c(214, 1)},${c(204, 1)},${c(196, 1)})`); r.addColorStop(1, `rgb(${c(84, 1)},${c(80, 1)},${c(92, 1)})`); cx.fillStyle = r; cx.fillRect(T, 30 * T, 15 * T, 16 * T); }   // the room goes dark around the stage
  cx.globalCompositeOperation = 'lighter';
  if (show.tv) { const r = cx.createRadialGradient(84, 786, 4, 84, 786, 66); r.addColorStop(0, 'rgba(95,183,207,.24)'); r.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = r; cx.fillRect(18, 768, 132, 84); }   // the light of the television on the floor
  for (const a of every) if (working(a.p)) { const x = a.sx, y = a.desk.y * T - 8, r = cx.createRadialGradient(x, y, 2, x, y, 62); r.addColorStop(0, 'rgba(255,170,51,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = r; cx.fillRect(x - 62, y - 62, 124, 124); }
  cx.globalCompositeOperation = 'source-over'; cx.imageSmoothingEnabled = false;
  if (guest) guest.veil(cx, cv, z, ox, oy, t); if (play) play.veil(cx, cv, z, ox, oy);
  if (!play) for (const q of boards()) holo(...q); if (show.tv) cx.drawImage(telly(t), TELE.x, TELE.y);
  if (meId && near && near.at && !tele) { const y = near.y * T - 34 + (calm.matches ? 0 : Math.sin(t / 260) * 2), x = near.x * T + 12; px(x - 3, y, 6, 6, '#190f02'); px(x - 2, y + 1, 4, 4, '#ffd34a'); }
  for (const a of all) { if (a.voice) micMark(a, t); if (a.sign && t < a.sign.t1) cx.drawImage(sign(a.sign.k), Math.round(a.x) - 6, Math.round(a.y - 47 - liftOf(a, t))); }
  if (show.clock) label(204, 986, show.clock, show.hot ? '#ff7a6b' : '#ffd34a', { size: 11, plain: true }); if (show.count) label(204, 962, String(show.count), '#ffd34a', { size: 44, plain: true });
  for (const q of crew) if (!small(q)) { if (q.sign) cx.drawImage(sign(q.sign), Math.round(q.x) + 13, Math.round(q.y - q.high + 4)); if (q.name) label(q.x, q.y - q.high, q.name, q.ink); const L = q.said || (window.Ultron && Ultron.reply(q.id)); if (L && (q.loud || !(scene || tele))) label(q.x, q.y - q.high - 13, '', '#190f02', { bubble: true, loud: q.loud, lines: L }); }
  for (const a of all) { if (taken(a) || small(a)) continue; const p = a.p, me = p.id === meId, zz = asleep(p); label(a.x, a.y + 7, nameOf(a), tone(a), { me, on: a.online });
    if (zz && !a.moving) { const k = calm.matches ? 2 : Math.floor(t / 800) % 3; label(a.x + 12 + k * 2, a.y - 36 - k * 4, 'z'.repeat(k + 1), '#a08a68', { plain: true, size: 11 }); }
    const down = (a.chair && show.dim && a.y > STAGE.y + 40 && a.y < STAGE.y + 70) || (tele && a.y < 34 * T); bubble(a, a.x, down ? a.y + 19 : a.y - 43 - (p.ceo ? 6 : 0), t, down); }   // from those two seats it would land on the table, and in front of the television on the picture
  if (soul) label(soul.x, soul.y + 7, 'SIN IDENTIFICAR', '#cfe0ff', { me: true });
  for (const f of FX) { const age = (t - f.t0) / 1000; label(f.a.x, f.a.y - 52 - age * 7, f.txt, '#9be3a8', { size: 13 }); }
  if (amount) label(own.sx, own.desk.y * T - 33, amount, '#a9efdb', { me: true });
  else if (far) label(own.sx, own.desk.y * T - 33, 'TU PUESTO', GOLD, { me: true });
  if (here) label(here.x, here.y - 50, '', '#190f02', { bubble: true, loud: true, lines: here.lines });
  if (guest) guest.words(label, t);
  if (z < 1.6 * dpr || cam.free) for (const r of World.ROOMS) if (r.id !== 'pasillo') label((r.x + r.w / 2) * T, (r.y - 1.45) * T, r.name.toUpperCase(), '#f0c98a', { size: 12, room: true });
  text(z, ox, oy); if (far) post = pointer(own, z, ox, oy);
}
// names at screen resolution so they stay sharp; bubbles rise until they are clear of other text, or are dropped
function text(z, ox, oy) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.textAlign = 'center'; cx.textBaseline = 'middle'; const boxes = [], hit = r => boxes.some(o => r[0] < o[0] + o[2] && o[0] < r[0] + r[2] && r[1] < o[1] + o[3] && o[1] < r[1] + r[3]), base = Math.max(13 * dpr, Math.min(19 * dpr, 9 * z));
  const at = q => [ox + q.x * z, oy + q.y * z], order = q => q.me ? 0 : q.room ? 1 : 2;
  for (const q of TX.filter(q => q.plain)) { if (q.min && z < q.min) continue; const [x, y] = at(q); cx.font = `${Math.round((q.size || 10) * z)}px VT323`; cx.fillStyle = q.col; if (guest && guest.scrawl(cx, q, x, y, z)) continue; cx.fillText(q.txt, Math.round(x), Math.round(y)); }
  for (const q of TX.filter(q => !q.plain && !q.bubble).sort((a, b) => order(a) - order(b))) { const f = Math.round(base * ((q.size || 11) / 11)); cx.font = f + 'px VT323'; const [x, y0] = at(q), dot = q.on ? f * .55 : 0, w = cx.measureText(q.txt).width + f * .55 + dot, h = f * .95; let y = y0, n = 0; while (hit([x - w / 2, y - h / 2, w, h]) && n < 4) { y += h + 1; n++; } if (n === 4 && !q.me) continue; boxes.push([x - w / 2, y - h / 2, w, h]);
    cx.fillStyle = q.me ? '#7a4a08' : 'rgba(8,7,6,.86)'; cx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); if (dot) { const d = Math.round(f * .36); cx.fillStyle = '#4fe07a'; cx.fillRect(Math.round(x - w / 2 + f * .28), Math.round(y - d / 2), d, d); } cx.fillStyle = q.col; cx.fillText(q.txt, Math.round(x + dot / 2), Math.round(y + 1)); }
  cx.font = Math.round(base) + 'px VT323'; const lh = base * 1.02;
  for (const q of TX.filter(q => q.bubble && (q.loud || z >= 1.2 * dpr)).sort((a, b) => (b.loud ? 1 : 0) - (a.loud ? 1 : 0) || b.y - a.y)) {
    const L = q.lines, w = Math.max(...L.map(s => cx.measureText(s).width)) + base * .8, h = lh * L.length + base * .14, [x0, y0] = at(q), x = Math.max(w / 2 + 4, Math.min(cv.width - w / 2 - 4, x0)), box = y => [x - w / 2 - 2, y - h / 2 - 1, w + 4, h + 2]; if (x0 < 0 || x0 > cv.width) continue; const lid = tele && q.loud ? lane() : null, way = q.down ? 1 : -1; let y = y0 + way * (L.length - 1) * lh / 2, n = 0; if (lid) { y = Math.max(lid[0] + h / 2, Math.min(lid[1] - h / 2, y)); while (hit(box(y)) && y - lh - 3 >= lid[0] + h / 2) y -= lh + 3; } else while (hit(box(y)) && n < 3) { y += way * (lh + 3); n++; } if (hit(box(y)) && !q.loud) continue; boxes.push(box(y));
    cx.fillStyle = q.loud ? '#fff4d8' : '#ffd9a3'; cx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); cx.fillRect(Math.round(x0 - 2 * dpr), Math.round(q.down ? y - h / 2 - 4 * dpr : y + h / 2), 4 * dpr, 4 * dpr); cx.fillStyle = q.col; L.forEach((s, i) => cx.fillText(s, Math.round(x), Math.round(y + 1 + (i - (L.length - 1) / 2) * lh)));
  }
}

// ---------------------------------------------------------------- first person: everything the map draws, handed to fp.js
const band = document.createElement('canvas'), bandCx = band.getContext('2d', { willReadFrequently: true }); let bandT = -1e9, bandPix = null, bandText = [], still = null;
band.width = PW; band.height = 3 * T;
function paintBand(t) {   // the wall screens of the upper rooms are alive: the bridge numbers and the wave at the observatory window
  bandT = t; const keep = TX; TX = []; cx = bandCx; cx.globalCompositeOperation = 'source-over'; cx.drawImage(World.base, 0, 0); screens(t); cx.globalCompositeOperation = 'multiply'; cx.imageSmoothingEnabled = true; cx.drawImage(World.light, 0, 0, PW, PH); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = .34; cx.drawImage(band, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; bandPix = new Uint32Array(cx.getImageData(0, 0, PW, 3 * T).data.buffer); bandText = TX; TX = keep; cx = main;
}
const panes = {}, pane = c => { if (panes[c]) return panes[c]; const k = document.createElement('canvas'); k.width = 96; k.height = 28; const g = k.getContext('2d'); g.fillStyle = c; g.globalAlpha = .2; g.fillRect(0, 0, 96, 28); g.globalAlpha = .8; g.fillRect(0, 0, 96, 1); g.fillRect(0, 27, 96, 1); return panes[c] = k; };
const seenAs = (face, from) => { const r = turnTo(from, face), q = Math.abs(r); return q < .8 ? 'u' : q > 2.34 ? 'd' : r > 0 ? 'r' : 'l'; };   // which side of someone facing that way you see
const seated = dir => v => (seenAs(heading[dir], v) === 'u' ? 0 : 14);   // whoever sits covers the seat, unless the back of the chair is in between
const DESK = [{ v: [0, 28], y: [17, 9] }, { v: [27, 50], y: [22, 0] }];
function office(a, plain = false) {   // a marked desk owns its texture; the games use the bare furniture
  const d = a.desk, c = plain ? deskBase(a.p) : a.mark.c, key = plain ? 'bareOffice' : 'office';
  if (a[key] && a[key].d === d && a[key].c === c) return a[key];
  return a[key] = { d, c, desk: FP.solid({ c, x: d.x * T - 1, at: (d.y + 1) * T - 2, tall: 29, form: DESK }), chair: FP.chair(a.sx, a.sy - 4, 'u', '#33415c', '#4d5f86') };
}
function fixed() { if (!still) { still = World.props.map(o => (o.seat ? FP.chair(o.x + 14, o.at, o.seat.dir, o.seat.c, o.seat.trim) : o.form === 'cross' ? { cross: o.c, x: o.x + o.c.width / 2, y: o.at - 10, tall: o.tall } : o.form === 'round' ? FP.table(o.x + o.c.width / 2, o.at, 31, 21, o.tall, '#8a5c38') : FP.solid(o))); } return still; }
let horizon = .46; const eyeLine = () => reach(horizon + pitch, .1, .86);
// The visible interval includes work outside the renderer. A failed trial waits longer before trying again.
const FINE = [[430, 250], [600, 310], [820, 400]];
function quality(at = 1) {
  let slow = 0, stable = 0, trial = 0, wait = 3200;
  return { at, top: FINE.length - 1, ms: 0, interval: 0, n: 0,
    wide(w, h) { return FINE[this.at][w > h ? 0 : 1]; },
    reset() { this.n = this.ms = this.interval = slow = stable = 0; },
    sample(gap, work) {
      if (document.hidden || !(gap > 0 && gap < 500) || !Number.isFinite(work) || work < 0) return this.reset();
      if (++this.n === 1) return;   // the first interval still belongs to the previous view
      const a = this.n === 2 ? 1 : .1;
      this.interval += (Math.min(100, gap) - this.interval) * a; this.ms += (Math.min(80, work) - this.ms) * a;
      if (trial > 0) { trial = Math.max(0, trial - gap); if (!trial) wait = 3200; }
      // A screen saving battery gives 30 frames on purpose: with a cheap drawing, less detail would not give it any more.
      if (this.ms > 15 || (this.interval > 23.5 && this.ms > 9)) { slow++; stable = 0; }
      else { slow = Math.max(0, slow - 1); stable = this.ms < (this.interval < 19.5 ? 10 : 6) ? stable + gap : 0; }
      if (this.at > 0 && this.n >= 24 && slow >= 16) {
        this.at--; if (trial > 0) wait = Math.min(30000, wait * 2); trial = 0; this.reset();
      } else if (this.at < this.top && stable >= wait) { this.at++; trial = 2500; this.reset(); }
    }
  };
}
const fine = quality();
function firstPerson(t, me) {
  { const top = pads.t * dpr, low = cv.height - pads.b * dpr, want = pads.t && !pads.l ? Math.max(.42, Math.min(.7, (top + (low - top) * .4) / cv.height)) : .46; horizon += (want - horizon) * (calm.matches ? 1 : .16); }   // eyes at the height the panels leave free
  if (!bandPix || (me.y < 11 * T && t - bandT > 260)) paintBand(t);
  fixed(); sway += ((me.moving && !calm.matches ? .95 : 0) - sway) * .14;
  const low = (me.seat || me.sofa || me.chair) && !me.moving, eye = { x: me.x, y: me.y - 4 + (me.seat && low ? 15 : 0), a: ang, h: Math.min(46, (low ? 23 : 29 + Math.sin(me.walk * .24) * sway) + (me.fx ? Math.max(0, me.fx.up || 0) : 0)) }, L = still.slice(), all = Object.values(actors), arca = Tsunami.info(S).arca, here = arkHere(me, arca), amount = income(me);
  for (const a of all) {
    const o = office(a); L.push(o.desk); if (!(a === me && me.seat && low)) L.push(o.chair);   // sitting down, your own chair is behind you
    if (taken(a)) continue;
    if (a.pet) { const q = a.pet; L.push({ c: v => Pets.sprite(q.kind, q.colour, Pets.poseOf(q, t, calm.matches), turnTo(v, q.left ? Math.PI : 0) < 0), x: q.x, y: q.y, lift: Pets.heightOf(q, t, calm.matches), foot: Pets.H - Pets.GROUND }); }
    if (a === me) continue; const f = a.fx || {}, sit = ((a.seat || a.sofa || a.chair) && !a.moving) || !!f.low || !!f.lie, fr = a.moving ? Math.floor(a.walk / 7) % 4 : 0;
    const thin = faint(a); L.push({ c: v => { const s = S2.sprite(lookOf(a.p), seenAs(heading[a.dir], v), fr, sit ? 'sit' : 'stand', a.p.ceo); return thin ? Fantasma.veil(s) : s; }, x: a.x + (f.dx || 0), y: a.y, near: sit && !f.lie ? seated(a.dir) : 0, foot: 2, lift: Math.max(0, f.up || 0), tall: f.k ? S2.SH * f.k : 0, wide: f.k ? S2.SW * f.k : 0, id: a.p.id }); if (a.flag) L.push({ c: flagArt, x: a.x, y: a.y, lift: 26, near: 2 }); if (a.sign && t < a.sign.t1) L.push({ c: sign(a.sign.k), x: a.x, y: a.y, lift: 36 + liftOf(a, t), near: 2 });
  }
  for (const { p, at: [x, y] } of capsules) L.push({ c: vat(p, arca, here), x: x * T + 12, y: (y + 1) * T - 4 }); if (show.board) L.push({ c: show.board, x: FOUR.x, y: FOUR.y, lift: 14 }); if (show.chess) L.push({ c: show.chess, x: CHESS.x, y: 37 * T, lift: 5, tall: 5.5, wide: 18, near: 3 }); if (show.tv) L.push({ c: telly(t), x: TELE.x + TELE.w / 2, y: 32 * T + 1, lift: 32 * T - TELE.y - TELE.h, glow: true, card: true, live: true }); for (const [x, y, c, , , item] of boards()) L.push({ c: pane(c), x, y, lift: 18, glow: true, item });
  const crew = staff(t); for (const q of crew) { const f = q.fx || {}, k = f.k || 0; L.push({ c: q.face ? v => q.face(seenAs(heading[q.dir], v)) : q.c, x: q.x + (f.dx || 0), y: q.deep, lift: (q.lift || 0) + Math.max(0, f.up || 0), tall: q.c.height * k, wide: q.c.width * k }); if (q.sign) L.push({ c: sign(q.sign), x: q.x, y: q.deep, lift: 50, near: 2 }); }
  if (guest) guest.stand(L, (dir, v) => seenAs(heading[dir], v));
  eye.hor = eyeLine(); eye.rich = true; eye.wide = fine.wide(cv.width, cv.height); FP.draw(cv, main, eye, L, bandPix); if (guest) guest.haze(main, cv, ang, t); TX = []; const z = 2 * dpr, tag = (x, y, up, s, c, far, o) => { const q = FP.at(x, y, up); if (q && q.d < far) label(q.x / z, q.y / z, s, c, o ? { ...o, size: o.size * q.k / z } : {}); return q && q.d < far ? q : null; };
  for (const a of all) if (a !== me && !taken(a) && !small(a)) { const q = tag(a.x, a.y, (a.seat || a.sofa || a.chair) && !a.moving ? 37 : 41, nameOf(a), tone(a), 340, null); if (q) { TX[TX.length - 1].on = a.online; if (q.d < 230) bubble(a, q.x / z, q.y / z - 15, t); } }
  post = '';
  if (amount) { const p = tag(me.sx, (me.desk.y + 1) * T - 11, 31, amount, '#a9efdb', 110, null); if (p) TX[TX.length - 1].me = true; }
  if (here) { const p = FP.at(here.x, here.y, 45); if (p) label(p.x / z, Math.max(p.y / z - 5, 32), '', '#190f02', { bubble: true, loud: true, lines: here.lines }); }
  if (!amount && hint(me, t) && tag(me.sx, (me.desk.y + 1) * T - 4, 37, 'TU PUESTO', GOLD, 900, null)) { TX[TX.length - 1].me = true; post = 'puesto'; }
  for (const q of crew) if ((q.name || q.said) && !small(q)) { const p = q.name ? tag(q.x, q.deep, q.tag, q.name, q.ink, 300) : FP.at(q.x, q.deep, q.tag), L = q.said || (window.Ultron && Ultron.reply(q.id)); if (p && L && p.d < 230) label(p.x / z, p.y / z - 15, '', '#190f02', { bubble: true, loud: q.loud, lines: L }); }
  if (me.y < 11 * T) for (const q of bandText) tag(q.x, 3 * T + 1, 3 * T - q.y, q.txt, q.col, 330, { size: q.size, plain: true }); for (const [x, y, s, c] of records()) tag(x, 32 * T + 1, 32 * T - y, s, c, 220, { size: 8, plain: true });
  for (const [x, y, c, title, rows] of boards()) { tag(x, y, 42, title, c, 330, { size: 7, plain: true }); rows.forEach((r, i) => tag(x, y, 35 - i * 6.4, r, '#ffe7c2', 330, { size: 6.4, plain: true })); }
  if (show.clock) tag(204, 1002, 45, show.clock, show.hot ? '#ff7a6b' : '#ffd34a', 500, { size: 8, plain: true }); if (show.count) tag(204, 1002, 60, String(show.count), '#ffd34a', 600, { size: 30, plain: true });
  if (near && near.at) { const q = FP.at(near.x * T + 12, near.y * T - 8, 40); if (q) { const s = Math.round(4 * dpr); main.fillStyle = '#190f02'; main.fillRect(q.x - s - 2, q.y - s - 2, s * 2 + 4, s * 2 + 4); main.fillStyle = '#ffd34a'; main.fillRect(q.x - s, q.y - s, s * 2, s * 2); } }
  text(z, 0, 0);
  if (aimed) { const q = FP.pick(cv.width / 2, cv.height * eye.hor), x = Math.round(cv.width / 2), y = Math.round(cv.height * eye.hor), u = Math.max(1, Math.round(dpr)), on = !!q.id; for (const [c, g] of [['rgba(8,7,6,.7)', 1], [on ? '#ffd34a' : '#fff1d2', 0]]) { main.fillStyle = c; for (const [a, b, p, r] of [[-9, -1, 6, 2], [3, -1, 6, 2], [-1, -9, 2, 6], [-1, 3, 2, 6]]) main.fillRect(x + (a - g) * u, y + (b - g) * u, (p + g * 2) * u, (r + g * 2) * u); } }
  if (joy && joy.on) { const r = 46 * dpr; main.setTransform(1, 0, 0, 1, 0, 0); main.lineWidth = 2 * dpr; main.strokeStyle = 'rgba(255,217,163,.5)'; main.beginPath(); main.arc(joy.x, joy.y, r, 0, 7); main.stroke(); main.fillStyle = 'rgba(255,217,163,.5)'; main.beginPath(); main.arc(joy.x + joy.dx * r, joy.y + joy.dy * r, r * .42, 0, 7); main.fill(); }
}
// a still of the whole station, for the tsunami view and the small map
const mini = document.createElement('canvas'); mini.width = PW / 4; mini.height = PH / 4;
function paintMini() { const g = mini.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.drawImage(World.base, 0, 0, mini.width, mini.height); for (const p of World.props) g.drawImage(p.c, p.x / 4, p.y / 4, p.c.width / 4, p.c.height / 4); g.globalCompositeOperation = 'multiply'; g.drawImage(World.light, 0, 0, mini.width, mini.height); g.globalCompositeOperation = 'source-over'; }

function setView(v) { if (view === v || (play && v !== 'station')) return; view = v; fade = 1; keys.clear(); codes.clear(); fine.reset(); if (v === 'tsunami') Sound.fx('wave'); else Sound.fx('close'); emit('view', v); }
function frame(t) {
  requestAnimationFrame(frame); const began = performance.now(), gap = last == null ? 0 : t - last; last = t;
  const dt = Math.max(0, Math.min(60, gap)); if (!S) return; resize();
  for (let i = FX.length - 1; i >= 0; i--) if (t - FX[i].t0 > 4000) FX.splice(i, 1);
  const me = self(); if (tele && (first || scene || view !== 'station' || (me && stood && Math.hypot(me.x - stood[0], me.y - stood[1]) > 4))) watch(null);   // whoever walks away stops watching
  if (guest) guest.step(t, dt); if (play) play.step(t, dt);
  if (ghost) { if (view !== 'station' || !steer(ghost, dt)) follow(ghost, dt, .105); if (ghost.moving) ghost.walk += dt * .03; ghost.fx.up = calm.matches ? 3 : 4 + Math.round(2 * Math.sin(t / 420)); }
  for (const a of Object.values(actors)) { const x = a.x, y = a.y; a.held = !!guest && guest.holds(a, t, dt); if (a.held) { /* the chase has them */ } else if (a === me) { if (view !== 'station' || !(first ? steerFirst(a, dt) : steer(a, dt))) { follow(a, dt, a.hurry ? .16 : .105); if (first && a.moving && !looked) ang += turnTo(ang, Math.atan2(a.y - y, a.x - x)) * (1 - Math.exp(-dt / 170)); } } else if (a.live) remote(a, t, dt); else { routine(a, t); follow(a, dt, .046); } if (a.moving) a.walk += dt * (a === me || a.live || a.held ? .055 : .035); Pets.step(a, dress(a.p), dt, t, asleep(a.p)); }
  dimK += ((show.dim ? 1 : 0) - dimK) * (calm.matches ? 1 : 1 - Math.exp(-dt / 350));
  if (me) { if (me.moving) { stepAcc += dt; if (stepAcc > 270) { stepAcc = 0; Sound.fx('step'); } } const r = World.roomAt(...tileOf(me)), id = r ? r.id : roomId; if (id !== roomId) { if (roomId) Sound.fx('door'); roomId = id; Sound.room(id); emit('room', r); if (me !== ghost) nudge(me, id, t); }
    const sought = window.Fantasma && Fantasma.prey() ? IDENT : null, n = me === ghost ? IDENT : (me.moving && me.path.length ? null : nearest(me)) || sought, key = n ? n.k + (n.id || '') + n.name : ''; const changed = key !== (near ? nearKey : ''); near = n; nearKey = key; if (changed) emit('prompt', n); }
  if (aimed && (!first || view !== 'station' || document.querySelector('dialog[open],.nave,.asalto'))) letGo();   // whatever opens needs the mouse
  if (window.Asalto && Asalto.on) { if (fine.n) fine.reset(); return emit('frame', t); }   // aboard his ship: the station goes on, but nobody is looking at it
  moveCam(dt); const eyes = view === 'station' && first && !!me;
  if (view === 'tsunami') Tsunami.draw(cv, cx, S, mini, t, dt, dpr, calm.matches); else if (eyes) firstPerson(t, me); else drawStation(t);
  if (stick && drag) { const r = 34 * dpr, [x, y] = drag.p; cx.setTransform(1, 0, 0, 1, 0, 0); cx.lineWidth = 2 * dpr; cx.strokeStyle = 'rgba(255,217,163,.6)'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.fillStyle = 'rgba(255,217,163,.6)'; cx.beginPath(); cx.arc(x + stick[0] * r, y + stick[1] * r, r * .42, 0, 7); cx.fill(); }
  const black = Math.max(fade, guest ? guest.black : 0); if (black > 0) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = `rgba(3,2,1,${black.toFixed(3)})`; cx.fillRect(0, 0, cv.width, cv.height); fade = Math.max(0, fade - dt / 420); }
  emit('frame', t);
  if (eyes && first && view === 'station') fine.sample(gap, performance.now() - began); else if (fine.n) fine.reset();
}

// ---------------------------------------------------------------- input
const codes = new Set(), KEYMAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open],.nave');
addEventListener('keydown', e => { if (e.key === 'Escape' && first && (aimed || performance.now() - freed < 400)) return; /* that one was to get the mouse back */ if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { if (view === 'tsunami') return setView('station'); if (first) return setFirst(false); if (tele) return watch(null); } if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYMAP[e.code]; const inList = e.target.closest && e.target.closest('.side'); if (k && self() && view === 'station' && !(inList && e.code.startsWith('Arrow'))) { keys.add(k); codes.add(e.code); e.preventDefault(); } if (e.code === 'KeyV' && !e.repeat && meId && view === 'station') setFirst(!first); if (e.code === 'KeyE' && (play || !e.repeat) && near && view === 'station') use(near); if (e.key === '+') zoom(1); if (e.key === '-') zoom(-1); });
addEventListener('keyup', e => { keys.delete(KEYMAP[e.code]); codes.delete(e.code); }); const touches = new Map(); let drag = null, pinch = 0;
function releaseControls(id = null) {
  const all = id == null, walks = joy && joy.id === id, looks = eyeing && eyeing.id === id, map = touches.has(id);
  if (!all && !walks && !looks && !map) return;   // normal pointerup has already released this finger
  keys.clear(); codes.clear(); last = null; fine.reset();
  if (all || walks) { joy = null; vf = vs = 0; }
  if (all || looks) eyeing = null;
  if (all) { held = null; touches.clear(); }
  else if (map) touches.delete(id);
  if (all || map) {
    stick = null; pinch = 0; drag = null;
    if (touches.size === 1) drag = { p: [...touches.values()][0], cx: cam.x, cy: cam.y, a: ang, moved: true };
  }
}
addEventListener('blur', () => releaseControls());
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); else { last = null; fine.reset(); } });
cv.addEventListener('lostpointercapture', e => releaseControls(e.pointerId));
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
const inEyes = () => first && view === 'station';
cv.addEventListener('pointerdown', e => {
  if (!inEyes()) return; const p = at(e); if (e.pointerType === 'mouse') { if (e.button === 0) { held = { p, far: 0, was: aimed }; if (!aimed) catchMouse(); } return; }
  cv.setPointerCapture(e.pointerId); const f = { id: e.pointerId, x: p[0], y: p[1], lx: p[0], ly: p[1], dx: 0, dy: 0, on: false }; if (p[0] < cv.width * .45 && !joy) joy = f; else if (!eyeing) eyeing = f;
});
addEventListener('pointermove', e => {
  if (!inEyes()) return; if (e.pointerType === 'mouse') { if (!aimed && !held) return; const x = reach(e.movementX, -120, 120), y = reach(e.movementY, -120, 120); if (held) held.far += Math.abs(x) + Math.abs(y); if (aimed || held.far > 8) swing(x * .0024, y * .0024); return; }
  const p = at(e), far = f => Math.hypot(p[0] - f.x, p[1] - f.y) > 8 * dpr; if (joy && joy.id === e.pointerId) { if (far(joy)) joy.on = true; const dx = p[0] - joy.x, dy = p[1] - joy.y, m = Math.max(44 * dpr, Math.hypot(dx, dy)); joy.dx = dx / m; joy.dy = dy / m; }
  if (eyeing && eyeing.id === e.pointerId) { if (!eyeing.on && far(eyeing)) { eyeing.on = true; eyeing.lx = p[0]; eyeing.ly = p[1]; } if (eyeing.on) { const k = (cv.width > cv.height ? 3.4 : 2.6) / cv.width; swing((p[0] - eyeing.lx) * k, (p[1] - eyeing.ly) * k); eyeing.lx = p[0]; eyeing.ly = p[1]; } }
});
const raise = e => {
  if (e.pointerType === 'mouse') { const q = held; held = null; if (!q || !inEyes() || q.far > 8 || e.type !== 'pointerup') return; if (q.was) return use1(); const since = performance.now() - freed; setTimeout(() => { if (!aimed && since > 2000 && inEyes()) tap(q.p); }, 160); return; }   // the first click only catches the mouse. Where it cannot be caught, it is a tap
  const f = joy && joy.id === e.pointerId ? joy : eyeing && eyeing.id === e.pointerId ? eyeing : null; if (!f) return; if (f === joy) joy = null; else eyeing = null; if (!f.on && inEyes() && e.type === 'pointerup') tap([f.x, f.y], true);
}; addEventListener('pointerup', raise); addEventListener('pointercancel', raise);
cv.addEventListener('pointerdown', e => { if (inEyes()) return; cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, at(e)); drag = { p: at(e), cx: cam.x, cy: cam.y, a: ang, moved: false }; pinch = 0; });
cv.addEventListener('pointermove', e => { const p = at(e); if (!touches.has(e.pointerId)) { if (e.pointerType !== 'touch' && !e.buttons) hoverAt(p); return; } touches.set(e.pointerId, p); if (view !== 'station') return;
  if (first) return;
  if (play && drag && touches.size === 1) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1], d = Math.hypot(dx, dy); if (d > 10 * dpr) drag.moved = true; if (drag.moved && meId) { const k = Math.max(d, 34 * dpr); stick = d > 6 * dpr ? [dx / k, dy / k] : null; const a = actors[meId]; if (stick && a) { a.path = []; a.then = null; } } return; }
  if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { if (d / pinch > 1.3) { zoom(1); pinch = d; } else if (d / pinch < .75) { zoom(-1); pinch = d; } } else pinch = d; if (drag) drag.moved = true; return; }
  if (drag) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (Math.hypot(dx, dy) > 8 * dpr) drag.moved = true; if (drag.moved) { if (scene || tele) { setScene(false); watch(null); drag.cx = cam.x; drag.cy = cam.y; drag.p = p; return; } cam.free = true; cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; } } });
const lift = e => { if (!touches.delete(e.pointerId)) return; stick = null; if (!drag) return; const d = drag; if (!touches.size) drag = null; if (!d.moved && !touches.size && e.type === 'pointerup') tap(at(e)); };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', e => releaseControls(e.pointerId));
cv.addEventListener('wheel', e => { e.preventDefault(); if (view === 'tsunami' || first) return; const now = performance.now(); if (now - (cv._w || 0) < 160) return; cv._w = now; zoom(e.deltaY > 0 ? -1 : 1); }, { passive: false });
function target(p) { const [x, y] = toWorld(...p); if (play) return play.target(x, y); for (const a of Object.values(actors)) if (a.p.id !== meId && !taken(a) && Math.abs(a.x - x) < 13 && y < a.y + 10 && y > a.y - 40) return { k: 'persona', id: a.p.id };
  for (const [bx, by, , , , item] of boards()) { const { X, Y, w, h } = holoRect(bx, by); if (x >= X && x < X + w && y >= Y && y < Y + h) return item; }
  let best = null, bd = 40; for (const it of ITEMS) { const d = Math.hypot(it.x * T + 12 - x, it.y * T - 14 - y); if (!it.off && d < bd) { bd = d; best = it; } } const me = actors[meId]; if (me && Math.hypot(me.sx - x, me.sy - 20 - y) < 34) return { k: 'puesto', at: [me.desk.sx, me.desk.sy], name: 'Abrir tu terminal' }; for (const b of Object.values(actors)) if (b !== me && Math.hypot(b.sx - x, b.sy - 24 - y) < 20) return { k: 'terminal', id: b.p.id, at: World.nearest(b.desk.sx, b.desk.sy + 1), name: 'Ver su terminal' }; return best; }
function hoverAt(p) { if (first && view === 'station') { cv.style.cursor = 'crosshair'; return; } if (view !== 'station' || !S) { cv.style.cursor = 'pointer'; return; } hover = target(p); cv.style.cursor = hover ? 'pointer' : 'default'; }
function tap(p, finger = false) { if (view === 'tsunami') return setView('station'); if (!S || (play && play.still)) return;
  if (first) { const q = FP.pick(...p, finger ? 3 * dpr : 0), a = actors[meId]; if (q.id && actors[q.id]) return emit('use', 'persona', { id: q.id }); if (q.item) return walkAndUse(q.item); if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return; const n = a && World.nearest(Math.floor(q.x / T), Math.floor(q.y / T)); if (n) go(a, n); return; }
  const it = target(p); if (it && it.k === 'persona') return emit('use', 'persona', it); if (it) return walkAndUse(it); const me = self(); if (!me) return; const [x, y] = toWorld(...p), tx = Math.floor(x / T), ty = Math.floor(y / T), n = World.free(tx, ty) ? [tx, ty] : World.nearest(tx, ty); if (n) { cam.free = false; go(me, n); } }

window.Game = {
  scenery() { const L = fixed().slice(), arca = Tsunami.info(S).arca; for (const a of Object.values(actors)) { const o = office(a, true); L.push(o.desk, o.chair); } for (const { p, at: [x, y] } of capsules) L.push({ c: capsuleArt(p, pts(p) / arca), x: x * T + 12, y: (y + 1) * T - 4 }); return L; },   // everything that stands still, for asalto.js
  guest(v) { guest = v; }, get playing() { return play; }, play(v) { play = v || null; stick = null; keys.clear(); if (!play) { cam.tz = self() ? homeZoom() : fitZoom(); return; } setFirst(false); setScene(false); watch(null); setView('station'); cam.free = false; near = null; emit('prompt', null); resize(); cam.tz = zoomSteps().filter(z => cv.width / z >= 250).pop() || homeZoom(); },
  put(q, sit) { const a = actors[meId]; if (!a) return; Object.assign(a, { x: q.x, y: q.y, dir: q.dir, path: [], then: null, goal: null, goingHome: false, seat: false, sofa: null, chair: sit ? q : null }); if (!sit) rise(a); cam.free = false; cam.x = a.x; cam.y = a.y - 14; fade = 1; },   // straight to that place, without walking
  rush(a, dt) { toSeat(a); follow(a, dt, .13); }, taken: id => !!actors[id] && taken(actors[id]), get away() { return away; }, set away(v) { away = v || null; },   // for alien.js and ui.js
  calm, quality, on, sync, setView, setFirst, setScene, watch, sitAt, react, say, sign, pads, show, zoom, use: () => use(near), pts, lvl, working, audited, asleep, clean, lookOf, actors, mini, cam, ITEMS,
  get state() { return S; }, get view() { return view; }, get me() { return meId; }, haunt, get spirit() { return ghost; }, get room() { return meId ? roomId : ''; }, sendHome(id) { const a = actors[id]; if (a && id !== meId) { a.live = null; a.sofa = a.chair = null; a.role = ''; a.flag = false; toSeat(a); } }, get first() { return first; }, get scene() { return scene; }, get tele() { return !!tele; }, get ang() { return ang; }, get pitch() { return pitch; }, get aimed() { return aimed; }, get fine() { return fine; }, get near() { return near; }, get overview() { return cam.tz <= fitZoom() * 1.05; },
  enter(id) { if (first) setFirst(false); setScene(false); watch(null); meId = id && actors[id] ? id : null; near = null; roomId = ''; if (meId) ghost = null; const a = self(); if (a) { a.path = []; a.then = null; a.goingHome = false; a.party = 0; cam.free = false; cam.x = a.x; cam.y = a.y; resize(); cam.tz = homeZoom(); } else { cam.free = true; resize(); cam.tz = fitZoom(); } emit('prompt', null); },   // resize first: at the very beginning the canvas has no size yet, and whoever closed the welcome saw the station tiny
  tryLook(id, code) { preview = id && code ? { id, code } : null; prepareLooks(); },
  walkTo(roomIdent) { let r = World.ROOMS.find(q => q.id === roomIdent); const a = self(); if (!r) return; if (r.id === 'salon' && a) r = { ...r, y: 35, h: 4 };   // by the door, not on the stage
    if (play && play.still) return; setScene(false); watch(null); if (view !== 'station') setView('station'); const taken = (x, y) => Object.values(actors).some(b => { if (b === a) return false; const [bx, by] = tileOf(b); return Math.abs(bx - x) < 2 && Math.abs(by - y) < 2; }); let c = World.nearest(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)); for (let i = 0; i < 24; i++) { const x = Math.floor(r.x + 1 + Math.random() * (r.w - 2)), y = Math.floor(r.y + 1 + Math.random() * (r.h - 2)); if (World.free(x, y) && !taken(x, y)) { c = [x, y]; break; } } if (a) { cam.free = false; go(a, c); } else { cam.free = true; cam.x = (r.x + r.w / 2) * T; cam.y = (r.y + r.h / 2) * T; cam.tz = Math.max(cam.tz, homeZoom()); } },
  useItem(k) { if (play) return; const L = ITEMS.filter(i => i.k === k), a = actors[meId], d = i => Math.hypot(i.x * T - a.x, i.y * T - a.y); if (!L.length) return; if (view !== 'station') setView('station'); walkAndUse(a ? L.sort((p, q) => d(p) - d(q))[0] : L[0]); },
  // to their own desk, and sitting. 'aqui': they already are; 'no': leaving now would end something they are in (a game, a debate, a video); 'va': on the way
  toDesk(then) {
    const a = actors[meId]; if (!a || play || a.held || tele || a.role || (a.chair && show.dim)) return 'no'; if (a.seat && !a.path.length) return 'aqui'; if (view !== 'station') setView('station'); setScene(false); cam.free = false;
    const sit = () => { Object.assign(a, { x: a.sx, y: a.sy, dir: 'u', seat: true, hurry: false, path: [] }); if (first) ang = heading.u; then(); }; go(a, [a.desk.sx, a.desk.sy], sit); a.hurry = true; if (!a.path.length && a.then) { a.then = null; sit(); } return 'va';
  }, get post() { return post; },
  standUp() { const a = actors[meId]; if (a && (a.chair || a.goal)) rise(a); },
  clearStage() { const a = actors[meId]; if (a && !a.path.length && ((a.x - STAGE.x) / 120) ** 2 + ((a.y - STAGE.y) / 72) ** 2 < 1) go(a, World.nearest(Math.max(2, Math.min(14, Math.floor(a.x / T))), 36)); },   // whoever has no part in it steps aside
  visible(id) { const a = actors[id]; if (!a || view !== 'station') return false; return first ? !!FP.at(a.x, a.y, 30) : inView(a); },
  walkTo2(id) { const a = actors[meId], b = actors[id]; if (!a || !b || play) return; if (view !== 'station') setView('station'); setScene(false); cam.free = false; const [x, y] = tileOf(b), d = q => Math.hypot(q[0] * T + 12 - a.x, q[1] * T + 18 - a.y), n = [[x - 1, y], [x + 1, y], [x, y + 1], [x, y - 1]].filter(q => World.free(...q)).sort((p, q) => d(p) - d(q))[0] || World.nearest(x, y); if (n) go(a, n, () => { a.dir = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'r' : 'l') : b.y > a.y ? 'd' : 'u'; }); },
  focus(id) { const a = actors[id]; if (a && !play) { if (first) setFirst(false); setScene(false); watch(null); cam.free = true; cam.x = a.x; cam.y = a.y; cam.tz = homeZoom(); } }, press(k, v) { v ? keys.add(k) : keys.delete(k); },
  start() { paintMini(); requestAnimationFrame(frame); },
};
})();
