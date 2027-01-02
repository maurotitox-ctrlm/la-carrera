// The fight inside the station: its rules, without drawing, sound or clock of their own. asalto.js shows it.
// He holds whoever he can take tonight in beams of light, each in a different room, and his ship lifts them one after another. Whoever goes
// out takes one of two guns, breaks a beam, and keeps that companion out of his hands when he comes back for them in person. One is saved at
// most; what becomes of the others depends on how it is played. Fixed steps and a seed, so that a test can play it by itself.
(() => {
const { T } = World, STEP = 1 / 60, SPEED = 122, MOST = 8, LIMIT = 390, HOLD = 5, GRIP = 95, HARD = 1.5;   // px a second; companions with a beam of their own; s it lasts at most; s he needs to take somebody back, and how much he must be hurt meanwhile to let go; how much everything hurts
const START = { x: 6 * T, y: 22 * T + 12 }, RACK = [['escopeta', 4, 19], ['raygun', 7, 19]];   // the wardrobe, and the two guns at both sides of its door
const SITES = [['sala', 23, 24], ['tribunal', 7, 7], ['salon', 12, 41], ['puente', 24, 7], ['esclusa', 24, 36], ['arca', 42, 22], ['observatorio', 37, 5], ['archivo', 35, 36]], CLOSE = ['sala', 'tribunal', 'salon'];
const FORMS = ['defensa', 'soporte', 'ofensiva'];   // what each beam has around it: a shield fed by turrets, somebody who mends, or plain force
const KIND = {
  dron: { hp: 24, r: 9, v: 80, see: 430, wait: [1.4, 2.5], shot: 194, hurt: 7, keep: 105 }, gris: { hp: 58, r: 10, v: 58, see: 470, wait: [1.2, 2.2], shot: 238, hurt: 10, keep: 135 },
  bruto: { hp: 190, r: 13, v: 46, see: 430, hurt: 20, keep: 26 }, medico: { hp: 46, r: 9, v: 74, see: 470, keep: 190, cure: 15 },
  torreta: { hp: 62, r: 10, v: 0, see: 330, wait: [2, 3], shot: 269, hurt: 7, burst: 3 }, emisor: { hp: 320, r: 12, v: 0 }, jefe: { hp: 1800, r: 16, v: 64, see: 900, keep: 150 },
};
const GUN = {   // one is for close up and has to be loaded; the other reaches everywhere and gets too hot
  escopeta: { mag: 2, spare: 18, top: 30, more: 6, gap: .34, load: 1.07, pellets: 9, spread: .095, hurt: 8.2 },
  raygun: { gap: .17, heat: .088, cool: .5, hot: 1.7, hurt: 16, splash: 30 },
};
const FLESH = ['gris', 'bruto', 'jefe'], MOVES = ['dron', 'gris', 'bruto', 'medico'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mid = n => n * T + 12, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// a place to fight in: its floor and its rooms, where they begin, the guns, and the tiles that shut each passage
function site({ W, H, isFloor, ROOMS, DOORS, free }, start, rack) { const zone = new Int8Array(W * H).fill(-1); ROOMS.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) zone.fill(i, y * W + r.x, y * W + r.x + r.w); }); return { W, H, isFloor, ROOMS, free, start, rack, zone, WAYS: DOORS.map(([x, y, w]) => (w > 1 ? [[x, y + 1], [x + 1, y + 1]] : [[x, y], [x, y + 1]])) }; }
const STATION = site(World, START, RACK);

function run({ seed, crew = [], at = STATION, script = null, net = null }) {   // net: what is shared with whoever else is fighting (escuadra.js)
    // crew: whoever he can take, in any order; at: where; script: what happens there when it is not the station (emperador.js)
  const { W, H, isFloor, ROOMS, zone, WAYS } = at, tile = (x, y) => Math.floor(y / T) * W + Math.floor(x / T), rnd = dice(seed), between = (a, b) => a + (b - a) * rnd(), some = L => L[Math.floor(rnd() * L.length)], mix = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
  const ground = Uint8Array.from({ length: W * H }, (_, e) => (at.free(e % W, Math.floor(e / W)) ? 1 : 0)), shut = new Map(), taken = new Set();   // shut: tile -> the wall of light across it; taken: where a beam stands
  const P = { ...at.start, a: -Math.PI / 2, hp: 100, arm: '', mag: 0, spare: 0, load: 0, grow: 0, heat: 0, hot: 0, cold: 0, gun: 0, hurt: 0, walk: 0, moving: false };
  let E = [], shots = [], gifts = [], ev = [], stage = 'arma', out = 0, t = 0, n = 0, uid = 0, next = 0, dark = 0, end = '', fate = null, field = null, kills = 0, mate = null, back = 0, scar = 0, target = null, stands = [], base = 0, last = 0;   // mate: whoever was freed; back: when he comes for them; scar: how he left the last time
  const note = (k, o = {}) => { ev.push({ k, ...o }); if (net) net.note(k, o); }, air = (x, y) => { const e = tile(x, y); return x >= 0 && y >= 0 && x < W * T && y < H * T && !!isFloor[e] && !shut.has(e); };   // shots and looks pass over the furniture, people do not
  const open = (x, y) => { const e = tile(x, y); return air(x, y) && !!ground[e] && !taken.has(e); }, fits = (x, y, r) => open(x - r, y - r) && open(x + r, y - r) && open(x - r, y + r) && open(x + r, y + r);
  const slide = (q, dx, dy, r) => { const x = q.x, y = q.y; if (fits(q.x + dx, q.y, r)) q.x += dx; if (fits(q.x, q.y + dy, r)) q.y += dy; return Math.hypot(q.x - x, q.y - y); };
  const sight = (a, b) => { const d = gap(a, b), m = Math.ceil(d / 6); for (let i = 1; i < m; i++) if (!air(a.x + (b.x - a.x) * i / m, a.y + (b.y - a.y) * i / m)) return false; return true; };
  function spread(x, y) {   // walking distance from there to every tile
    const d = new Int16Array(W * H).fill(-1), q = [tile(x, y)]; d[q[0]] = 0;
    for (let i = 0; i < q.length; i++) for (const s of [1, -1, W, -W]) { const f = q[i] + s; if (f >= 0 && f < W * H && d[f] < 0 && ground[f] && !taken.has(f) && !shut.has(f)) { d[f] = d[q[i]] + 1; q.push(f); } }
    return d;
  }
  function down(d, q) { const e = tile(q.x, q.y); let best = -1, b = d[e] < 0 ? 1e9 : d[e]; for (const s of [1, -1, W, -W]) if (d[e + s] >= 0 && d[e + s] < b) { b = d[e + s]; best = e + s; } return best < 0 ? null : { x: mid(best % W), y: mid(Math.floor(best / W)) }; }   // the next tile towards the centre of the field
  function ray(x, y, a, max) { const c = Math.cos(a) * 3, s = Math.sin(a) * 3; for (let d = 0; d < max; d += 3) { x += c; y += s; if (!air(x, y)) return { d, x: x - c, y: y - s, block: shut.get(tile(x, y)) }; } return { d: max, x, y }; }
  function add(k, x, y, o) { const K = KIND[k], e = { id: ++uid, k, x, y, hp: K.hp, full: K.hp, r: K.r, wait: between(.7, 1.6), aim: 0, more: 0, hit: 0, awake: false, side: rnd() < .5 ? -1 : 1, turn: 0, rush: 0, born: t, dir: Math.PI / 2, pod: null, ...o }; E.push(e); return e; }

  // ---------------------------------------------------------------- where everybody is
  const wide = (x, y) => { for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (!ground[(y + v) * W + x + u]) return false; return true; };
  const roomy = (x, y) => { const z = zone[y * W + x]; for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && zone[(y + j) * W + x + i] === z && wide(x + i, y + j)) return [x + i, y + j]; return [x, y]; };
  const spots = (z, c, a, b) => { const L = []; for (let e = 0; e < W * H; e++) if (zone[e] === z && ground[e] && !taken.has(e)) { const q = { x: mid(e % W), y: mid(Math.floor(e / W)) }, d = gap(q, c); if (d >= a && d <= b && fits(q.x, q.y, 8)) L.push(q); } return L; };
  const all = mix(crew), row = all.slice(0, MOST), rest = all.slice(MOST), from = spread(at.start.x, at.start.y), close = some(CLOSE), forms = mix(FORMS), every = row.length > 1 ? clamp(170 / (row.length - 1), 22, 34) : 0;   // rest: more than there are rooms; those he takes without a fight
  const pods = [SITES.find(s => s[0] === close), ...mix(SITES.filter(s => s[0] !== close))].slice(0, row.length).map(([room, x, y]) => { const [a, b] = roomy(x, y); return { room, a, b, d: from[b * W + a] }; }).sort((p, q) => p.d - q.d)
    .map((q, i) => { const left = (row.length > 1 ? 80 : 100) + i * every; return { id: row[i], room: q.room, form: forms[i % 3], x: mid(q.a), y: mid(q.b), z: zone[q.b * W + q.a], left, span: left, st: 'held', e: 0 }; });   // the nearest is the first one the ship lifts
  for (const q of pods) taken.add(tile(q.x, q.y));
  for (const q of pods) {
    const e = add('emisor', q.x + (rnd() < .5 ? -T : T), q.y, { pod: q, marks: [.62, .28], m: '', s: 0 }); q.e = e.id; taken.add(tile(e.x, e.y));
    const put = (k, a, b, o, off) => { let L = spots(q.z, q, a, b); if (off) L = L.filter(s => gap(s, off) > 70); const s = L.length ? some(L) : null; return s && add(k, s.x, s.y, { pod: q, ...o }); };
    if (q.form === 'defensa') { const a = put('torreta', 60, 190, { feeds: e.id }); put('torreta', 60, 190, { feeds: e.id }, a); put('gris', 45, 160); } else if (q.form === 'soporte') { put('medico', 45, 150); put('gris', 45, 150); put('gris', 60, 190); } else { put('bruto', 45, 150); for (let i = 0; i < 3; i++) put('dron', 45, 190); }
    for (const k of ['vida', 'carga']) { const L = spots(q.z, q, 50, 330); if (L.length) gifts.push({ k, ...some(L) }); }
  }
  if (!script) for (const [k, x, y] of [['carga', 10, 13], ['vida', 28, 13], ['carga', 37, 13], ['carga', 23, 20]]) { const s = World.nearest(x, y); if (s) gifts.push({ k, x: mid(s[0]), y: mid(s[1]) }); }
  const rack = at.rack.map(([k, x, y]) => ({ k, x: mid(x), y: mid(y) }));

  // ---------------------------------------------------------------- the two guns
  function take(k) { P.arm = k; P.mag = GUN[k].mag || 0; P.spare = GUN[k].spare || 0; stage = script ? 'mision' : 'haces'; next = t + 13; note('arma', { arm: k }); if (net) net.armed(k); }
  function aim(a, more) {   // what a shot in that direction meets first
    const w = ray(P.x, P.y, a, 900), c = Math.cos(a), s = Math.sin(a); let hit = null, far = w.d;
    for (const e of E) { if (e.gone) continue; const dx = e.x - P.x, dy = e.y - P.y, d = dx * c + dy * s; if (d > 0 && d < far && Math.abs(dy * c - dx * s) < e.r + more) { far = d; hit = e; } }
    return { hit, d: far, x: P.x + c * far, y: P.y + s * far, block: hit ? null : w.block };
  }
  function fire(help) {
    const K = GUN[P.arm]; if (!K || P.gun > 0 || P.load > 0 || P.hot > 0) return; const ends = [], got = new Map();
    if (P.arm === 'escopeta') {
      if (!P.mag) return; P.mag--; P.gun = K.gap;
      for (let i = 0; i < K.pellets; i++) { const k = aim(P.a + (rnd() + rnd() - 1) * K.spread, help ? 4 : 1); ends.push([k.x, k.y, !!k.hit]); if (k.hit) got.set(k.hit, (got.get(k.hit) || 0) + K.hurt * clamp(1.3 - k.d / 400, .35, 1)); else if (k.block) crack(k.block, K.hurt); }
    } else {
      P.gun = K.gap; if (P.cold <= 0 && (P.heat += K.heat) >= 1) { P.heat = 1; P.hot = K.hot; note('calor'); }
      const k = aim(P.a, help ? 7 : 2); ends.push([k.x, k.y, !!k.hit]); if (k.hit) { got.set(k.hit, K.hurt); for (const q of E) if (q !== k.hit && gap(q, k.hit) < K.splash + q.r) got.set(q, K.hurt * .35); } else if (k.block) crack(k.block, K.hurt);
    }
    note('tiro', { arm: P.arm, ends }); for (const [e, d] of got) if (E.includes(e)) wound(e, d);
  }
  function crack(b, d) { b.hp -= d; b.hit = .12; if (b.hp <= 0) fell(b); }
  const guarded = e => (e.k === 'emisor' ? !!mate || e.m === 'sello' || E.some(q => q.feeds === e.id) : e.k === 'jefe' && e.m === 'escudo');   // while he fights for somebody, the other beams are sealed
  function wound(e, d) {
    if (script) { const r = script.wound(e, d); if (r === 'no') return note('rebota', { x: e.x, y: e.y, id: e.id, who: e.k }); if (r) { e.hit = .12; if (e.k === 'jefe') note('sangra', { x: e.x, y: e.y, n: d, who: e.k }); return; } }   // what everybody shares is kept in the relay
    for (const q of E) if (q === e || (e.pod && q.pod === e.pod)) q.awake = true; if (guarded(e)) return note('rebota', { x: e.x, y: e.y, id: e.id, who: e.k });
    if (e.k === 'jefe' && e.m === 'reclama') { d *= 1.25; if (!net && (e.grip += d) >= GRIP) { e.m = ''; e.down = .9; e.wait = 1; note('suelta', { x: e.x, y: e.y }); } }
    const whole = net && (e.k === 'emisor' || e.k === 'jefe'); if (whole) { if (e.k === 'jefe') net.king(d); else net.hit(pods.indexOf(e.pod), d); } e.hp = whole ? Math.max(1, e.hp - d) : e.hp - d; e.hit = .12; if (FLESH.includes(e.k)) note('sangra', { x: e.x, y: e.y, n: d, who: e.k });
    if (e.k === 'emisor' && e.marks.length && e.hp / e.full <= e.marks[0]) { e.hp = Math.max(1, e.full * e.marks.shift()); e.m = 'sello'; e.s = 14; note('sella', { x: e.x, y: e.y }); const f = e.pod.form; help(f === 'soporte' ? 1 : 3, f === 'ofensiva' ? 1 : 2, f === 'ofensiva' && !e.marks.length ? 1 : 0); return; }   // it shuts, and help comes
    if (d > 18 && KIND[e.k].v && e.k !== 'jefe') { const a = Math.atan2(e.y - P.y, e.x - P.x), m = Math.min(16, d * .3) / (e.k === 'bruto' ? 3 : 1); slide(e, Math.cos(a) * m, Math.sin(a) * m, 7); if (e.k !== 'bruto') e.aim = 0; }   // a good hit throws them back and spoils their aim
    if (e.hp <= 0) kill(e, d);
  }
  function kill(e, d) {
    E = E.filter(q => q !== e); if (e.k === 'jefe') return beaten(e); kills++; if (net && e.id <= base && e.k !== 'emisor') net.killed(e.id); note('cae', { x: e.x, y: e.y, who: e.k, hard: d > 34, dir: e.dir, id: e.id });
    if (e.k === 'emisor') return free(e.pod, e); if (e.k === 'torreta' && !E.some(q => q.feeds === e.feeds)) note('expuesto', { id: e.feeds });
    if (rnd() < (e.k === 'dron' ? .35 : .7)) gifts.push({ k: rnd() < (P.hp < 45 ? .5 : .22) ? 'vida' : 'carga', x: e.x, y: e.y });
  }
  function hurt(d) { if (fate || end || out > 0) return; d *= HARD; P.hp = Math.max(0, P.hp - d); P.hurt = .45; note('herida', { n: d }); if (!P.hp) { if (net) { out = 13; note('abajo'); return net.down(); } if (script) { note('abajo'); return script.down(); } end = 'caes'; note('fin', { end }); } }
  const shove = (a, d) => { for (let i = 0; i < 4; i++) slide(P, Math.cos(a) * d / 4, Math.sin(a) * d / 4, 7); };

  // ---------------------------------------------------------------- the beams, and whoever is in them
  const held = () => pods.filter(q => q.st === 'held');
  function free(q, e) { q.st = 'free'; taken.delete(tile(q.x, q.y)); taken.delete(tile(e.x, e.y)); mate = { id: q.id, x: q.x, y: q.y, z: q.z, hold: 0, pod: q }; target = null; stage = 'vuelve'; back = t + 3.4; gifts.push({ k: P.hp < 60 ? 'vida' : 'carga', x: e.x, y: e.y }); note('libera', { id: q.id, x: q.x, y: q.y }); }
  function lose(q) {   // the ship lifts them. Whoever guarded that beam and has legs comes for whoever fights
    q.st = 'lost'; taken.delete(tile(q.x, q.y)); const room = Math.max(0, 6 - alive().length); let k = 0;
    E = E.filter(e => { if (e.pod !== q) return true; if (e.id === q.e) taken.delete(tile(e.x, e.y)); if (!FLESH.includes(e.k) || k >= room) return false; k++; e.pod = null; e.awake = true; return true; });
    note('lleva', { ids: [q.id], x: q.x, y: q.y }); if (!mate && !held().length) fate = { k: 'tarde', at: t + 2 };
  }
  function seize(e) { mate.pod.st = 'lost'; note('lleva', { ids: [mate.id], x: mate.x, y: mate.y, own: true }); scar = e.hp; E = E.filter(q => q !== e); note('salta', { x: e.x, y: e.y }); mate = null; stage = 'haces'; next = t + 8; if (!held().length) fate = { k: 'tarde', at: t + 2 }; }
  function beaten(e) { const L = held(); stage = 'libre'; dark = 0; shots = []; E = []; note('retira', { x: e.x, y: e.y }); for (const q of L) q.st = 'lost'; if (L.length) note('lleva', { ids: L.map(q => q.id), all: true }); fate = { k: 'salva', at: t + 3 }; }   // not dead: he goes with all the others, and leaves one behind

  // ---------------------------------------------------------------- what he does against it
  const alive = () => E.filter(e => e.awake && MOVES.includes(e.k));
  function born(k) {   // out of their sight, if there is where
    if (!field) return; const L = []; for (let e = 0; e < W * H; e++) if (field[e] >= (mate ? 4 : 7) && field[e] <= 16) { const q = { x: mid(e % W), y: mid(Math.floor(e / W)) }; if (gap(q, P) > 90 && fits(q.x, q.y, 8)) L.push(q); } const out = L.filter(q => !sight(q, P)), q = some(out.length ? out : L); if (!q) return;
    const e = add(k, q.x + between(-3, 3), q.y + between(-3, 3), { awake: true }); note('llega', { x: e.x, y: e.y, who: k });
  }
  function help(drones, greys, brutes = 0) { for (const [k, m] of [['bruto', brutes], ['gris', greys], ['dron', drones]]) for (let i = 0; i < m; i++) if (alive().length < 7) born(k); }
  function fell(b) { for (const e of b.tiles) shut.delete(e); field = null; note('roto', { x: b.x, y: b.y }); }
  function wall(tiles) {   // a wall of light across a passage
    const L = tiles.map(([x, y]) => y * W + x); if (L.some(e => shut.has(e) || tile(P.x, P.y) === e || E.some(q => tile(q.x, q.y) === e))) return false; const x = tiles.reduce((s, q) => s + mid(q[0]), 0) / 2, y = tiles.reduce((s, q) => s + mid(q[1]), 0) / 2; if (Math.hypot(x - P.x, y - P.y) < 50) return false;
    const b = { k: 'muro', hp: 98, hit: 0, tiles: L, x, y, flat: tiles[0][1] === tiles[1][1], long: 2 * T }; for (const e of L) shut.set(e, b); field = null; note('muro', { x, y }); return true;
  }
  function ahead() { const g = goal(), d = spread(g.x, g.y); let q = { x: P.x, y: P.y }; for (let i = 0; i < 44; i++) { q = down(d, q); if (!q) return null; const e = tile(q.x, q.y), w = i > 2 && WAYS.find(L => L.some(([x, y]) => y * W + x === e)); if (w) return w; } return null; }   // the first passage on their way
  function plan() {   // every little while, something else
    const lost = pods.filter(q => q.st === 'lost').length, r = rnd(), w = r >= .24 && r < .5 ? ahead() : null; next = t + between(13, 19) - Math.min(5, lost * 1.5);
    if (r < .24 && dark <= 0) { dark = 7; note('apagon'); help(1, 1); } else if (w && wall(w)) help(1, 0); else if (r < .72) { note('flanco'); help(3, 0); } else { note('refuerzo'); help(1, lost > 1 ? 2 : 1); }
  }
  function shoot(e, a, v, d, r = 5) { shots.push({ x: e.x + Math.cos(a) * (e.r + 2), y: e.y + Math.sin(a) * (e.r + 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, r, big: e.k === 'jefe', born: t }); }
  function walk(e, v, keep, seen, dt) {
    const d = gap(e, P); let x = 0, y = 0; if (seen) { const ux = (P.x - e.x) / (d || 1), uy = (P.y - e.y) / (d || 1), k = d > keep * 1.25 ? 1 : d < keep * .7 ? -1 : 0; if ((e.turn -= dt) <= 0) { e.turn = between(.8, 2); if (rnd() < .6) e.side *= -1; } x = ux * k - uy * e.side * .8; y = uy * k + ux * e.side * .8; }
    else { const q = field && down(field, e); if (!q) return; x = q.x - e.x; y = q.y - e.y; } const m = Math.hypot(x, y) || 1; e.dir = Math.atan2(y, x); if (slide(e, x / m * v * dt, y / m * v * dt, 7) < v * dt * .3) { e.side *= -1; if (seen) { const q = field && down(field, e); if (q && d > keep) { const a = Math.atan2(q.y - e.y, q.x - e.x); slide(e, Math.cos(a) * v * dt, Math.sin(a) * v * dt, 7); } } }   // something in the way: round it
    for (const q of E) if (q !== e && MOVES.includes(q.k)) { const g = gap(e, q); if (g > 0 && g < 18) slide(e, (e.x - q.x) / g * 26 * dt, (e.y - q.y) / g * 26 * dt, 7); }
  }
  function think(e, dt) {
    const K = KIND[e.k]; e.hit = Math.max(0, e.hit - dt); if (e.k === 'emisor') { if (e.m && ((e.s -= dt) <= 0 || (e.s < 12 && !alive().length))) { e.m = ''; note('abre', { x: e.x, y: e.y }); } return; } if (e.k === 'jefe') return script ? script.boss(e, dt) : boss(e, dt); const seen = gap(e, P) < K.see && sight(e, P); if (seen) e.awake = true; if (e.k === 'medico') return medic(e, K, seen, dt); if (!e.awake) return; if (e.k === 'bruto') return brute(e, K, seen, dt);
    if (e.aim > 0) { if ((e.aim -= dt) <= 0) { shoot(e, Math.atan2(P.y - e.y, P.x - e.x) + between(-.05, .05), K.shot, K.hurt); note('dispara', { x: e.x, y: e.y, who: e.k }); if (!e.more && K.burst) e.more = K.burst; if (e.more > 1) { e.more--; e.aim = .15; } else e.more = 0; } return; }   // it stops to aim first, and that is when to step aside
    if (seen && (e.wait -= dt) <= 0) { e.wait = between(...K.wait); e.aim = .36; e.dir = Math.atan2(P.y - e.y, P.x - e.x); return; } if (K.v) walk(e, K.v, K.keep, seen, dt); else if (seen) e.dir = Math.atan2(P.y - e.y, P.x - e.x);
  }
  function brute(e, K, seen, dt) {   // slow until it charges, and then it does not turn
    const d = gap(e, P), at = Math.atan2(P.y - e.y, P.x - e.x);
    if (e.rush > 0) { e.rush -= dt; const v = K.v * 4.6 * dt, m = slide(e, Math.cos(e.to) * v, Math.sin(e.to) * v, 8); e.dir = e.to; if (gap(e, P) < 30) { hurt(K.hurt); shove(e.to, 34); e.rush = 0; e.wait = 1.5; } else if (m < v * .3) { e.rush = 0; e.wait = 2; note('choca', { x: e.x, y: e.y }); } return; }
    if (e.aim > 0) { e.dir = at; if ((e.aim -= dt) <= 0) { if (e.next === 'golpe') { note('golpe', { x: e.x, y: e.y }); if (d < 46) { hurt(K.hurt); shove(at, 30); } e.wait = 1.2; } else { e.rush = .8; e.to = at; note('embiste', { x: e.x, y: e.y }); } } return; }
    e.wait -= dt; if (seen && e.wait <= 0) { if (d < 42) { e.next = 'golpe'; e.aim = .38; return; } if (d > 80 && d < 240) { e.next = 'carga'; e.aim = .6; note('ruge', { x: e.x, y: e.y }); return; } } walk(e, K.v, K.keep, seen, dt);
  }
  function medic(e, K, seen, dt) {   // it never shoots: it gives back what the others lose
    let low = .995, best = null; for (const q of E) if (q !== e && q.k !== 'medico' && q.k !== 'jefe' && q.hp / q.full < low && gap(e, q) < 230 && sight(e, q)) { low = q.hp / q.full; best = q; }
    e.link = best ? best.id : 0; if (best) best.hp = Math.min(best.full, best.hp + K.cure * dt); if (seen) walk(e, K.v, K.keep, true, dt); else if (e.awake && !e.pod) walk(e, K.v, K.keep, false, dt);
  }

  // ---------------------------------------------------------------- he, in person
  function arrive() {
    stands = spots(mate.z, mate, 40, 420).filter(q => wide(Math.floor(q.x / T), Math.floor(q.y / T))); if (stands.length < 4) stands = spots(mate.z, mate, 30, 500); const L = [...stands].sort((a, b) => gap(b, P) - gap(a, P)), q = L[Math.floor(rnd() * Math.min(4, L.length))] || { x: mate.x, y: mate.y };
    const b = net && net.boss(), full = b ? b.full : KIND.jefe.hp * (row.length === 1 ? .85 : 1), hp = b ? Math.max(1, net.kingLeft()) : scar ? Math.min(full, scar + full * .25) : full; add('jefe', q.x, q.y, { awake: true, m: '', marks: [.75, .5, .25].filter(k => hp / full > k), pull: 0, s: 0, next: '', wait: 1.6, claim: 7, grip: 0, down: 0, full, hp }); stage = 'jefe'; note('jefe', { x: q.x, y: q.y });
  }
  function jump(e, to) { const L = stands.filter(q => gap(q, P) > 80 && gap(q, e) > 50 && (!to || sight(q, to))); note('salta', { x: e.x, y: e.y }); if (L.length) { const q = some(L); e.x = q.x; e.y = q.y; } note('llega', { x: e.x, y: e.y, who: 'jefe' }); }
  function puppet(e, dt) {   // somebody else's page moves him. What he throws is for everybody: each one sees what comes at them
    const q = net.him(), b = net.boss(); if (mate && b) mate.hold = b.hold; if (q && (q.x || q.y)) { const d = Math.hypot(q.x - e.x, q.y - e.y), k = d > 140 ? 1 : 1 - Math.exp(-dt * 9); if (d > 140) note('salta', { x: e.x, y: e.y }); e.x += (q.x - e.x) * k; e.y += (q.y - e.y) * k; if (d > 140) note('llega', { x: e.x, y: e.y, who: 'jefe' }); if (q.m === 'reclama' && e.m !== 'reclama') note('reclama', { x: e.x, y: e.y }); e.m = q.m; }
    const to = e.m === 'reclama' && mate ? mate : P, at = Math.atan2(to.y - e.y, to.x - e.x); e.dir = at;
    for (const c of net.cues()) { if (c === 'abanico' || c === 'anillo') { e.next = c; e.aim = .5; note('apunta', { x: e.x, y: e.y, what: c }); } else if (c === 'escudo') { note('escudo', { x: e.x, y: e.y }); help(2, 1); } else if (c === 'apagon') { dark = 8; note('apagon'); } else if (c !== 'salta') note(c, { x: e.x, y: e.y }); }
    if (e.aim > 0 && (e.aim -= dt) <= 0 && out <= 0) { const a = Math.atan2(P.y - e.y, P.x - e.x); note('dispara', { x: e.x, y: e.y, who: 'jefe' }); if (e.next === 'anillo') for (let i = 0; i < 16; i++) shoot(e, a + i * Math.PI / 8, 169, 9, 6); else for (let i = -2; i <= 2; i++) shoot(e, a + i * .17, 256, 10, 6); }
  }
  function sync() {   // what the relay says, before each step
    const L = net.pods(), b = net.boss(), m = net.mate(), z = zone[tile(P.x, P.y)], f = net.end(), king = () => E.find(q => q.k === 'jefe');
    pods.forEach((q, i) => {
      const s = L[i], e = E.find(x => x.id === q.e); q.left = Math.max(0, q.span - net.since()); if (q.st !== 'held' || !s) return;
      if (s.st === 'held') { if (e) { e.full = net.full(); e.hp = Math.max(1, net.left(i)); if (q.z !== z) e.marks = e.marks.filter(k => s.f > k); } }   // what the others already went through is not asked again
      else if (s.st === 'free' && m && m.i === i) { if (P.arm && e) { E = E.filter(x => x !== e); note('cae', { x: e.x, y: e.y, who: 'emisor', hard: true }); free(q, e); } } else if (!f) lose(q);
    });
    if (mate && !m && !f) { const e = king(); if (e) seize(e); else { mate.pod.st = 'lost'; mate = null; stage = 'haces'; next = t + 8; } }
    for (const id of net.dead()) { const e = id <= base && E.find(q => q.id === id); if (e && e.k !== 'emisor') { E = E.filter(q => q !== e); note('cae', { x: e.x, y: e.y, who: e.k, hard: false, id }); } }
    const e = king(); if (e && b) { const h = Math.max(1, net.kingLeft()); e.full = b.full; if (net.host() && e.m === 'reclama') { e.grip += Math.max(0, last - h); if (e.grip >= GRIP) { e.m = ''; e.down = .9; e.wait = 1; note('suelta', { x: e.x, y: e.y }); } } last = e.hp = h; }
    if (f && !fate && !end) { if (f === 'salva') { if (e) beaten(e); else fate = { k: 'salva', at: t + 1 }; } else if (f === 'tarde') fate = { k: 'tarde', at: t + 1.5 }; else { end = 'caes'; note('fin', { end }); } }
  }
  function boss(e, dt) {
    if (net && !net.host()) return puppet(e, dt);
    const seen = sight(e, P), at = Math.atan2(P.y - e.y, P.x - e.x); e.dir = at; if (e.down > 0) { e.down -= dt; return; }
    if (e.m === 'escudo') { e.s -= dt; if (e.s <= 0 || (e.s < 7.5 && !alive().length)) { e.m = ''; e.wait = .7; note('baja', { x: e.x, y: e.y }); } return; }
    if (e.marks.length && e.hp / e.full <= e.marks[0]) { e.marks.shift(); e.m = 'escudo'; e.s = 10; e.aim = e.pull = 0; jump(e); note('escudo', { x: e.x, y: e.y }); help(2, e.marks.length ? 2 : 1, e.marks.length ? 0 : 1); if (!e.marks.length) { dark = 8; note('apagon'); } return; }
    if (e.m === 'reclama') { e.dir = Math.atan2(mate.y - e.y, mate.x - e.x); mate.hold += dt / HOLD; if (mate.hold >= 1) { if (net) net.seize(); else seize(e); } return; } mate.hold = Math.max(0, mate.hold - dt * .1);   // standing still, with his tool on whoever was freed
    if (e.pull > 0) { e.pull -= dt; if (seen) { slide(P, -Math.cos(at) * 78 * dt, -Math.sin(at) * 78 * dt, 7); if (gap(e, P) < 44) { hurt(15); e.pull = 0; } } else e.pull = 0; return; }   // his tool pulls; behind a wall it lets go
    if (e.aim > 0) {
      if ((e.aim -= dt) > 0) return; if (e.next === 'rayo') { if (seen) { e.pull = 1.6; note('rayo', { x: e.x, y: e.y }); } return; } note('dispara', { x: e.x, y: e.y, who: 'jefe' });
      if (e.next === 'anillo') for (let i = 0; i < 16; i++) shoot(e, at + i * Math.PI / 8, 169, 9, 6); else for (let i = -2; i <= 2; i++) shoot(e, at + i * .17, 256, 10, 6); return;
    }
    if ((e.claim -= dt) <= 0) { e.claim = between(8, 12); if (!sight(e, mate) || gap(e, mate) > 220) jump(e, mate); if (sight(e, mate)) { e.m = 'reclama'; e.grip = 0; note('reclama', { x: e.x, y: e.y }); } return; }
    if ((e.wait -= dt) <= 0) { const r = rnd(); e.wait = between(.9, 1.7) - (3 - e.marks.length) * .12; if (!seen || r > .84) { jump(e); e.next = 'anillo'; e.aim = .55; } else { e.next = r < .48 ? 'abanico' : r < .66 ? 'anillo' : 'rayo'; e.aim = .5; note('apunta', { x: e.x, y: e.y, what: e.next }); } return; }
    walk(e, KIND.jefe.v, KIND.jefe.keep, seen, dt);
  }

  // ---------------------------------------------------------------- one step. o = {a: where they look, f: forward, s: sideways, -1 to 1, fire, load: fill the gun now, help: aiming with a finger}
  function step(o = {}) {
    if (end) return; const dt = STEP, K = GUN[P.arm]; t += dt; n++; if (net) { sync(); if (end) return; } if (o.a != null) P.a = o.a; for (const k of ['gun', 'hurt', 'cold', 'hot']) P[k] = Math.max(0, P[k] - dt); dark = Math.max(0, dark - dt); for (const b of new Set(shut.values())) if (b.hit) b.hit = Math.max(0, b.hit - dt);
    if (fate && t >= fate.at) { end = fate.k; return note('fin', { end }); }
    if (out > 0) { P.moving = false; for (const e of E) if (e.k === 'jefe') think(e, dt); if (script) script.step(dt); if ((out -= dt) <= 0) { Object.assign(P, { x: at.start.x, y: at.start.y, hp: 100, hurt: 0 }); field = null; note('vuelve'); } return; }   // on the floor for a moment: the others go on
    const f = o.f || 0, s = o.s || 0, m = Math.hypot(f, s), c = Math.cos(P.a), q = Math.sin(P.a); P.moving = m > .05; if (P.moving) { const v = SPEED * dt / Math.max(1, m); P.walk += slide(P, (c * f - q * s) * v, (q * f + c * s) * v, 7); }
    for (const e of E) if (['torreta', 'bruto', 'jefe'].includes(e.k) || e.part != null) { const g = gap(e, P); if (g > 0 && g < e.r + 9) slide(P, (P.x - e.x) / g * 90 * dt, (P.y - e.y) / g * 90 * dt, 7); }   // nobody walks through them
    if (stage === 'arma') { const g = rack.find(r => gap(r, P) < 22); if (g || t > 40) take((g || rack[0]).k); return; }   // until they have a gun nothing else happens
    if (P.arm === 'escopeta') { if (P.load > 0) { if ((P.load -= dt) <= 0) { const k = Math.min(K.mag - P.mag, P.spare); P.load = 0; P.mag += k; P.spare -= k; note('cargada'); } } else if (P.spare && P.gun <= 0 && (o.load ? P.mag < K.mag : !P.mag)) { P.load = K.load; note('recarga'); } if (!P.spare && !P.mag && (P.grow += dt) > 2.4) { P.grow = 0; P.spare = 2; } }   // with nothing left, two more turn up in a pocket
    else if (P.hot > 0) P.heat = .2 + .8 * P.hot / K.hot; else if (P.gun <= 0) P.heat = Math.max(0, P.heat - K.cool * dt);
    if (!field || n % 12 === 0) field = spread(P.x, P.y); if (o.fire) fire(o.help); for (const e of [...E]) if (E.includes(e)) think(e, dt);
    for (const b of shots) { b.x += b.vx * dt; b.y += b.vy * dt; if (!air(b.x, b.y)) { b.dead = true; note('chispa', { x: b.x, y: b.y }); } else if (gap(b, P) < b.r + 6) { b.dead = true; hurt(b.d); } } shots = shots.filter(b => !b.dead);
    gifts = gifts.filter(g => { if (gap(g, P) > 17 || (g.k === 'vida' ? P.hp >= 100 : P.arm === 'escopeta' ? P.spare >= K.top : P.heat < .25)) return true; if (g.k === 'vida') P.hp = Math.min(100, P.hp + 26); else if (P.arm === 'escopeta') P.spare = Math.min(K.top, P.spare + K.more); else { P.heat = P.hot = 0; P.cold = 6; } note('toma', { what: g.k }); return false; });
    if (script) return script.step(dt);
    if (!net && stage !== 'libre') for (const q of held()) if ((q.left -= dt) <= 0) lose(q); if (stage === 'haces' && !fate && t > next) plan(); if (stage === 'vuelve' && t >= back) arrive(); if (!net && !end && !fate && t > LIMIT) fate = { k: 'tarde', at: t };
  }

  // ---------------------------------------------------------------- what to do now, and where
  const way = (x, y) => { const d = spread(x, y); return d[tile(P.x, P.y)] < 0 ? null : down(d, P); };   // the next tile towards a place, or nothing when it is shut
  const steps = q => { const e = tile(q.x, q.y); let b = 1e9; if (field) for (const s of [0, 1, -1, 2, -2, W, -W]) if (field[e + s] >= 0) b = Math.min(b, field[e + s]); return b; };
  function choose() {   // the beam of the room they are in; if not, the first one the ship lifts that can still be reached
    const L = held(), here = L.find(q => q.z === zone[tile(P.x, P.y)]); if (here) return here; if (target && target.st === 'held' && steps(target) * T / SPEED + 5 < target.left) return target;
    const can = L.filter(q => steps(q) * T / SPEED + 12 < q.left); return (can.length ? can.sort((a, b) => a.left - b.left) : L.sort((a, b) => steps(a) - steps(b)))[0] || null;
  }
  function goal() {
    if (stage === 'arma') { const g = [...rack].sort((a, b) => gap(a, P) - gap(b, P))[0]; return { k: 'arma', x: g.x, y: g.y }; }
    if (script) return script.goal();
    if (mate) { const e = E.find(q => q.k === 'jefe'); return e ? { k: e.m === 'escudo' ? 'escudo' : e.m === 'reclama' ? 'reclama' : 'jefe', x: e.x, y: e.y, id: e.id } : { k: stage === 'libre' ? 'libre' : 'vuelve', x: mate.x, y: mate.y }; }
    const q = target = choose(); if (!q) return { k: 'nada', x: P.x, y: P.y }; const e = E.find(x => x.id === q.e), here = q.z === zone[tile(P.x, P.y)], g = E.filter(x => x.feeds === q.e).sort((a, b) => gap(a, P) - gap(b, P))[0], m = E.find(x => x.k === 'medico' && x.pod === q), to = g || m || e;
    if (here && e.m === 'sello') { const a = alive().sort((a, b) => gap(a, P) - gap(b, P))[0] || e; return { k: 'sello', x: a.x, y: a.y, id: a.id, pod: q }; }
    return here ? { k: to.k, x: to.x, y: to.y, id: to.id, pod: q } : { k: 'haz', x: e.x, y: e.y, id: e.id, pod: q };
  }
  base = uid;   // whoever guards the beams from the beginning is the same on every page; the ones who come later are not
  if (script) script.setup({ P, some, between, add, help, shoot, hurt, spots, sight, slide, note, hit: wound, next: q => field && down(field, q), zoneAt: (x, y) => zone[tile(x, y)], gift: q => gifts.push(q), drop: e => { E = E.filter(q => q !== e); }, out: s => { out = s; }, dark: s => { dark = s; }, get E() { return E; }, get t() { return t; }, get stage() { return stage; } });
  function giveUp() { if (!end) { end = 'rinde'; note('fin', { end }); } }
  return { P, pods, rack, rest, script, step, sight, way, goal, guarded, open, giveUp, zoneOf: (x, y) => { const r = ROOMS[zone[tile(x, y)]]; return r ? r.id : ''; }, take: () => { const L = ev; ev = []; return L; }, walls: () => [...new Set(shut.values())], get E() { return E; }, get shots() { return shots; }, get gifts() { return gifts; }, get stage() { return stage; }, get t() { return t; }, get dark() { return dark; }, get mate() { return mate; }, get end() { return end; }, get kills() { return kills; }, get held() { return held(); }, get out() { return out; } };
}
window.Raid = { run, site, dice, KIND, GUN, FORMS, SITES, STEP, LIMIT, MOST, START };
})();
