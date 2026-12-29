// Ultron's body: a robot of our own, drawn in code. One piece is replaced every day, worked out from the date, so everyone sees
// the same one and nothing is stored. A round is 14 days and every piece changes once; the next round does it again in another metal.
(() => {
const W = 34, H = 46, FOOT = 43, DAY = 864e5, BIRTH = Date.UTC(2026, 11, 29, 5);   // midnight in Colombia
const PARTS = [['crest', 'la cresta', 4], ['jaw', 'la mandíbula', 3], ['brow', 'la placa de la frente', 3], ['ears', 'los sensores de la cabeza', 3], ['shoulder', 'los hombros', 3],
  ['chest', 'el núcleo del pecho', 4], ['ribs', 'las placas del torso', 3], ['fore', 'los antebrazos', 3], ['hand', 'las manos', 3], ['thigh', 'los muslos', 3],
  ['knee', 'las rodillas', 3], ['boots', 'las botas', 3], ['back', 'la espalda', 3], ['lights', 'las luces', 3]];
const N = PARTS.length, INK = '#15181b', RED = '#ff4438', DIM = '#a32a24', HOT = '#ffd2c8';
const dice = (k, n) => { let h = Math.imul(k ^ 0x5bd1e995, 0x85ebca6b) + Math.imul(n + 1, 0x27d4eb2f) | 0; h = Math.imul(h ^ h >>> 15, 0xc2b2ae35); h = Math.imul(h ^ h >>> 13, 0x85ebca6b); return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
const day = t => Math.max(0, Math.floor((t - BIRTH) / DAY));

// ---------------------------------------------------------------- what he is made of on a given day
function metal(l) {   // grey at first; every round has its own tint and is a little brighter than the raw one
  const h = l ? dice(l, 31) * 360 : 210, s = l ? 3 + dice(l, 32) * 5 : 4, b = l ? 48 + Math.min(l, 4) * 2 + dice(l, 33) * 6 : 45, q = k => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${Math.min(94, b * k).toFixed(0)}%)`;
  return { K: q(.34), D: q(.62), B: q(1), L: q(1.32), H: q(1.75) };
}
const shadow = P => ({ K: P.K, D: P.K, B: P.D, L: P.D, H: P.B }), builds = new Map();
function build(n) {
  let S = builds.get(n); if (S) return S; const round = Math.floor(n / N), i = n % N, order = PARTS.map((_, j) => [dice(round * N + j, 23), j]).sort((a, b) => a[0] - b[0]).map(o => o[1]);
  S = { n, version: `${round + 1}.${i + 1}`, last: PARTS[order[i]][1], key: PARTS[order[i]][0] };
  PARTS.forEach(([k, , many], j) => { const l = round + (order.indexOf(j) <= i ? 1 : 0); let v = Math.floor(dice(j, 29) * many); for (let q = 2; q <= l; q++) v = (v + 1 + Math.floor(dice(q * N + j, 37) * (many - 1))) % many; S[k] = { l, v: l ? v : -1, m: metal(l) }; });   // never the same shape twice in a row
  if (builds.size > 60) builds.clear(); builds.set(n, S); return S;
}

// ---------------------------------------------------------------- how it is drawn: light from the upper left, dark gaps between the pieces
function draw(g, S, dir, fr, act, eye, beat) {
  const side = dir === 'l' || dir === 'r', up = dir === 'u', st = [0, 2, 0, -2][fr];
  const r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  const cut = (x, y, w, h) => { r(x, y - 1, w, h + 2, INK); r(x - 1, y, w + 2, h, INK); };
  const blob = (x, y, w, h, P, fine) => { r(x + 1, y, w - 2, h, P.B); r(x, y + 1, w, h - 2, P.B); r(x, y + 1, 1, h - 2, P.L); r(x + 1, y, w - 2, 1, P.L); r(x + w - 1, y + 1, 1, h - 2, P.D); r(x + 1, y + h - 1, w - 2, 1, P.D); if (fine) r(x + 1, y + 1, w > 5 ? 2 : 1, 1, P.H); };
  const two = f => [0, 1].forEach(s => f((x, w) => (s ? W - x - w : x), s));
  const { crest, jaw, brow, ears, shoulder, chest, ribs, fore, hand, thigh, knee, boots, back, lights } = S, many = Math.min(lights.l, 4), glow = (x, y, w, h) => r(x, y, w, h, RED);
  const lamp = (x, y) => (lights.v === 1 ? glow(x, y, 1, 3) : lights.v === 2 ? glow(x, y, 2, 1) : glow(x, y, 1, 1));

  if (!side) {
    if (back.v === 1) two(X => { cut(X(11, 2), 11, 2, 5); r(X(11, 2), 11, 2, 5, back.m.B); r(X(11, 1), 11, 1, 5, back.m.L); });   // the fins show over his shoulders
    two((X, s) => {   // legs
      const y = (s ? st < 0 : st > 0) ? -1 : 0, tw = thigh.l ? 5 : 4, sw = boots.l ? 5 : 4, fw = boots.l ? 7 : 6, P = thigh.m, Q = boots.m;
      blob(X(15 - tw, tw), 26, tw, 7, P, thigh.l); if (thigh.v === 0) r(X(12, 1), 27, 1, 5, P.D); if (thigh.v === 1) r(X(11, 3), 29, 3, 1, INK); if (thigh.v === 2) { r(X(10, 2), 27, 2, 3, P.H); r(X(10, 2), 30, 2, 1, INK); }
      cut(X(14 - sw, sw), 34 + y, sw, 6); blob(X(14 - sw, sw), 34 + y, sw, 6, Q, boots.l); if (boots.v === 1) r(X(10, 3), 36 + y, 3, 1, INK); if (boots.v === 2) r(X(11, 1), 35 + y, 1, 5, Q.H);
      cut(X(14 - fw, fw), 40 + y, fw, 2); blob(X(14 - fw, fw), 40 + y, fw, 3, Q, boots.l); if (boots.v === 0) r(X(14 - fw, fw), 41 + y, fw, 1, Q.D); if (boots.v === 1) [0, 2, 4].forEach(i => r(X(8 + i, 1), 41 + y, 1, 2, Q.H));
      r(X(11, 3), 32 + y, 3, 2, INK); if (knee.l) { const K = knee.m; if (knee.v === 0) { cut(X(10, 4), 31 + y, 4, 3); blob(X(10, 4), 31 + y, 4, 3, K, 1); } if (knee.v === 1) { r(X(10, 4), 32 + y, 4, 2, K.L); glow(X(11, 2), 33 + y, 2, 1); } if (knee.v === 2) { r(X(10, 4), 32 + y, 4, 2, K.B); r(X(9, 2), 30 + y, 2, 3, K.H); } } else r(X(12, 1), 32 + y, 1, 1, knee.m.L);
      if (many > 1) lamp(X(13, 1), 28); if (many > 2) lamp(X(12, 1), 37 + y);
    });
    r(13, 22, 8, 3, INK); r(14, 23, 6, 1, ribs.m.D); blob(11, 24, 12, 3, thigh.m, 0); r(16, 25, 2, 2, INK);   // waist and hips
    const P = ribs.m, w = ribs.l ? 14 : 12, x = 17 - w / 2; r(x + 2, 20, w - 4, 3, P.D); r(x + 1, 19, w - 2, 2, P.B); blob(x, 14, w, 6, P, ribs.l);   // torso
    if (up) {
      r(16, 14, 2, 9, INK); [15, 17, 19, 21].forEach(y => r(16, y, 2, 1, P.L));
      if (back.v === 0) two(X => [15, 17, 19].forEach(y => { r(X(12, 3), y, 3, 1, INK); r(X(12, 1), y, 1, 1, DIM); }));
      if (back.v === 1) two(X => { cut(X(12, 3), 13, 3, 8); blob(X(12, 3), 13, 3, 8, back.m, 1); });
      if (back.v === 2) { cut(12, 15, 10, 7); blob(12, 15, 10, 7, back.m, 1); r(14, 17, 6, 3, INK); glow(15, 18, 4, 1); }
    } else {
      r(16, 14, 2, 8, P.D); if (ribs.v === 0) { r(x + 1, 18, w - 2, 1, INK); two(X => r(X(12, 3), 20, 3, 1, INK)); } if (ribs.v === 1) two(X => { r(X(11, 2), 16, 2, 1, INK); r(X(13, 2), 17, 2, 1, INK); r(X(13, 2), 20, 2, 1, INK); }); if (ribs.v === 2) two(X => [16, 18, 20].forEach(y => r(X(11, 3), y, 3, 1, P.K)));
      if (chest.v < 0) { r(15, 16, 4, 4, INK); r(16, 17, 2, 2, DIM); glow(16, 17, 1, 1); }   // the core
      if (chest.v === 0) { cut(15, 15, 4, 5); blob(14, 15, 6, 5, chest.m); r(15, 16, 4, 3, INK); glow(15, 17, 4, 1); glow(16, 16, 2, 3); r(16, 17, 1, 1, HOT); }
      if (chest.v === 1) { r(14, 15, 6, 6, INK); glow(15, 16, 1, 4); glow(18, 16, 1, 4); r(16, 15, 2, 6, chest.m.L); }
      if (chest.v === 2) { r(13, 15, 8, 6, INK); glow(14, 16, 6, 1); glow(15, 18, 4, 1); glow(16, 20, 2, 1); }
      if (chest.v === 3) { r(15, 14, 4, 7, INK); r(14, 15, 6, 5, INK); glow(16, 15, 2, 5); glow(15, 16, 4, 3); r(16, 17, 2, 1, HOT); r(13, 17, 1, 1, chest.m.H); r(20, 17, 1, 1, chest.m.H); }
    }
    two((X, s) => { const y = s ? (st > 0 ? -1 : 0) : (st < 0 ? -1 : 0); if (!(s && act)) arm(X, y); pauldron(X); });
  } else {
    const leg = (o, far) => {
      const f = far ? shadow : P => P, P = f(thigh.m), Q = f(boots.m), K = f(knee.m), x = 14 + o, tw = thigh.l ? 6 : 5, sw = boots.l ? 5 : 4;
      blob(14 + o / 2, 26, tw, 7, P, thigh.l && !far); if (thigh.v === 1) r(15 + o / 2, 29, 4, 1, INK); if (thigh.v === 2 && !far) r(15 + o / 2, 27, 1, 5, P.H);
      cut(x, 34, sw, 6); blob(x, 34, sw, 6, Q, boots.l && !far); cut(x, 40, 7, 2); blob(x, 40, boots.l ? 8 : 7, 3, Q, boots.l && !far); if (boots.v === 1 && !far) r(x + 5, 41, 1, 2, INK); if (boots.v === 2 && !far) r(x + 1, 35, 1, 4, Q.H);
      r(x, 32, 4, 2, INK); if (knee.l) { r(x + 1, 32, 4, 2, K.B); if (knee.v === 1 && !far) glow(x + 4, 32, 1, 1); if (knee.v === 2) r(x + 4, 30, 1, 3, K.H); if (knee.v === 0) r(x + 1, 31, 4, 1, K.L); }
      if (!far && many > 1) lamp(16 + o / 2, 28); if (!far && many > 2) lamp(x + 2, 36);
    };
    leg(-st, true); { const P = shadow(fore.m); if (!act) { blob(16 + st, 22, 4, 6, P); blob(16 + st, 28, 4, 3, shadow(hand.m)); } } leg(st, false);
    if (back.v === 0) { r(10, 15, 2, 6, INK); r(10, 16, 1, 1, DIM); r(10, 18, 1, 1, DIM); } if (back.v === 1) { cut(8, 11, 2, 9); r(8, 11, 2, 9, back.m.B); r(8, 11, 1, 9, back.m.L); r(10, 14, 2, 5, back.m.D); } if (back.v === 2) { cut(7, 15, 5, 6); blob(7, 15, 5, 6, back.m, 1); glow(8, 18, 1, 2); }
    r(13, 22, 6, 3, INK); blob(12, 24, 8, 3, thigh.m, 0); const P = ribs.m; r(13, 20, 7, 3, P.D); blob(11, 14, 10, 7, P, ribs.l); if (ribs.v === 0) r(12, 18, 9, 1, INK); if (ribs.v === 1) { r(17, 16, 3, 1, INK); r(15, 17, 3, 1, INK); } if (ribs.v === 2) [16, 18, 20].forEach(y => r(17, y, 3, 1, P.K));
    r(20, 16, 1, 3, INK); chest.l ? (glow(20, chest.v === 2 ? 15 : 16, 1, chest.v === 3 ? 4 : 3), r(19, 15, 1, 5, chest.m.L)) : r(20, 17, 1, 1, RED);
    const X = x => x + 8 - (act ? 0 : st); if (!act) arm(X, 0); pauldron(x => x + 8);
  }
  head(); if (act) props();

  function arm(X, y) {   // left arm at x 4 to 9
    const P = fore.m, w = fore.l ? 5 : 4, Q = hand.m; r(X(6, 3), 18, 3, 4, INK); r(X(6, 2), 19, 2, 2, P.D); cut(X(9 - w, w), 22 + y, w, 6); blob(X(9 - w, w), 22 + y, w, 6, P, fore.l);
    if (fore.v === 0) { r(X(4, 5), 25 + y, 5, 1, INK); r(X(4, 5), 26 + y, 5, 1, P.H); } if (fore.v === 1) { r(X(3, 1), 22 + y, 1, 4, P.H); r(X(6, 1), 23 + y, 1, 4, INK); } if (fore.v === 2) { r(X(5, 3), 23 + y, 3, 4, INK); glow(X(6, 1), 23 + y, 1, 4); }
    if (hand.v < 0) blob(X(5, 4), 28 + y, 4, 3, Q); if (hand.v === 0) { cut(X(4, 5), 28 + y, 5, 3); blob(X(4, 5), 28 + y, 5, 4, Q, 1); r(X(5, 3), 30 + y, 3, 1, INK); } if (hand.v === 1) { r(X(4, 5), 28 + y, 5, 2, Q.B); [4, 6, 8].forEach(i => r(X(i, 1), 30 + y, 1, 3, Q.H)); } if (hand.v === 2) { blob(X(4, 5), 28 + y, 5, 4, Q, 1); glow(X(6, 1), 29 + y, 1, 1); }
    lights.l ? lamp(X(7, 1), 20) : glow(X(7, 1), 21, 1, 1); if (many > 0) lamp(X(8, 1), 24 + y);
  }
  function pauldron(X) {
    const P = shoulder.m; if (shoulder.v < 0) { cut(X(6, 5), 14, 5, 5); blob(X(6, 5), 14, 5, 5, P); }
    if (shoulder.v === 0) { cut(X(4, 7), 13, 7, 6); blob(X(4, 7), 13, 7, 6, P, 1); r(X(6, 3), 16, 3, 1, P.D); } if (shoulder.v === 1) { cut(X(4, 6), 14, 6, 5); r(X(4, 2), 11, 2, 4, INK); blob(X(4, 6), 14, 6, 5, P, 1); r(X(4, 1), 11, 1, 4, P.H); r(X(5, 1), 12, 1, 3, P.B); }
    if (shoulder.v === 2) { cut(X(5, 5), 17, 5, 3); blob(X(5, 5), 17, 5, 3, P); cut(X(4, 7), 13, 7, 3); blob(X(4, 7), 13, 7, 4, P, 1); }
  }
  function head() {
    const P = brow.m, J = jaw.m, C = crest.m, E = ears.m, x = side ? 12 : 11, w = side ? 11 : 12; r(side ? 14 : 14, 13, side ? 5 : 6, 2, INK); r(15, 14, 4, 1, J.D);
    if (crest.v === 1) { if (side) { cut(13, 2, 2, 6); r(13, 2, 2, 6, C.B); r(13, 2, 1, 6, C.L); } else two(X => { cut(X(10, 2), 2, 2, 6); r(X(10, 2), 2, 2, 6, C.B); r(X(10, 1), 2, 1, 6, C.L); }); }
    cut(x + 1, 4, w - 2, 9); blob(x, 3, w, 8, P, brow.l); r(x + 1, 10, w - 2, 3, J.B); r(x + 1, 10, 1, 3, J.L); r(x + w - 2, 10, 1, 3, J.D);
    if (crest.v === 0) { side ? (r(12, 1, 8, 3, INK), r(13, 1, 6, 2, C.B), r(13, 1, 6, 1, C.H)) : (r(15, 1, 4, 4, INK), r(16, 1, 2, 5, C.B), r(16, 1, 1, 5, C.H)); } if (crest.v === 2) (side ? [13, 16, 19] : [12, 16, 20]).forEach((q, i) => { r(q, i === 1 ? 1 : 2, 2, 3, C.B); r(q, i === 1 ? 1 : 2, 1, 2, C.H); }); if (crest.v === 3) { const q = side ? 14 : 20; r(q, 1, 1, 4, C.H); r(q - 1, 4, 3, 1, C.D); glow(q, 1, 1, 1); }
    if (up) { r(16, 4, 2, 9, P.D); r(13, 9, 8, 1, INK); if (ears.l) two(X => blob(X(9, 3), 6, 3, 4, E)); return; }
    if (side) {
      r(17, 7, 6, 3, INK); r(19, 7, 3, 1, eye); r(19, 8, 2, 1, eye); if (brow.v === 0) { r(17, 4, 5, 2, P.H); r(17, 6, 6, 1, P.L); } if (brow.v === 1) r(13, 5, 9, 1, INK); if (brow.v === 2) { r(18, 3, 1, 4, INK); r(19, 4, 3, 2, P.L); }
      r(18, 11, 4, 1, INK); if (jaw.v === 0) [18, 20].forEach(q => r(q, 10, 1, 3, INK)); if (jaw.v === 1) { r(17, 10, 5, 3, J.L); r(18, 12, 4, 1, INK); } if (jaw.v === 2) { r(18, 10, 4, 1, INK); r(18, 12, 4, 1, INK); r(18, 11, 4, 1, J.H); }
      if (ears.v < 0) r(14, 8, 2, 2, P.D); if (ears.v === 0) { r(13, 6, 4, 4, INK); r(14, 7, 2, 2, E.L); } if (ears.v === 1) { r(14, 3, 2, 7, INK); r(14, 3, 1, 6, E.H); } if (ears.v === 2) { r(13, 6, 4, 2, E.L); r(13, 9, 4, 1, E.L); r(13, 8, 4, 1, INK); }
      return;
    }
    r(12, 7, 10, 3, INK); two(X => { r(X(13, 3), 7, 3, 1, eye); r(X(14, 2), 8, 2, 1, eye); }); r(16, 7, 2, 3, P.B);   // eyes, lower towards the middle
    if (brow.v === 0) { r(13, 4, 8, 1, P.H); r(14, 5, 6, 1, P.L); r(15, 6, 4, 1, P.L); } if (brow.v === 1) { r(12, 5, 10, 1, INK); r(12, 6, 10, 1, P.L); } if (brow.v === 2) { r(16, 3, 2, 4, INK); two(X => r(X(13, 2), 4, 2, 2, P.H)); }
    r(13, 11, 8, 1, INK); if (jaw.v === 0) [13, 15, 18, 20].forEach(q => r(q, 10, 1, 3, INK)); if (jaw.v === 1) { r(13, 10, 8, 3, J.L); r(14, 12, 6, 1, INK); r(16, 10, 2, 1, J.H); } if (jaw.v === 2) { r(13, 10, 8, 1, INK); r(13, 12, 8, 1, INK); r(14, 11, 6, 1, J.H); }
    if (ears.v === 0) two(X => { cut(X(9, 2), 7, 2, 3); r(X(9, 2), 7, 2, 3, E.L); }); if (ears.v === 1) two(X => { r(X(9, 2), 4, 2, 7, INK); r(X(9, 1), 4, 1, 6, E.H); r(X(10, 1), 5, 1, 5, E.B); }); if (ears.v === 2) two(X => { r(X(9, 2), 6, 2, 2, E.L); r(X(9, 2), 9, 2, 1, E.L); r(X(9, 2), 8, 2, 1, INK); });
  }
  function props() {   // the arm that holds something, drawn last
    const P = fore.m, Q = hand.m, limb = (x, y, w, h) => { cut(x, y, w, h); blob(x, y, w, h, P, fore.l); };
    if (act === 'beer') { const y = beat === 3 ? 9 : 21; limb(24, y > 9 ? 20 : 15, 4, y > 9 ? 6 : 5); cut(26, y, 5, 8); r(26, y, 5, 8, '#e0a92c'); r(26, y, 1, 8, '#ffd970'); r(26, y - 2, 5, 2, '#fff4d8'); r(31, y + 2, 1, 4, '#c9b98a'); blob(24, y + 4, 4, 3, Q, hand.l); }
    if (act === 'smoke') { limb(24, 15, 4, 6); r(side ? 22 : 19, 11, 6, 1, '#e9e5da'); r(side ? 28 : 25, 11, 1, 1, beat % 2 ? '#ff8a4a' : '#c8413b'); blob(23, 12, 4, 3, Q, hand.l); for (let i = 0; i < 3; i++) r((side ? 28 : 26) + (beat + i) % 3, 8 - i * 3 - beat % 2, 2, 2, `rgba(205,210,215,${.34 - i * .08})`); }
    if (act === 'code') { limb(23, 24, 5, 4); blob(26, 24, 4, 3, Q, hand.l); r(21, 14, 12, 9, '#1c5a58'); r(22, 15, 10, 7, '#0b1c1e'); for (let i = 0; i < 3; i++) r(23, 16 + i * 2, 3 + (beat * 3 + i * 2) % 6, 1, i % 2 ? '#ffaa33' : '#7fe0cf'); }
    if (act === 'note') { limb(23, 21, 4, 5); cut(25, 18, 7, 9); r(25, 18, 7, 9, '#e9e5da'); for (let i = 0; i < 3; i++) r(26, 20 + i * 2, i < beat ? 5 : 2, 1, '#8a7f6a'); blob(23, 23, 4, 3, Q, hand.l); }
  }
}

const drawn = new Map();
function art(dir, fr, act, eye, beat, n = 0) {
  if (!act) beat = 0; const id = [n, dir, fr, act, eye, beat].join(); let c = drawn.get(id); if (c) return c; if (drawn.size > 400) drawn.clear();
  c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (dir === 'l') { g.translate(W, 0); g.scale(-1, 1); }
  draw(g, build(n), dir, fr, act, eye, beat); Sprites.outline(c); drawn.set(id, c); return c;
}
window.Robot = { art, build, day, dice, FOOT, PARTS, BIRTH, DAY };
})();
