// The raid aboard his ship: the rules of the fight, without drawing, sound or clock of their own. asalto.js shows it.
// Three shields hold the cells shut. With them down the gate opens, he comes in person, and while they fight he takes the others
// away: whoever goes aboard can bring back one person, never all. Fixed steps and a seed, so that a test can play it by itself.
(() => {
const T = 24, W = 44, H = 39, STEP = 1 / 60, LIMIT = 300, LEAST = 77, SPEED = 122, HOLD = 3.2;   // s: how long it lasts at most, and the least before anybody can be freed (the relay refuses less); px a second; s to open a cell
const ROOMS = [
  { id: 'hangar', name: 'Hangar', x: 17, y: 30, w: 10, h: 8 }, { id: 'nudo', name: 'Nudo central', x: 14, y: 15, w: 16, h: 11 }, { id: 'motor', name: 'Motores', x: 2, y: 14, w: 10, h: 13 },
  { id: 'lab', name: 'Laboratorio', x: 32, y: 14, w: 10, h: 13 }, { id: 'celdas', name: 'Celdas', x: 12, y: 1, w: 20, h: 11 },
];
const DOORS = [[20, 26, 4, 4], [12, 19, 2, 3], [30, 19, 2, 3], [20, 12, 4, 3]], GATE = [[20, 13], [21, 13], [22, 13], [23, 13]];
const PILLARS = [[17, 18], [26, 18], [17, 22], [26, 22], [5, 17], [8, 23], [35, 23], [38, 17], [15, 5], [28, 5], [16, 9], [27, 9], [19, 33], [24, 33]];
const NODES = [[4, 20, [[4, 16], [4, 24]]], [39, 20, [[39, 16], [39, 24]]], [22, 17, [[15, 16], [28, 16]]]];   // each shield and the two turrets that feed it
const NESTS = [[3, 15], [10, 25], [40, 25], [33, 15], [15, 25], [28, 25], [18, 31], [25, 31]], STANDS = [[22, 4], [14, 3], [29, 3], [14, 10], [29, 10], [22, 7]];   // where help comes out of, and where he appears
const GIFTS = [['vida', 3, 26], ['vida', 40, 15], ['vida', 13, 11], ['vida', 30, 11], ['carga', 10, 15], ['carga', 33, 26], ['carga', 22, 24], ['carga', 22, 10], ['carga', 18, 36]];
const KIND = {
  dron: { hp: 24, r: 9, v: 76, see: 430, wait: [1.4, 2.5], shot: 155, hurt: 8, keep: 105 }, gris: { hp: 56, r: 10, v: 58, see: 470, wait: [1.2, 2.2], shot: 190, hurt: 11, keep: 135 },
  torreta: { hp: 60, r: 10, v: 0, see: 330, wait: [2, 3], shot: 215, hurt: 7, burst: 3 }, nodo: { hp: 150, r: 13, v: 0 }, jefe: { hp: 860, r: 16, v: 64, see: 900, keep: 150 },
};
const floor = new Uint8Array(W * H);
for (const [x, y, w, h] of [...ROOMS.map(r => [r.x, r.y, r.w, r.h]), ...DOORS]) for (let j = y; j < y + h; j++) floor.fill(1, j * W + x, j * W + x + w);
for (const [x, y] of PILLARS) floor[y * W + x] = 0;
const tile = (x, y) => Math.floor(y / T) * W + Math.floor(x / T), mid = n => n * T + 12, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function run({ seed, who, others = [] }) {   // who: the one they came for; others: whoever else he has, who will not come back tonight
  const rnd = dice(seed), between = (a, b) => a + (b - a) * rnd(), shut = new Map(), gate = { k: 'puerta', hp: Infinity };   // shut: tile -> what stands in the way
  const P = { x: 22 * T, y: 36 * T, a: -Math.PI / 2, hp: 100, ammo: 48, gun: 0, hurt: 0, walk: 0, moving: false };
  let E = [], shots = [], gifts = GIFTS.map(([k, x, y]) => ({ k, x: mid(x), y: mid(y) })), ev = [], stage = 'nodos', t = 0, n = 0, uid = 0, next = 11, dark = 0, hold = 0, end = '', field = null, kills = 0;
  const row = [who, ...others].slice(0, 9), cells = row.map((id, i) => ({ id, x: mid(22 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 2), y: mid(1), gone: false }));   // theirs in the middle
  const note = (k, o = {}) => ev.push({ k, ...o }), open = (x, y) => { const e = tile(x, y); return x >= 0 && y >= 0 && x < W * T && y < H * T && !!floor[e] && !shut.has(e); };
  const fits = (x, y, r) => open(x - r, y - r) && open(x + r, y - r) && open(x - r, y + r) && open(x + r, y + r);
  const slide = (q, dx, dy, r) => { const x = q.x, y = q.y; if (fits(q.x + dx, q.y, r)) q.x += dx; if (fits(q.x, q.y + dy, r)) q.y += dy; return Math.hypot(q.x - x, q.y - y); };
  const sight = (a, b) => { const d = gap(a, b), m = Math.ceil(d / 6); for (let i = 1; i < m; i++) if (!open(a.x + (b.x - a.x) * i / m, a.y + (b.y - a.y) * i / m)) return false; return true; };
  function add(k, x, y, o) { const K = KIND[k], e = { id: ++uid, k, x, y, hp: K.hp, r: K.r, wait: between(.7, 1.6), aim: 0, more: 0, hit: 0, awake: false, side: rnd() < .5 ? -1 : 1, turn: 0, born: t, dir: Math.PI / 2, ...o }; E.push(e); return e; }
  for (const e of GATE) shut.set(e[1] * W + e[0], gate); for (const c of cells) shut.set(tile(c.x, c.y), { k: 'celda', hp: Infinity });   // nobody walks through a cell
  NODES.forEach(([x, y, guns]) => { const q = add('nodo', mid(x), mid(y)); for (const [a, b] of guns) add('torreta', mid(a), mid(b), { feeds: q.id }); });
  for (const [x, y] of [[8, 20], [35, 20], [18, 20], [25, 20]]) add('gris', mid(x), mid(y)); for (const [x, y] of [[7, 16], [36, 25], [22, 21]]) add('dron', mid(x), mid(y));

  function spread(x, y) {   // walking distance from there to every tile
    const d = new Int16Array(W * H).fill(-1), q = [tile(x, y)]; d[q[0]] = 0;
    for (let i = 0; i < q.length; i++) for (const s of [1, -1, W, -W]) { const f = q[i] + s; if (d[f] < 0 && floor[f] && !shut.has(f)) { d[f] = d[q[i]] + 1; q.push(f); } }
    return d;
  }
  function down(d, q) { const e = tile(q.x, q.y); let best = -1, b = d[e] < 0 ? 1e9 : d[e]; for (const s of [1, -1, W, -W]) if (d[e + s] >= 0 && d[e + s] < b) { b = d[e + s]; best = e + s; } return best < 0 ? null : { x: mid(best % W), y: mid(Math.floor(best / W)) }; }   // the next tile towards the centre of the field
  function ray(x, y, a, max) { const c = Math.cos(a) * 3, s = Math.sin(a) * 3; for (let d = 0; d < max; d += 3) { x += c; y += s; if (!open(x, y)) return { d, x: x - c, y: y - s, block: shut.get(tile(x, y)) }; } return { d: max, x, y }; }

  // ---------------------------------------------------------------- what they do
  function fire(help) {
    if (P.gun > 0) return; const full = P.ammo > 0; if (full) P.ammo--; P.gun = full ? .29 : .7; const w = ray(P.x, P.y, P.a, 900), c = Math.cos(P.a), s = Math.sin(P.a), hurt = full ? 14 : 7; let hit = null, far = w.d;
    for (const e of E) { const dx = e.x - P.x, dy = e.y - P.y, d = dx * c + dy * s; if (d > 0 && d < far && Math.abs(dy * c - dx * s) < e.r + (help ? 6 : 2)) { far = d; hit = e; } }
    note('tiro', { x: P.x + c * far, y: P.y + s * far, full, hit: hit && hit.id }); if (hit) wound(hit, hurt); else if (w.block && w.block.hp < 1e9) { w.block.hp -= hurt; w.block.hit = .12; if (w.block.hp <= 0) fell(w.block); }
  }
  const fed = e => e.k === 'nodo' && E.some(q => q.feeds === e.id);
  function wound(e, d) { e.awake = true; if (fed(e) || (e.k === 'jefe' && e.m === 'escudo')) return note('rebota', { x: e.x, y: e.y, id: e.id }); e.hp -= d; e.hit = .12; if (e.hp <= 0) kill(e); }
  function kill(e) {
    E = E.filter(q => q !== e); kills++; note('cae', { x: e.x, y: e.y, who: e.k }); if (e.k === 'jefe') return leave(e); if (e.k === 'torreta' && !E.some(q => q.feeds === e.feeds)) note('expuesto', { id: e.feeds });
    if (e.k === 'nodo') { const left = E.filter(q => q.k === 'nodo').length; note('nodo', { left }); gifts.push({ k: 'vida', x: e.x, y: e.y }); if (left) { help(2, 1); next = Math.min(next, t + 9); } else { for (const g of GATE) shut.delete(g[1] * W + g[0]); field = null; stage = 'celdas'; note('abre'); help(2, 1); } return; }
    if (e.k !== 'torreta' ? rnd() < .4 : true) gifts.push({ k: rnd() < .16 ? 'vida' : 'carga', x: e.x, y: e.y });
  }
  function hurt(d) { P.hp = Math.max(0, P.hp - d); P.hurt = .45; note('herida'); if (!P.hp && !end) { end = 'caes'; note('fin', { end }); } }

  // ---------------------------------------------------------------- what he does
  const alive = () => E.filter(e => e.k === 'dron' || e.k === 'gris');
  function born(k, L, o) {   // out of their sight, if there is where
    const d = L.map(([x, y]) => ({ x: mid(x), y: mid(y) })).filter(q => fits(q.x, q.y, 8) && gap(q, P) > 90), out = d.filter(q => !sight(q, P)), at = (out.length ? out : d).sort((a, b) => gap(a, P) - gap(b, P)).slice(0, 3); if (!at.length) return null;
    const q = at[Math.floor(rnd() * at.length)], e = add(k, q.x + between(-5, 5), q.y + between(-5, 5), { awake: true, ...o }); note('llega', { x: e.x, y: e.y, who: k }); return e;
  }
  function help(drones, greys) { const L = stage === 'jefe' || stage === 'libre' ? STANDS : NESTS; for (let i = 0; i < drones + greys; i++) if (alive().length < 10) born(i < drones ? 'dron' : 'gris', L); }
  function fell(b) { for (const e of b.tiles) shut.delete(e); field = null; note('roto', { x: b.x, y: b.y }); }
  function wall(tiles) {   // a wall of light across a way through
    const L = tiles.map(([x, y]) => y * W + x); if (L.some(e => !floor[e] || shut.has(e) || tile(P.x, P.y) === e || E.some(q => tile(q.x, q.y) === e)) || tiles.some(([x, y]) => Math.hypot(mid(x) - P.x, mid(y) - P.y) < 40)) return false;
    const b = { k: 'muro', hp: 98, hit: 0, tiles: L, x: tiles.reduce((s, q) => s + mid(q[0]), 0) / tiles.length, y: tiles.reduce((s, q) => s + mid(q[1]), 0) / tiles.length, flat: tiles[0][1] === tiles[1][1], long: tiles.length * T }; for (const e of L) shut.set(e, b); field = null; note('muro', { x: b.x, y: b.y }); return true;
  }
  const WAYS = [[[20, 28], [21, 28], [22, 28], [23, 28]], [[13, 19], [13, 20], [13, 21]], [[30, 19], [30, 20], [30, 21]]];
  function plan() {   // every little while, something else
    const left = E.filter(q => q.k === 'nodo').length, r = rnd(); next = t + between(12, 18) - (3 - left) * 2;
    if (r < .24 && dark <= 0) { dark = 8; note('apagon'); help(1, 1); } else if (r < .5 && wall(WAYS[Math.floor(rnd() * 3)])) help(1, 0); else if (r < .72) { note('flanco'); help(3, 0); } else { note('refuerzo'); help(1, 2); }
  }
  function shoot(e, a, v, d, r = 5) { shots.push({ x: e.x + Math.cos(a) * (e.r + 2), y: e.y + Math.sin(a) * (e.r + 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, r, big: e.k === 'jefe', born: t }); }
  function walk(e, v, keep, seen, dt) {
    const d = gap(e, P); let x = 0, y = 0; if (seen) { const ux = (P.x - e.x) / (d || 1), uy = (P.y - e.y) / (d || 1), k = d > keep * 1.25 ? 1 : d < keep * .7 ? -1 : 0; if ((e.turn -= dt) <= 0) { e.turn = between(.8, 2); if (rnd() < .6) e.side *= -1; } x = ux * k - uy * e.side * .8; y = uy * k + ux * e.side * .8; }
    else { const q = field && down(field, e); if (!q) return; x = q.x - e.x; y = q.y - e.y; } const m = Math.hypot(x, y) || 1; e.dir = Math.atan2(y, x); if (slide(e, x / m * v * dt, y / m * v * dt, 7) < v * dt * .3) e.side *= -1;
    for (const q of E) if (q !== e && q.k !== 'nodo' && q.k !== 'torreta') { const g = gap(e, q); if (g > 0 && g < 18) slide(e, (e.x - q.x) / g * 26 * dt, (e.y - q.y) / g * 26 * dt, 7); }
  }
  function think(e, dt) {
    const K = KIND[e.k]; e.hit = Math.max(0, e.hit - dt); if (e.k === 'nodo') return; if (e.k === 'jefe') return boss(e, dt); const seen = gap(e, P) < K.see && sight(e, P); if (seen) e.awake = true; if (!e.awake) return;
    if (e.aim > 0) { if ((e.aim -= dt) <= 0) { shoot(e, Math.atan2(P.y - e.y, P.x - e.x) + between(-.05, .05), K.shot, K.hurt); note('dispara', { x: e.x, y: e.y, who: e.k }); if (!e.more && K.burst) e.more = K.burst; if (e.more > 1) { e.more--; e.aim = .15; } else e.more = 0; } return; }   // it stops to aim first, and that is when to step aside
    if (seen && (e.wait -= dt) <= 0) { e.wait = between(...K.wait); e.aim = .36; e.dir = Math.atan2(P.y - e.y, P.x - e.x); return; } if (K.v) walk(e, K.v, K.keep, seen, dt); else if (seen) e.dir = Math.atan2(P.y - e.y, P.x - e.x);
  }
  function lose(k) { const L = cells.filter(c => c.id !== who && !c.gone).slice(0, k); for (const c of L) c.gone = true; if (L.length) note('lleva', { ids: L.map(c => c.id) }); }   // he goes on with what he came for
  function jump(e) { const L = STANDS.map(([x, y]) => ({ x: mid(x), y: mid(y) })).filter(q => gap(q, P) > 80 && gap(q, e) > 60), q = L[Math.floor(rnd() * L.length)]; note('salta', { x: e.x, y: e.y }); if (q) { e.x = q.x; e.y = q.y; } note('llega', { x: e.x, y: e.y, who: 'jefe' }); }
  function boss(e, dt) {
    const seen = sight(e, P), at = Math.atan2(P.y - e.y, P.x - e.x); e.dir = at;
    if (e.m === 'escudo') { e.s -= dt; if (e.s <= 0 || (e.s < 8 && !alive().length)) { e.m = ''; e.wait = .7; note('baja', { x: e.x, y: e.y }); } return; }
    if (e.marks.length && e.hp / KIND.jefe.hp <= e.marks[0]) { e.marks.shift(); e.m = 'escudo'; e.s = 11; e.aim = e.pull = 0; jump(e); note('escudo', { x: e.x, y: e.y }); lose(Math.ceil(others.length / 3)); help(2 + (e.marks.length < 2), 1); if (e.marks.length === 1) { dark = 9; note('apagon'); } const y = Math.round(P.y / T); if (e.marks.length !== 2) for (const [a, b] of [[20, y - 3], [20, y + 3]]) if (b > 3 && b < 11 && wall([[a, b], [a + 1, b], [a + 2, b], [a + 3, b]])) break; return; }
    if (e.pull > 0) { e.pull -= dt; if (seen) { slide(P, -Math.cos(at) * 78 * dt, -Math.sin(at) * 78 * dt, 7); if (gap(e, P) < 44) { hurt(16); e.pull = 0; } } else e.pull = 0; return; }   // his tool pulls; behind a pillar it lets go
    if (e.aim > 0) {
      if ((e.aim -= dt) > 0) return; if (e.next === 'rayo') { if (seen) { e.pull = 1.7; note('rayo', { x: e.x, y: e.y }); } return; } note('dispara', { x: e.x, y: e.y, who: 'jefe' });
      if (e.next === 'anillo') for (let i = 0; i < 16; i++) shoot(e, at + i * Math.PI / 8, 135, 10, 6); else for (let i = -2; i <= 2; i++) shoot(e, at + i * .17, 205, 11, 6); return;
    }
    if ((e.wait -= dt) <= 0) { const r = rnd(); e.wait = between(.9, 1.7) - (2 - Math.min(2, e.marks.length)) * .2; if (!seen || r > .82) { jump(e); e.next = 'anillo'; e.aim = .55; } else { e.next = r < .46 ? 'abanico' : r < .64 ? 'anillo' : 'rayo'; e.aim = .5; note('apunta', { x: e.x, y: e.y, what: e.next }); } return; }
    walk(e, KIND.jefe.v, KIND.jefe.keep, seen, dt);
  }
  function leave(e) { stage = 'libre'; dark = 0; shots = []; lose(99); note('retira', { x: e.x, y: e.y }); next = t + 4; help(2, 1); }   // beaten, not dead: he goes with all the others, and leaves one behind

  // ---------------------------------------------------------------- one step. o = {a: where they look, f: forward, s: sideways, -1 to 1, fire, use, help: aiming with a finger}
  function step(o = {}) {
    if (end) return; const dt = STEP; t += dt; n++; if (o.a != null) P.a = o.a; P.gun = Math.max(0, P.gun - dt); P.hurt = Math.max(0, P.hurt - dt); dark = Math.max(0, dark - dt); for (const b of new Set(shut.values())) if (b.hit) b.hit = Math.max(0, b.hit - dt);
    let f = o.f || 0, s = o.s || 0; const m = Math.hypot(f, s), c = Math.cos(P.a), q = Math.sin(P.a); P.moving = m > .05; if (P.moving) { const v = SPEED * dt / Math.max(1, m); P.walk += slide(P, (c * f - q * s) * v, (q * f + c * s) * v, 7); }
    if (!field || n % 12 === 0) field = spread(P.x, P.y); if (o.fire) fire(o.help); for (const e of [...E]) if (E.includes(e)) think(e, dt);
    for (const b of shots) { b.x += b.vx * dt; b.y += b.vy * dt; if (!open(b.x, b.y)) { b.dead = true; note('chispa', { x: b.x, y: b.y }); } else if (gap(b, P) < b.r + 6) { b.dead = true; hurt(b.d); } } shots = shots.filter(b => !b.dead);
    gifts = gifts.filter(g => { if (gap(g, P) > 17 || (g.k === 'vida' && P.hp >= 100) || (g.k === 'carga' && P.ammo >= 99)) return true; if (g.k === 'vida') P.hp = Math.min(100, P.hp + 24); else P.ammo = Math.min(99, P.ammo + 14); note('toma', { what: g.k }); return false; });
    if (stage === 'nodos' && t > next) plan();
    if (stage === 'celdas' && P.y < 11 * T) { stage = 'jefe'; for (const g of GATE) shut.set(g[1] * W + g[0], gate); field = null; E = E.filter(e => e.y < 12 * T); add('jefe', mid(22), mid(4), { awake: true, m: '', marks: [.75, .5, .25], pull: 0, s: 0, next: '', wait: 1.6 }); note('jefe'); }   // the gate shuts behind
    if (stage === 'libre') { if (t > next) { next = t + 7; help(2, 0); } const g = cells[0], near = Math.hypot(P.x - g.x, P.y - g.y - 14) < 40; hold = near && o.use ? Math.min(HOLD, hold + dt) : Math.max(0, hold - dt * 2); if (hold >= HOLD && t >= LEAST) { end = 'salva'; note('fin', { end }); } }
    if (!end && t > LIMIT) { end = 'tarde'; note('fin', { end }); }
  }
  // the way to a place, for the arrow that shows it: the next tile, or nothing when it is shut
  const way = (x, y) => { const d = spread(x, y); return d[tile(P.x, P.y)] < 0 ? null : down(d, P); };
  function goal() {   // what to do now, and where
    if (stage === 'libre') return { k: 'libre', x: cells[0].x, y: cells[0].y + 20 }; if (stage === 'jefe') { const e = E.find(q => q.k === 'jefe'); return { k: e.m === 'escudo' ? 'escudo' : 'jefe', x: e.x, y: e.y }; } if (stage === 'celdas') return { k: 'celdas', x: mid(22), y: mid(9) };
    const q = E.filter(e => e.k === 'nodo').sort((a, b) => gap(a, P) - gap(b, P))[0], g = E.filter(e => e.feeds === q.id).sort((a, b) => gap(a, P) - gap(b, P))[0]; return { k: g ? 'torreta' : 'nodo', x: (g || q).x, y: (g || q).y, id: (g || q).id };
  }
  return { P, cells, who, step, sight, way, goal, fed, open, take: () => { const L = ev; ev = []; return L; }, walls: () => [...new Set(shut.values())].filter(b => b.k === 'muro'), get E() { return E; }, get shots() { return shots; }, get gifts() { return gifts; }, get stage() { return stage; }, get t() { return t; }, get dark() { return dark; }, get hold() { return hold / HOLD; }, get end() { return end; }, get kills() { return kills; }, get shutGate() { return shut.get(GATE[0][1] * W + GATE[0][0]) === gate; }, get nodes() { return E.filter(e => e.k === 'nodo').length; } };
}
window.Raid = { run, T, W, H, ROOMS, DOORS, PILLARS, GATE, KIND, STEP, LIMIT, LEAST, floor };
})();
