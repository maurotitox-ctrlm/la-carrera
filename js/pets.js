// Pets: original pixel art drawn in code, and how they follow their owner. Every page works the pets out from the
// owner's own movement, so nothing about them travels over the network.
(() => {
const W = 22, H = 18, GROUND = 16, { shade, outline } = Sprites, cache = new Map(), EYE = '#16120f';
const FLY = { 5: 17, 6: 20 };   // hummingbird and drone: height above the floor

// facing right. pose: 'w0' 'w1' walking or standing, 'sit', 'zzz'
function paint(kind, C, pose) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  const D = shade(C, -.28), L = shade(C, .28), a = pose === 'w1' ? 1 : 0;
  if (kind === 1) {   // cat
    if (pose === 'zzz') { r(4, 10, 12, 5, C); r(5, 9, 8, 1, C); r(12, 8, 6, 5, C); r(12, 7, 2, 1, C); r(16, 7, 2, 1, C); r(14, 11, 2, 1, EYE); r(4, 14, 13, 1, D); }
    else if (pose === 'sit') { r(6, 8, 7, 8, C); r(6, 14, 7, 2, D); r(10, 3, 7, 6, C); r(10, 1, 2, 2, C); r(15, 1, 2, 2, C); r(14, 5, 1, 2, EYE); r(16, 7, 1, 1, '#e7a0a0'); r(2, 13, 5, 2, C); r(12, 10, 2, 5, L); }
    else { r(4, 8, 10, 5, C); r(4, 12, 10, 1, D); r(4 + a, 13, 2, 3, D); r(7 - a, 13, 2, 3, C); r(11 + a, 13, 2, 3, C); r(13 - a, 13, 1, 3, D); r(12, 4, 6, 6, C); r(12, 2, 2, 2, C); r(16, 2, 2, 2, C); r(16, 6, 1, 2, EYE); r(18, 8, 1, 1, '#e7a0a0'); r(2, 3 + a, 2, 7, C); r(1, 2 + a, 2, 2, C); }
  } else if (kind === 2) {   // dog
    if (pose === 'zzz') { r(3, 10, 13, 5, C); r(13, 9, 5, 5, C); r(18, 11, 2, 2, L); r(12, 9, 2, 4, D); r(15, 11, 2, 1, EYE); r(3, 14, 15, 1, D); }
    else if (pose === 'sit') { r(5, 8, 8, 8, C); r(5, 14, 9, 2, D); r(11, 2, 6, 6, C); r(16, 5, 4, 3, L); r(19, 5, 1, 1, EYE); r(10, 3, 2, 5, D); r(14, 4, 1, 1, EYE); r(11, 8, 4, 1, '#c8413b'); r(2, 12, 4, 2, C); }
    else { r(3, 7, 11, 6, C); r(3, 12, 11, 1, D); r(4 + a, 13, 2, 3, D); r(7 - a, 13, 2, 3, C); r(10 + a, 13, 2, 3, D); r(12 - a, 13, 2, 3, C); r(13, 2, 5, 6, C); r(17, 5, 4, 3, L); r(20, 5, 1, 1, EYE); r(12, 3, 2, 5, D); r(15, 4, 1, 1, EYE); r(13, 8, 3, 1, '#c8413b'); r(1, 4 + a, 2, 4, C); }
  } else if (kind === 3) {   // capybara
    const y = pose === 'sit' || pose === 'zzz' ? 2 : 0; r(2, 6 + y, 13, 8, C); r(2, 12 + y, 13, 2, D); r(3, 5 + y, 10, 1, L); r(12, 3 + y, 8, 7, C); r(18, 5 + y, 3, 5, D); r(20, 6 + y, 1, 1, EYE); r(12, 2 + y, 2, 2, D); if (pose === 'zzz') r(15, 6, 2, 1, EYE); else r(16, 5 + y, 1, 1, EYE); if (!y) { r(3 + a, 14, 3, 2, D); r(7 - a, 14, 2, 2, D); r(12 + a, 14, 3, 2, D); }
  } else if (kind === 4) {   // frog
    if (pose === 'w1') { r(5, 6, 10, 4, C); r(12, 3, 5, 4, C); r(14, 2, 2, 2, L); r(15, 2, 1, 1, EYE); r(1, 9, 6, 2, D); r(0, 10, 3, 1, D); r(13, 10, 5, 1, D); r(8, 9, 6, 1, L); }
    else { r(5, 9, 9, 5, C); r(11, 7, 6, 4, C); r(13, 5, 3, 3, L); if (pose === 'zzz') r(14, 7, 2, 1, D); else r(15, 6, 1, 1, EYE); r(9, 13, 6, 1, L); r(4, 11, 4, 3, D); r(3, 14, 6, 2, D); r(12, 14, 5, 2, D); r(12, 10, 5, 1, D); }
  } else if (kind === 5) {   // hummingbird: throat patch, long beak
    r(6, 8, 7, 4, C); r(3, 10, 4, 2, D); r(1, 11, 3, 1, D); r(12, 5, 4, 5, C); r(16, 7, 5, 1, '#2a2d33'); r(13, 9, 3, 1, '#c8413b'); r(14, 6, 1, 1, EYE); r(8, 11, 5, 1, L); if (a) { r(6, 2, 4, 6, L); r(5, 1, 3, 2, L); } else { r(5, 10, 5, 4, L); r(4, 13, 3, 1, L); }
  } else if (kind === 6) {   // drone: the lens has the chosen colour
    r(5, 7, 12, 5, '#3a4048'); r(5, 7, 12, 1, '#6a727c'); r(5, 11, 12, 1, '#23272c'); r(13, 8, 3, 3, C); r(14, 8, 1, 1, L); r(7, 9, 2, 1, C); r(4, 5, 1, 3, '#3a4048'); r(17, 5, 1, 3, '#3a4048'); r(a ? 1 : 3, 4, a ? 7 : 3, 1, '#aab2bb'); r(a ? 14 : 16, 4, a ? 7 : 3, 1, '#aab2bb'); r(8, 12, 1, 2, '#23272c'); r(13, 12, 1, 2, '#23272c');
  } else if (kind === 7) {   // Rocky: a stone that walks, with one eye and light in its cracks. Only the Emperor gives him
    const y = pose === 'sit' || pose === 'zzz' ? 2 : 0, G = '#8dffb4'; r(7, 2 + y, 2, 3, D); r(10, 1 + y, 2, 3, D); r(10, 1 + y, 1, 1, G); r(6, 4 + y, 9, 1, L); r(5, 5 + y, 11, 2, C); r(4, 7 + y, 13, 5, C); r(5, 12 + y, 11, 1, D); r(4, 10 + y, 3, 2, D); r(6, 5 + y, 3, 1, L);
    r(6, 7 + y, 1, 2, G); r(7, 9 + y, 1, 1, G); r(8, 10 + y, 2, 1, G); if (pose === 'zzz') r(11, 8 + y, 5, 1, EYE); else { r(11, 6 + y, 5, 4, '#f4fff6'); r(13, 7 + y, 2, 3, EYE); r(13, 7 + y, 1, 1, G); }
    if (y) { r(5, 15, 3, 1, D); r(12, 15, 3, 1, D); } else { r(5 + a, 13, 2, 3, D); r(9 - a, 13, 3, 3, D); r(13 + a, 13, 2, 3, D); }
  }
  else if (kind === 8) {   // the heir of the Emperor, in one piece and without a throne. Only whoever beats him has one
    const y = pose === 'sit' || pose === 'zzz' ? 2 : 0, O = '#e2b84c'; r(6, 8 + y, 2, 6, '#4b2a5e'); r(8, 9 + y, 6, 5, '#2a3f86'); r(8, 9 + y, 6, 1, O); r(6, 3 + y, 11, 5, C); r(7, 2 + y, 9, 1, L); r(8, 8 + y, 7, 1, D); r(14, 10 + y, 2, 2, C); for (const x of [7, 11, 15]) r(x, y, 1, 2, O); r(7, 1 + y, 9, 1, O);
    if (pose === 'zzz') { r(10, 5 + y, 2, 1, EYE); r(14, 5 + y, 2, 1, EYE); } else { r(9, 4 + y, 3, 3, '#050806'); r(14, 4 + y, 3, 3, '#050806'); r(9, 4 + y, 1, 1, '#e8fff0'); r(14, 4 + y, 1, 1, '#e8fff0'); } if (y) r(8, 15, 7, 1, D); else { r(8 + a, 14, 2, 2, D); r(12 - a, 14, 2, 2, D); }
  }
  return outline(c);
}
function sprite(kind, colour, pose, left) {
  const key = kind + colour + pose + (left ? 1 : 0); let c = cache.get(key); if (c) return c; c = paint(kind, colour, pose);
  if (left) { const f = document.createElement('canvas'); f.width = W; f.height = H; const g = f.getContext('2d'); g.translate(W, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); c = f; }
  cache.set(key, c); return c;
}

// the pet walks where its owner walked, a little behind, and settles down beside them
const GAP = 23;
function step(a, look, dt, t, asleep) {
  if (!look || !look.pet) { a.pet = null; return; }
  let p = a.pet; if (!p) { const s = World.free(Math.floor((a.x + 20) / World.T), Math.floor((a.y - 4) / World.T)) ? 20 : -20; p = a.pet = { x: a.x + s, y: a.y + 3, left: s > 0, walk: 0, still: t, trail: [] }; }
  p.kind = look.pet; p.colour = look.petColor; const tr = p.trail, end = tr[tr.length - 1];
  if (!end || Math.hypot(end[0] - a.x, end[1] - a.y) > 4) { tr.push([a.x, a.y]); if (tr.length > 40) tr.shift(); }
  let gx = p.x, gy = p.y; const far = Math.hypot(a.x - p.x, a.y - p.y);
  if (far > 190) { p.x = a.x - 18; p.y = a.y; tr.length = 0; }   // the owner was moved, not walking
  else if (far > GAP + 4) { let left = GAP, i = tr.length - 1, q = [a.x, a.y]; while (i >= 0) { const d = Math.hypot(q[0] - tr[i][0], q[1] - tr[i][1]); if (d >= left) { const k = left / d; q = [q[0] + (tr[i][0] - q[0]) * k, q[1] + (tr[i][1] - q[1]) * k]; break; } left -= d; q = tr[i--]; } [gx, gy] = q; }
  const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy); p.moving = d > 1.2;
  if (p.moving) { const k = Math.min(d, dt * Math.max(.05, Math.min(.2, d / 160))); p.x += dx / d * k; p.y += dy / d * k; if (Math.abs(dx) > .8) p.left = dx < 0; p.walk += k; p.still = t; }
  p.rest = p.moving ? '' : asleep || t - p.still > 6e4 ? 'zzz' : t - p.still > 1800 ? 'sit' : '';
}
function poseOf(p, t, calm) { const fly = FLY[p.kind]; if (fly) return calm ? 'w0' : 'w' + (Math.floor(t / (p.kind === 5 ? 60 : 90)) % 2); return p.moving ? 'w' + (Math.floor(p.walk / 7) % 2) : p.rest || 'w0'; }
const heightOf = (p, t, calm) => { const f = FLY[p.kind]; return f ? f + (calm ? 0 : Math.round(Math.sin(t / 340) * 2)) : p.kind === 4 && p.moving && !calm ? Math.round(Math.abs(Math.sin(p.walk / 9)) * 5) : 0; };
function draw(cx, a, t, calm) {
  const p = a.pet; if (!p) return; const x = Math.round(p.x), y = Math.round(p.y), h = heightOf(p, t, calm); cx.fillStyle = 'rgba(0,0,0,.34)'; cx.beginPath(); cx.ellipse(p.x, p.y - 1, h > 9 ? 5 : 7, 2, 0, 0, 7); cx.fill();
  cx.drawImage(sprite(p.kind, p.colour, poseOf(p, t, calm), p.left), x - 11, y - GROUND - h);
}
window.Pets = { W, H, GROUND, sprite, step, draw, poseOf, heightOf };
})();
