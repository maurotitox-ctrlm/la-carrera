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

// ---------------------------------------------------------------- fog and writing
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
// ---------------------------------------------------------------- ships, sky and fire: worked out dot by dot, so each one is drawn as fine as it is going to be seen
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), RAMP = Object.fromEntries(Object.entries({
  metal: '0b0e12 161b21 242b33 36404a 4b5763 65727f 8a97a3 b9c4cd', glass: '06120f 0d241d 173a2f 245545 37775f 5aa584 9fdcc0 e6fff4', fire: '1f1c1d 3b2522 6e2416 b23c1c f06f2a ffab45 ffe08a fffbe8', ours: '15171b 262a30 3d434a 59616a 7a838d 9ca6af c3cbd1 f0f4f6',
  amber: '6e3d10 d98a1f ffb054 fff0cf', green: '1f6b3e 4fd486 8dffb4 f2fff7', red: '4a0f0c a8241a ff3a2c ffd2c4', verde: '03040a 04070d 071013 0b1a1b 102725 173731', rojo: '04040a 090508 130810 200c14 30131a 441d1f', world: '08070d 160f1a 2b1a26 4d2b2d 7d4532 b06d41 dba263 f4d9a4', plasma: '0b2a1a 14532f 1f8a4a 3fbf77 8dffb4 d8ffe6 ffffff', solar: '0a1120 14213c 203765 355894 6a96cc cfe4f8',
}).map(([k, v]) => [k, v.split(' ').map(c => [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)))]));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], hash = (x, y = 0, z = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); h = Math.imul(h ^ h >>> 15, 668265263); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const veil = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j, z) * (1 - a) + hash(i + 1, j, z) * a) * (1 - b) + (hash(i, j + 1, z) * (1 - a) + hash(i + 1, j + 1, z) * a) * b; }, cloud = (x, y, z) => veil(x, y, z) * .55 + veil(x * 2.1, y * 2.1, z + 1) * .29 + veil(x * 4.3, y * 4.3, z + 2) * .16;
function dots(w, h, f) {   // f(x, y): nothing, or [which colours, how light from 0 to 1, how solid]. Between two colours the dots alternate, as in old drawings
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const q = f(x, y); if (!q) continue; const L = RAMP[q[0]], p = L[clamp(Math.round(q[1] * (L.length - 1) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - .47) * .85), 0, L.length - 1)]; d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = q[2] ?? 255; }
  g.putImageData(im, 0, 0); return c;
}
const made = new Map(), once = (key, f) => { let c = made.get(key); if (!c) { if (made.size > 200) made.clear(); made.set(key, c = f()); } return c; };
const lamp = (n, on) => [n % 2 ? 'amber' : 'green', on ? 1 : .62];
// the mother ship from the side: 220 by 84, with k dots for each unit. clear: one sees who is under the dome
const ship = (k = 1, clear = false) => once(`ship${k}${clear}`, () => {
  const e = 1 / k, fine = k > 1, ROWS = [33, 36.2, 39.2, 41.4, 48.4, 52.6, 56.8, 60.4, 66], width = y => { const q = y < 42 ? (42 - y) / 13 : (y - 42) / 23; return q < 1 ? 104 * Math.sqrt(1 - q * q) : 0; }, arch = y => { const q = (33 - y) / 27; return q > 0 && q < 1 ? 38 * Math.sqrt(1 - q * q) : 0; };
  const plate = (x, y) => { const r = ROWS.findIndex(v => y < v), w = width(y); return r * 100 + Math.floor((Math.asin(clamp(x / w, -1)) * 57.3 + 90 + r % 2 * 6) / (r > 3 ? 12 : 10)); };
  return outline(dots(Math.round(220 * k), Math.round(84 * k), (X, Y) => {
    const x = (X + .5) * e - 110, y = (Y + .5) * e, w = width(y), u = w ? x / w : 2, bay = 25 - (69 - y) * .5;
    if (!clear && y > 60.6 && y < 69 && Math.abs(x) < bay) { const edge = Math.abs(x) > bay - 2.6 || y < 62; if (edge) return (Math.floor((x + y) / 2.2) & 1) ? ['amber', .34] : ['metal', .12]; const post = Math.abs((x + 90) % 9 - 4.5) < .5; return ['green', post ? .3 : clamp(.42 + (y - 62) / 8 + (hash(Math.floor(x), 3) - .5) * .12)]; }
    if (Math.abs(u) < 1) {
      if (y > 43.4 && y < 48.4) { const a = Math.asin(u) * 57.3 + 90, n = Math.floor(a / 4), q = a / 4 - n; if (y < 44.3 || y > 47.6) return ['metal', .08]; if (q < .22 || q > .78) return ['metal', .2 - .1 * u]; return n % 3 === 0 ? lamp(n, y < 45.4) : hash(n, 5) < .62 ? ['amber', y < 45.2 ? .7 : .42] : ['metal', .05]; }
      if (y > 41.4 && y <= 43.4) return ['metal', (y < 42.2 ? .98 : .6) - .36 * u]; const up = y < 42, id = plate(x, y), r = Math.floor(id / 100), own = (hash(id, 7) - .5) * .17; let v = up ? .64 - .27 * u - (42 - y) * .008 + Math.max(0, 1 - Math.abs(u + .5) / .22) * .14 : .4 - .17 * u - (y - 48) * .013 + Math.max(0, 1 - Math.hypot(x / 40, (y - 66) / 11)) * .3;
      if (plate(x + e, y) !== id || plate(x, y + e) !== id) return ['metal', v - .27]; v += own; if (fine && (plate(x - e, y) !== id || plate(x, y - e) !== id)) return ['metal', v + .13];
      const kind = hash(id, 11); if (!up && r === 5 && kind < .3) return ['metal', Math.floor(y / .7) & 1 ? .05 : v + .05]; if (fine && up && r === 2 && kind < .25) return ['metal', Math.floor(y * 1.6) & 1 ? v - .2 : v]; if (fine && !up && y < 48.4 + 7 * hash(Math.floor(x * 1.3), 9) && hash(Math.floor(x * 1.3), 4) < .26) v -= .1;
      if (y < 33 && hash(Math.floor((Math.asin(u) * 57.3 + 90) / 5), 2) < .5 && y > 31 && y < 32.2) return ['amber', .8]; return ['metal', v + (fine ? (hash(X >> 1, Y >> 1, 3) - .5) * .05 : 0)];
    }
    const g = arch(y); if (Math.abs(x) < g) {
      const n = x / g, a = Math.asin(n) * 57.3 + 90, t = (33 - y) / 27, rib = (Math.floor(a / 30) !== Math.floor((Math.asin(clamp((x + Math.max(e, .9)) / g, -1)) * 57.3 + 90) / 30)) || Math.abs(t - .47) < .02; if (rib) return ['metal', .62 - .3 * n];
      if (Math.abs(n + .56 + (t - .5) * .12) < .065 && t > .18 && t < .84) return ['glass', .95, clear ? 190 : 255]; if (Math.abs(n + .38 + (t - .5) * .1) < .02 && t > .3 && t < .8) return ['glass', .8, clear ? 150 : 255];
      const v = .44 - .24 * n + .1 * t + (Math.abs(n) > .92 ? .12 : 0), c = Math.floor(x / 3.4), tall = .1 + hash(c, 21) * .24; if (!clear && t < tall) return fine && hash(Math.floor(x / .9), Math.floor(y / 1.1), 8) < .07 ? ['green', .9] : ['glass', .12]; return ['glass', v, clear ? 78 : 255];
    }
    if (Math.abs(x) < .7 && y > 2.4 && y <= 7) return ['metal', .6]; return Math.hypot(x, y - 1.9) < 1.3 ? ['red', .8] : null;
  }), [5, 7, 10]);
});
function mother(b, x, y, w, clear, top = 4) {   // in its middle, and as wide as asked
  const h = w * 84 / 220, k = Math.min(top, w > 470 ? 4 : w > 232 ? 2 : 1), was = b.imageSmoothingEnabled; b.imageSmoothingEnabled = 220 * k > w * 1.02; b.drawImage(ship(k, clear), Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h)); b.imageSmoothingEnabled = was;
}
// one of its fighters: 52 by 22
const scout = (k = 1) => once(`scout${k}`, () => outline(dots(52 * k, 22 * k, (X, Y) => {
  const x = (X + .5) / k - 26, y = (Y + .5) / k, m = Math.abs(x), claw = m > 12 && m < 25 && Math.abs(y - (11 + (m - 12) * .62)) < 1.9 - (m - 12) * .1, q = (y - 10.5) / (y < 10.5 ? 4 : 5), w = Math.abs(q) < 1 ? 21 * Math.sqrt(1 - q * q) : 0, d = (8.6 - y) / 7.4, g = d > 0 && d < 1 ? 7.5 * Math.sqrt(1 - d * d) : 0;
  if (m < w) { const u = x / w, a = Math.floor((Math.asin(u) * 57.3 + 90) / 20); if (y > 10.4 && y < 12.2) return m < w - 3 && (a & 1) ? ['red', .78] : ['metal', .1]; if (Math.floor((Math.asin(clamp((x + 1 / k) / w, -1)) * 57.3 + 90) / 20) !== a) return ['metal', .16]; return ['metal', (y < 10.5 ? .74 : .34) - .26 * u - (y > 12 ? (y - 12) * .05 : 0)]; }
  if (m < g) return ['glass', Math.abs(x / g + .5) < .14 ? .95 : .5 - .3 * x / g]; if (claw) return ['metal', .46 - (x > 0 ? .16 : 0)]; return m < 5 && y > 15 && y < 17.4 ? ['green', .9] : null;
}), [5, 7, 10]));
function his(b, x, y, w, t) {   // the Emperor's own ship, with him at the window
  const k = w / 220, n = k * .46, was = b.imageSmoothingEnabled; b.imageSmoothingEnabled = n < 1; b.drawImage(sprite('emperador', 'd', -1, 0, 0, t % 4200 < 130 ? 1 : 0), 0, 0, CW, 62, Math.round(x - MID * n), Math.round(y - 35 * k), Math.round(CW * n), Math.round(62 * n)); b.imageSmoothingEnabled = was; mother(b, x, y, w, true);
}
const port = (kind, n = 0) => once(`port${kind}${n}`, () => dots(32, 32, (X, Y) => {   // a cannon (amber, then red), an engine (fire) or the lock of the dome (glass), and the hole one leaves (roto). n: how bright, from 0 to 2
  const u = (X - 15.5) / 16, v = (Y - 15.5) / 16, d = Math.hypot(u, v), a = (Math.atan2(v, u) / Math.PI + 1) * 4, lit = .52 - (u + v) * .32;
  if (kind === 'roto') { const e = d + (cloud(u * 2.4 + 5, v * 2.4 + 5, 91) - .5) * .8; return e > .96 ? null : e > .72 ? ['fire', hash(X, Y, 6) * (e < .84 ? .5 : .22)] : ['metal', .02 + .14 * hash(X >> 1, Y >> 1, 7)]; }
  if (d > 1) return null; if (d > .93 || (d > .58 && d < .68)) return ['metal', .02]; if (d > .68) return Math.abs(a - Math.round(a)) < .12 && d > .75 && d < .87 ? ['metal', .08] : ['metal', lit + (d > .87 ? .16 : d < .74 ? -.2 : 0)]; return [kind, clamp(.16 + (1 - d / .58) * (.72 + n * .2) + n * .08)];
}));
// ours, with the nose to the right and Ultron at the window: 76 by 38
const craft = (k = 1) => once(`craft${k}`, () => outline(dots(76 * k, 38 * k, (X, Y) => {
  const e = 1 / k, x = (X + .5) * e, y = (Y + .5) * e, half = q => (q < 10 || q > 71 ? 0 : q < 20 ? 7.4 + (q - 10) * .16 : q < 48 ? 9 : 9 * Math.sqrt(Math.max(0, 1 - ((q - 48) / 23) ** 2))), n = half(x), t = (y - (20 - n)) / (2 * n), seam = (a, b) => Math.floor((a + (b > 20 ? 4 : 0)) / 8);
  const inside = (P) => { let ok = true; for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length]; if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < 0) ok = false; } return ok; };
  if (inside([[21, 23], [41, 23], [28, 36], [13, 36]])) { const lead = (41 - x) - (y - 23) * 1; if (y > 33.6) return ['amber', .36]; if (lead < 1.3) return ['ours', .86]; return ['ours', Math.abs((x + y * .6) % 7) < e ? .22 : .5 - (y - 23) * .016]; }
  if (n && y > 20 - n && y < 20 + n) {
    const glass = x > 50 && x < 62.5 - (y - 12) * .2 && y > 20 - n + 2.2 && y < 18.4; if (glass) { if (x < 51.1 || Math.abs(x - 57) < .5) return ['ours', .2]; if (y > 15 && y < 16.3 && (Math.abs(x - 53.2) < .8 || Math.abs(x - 55.2) < .8)) return ['red', .75]; return Math.abs((x - 51) - (y - 11) * .7 - 7.6) < .6 ? ['glass', .9] : ['glass', .2 + (18 - y) * .03]; }
    if (y > 21 && y < 23.2 && x > 14 && x < 62) return ['amber', y < 21.8 ? .45 : .3]; if (seam(x + e, y) !== seam(x, y) || Math.abs(y - 17) < e / 2 && x < 49) return ['ours', .68 - t * .55 - .2]; const v = .84 - t * .62 + (hash(seam(x, y), y > 20 ? 1 : 0, 31) - .5) * .09; if (k > 1 && x > 24 && x < 30 && y > 13 && y < 16) return ['ours', Math.floor(y / .75) & 1 ? .15 : v]; return ['ours', v];
  }
  if (inside([[10, 1.5], [15, 1.5], [27, 12], [11, 13]])) return y < 3.4 ? ['amber', .36] : ['ours', x - 15 > (y - 1.5) * 1.02 ? .86 : .56 - (y - 2) * .012]; if (y > 7.6 && y < 11.6 && Math.abs(x - 37) < Math.sqrt(Math.max(0, 20 - (y - 11.6) ** 2))) return ['ours', .72 - (x - 34) * .05]; if (y > 8.6 && y < 9.9 && x > 39 && x < 50) return ['ours', x > 48 ? .7 : .34];
  if (x > 3.6 && x <= 10 && Math.abs(y - 20) < 4.2 + (10 - x) * .34) return ['ours', x < 4.8 ? .55 : (Math.floor(x / 1.3) & 1 ? .12 : .3) - (y - 20) * .012]; return null;
}), [6, 8, 10]));
function flame(b, x, y, k, t, still) {   // out of its engine, towards the left
  const n = 9 + (still ? 2 : Math.round(3 * hash(t / 45 | 0, 1) + 2 * hash(t / 90 | 0, 2))); for (let i = 0; i < n; i++) { const q = i / n, w = Math.max(1, Math.round((7.4 * (1 - q) ** .7 + (still ? 0 : hash(i, t / 45 | 0) * 1.6 - .8)) * k)), c = RAMP.fire[clamp(Math.round(7 - q * 5.4), 2, 7)]; b.fillStyle = `rgba(${c},${1 - q * .55})`; b.fillRect(Math.round(x - (i + 1) * 1.9 * k), Math.round(y - w / 2), Math.ceil(1.9 * k), w); }
}
function blast(b, x, y, r, q, seed = 0) {   // an explosion, from its flash to its smoke. q: from 0 to 1
  if (!(q >= 0 && q < 1)) return; const n = Math.floor(q * 15), s = seed & 3, m = r > 46 ? 144 : 72, c = once(`blast${m}.${s}.${n}`, () => dots(m, m, (X, Y) => {
    const p = n / 14, u = ((X + .5) / m * 2 - 1) * 1.4, v = ((Y + .5) / m * 2 - 1) * 1.4, d = Math.hypot(u, v), e = cloud(u * 2.7 + 9, v * 2.7 + 9 + p * 1.1, 40 + s * 9), lump = cloud(u * 1.5 + 4, v * 1.5 + 4, 70 + s), size = .42 + .5 * (1 - (1 - p) ** 3), edge = d / size + (lump - .5) * 1.1 + (e - .5) * .5 + Math.max(0, d - 1.05) * 3; if (edge > .92 || (p > .3 && e < (p - .3) * .98)) return null; return ['fire', clamp((1 - edge) * (1.75 - 1.5 * p) + .28 - p * .34 + (e - .5) * .5), p > .7 ? 255 * (1 - (p - .7) * 2.2) : 255];
  })); b.drawImage(c, Math.round(x - r * 1.4), Math.round(y - r * 1.4), Math.round(r * 2.8), Math.round(r * 2.8));
}
const bolt = (n, m = 24, ink = 'fire') => once(`bolt${ink}${m}.${n}`, () => dots(m, m, (X, Y) => { const d = Math.hypot(X + .5 - m / 2, Y + .5 - m / 2) / m * 2 + (hash(X, Y, 30 + n) - .5) * .18; return d > 1 || (d > .7 && hash(X, Y, 40 + n) < .45) ? null : [ink, clamp(1.3 - d)]; }));   // a shot of theirs. n: from 0 to 3
let sky = null; const nebula = (w, h, tint) => { const key = `${w}.${h}.${tint}`; if (!sky || sky.key !== key) sky = { key, c: dots(w, h, (x, y) => { const s = 210, a = cloud(x / s * 1.5 + 3, y / s * 1.9 + 7, tint === 'rojo' ? 5 : 2), b = cloud(x / s * 3.1 + 20, y / s * 3.1, 8); return [tint, clamp((a - .4) * 2.6 - Math.max(0, b - .55) * 1.3)]; }) }; return sky.c; };   // only the last one is kept: it is as big as the screen
function stars(b, w, h, vx, vy = 0, n = 150) {   // three distances. vx, vy: how far we have moved
  for (let i = 0; i < n; i++) { const d = 1 + i % 3, x = (((hash(i, 1) * w - vx * d) % w) + w) % w | 0, y = (((hash(i, 2) * h + vy * d) % h) + h) % h | 0, c = hash(i, 3); b.fillStyle = d === 3 ? '#f4f8fa' : c < .16 ? '#d9a86a' : c < .32 ? '#7fb4c8' : d === 2 ? '#8b9aa6' : '#4c5a66'; b.fillRect(x, y, 1, 1); if (i % 31 === 2) { b.fillRect(x - 1, y, 3, 1); b.fillRect(x, y - 1, 1, 3); } }
}
const planet = r => once(`planet${r}`, () => { const n = Math.ceil(r * 1.06); return dots(n * 2, n * 2, (X, Y) => { const u = (X + .5 - n) / r, v = (Y + .5 - n) / r, d = u * u + v * v; if (d > 1) return d < 1.09 && u + v < -.2 ? ['world', .62, 90] : null; const z = Math.sqrt(1 - d), lit = clamp(u * -.62 + v * -.5 + z * .42), c = cloud(Math.atan2(u, z) * 1.6 + 5, v * 5.2 + cloud(u * 2, v * 2, 60) * 1.4, 61); return ['world', lit * 1.02 + (c - .5) * .42 * (.25 + lit)]; }); });
const wreck = () => once('wreck', () => { const L = [], src = ship(2); for (let i = 0; i < 18; i++) { const n = 34 + Math.floor(hash(i, 50) * 34), x = 30 + hash(i, 51) * (380 - n), y = 24 + hash(i, 52) * (104 - n * .8), c = canvas(n, n), g = c.getContext('2d'); g.drawImage(src, -Math.round(x), -Math.round(y)); g.globalCompositeOperation = 'destination-in'; g.drawImage(dots(n, n, (X, Y) => (Math.hypot(X / n - .5, Y / n - .5) * 2 + (cloud(X / 9, Y / 9, 80 + i) - .5) * 1.3 < .8 ? ['metal', 1] : null)), 0, 0); L.push(outline(c, [30, 14, 8])); } return L; });   // what is left of it: torn pieces
window.AlienArt = { CW, CH, MID, FLOOR, STEPS, KIND, sprite, fog, write, canvas, dots, hash, ship, mother, his, scout, port, craft, flame, blast, bolt, nebula, stars, planet, wreck };
})();
