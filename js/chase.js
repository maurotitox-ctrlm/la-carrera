// The chase of the alien event, worked out by every page on its own from the seed the relay gives, so all the screens show the
// same one. Fixed steps, its own random numbers, and nothing but + - * / and square roots, which every browser computes alike.
// It knows nothing about drawing or clocks: alien.js asks for one step after another and shows them.
(() => {
const { T, W, H } = World, STEP = 50, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const foot = e => [e % W * T + 12, Math.floor(e / W) * T + 18], tile = q => Math.floor((q.y - 4) / T) * W + Math.floor(q.x / T);
const gap = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const facing = (a, b) => { const x = b.x - a.x, y = b.y - a.y; return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u'; };

// how he comes in, and where: a column of light, a hole in the air, the airlock, or simply being there when the lights flicker
const WAYS = [['light', [24, 14], [8, 14], [39, 14]], ['hole', [37, 8], [42, 22], [5, 26], [35, 37]], ['lock', [23, 37]], ['there', [24, 23], [16, 26]]];
const LIFT = 42, AIM = 15;   // steps he takes to lift someone, and to aim before that

function chase(o, cast) {   // o = {seed, kind, log: [[ms, id]], dark: ms before he appears}, cast = [{id, x, y, dir, bot}], in the same order everywhere. bot: runs and hides like the others, but he never takes it
  const rnd = dice(o.seed), map = new Uint8Array(W * H), boss = o.kind === 'emperador', mood = Math.floor(rnd() * 4), hurry = Math.min(1, 9 / Math.max(1, cast.length)), ev = [], spots = [];
  for (let e = 0; e < W * H; e++) map[e] = World.free(e % W, Math.floor(e / W)) ? 1 : 0;
  for (const r of World.ROOMS) for (const [a, b] of r.id === 'pasillo' ? [[.04, .5], [.35, .5], [.65, .5], [.96, .5]] : [[.5, .5], [.08, .1], [.92, .1], [.08, .92], [.92, .92]]) { const n = World.nearest(Math.floor(r.x + r.w * a), Math.floor(r.y + r.h * b)), e = n ? n[1] * W + n[0] : -1; if (e >= 0 && !spots.includes(e)) spots.push(e); }
  const way = WAYS[Math.floor(rnd() * WAYS.length)], gate = World.nearest(...way[1 + Math.floor(rnd() * (way.length - 1))]), [ax, ay] = foot(gate[1] * W + gate[0]);
  const pace = [44, 58, 48, 46][mood] * STEP / 1000, patience = [150, 130, 64, 140][mood] * hurry, reach = boss ? 130 : 112;   // slow and patient, brisk, one who vanishes and appears, or curious
  const A = { x: ax, y: ay, px: ax, py: ay, dir: 'd', m: 'enter', s: 0, path: [], t: null, since: 0, tries: 0, rest: 0, talk: 30, moving: false };
  const V = cast.map(c => { const lungs = 120 + rnd() * 110; return { id: c.id, bot: !!c.bot, x: c.x, y: c.y, px: c.x, py: c.y, dir: c.dir || 'u', m: 'work', s: 0, path: [], fear: 0, nerve: .7 + rnd() * .6, legs: 84 + rnd() * 22, lungs, wind: lungs, next: 0, last: 0, goal: -1, hit: 0, kick: 0, rest: 0, moving: false }; });
  let i = 0, over = 0, took = 0, scan = 0, near = null;   // near: how many tiles away from him every place is

  const set = (q, m) => { q.m = m; q.s = i; }, note = (k, ...ids) => ev.push({ i, k, ids });   // note: something to hear or to read
  const loose = v => !['held', 'gone', 'safe'].includes(v.m);
  function spread(e, shut) {   // walking distance from one tile to all the others
    const d = new Int16Array(W * H).fill(-1), q = [e]; d[e] = 0;
    for (let n = 0; n < q.length; n++) { const c = q[n], x = c % W, y = Math.floor(c / W); for (const [a, b] of SIDES) { const u = x + a, v = y + b, f = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && d[f] < 0 && map[f] && !(shut && shut(f))) { d[f] = d[c] + 1; q.push(f); } } }
    return d;
  }
  function trail(d, e) {   // tiles from e, without it, down to the centre of the field
    const P = []; while (d[e] > 0) { const x = e % W, y = Math.floor(e / W); let f = -1; for (const [a, b] of SIDES) { const c = (y + b) * W + x + a; if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H && d[c] === d[e] - 1) { f = c; break; } } if (f < 0) return []; P.push(f); e = f; }
    return P;
  }
  function clear(a, b, wide, ground) {   // a straight line between two points without a wall, or without furniture either
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 6)), s = wide ? 6 : 0, u = wide ? 4 : 0;
    for (let k = 0; k <= n; k++) { const x = a.x + dx * k / n, y = a.y - 4 + dy * k / n; for (const [p, q] of [[-s, -u], [s, -u], [-s, u], [s, u]]) if (!ground[Math.floor((y + q) / T) * W + Math.floor((x + p) / T)]) return false; }
    return true;
  }
  const see = (a, b) => clear(a, b, false, World.isFloor);
  function walk(q, len) {   // along its path, cutting the corners where there is room
    const spot = e => { const [x, y] = foot(e); return { x, y }; };
    while (q.path.length > 1 && clear(q, spot(q.path[1]), true, map)) q.path.shift();
    while (q.path.length && len > 0) {
      const g = spot(q.path[0]), dx = g.x - q.x, dy = g.y - q.y, d = Math.sqrt(dx * dx + dy * dy), ax = Math.abs(dx), ay = Math.abs(dy);
      if (d > .4) { q.moving = true; if (ax > ay * 1.2) q.dir = dx > 0 ? 'r' : 'l'; else if (ay > ax * 1.2) q.dir = dy > 0 ? 'd' : 'u'; else if (q.dir !== (dx > 0 ? 'r' : 'l') && q.dir !== (dy > 0 ? 'd' : 'u')) q.dir = dx > 0 ? 'r' : 'l'; }
      if (d <= len) { q.x = g.x; q.y = g.y; len -= d; q.path.shift(); } else { q.x += dx / d * len; q.y += dy / d * len; len = 0; }
    }
  }

  // -------------------------------------------------------------- him
  function choose() {   // the nearest on foot, and before anyone else whoever has not noticed him
    near = spread(tile(A)); let best = null, bd = 1e9; for (const v of V) if (loose(v) && !v.bot) { const d = near[tile(v)], k = (d < 0 ? 900 : d) + (v.m === 'work' ? 0 : 3); if (k < bd) { bd = k; best = v; } }
    A.t = best; A.since = i; A.tries = 0; A.path = []; set(A, best ? 'walk' : 'over'); if (!best) { over = i; note('over'); for (const v of V) if (loose(v)) { v.path = []; v.moving = false; set(v, 'hide'); } }
  }
  function pause(k) { set(A, 'look'); A.path = []; A.rest = Math.max(12, Math.round((18 + rnd() * 26) * hurry * (mood === 3 ? 1.6 : 1) * k)); }
  function appear(v) {   // out of nowhere, close to whoever he is after. The second time there is no escape
    if (!loose(v)) return choose(); const d = spread(tile(v)), L = []; for (let e = 0; e < W * H; e++) if (d[e] >= 3 && d[e] <= 5) { const [x, y] = foot(e); if (see({ x, y }, v)) L.push(e); }
    const far = L.filter(e => { const [x, y] = foot(e); return gap({ x, y }, v) > 60; }), P = far.length ? far : L, ahead = v.path.find(e => P.includes(e)), e = ahead >= 0 ? ahead : P.length ? P[Math.floor(rnd() * P.length)] : tile(v); [A.x, A.y] = foot(e); A.px = A.x; A.py = A.y; A.dir = facing(A, v); near = spread(tile(A)); set(A, 'in'); note('in');
    if (A.tries) { v.path = []; set(v, 'trip'); note('trip', v.id); } A.tries++;
  }
  function prowl(v) {
    if (!loose(v)) return choose(); const tin = !scan && V.find(q => q.bot && loose(q) && gap(A, q) < reach && see(A, q)); if (tin) { scan = 1; note('scan', tin.id); }   // he looks it over once and goes on
    const prey = gap(A, v) < reach && see(A, v) ? v : V.find(q => q !== v && !q.bot && loose(q) && gap(A, q) < reach * .7 && see(A, q));   // or whoever runs into him
    if (prey) { A.t = prey; A.path = []; A.dir = facing(A, prey); set(A, 'aim'); prey.path = []; set(prey, 'held'); note('aim', prey.id); return; }
    if (i - A.since > patience) { set(A, 'out'); note('out'); return; }
    if ((i - A.s) % 8 === 1) A.path = trail(spread(tile(v)), tile(A));
    walk(A, pace * (1 + Math.min(.6, (i - A.since) / 300))); if (--A.talk <= 0) { A.talk = 60 + Math.floor(rnd() * 90); note('talk'); }
  }
  function hunter() {
    const n = i - A.s, v = A.t;
    if (A.m === 'enter') { if (n >= 56) { pause(1); note('talk'); } }
    else if (A.m === 'look') { A.dir = 'dlrd'[Math.min(3, Math.floor(n * 4 / A.rest))]; if (n >= A.rest) choose(); }
    else if (A.m === 'walk') prowl(v);
    else if (A.m === 'aim') { if (v.m !== 'held') pause(1); else if (n >= AIM) { set(A, 'pull'); note('beam', v.id); } }
    else if (A.m === 'pull') { if (v.m !== 'held') pause(1); else if (n >= LIFT) { set(v, 'gone'); took++; note('gone', v.id); pause(1); } }
    else if (A.m === 'out') { if (n >= 12) appear(v); }
    else if (A.m === 'in' && n >= 12) { A.since = i; set(A, 'walk'); }
  }

  // -------------------------------------------------------------- the others
  function plan(v) {   // somewhere far from him, without passing beside him, and not where everyone else is going
    v.last = i; const e = tile(v), here = near[e], d = spread(e, here >= 0 && here <= 2 ? null : c => near[c] >= 0 && near[c] <= 2); let best = -1, top = -1e9;
    for (const c of spots) if (d[c] > 0) { const far = near[c] < 0 ? 40 : near[c], s = Math.min(far, 34) - d[c] * .3 - (far < d[c] ? 10 : 0) - V.filter(q => q !== v && loose(q) && q.goal === c).length * 5 + rnd() * 10; if (s > top) { top = s; best = c; } }
    if (best < 0 || (near[best] >= 0 && near[best] <= Math.max(6, here))) { v.path = []; v.goal = -1; v.rest = 24 + Math.floor(rnd() * 20); set(v, 'hide'); return; }   // cornered
    v.goal = best; v.path = [best, ...trail(d, best).slice(0, -1)].reverse(); v.next = i + 40 + Math.floor(rnd() * 40);
  }
  const run = v => { set(v, 'run'); plan(v); }, stir = v => V.some(q => q !== v && (q.m === 'run' || q.m === 'start') && gap(q, v) < 88);   // stir: someone runs beside them
  function soul(v) {
    const n = i - v.s, d = near[tile(v)], seen = A.m !== 'out' && d >= 0 && d <= 9 && see(A, v);
    if (v.m === 'work') { if (seen && i > 24) v.fear += .055 * v.nerve; if (stir(v)) v.fear += .04 * v.nerve; if (took) v.fear += .0035; if (v.fear >= 1) { v.rest = 8 + Math.floor(rnd() * 10); v.dir = facing(v, A); set(v, 'start'); note('fright', v.id); } }
    else if (v.m === 'start') { if (n >= v.rest) run(v); }
    else if (v.m === 'bump') { if (n <= 5) { const to = { x: v.x + v.kick / 5, y: v.y }; if (clear(to, to, true, map)) v.x = to.x; } if (n >= 15) run(v); }
    else if (v.m === 'trip') { if (n >= 60) run(v); }
    else if (v.m === 'hide') { v.wind = Math.min(v.lungs, v.wind + 1.5); if (n >= v.rest && (seen || (d >= 0 && d <= 6) || stir(v))) run(v); }
    else if (v.m === 'run') { if (!v.path.length) { if (seen || (d >= 0 && d <= 12)) plan(v); else { v.goal = -1; v.rest = 20; set(v, 'hide'); } } else if (i >= v.next || (d >= 0 && d <= 4 && i >= v.last + 14)) plan(v); if (v.m === 'run') { walk(v, (v.wind > 0 ? v.legs : v.legs * .56) * STEP / 1000); v.wind--; } }
  }
  function crash() {   // two who run into each other
    for (let a = 0; a < V.length; a++) for (let b = a + 1; b < V.length; b++) { const p = V[a], q = V[b]; if (p.m !== 'run' || q.m !== 'run' || i < p.hit || i < q.hit || Math.abs(p.x - q.x) > 12 || Math.abs(p.y - q.y) > 9) continue;
      const k = p.x <= q.x ? -1 : 1; p.kick = k * 8; q.kick = -k * 8; p.dir = k < 0 ? 'r' : 'l'; q.dir = k < 0 ? 'l' : 'r'; for (const v of [p, q]) { v.path = []; v.hit = i + 90; set(v, 'bump'); } note('bump', p.id, q.id); }
  }
  function step() {
    i++; for (const q of [A, ...V]) { q.px = q.x; q.py = q.y; q.moving = false; } if (!near || i % 5 === 0) near = spread(tile(A));
    for (const [ms, id] of o.log) if (ms <= o.dark + i * STEP) { const v = V.find(q => q.id === id); if (v && v.m !== 'gone' && v.m !== 'safe') set(v, 'safe'); }   // their owner connected
    hunter(); for (const v of V) soul(v); crash();
  }
  return { A, V, ev, way: way[0], mood, boss, to(n) { while (i < n && !over) step(); }, get i() { return i; }, get over() { return over; } };
}
window.Chase = { run: chase, STEP, LIFT, AIM, gap, facing };
})();
