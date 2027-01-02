// The station: rooms, walls, furniture, lights and collisions. Everything is original art drawn in code.
// Units: 1 tile = 24 world pixels. Rooms are floor rectangles; the three rows above a room are its back wall.
(() => {
const T = 24, W = 48, H = 47, PW = W * T, PH = H * T, { shade, outline } = Sprites;

const ROOMS = [
  { id: 'tribunal', name: 'Tribunal', x: 1, y: 3, w: 13, h: 7, tint: '#2b2522', about: 'El Juez revisa las ideas' },
  { id: 'puente', name: 'Puente de mando', x: 15, y: 3, w: 18, h: 7, tint: '#2a2822', about: 'Puesto del CEO y rumbo de la temporada' },
  { id: 'observatorio', name: 'Observatorio', x: 34, y: 3, w: 13, h: 7, tint: '#1f262b', about: 'Desde aquí se ve venir el tsunami' },
  { id: 'pasillo', name: 'Pasillo central', x: 1, y: 13, w: 46, h: 2, tint: '#27282a', about: 'Conecta todas las salas' },
  { id: 'vestuario', name: 'Vestuario', x: 1, y: 18, w: 9, h: 11, tint: '#25262b', about: 'Cambia la apariencia de tu personaje' },
  { id: 'sala', name: 'Sala de arquitectos', x: 11, y: 18, w: 26, h: 11, tint: '#282624', about: 'Los puestos de trabajo y los tableros' },
  { id: 'arca', name: 'Arca', x: 38, y: 18, w: 9, h: 11, tint: '#1f2826', about: 'Las cápsulas de quienes se salvan' },
  { id: 'salon', name: 'Salón', x: 1, y: 32, w: 15, h: 14, tint: '#2c2521', about: 'Debates, pitch, juegos y voz' },
  { id: 'esclusa', name: 'Esclusa', x: 17, y: 32, w: 14, h: 7, tint: '#25272a', about: 'Entrada a la estación' },
  { id: 'archivo', name: 'Archivo', x: 32, y: 32, w: 15, h: 14, tint: '#262521', about: 'Entregas de los agentes, Mao Merin y la oficina de los bots' },
];
// passages: vertical ones cut a back wall (3 tiles deep), horizontal ones cut the thin side wall
const DOORS = [[7, 10, 2, 3], [23, 10, 2, 3], [40, 10, 2, 3], [5, 15, 2, 3], [23, 15, 2, 3], [42, 15, 2, 3], [5, 29, 2, 3], [23, 29, 2, 3], [42, 29, 2, 3],
  [10, 23, 1, 2], [37, 23, 1, 2], [16, 35, 1, 2], [31, 35, 1, 2]];
// desk anchors (3 tiles wide); the seat is one tile below the middle. Fixed order: a new member never moves the others.
const DESKS = [];
for (const [y, xs] of [[18, [20, 25, 16, 29]], [21, [20, 25, 16, 29]], [18, [12, 33]], [21, [12, 33]], [27, [20, 25, 16, 29, 12, 33]], [24, [12, 33]]]) for (const x of xs) DESKS.push({ x, y, sx: x + 1, sy: y + 1 });
const CEO_SEAT = { x: 22, y: 5, sx: 23, sy: 6 };
const SPOTS = { juez: [7, 7], ranking: [28, 26], ideas: [18, 26], spawn: [23, 36], ark: [42, 21], sofa: [[4, 35], [6, 35], [9, 36], [11, 34]], stars: [[37, 5], [43, 5]], bench: [[3, 9], [11, 9]] };

// the Salon's stage, in world pixels: a table with two chairs, twelve seats around it and a podium. The numbers of the
// seats are the ones relay/src/stage.js hands out. The game table has two chairs
const STAGE = { x: 204, y: 1000, star: { x: 158, y: 1004, dir: 'r' }, chair: { x: 250, y: 1004, dir: 'l' }, host: { x: 204, y: 884, dir: 'd' }, seats: [] };
for (let k = 0; k < 12; k++) { const a = (k + .5) * Math.PI / 6; STAGE.seats.push({ x: Math.round(204 + 144 * Math.sin(a)), y: Math.round(998 - 84 * Math.cos(a)), dir: 'dllllu'[k] || 'urrrrd'[k - 6] }); }
const FOUR = { x: 264, y: 862, seats: [{ x: 228, y: 860, dir: 'r' }, { x: 300, y: 860, dir: 'l' }] };
const CHESS = { x: 120, y: 878, seats: [{ x: 158, y: 878, dir: 'l' }, { x: 82, y: 878, dir: 'r' }] };   // white, black
const TELE = { x: 56, y: 726, w: 56, h: 35 };   // the picture of the television, on the wall by the door
const outer = (x, y) => x >= 17 && x < 31 && y >= 40;   // outside the hull: the ship docked at the airlock

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (() => { let s = 90210; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// a metal block: lit top and left edge, dark bottom and right edge
const bev = (g, x, y, w, h, c, k = 1) => { R(g, x, y, w, h, c); R(g, x, y, w, 1, shade(c, .22 * k)); R(g, x, y, 1, h, shade(c, .12 * k)); R(g, x, y + h - 1, w, 1, shade(c, -.4 * k)); R(g, x + w - 1, y, 1, h, shade(c, -.3 * k)); };
const grit = (g, x, y, w, h, n, a = .1) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < .6 ? `rgba(0,0,0,${a})` : `rgba(255,235,205,${a * .5})`; g.fillRect(x + (rnd() * w | 0), y + (rnd() * h | 0), 1 + (rnd() * 2 | 0), 1); } };

const lights = [];   // {x,y,r,c,a} fixed lamps, baked into the light map
const props = [];    // {c,x,y,base,draw?} tall things that characters can walk behind
const solid = new Uint8Array(W * H).fill(1);
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const occupied = new Uint8Array(W * H);   // desks and capsules come and go; the floor plan and permanent blocks do not
const free = (x, y) => inside(x, y) && !solid[y * W + x] && !occupied[y * W + x];
const block = (x, y, w = 1, h = 1) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inside(i, j)) solid[j * W + i] = 1; };
const roomAt = (x, y) => ROOMS.find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) || null;

// ---------------------------------------------------------------- floor and walls
const isFloor = new Uint8Array(W * H), face = new Uint8Array(W * H);   // face: the two rows of a back wall
const STRIPE = { tribunal: '#6b3a2c', observatorio: '#2c5866', arca: '#2c6650', vestuario: '#4b4a78', salon: '#7a4a2a' };
for (const [x, y, w, h] of [...ROOMS.map(r => [r.x, r.y, r.w, r.h]), ...DOORS]) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { solid[j * W + i] = 0; isFloor[j * W + i] = 1; }

function floorPlates(g, r) {
  const X = r.x * T, Y = r.y * T, w = r.w * T, h = r.h * T, c = r.tint;
  R(g, X, Y, w, h, c);
  for (let y = 0; y < h; y += 48) for (let x = 0; x < w; x += 48) {
    const pw = Math.min(48, w - x), ph = Math.min(48, h - y), k = (rnd() - .5) * .07;
    R(g, X + x, Y + y, pw, ph, shade(c, k)); grit(g, X + x, Y + y, pw, ph, 46);
    R(g, X + x, Y + y, pw, 1, shade(c, .13)); R(g, X + x, Y + y, 1, ph, shade(c, .08)); R(g, X + x, Y + y + ph - 1, pw, 1, shade(c, -.5)); R(g, X + x + pw - 1, Y + y, 1, ph, shade(c, -.45));
    for (const [bx, by] of [[4, 4], [pw - 6, 4], [4, ph - 6], [pw - 6, ph - 6]]) { R(g, X + x + bx, Y + y + by, 2, 2, shade(c, .24)); R(g, X + x + bx + 1, Y + y + by + 1, 1, 1, shade(c, -.55)); }
    if (rnd() < .12 && pw === 48 && ph === 48) { R(g, X + x + 12, Y + y + 14, 24, 20, shade(c, -.45)); for (let i = 0; i < 5; i++) R(g, X + x + 14, Y + y + 16 + i * 4, 20, 2, shade(c, .06)); }
    if (rnd() < .1) { g.globalAlpha = .18; R(g, X + x + 10, Y + y + 18, 22, 7, '#000'); R(g, X + x + 14, Y + y + 15, 13, 13, '#000'); g.globalAlpha = 1; }
  }
}
function carpet(g, x, y, w, h, c) { const X = x * T, Y = y * T; R(g, X, Y, w * T, h * T, c); for (let j = 0; j < h * T; j += 2) for (let i = (j / 2) % 2 * 2; i < w * T; i += 4) R(g, X + i, Y + j, 1, 1, shade(c, .09)); g.strokeStyle = shade(c, .3); g.strokeRect(X + 3.5, Y + 3.5, w * T - 7, h * T - 7); grit(g, X, Y, w * T, h * T, w * h * 12, .13); }

const oval = (g, x, y, rx, ry, c, dots) => { for (let j = -ry; j < ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((j + .5) / ry) ** 2))); R(g, x - w, y + j, w * 2, 1, c); if (dots && j % 2 === 0) for (let i = -w + 2 + (j / 2 & 1) * 2; i < w - 1; i += 4) R(g, x + i, y + j, 1, 1, dots); } };
function arena(g) { const { x, y } = STAGE; oval(g, x, y, 173, 103, '#241512'); oval(g, x, y, 171, 101, '#8a6526'); oval(g, x, y, 169, 99, '#43231f', '#532d28'); oval(g, x, y, 112, 62, '#8a6526'); oval(g, x, y, 110, 60, '#2f1a17', '#3a211d'); }
function space(g) {   // seen from the overview: stars, the docked shuttle, a dish and the solar wings
  const X = 17 * T, Y = 40 * T, w = 14 * T, h = 7 * T; R(g, X, Y, w, h, '#05070b'); for (let i = 0; i < 50; i++) R(g, X + (rnd() * w | 0), Y + (rnd() * h | 0), 1, 1, i % 5 ? '#46515e' : '#ffe2b8');
  const s = 576; bev(g, s - 18, Y, 36, 20, '#4a4e55'); R(g, s - 14, Y + 7, 28, 2, '#17191b'); R(g, s - 14, Y + 13, 28, 2, '#b9791c');
  for (const k of [-1, 1]) for (let i = 0; i < 46; i++) R(g, k < 0 ? s - 34 - i : s + 33 + i, Y + 62 + (i >> 1), 1, 40 - (i >> 1), i % 9 ? (k < 0 ? '#6f767e' : '#4f555c') : '#3a3e44');
  for (let j = 0; j < 118; j++) { const m = j < 12 ? 22 + j : j < 74 ? 34 : Math.round(34 - (j - 74) ** 1.6 / 22); if (m < 3) break; R(g, s - m, Y + 20 + j, m * 2, 1, '#8b929a'); R(g, s - m, Y + 20 + j, Math.ceil(m * .5), 1, '#a9b0b7'); R(g, s + m - Math.ceil(m * .4), Y + 20 + j, Math.ceil(m * .4), 1, '#5f666e'); }
  R(g, s - 34, Y + 48, 68, 3, '#d98a1f'); R(g, s - 34, Y + 53, 68, 1, '#5f666e'); for (const i of [-20, -6, 8]) R(g, s + i, Y + 60, 11, 7, '#17212b'); bev(g, s - 14, Y + 86, 28, 13, '#1b3140'); R(g, s - 11, Y + 88, 9, 3, '#6fb0c4'); for (const i of [-26, 18]) bev(g, s + i, Y + 24, 9, 12, '#3a3e44');
  bev(g, X + 34, Y, 6, 26, '#4a4e55'); oval(g, X + 37, Y + 34, 21, 12, '#6f767e'); oval(g, X + 37, Y + 36, 17, 9, '#3a3f46'); R(g, X + 36, Y + 30, 2, 16, '#c9ced3'); R(g, X + 35, Y + 45, 4, 3, '#c8413b');
  bev(g, 699, Y, 6, 126, '#4a4e55'); for (const a of [663, 707]) for (const py of [16, 72]) { const b = Y + py; bev(g, a, b, 34, 50, '#2c3a4a'); for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) R(g, a + 3 + i * 15, b + 3 + j * 15, 13, 13, (i + j) % 3 ? '#16304a' : '#1c3d5c'); R(g, a + 3, b + 3, 28, 1, '#4d7da3'); }
}

function wallFace(g, x, y, w, style) {   // w tiles wide, 2 tiles tall
  const X = x * T, Y = y * T, PX = w * T, c = '#33363b';
  R(g, X, Y, PX, 48, c); R(g, X, Y, PX, 2, '#0f1012'); R(g, X, Y + 2, PX, 3, '#4d5157'); R(g, X, Y + 5, PX, 1, '#1a1c1f');
  for (let i = 0; i < PX; i += 72) {
    const pw = Math.min(72, PX - i); if (pw < 20) { R(g, X + i, Y + 6, pw, 34, '#26282c'); continue; }
    bev(g, X + i, Y + 6, 7, 38, '#454950'); R(g, X + i + 2, Y + 10, 3, 30, '#2a2d31'); R(g, X + i + 3, Y + 13, 1, 24, '#5b6068');
    bev(g, X + i + 9, Y + 9, pw - 11, 25, '#2a2c30', .8); R(g, X + i + 11, Y + 11, pw - 15, 21, '#232529'); grit(g, X + i + 11, Y + 11, pw - 15, 21, 40, .16);
    if (rnd() < .5 && pw > 50) { for (let k = 0; k < 4; k++) R(g, X + i + pw - 26, Y + 14 + k * 4, 16, 2, '#121315'); }
    if (rnd() < .45) { R(g, X + i + 13, Y + 26, 12, 3, '#16181a'); R(g, X + i + 14, Y + 27, 2, 1, '#7bc88a'); R(g, X + i + 18, Y + 27, 2, 1, '#ffaa33'); }
  }
  R(g, X, Y + 35, PX, 2, '#17191b'); R(g, X, Y + 37, PX, 3, style || '#5a4a30'); R(g, X, Y + 37, PX, 1, shade(style || '#5a4a30', .25)); R(g, X, Y + 40, PX, 6, '#26282c'); R(g, X, Y + 40, PX, 1, '#3c4046'); R(g, X, Y + 46, PX, 2, '#0c0d0e');
}
function lamp(g, px, py, c = '#ffc56b', r = 105, a = .8) { bev(g, px - 13, py, 26, 7, '#4a4e55'); R(g, px - 10, py + 2, 20, 3, shade(c, .35)); R(g, px - 10, py + 4, 20, 1, c); lights.push({ x: px, y: py + 34, r, c, a }); }

function buildShell(g) {
  space(g); for (const r of ROOMS) floorPlates(g, r);
  for (const [x, y, w, h] of DOORS) { const X = x * T, Y = y * T; R(g, X, Y, w * T, h * T, '#1d1f22'); for (let i = 0; i < h * T; i += 6) R(g, X, Y + i, w * T, 1, '#2c2f33'); grit(g, X, Y, w * T, h * T, 60); }
  carpet(g, 2, 33, 6, 4, '#3b2420'); arena(g); carpet(g, 33, 40, 13, 6, '#1c2a33'); carpet(g, 5, 6, 5, 3, '#33201f'); carpet(g, 21, 6, 6, 2, '#332a18');
  // back walls: any floor cell whose upper neighbour is not floor gets a two-tile face above it
  for (const r of ROOMS) { let run = null; const st = STRIPE[r.id];
    for (let x = r.x; x <= r.x + r.w; x++) { const open = x < r.x + r.w && !isFloor[(r.y - 1) * W + x]; if (open && run === null) run = x; if (!open && run !== null) { wallFace(g, run, r.y - 2, x - run, st); run = null; } } }
  // wall tops: every solid cell that touches floor or a wall face
  for (const r of ROOMS) for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y - 1, r.y - 2]) if (y >= 0 && !isFloor[y * W + x]) face[y * W + x] = 1;
  const top = (x, y) => inside(x, y) && !isFloor[y * W + x] && !face[y * W + x] && !outer(x, y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (top(x, y)) {
    const X = x * T, Y = y * T, c = '#3d4147'; R(g, X, Y, T, T, c); R(g, X + 4, Y + 4, T - 8, T - 8, '#34373c'); grit(g, X, Y, T, T, 8);
    if (!top(x, y - 1)) { R(g, X, Y, T, 2, '#6a6f77'); R(g, X, Y + 2, T, 2, '#4a4e55'); } if (!top(x, y + 1)) { R(g, X, Y + T - 3, T, 3, '#1b1d20'); R(g, X, Y + T - 4, T, 1, '#575c64'); }
    if (!top(x - 1, y)) { R(g, X, Y, 2, T, '#5d626a'); R(g, X + 2, Y, 1, T, '#24262a'); } if (!top(x + 1, y)) { R(g, X + T - 2, Y, 2, T, '#202225'); R(g, X + T - 3, Y, 1, T, '#575c64'); }
    if ((x + y) % 4 === 0) { R(g, X + 11, Y + 11, 2, 2, '#666b73'); R(g, X + 12, Y + 12, 1, 1, '#17181a'); }
  }
  // door frames with a lit strip
  for (const [x, y, w, h] of DOORS) { const X = x * T, Y = y * T;
    if (h === 3) { bev(g, X - 5, Y + 4, 6, h * T - 6, '#565b63'); bev(g, X + w * T - 1, Y + 4, 6, h * T - 6, '#565b63'); for (const lx of [X - 3, X + w * T + 1]) { R(g, lx, Y + 22, 2, 26, '#b9791c'); R(g, lx, Y + 24, 1, 22, '#ffd08a'); }
      for (let i = 0; i < w * T; i += 12) { R(g, X + i, Y + h * T - 5, 6, 4, '#a87a1e'); R(g, X + i + 6, Y + h * T - 5, 6, 4, '#1a1a1a'); } lights.push({ x: X + T, y: Y + 40, r: 52, c: '#ffb04d', a: .5 }); }
    else { R(g, X, Y, T, 3, '#565b63'); R(g, X, Y + h * T - 3, T, 3, '#565b63'); R(g, X + 6, Y + 1, 12, 1, '#ffd08a'); R(g, X + 6, Y + h * T - 2, 12, 1, '#ffd08a'); lights.push({ x: X + 12, y: Y + T, r: 40, c: '#ffb04d', a: .45 }); } }
  // contact shadow under back walls and beside side walls
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isFloor[y * W + x]) { const X = x * T, Y = y * T;
    if (y && !isFloor[(y - 1) * W + x]) for (let i = 0; i < 10; i++) R(g, X, Y + i, T, 1, `rgba(0,0,0,${.42 - i * .042})`);
    if (x && !isFloor[y * W + x - 1]) for (let i = 0; i < 6; i++) R(g, X + i, Y, 1, T, `rgba(0,0,0,${.3 - i * .05})`); }
}

// ---------------------------------------------------------------- furniture
// prop(): a sprite standing on the floor. (x, y) = its left tile and the tile row where it touches the ground.
function prop(x, y, w, h, fn, o = {}) {
  const c = cv(w + 2, h + 2), g = c.getContext('2d'); g.translate(1, 1); fn(g); if (!o.soft) outline(c);
  const px = x * T + (o.dx || 0) - 1, base = (y + 1) * T + (o.dy || 0); props.push({ c, x: px, y: base - h - 1, base: base + (o.z || 0), at: base, tall: o.tall || Math.min(47, h > 38 ? h : h * .8), form: o.form, deep: o.deep });   // form and deep: how it is in 3D, see solid() in fp.js
  if (o.solid !== false) block(Math.round(x), y, Math.max(1, Math.round((o.sw || w) / T)), o.sh || 1);
}
const plant = (x, y, big) => prop(x, y, 22, big ? 44 : 34, g => { const b = big ? 44 : 34; bev(g, 5, b - 12, 12, 11, '#5b4a35'); R(g, 4, b - 13, 14, 3, '#75603f'); for (let i = 0; i < 26; i++) { const a = rnd() * 3.1 + 3.2, d = 5 + rnd() * (b - 20) * .55, px = 10 + Math.cos(a) * d * .7, py = b - 15 + Math.sin(a) * d; R(g, px | 0, py | 0, 3, 4, ['#2f6b3a', '#3f8a4a', '#24532d', '#57a45c'][i % 4]); } }, { sw: 24, form: 'cross' });
const chair = (g, x, y, c = '#33415c') => { bev(g, x + 3, y, 14, 14, c); R(g, x + 5, y + 3, 10, 8, shade(c, -.2)); bev(g, x + 2, y + 13, 16, 5, shade(c, .08)); R(g, x + 9, y + 18, 2, 4, '#17181a'); R(g, x + 4, y + 21, 12, 2, '#24262a'); };

function deskArt(g, w, wide) {
  // consoles seen from the front: hooded screens on a keyboard bench
  R(g, 0, 26, w, 22, '#4a4034'); R(g, 0, 26, w, 2, '#75664f'); bev(g, 0, 28, w, 9, '#5b5040'); R(g, 0, 37, w, 11, '#2c2721'); R(g, 3, 39, w - 6, 7, '#231f1a');
  for (let i = 5; i < w - 5; i += 4) { R(g, i, 30, 3, 2, i % 3 ? '#2a2620' : '#8a7448'); R(g, i, 33, 3, 2, '#2a2620'); }
  R(g, 6, 42, 3, 1, '#ffaa33'); R(g, w - 9, 42, 3, 1, '#7bc88a');
  bev(g, 4, 0, w - 8, 27, '#4d525a'); R(g, 7, 3, w - 14, 20, '#0d1114'); if (wide) { R(g, w / 2 - 2, 2, 4, 23, '#4d525a'); }
  R(g, 7, 3, w - 14, 1, '#1f272c'); R(g, 6, 24, w - 12, 2, '#2c3036');
}
function seatArt(dir, c, trim) {   // a chair by the way it faces; its feet are 2 px above the bottom edge
  const k = cv(28, 32), g = k.getContext('2d'); if (dir === 'l') { g.translate(28, 0); g.scale(-1, 1); } const legs = () => { R(g, 5, 25, 3, 4, '#17181a'); R(g, 20, 25, 3, 4, '#17181a'); };
  if (dir === 'd') { bev(g, 2, 2, 24, 18, c); R(g, 5, 6, 18, 12, shade(c, -.22)); R(g, 2, 2, 24, 2, trim); bev(g, 3, 19, 22, 6, shade(c, .1)); legs(); }
  else if (dir === 'u') { bev(g, 4, 9, 20, 15, c); R(g, 7, 13, 14, 8, shade(c, -.2)); R(g, 4, 9, 20, 2, trim); legs(); }
  else { bev(g, 2, 4, 6, 19, c); R(g, 2, 4, 6, 2, trim); bev(g, 4, 19, 19, 6, shade(c, .1)); legs(); }
  return outline(k);
}
const setSeat = (s, c, trim) => { const art = Object.fromEntries([...'udlr'].map(d => [d, seatArt(d, c, trim)])); props.push({ c: art[s.dir], x: s.x - 14, y: s.y - 28, base: s.y + (s.dir === 'u' ? 3 : -5), at: s.y, tall: 27, seat: { dir: s.dir, art, c, trim } }); };
const deskSprite = cv(74, 50), ceoDesk = cv(98, 50);
{ let g = deskSprite.getContext('2d'); g.translate(1, 1); deskArt(g, 72); outline(deskSprite); g = ceoDesk.getContext('2d'); g.translate(1, 1); deskArt(g, 96, true); R(g, 0, 26, 96, 2, '#d9a53a'); outline(ceoDesk); }
const chairSprite = cv(22, 26); { const g = chairSprite.getContext('2d'); g.translate(1, 1); chair(g, 0, 0); outline(chairSprite); }

// what each bot keeps on its desk
const DESKTOP = {
  taller(q, w) { for (const s of [3, w - 21]) { bev(q, s, 0, 18, 11, '#3a3e44'); R(q, s + 2, 2, 14, 7, '#07180f'); for (let i = 0; i < 3; i++) R(q, s + 3, 3 + i * 2, 5 + i * 3 % 8, 1, i % 2 ? '#f3bf62' : '#2f9a5f'); } Bots.LAMPS.forEach((c, i) => R(q, w / 2 - 14 + i * 8, 25, 5, 4, shade(c, .1))); },
  investigador(q) { bev(q, 1, 1, 11, 10, '#8a5c38'); R(q, 3, 3, 7, 3, '#e6d9b8'); R(q, 3, 7, 7, 1, '#c9b48a'); R(q, 34, 1, 9, 8, '#2f7fc0'); R(q, 36, 2, 4, 3, '#57a45c'); R(q, 39, 6, 3, 2, '#57a45c'); R(q, 37, 9, 3, 2, '#c49a4e'); },
  ventas(q) { bev(q, 1, 5, 12, 6, '#c8413b'); R(q, 0, 3, 14, 3, '#25282d'); R(q, 4, 7, 6, 2, '#ffd08a'); R(q, 33, 3, 10, 8, '#f4f7fb'); R(q, 35, 7, 2, 3, '#35b57c'); R(q, 38, 5, 2, 5, '#35b57c'); R(q, 41, 4, 1, 6, '#35b57c'); },
  creador(q) { R(q, 2, 4, 8, 7, '#d9d6cc'); for (const [x, c] of [[2, '#e8486f'], [5, '#ffc933'], [8, '#5fd0d6']]) R(q, x, 0, 2, 5, c); R(q, 32, 2, 11, 9, '#2b1a52'); R(q, 32, 2, 11, 2, '#5fd0d6'); R(q, 34, 5, 7, 1, '#ff8fb0'); R(q, 34, 7, 5, 1, '#ffd65c'); },
  revisor(q) { for (let i = 0; i < 4; i++) R(q, 1 + i % 2, 9 - i * 2, 13, 2, i % 2 ? '#c9d1dc' : '#f7f3e6'); R(q, 4, 1, 6, 1, '#1f9d63'); bev(q, 34, 6, 9, 5, '#7a3a2e'); R(q, 37, 2, 3, 4, '#a5713a'); },
};
function furnish(g) {
  // -- tribunal
  prop(5, 5, 96, 40, q => { bev(q, 0, 6, 96, 34, '#5a3a26'); R(q, 0, 4, 96, 5, '#8a5c38'); R(q, 0, 4, 96, 1, '#b98252'); for (let i = 6; i < 90; i += 22) bev(q, i, 14, 18, 21, '#4a2f1e'); R(q, 40, 15, 16, 16, '#b9791c'); R(q, 42, 17, 12, 12, '#4a2f1e'); R(q, 47, 18, 2, 10, '#ffd08a'); R(q, 43, 20, 10, 1, '#ffd08a'); R(q, 43, 21, 3, 3, '#ffd08a'); R(q, 50, 21, 3, 3, '#ffd08a'); }, { tall: 25 });
  for (const x of [2, 10]) prop(x, 8, 70, 22, q => { bev(q, 0, 0, 70, 9, '#6a4529'); bev(q, 0, 10, 70, 6, '#7d5434'); R(q, 4, 16, 4, 6, '#3a2517'); R(q, 62, 16, 4, 6, '#3a2517'); }, { tall: 13, form: [{ v: [0, 10], y: [12, 9] }, { v: [10, 22], y: [12, 0] }] });
  for (const x of [2, 11]) { const X = x * T; bev(g, X, 28, 42, 26, '#3a2517'); for (let i = 0; i < 12; i++) R(g, X + 3 + i * 3, 31, 2, 9, ['#8a3b32', '#b9791c', '#3f5f8a', '#5c7a45'][i % 4]); for (let i = 0; i < 12; i++) R(g, X + 3 + i * 3, 43, 2, 9, ['#5c7a45', '#8a3b32', '#c9b48a'][i % 3]); }
  plant(1, 4); plant(13, 4);
  // -- bridge: wall screens (the live numbers are drawn on them each frame)
  bev(g, 17 * T, 26, 104, 34, '#4a4e55'); R(g, 17 * T + 3, 29, 98, 28, '#0a1012'); bev(g, 26 * T, 26, 104, 34, '#4a4e55'); R(g, 26 * T + 3, 29, 98, 28, '#0a1012');
  bev(g, 21.6 * T, 26, 96, 34, '#4a4e55'); R(g, 21.6 * T + 3, 29, 90, 28, '#060a10');
  for (const x of [16, 29]) prop(x, 5, 72, 34, q => { bev(q, 0, 12, 72, 22, '#4a4e55'); R(q, 0, 12, 72, 3, '#6a6f77'); R(q, 4, 17, 64, 7, '#14181a'); for (let i = 0; i < 14; i++) R(q, 6 + i * 4.4, 19 + (i % 2) * 2, 3, 1, ['#ffaa33', '#7bc88a', '#39b6c9'][i % 3]); bev(q, 8, 0, 24, 13, '#3a3e44'); R(q, 10, 2, 20, 9, '#0e1a18'); bev(q, 40, 0, 24, 13, '#3a3e44'); R(q, 42, 2, 20, 9, '#1a1408'); }, { form: [{ v: [0, 14], y: [12, 5] }, { v: [12, 36], y: [18, 0] }] });
  plant(15, 9, 1); plant(32, 9, 1);
  // -- observatory: telescope, instruments. The window itself is drawn live.
  prop(40, 6, 46, 60, q => { R(q, 21, 34, 4, 22, '#5b616a'); R(q, 10, 54, 26, 3, '#3a3e44'); R(q, 12, 46, 3, 10, '#4a4e55'); R(q, 31, 46, 3, 10, '#4a4e55'); q.save(); q.translate(23, 32); q.rotate(-.62); bev(q, -22, -8, 44, 15, '#8a6a34'); R(q, 18, -9, 6, 17, '#c49a4e'); R(q, -28, -4, 8, 8, '#2a2d31'); R(q, -6, -8, 3, 15, '#5a431e'); q.restore(); bev(q, 17, 28, 12, 10, '#4a4e55'); }, { sw: 48, form: 'cross' });
  prop(34, 8, 46, 30, q => { bev(q, 0, 8, 46, 22, '#3f444b'); R(q, 3, 11, 40, 8, '#0c1a20'); for (let i = 0; i < 9; i++) R(q, 5 + i * 4, 17 - (i * 7 % 6), 3, 1 + (i * 7 % 6), '#39b6c9'); R(q, 5, 23, 12, 3, '#ffaa33'); });
  prop(45, 8, 46, 30, q => { bev(q, 0, 8, 46, 22, '#3f444b'); R(q, 3, 11, 40, 8, '#0c1a20'); q.fillStyle = '#7bc88a'; for (let i = 0; i < 38; i++) q.fillRect(4 + i, 15 + Math.round(Math.sin(i / 3) * 3), 1, 1); });
  // -- corridor
  for (const x of [1, 46]) plant(x, 13);
  for (const x of [12, 34]) { bev(g, x * T, 14.2 * T, 44, 13, '#4a4034'); R(g, x * T, 14.2 * T, 44, 3, '#75664f'); block(x, 14, 2, 1); }
  for (let x = 2; x < 46; x += 3) { R(g, x * T, 14 * T - 1, 30, 2, '#4a3a1c'); R(g, x * T + 4, 14 * T - 1, 22, 1, '#8a6526'); }
  // -- wardrobe: lockers on the wall, mirror, racks
  for (let i = 0; i < 8; i++) { if (i > 0 && i < 5) continue; const X = (1.2 + i * 1.08) * T; bev(g, X, 16 * T + 6, 24, 40, ['#4b4a6b', '#454462'][i % 2]); for (let k = 0; k < 3; k++) R(g, X + 6, 16 * T + 12 + k * 3, 12, 1, '#23223a'); R(g, X + 18, 16 * T + 26, 2, 5, '#c49a4e'); }
  R(g, 62, 16 * T + 8, 52, 36, '#8a8f96'); R(g, 65, 16 * T + 11, 46, 30, '#5d7d88'); R(g, 68, 16 * T + 13, 9, 26, '#7fa3ae'); R(g, 80, 16 * T + 13, 3, 26, '#7fa3ae');
  prop(1, 25, 46, 48, q => { R(q, 2, 4, 3, 44, '#5b616a'); R(q, 41, 4, 3, 44, '#5b616a'); R(q, 2, 4, 42, 3, '#7a8089'); ['#c8413b', '#e2b32c', '#3f7fc9', '#2e9a4f', '#d9d6cc'].forEach((c, i) => { R(q, 7 + i * 7, 8, 6, 22 + (i % 2) * 5, c); R(q, 7 + i * 7, 8, 1, 22, shade(c, .25)); R(q, 9 + i * 7, 6, 1, 3, '#17181a'); }); }, { deep: 6 });
  prop(7, 27, 60, 20, q => { bev(q, 0, 0, 60, 9, '#6a4529'); R(q, 4, 9, 4, 10, '#3a2517'); R(q, 52, 9, 4, 10, '#3a2517'); }, { deep: 14 });
  prop(1, 21, 30, 30, q => { bev(q, 0, 4, 30, 26, '#5b4a35'); R(q, 2, 6, 26, 4, '#2a2219'); R(q, 4, 0, 12, 8, '#c8413b'); R(q, 14, 2, 10, 6, '#e6d9b8'); });
  // -- architects' hall
  const holo = (x, y, c) => prop(x, y, 96, 30, q => { bev(q, 4, 8, 88, 21, '#3f444b'); bev(q, 0, 4, 96, 9, '#5b616a'); R(q, 5, 5, 86, 5, shade(c, -.55)); R(q, 5, 7, 86, 1, c); R(q, 10, 18, 14, 4, '#17191b'); R(q, 72, 18, 14, 4, '#17191b'); R(q, 12, 19, 4, 1, c); }, { sw: 96, tall: 19 });
  holo(17, 25, '#ffd34a'); holo(27, 25, '#ffaa33');
  for (const [x, y] of [[11, 28], [36, 28], [11, 18], [36, 18]]) plant(x, y, 1);
  // -- ark
  bev(g, 39 * T, 27.2 * T, 7 * T, 16, '#2c4a40'); block(39, 27, 7, 1); R(g, 39 * T + 4, 27.2 * T + 4, 7 * T - 8, 4, '#0e1f1a'); for (let i = 0; i < 20; i++) R(g, 39 * T + 6 + i * 8, 27.2 * T + 5, 4, 2, i % 4 ? '#2f7a5c' : '#7bc88a');
  // -- lounge: sofa by the door, machines along the wall, the game table beside it and the stage below
  prop(3, 34, 96, 34, q => { const c = '#7a3a2e'; bev(q, 0, 0, 96, 22, c); for (const x of [6, 50]) bev(q, x, 10, 40, 14, shade(c, .12)); bev(q, 0, 8, 7, 24, shade(c, -.1)); bev(q, 89, 8, 7, 24, shade(c, -.1)); R(q, 7, 24, 82, 8, shade(c, -.35)); }, { tall: 23, form: [{ v: [0, 24], y: [20, 14] }, { v: [12, 36], y: [14, 0], u: [8, 90] }, { v: [9, 36], y: [20, 0], u: [0, 8] }, { v: [9, 36], y: [20, 0], u: [90, 98] }] }); props[props.length - 1].name = 'sofa';
  prop(4, 36, 48, 18, q => { bev(q, 0, 0, 48, 11, '#6a4529'); R(q, 3, 11, 4, 7, '#3a2517'); R(q, 41, 11, 4, 7, '#3a2517'); R(q, 14, 0, 20, 11, '#2a1a10'); for (let i = 0; i < 64; i++) R(q, 16 + (i & 7) * 2, 1 + (i >> 3), 2, 1, (i + (i >> 3)) & 1 ? '#8a5c38' : '#e6c99a'); R(q, 39, 3, 5, 5, '#d9d6cc'); R(q, 40, 4, 3, 3, '#3a1f10'); }, { tall: 11, form: [{ v: [10, 20], z: [0, 11], y: [20, 0], top: [1, 12] }] });   // the chess table
  prop(8, 32, 34, 54, q => { bev(q, 1, 8, 32, 46, '#2f3a58'); R(q, 1, 2, 32, 9, '#d98a1f'); R(q, 1, 2, 32, 1, '#ffd08a'); R(q, 4, 5, 26, 3, '#4a2706'); R(q, 4, 13, 26, 18, '#0a1012'); q.fillStyle = '#1c7a93'; for (let i = 0; i < 24; i++) q.fillRect(5 + i, 29 - Math.round(10 * Math.exp(-i / 9)), 1, 1 + Math.round(10 * Math.exp(-i / 9))); R(q, 20, 24, 3, 5, '#ffd34a'); R(q, 26, 27, 2, 2, '#c8413b'); bev(q, 0, 32, 34, 7, '#45517a'); R(q, 5, 33, 2, 3, '#17181a'); R(q, 4, 32, 4, 2, '#c8413b'); for (const [i, c] of [[17, '#ffd34a'], [22, '#7bc88a'], [27, '#c8413b']]) R(q, i, 34, 3, 2, c); R(q, 12, 43, 10, 6, '#1b2236'); R(q, 14, 45, 6, 1, '#ffaa33'); });
  prop(12, 32, 34, 50, q => { bev(q, 0, 6, 34, 44, '#6a2f1c'); q.fillStyle = '#b9791c'; q.beginPath(); q.arc(17, 14, 16, Math.PI, 0); q.fill(); R(q, 3, 12, 28, 14, '#1a0f08'); R(q, 5, 14, 24, 10, '#ffaa33'); R(q, 7, 16, 9, 6, '#7a2f12'); R(q, 18, 16, 9, 6, '#2b6e64'); for (let i = 0; i < 6; i++) R(q, 6 + i * 4, 32, 2, 13, '#2a140a'); R(q, 3, 28, 28, 2, '#ffd08a'); });
  prop(14, 32, 40, 40, q => { bev(q, 0, 14, 40, 26, '#4a4e55'); bev(q, 5, 0, 18, 20, '#25282d'); R(q, 8, 4, 12, 3, '#c8413b'); R(q, 10, 12, 8, 6, '#0d0f12'); R(q, 12, 14, 4, 4, '#e6d9b8'); R(q, 27, 6, 6, 9, '#8a5c38'); R(q, 4, 24, 14, 12, '#3a3e44'); R(q, 22, 24, 14, 12, '#3a3e44'); }, { sw: 44, form: [{ v: [0, 21], y: [17, 6] }, { v: [15, 42], y: [20, 0] }] });
  bev(g, 233, 30 * T + 8, 50, 30, '#4a4e55'); R(g, 236, 30 * T + 11, 44, 24, '#0a1012');   // the arcade's records: the names are drawn live
  { const X = 180, Y = 30 * T + 8; R(g, X - 1, Y, 3, 6, '#5b616a'); R(g, X - 3, Y + 5, 7, 3, '#c49a4e'); R(g, X - 5, Y + 8, 11, 8, '#d9a53a'); R(g, X - 7, Y + 16, 15, 3, '#b9791c'); R(g, X - 4, Y + 8, 2, 8, '#ffe2a0'); R(g, X - 1, Y + 19, 3, 3, '#5b431e'); }
  prop(10, 35, 48, 22, q => { bev(q, 0, 0, 48, 13, '#7d5434'); R(q, 4, 13, 4, 9, '#3a2517'); R(q, 40, 13, 4, 9, '#3a2517'); }, { dy: -2, tall: 16, form: [{ v: [11, 24], z: [0, 16], y: [20, 0], top: [1, 11] }] });
  prop(2, 32, 64, 22, q => { bev(q, 0, 0, 64, 17, '#6a4529'); R(q, 0, 0, 64, 1, '#a8743f'); for (const x of [4, 44]) { R(q, x, 4, 16, 10, '#2a1a10'); for (let i = 0; i < 12; i++) R(q, x + 2 + i % 4 * 3 + 1, 5 + (i >> 2) * 3, 1, 2, '#5b3a22'); } R(q, 23, 4, 18, 10, '#17110c'); R(q, 25, 6, 9, 3, '#0e1a18'); R(q, 26, 7, 5, 1, '#7bc88a'); R(q, 36, 6, 2, 2, '#ffaa33'); R(q, 25, 11, 14, 1, '#30353b'); R(q, 4, 17, 4, 5, '#3a2517'); R(q, 56, 17, 4, 5, '#3a2517'); }, { dx: 4 });   // under the television
  for (const s of FOUR.seats) setSeat(s, '#4a4e55', '#8a929a'); for (const s of CHESS.seats) setSeat(s, '#6b4128', '#a8743f');
  // the stage: podium for the host, table with two microphones, twelve seats in a circle
  prop(7, 37, 42, 32, q => { bev(q, 2, 8, 38, 24, '#5a3a26'); bev(q, 0, 4, 42, 6, '#8a5c38'); R(q, 0, 4, 42, 1, '#c08a55'); R(q, 14, 14, 14, 13, '#b9791c'); R(q, 16, 16, 10, 9, '#4a2f1e'); R(q, 18, 18, 6, 1, '#ffd08a'); R(q, 18, 21, 6, 1, '#ffd08a'); R(q, 32, 0, 1, 5, '#17181a'); R(q, 31, 0, 3, 3, '#30353b'); }, { dx: 15, sw: 72, tall: 27, form: [{ v: [0, 11], y: [17, 0] }, { v: [9, 34], y: [15, 3] }] });
  { const k = cv(66, 46), q = k.getContext('2d'); R(q, 26, 24, 14, 16, '#3a2517'); oval(q, 33, 41, 16, 4, '#4a2f1e'); oval(q, 33, 17, 31, 12, '#4a2f1e'); oval(q, 33, 14, 31, 12, '#8a5c38'); oval(q, 33, 14, 28, 10, '#75492b'); R(q, 21, 11, 24, 10, '#17191b'); R(q, 22, 12, 22, 8, '#0a1012');
    for (const s of [1, -1]) { const x = v => (s > 0 ? v : 65 - v); R(q, x(12) - (s > 0 ? 0 : 1), 11, 2, 2, '#17181a'); R(q, x(11), 6, 1, 6, '#5b616a'); R(q, x(10) - (s > 0 ? 0 : 1), 5, 2, 1, '#5b616a'); R(q, x(9) - (s > 0 ? 1 : 1), 3, 3, 4, '#30353b'); R(q, x(9) - (s > 0 ? 1 : 1), 3, 3, 1, '#ffaa33'); }
    outline(k); props.push({ c: k, x: STAGE.x - 33, y: STAGE.y - 30, base: STAGE.y + 13, at: STAGE.y + 2, tall: 19, form: 'round' }); block(7, 41, 3, 1); }
  for (const s of STAGE.seats) setSeat(s, '#6b4128', '#a8743f'); for (const s of [STAGE.star, STAGE.chair]) setSeat(s, '#7a3a2e', '#d9a53a');
  plant(1, 32, 1); plant(1, 45); plant(15, 45);
  // -- airlock
  bev(g, 21 * T, 30 * T + 2, 2 * T - 8, 40, '#3a3e44'); bev(g, 25 * T + 8, 30 * T + 2, 2 * T - 8, 40, '#3a3e44');
  for (const x of [18, 28]) prop(x, 33, 44, 46, q => { bev(q, 0, 0, 44, 46, '#3a3e44'); R(q, 3, 3, 38, 38, '#1a1c1f'); for (const i of [5, 24]) { R(q, i + 1, 7, 13, 12, '#cfd3d6'); R(q, i + 3, 10, 9, 6, '#d98a1f'); R(q, i, 19, 15, 18, '#b9bec2'); R(q, i + 4, 23, 7, 5, '#4a5058'); } });
  { const X = 21 * T, Y = 38 * T; R(g, X, Y, 6 * T, 24, '#17191b'); for (let i = 0; i < 6 * T; i += 16) { g.fillStyle = '#a87a1e'; g.beginPath(); g.moveTo(X + i, Y + 24); g.lineTo(X + i + 8, Y + 24); g.lineTo(X + i + 16, Y + 16); g.lineTo(X + i + 8, Y + 16); g.fill(); } }
  prop(20, 34, 30, 36, q => { bev(q, 3, 12, 24, 24, '#4a4e55'); bev(q, 0, 0, 30, 18, '#3a3e44'); R(q, 3, 3, 24, 11, '#0e1a18'); R(q, 6, 5, 14, 1, '#7bc88a'); R(q, 6, 8, 18, 1, '#7bc88a'); R(q, 6, 11, 9, 1, '#ffaa33'); }, { form: [{ v: [0, 19], y: [13, 7] }, { v: [13, 38], y: [16, 3] }] });
  // -- archive
  for (const x of [33, 36, 44]) prop(x, 32, 68, 62, q => { bev(q, 0, 0, 68, 62, '#4a3a28'); for (let k = 0; k < 4; k++) { R(q, 3, 4 + k * 14, 62, 11, '#17120d'); let i = 4; while (i < 60) { const w = 3 + (rnd() * 4 | 0), h = 7 + (rnd() * 3 | 0); R(q, i, 4 + k * 14 + 11 - h, w, h, ['#8a3b32', '#b9791c', '#3f5f8a', '#5c7a45', '#c9b48a', '#5b4a78'][rnd() * 6 | 0]); i += w + 1; } } });
  prop(38, 36, 96, 28, q => { bev(q, 0, 6, 96, 22, '#4a4e55'); R(q, 0, 4, 96, 4, '#2bb8c2'); R(q, 6, 13, 40, 9, '#14181a'); R(q, 9, 15, 20, 1, '#8feff0'); R(q, 9, 18, 30, 1, '#8feff0'); bev(q, 60, 12, 26, 12, '#3a3e44'); R(q, 70, 0, 12, 6, '#e6d9b8'); });
  plant(46, 37, 1); plant(32, 37);
  // the bots' office: a glass screen behind Mao, and a desk for each one with the light of its colour
  prop(36, 39, 168, 30, q => { q.fillStyle = 'rgba(120,190,220,.3)'; q.fillRect(3, 4, 162, 22); q.fillStyle = 'rgba(220,245,255,.3)'; for (const x of [118, 142]) for (let i = 0; i < 16; i++) q.fillRect(x + 10 - (i >> 1), 7 + i, 3, 1); bev(q, 0, 0, 168, 4, '#6a6f77'); bev(q, 0, 25, 168, 5, '#4a4e55'); for (const x of [0, 55, 109, 164]) bev(q, x, 0, 4, 30, '#5b616a'); bev(q, 8, 6, 44, 15, '#14181c');
    ['###.|#..#|###.|#..#|#..#|###.', '.##.|#..#|#..#|#..#|#..#|.##.', '####|.##.|.##.|.##.|.##.|.##.', '.###|#...|.##.|...#|...#|###.'].forEach((s, i) => s.split('|').forEach((row, y) => [...row].forEach((k, x) => { if (k === '#') R(q, 13 + i * 9 + x * 2 - (x > 1 ? 1 : 0) - (x > 2 ? 1 : 0), 10 + y, 2, 1, '#8fe0ff'); }))); }, { tall: 30, deep: 4 });
  for (const b of Bots.LIST) { const [x, y, n] = b.desk, w = n * T - 2; block(Math.floor(b.x / T - .01), y - 1); block(Math.floor(b.x / T), y - 1); lights.push({ x: b.x, y: y * T + 4, r: 62, c: b.c, a: .42 });
    prop(x, y, w, 34, q => { bev(q, 0, 9, w, 8, '#5b616a'); R(q, 0, 9, w, 1, '#8a929a'); bev(q, 2, 17, w - 4, 17, '#3a3e44'); R(q, 2, 19, w - 4, 2, b.c); R(q, 5, 24, w - 10, 7, '#2a2d31'); const o = DESKTOP[b.id]; o(q, w); }, { dx: 1, tall: 24, form: [{ v: [0, 12], y: [14, 7] }, { v: [10, 36], y: [19, 0] }] }); }
}
// it hangs over the first lamp of the Salon, whose light stays. What it shows is drawn live
function television(g) { const { x, y, w, h } = TELE; R(g, x - 5, y - 5, w + 10, h + 10, '#0c0d0e'); bev(g, x - 4, y - 4, w + 8, h + 8, '#30353b'); R(g, x - 1, y - 1, w + 2, h + 2, '#0c0d0e'); R(g, x, y, w, h, '#0a1012'); for (let i = 0; i < 9; i++) R(g, x + 34 + i, y + 3 + i, 9 - i, 1, '#16222a'); R(g, x + w - 5, y + h + 1, 4, 1, '#c8413b'); }
function lampsAll(g) {
  for (const r of ROOMS) { const n = Math.max(1, Math.round(r.w / 6)); for (let i = 0; i < n; i++) { let x = (r.x + (i + .5) * r.w / n) * T; const tx = x / T | 0; if (isFloor[(r.y - 1) * W + tx]) x += 2 * T;
    const c = { observatorio: '#7fd6e6', arca: '#86e0b0', vestuario: '#cfd0ff', salon: '#ffa04d' }[r.id] || '#ffc56b'; lamp(g, x, (r.y - 2) * T + 1, c, r.h > 8 ? 150 : 115, .75); } if (r.h > 8) for (let i = 0; i < n; i++) lights.push({ x: (r.x + (i + .5) * r.w / n) * T, y: (r.y + 8) * T, r: 140, c: '#ffc56b', a: .42 }); }
  lights.push({ x: 13 * T - 8, y: 33.4 * T, r: 70, c: '#ff9a3d', a: .7 }, { x: STAGE.x, y: STAGE.y - 6, r: 118, c: '#ffd9a0', a: .62 }, { x: 208, y: 33.2 * T, r: 46, c: '#5fb7cf', a: .5 }, { x: 40 * T, y: 35 * T, r: 80, c: '#7fe6ea', a: .5 }, { x: 19 * T, y: 24 * T, r: 60, c: '#ffd34a', a: .55 }, { x: 29 * T, y: 24 * T, r: 60, c: '#ffaa33', a: .6 }, { x: 24 * T, y: 5 * T, r: 90, c: '#ffbe5c', a: .5 });
}

// ---------------------------------------------------------------- bake
const base = cv(PW, PH), light = cv(PW / 4, PH / 4);
{ const g = base.getContext('2d'); buildShell(g); furnish(g); lampsAll(g); television(g); block(CEO_SEAT.x, CEO_SEAT.y, 4, 1);
  const l = light.getContext('2d'); l.fillStyle = '#8a8c92'; l.fillRect(0, 0, light.width, light.height); l.globalCompositeOperation = 'lighter';
  for (const q of lights) { const x = q.x / 4, y = q.y / 4, r = q.r / 4, k = l.createRadialGradient(x, y, 1, x, y, r); l.globalAlpha = q.a; k.addColorStop(0, q.c); k.addColorStop(.45, shade(q.c, -.55)); k.addColorStop(1, '#000'); l.fillStyle = k; l.fillRect(x - r, y - r, r * 2, r * 2); } }

// ---------------------------------------------------------------- walking
let capsuleTiles = [];
function placeDesks(n, caps = capsuleTiles) {
  occupied.fill(0); capsuleTiles = caps;
  DESKS.forEach((d, i) => { d.on = i < n; if (d.on) occupied.fill(1, d.y * W + d.x, d.y * W + d.x + 3); });
  for (const [x, y] of caps) if (inside(x, y)) occupied[y * W + x] = 1;
}
function path(x0, y0, x1, y1) {   // breadth-first over tiles, 4 directions; to the nearest free tile when the target is blocked
  if (!free(x0, y0)) { const n = nearest(x0, y0); if (!n) return []; [x0, y0] = n; }
  if (!free(x1, y1)) { const n = nearest(x1, y1); if (!n) return []; [x1, y1] = n; }
  const prev = new Int32Array(W * H).fill(-1), q = [y0 * W + x0], goal = y1 * W + x1; prev[q[0]] = q[0];
  for (let i = 0; i < q.length && prev[goal] < 0; i++) { const c = q[i], x = c % W, y = c / W | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (free(a, b) && prev[b * W + a] < 0) { prev[b * W + a] = c; q.push(b * W + a); } }
  if (prev[goal] < 0) return []; const out = []; for (let c = goal; c !== q[0]; c = prev[c]) out.push([c % W, c / W | 0]); return out.reverse();
}
function nearest(x, y) { for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && free(x + i, y + j)) return [x + i, y + j]; return null; }

const wallArt = id => { const k = cv(144, 48); wallFace(k.getContext('2d'), 0, 0, 6, STRIPE[id]); return k; };   // the walls the map does not show
window.World = { T, W, H, PW, PH, STAGE, FOUR, CHESS, TELE, face, wallArt, ROOMS, DOORS, DESKS, CEO_SEAT, SPOTS, props, base, light, free, path, nearest, roomAt, placeDesks, blockTile: (x, y) => block(x, y), deskSprite, ceoDesk, chairSprite, isFloor };
})();
