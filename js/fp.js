// First person: a place seen from the character's eyes. The walls come from the floor plan; the floor and the back walls are cut
// from the drawn map itself, already lit. The furniture is made of solid blocks that stay where they are, dressed with their own
// drawing; people and pets are the same sprites standing up. make(world) looks at any place with the same parts as World.
(() => {
const FULL = 0xff000000, NEAR = 4, PIX = new WeakMap(), SKIN = new WeakMap();
const fade = (p, f) => FULL | (((p & 0xff00ff) * f >>> 8) & 0xff00ff) | (((p >>> 8 & 255) * f >>> 8) << 8);   // f: 0 to 256
const tint = (p, r, g, b) => FULL | (((p >>> 16 & 255) * b >>> 8) << 16) | (((p >>> 8 & 255) * g >>> 8) << 8) | ((p & 255) * r >>> 8);
const over = (q, p, a) => FULL | (((p & 0xff00ff) * a + (q & 0xff00ff) * (256 - a) >>> 8) & 0xff00ff) | (((p >>> 8 & 255) * a + (q >>> 8 & 255) * (256 - a) >>> 8) << 8);
// the pixels of a drawing, read once. live: it is painted again all the time
function pix(c, live) { let p = PIX.get(c); if (p && !live) return p; p = { w: c.width, h: c.height, d: new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer) }; PIX.set(c, p); return p; }

// ---------------------------------------------------------------- models: blocks {x0, x1, y0, y1, z0, z1} with what each side shows
// what a piece of a drawing looks like from its sides, from behind and from above. top: the rows that already show it from above
function skin(c, [v0, v1], [u0, u1], deep, top) {
  let m = SKIN.get(c); if (!m) SKIN.set(c, m = new Map()); const key = [v0, v1, u0, u1, deep, top].join(); if (m.has(key)) return m.get(key);
  const p = pix(c), w = u1 - u0, h = v1 - v0, face = (a, b) => ({ w: a, h: b, d: new Uint32Array(a * b) }), left = face(deep, h), right = face(deep, h), back = face(w, h), lid = face(w, deep), solid = q => q >>> 24 > 127;
  for (let j = 0; j < h; j++) {
    const row = (v0 + j) * p.w; let a = -1, b = -1; for (let i = u0; i < u1; i++) if (solid(p.d[row + i])) { if (a < 0) a = i; b = i; } if (a < 0) continue;
    const at = (i, e) => (i >= a && i <= b && solid(p.d[row + i]) ? p.d[row + i] : p.d[row + e]), L = at(a + 3, a), R = at(b - 3, b);
    for (let x = 0; x < deep; x++) { const f = !x || x === deep - 1 ? 128 : 214 + (x * 7 + j * 13) % 5 * 5; left.d[j * deep + x] = fade(L, f); right.d[j * deep + x] = fade(R, f); }
    for (let i = a; i <= b; i++) back.d[j * w + i - u0] = fade(L, i === a || i === b || (i - a) % 24 === 23 ? 120 : 200 + (i * 5 + j * 11) % 4 * 6);
  }
  const tops = Array.from({ length: w }, (_, i) => { let j = v0; while (j < v1 && !solid(p.d[j * p.w + u0 + i])) j++; return j; }), first = Math.min(...tops);   // what stands on a table is higher than the table: the lid is only where the drawing reaches the top
  for (let i = 0; i < w; i++) {
    const j = tops[i]; if (j === v1 || (!top && j - first > 3)) continue; const q = p.d[Math.min(v1 - 1, j + 2) * p.w + u0 + i], col = solid(q) ? q : p.d[j * p.w + u0 + i];
    for (let y = 0; y < deep; y++) lid.d[y * w + i] = top ? p.d[(top[0] + Math.floor((y + .5) * (top[1] - top[0]) / deep)) * p.w + u0 + i] : fade(col, !y || y === deep - 1 ? 150 : 236 + (i * 3 + y * 7) % 3 * 6);
  }
  const s = { left, right, back, lid, low: top || first === v1 ? 0 : (first - v0) / h }; m.set(key, s); return s;
}
const box = L => { const x0 = Math.min(...L.map(q => q.x0)), x1 = Math.max(...L.map(q => q.x1)), y0 = Math.min(...L.map(q => q.y0)), y1 = Math.max(...L.map(q => q.y1)); return { solid: L, x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.hypot(x1 - x0, y1 - y0) / 2, on: [x0, x1, y0, y1, L.some(q => q.round)] }; };   // on: the floor it covers
// o = {c: its drawing, x: left edge, at: where its front touches the floor, tall, deep, form}. form: the pieces it is made of, each with
// v: its rows in the drawing, u: its columns, y: from how far back to how far forward, z: its height if the rows do not say it, top
function solid(o) {
  const c = o.c, k = o.tall / c.height; return box((o.form || [{}]).map(q => { const v = q.v || [0, c.height], u = q.u || [0, c.width], [b, f] = q.y || [o.deep || 18, 0], z = q.z || [(c.height - v[1]) * k, (c.height - v[0]) * k]; return { x0: o.x + u[0], x1: o.x + u[1], y0: o.at - b, y1: o.at - f, z0: z[0], z1: z[1], front: pix(c), u, v, ...skin(c, v, u, Math.max(3, Math.round(b - f)), q.top) }; }));
}
const plains = {}, rgb = s => { const n = parseInt(s.slice(1), 16); return (FULL | (n & 255) << 16 | (n & 0xff00) | n >> 16) >>> 0; };
function plain(col) { if (plains[col]) return plains[col]; const p = rgb(col), t = { w: 12, h: 12, d: new Uint32Array(144) }; for (let i = 0; i < 144; i++) { const x = i % 12, y = i / 12 | 0; t.d[i] = fade(p, y === 11 || x === 11 ? 140 : !x || !y ? 256 : 212); } return plains[col] = t; }
const slab = (x0, x1, y0, y1, z0, z1, col, o) => { const t = plain(col); return { x0, x1, y0, y1, z0, z1, front: t, left: t, right: t, back: t, lid: t, ...o }; };
function chair(x, y, dir, c, trim) {   // it looks towards dir, with the back behind
  const [a, b] = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] }[dir], back = (from, to, z0, z1, col) => { const p = [x + a * from, x + a * to], q = [y + b * from, y + b * to]; return slab(a ? Math.min(...p) : x - 9, a ? Math.max(...p) : x + 9, b ? Math.min(...q) : y - 9, b ? Math.max(...q) : y + 9, z0, z1, col); };
  return box([slab(x - 2, x + 2, y - 2, y + 2, 0, 8, '#22252a'), slab(x - 9, x + 9, y - 8, y + 8, 8, 11.5, c), back(-9, -6, 11.5, 24, c), back(-9.5, -5.5, 24, 26, trim)]);
}
const table = (x, y, rx, ry, tall, col) => box([slab(x - 7, x + 7, y - 5, y + 5, 0, tall - 3.5, '#3a2517'), slab(x - rx, x + rx, y - ry, y + ry, tall - 3.5, tall, col, { round: true })]);

function make(World) {
const { T, W, H, PW, PH, isFloor, face } = World, WALL = 48, BAND = 3 * T;
const buf = document.createElement('canvas'), bx = buf.getContext('2d');
let w = 0, h = 0, K = 1, KY = 1, F = 1, hor = 0, ca = 1, sa = 0, eye = null;   // buffer size, screen pixels per buffer pixel, focal length, horizon, view direction
let img = null, out = null, zb = null, zz = null, hi = null, lo = null, hit = null, hits = [];   // pixels; per column: depth of the wall and its first and last row; zz: per pixel, depth of what stands in front of it
let lum = null, own = 0;   // lum: the pixels of whatever gives its own light, which the fog does not darken; own: whether what is being drawn does
let ground = null, lamp = null, LW = 0, LH = 0, tex = [], kind = null, rich = null, edge = null, lr = 256, lg = 256, lb = 256;   // lr, lg, lb: the light on what is being drawn

// the station is seen with more care than the places of the games (e.rich): more light, a ceiling with its lamps, their reflection on the floor,
// shadows under whatever stands, and a floor that does not glitter far away. Each way of looking is worked out once
const LAMPS = { observatorio: '#a8e8f4', arca: '#a9f0c8', vestuario: '#dfe0ff', salon: '#ffbe7a' }, sets = [], EVEN = new Float32Array(48).fill(1), EDGE = Float32Array.from({ length: 48 }, (_, v) => Math.min(1, .66 + v * .07, .5 + (47 - v) * .085));
function ready(full) {
  const n = full === 'apagado' ? 2 : full ? 1 : 0; if (!sets[n]) { bake(); sets[n] = { ground, lamp, rich: null }; if (full) enrich(sets[n], n === 2); } ({ ground, lamp, rich } = sets[n]); edge = full ? EDGE : EVEN;
}
const bits = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer), sheet = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function enrich(s, off) {   // off: the same place in a blackout, with its lamps out
  const GAIN = off ? .1 : .34;
  const [c, g] = sheet(PW, PH); g.putImageData(new ImageData(new Uint8ClampedArray(ground.buffer), PW, PH), 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = GAIN; g.drawImage(c, 0, 0); s.ground = bits(c);
  const less = k => { const [m, q] = sheet(PW >> k, PH >> k); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, PW >> k, PH >> k); return bits(m); }; s.lamp = lamp.map((v, i) => (i % 4 === 3 ? v : v * (1 + GAIN)));
  // the ceiling, one pixel for every two of the floor: panels with their joints, a beam now and then, and the lamps of each room
  const RW = PW >> 1, RH = PH >> 1, [r, o] = sheet(RW, RH), [l, e] = sheet(RW, RH), [m, y] = sheet(RW, RH); o.fillStyle = '#41454b'; o.fillRect(0, 0, RW, RH);
  for (let j = 0; j < RH; j += 24) for (let i = 0; i < RW; i += 36) { o.fillStyle = (i / 36 + j / 24) % 2 ? '#3b3f45' : '#454a50'; o.fillRect(i, j, 36, 24); o.fillStyle = '#23262a'; o.fillRect(i, j, 36, 1); o.fillRect(i, j, 1, 24); o.fillStyle = '#5a6067'; o.fillRect(i + 1, j + 1, 35, 1); for (const [a, b] of [[3, 3], [32, 3], [3, 20], [32, 20]]) o.fillRect(i + a, j + b, 1, 1); }
  for (let j = 48; j < RH; j += 96) { o.fillStyle = '#2b2e33'; o.fillRect(0, j - 3, RW, 7); o.fillStyle = '#666c74'; o.fillRect(0, j - 3, RW, 1); o.fillStyle = '#17191c'; o.fillRect(0, j + 4, RW, 1); }
  o.globalCompositeOperation = 'multiply'; o.imageSmoothingEnabled = true; o.drawImage(World.light, 0, 0, RW, RH); for (const q of [e, y]) { q.fillStyle = '#000'; q.fillRect(0, 0, RW, RH); q.globalCompositeOperation = 'lighter'; }
  for (const q of World.ROOMS) {
    const n = Math.max(1, Math.round(q.w / 6)), k = q.h > 3 ? Math.max(1, Math.round(q.h / 6)) : 1, col = LAMPS[q.id] || '#ffe0a8';
    for (let b = 0; b < k; b++) for (let a = 0; a < n; a++) { const x = Math.round((q.x + (a + .5) * q.w / n) * T / 2), z = Math.round((q.y + (b + .5) * q.h / k) * T / 2); if (off) { o.globalCompositeOperation = 'source-over'; o.fillStyle = '#15181a'; o.fillRect(x - 15, z - 3, 30, 6); o.fillStyle = '#3c4247'; o.fillRect(x - 15, z - 3, 30, 1); continue; } for (const h of q.id === 'salon' ? [e] : [e, y]) { const d = h.createRadialGradient(x, z, 2, x, z, 34); d.addColorStop(0, col); d.addColorStop(1, '#000'); h.globalAlpha = h === e ? .42 : .3; h.fillStyle = d; h.fillRect(x - 34, z - 34, 68, 68); h.globalAlpha = 1; h.fillStyle = col; h.fillRect(x - 15, z - 3, 30, 6); if (h === e) { h.fillStyle = '#ffffff'; h.globalAlpha = .6; h.fillRect(x - 14, z - 2, 28, 4); h.globalAlpha = 1; } } }   // a carpet reflects nothing
  }
  o.globalCompositeOperation = 'lighter'; o.drawImage(l, 0, 0); s.rich = { roof: bits(r), glare: bits(m), RW, half: less(1), quarter: less(2) };
}
function bake() {
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(World.base, 0, 0); g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.drawImage(World.light, 0, 0, PW, PH); ground = new Uint32Array(g.getImageData(0, 0, PW, PH).data.buffer);
  if (kind) { lamp = World.light.getContext('2d').getImageData(0, 0, LW, LH).data; return; } LW = World.light.width; LH = World.light.height; lamp = World.light.getContext('2d').getImageData(0, 0, LW, LH).data;
  kind = new Uint8Array(W * H); World.ROOMS.forEach((r, i) => { tex[i + 1] = side(r.id); for (let y = r.y; y < r.y + r.h; y++) kind.fill(i + 1, y * W + r.x, y * W + r.x + r.w); }); tex[0] = side('');
}
const side = id => new Uint32Array(World.wallArt(id).getContext('2d').getImageData(0, 0, 144, WALL).data.buffer);
const lit = (x, y) => (Math.max(0, Math.min(LH - 1, y >> 2)) * LW + Math.max(0, Math.min(LW - 1, x >> 2))) * 4;   // index of that place in the light map
const fog = d => 1 / (1 + (d / 620) ** 2);
const shine = (x, y, glow) => { own = glow ? 1 : 0; if (glow) { lr = lg = lb = 256; return; } const i = lit(x, y); lr = lamp[i] + 30; lg = lamp[i + 1] + 30; lb = lamp[i + 2] + 30; };

function walls(band) {
  const ex = eye.x / T, ey = eye.y / T, up = WALL - eye.h;
  for (let c = 0; c < w; c++) {
    const k = (c + .5 - w / 2) / F, rx = ca - sa * k, ry = sa + ca * k, ix = Math.abs(1 / rx), iy = Math.abs(1 / ry), gx = rx < 0 ? -1 : 1, gy = ry < 0 ? -1 : 1;
    let mx = Math.floor(ex), my = Math.floor(ey), sx = (rx < 0 ? ex - mx : mx + 1 - ex) * ix, sy = (ry < 0 ? ey - my : my + 1 - ey) * iy, flat = false;
    for (let n = 0; n < 99; n++) { if (sx < sy) { sx += ix; mx += gx; flat = false; } else { sy += iy; my += gy; flat = true; } if (mx < 0 || my < 0 || mx >= W || my >= H || !isFloor[my * W + mx]) break; }
    const d = Math.max(1, (flat ? sy - iy : sx - ix) * T), hx = eye.x + rx * d, hy = eye.y + ry * d, s = F / d, a = hor - up * s, b = hor + eye.h * s, y0 = Math.max(0, Math.ceil(a - .5)), y1 = Math.min(h, Math.ceil(b - .5)), st = WALL / (b - a);
    zb[c] = d; hi[c] = y0; lo[c] = y1; let v = (y0 + .5 - a) * st, o = y0 * w + c;
    if (flat && ry < 0 && my >= 0 && face[my * W + mx]) {   // a back wall, with everything that hangs on it
      const row = (my + 1) * T - WALL, src = band && row + WALL <= BAND ? band : ground, col = Math.max(0, Math.min(PW - 1, hx | 0)), f = fog(d) * 256 | 0;
      for (let y = y0; y < y1; y++, v += st, o += w) { const n = Math.min(47, v | 0); out[o] = fade(src[(row + n) * PW + col], f * edge[n] | 0); }
    } else {
      const t = tex[kind[Math.max(0, Math.min(W * H - 1, (flat ? my - gy : my) * W + (flat ? mx : mx - gx)))]] || tex[0], col = Math.abs((flat ? hx : hy) | 0) % 144, i = lit(hx - rx * 9, hy - ry * 9), f = fog(d) * (flat ? .82 : .95), r = lamp[i] * f, g = lamp[i + 1] * f, q = lamp[i + 2] * f;
      for (let y = y0; y < y1; y++, v += st, o += w) { const n = Math.min(47, v | 0), a = edge[n]; out[o] = tint(t[n * 144 + col], r * a, g * a, q * a); }
    }
  }
}
function planes() {
  const k0 = (.5 - w / 2) / F;
  for (let y = 0; y < h; y++) {
    const under = y + .5 >= hor, d = (under ? eye.h : WALL - eye.h) * F / (under ? y + .5 - hor : hor - y - .5); if (d > 1600) continue;
    let x = eye.x + d * (ca - sa * k0), z = eye.y + d * (sa + ca * k0); const dx = -sa * d / F, dz = ca * d / F, f = fog(d), f8 = f * 256 | 0; let o = y * w;
    if (rich && under) {
      const thick = d * d / (eye.h * F), k = thick > 12 ? 2 : thick > 2.6 ? 1 : 0, src = k === 2 ? rich.quarter : k ? rich.half : ground, row = PW >> k, far = 1 + WALL / eye.h, { glare, RW } = rich, g8 = f8 * .3 | 0; let X = eye.x + d * far * (ca - sa * k0), Z = eye.y + d * far * (sa + ca * k0);
      for (let c = 0; c < w; c++, o++, x += dx, z += dz, X += dx * far, Z += dz * far) { if (y < lo[c]) continue; let p = fade(src[(z >> k) * row + (x >> k)], f8); if (d * far < zb[c]) { const q = glare[(Z >> 1) * RW + (X >> 1)]; if (q & 0xffffff) p = FULL | Math.min(255, (p >>> 16 & 255) + ((q >>> 16 & 255) * g8 >> 8)) << 16 | Math.min(255, (p >>> 8 & 255) + ((q >>> 8 & 255) * g8 >> 8)) << 8 | Math.min(255, (p & 255) + ((q & 255) * g8 >> 8)); } out[o] = p; }
    } else if (rich) { const { roof, RW } = rich; for (let c = 0; c < w; c++, o++, x += dx, z += dz) if (y < hi[c]) out[o] = fade(roof[(z >> 1) * RW + (x >> 1)], f8); }
    else if (under) for (let c = 0; c < w; c++, o++, x += dx, z += dz) { if (y >= lo[c]) out[o] = fade(ground[(z | 0) * PW + (x | 0)], f8); }
    else for (let c = 0; c < w; c++, o++, x += dx, z += dz) { if (y >= hi[c]) continue; const a = x & 63, b = z & 63, n = (a < 2 || b < 2 ? 13 : a < 4 || b < 4 ? 46 : 31) * f, i = lit(x, z); out[o] = FULL | Math.min(255, lamp[i + 2] * n / 190) << 16 | Math.min(255, lamp[i + 1] * n / 190) << 8 | Math.min(255, lamp[i] * n / 190); }
  }
}

// the shadow of whatever stands on the floor: x0 to x1 and y0 to y1, with a soft border. k: how dark
function shadow(x0, x1, y0, y1, k, oval) {
  let near = 1e9, far = -1e9, a = w, b = 0, cut = false; for (const x of [x0, x1]) for (const y of [y0, y1]) { const d = (x - eye.x) * ca + (y - eye.y) * sa; near = Math.min(near, d); far = Math.max(far, d); if (d < NEAR) { cut = true; continue; } const c = w / 2 + ((y - eye.y) * ca - (x - eye.x) * sa) / d * F; a = Math.min(a, c); b = Math.max(b, c); }
  if (far < NEAR || near > 460) return; if (cut) { a = 0; b = w; } a = Math.max(0, Math.floor(a)); b = Math.min(w, Math.ceil(b)); const A = Math.max(0, Math.floor(hor + eye.h * F / far)), B = Math.min(h, Math.ceil(hor + eye.h * F / Math.max(NEAR, near))), W1 = x1 - x0, H1 = y1 - y0;
  for (let y = A; y < B; y++) { const d = eye.h * F / (y + .5 - hor); if (!(d > 0)) continue; const q = (a + .5 - w / 2) / F, dx = -sa * d / F, dy = ca * d / F; let x = eye.x + d * (ca - sa * q) - x0, z = eye.y + d * (sa + ca * q) - y0, o = y * w + a;
    for (let c = a; c < b; c++, o++, x += dx, z += dy) { if (x < 0 || z < 0 || x > W1 || z > H1 || y < lo[c]) continue; const m = oval ? (1 - (2 * x / W1 - 1) ** 2 - (2 * z / H1 - 1) ** 2) * 1.5 : Math.min(x, W1 - x, z, H1 - z) / 7; if (m > 0) out[o] = fade(out[o], 256 * (1 - k * Math.min(1, m)) | 0); } }
}
function shadows(list) {
  const wide = w / 2 / F; for (const s of list) {
    if (s.card || s.paint || (s.glow && !s.solid)) continue; const dx = s.x - eye.x, dy = s.y - eye.y, d = dx * ca + dy * sa, r = s.r || 14; if (d < -r || d > 470 + r || Math.abs(dy * ca - dx * sa) > (d + r) * wide + r * 1.5) continue;
    if (s.on) shadow(s.on[0] - 6, s.on[1] + 6, s.on[2] - 5, s.on[3] + 8, .5, s.on[4]); else if (s.cross) shadow(s.x - 13, s.x + 13, s.y - 9, s.y + 9, .5, true); else { const up = s.lift || 0; if (up < 30) shadow(s.x - 11, s.x + 11, s.y - 8, s.y + 6, .55 / (1 + up / 9), true); }
  }
}

// ---------------------------------------------------------------- blocks
// a standing plane from a to b, from height z0 to z1, dressed with columns u0 to u1 and rows v0 to v1 of t. k: how much light that side gets
function panel(ax, ay, bx, by, z0, z1, t, u0, u1, v0, v1, k) {
  let d0 = (ax - eye.x) * ca + (ay - eye.y) * sa, s0 = (ay - eye.y) * ca - (ax - eye.x) * sa, d1 = (bx - eye.x) * ca + (by - eye.y) * sa, s1 = (by - eye.y) * ca - (bx - eye.x) * sa, t0 = 0, t1 = 1; if (d0 < NEAR && d1 < NEAR) return;
  if (d0 < NEAR) { t0 = (NEAR - d0) / (d1 - d0); s0 += (s1 - s0) * t0; d0 = NEAR; } else if (d1 < NEAR) { t1 = (NEAR - d0) / (d1 - d0); s1 = s0 + (s1 - s0) * t1; d1 = NEAR; }
  let x0 = w / 2 + s0 / d0 * F, x1 = w / 2 + s1 / d1 * F; if (x0 > x1) { [x0, x1] = [x1, x0]; [d0, d1] = [d1, d0]; [t0, t1] = [t1, t0]; }
  const a = Math.max(0, Math.ceil(x0 - .5)), b = Math.min(w, Math.ceil(x1 - .5)), i0 = 1 / d0, i1 = 1 / d1, low = Math.min(u0, u1), top = Math.max(u0, u1) - 1;
  for (let c = a; c < b; c++) {
    const m = (c + .5 - x0) / (x1 - x0), iz = i0 + (i1 - i0) * m, d = 1 / iz; if (d > zb[c]) continue; const s = F * iz, ya = hor + (eye.h - z1) * s, yb = hor + (eye.h - z0) * s, y0 = Math.max(0, Math.ceil(ya - .5)), y1 = Math.min(h, Math.ceil(yb - .5)); if (y0 >= y1) continue;
    const u = Math.max(low, Math.min(top, Math.floor(u0 + (u1 - u0) * (t0 * i0 + (t1 * i1 - t0 * i0) * m) * d))), st = (v1 - v0) / (yb - ya), f = fog(d) * k, r = Math.min(256, lr * f), g = Math.min(256, lg * f), q = Math.min(256, lb * f); let v = v0 + (y0 + .5 - ya) * st, o = y0 * w + c;
    for (let y = y0; y < y1; y++, v += st, o += w) { if (zz[o] <= d) continue; const p = t.d[Math.min(v1 - 1, v | 0) * t.w + u], al = p >>> 24; if (al > 200) { zz[o] = d; lum[o] = own; out[o] = tint(p, r, g, q); } else if (al > 16) out[o] = over(out[o], tint(p, r, g, q), al); }
  }
}
function lid(q) {   // seen from above
  const up = eye.h - q.z1 + (q.low || 0) * (q.z1 - q.z0); if (up < .3) return; let near = 1e9, far = -1e9, a = w, b = 0, cut = false;
  for (const x of [q.x0, q.x1]) for (const y of [q.y0, q.y1]) { const d = (x - eye.x) * ca + (y - eye.y) * sa; near = Math.min(near, d); far = Math.max(far, d); if (d < NEAR) { cut = true; continue; } const c = w / 2 + ((y - eye.y) * ca - (x - eye.x) * sa) / d * F; a = Math.min(a, c); b = Math.max(b, c); }
  if (far < NEAR) return; if (cut) { a = 0; b = w; } a = Math.max(0, Math.floor(a)); b = Math.min(w, Math.ceil(b)); const y0 = Math.max(0, Math.floor(hor + up * F / far)), y1 = Math.min(h, Math.ceil(hor + up * F / Math.max(NEAR, near))), t = q.lid, W1 = q.x1 - q.x0, H1 = q.y1 - q.y0;
  for (let y = y0; y < y1; y++) {
    const d = up * F / (y + .5 - hor); if (!(d > 0)) continue; const k = (a + .5 - w / 2) / F, dx = -sa * d / F, dy = ca * d / F, f = fog(d) * .96, r = Math.min(256, lr * f), g = Math.min(256, lg * f), l = Math.min(256, lb * f); let x = eye.x + d * (ca - sa * k) - q.x0, z = eye.y + d * (sa + ca * k) - q.y0, o = y * w + a;
    for (let c = a; c < b; c++, o++, x += dx, z += dy) { if (x < 0 || z < 0 || x >= W1 || z >= H1 || d > zb[c] || zz[o] <= d) continue; if (q.round && (2 * x / W1 - 1) ** 2 + (2 * z / H1 - 1) ** 2 > 1) continue; const p = t.d[(z / H1 * t.h | 0) * t.w + (x / W1 * t.w | 0)]; if (p >>> 24 < 128) continue; zz[o] = d; lum[o] = own; out[o] = tint(p, r, g, l); }
  }
}
function block(q) {
  const { x0, x1, y0, y1, z0, z1 } = q, f = q.front, u = q.u || [0, f.w], v = q.v || [0, f.h];
  if (q.round) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2; for (let i = 0; i < 14; i++) { const a = i / 7 * Math.PI, b = (i + 1) / 7 * Math.PI, m = (a + b) / 2, px = cx + rx * Math.cos(m), py = cy + ry * Math.sin(m); if ((eye.x - px) * Math.cos(m) * ry + (eye.y - py) * Math.sin(m) * rx > 0) panel(cx + rx * Math.cos(a), cy + ry * Math.sin(a), cx + rx * Math.cos(b), cy + ry * Math.sin(b), z0, z1, f, 1, 11, 0, f.h, .82 + .16 * Math.sin(m)); } return lid(q); }
  if (eye.y > y1) panel(x0, y1, x1, y1, z0, z1, f, ...u, ...v, 1); if (eye.y < y0) panel(x1, y0, x0, y0, z0, z1, q.back, 0, q.back.w, 0, q.back.h, .74);
  if (eye.x < x0) panel(x0, y0, x0, y1, z0, z1, q.left, 0, q.left.w, 0, q.left.h, .84); if (eye.x > x1) panel(x1, y1, x1, y0, z0, z1, q.right, 0, q.right.w, 0, q.right.h, .8); lid(q);
}
function blocks(list) {
  const wide = w / 2 / F; for (const s of list) {
    if (!s.solid && !s.cross && !s.card) continue; const r = s.r || (s.wide || (s.cross || s.c).width) / 2, dx = s.x - eye.x, dy = s.y - eye.y, d = dx * ca + dy * sa; if (d < -r || d > 1300 || Math.abs(dy * ca - dx * sa) > (d + r) * wide + r * 1.5) continue; shine(s.x, s.y, s.glow);
    if (s.solid) { for (const q of s.solid) block(q); continue; } const c = s.cross || s.c, p = pix(c, s.live), z = s.lift || 0, k = z + (s.tall || c.height);
    if (s.card) panel(s.x - r, s.y, s.x + r, s.y, z, k, p, 0, p.w, 0, p.h, 1); else { const a = r * .72; panel(s.x - a, s.y - a, s.x + a, s.y + a, z, k, p, 0, p.w, 0, p.h, .95); panel(s.x - a, s.y + a, s.x + a, s.y - a, z, k, p, 0, p.w, 0, p.h, .9); }
  }
}

// ---------------------------------------------------------------- whoever turns with you
// list: {c: canvas or f(view angle), x, y: where it stands, tall: height in world pixels, wide: its width when it is not the one of
// the drawing, lift: height above the floor, glow: gives its own light, foot: empty rows under the feet, near: bias for things that
// touch, live: painted again every time, id}. Fixed things: {solid} from solid(), chair() or table(); {cross: canvas}, two planes that
// cross, for plants; {card: true, c}, flat against a wall. Or {paint: f(context), x, y}: drawn over the rest, with the coordinates that at() gives
function stand(list) {
  const L = []; hits.length = 0; hit.fill(0);
  for (const s of list) {
    if (s.solid || s.cross || s.card || s.paint) continue; const dx = s.x - eye.x, dy = s.y - eye.y, d = dx * ca + dy * sa; if (d < 9 || d > 1300) continue; const c = typeof s.c === 'function' ? s.c(Math.atan2(dy, dx)) : s.c; if (!c) continue;
    const k = F / d, sw = (s.wide || c.width) * k, sh = (s.tall || c.height) * k, X = w / 2 + (dy * ca - dx * sa) * k - sw / 2;
    if (X < w && X + sw > 0) L.push({ s, c, z: d, d: d - (typeof s.near === 'function' ? s.near(Math.atan2(dy, dx)) : s.near || 0), X, Y: hor + (eye.h - (s.lift || 0) + (s.foot || 0)) * k - sh, sw, sh });
  }
  L.sort((a, b) => b.d - a.d);
  for (const q of L) {
    const p = pix(q.c, q.s.live), x0 = Math.max(0, Math.round(q.X)), x1 = Math.min(w, Math.round(q.X + q.sw)), y0 = Math.max(0, Math.round(q.Y)), y1 = Math.min(h, Math.round(q.Y + q.sh)), ku = p.w / q.sw, kv = p.h / q.sh, d = q.d;
    const index = (q.s.id != null || q.s.item != null) && hits.length < 65535 ? hits.push({ id: q.s.id, item: q.s.item }) : 0;
    shine(q.s.x, q.s.y - 8, q.s.glow); if (q.s.least) { lr = Math.max(lr, q.s.least); lg = Math.max(lg, q.s.least); lb = Math.max(lb, q.s.least); }   // least: so that whoever matters is seen in the dark
    const f = q.s.glow ? 1 : fog(q.z), r = Math.min(256, lr * f), g = Math.min(256, lg * f), l = Math.min(256, lb * f);
    for (let x = x0; x < x1; x++) {
      if (zb[x] <= d - 3) continue; const u = Math.min(p.w - 1, (x + .5 - q.X) * ku | 0); let o = y0 * w + x, v = Math.max(0, (y0 + .5 - q.Y) * kv);
      for (let y = y0; y < y1; y++, o += w, v += kv) { if (zz[o] < d) continue; const c = p.d[Math.min(p.h - 1, v | 0) * p.w + u], al = c >>> 24;
        if (al > 200) { zz[o] = d; lum[o] = own; out[o] = tint(c, r, g, l); hit[o] = index; }
        else if (al > 8) { out[o] = over(out[o], tint(c, r, g, l), al); if (index) hit[o] = index; } }
    }

  }
}
// ---------------------------------------------------------------- fog with depth, for asalto.js. m = {c: its colour, near, far: where it begins and how
// fast it thickens, most: how much it can hide, dim: how dark the place is in red, green and blue, flash: a shot lights what is close, x, y: where the clouds are}
let NOISE = null;
function clouds() {
  if (NOISE) return NOISE; const n = 128, sum = new Float32Array(n * n); let s = 4711, amp = 1, all = 0; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let c = 4; c <= 32; c *= 2) { const v = Array.from({ length: c * c }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * c, w = y / n * c, i = u | 0, j = w | 0, a = u - i, b = w - j, e = a * a * (3 - 2 * a), f = b * b * (3 - 2 * b), at = (p, o) => v[o % c * c + p % c]; sum[y * n + x] += amp * ((at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - f) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * f); } all += amp; amp *= .55; }
  return NOISE = Uint8Array.from(sum, q => Math.max(0, Math.min(255, (q / all - .22) / .56 * 235)));
}
const MR = new Uint16Array(256), MG = new Uint16Array(256), MB = new Uint16Array(256), AR = new Uint16Array(256), AG = new Uint16Array(256), AB = new Uint16Array(256), GL = new Uint16Array(256);
function haze(m) {
  const N = clouds(), sx = Math.round(m.x || 0), sy = Math.round(m.y || 0); for (let i = 0; i < 256; i++) { const d = i * 4, f = m.most * (1 - Math.exp(-Math.max(0, d - m.near) / m.far)), lit = 1 + (m.flash || 0) * 2.1 / (1 + (d / 150) ** 2); MR[i] = Math.min(700, m.dim[0] * lit * (1 - f) * 256); MG[i] = Math.min(700, m.dim[1] * lit * (1 - f) * 256); MB[i] = Math.min(700, m.dim[2] * lit * (1 - f) * 256); AR[i] = m.c[0] * f * 2; AG[i] = m.c[1] * f * 2; AB[i] = m.c[2] * f * 2; GL[i] = 256 * (1 - f * .55); }
  for (let y = 0; y < h; y++) {
    const under = y + .5 >= hor, rd = (under ? eye.h : WALL - eye.h) * F / (under ? y + .5 - hor : hor - y - .5), ri = Math.min(255, rd >> 2), row = ((y + sy >> 1) & 127) << 7; let o = y * w;
    for (let c = 0; c < w; c++, o++) {
      const z = zz[o], i = z < 1e8 ? (z > 1020 ? 255 : z >> 2) : y >= hi[c] && y < lo[c] ? (zb[c] > 1020 ? 255 : zb[c] >> 2) : ri, p = out[o], q = N[row + ((c + sx >> 1) & 127)]; let r = p & 255, g = p >>> 8 & 255, b = p >>> 16 & 255;
      if (lum[o]) { const k = GL[i]; r = r * k >> 8; g = g * k >> 8; b = b * k >> 8; } else { r = (r * MR[i] >> 8) + (AR[i] * q >> 8); g = (g * MG[i] >> 8) + (AG[i] * q >> 8); b = (b * MB[i] >> 8) + (AB[i] * q >> 8); } out[o] = FULL | (b > 255 ? 255 : b) << 16 | (g > 255 ? 255 : g) << 8 | (r > 255 ? 255 : r);
    }
  }
}
function draw(cv, cx, e, list, band) {   // e.fine: more detail; e.wide: how many pixels across, instead; e.rich: see ready(); e.mist: see haze()
  ready(e.rich); eye = e; ca = Math.cos(e.a); sa = Math.sin(e.a); const wide = cv.width > cv.height, target = Number.isFinite(e.wide) && e.wide > 0 ? e.wide : e.fine ? (wide ? 600 : 300) : wide ? 430 : 250;
  // Integer divisors made two different detail levels cost exactly the same on some phones.
  const limit = 480000, cw = Math.max(1, cv.width), ch = Math.max(1, cv.height), scale = Math.min(1, target / cw, Math.sqrt(limit / (cw * ch)), 4096 / Math.max(cw, ch));
  const nw = Math.max(1, Math.floor(cw * scale)), nh = Math.max(1, Math.min(Math.floor(ch * scale), Math.floor(limit / nw)));
  K = cw / nw; KY = ch / nh;
  if (nw !== w || nh !== h) { w = buf.width = nw; h = buf.height = nh; img = bx.createImageData(w, h); out = new Uint32Array(img.data.buffer); zz = new Float32Array(w * h); lum = new Uint8Array(w * h); hit = new Uint16Array(w * h); zb = new Float32Array(w); hi = new Int32Array(w); lo = new Int32Array(w); }
  F = w / 2 / (wide ? .74 : .6); hor = h * (e.hor ?? .46); walls(band); planes(); zz.fill(1e9); if (e.mist) lum.fill(0); if (e.rich) shadows(list); blocks(list); stand(list); if (e.mist) haze(e.mist); bx.putImageData(img, 0, 0);
  for (const s of list) if (s.paint && !s.full && (s.x - eye.x) * ca + (s.y - eye.y) * sa > 9) { bx.save(); bx.scale(1 / K, 1 / KY); s.paint(bx); bx.restore(); }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.drawImage(buf, 0, 0, cv.width, cv.height);
  for (const s of list) if (s.paint && s.full && (s.x - eye.x) * ca + (s.y - eye.y) * sa > 9) { cx.save(); s.paint(cx); cx.restore(); }
}
// where a point of the place lands on the screen; null when it is behind, outside or hidden by a wall
function at(x, y, up = 0) { const dx = x - eye.x, dy = y - eye.y, d = dx * ca + dy * sa; if (d < 9) return null; const k = F / d, sx = w / 2 + (dy * ca - dx * sa) * k, c = Math.floor(sx); return c < 0 || c >= w || zb[c] < d - 5 ? null : { x: sx * K, y: (hor + (eye.h - up) * k) * KY, k: k * K, d }; }
// what is under a tap: someone or something, or else that place on the floor
function pick(px, py, pad = 0) {
  if (!eye || !hit) return {};
  const c = Math.max(0, Math.min(w - 1, Math.floor(px / K))), row = Math.max(0, Math.min(h - 1, Math.floor(py / KY))), i = row * w + c;
  if (hit[i]) return hits[hit[i] - 1];
  // A finger may miss a contour slightly. Never reach through a solid surface at the point of contact.
  if (pad > 0 && zz[i] >= 1e8) {
    let best = 0, dist = pad * pad;
    const rx = Math.min(2, Math.ceil(pad / K)), ry = Math.min(2, Math.ceil(pad / KY));
    for (let y = Math.max(0, row - ry); y <= Math.min(h - 1, row + ry); y++) for (let x = Math.max(0, c - rx); x <= Math.min(w - 1, c + rx); x++) {
      const n = hit[y * w + x]; if (!n) continue; const d = ((x + .5) * K - px) ** 2 + ((y + .5) * KY - py) ** 2;
      if (d <= dist) { dist = d; best = n; }
    }
    if (best) return hits[best - 1];
  }
  const y = py / KY - hor, k = (px / K - w / 2) / F, d = Math.max(4, y > 1 ? Math.min(eye.h * F / y, zb[c] - 12) : zb[c] - 12);
  return { x: eye.x + d * (ca - sa * k), y: eye.y + d * (sa + ca * k) };
}
return { draw, at, pick };
}
window.FP = { ...make(window.World), make, solid, chair, table, slab, box };
})();
