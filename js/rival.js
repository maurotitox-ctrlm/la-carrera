// The computer opponent, in its own thread so the page never freezes. It only plays practice games, which never reach the relay.
const C = await import('./chess.js' + self.location.search);
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }, MATE = 1e5, STOP = {};
const mid = q => 3.5 - Math.max(Math.abs((q & 7) - 3.5), Math.abs((q >> 3) - 3.5));   // 0 at the edge, 3 in the centre
function place(kind, q, who, late) {
  const row = who ? q >> 3 : 7 - (q >> 3), c = mid(q);   // row: how far it has advanced
  return kind === 'p' ? row * row * 1.6 + c * 6 : kind === 'n' ? c * 14 - 20 : kind === 'b' ? c * 8 - 8 : kind === 'r' ? (row === 6 ? 18 : 0) + (Math.abs((q & 7) - 3.5) < 1 ? 8 : 0) : kind === 'q' ? c * 3 : late ? c * 12 : -c * 14 - row * 12 + ([1, 2, 6].includes(q & 7) && !row ? 22 : 0);
}
function score(s) { let v = 0, heavy = 0; for (const p of s.b) if ('nbrqNBRQ'.includes(p)) heavy += VALUE[p.toLowerCase()]; for (let q = 0; q < 64; q++) { const p = s.b[q]; if (p === '.') continue; const w = C.side(p), k = p.toLowerCase(), x = VALUE[k] + place(k, q, w, heavy < 2600); v += w ? -x : x; } return s.t ? -v : v; }
const gain = (s, m) => { const t = s.b[m.t]; return (t === '.' ? 0 : 10 * VALUE[t.toLowerCase()] - VALUE[s.b[m.f].toLowerCase()] + 1000) + (m.p === 'q' ? 9000 : 0); };
const sorted = (s, L) => L.map(m => [gain(s, m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
let end = 0;
function calm(s, a, b, n) {   // only captures, until the position is quiet
  if (performance.now() > end) throw STOP; const v = score(s); if (v >= b || !n) return v; if (v > a) a = v;
  for (const m of sorted(s, C.moves(s).filter(x => gain(s, x) > 0))) { const x = -calm(C.after(s, m), -b, -a, n - 1); if (x >= b) return x; if (x > a) a = x; }
  return a;
}
function deep(s, d, a, b, ply) {
  if (performance.now() > end) throw STOP; const L = C.moves(s); if (!L.length) return C.check(s) ? ply - MATE : 0; if (s.h >= 100 || C.dead(s.b)) return 0; if (d <= 0) return calm(s, a, b, 4);
  for (const m of sorted(s, L)) { const v = -deep(C.after(s, m), d - 1, -b, -a, ply + 1); if (v >= b) return v; if (v > a) a = v; }
  return a;
}
// seen: positions already on the board, so it does not repeat them while it is winning
export function choose(s, level, seen = {}, luck = Math.random) {
  const root = sorted(s, C.moves(s)); if (root.length < 2) return root[0]; const [depth, ms, noise] = { facil: [1, 1500, 170], medio: [2, 2500, 25], dificil: [7, 2500, 6] }[level] || [2, 2500, 25];
  if (level === 'facil' && luck() < .22) return root[Math.floor(luck() * root.length)];
  end = performance.now() + ms; let best = root[0], order = root.map(m => [0, m]);
  try { for (let d = 1; d <= depth; d++) {
    const now = []; let a = -Infinity;
    for (const [, m] of order) { const x = C.after(s, m); let v = -deep(x, d - 1, -Infinity, noise ? Infinity : -a, 1); if (seen[C.key(x)]) v -= v > 0 ? 60 : -30; v += (luck() - .5) * noise; if (v > a) a = v; now.push([v, m]); }
    order = now.sort((p, q) => q[0] - p[0]); best = order[0][1]; if (order[0][0] > MATE - 100) break;
  } } catch (e) { if (e !== STOP) throw e; }
  return best;
}
if (typeof WorkerGlobalScope !== 'undefined') { self.onmessage = e => { const { id, s, level, seen } = e.data; self.postMessage({ id, m: choose(s, level, seen) }); }; self.postMessage({ up: true }); }
