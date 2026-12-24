// The aliens' looks: original pixel art drawn in code, like everything on the station. The limbs are bones: every frame is
// worked out from where the feet and the hands go, so they glide instead of jumping between four drawings.
// Loaded only when he comes (see Live.on.alien in ui.js).
(() => {
const { shade, outline } = Sprites, CW = 72, CH = 104, MID = 34, FLOOR = 98, STEPS = 16, cache = new Map();
const KIND = {
  gris: { skin: '#86b868', leg: 28, trunk: 19, stride: 10, beam: [150, 255, 190], glow: '#8dffb4', suit: '#2b3038', metal: '#aab4bf' },
  emperador: { skin: '#7fb45c', leg: 33, trunk: 20, stride: 8, beam: [255, 176, 84], glow: '#ffb054', suit: '#2a3f86', metal: '#d8b25a' },
};
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ink = g => (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const bone = (r, x0, y0, x1, y1, a, b, c) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5)); for (let i = 0; i <= n; i++) { const k = i / n, w = Math.max(1, Math.round(a + (b - a) * k)); r(x0 + (x1 - x0) * k - w / 2, y0 + (y1 - y0) * k - w / 2, w, w, c); } };
// where the elbow or the knee goes, between two points with two bones. s: to which side it bends
function joint(ax, ay, bx, by, l1, l2, s) { const dx = bx - ax, dy = by - ay, d = Math.min(l1 + l2 - .01, Math.max(.01, Math.hypot(dx, dy))), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), ux = dx / d, uy = dy / d; return [ax + ux * a - uy * h * s, ay + uy * a + ux * h * s]; }

// heads: rows from the crown to the chin. Front: half the width. Side: from the back of the skull to the face
const FRONT = [4, 6, 8, 9, 10, 11, 11, 11, 11, 11, 11, 10, 10, 9, 9, 8, 7, 6, 5, 4, 3, 2], EYE = [[8, 7, 9], [9, 5, 9], [10, 4, 9], [11, 3, 9], [12, 2, 8], [13, 2, 7], [14, 2, 5], [15, 3, 4]];
const SIDE = [[-7, 1], [-9, 4], [-11, 6], [-12, 7], [-12, 8], [-13, 9], [-13, 9], [-13, 9], [-12, 10], [-12, 10], [-11, 10], [-10, 10], [-9, 10], [-7, 9], [-5, 9], [-3, 9], [-1, 8], [0, 8], [1, 8], [2, 7], [3, 7], [4, 6]], PROFILE = [[8, 6, 9], [9, 4, 9], [10, 3, 9], [11, 2, 8], [12, 2, 7], [13, 2, 5]];
function head(r, x, y, dir, K, shut) {
  const S = K.skin, D = shade(S, -.26), X = shade(S, -.46), L = shade(S, .3), side = dir === 's';
  (side ? SIDE : FRONT.map(w => [-w, w - 1])).forEach(([a, b], j) => { r(x + a, y + j, b - a + 1, 1, S); const n = Math.max(1, Math.round((b - a) * .2)); if (side) { r(x + a, y + j, n + 1, 1, D); r(x + a, y + j, 1, 1, X); } else { r(x + b - n + 1, y + j, n, 1, D); r(x + b, y + j, 1, 1, X); } if (j > 1 && j < 7) r(x + (side ? 0 : a + 3), y + j, 4, 1, L); });
  if (dir === 'u') { r(x - 1, y + 4, 1, 12, D); r(x - 5, y + 7, 3, 1, D); r(x + 3, y + 9, 3, 1, X); return; }
  if (side) { for (const [j, a, b] of PROFILE) r(x + a, y + j, b - a + 1, 1, shut ? D : '#050806'); if (shut) r(x + 2, y + 12, 7, 1, X); else { r(x + 6, y + 9, 2, 1, '#e8fff0'); r(x + 4, y + 11, 1, 1, '#4b6b58'); } r(x + 9, y + 16, 1, 1, X); r(x + 5, y + 19, 3, 1, X); return; }
  for (const k of [-1, 1]) { for (const [j, a, b] of EYE) r(k < 0 ? x - b - 1 : x + a, y + j, b - a + 1, 1, shut ? D : '#050806'); if (shut) r(k < 0 ? x - 9 : x + 2, y + 12, 7, 1, X); else { r(k < 0 ? x - 8 : x + 6, y + 10, 2, 1, '#e8fff0'); r(k < 0 ? x - 5 : x + 4, y + 13, 1, 1, '#4b6b58'); } }
  r(x - 2, y + 17, 1, 1, X); r(x + 1, y + 17, 1, 1, X); r(x - 2, y + 19, 4, 1, X);
}
function regalia(r, x, y, dir, K) {   // what only the Emperor wears on his head: a tall crown, and a lens over one eye
  const B = K.suit, D = shade(B, -.35), L = shade(B, .28), G = '#e2b84c', side = dir === 's', c = side ? x - 2 : x;
  for (let j = 0; j < 19; j++) { const w = Math.round(6 + j * .26 + (j < 3 ? j - 3 : 0)), lean = side ? Math.round((19 - j) * -.22) : 0; r(c - w + lean, y - 17 + j, w * 2, 1, B); r(c - w + lean, y - 17 + j, 2, 1, L); r(c + w - 3 + lean, y - 17 + j, 3, 1, D); }
  r(c - 11, y, 22, 3, G); r(c - 11, y + 2, 22, 1, '#94701c'); r(c - 11, y, 22, 1, '#ffe9a6'); if (dir !== 'u') { r(c + (side ? 4 : -2), y - 8, 4, 5, '#7a1f2b'); r(c + (side ? 4 : -2), y - 8, 2, 2, '#ff8f7a'); } for (const k of [-1, 1]) { r(c + k * 12 - 1, y - 4, 2, 6, G); r(c + k * 12 - 1, y - 6, 2, 2, '#ffb054'); }
  if (dir === 'd') { r(x + 2, y + 7, 9, 1, G); r(x + 2, y + 16, 9, 1, G); r(x + 1, y + 8, 1, 8, G); r(x + 11, y + 8, 1, 8, G); r(x + 3, y + 9, 7, 6, '#ffd9a0'); r(x + 4, y + 10, 4, 4, '#c8622a'); r(x + 5, y + 11, 2, 2, '#190f02'); r(x + 4, y + 9, 2, 1, '#fff'); for (let j = 0; j < 7; j++) r(x + 11 - (j >> 2), y + 17 + j, 1, 1, G); }
  if (side) { r(x + 2, y + 7, 8, 1, G); r(x + 2, y + 15, 8, 1, G); r(x + 1, y + 8, 1, 7, G); r(x + 10, y + 8, 1, 7, G); r(x + 3, y + 9, 6, 5, '#ffd9a0'); r(x + 5, y + 10, 4, 3, '#c8622a'); r(x + 7, y + 11, 2, 1, '#190f02'); }
}
// the tool: a barrel with a glass tank and a ring that shines. a: where it points; len: how much of it is seen
function tool(r, x, y, a, len, K, on) {
  const c = Math.cos(a), s = Math.sin(a), M = K.metal, boss = K === KIND.emperador, ex = x + c * len, ey = y + s * len; bone(r, x - c * 3, y - s * 3, ex, ey, 4, 3, shade(M, -.35)); bone(r, x - c * 2 + s, y - s * 2 - c, ex + s, ey - c, 2, 2, M);
  for (let i = 0; i < (boss ? 3 : 1); i++) { const k = boss ? 2 + i * len * .3 : len * .35, px = x + c * k + s * 3.5, py = y + s * k - c * 3.5; r(px - 2, py - 2, 4, 4, boss ? '#ff9a3c' : shade(K.glow, -.35)); r(px - 2, py - 2, 2, 2, boss ? '#ffe0a8' : K.glow); }
  bone(r, ex + s * 4.5, ey - c * 4.5, ex - s * 4.5, ey + c * 4.5, 2, 2, shade(M, .3)); bone(r, ex + c * 1.5 + s * 2, ey + s * 1.5 - c * 2, ex + c * 1.5 - s * 2, ey + s * 1.5 + c * 2, 2, 2, on ? '#ffffff' : K.glow); return [ex + c * 3, ey + s * 3];
}
const hand = (r, x, y, a, c) => { for (const k of [-.5, 0, .5]) bone(r, x, y, x + Math.cos(a + k) * 5, y + Math.sin(a + k) * 5, 1, 1, c); r(x - 1, y - 1, 3, 3, c); };

// kind, dir: d u s (s looks right), leg: 0 to 15 walking or -1 standing, gun: 0 lowered to 5 aiming, tilt: of the head
function body(kind, dir, leg, gun, tilt, shut) {
  const c = canvas(CW, CH), g = c.getContext('2d', { willReadFrequently: true }), r = ink(g), K = KIND[kind], boss = kind === 'emperador', S = K.skin, D = shade(S, -.3), X = shade(S, -.46), side = dir === 's', up = dir === 'u';
  const p = leg < 0 ? 0 : leg / STEPS, bob = leg < 0 ? 0 : Math.round(Math.cos(p * Math.PI * 4) * .9), hip = FLOOR - K.leg + 1 + bob, neck = hip - K.trunk, q = gun / 5, limb = boss ? shade(K.suit, -.3) : S, back = boss ? shade(K.suit, -.5) : X;
  let tip = [MID, neck]; const A = side ? [MID + 2 + q * 2, neck + 3] : [MID - (up ? -6 : 6), neck + 3];
  // where each foot is: on the floor it moves back at the pace of the walk, then it swings forward
  const foot = j => { if (leg < 0) return side ? [j ? 3 : -3, 0] : [j ? 4 : -4, 0]; const f = (p + j * .5) % 1, on = f < .6, k = on ? f / .6 : (f - .6) / .4, e = k * k * (3 - 2 * k); return side ? [on ? K.stride * (1 - 2 * k) : K.stride * (2 * e - 1), on ? 0 : -Math.sin(k * Math.PI) * 6] : [j ? 4 : -4, on ? 0 : -Math.sin(k * Math.PI) * 5]; };
  const shoe = (x, y, far) => { const q = boss ? (far ? '#b9a77a' : '#efe3bd') : far ? X : D; if (side) { r(x - 2, y - 2, 7, 2, q); r(x + 4, y - (boss ? 3 : 1), 2, 1, q); } else { r(x - 2, y - 2, 5, 2, q); if (boss) r(x - 1, y - 1, 3, 2, q); } };
  const legOf = j => { const [fx, fy] = foot(j), hx = MID + (side ? 0 : j ? 2.5 : -2.5), x = MID + fx, y = FLOOR - 2 + fy, far = side && !j, [kx, ky] = side ? joint(hx, hip, x, y, K.leg * .53, K.leg * .53, -1) : [x + (j ? 1.5 : -1.5), (hip + y) / 2]; bone(r, hx, hip, kx, ky, 3, 2, far ? back : limb); bone(r, kx, ky, x, y, 3, 2, far ? back : boss ? shade(K.suit, -.12) : D); if (!far) r(kx - 1, ky - 1, 2, 2, boss ? K.suit : shade(S, .18)); shoe(x, FLOOR + fy, far); };
  const free = far => { const sw = leg < 0 ? 0 : Math.sin(p * Math.PI * 2) * 4, x = side ? MID + (far ? 1 : -1) : MID + (up ? -6 : 6), hx = side ? MID - 1 - sw : MID + (up ? -10 : 10), hy = hip + 7 + (side ? 0 : sw * .4), [ex, ey] = joint(x, neck + 3, hx, hy, 15, 14, side ? 1 : up ? 1 : -1); bone(r, x, neck + 3, ex, ey, 3, 2, far ? back : boss ? K.suit : S); bone(r, ex, ey, hx, hy, 2, 2, far ? X : boss ? shade(K.suit, .12) : D); hand(r, hx, hy, Math.PI / 2, far ? X : S); };
  const armed = () => {
    const a = side ? .95 - q * .95 : up ? -1.2 : 2.1 - q * .5, len = side ? 15 : up ? 6 + q * 5 : 13 - q * 9, hx = side ? MID + 9 + q * 7 : MID + (up ? 9 : -5 + q * 3), hy = side ? neck + 21 - q * 12 : up ? neck + 13 - q * 9 : neck + 17 - q * 5, [ex, ey] = joint(A[0], A[1], hx, hy, 12, 12, side ? 1 : up ? -1 : 1);
    if (!up) { bone(r, A[0], A[1], ex, ey, 3, 2, boss ? K.suit : S); bone(r, ex, ey, hx, hy, 2, 2, boss ? shade(K.suit, .12) : D); } tip = tool(r, hx, hy, a, len, K, gun > 3);
    if (!side && !up && q > .5) { const R = Math.round(2 + q * 3); for (let i = 0; i < 24; i++) r(tip[0] + Math.cos(i / 24 * Math.PI * 2) * R, tip[1] + Math.sin(i / 24 * Math.PI * 2) * R, 2, 2, K.metal); r(tip[0] - 1, tip[1] - 1, 4, 4, '#ffffff'); } r(hx - 1, hy - 1, 3, 3, S); r(hx + 1, hy + 1, 2, 2, D);
  };
  if (boss) { const w = leg < 0 ? 0 : Math.sin(p * Math.PI * 2) * 2; if (side) for (let j = 0; j < 40; j++) r(MID - 6 - j * .2 - w * j / 40, neck + 2 + j, 5, 1, j % 9 === 8 ? '#33203f' : '#4b2a5e'); else for (let j = 0; j < 42; j++) { const k = 8 + j * .14; r(MID - k + w * j / 80, neck + 2 + j, Math.round(k * 2), 1, up ? (Math.abs(j - 21) < 20 ? '#4b2a5e' : '#3a2149') : '#33203f'); } }
  if (up) armed(); if (side) free(true); legOf(0); legOf(1);
  // trunk: thin at the waist, with a harness; the Emperor has a coat with tails
  const lean = side ? 2 : 0, wide = side ? 6 : 10, C = boss ? K.suit : S, Cd = boss ? shade(K.suit, -.3) : D;
  for (let j = 0; j <= K.trunk; j++) { const k = j / K.trunk, w = Math.round(wide * (1 - .42 * Math.sin(Math.min(1, k * 1.15) * Math.PI * .5)) + (k > .85 ? 1 : 0)), x = MID + lean * (1 - k) - w / 2; r(x, neck + j, w, 1, C); r(side ? x : x + w - Math.max(1, Math.round(w * .3)), neck + j, Math.max(1, Math.round(w * .3)), 1, Cd); }
  if (boss) { const f = side ? 0 : 1; for (let j = 0; j < 13; j++) { if (up || side) r(MID - 4, hip - 1 + j, 7 - (j >> 2), 1, j < 11 ? K.suit : '#e2b84c'); else { r(MID - 6, hip - 1 + j, 3, 1, K.suit); r(MID + 3, hip - 1 + j, 3, 1, Cd); } } if (!up) { r(MID - 1 + lean, neck + 3, f + 1, K.trunk - 3, '#e2b84c'); for (let j = 5; j < K.trunk; j += 4) r(MID + (side ? 3 : 2), neck + j, 1, 1, '#ffe9a6'); } }
  else { r(MID - 3, hip - 1, 7, 2, K.suit); r(MID - (side ? 0 : 1), hip - 1, 2, 2, '#ffaa33'); for (let j = 0; j < 14; j++) r(MID + (side ? 3 : up ? 4 : -4) + (up ? -1 : 1) * j * (side ? -.25 : .5), neck + 1 + j, 2, 1, K.suit); if (!up && !side) for (let j = 5; j < 12; j += 3) r(MID - 2, neck + j, 4, 1, D); }
  bone(r, MID + lean, neck + 1, MID + lean + (side ? 1 : 0), neck - 4, 3, 3, D);
  if (!side) free(false); const hx = MID + (side ? 5 : 0) + tilt, hy = neck - 23;
  if (boss) { const cw = side ? 9 : 11; for (let j = 0; j < 8; j++) { const w = Math.round(cw * (1 - j * .05)); if (up) r(MID - w, neck - 5 + j, w * 2, 1, j ? '#ebe6da' : '#fff'); else if (side) r(MID - 7, neck - 5 + j, 5 + (j >> 1), 1, j ? '#d6d0c2' : '#fff'); else { r(MID - w, neck - 5 + j, 4 + (j >> 1), 1, '#ebe6da'); r(MID + w - 4 - (j >> 1), neck - 5 + j, 4 + (j >> 1), 1, '#c9c3b5'); } } }
  head(r, hx, hy, dir, K, shut); if (boss) regalia(r, hx, hy, dir, K); if (!up) armed();
  c.tip = [tip[0] - MID, tip[1] - FLOOR]; outline(c, [6, 10, 8]); return c;
}
// the same with the four directions, each drawn once
function sprite(kind, dir, leg, gun, tilt = 0, shut = 0) {
  const key = [kind, dir, leg, gun, tilt, shut].join(); let c = cache.get(key); if (c) return c; if (cache.size > 700) cache.clear();
  if (dir === 'l') { const o = sprite(kind, 'r', leg, gun, -tilt, shut); c = canvas(CW, CH); const g = c.getContext('2d'); g.translate(MID * 2, 0); g.scale(-1, 1); g.drawImage(o, 0, 0); c.tip = [-o.tip[0], o.tip[1]]; }
  else c = body(kind, dir === 'r' ? 's' : dir, leg, gun, tilt, shut);
  cache.set(key, c); return c;
}

// ---------------------------------------------------------------- fog, writing and the ship
// a square of fog that repeats without a seam
function fog(size, [r, g, b], seed, low, high, cells = 4) {
  const c = canvas(size, size), q = c.getContext('2d'), im = q.createImageData(size, size), d = im.data; let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, sum = new Float32Array(size * size); let amp = 1, all = 0;
  for (let n = cells; n <= cells * 8; n *= 2) { const v = Array.from({ length: n * n }, rnd); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * n, w = y / size * n, i = u | 0, j = w | 0, a = u - i, b = w - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b), at = (p, o) => v[(o % n) * n + p % n]; sum[y * size + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - f) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * f); } all += amp; amp *= .52; }
  for (let i = 0; i < size * size; i++) { const k = Math.max(0, Math.min(1, (sum[i] / all - low) / (high - low))); d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255 * k * k * (3 - 2 * k); }
  q.putImageData(im, 0, 0); return c;
}
// their letters: 26 signs made of strokes on a 5 by 7 grid, the same ones every time, so it looks like a language
const SIGNS = (() => { let s = 4711; const rnd = n => (s = (s * 16807) % 2147483647) % n, L = []; for (let i = 0; i < 26; i++) { const m = Array(35).fill(0), put = (x, y) => { if (x >= 0 && y >= 0 && x < 5 && y < 7) m[y * 5 + x] = 1; }; const spine = rnd(3); for (let y = rnd(2); y < 7 - rnd(2); y++) put([0, 2, 4][spine], y); for (let k = 0; k < 2 + rnd(2); k++) { const y = rnd(7), a = rnd(3), b = 2 + rnd(3); for (let x = a; x <= b; x++) put(x, y); if (rnd(2)) put(b, y + 1), put(b, y + 2); else put(a, y - 1); } if (rnd(3) === 0) put(rnd(5), rnd(7)); L.push(m); } return L; })();
function write(g, text, x, y, z, colour) {   // answers how wide it is
  g.fillStyle = colour; let X = x; for (const ch of text.toLowerCase()) { const i = ch.charCodeAt(0) - 97; if (i < 0 || i > 25) { X += 4 * z; continue; } const m = SIGNS[i]; for (let k = 0; k < 35; k++) if (m[k]) g.fillRect(Math.round(X + (k % 5) * z), Math.round(y + (k / 5 | 0) * z), Math.ceil(z), Math.ceil(z)); X += 6.4 * z; } return X - x;
}
let saucer = null;
function ship() {   // the mother ship, from the side
  if (saucer) return saucer; const c = saucer = canvas(220, 84), g = c.getContext('2d'), r = ink(g), M = '#5c6873';
  for (let j = 0; j < 26; j++) { const w = Math.round(38 * Math.sqrt(1 - ((26 - j) / 26) ** 2)); r(110 - w, 6 + j, w * 2, 1, '#2f5a4a'); r(110 - w, 6 + j, Math.max(1, w * .5 | 0), 1, '#5aa07f'); r(110 + w * .55, 6 + j, Math.max(1, w * .4 | 0), 1, '#1c3a30'); }
  for (let j = 0; j < 34; j++) { const k = j < 12 ? Math.sqrt(1 - ((12 - j) / 13) ** 2) : Math.sqrt(1 - ((j - 12) / 23) ** 2), w = Math.round(104 * k); r(110 - w, 30 + j, w * 2, 1, j < 11 ? M : shade(M, -.35 - (j - 11) * .012)); r(110 - w, 30 + j, w * .55 | 0, 1, j < 11 ? shade(M, .22) : shade(M, -.18 - (j - 11) * .012)); }
  for (let i = 0; i < 15; i++) { const x = 14 + i * 13.7; r(x, 41, 5, 3, i % 2 ? '#ffb054' : '#8dffb4'); r(x, 41, 5, 1, '#fff'); } for (let i = 0; i < 9; i++) r(48 + i * 14, 34 + (i % 2), 8, 1, shade(M, -.3)); r(88, 62, 44, 3, '#22282e'); r(94, 65, 32, 3, '#8dffb4'); r(98, 65, 24, 1, '#fff'); outline(c, [6, 8, 12]); return c;
}
window.AlienArt = { CW, CH, MID, FLOOR, STEPS, KIND, sprite, fog, write, ship, canvas };
})();
