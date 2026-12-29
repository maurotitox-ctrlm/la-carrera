// Chess rules, pure: no network, no clock, no players. The relay checks every move with this file and the page uses a copy.
// Squares go from 0 (a8) to 63 (h1). A position is {b: 64 letters, t: 0 white | 1 black, c: castling rights, e: en passant square or -1, h: half moves without capture or pawn move, n: move number}.
const fail = code => { throw new Error(code); };
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const STRAIGHT = [[0, 1], [1, 0], [0, -1], [-1, 0]], SLANT = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ALL = [...STRAIGHT, ...SLANT];
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const RIGHTS = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
const NAMES = { n: 'C', b: 'A', r: 'T', q: 'D', k: 'R' };   // Spanish notation
export const side = p => (p === '.' ? -1 : p < 'a' ? 0 : 1);
export const square = q => 'abcdefgh'[q & 7] + (8 - (q >> 3));
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

export function read(fen) {
  const [rows, t, c, e, h, n] = fen.split(' ');
  return { b: rows.replace(/\//g, '').replace(/\d/g, d => '.'.repeat(+d)), t: t === 'w' ? 0 : 1, c: c === '-' ? '' : c, e: e === '-' ? -1 : 'abcdefgh'.indexOf(e[0]) + (8 - +e[1]) * 8, h: +(h || 0), n: +(n || 1) };
}
export function attacked(b, q, by) {
  const r = q >> 3, c = q & 7, own = p => (by ? p : p.toUpperCase()), at = (y, x) => (on(y, x) ? b[y * 8 + x] : '.'), back = r + (by ? -1 : 1);
  if (at(back, c - 1) === own('p') || at(back, c + 1) === own('p')) return true;
  if (JUMPS.some(([y, x]) => at(r + y, c + x) === own('n')) || ALL.some(([y, x]) => at(r + y, c + x) === own('k'))) return true;
  for (const [dirs, kind] of [[STRAIGHT, 'r'], [SLANT, 'b']]) for (const [y, x] of dirs) {
    let i = r + y, j = c + x; while (on(i, j) && b[i * 8 + j] === '.') { i += y; j += x; }
    const p = at(i, j); if (p === own(kind) || p === own('q')) return true;
  }
  return false;
}
export const check = (s, who = s.t) => attacked(s.b, s.b.indexOf(who ? 'k' : 'K'), 1 - who);

// the position after a move that is already known to be possible
export function after(s, m) {
  const b = [...s.b], p = b[m.f], kind = p.toLowerCase(), pawn = kind === 'p'; let took = b[m.t] !== '.', e = -1;
  b[m.t] = m.p ? (s.t ? m.p : m.p.toUpperCase()) : p; b[m.f] = '.';
  if (pawn && m.t === s.e) { b[m.t + (s.t ? -8 : 8)] = '.'; took = true; }
  if (pawn && Math.abs(m.t - m.f) === 16) e = (m.t + m.f) / 2;
  if (kind === 'k' && Math.abs(m.t - m.f) === 2) { const short = m.t > m.f; b[m.f + (short ? 1 : -1)] = b[m.f + (short ? 3 : -4)]; b[m.f + (short ? 3 : -4)] = '.'; }
  const gone = (RIGHTS[m.f] || '') + (RIGHTS[m.t] || '');
  return { b: b.join(''), t: 1 - s.t, c: [...s.c].filter(k => !gone.includes(k)).join(''), e, h: pawn || took ? 0 : s.h + 1, n: s.n + s.t };
}
export function moves(s, from = -1) {
  const out = [], { b, t } = s, legal = m => { const x = after(s, m); if (!check(x, t)) out.push(m); };
  for (let f = 0; f < 64; f++) {
    if (side(b[f]) !== t || (from >= 0 && f !== from)) continue;
    const r = f >> 3, c = f & 7, kind = b[f].toLowerCase();
    if (kind === 'p') {
      const d = t ? 1 : -1, push = to => { if (to >> 3 === (t ? 7 : 0)) for (const p of 'qrbn') legal({ f, t: to, p }); else legal({ f, t: to }); };
      if (on(r + d, c) && b[f + 8 * d] === '.') { push(f + 8 * d); if (r === (t ? 1 : 6) && b[f + 16 * d] === '.') push(f + 16 * d); }
      for (const x of [-1, 1]) if (on(r + d, c + x)) { const to = (r + d) * 8 + c + x; if (side(b[to]) === 1 - t || to === s.e) push(to); }
    } else if (kind === 'n' || kind === 'k') {
      for (const [y, x] of kind === 'n' ? JUMPS : ALL) if (on(r + y, c + x) && side(b[(r + y) * 8 + c + x]) !== t) legal({ f, t: (r + y) * 8 + c + x });
      if (kind === 'k' && f === (t ? 4 : 60) && !attacked(b, f, 1 - t)) {
        if (s.c.includes(t ? 'k' : 'K') && b[f + 1] === '.' && b[f + 2] === '.' && !attacked(b, f + 1, 1 - t)) legal({ f, t: f + 2 });
        if (s.c.includes(t ? 'q' : 'Q') && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !attacked(b, f - 1, 1 - t)) legal({ f, t: f - 2 });
      }
    } else for (const [y, x] of kind === 'r' ? STRAIGHT : kind === 'b' ? SLANT : ALL) {
      for (let i = r + y, j = c + x; on(i, j); i += y, j += x) { const to = i * 8 + j, w = side(b[to]); if (w === t) break; legal({ f, t: to }); if (w >= 0) break; }
    }
  }
  return out;
}
// two positions are the same when the same moves are possible: an en passant square nobody can use does not count
export const key = s => [s.b, s.t, s.c, s.e >= 0 && moves(s).some(m => m.t === s.e && s.b[m.f].toLowerCase() === 'p') ? s.e : -1].join(' ');
export function dead(b) {   // nobody can mate with what is left
  const L = [...b].map((p, q) => [p.toLowerCase(), (q + (q >> 3)) & 1]).filter(([p]) => p !== '.' && p !== 'k');
  return !L.length || (L.length === 1 && 'nb'.includes(L[0][0])) || L.every(([p, tone]) => p === 'b' && tone === L[0][1]);
}
export const bare = (b, who) => ![...b].some(p => side(p) === who && p.toLowerCase() !== 'k');   // only the king is left
// null while the game goes on. seen: how many times this position has been on the board, this one included
export function ending(s, seen = 1) {
  if (!moves(s).length) return check(s) ? { won: 1 - s.t, why: 'mate' } : { won: 2, why: 'ahogado' };
  return dead(s.b) ? { won: 2, why: 'material' } : seen >= 3 ? { won: 2, why: 'repeticion' } : s.h >= 100 ? { won: 2, why: 'cincuenta' } : null;
}
export function write(s, m) {
  const p = s.b[m.f].toLowerCase(), x = after(s, m), took = s.b[m.t] !== '.' || (p === 'p' && m.t === s.e); let w;
  if (p === 'k' && Math.abs(m.t - m.f) === 2) w = m.t > m.f ? 'O-O' : 'O-O-O';
  else if (p === 'p') w = (took ? square(m.f)[0] + 'x' : '') + square(m.t) + (m.p ? '=' + NAMES[m.p] : '');
  else {
    const twins = moves(s).filter(o => o.t === m.t && o.f !== m.f && s.b[o.f] === s.b[m.f]), at = square(m.f);
    w = NAMES[p] + (!twins.length ? '' : !twins.some(o => (o.f & 7) === (m.f & 7)) ? at[0] : !twins.some(o => o.f >> 3 === m.f >> 3) ? at[1] : at) + (took ? 'x' : '') + square(m.t);
  }
  return w + (check(x) ? (moves(x).length ? '+' : '#') : '');
}
// a move as it arrives from outside: refused unless it is one of the possible ones
export function play(s, m) {
  const f = m && m.f, t = m && m.t; if (!Number.isInteger(f) || !Number.isInteger(t) || f < 0 || f > 63) fail('jugada');
  const L = moves(s, f).filter(o => o.t === t); if (!L.length) fail('jugada');
  const pick = L[0].p ? L.find(o => o.p === m.p) : L[0]; if (!pick) fail('corona');
  return { s: after(s, pick), m: pick, w: write(s, pick) };
}
