// Several people in the same fight. What all of them share is kept by the relay (relay/src/pelea.js); this passes it on to raid.js and tells the
// relay, six times a second, where this person is and what they have hit. Loaded with the rest of the fight (see fight() in ui.js).
(() => {
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), CUES = { escudo: 'escudo', baja: 'baja', suelta: 'suelta', apagon: 'apagon' };
let r = null, n = 0, g = null, timer = 0, me = null; const peers = new Map(), cues = [];   // r: what the relay says; g: the fight on this page; cues: what he has just done, on the page that moves him
const fresh = () => ({ h: new Map(), king: { d: 0, wait: 0 }, k: [], s: 0, d: 0, heard: [], him: null, arm: '' });
const since = () => (r && r.t ? Math.max(0, ((r.stop || Live.now()) - r.t) / 1e3) : 0), team = () => (r ? Object.keys(r.p).filter(id => !r.p[id].gone) : []), others = () => team().filter(id => id !== G.me), G = Game;

function enter(v) { r = v; n = v.seed; g = null; me = fresh(); peers.clear(); cues.length = 0; clearInterval(timer); timer = setInterval(report, 160); }
function leave() { clearInterval(timer); timer = 0; r = g = me = null; peers.clear(); }
function report() {
  if (!me || !r || r.end) return; const P = g && g.P, h = [...me.h].filter(q => q[1].d > 0).map(([i, q]) => { const d = Math.round(q.d * 10) / 10; q.d = 0; q.wait += d; return [i, d]; }), b = Math.round(me.king.d * 10) / 10, e = g && g.E.find(q => q.k === 'jefe'), mine = e && net.host(); me.king.d = 0; me.king.wait += b;
  Live.rz({ ...(P ? { x: P.x, y: P.y, a: P.a, f: P.gun > 0 ? 1 : 0, g: P.arm } : {}), ...(me.arm ? { A: 1, w: g.pods.map(q => q.id) } : {}), ...(h.length ? { h } : {}), ...(me.k.length ? { k: me.k.splice(0, 12) } : {}), ...(b ? { b } : {}), ...(me.d ? { d: 1 } : {}),
    ...(mine ? { c: g.mate ? g.mate.hold : 0, B: { x: e.x, y: e.y, m: e.m, p: e.pull > 0 ? 1 : 0, e: cues.splice(0, 4) } } : {}), ...(mine && me.s ? { s: 1 } : {}) }); me.d = me.s = 0; if (!mine) cues.length = 0;
}
function sync(v) {
  if (!me || !v || v.seed !== n) return; const was = r; r = v; for (const q of me.h.values()) q.wait = 0; me.king.wait = 0; if (!window.Asalto || !Asalto.on) return;
  for (const id of Object.keys(v.p)) if (id !== G.me) { const a = was.p[id], b = v.p[id]; if (!a) Asalto.news('entra', id); else if (b.gone && !a.gone && !v.end) Asalto.news('sale', id); else if (b.down > (a.down || 0)) Asalto.news('cae', id); }
}
function hear(q) {
  if (!me) return; const p = peers.get(q.id) || {}; peers.set(q.id, Object.assign(p, { px: p.sx ?? q.x, py: p.sy ?? q.y, x: q.x, y: q.y, a: q.a, f: q.f, arm: q.g, t: performance.now() }));
  if (q.B) { me.him = q.B; me.heard.push(...q.B.e); if (me.heard.length > 6) me.heard.splice(0, me.heard.length - 6); }
}
const where = id => { const p = peers.get(id); if (!p || p.x == null || !(p.x || p.y)) return null; const k = clamp((performance.now() - p.t) / 190), d = Math.hypot(p.x - p.px, p.y - p.py); p.sx = d > 120 ? p.x : p.px + (p.x - p.px) * k; p.sy = d > 120 ? p.y : p.py + (p.y - p.py) * k; return { id, x: p.sx, y: p.sy, a: p.a, f: p.f, arm: p.arm, down: (r.p[id] || {}).down > Live.now(), moving: d > 1 && k < 1 }; };

// what raid.js asks for and tells
const net = {
  since, pods: () => r.pods, mate: () => r.mate, boss: () => r.boss, full: () => r.beam, end: () => r.end, dead: () => r.dead,
  left: i => { const q = me.h.get(i); return r.pods[i].f * r.beam - (q ? q.d + q.wait : 0); }, kingLeft: () => (r.boss ? r.boss.f * r.boss.full - me.king.d - me.king.wait : 1), host: () => !!r.boss && r.boss.host === G.me,
  hit(i, d) { const q = me.h.get(i) || { d: 0, wait: 0 }; q.d += d; me.h.set(i, q); }, king(d) { me.king.d += d; }, killed(id) { me.k.push(id); }, seize() { me.s = 1; }, down() { me.d = 1; }, armed(k) { me.arm = k; report(); },
  note(k, o) { if (!r || !r.boss || r.boss.host !== G.me) return; const c = k === 'apunta' && o.what !== 'rayo' ? o.what : k === 'llega' && o.who === 'jefe' ? 'anillo' : CUES[k]; if (c && cues.length < 4) cues.push(c); },
  him: () => me.him, cues: () => me.heard.splice(0),
};
Live.on.raid = sync; Live.on.rz = hear;
window.Escuadra = { enter, leave, net, others, team, use(v) { g = v; }, peers: () => others().map(where).filter(Boolean), saved: id => r && r.saved[id] && r.saved[id].who, get all() { return r ? Object.values(r.saved).map(q => q.who) : []; }, get state() { return { r, g, me, peers }; } };
})();
