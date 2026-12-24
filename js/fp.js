// First person: the same station seen from the character's eyes. The walls come from the floor plan; the floor and the
// back walls are cut from the drawn map itself, already lit; people, pets and furniture are the same sprites standing up.
(() => {
const { T, W, H, PW, PH, isFloor, face } = World, WALL = 48, BAND = 3 * T;
const buf = document.createElement('canvas'), bx = buf.getContext('2d');
let w = 0, h = 0, K = 1, F = 1, hor = 0, ca = 1, sa = 0, eye = null;   // buffer size, screen pixels per buffer pixel, focal length, horizon, view direction
let img = null, out = null, zb = null, hi = null, lo = null, hits = [];   // pixels; per column: depth of the wall and its first and last row
let ground = null, lamp = null, LW = 0, LH = 0, tex = [], kind = null;
const shades = new WeakMap();   // sprite -> its darker, tinted copies

function ready() {
  if (ground) return; const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(World.base, 0, 0); g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.drawImage(World.light, 0, 0, PW, PH); ground = new Uint32Array(g.getImageData(0, 0, PW, PH).data.buffer);
  LW = World.light.width; LH = World.light.height; lamp = World.light.getContext('2d').getImageData(0, 0, LW, LH).data;
  kind = new Uint8Array(W * H); World.ROOMS.forEach((r, i) => { tex[i + 1] = side(r.id); for (let y = r.y; y < r.y + r.h; y++) kind.fill(i + 1, y * W + r.x, y * W + r.x + r.w); }); tex[0] = side('');
}
const side = id => new Uint32Array(World.wallArt(id).getContext('2d').getImageData(0, 0, 144, WALL).data.buffer);
const lit = (x, y) => (Math.max(0, Math.min(LH - 1, y >> 2)) * LW + Math.max(0, Math.min(LW - 1, x >> 2))) * 4;   // index of that place in the light map
const fog = d => 1 / (1 + (d / 620) ** 2);
const fade = (p, f) => 0xff000000 | (((p & 0xff00ff) * f >>> 8) & 0xff00ff) | (((p >>> 8 & 255) * f >>> 8) << 8);   // f: 0 to 256
const tint = (p, r, g, b) => 0xff000000 | (((p >>> 16 & 255) * b >>> 8) << 16) | (((p >>> 8 & 255) * g >>> 8) << 8) | ((p & 255) * r >>> 8);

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
      for (let y = y0; y < y1; y++, v += st, o += w) out[o] = fade(src[(row + Math.min(47, v | 0)) * PW + col], f);
    } else {
      const t = tex[kind[Math.max(0, Math.min(W * H - 1, (flat ? my - gy : my) * W + (flat ? mx : mx - gx)))]] || tex[0], col = Math.abs((flat ? hx : hy) | 0) % 144, i = lit(hx - rx * 9, hy - ry * 9), f = fog(d) * (flat ? .82 : .95), r = lamp[i] * f, g = lamp[i + 1] * f, q = lamp[i + 2] * f;
      for (let y = y0; y < y1; y++, v += st, o += w) out[o] = tint(t[Math.min(47, v | 0) * 144 + col], r, g, q);
    }
  }
}
function planes() {
  const k0 = (.5 - w / 2) / F;
  for (let y = 0; y < h; y++) {
    const under = y >= hor, d = (under ? eye.h : WALL - eye.h) * F / (under ? y + .5 - hor : hor - y - .5); if (d > 1600) continue;
    let x = eye.x + d * (ca - sa * k0), z = eye.y + d * (sa + ca * k0); const dx = -sa * d / F, dz = ca * d / F, f = fog(d), f8 = f * 256 | 0; let o = y * w;
    if (under) for (let c = 0; c < w; c++, o++, x += dx, z += dz) { if (y >= lo[c]) out[o] = fade(ground[(z | 0) * PW + (x | 0)], f8); }
    else for (let c = 0; c < w; c++, o++, x += dx, z += dz) { if (y >= hi[c]) continue; const a = x & 63, b = z & 63, n = (a < 2 || b < 2 ? 13 : a < 4 || b < 4 ? 46 : 31) * f, i = lit(x, z); out[o] = 0xff000000 | Math.min(255, lamp[i + 2] * n / 190) << 16 | Math.min(255, lamp[i + 1] * n / 190) << 8 | Math.min(255, lamp[i] * n / 190); }
  }
}
function shaded(c, x, y, d) {
  const i = lit(x, y - 8), f = fog(d) / 32, r = lamp[i] * f | 0, g = lamp[i + 1] * f | 0, b = lamp[i + 2] * f | 0, key = r << 6 | g << 3 | b; let m = shades.get(c); if (!m) shades.set(c, m = new Map()); let o = m.get(key); if (o) return o;
  o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const q = o.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = `rgb(${r * 32 + 28},${g * 32 + 28},${b * 32 + 28})`; q.fillRect(0, 0, o.width, o.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(c, 0, 0);
  m.set(key, o); return o;
}
// list: {c: canvas or f(view angle), x, y: where it stands, tall: height in world pixels, box: how deep it is (a sofa is
// narrower from the side), wide: its width when it is not the one of the drawing, lift: height above the floor, glow: gives its own light, foot: empty rows under the feet, near: bias for things that touch, id}. Or {paint: f(context), x, y}: something drawn at that depth, with the coordinates that at() gives
function stand(list) {
  const L = []; hits = []; bx.imageSmoothingEnabled = false;
  for (const s of list) {
    const dx = s.x - eye.x, dy = s.y - eye.y, d = dx * ca + dy * sa; if (d < 9 || d > 1300) continue; if (s.paint) { L.push({ s, d }); continue; } const c = typeof s.c === 'function' ? s.c(Math.atan2(dy, dx)) : s.c; if (!c) continue;
    const k = F / d, n = Math.hypot(dx, dy), sw = (s.box ? c.width * Math.abs(dy) / n + Math.min(c.width, s.box) * Math.abs(dx) / n : s.wide || c.width) * k, sh = (s.tall || c.height) * k, X = w / 2 + (dy * ca - dx * sa) * k - sw / 2;
    if (X < w && X + sw > 0) L.push({ s, c, d: d - (typeof s.near === 'function' ? s.near(Math.atan2(dy, dx)) : s.near || 0), X, Y: hor + (eye.h - (s.lift || 0) + (s.foot || 0)) * k - sh, sw, sh });
  }
  L.sort((a, b) => b.d - a.d);
  for (const q of L) {
    if (q.s.paint) { bx.save(); bx.scale(1 / K, 1 / K); q.s.paint(bx); bx.restore(); continue; }
    const x0 = Math.max(0, Math.round(q.X)), x1 = Math.min(w, Math.round(q.X + q.sw)), art = q.s.glow ? q.c : shaded(q.c, q.s.x, q.s.y, q.d), cw = q.c.width; let from = -1, a = w, b = -1;
    for (let x = x0; x <= x1; x++) {
      const seen = x < x1 && zb[x] > q.d - 3; if (seen && from < 0) from = x; if (seen || from < 0) continue;
      const u = Math.max(0, (from - q.X) / q.sw * cw), v = Math.min(cw - u, (x - from) / q.sw * cw); if (v > 0) bx.drawImage(art, u, 0, v, q.c.height, from, Math.round(q.Y), x - from, Math.max(1, Math.round(q.sh))); a = Math.min(a, from); b = x; from = -1;
    }
    if (b >= 0 && (q.s.id || q.s.item)) hits.unshift({ id: q.s.id, item: q.s.item, x0: a * K, x1: b * K, y0: q.Y * K, y1: (q.Y + q.sh) * K });   // nearest first
  }
}
function draw(cv, cx, e, list, band) {
  ready(); eye = e; ca = Math.cos(e.a); sa = Math.sin(e.a); const wide = cv.width > cv.height; K = Math.max(1, Math.round(cv.width / (wide ? 430 : 250))); const nw = Math.ceil(cv.width / K), nh = Math.ceil(cv.height / K);
  if (nw !== w || nh !== h) { w = buf.width = nw; h = buf.height = nh; img = bx.createImageData(w, h); out = new Uint32Array(img.data.buffer); zb = new Float32Array(w); hi = new Int32Array(w); lo = new Int32Array(w); }
  F = w / 2 / (wide ? .74 : .6); hor = Math.round(h * (e.hor || .46)); walls(band); planes(); bx.putImageData(img, 0, 0); stand(list);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.drawImage(buf, 0, 0, w * K, h * K);
}
// where a point of the station lands on the screen; null when it is behind, outside or hidden by a wall
function at(x, y, up = 0) { const dx = x - eye.x, dy = y - eye.y, d = dx * ca + dy * sa; if (d < 9) return null; const k = F / d, sx = w / 2 + (dy * ca - dx * sa) * k, c = Math.floor(sx); return c < 0 || c >= w || zb[c] < d - 5 ? null : { x: sx * K, y: (hor + (eye.h - up) * k) * K, k: k * K, d }; }
// what is under a tap: someone or something, or else that place on the floor
function pick(px, py) {
  const q = hits.find(o => px >= o.x0 - 3 * K && px <= o.x1 + 3 * K && py >= o.y0 && py <= o.y1); if (q) return q;
  const c = Math.max(0, Math.min(w - 1, px / K | 0)), y = py / K - hor, k = (c + .5 - w / 2) / F, d = Math.max(4, y > 1 ? Math.min(eye.h * F / y, zb[c] - 12) : zb[c] - 12); return { x: eye.x + d * (ca - sa * k), y: eye.y + d * (sa + ca * k) };
}
window.FP = { draw, at, pick };
})();
