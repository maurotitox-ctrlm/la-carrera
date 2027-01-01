// The four levels against the Emperor: their rules, without drawing, sound, clock or network. mision.js of the relay keeps what everybody shares; the
// enemies of each screen are its own. On foot they are scripts for raid.js; in the ship, where every fighter is at each moment.
(() => {
const { T } = World, { dice, site } = Raid, W = 44, H = 42, mid = n => n * T + 12, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), roll = (...k) => dice(k.reduce((h, v) => (Math.imul(h, 31) + Math.floor(v) * 7919 + 17) >>> 0, 5))();
const WAVE = { first: 4e3, fly: 5000, pack: 6, step: 280, gap: { vuelo: 6400, huida: 6000 } };   // as in relay/src/mision.js

// ---------------------------------------------------------------- inside the mother ship
const PLAN = { hangar: [17, 33, 10, 8], nudo: [14, 18, 16, 11], motor: [2, 17, 10, 13], lab: [32, 17, 10, 13], trono: [8, 1, 28, 14] }, NAMES = { hangar: 'Hangar', nudo: 'Nudo central', motor: 'Motores', lab: 'Laboratorio', trono: 'Sala del trono' };
const PILLARS = [[17, 21], [26, 21], [17, 25], [26, 25], [5, 20], [8, 26], [35, 26], [38, 20], [19, 36], [24, 36], [13, 5], [30, 5], [13, 10], [30, 10], [18, 8], [25, 8]];
function place(rooms, DOORS) {
  const isFloor = new Uint8Array(W * H), ROOMS = rooms.map(id => { const [x, y, w, h] = PLAN[id]; return { id, name: NAMES[id], x, y, w, h }; }); for (const [x, y, w, h] of [...ROOMS.map(r => PLAN[r.id]), ...DOORS]) for (let j = y; j < y + h; j++) isFloor.fill(1, j * W + x, j * W + x + w); for (const [x, y] of PILLARS) isFloor[y * W + x] = 0;
  return { T, W, H, PW: W * T, PH: H * T, ROOMS, DOORS, isFloor, free: (x, y) => x >= 0 && y >= 0 && x < W && y < H && !!isFloor[y * W + x] };
}
const SHIP = place(['hangar', 'nudo', 'motor', 'lab'], [[20, 29, 4, 4], [12, 22, 2, 3], [30, 22, 2, 3]]), HALL = place(['trono'], []), GENS = [[4, 23], [39, 23], [22, 20]], STANDS = [[22, 3], [11, 4], [32, 4], [22, 7], [16, 11], [27, 11], [10, 11], [33, 11]];
const NAVE = { ...site(SHIP, { x: 22 * T, y: 39 * T }, [['escopeta', 20, 37], ['raygun', 23, 37]]), world: SHIP }, TRONO = { ...site(HALL, { x: 22 * T, y: 13 * T + 12 }, [['escopeta', 20, 12], ['raygun', 23, 12]]), world: HALL };
const KINDS = ['dron', 'gris', 'bruto', 'torreta'];

function ally(A) {   // Ultron, on this screen: close to whoever plays it, and always shooting at somebody
  const U = { x: A.P.x + 34, y: A.P.y - 6, dir: -Math.PI / 2, wait: 1, walk: 0, moving: false, flash: 0 };
  return { U, step(dt) {
    const P = A.P, foe = A.E.filter(e => KINDS.includes(e.k) && e.awake && gap(e, U) < 380 && A.sight(U, e)).sort((a, b) => gap(a, U) - gap(b, U))[0], d = gap(U, P); U.wait -= dt; U.flash = Math.max(0, U.flash - dt); U.moving = false;
    if (d > 420) { U.x = P.x; U.y = P.y; } else if (d > 120 || (d > 62 && !foe)) { const q = A.sight(U, P) ? P : A.next(U); if (q) { const a = Math.atan2(q.y - U.y, q.x - U.x), m = A.slide(U, Math.cos(a) * 128 * dt, Math.sin(a) * 128 * dt, 7); U.walk += m; U.moving = m > .2; U.dir = a; } }
    if (foe) { U.dir = Math.atan2(foe.y - U.y, foe.x - U.x); if (U.wait <= 0) { U.wait = .8; U.flash = .1; A.note('ultron', { x: U.x, y: U.y, to: [foe.x, foe.y] }); A.hit(foe, 14); } }
  } };
}
// io = {since(): ms since this part of the level began, lv(), left(i), full(i): of each part, hit(i, damage), down(), people(): where everybody is, seed, size}
function abordaje(io) {   // three generators, each with its guards, and help that never ends
  let A = null, U = null, next = 15; const parts = () => A.E.filter(e => e.part != null), self = { zones: [], beam: null,
    setup(a) { A = a; U = ally(A); self.U = U.U; GENS.forEach(([x, y], i) => { if (io.left(i) > 0) A.add('emisor', mid(x), mid(y), { part: i, full: io.full(i), hp: io.left(i) }); for (const k of ['torreta', 'torreta', 'torreta', 'gris', 'gris', 'gris', 'medico', 'bruto', ...(i === 2 ? ['bruto', 'gris'] : ['dron'])]) { const q = A.some(A.spots(A.zoneAt(mid(x), mid(y)), { x: mid(x), y: mid(y) }, 45, 200)); if (q) A.add(k, q.x, q.y, {}); } for (const k of ['vida', 'carga']) { const q = A.some(A.spots(A.zoneAt(mid(x), mid(y)), { x: mid(x), y: mid(y) }, 50, 260)); if (q) A.gift({ k, x: q.x, y: q.y }); } }); },
    wound(e, d) { if (e.part == null) return ''; io.hit(e.part, d); return 'si'; }, boss() {}, down() { io.down(); A.out(6); },
    step(dt) { for (const e of parts()) { e.hp = Math.max(1, io.left(e.part)); if (io.left(e.part) <= 0) { A.drop(e); A.note('cae', { x: e.x, y: e.y, who: 'emisor', hard: true }); A.note('parte', { left: parts().length }); A.help(2, 1, 1); next = A.t + 14; } } if (A.stage === 'mision' && A.t > next) { next = A.t + A.between(13, 18); A.help(3, 2); A.note('refuerzo'); } U.step(dt); },
    goal() { const e = parts().sort((a, b) => gap(a, A.P) - gap(b, A.P))[0]; return e ? { k: 'generador', x: e.x, y: e.y, id: e.id } : { k: 'nada', x: A.P.x, y: A.P.y }; } }; return self;
}
// the Emperor: what he does is worked out from the seed and the clock of the relay, so he is in the same place on every screen
const BEAT = [4.6, 4, 3.4], MOVES = [['abanico', 'anillo', 'abanico', 'lluvia'], ['barrido', 'lluvia', 'anillo', 'abanico'], ['barrido', 'lluvia', 'anillo', 'barrido', 'abanico']], GUARD = 6;   // s of each thing he does, by how far it is; GUARD: s protected at the beginning of the second and the third
const stand = (seed, lv, i) => { let k = 0; for (let n = 0; n <= i; n++) k = (k + 1 + Math.floor(roll(seed, lv, n) * (STANDS.length - 1))) % STANDS.length; return STANDS[i < 0 ? 0 : k]; }, move = (seed, lv, i) => MOVES[lv - 1][Math.floor(roll(seed, lv, i, 3) * MOVES[lv - 1].length)];
const lanes = new Map(), clean = (a, b) => { const key = [a, b].join(); if (!lanes.has(key)) { const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 4) || 1; let ok = true; for (let i = 0; i <= n && ok; i++) for (const [u, v] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) if (!HALL.free(Math.floor(a[0] + .5 + (b[0] - a[0]) * i / n + u), Math.floor(a[1] + .5 + (b[1] - a[1]) * i / n + v))) ok = false; lanes.set(key, ok); } return lanes.get(key); };   // whether he can glide from one place to the other without going through a pillar. If not, he vanishes and appears there
function trono(io) {
  let A = null, U = null, E = null, lv = 0, next = 16, aim = 0, hurt = 0; const at = q => ({ x: mid(q[0]), y: mid(q[1]) }), self = { zones: [], beam: null,
    setup(a) { A = a; U = ally(A); self.U = U.U; const q = at(STANDS[0]); E = A.add('jefe', q.x, q.y, { awake: true, m: '', marks: [], full: io.full(0), hp: io.left(0) }); for (const [k, x, y] of [['vida', 10, 2], ['carga', 33, 2], ['carga', 9, 13], ['vida', 34, 13]]) A.gift({ k, x: mid(x), y: mid(y) }); },
    wound(e, d) { if (e !== E) return ''; if (E.m === 'escudo') return 'no'; io.hit(0, d); return 'si'; }, down() { io.down(); A.out(6); },
    boss(e, dt) {
      const L = io.lv(), s = Math.max(0, io.since() / 1e3), B = BEAT[L - 1], i = Math.floor(s / B), q = s - i * B, was = stand(io.seed, L, i - 1), now = stand(io.seed, L, i), from = at(was), to = at(now), what = move(io.seed, L, i), k = Math.min(1, q / 1.1), blink = L > 1 || !clean(was, now); e.hit = Math.max(0, e.hit - dt); e.hp = Math.max(1, io.left(0)); e.full = io.full(0);
      if (L !== lv) { const first = !lv; lv = L; if (L > 1 && !first) { A.note('fase', { lv: L }); A.help(2, L > 2 ? 2 : 1, L > 2 ? 1 : 0); if (L > 2) A.dark(9); } }
      e.gone = blink && q > .25 && q < .75; if (blink ? q < .5 : false) Object.assign(e, from); else if (blink) Object.assign(e, to); else { const c = k * k * (3 - 2 * k); e.x = from.x + (to.x - from.x) * c; e.y = from.y + (to.y - from.y) * c; }
      const tag = `${L}.${i}`, once = (n, t, f) => { if (q >= t && !self.did.has(`${tag}.${n}`)) { self.did.add(`${tag}.${n}`); f(); } }, L2 = io.people(), prey = L2[Math.floor(roll(io.seed, L, i, 5) * L2.length)] || A.P, a = Math.atan2(prey.y - e.y, prey.x - e.x); e.m = L > 1 && s < GUARD ? 'escudo' : ''; e.dir = self.beam ? self.beam.a : a; e.aim = q > 1.1 && q < 1.7 ? 1 : 0; self.beam = null;
      if (self.did.size > 60) self.did = new Set([...self.did].slice(-20)); if (blink) once(0, .25, () => A.note('salta', from)); if (blink) once(1, .75, () => A.note('llega', { ...to, who: 'jefe' })); once(2, 1.1, () => { A.note('apunta', { x: e.x, y: e.y, what }); aim = a; });
      if (what === 'abanico') for (let n = 0; n < L; n++) once(3 + n, 1.7 + n * .5, () => { A.note('dispara', { x: e.x, y: e.y, who: 'jefe' }); for (let j = -3; j <= 3; j++) A.shoot(e, a + j * .15, 235, 9, 6); });
      if (what === 'anillo') for (let n = 0; n < (L > 1 ? 2 : 1); n++) once(3 + n, 1.7 + n * .6, () => { A.note('dispara', { x: e.x, y: e.y, who: 'jefe' }); for (let j = 0; j < 20; j++) A.shoot(e, (j + n / 2) * Math.PI / 10, 160, 9, 6); });
      if (what === 'barrido' && q > 1.7 && q < 3.1) { once(3, 1.7, () => A.note('barrido', { x: e.x, y: e.y })); const way = roll(io.seed, L, i, 9) < .5 ? -1 : 1, b = aim + way * (-.75 + 1.5 * (q - 1.7) / 1.4), me = Math.atan2(A.P.y - e.y, A.P.x - e.x); self.beam = { x: e.x, y: e.y, a: b }; if ((hurt -= dt) <= 0 && Math.abs(turn(b, me)) < .06 + 8 / Math.max(30, gap(e, A.P)) && A.sight(e, A.P)) { hurt = .5; A.hurt(13); } }
      self.zones = what === 'lluvia' && q > 1.1 && q < 3.2 ? Array.from({ length: 5 + L * 2 }, (_, j) => ({ x: (9 + roll(io.seed, L, i, j, 11) * 26) * T, y: (2 + roll(io.seed, L, i, j, 13) * 12) * T, r: 40, k: Math.min(1, (q - 1.1) / 1.5), on: q > 2.6 })) : []; if (what === 'lluvia') once(3, 2.6, () => { for (const z of self.zones) A.note('estalla', { x: z.x, y: z.y }); if (self.zones.some(z => gap(z, A.P) < z.r)) A.hurt(15); });
    }, did: new Set(),
    step(dt) { if (A.stage === 'mision' && A.t > next) { next = A.t + A.between(15, 21); A.help(2, io.size > 2 ? 2 : 1); A.note('refuerzo'); } U.step(dt); },
    goal() { return E.m === 'escudo' ? { k: 'escudo', x: E.x, y: E.y, id: E.id } : { k: 'emperador', x: E.x, y: E.y, id: E.id }; } }; return self;
}

// ---------------------------------------------------------------- in the ship: x to the right, y down, z ahead
const born = (m, k) => WAVE.first + Math.floor(k / WAVE.pack) * WAVE.gap[m.phase] / (.6 + .2 * m.size) + k % WAVE.pack * WAVE.step;
function big(m, ms) { const s = Math.max(0, ms) / 1e3; return m.phase === 'vuelo' ? { x: Math.sin(s * .13) * 5, y: -3.4 + Math.sin(s * .21) * .8, z: Math.max(23, 100 - s * 3.4), w: 46 } : { x: Math.sin(s * .62) * 9 + Math.sin(s * 1.7) * 2, y: -2.6 + Math.sin(s * .9) * 3.4, z: 25 + Math.sin(s * .37) * 6, w: 30 }; }   // the ship they go after
const SPOTS = { vuelo: [[38, 50], [84, 61], [136, 61], [182, 50]], huida: [[66, 61], [110, 66], [154, 61], [110, 18]] }, FAR = 62;   // its parts, in pixels of its drawing (220 by 84); FAR: from how far away they can be reached
const spot = (m, i, ms) => { const b = big(m, ms), [x, y] = SPOTS[m.phase][i], k = b.w / 220; return { x: b.x + (x - 110) * k, y: b.y + (y - 42) * k, z: b.z, r: 10 * k }; };
function fighter(m, k, ms) {   // where fighter k is, or null. One of every four is a torpedo that comes straight from the big ship
  const u = (ms - born(m, k)) / WAVE.fly; if (u < 0 || u > 1) return null; const r = n => roll(m.seed, LV[m.phase], k, n), bolt = k % 4 === 3, e = u * u * (3 - 2 * u); if (bolt) { const b = big(m, born(m, k)), to = [(r(1) - .5) * 3, (r(2) - .5) * 1.6]; return { k, bolt, x: b.x + (to[0] - b.x) * u, y: b.y + (to[1] - b.y) * u, z: b.z + (3 - b.z) * u, u, r: 1.1 }; }
  const a = r(1) * 6.283, x0 = Math.cos(a) * 42, y0 = Math.sin(a) * 20, x1 = (r(2) - .5) * 6, y1 = (r(3) - .5) * 3, f = 2 + r(4) * 3; return { k, bolt, x: x0 + (x1 - x0) * e + Math.sin(u * 6.283 * f) * 3.2 * (1 - u), y: y0 + (y1 - y0) * e + Math.cos(u * 6.283 * f) * 1.8 * (1 - u), z: 70 + (3.4 - 70) * u, u, r: 1.7 };
}
const LV = { vuelo: 1, huida: 4 }, flock = (m, ms) => { const L = []; for (let k = m.next || 0; born(m, k) <= ms; k++) if (!m.dead.includes(k)) { const q = fighter(m, k, ms); if (q) L.push(q); } return L; };
window.Emperador = { NAVE, TRONO, PILLARS, STANDS, GENS, WAVE, SPOTS, FAR, BEAT, abordaje, trono, born, big, spot, fighter, flock, stand, move };
})();
