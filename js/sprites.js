// Characters: original pixel art drawn in code from a "look" (see look.json). One canvas per look + pose, cached.
(() => {
const SW = 24, SH = 38, FOOT = 36, BODY = 8;   // sprite size; FOOT = the row where the shoes touch the floor
let CAT = null;                      // look.json
const cache = new Map();

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const shade = (c, k) => '#' + hex(c).map(v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, '0')).join('');
const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
const okHex = c => /^#[0-9a-f]{6}$/i.test(c || '');

// "32514072" -> {skin:'#..', hairStyle:2, ...}; null when the code does not fit the catalogue
function decode(code) {
  if (!CAT || !/^[0-9a-z]+$/.test(code || '') || code.length < BODY || code.length > CAT.fields.length) return null;   // looks saved before pets existed have fewer digits
  const out = {};
  for (let i = 0; i < CAT.fields.length; i++) {
    const f = CAT.fields[i], n = parseInt(code[i] || '0', 36), o = f.o[n];
    if (!o) return null;
    out[f.k] = o.c || n;
  }
  return out;
}
const encode = idx => idx.map(n => n.toString(36)).join(''), full = code => code.padEnd(CAT.fields.length, '0');

function nearest(field, c) {
  const a = hex(c); let best = 0, bd = 1e9;
  CAT.fields.find(f => f.k === field).o.forEach((o, i) => { const b = hex(o.c), d = a.reduce((s, v, j) => s + (v - b[j]) ** 2, 0); if (d < bd) { bd = d; best = i; } });
  return best;
}
// a player who never chose a look keeps the colours the engine gave them, with a haircut and clothes fixed by their id
function defaultCode(p) {
  const h = hash(p.id || 'visita');
  return encode([nearest('skin', okHex(p.skin) ? p.skin : '#d09a6a'), h % 5, nearest('hair', okHex(p.hair) ? p.hair : '#2f1f15'),
    (h >>> 3) % 5, nearest('color', okHex(p.shirt) ? p.shirt : '#70767e'), (h >>> 6) % 4, 0, (h >>> 9) % 3 === 0 ? 1 : 0]);
}
const codeOf = p => decode(p.look) ? p.look : defaultCode(p);

function paint(L, dir, fr, pose, crown) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const sit = pose === 'sit', bob = !sit && (fr === 1 || fr === 3) ? -1 : 0, Y = bob + (sit ? 3 : 0);
  const up = dir === 'u', side = dir === 's', S = L.skin, Sd = shade(S, -.22), Sl = shade(S, .16), H = L.hair, Hd = shade(H, -.3), Hl = shade(H, .2);
  let C = L.color; const O = L.outfit; if (O === 5) C = '#dcdfe0'; if (O === 3) C = shade(L.color, -.45); if (O === 7) C = '#cfd3d6'; if (O === 8) C = '#9aa5ad';
  const Cd = shade(C, -.26), Cl = shade(C, .2), A = L.color, P = O === 4 ? shade(L.color, -.1) : O === 7 ? '#b9bec2' : O === 8 ? '#7d8890' : L.pants, Pd = shade(P, -.28), shoe = O === 7 ? '#8d9398' : O === 8 ? '#5b656d' : '#17181b', bot = O === 8, alien = L.face === 6;
  // legs
  if (sit) { r(7, 27, 10, 4, P); r(7, 30, 10, 1, Pd); r(7, 31, 4, 3, Pd); r(13, 31, 4, 3, Pd); r(7, 34, 4, 2, shoe); r(13, 34, 4, 2, shoe); }
  else if (side) {
    const a = fr === 1 ? 3 : fr === 3 ? -3 : 0;
    r(10 - a, 26, 4, 8, Pd); r(10 - a, 34, 5, 2, shoe); r(10 + a, 26, 4, 8, P); r(10 + a, 34, 5, 2, shoe); r(9, 25, 6, 3, P);
  } else {
    const a = fr === 1 ? 2 : 0, b = fr === 3 ? 2 : 0;
    r(7, 26, 4, 8 - a, P); r(13, 26, 4, 8 - b, P); r(10, 26, 1, 8 - a, Pd); r(13, 26, 1, 8 - b, Pd); r(7, 26, 10, 1, Pd);
    r(7, 34 - a, 4, 2, shoe); r(13, 34 - b, 4, 2, shoe);
  }
  // torso and arms
  const T = 15 + Y, sw = fr === 1 ? 1 : fr === 3 ? -1 : 0;
  if (side) {
    r(8, T, 8, 11, C); r(8, T, 2, 11, Cd); r(14, T, 2, 10, Cl); r(8, T + 10, 8, 1, Cd);
    if (O === 5) r(8, T + 10, 8, 4, Cd);
    const ax = 10 + sw * 2; r(ax, T + 1, 4, 8, Cd); r(ax + 1, T + 1, 2, 7, C); r(ax + 1, T + 8, 3, 3, S);
    if (O === 2) r(6, T - 1, 4, 4, Cd); if (O === 6) { r(8, T + 1, 7, 8, '#30353b'); r(ax + 1, T + 1, 2, 7, A); r(9, T + 6, 4, 2, '#4a5058'); }
    if (O === 7) { r(4, T, 4, 10, '#8d9398'); r(4, T, 4, 1, '#e9ecee'); r(14, T + 3, 2, 3, A); }
    if (O === 3) r(15, T, 1, 5, '#e8e4da');
  } else {
    r(6, T, 12, 11, C); r(6, T, 12, 1, Cl); r(6, T + 10, 12, 1, Cd); r(16, T + 1, 2, 9, Cd);
    r(3, T + 1, 3, 8 + (sit ? 0 : sw), C); r(18, T + 1, 3, 8 - (sit ? 0 : sw), Cd); r(3, T + 1, 1, 7, Cl);
    r(3, T + 9 + (sit ? -2 : sw), 3, 2, S); r(18, T + 9 - (sit ? 2 : sw), 3, 2, Sd);
    if (!up) {
      if (O === 0) { r(10, T, 4, 1, Sd); r(9, T + 4, 6, 1, Cl); }
      if (O === 1) { r(11, T, 2, 11, '#e4dfd2'); r(9, T, 2, 6, Cl); r(13, T, 2, 6, Cd); r(8, T + 7, 2, 1, Cd); r(14, T + 7, 2, 1, shade(C, -.4)); }
      if (O === 2) { r(8, T - 1, 8, 2, Cd); r(9, T + 6, 6, 3, Cd); r(10, T + 1, 1, 4, '#e9e4d6'); r(13, T + 1, 1, 4, '#e9e4d6'); }
      if (O === 3) { r(10, T, 4, 7, '#ece8de'); r(11, T + 1, 2, 6, A); r(9, T, 1, 7, Cl); r(14, T, 1, 7, Cd); }
      if (O === 4) { r(6, T, 12, 4, '#d9d4c6'); r(3, T + 1, 3, 7, '#d9d4c6'); r(18, T + 1, 3, 7, '#b8b3a5'); r(8, T, 2, 5, C); r(14, T, 2, 5, C); r(8, T + 4, 8, 7, C); r(10, T + 5, 4, 3, Cd); }
      if (O === 5) { r(6, T + 10, 12, 4, C); r(11, T, 2, 14, '#aeb3b5'); r(10, T, 4, 4, A); r(14, T + 5, 3, 3, Cd); }
      if (O === 6) { r(6, T, 12, 10, '#30353b'); r(8, T, 2, 9, '#4a5058'); r(14, T, 2, 9, '#4a5058'); r(7, T + 5, 4, 3, '#4a5058'); r(13, T + 5, 4, 3, '#4a5058'); r(11, T, 2, 4, A); r(3, T + 1, 3, 8, A); r(18, T + 1, 3, 8, shade(A, -.25)); }
      if (O === 7) { r(6, T + 4, 12, 1, '#8d9398'); r(8, T + 5, 8, 4, '#3a4046'); r(9, T + 6, 2, 1, A); r(12, T + 6, 3, 1, '#7bc88a'); r(3, T + 3, 3, 2, A); r(18, T + 3, 3, 2, A); }
    } else {
      if (O === 2) { r(8, T, 8, 5, Cd); r(9, T + 1, 6, 3, C); }
      if (O === 4) { r(6, T, 12, 4, '#d9d4c6'); r(8, T, 2, 6, C); r(14, T, 2, 6, C); }
      if (O === 5) { r(6, T + 10, 12, 4, C); r(11, T + 6, 1, 8, Cd); }
      if (O === 6) { r(6, T, 12, 10, '#30353b'); r(7, T + 2, 10, 5, '#4a5058'); r(9, T + 3, 6, 1, A); }
      if (O === 7) { r(6, T, 12, 10, '#8d9398'); r(7, T + 1, 10, 7, '#aab0b5'); r(8, T + 2, 3, 4, '#5b6268'); r(13, T + 2, 3, 4, A); }
      if (O === 3) r(11, T + 5, 1, 6, Cd);
    }
  }
  if (bot) { if (side) { r(14, T + 3, 2, 3, '#ff4438'); r(8, T + 7, 8, 1, '#4b555c'); } else if (!up) { r(10, T + 2, 4, 5, '#2b3236'); r(11, T + 3, 2, 3, '#ff4438'); r(7, T + 8, 10, 1, '#4b555c'); r(7, T + 1, 2, 5, '#c3ccd2'); } else { r(11, T, 2, 10, '#4b555c'); r(8, T + 3, 2, 4, '#a32a24'); r(14, T + 3, 2, 4, '#a32a24'); } if (!side) { r(3, T + 8, 3, 3, '#7d8890'); r(18, T + 8, 3, 3, '#5b656d'); } }   // Ultron's suit
  // head
  const h = 3 + Y; r(9, h + 10, 6, 3, Sd);
  r(6, h, 12, 11, S); r(7, h - 1, 10, 1, S); r(16, h, 2, 11, Sd); r(7, h + 11, 10, 1, Sd);
  const eye = '#16120f';
  if (!up && !side) { r(8, h + 5, 2, 3, eye); r(14, h + 5, 2, 3, eye); r(8, h + 5, 1, 1, '#f4efe4'); r(14, h + 5, 1, 1, '#f4efe4'); r(11, h + 7, 2, 1, Sd); r(10, h + 9, 4, 1, shade(S, -.4)); r(7, h + 8, 2, 1, Sl); r(5, h + 5, 1, 3, Sd); r(18, h + 5, 1, 3, Sd); }
  if (side) { r(14, h + 5, 2, 3, eye); r(15, h + 5, 1, 1, '#f4efe4'); r(18, h + 6, 1, 2, S); r(15, h + 9, 3, 1, shade(S, -.4)); r(9, h + 5, 2, 3, Sd); }
  const F = L.face;
  if (!up && (F === 3 || F === 5)) { side ? r(11, h + 8, 7, 4, H) : (r(6, h + 8, 12, 4, H), r(10, h + 9, 4, 1, shade(S, -.4)), r(9, h + 8, 6, 1, S)); }
  if (!up && F === 4) side ? r(14, h + 8, 4, 1, H) : r(9, h + 8, 6, 1, H);
  if (!up && (F === 1 || F === 5)) { if (side) { r(13, h + 4, 4, 1, '#0d0f12'); r(13, h + 8, 4, 1, '#0d0f12'); r(12, h + 5, 1, 3, '#0d0f12'); r(8, h + 5, 4, 1, '#0d0f12'); } else { for (const x of [7, 13]) { r(x, h + 4, 4, 1, '#0d0f12'); r(x, h + 8, 4, 1, '#0d0f12'); r(x, h + 5, 1, 3, '#0d0f12'); r(x + 3, h + 5, 1, 3, '#0d0f12'); } r(11, h + 5, 2, 1, '#0d0f12'); } }
  if (!up && F === 2) { side ? r(12, h + 4, 6, 4, '#0d0f12') : (r(6, h + 4, 12, 1, '#0d0f12'), r(7, h + 5, 4, 3, '#0d0f12'), r(13, h + 5, 4, 3, '#0d0f12'), r(8, h + 5, 1, 1, '#5d6b78'), r(14, h + 5, 1, 1, '#5d6b78')); }
  // hair
  const st = L.hairStyle, cap = n => { r(6, h - 2, 12, n + 2, H); r(7, h - 3, 10, 1, H); r(7, h - 2, 6, 1, Hl); r(16, h - 1, 2, n + 1, Hd); };
  if (st !== 9 && !bot && !alien) {
    if (st === 8) { r(6, h - 1, 12, 3, H); g.globalAlpha = .5; r(6, h + 2, 1, 3, H); r(17, h + 2, 1, 3, H); g.globalAlpha = 1; if (up) r(6, h - 1, 12, 8, H); }
    else if (st === 7) { r(10, h - 6, 4, 6, H); r(10, h - 6, 1, 6, Hl); if (up) r(10, h, 4, 9, H); }
    else {
      cap(up ? 9 : 2);
      if (!up && !side) { r(5, h, 2, 5, H); r(17, h, 2, 5, Hd); }
      if (side) { r(6, h - 2, 5, 9, H); r(6, h - 1, 2, 8, Hd); }
      if (st === 0 && !up) r(8, h + 2, side ? 9 : 3, 1, H);
      if (st === 1 && !up) { r(side ? 10 : 6, h + 2, 8, 2, H); r(side ? 10 : 6, h + 2, 5, 1, Hl); }
      if (st === 2) for (const [x, y] of [[5, 0], [6, -3], [9, -4], [12, -4], [15, -3], [17, 0], [5, 4], [17, 4]]) { r(x, h + y, 3, 3, H); r(x, h + y, 1, 1, Hl); }
      if (st === 3) { r(4, h - 4, 16, 6, H); r(6, h - 6, 12, 3, H); r(3, h - 2, 3, 9, H); r(18, h - 2, 3, 9, Hd); r(7, h - 5, 5, 1, Hl); if (up) r(4, h, 16, 10, H); if (side) r(4, h - 2, 7, 11, H); }
      if (st === 4) { if (up) { r(5, h, 14, 17, H); r(7, h + 3, 1, 13, Hl); r(16, h, 3, 17, Hd); } else if (side) { r(5, h - 1, 5, 18, H); r(5, h, 1, 16, Hd); } else { r(4, h, 3, 15, H); r(17, h, 3, 15, Hd); } }
      if (st === 5) { if (up) { r(10, h + 6, 4, 12, H); r(10, h + 6, 4, 1, A); r(10, h + 8, 1, 9, Hl); } else if (side) { r(3, h + 2, 4, 4, H); r(2, h + 5, 3, 9, H); r(5, h + 3, 1, 2, A); } else r(17, h + 7, 3, 6, Hd); }
      if (st === 6) { r(9, h - 7, 6, 5, H); r(10, h - 7, 3, 1, Hl); r(9, h - 3, 6, 1, Hd); }
    }
  }
  if (bot) { r(6, h - 1, 12, 13, '#aab4bc'); r(7, h - 2, 10, 1, '#d5dde2'); r(16, h, 2, 12, '#6b757d'); r(6, h - 1, 1, 12, '#d5dde2'); if (up) { r(11, h - 1, 2, 12, '#6b757d'); r(8, h + 8, 8, 1, '#15181b'); } else if (side) { r(12, h + 4, 6, 3, '#15181b'); r(14, h + 4, 4, 2, '#ff4438'); r(13, h + 9, 5, 1, '#15181b'); r(8, h + 4, 3, 4, '#6b757d'); } else { r(7, h + 4, 10, 3, '#15181b'); r(8, h + 4, 3, 2, '#ff4438'); r(13, h + 4, 3, 2, '#ff4438'); r(11, h - 1, 2, 5, '#d5dde2'); r(8, h + 9, 8, 1, '#15181b'); for (const x of [9, 12, 14]) r(x, h + 8, 1, 3, '#15181b'); } }
  if (alien) { const M = '#86b868', m = shade(M, -.3), l = shade(M, .28); r(5, h - 2, 14, 9, M); r(6, h - 3, 12, 1, l); r(6, h + 7, 12, 2, M); r(8, h + 9, 8, 2, M); r(9, h + 11, 6, 1, m); r(17, h - 1, 2, 9, m); r(7, h - 2, 5, 1, l); if (up) { r(11, h - 2, 1, 12, m); for (const y of [0, 3, 6]) r(10, h + y, 3, 1, shade(M, -.5)); } else if (side) { r(12, h + 2, 6, 5, '#050806'); r(13, h + 7, 3, 1, '#050806'); r(15, h + 3, 2, 1, '#e8fff0'); } else { for (const x of [6, 13]) { r(x, h + 2, 5, 4, '#050806'); r(x === 6 ? 7 : 13, h + 6, 4, 1, '#050806'); r(x + 1, h + 3, 2, 1, '#e8fff0'); } r(11, h + 8, 1, 1, m); r(12, h + 8, 1, 1, m); r(10, h + 10, 4, 1, shade(M, -.5)); } }
  // headwear
  const K = L.hat;
  if (K === 1) { r(6, h - 3, 12, 5, A); r(7, h - 4, 10, 1, shade(A, .2)); r(16, h - 3, 2, 5, shade(A, -.3)); if (!up) side ? r(16, h + 1, 6, 2, shade(A, -.3)) : r(6, h + 2, 12, 2, shade(A, -.35)); else r(9, h + 1, 6, 1, shade(A, -.3)); }
  if (K === 2) { r(6, h - 4, 12, 6, A); r(5, h, 14, 3, shade(A, -.25)); for (let x = 6; x < 18; x += 2) r(x, h, 1, 3, shade(A, .1)); r(10, h - 7, 4, 3, '#ece8de'); }
  if (K === 3) { r(7, h - 5, 10, 4, '#e6d9b8'); r(2, h - 1, 20, 2, '#e6d9b8'); r(3, h + 1, 18, 1, '#6b5a3c'); r(7, h - 2, 10, 1, '#1d1712'); for (let x = 3; x < 21; x += 3) r(x, h - 1, 1, 1, '#1d1712'); r(8, h - 5, 3, 1, '#fff4d8'); }
  if (K === 4) { r(6, h - 4, 12, 2, '#25282d'); r(side ? 8 : 4, h + 3, side ? 4 : 3, 5, '#25282d'); r(side ? 9 : 4, h + 4, side ? 2 : 1, 3, A); if (!side) { r(17, h + 3, 3, 5, '#25282d'); r(19, h + 4, 1, 3, A); r(5, h - 2, 1, 5, '#25282d'); r(18, h - 2, 1, 5, '#25282d'); } }
  if (K === 5) { r(6, h - 5, 12, 6, '#e2b32c'); r(4, h, side ? 17 : 16, 2, '#b98b17'); r(10, h - 6, 4, 6, '#f4d264'); }
  if (K === 6 && !up) { side ? r(11, h + 4, 8, 4, A) : r(5, h + 4, 14, 4, A); r(side ? 12 : 6, h + 4, side ? 6 : 11, 1, shade(A, .55)); }
  if (crown) {   // keep a row for the outline, even on the high step; portraits and capsules use the same crop
    const y = h - 1; r(6, y + 2, 12, 3, '#ffcf3f'); for (const x of [6, 11, 16]) r(x, y, 2, 3, '#ffcf3f');
    r(6, y + 4, 12, 1, '#b87d12'); r(11, y + 2, 2, 2, '#c8413b'); r(6, y, 1, 4, '#fff0a8'); r(11, y, 2, 1, '#fff0a8');
  }
  return outline(c);
}
// a one-pixel dark contour keeps characters readable on the dark floor
function outline(c, col = [9, 8, 8]) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), a = im.data, src = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) src[i] = a[i * 4 + 3] > 90 ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (src[i]) continue;
    if ((x && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y && src[i - w]) || (y < h - 1 && src[i + w])) { a[i * 4] = col[0]; a[i * 4 + 1] = col[1]; a[i * 4 + 2] = col[2]; a[i * 4 + 3] = 255; } }
  g.putImageData(im, 0, 0); return c;
}
function sprite(code, dir, fr, pose, crown) {
  code = code.slice(0, BODY); const flip = dir === 'l', d = flip ? 's' : dir === 'r' ? 's' : dir, key = [code, dir, fr, pose, crown ? 1 : 0].join();
  let c = cache.get(key); if (c) return c;
  c = paint(decode(code) || decode('2010a000'), d, fr, pose, crown);
  if (flip) { const f = document.createElement('canvas'); f.width = SW; f.height = SH; const g = f.getContext('2d'); g.translate(SW, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); c = f; }
  if (cache.size > 900) cache.clear();
  cache.set(key, c); return c;
}
function juez(t) {
  const k = 'juez' + (Math.floor(t / 900) % 4 === 3 ? 1 : 0); if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = 30; c.height = 38; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  r(6, 15, 18, 21, '#23262e'); r(4, 17, 4, 14, '#1b1e25'); r(22, 17, 4, 14, '#171a20'); r(12, 15, 6, 9, '#e9e5da'); r(13, 17, 4, 1, '#b9b3a4'); r(6, 15, 2, 20, '#343944'); r(9, 3, 12, 12, '#c9a27a'); r(19, 3, 2, 12, '#a47f5b');
  r(7, 1, 16, 4, '#e4e1d8'); r(6, 3, 3, 13, '#e4e1d8'); r(21, 3, 3, 13, '#c5c1b5'); for (let y = 5; y < 16; y += 3) { r(6, y, 3, 1, '#b1ad9f'); r(21, y, 3, 1, '#a29e90'); }
  r(11, 8, 2, k.endsWith('1') ? 1 : 2, '#16120f'); r(17, 8, 2, k.endsWith('1') ? 1 : 2, '#16120f'); r(10, 7, 4, 1, '#d8d4c8'); r(16, 7, 4, 1, '#d8d4c8'); r(13, 12, 4, 1, '#7d5a3c'); r(24, 24, 5, 4, '#7a5430'); r(26, 27, 1, 6, '#5a3c20');
  outline(c); cache.set(k, c); return c;
}
// Mao Merin, who keeps the archive: a white sailor with a round head and the tide in its visor. It floats, and has no square edge nor antenna, so nobody takes it for one of the bots
function mao(t) {
  const f = Math.floor(t / 260) % 4, shut = !!t && t % 5200 < 140, k = 'mao' + f + (shut ? 1 : 0); if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = 28; c.height = 38; const g = c.getContext('2d'), b = [0, -1, -2, -1][f], r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y + b, w, h); };
  const W = '#eef1ec', L = '#ffffff', M = '#c9d0d2', S = '#98a3aa', N = '#26345c', SEA = '#2fd6dc', FOAM = '#c4fbfa', INK = '#0b1220';
  r(8, 3, 12, 1, L); r(6, 4, 16, 3, W); r(18, 4, 4, 3, M); r(7, 7, 14, 2, N); r(12, 5, 4, 3, SEA); r(13, 5, 1, 1, FOAM); r(6, 9, 16, 1, INK);   // the cap
  r(6, 10, 16, 1, W); r(5, 11, 18, 8, W); r(6, 19, 16, 1, M); r(8, 20, 12, 1, S); r(5, 11, 1, 7, L); r(21, 11, 2, 8, M);   // the head
  r(3, 13, 2, 4, SEA); r(23, 13, 2, 4, '#1c9aa3'); r(8, 11, 12, 8, INK); r(7, 12, 14, 6, INK);
  for (const x of [10, 16]) shut ? r(x, 14, 2, 1, FOAM) : (r(x, 12, 2, 3, FOAM), r(x, 12, 1, 1, L));
  for (let x = 7; x < 21; x++) { const top = 16 + [0, 0, 1, 1][(x + f) % 4]; r(x, top, 1, (x === 7 || x === 20 ? 18 : 19) - top, SEA); if (top === 16) r(x, top, 1, 1, FOAM); }   // the tide
  r(9, 21, 10, 2, SEA); r(9, 21, 10, 1, FOAM); r(12, 23, 4, 2, SEA); r(13, 25, 2, 2, '#1c9aa3');   // the scarf
  for (const [x, y, w] of [[7, 23, 14], [8, 27, 12], [10, 30, 8]]) { const h = y === 23 ? 4 : y === 27 ? 3 : 2; r(x, y, w, h, W); r(x, y, 1, h, L); r(x + w - 3, y, 3, h, M); }
  r(12, 23, 4, 2, SEA); r(13, 25, 2, 2, '#1c9aa3'); r(4, 23, 2, 5, W); r(4, 28, 2, 1, N); r(22, 23, 2, 5, M); r(22, 28, 2, 1, N);
  r(9, 33, 10, 1, f % 2 ? SEA : FOAM); r(11, 34, 6, 1, f % 2 ? FOAM : SEA);   // what holds it up
  outline(c); cache.set(k, c); return c;
}
function markDesk(base, paid, part) {
  if (!paid && !part) return base;
  const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
  const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }; g.drawImage(base, 0, 0);
  // The lower panel stays clear of the keyboard, the owner's edge and the working screen.
  if (paid) { r(11, 41, 7, 5, '#a86b23'); r(12, 40, 5, 7, '#e6b75a'); r(13, 41, 3, 5, '#745125'); r(14, 42, 1, 3, '#fff0bd'); }
  if (part > 0) { const w = c.width - 34; r(21, 42, w, 4, '#101b20'); r(21, 43, Math.max(1, Math.min(w - 1, Math.floor(w * part))), 2, '#62d5bd'); }
  return c;
}
function portrait(code, crown, size = 1) {   // head and shoulders for the side list
  const c = document.createElement('canvas'); c.width = 22; c.height = 22; const g = c.getContext('2d'); g.fillStyle = '#3a3732'; g.fillRect(0, 0, 22, 22);
  const s = sprite(code, 'd', 0, 'stand', crown); g.drawImage(s, 1, 0, 22, 25, 0, crown ? 2 : 1, 22, 25); return c;
}
window.Sprites = { SW, SH, FOOT, shade, hash, outline, decode, encode, full, codeOf, sprite, juez, mao, portrait, markDesk, setCatalogue(c) { CAT = c; cache.clear(); }, get cat() { return CAT; } };
})();
