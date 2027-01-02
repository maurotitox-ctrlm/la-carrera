// Live presence, voice and the shared Salon. Connects to the relay (Cloudflare), which knows positions, who is in the
// Salon and what happens on its stage, game table and jukebox, nothing else. A device proves who it is with the private link the
// bot sends for !entrar; without it you only watch.
// The microphone is captured only while it is on: turning it off releases the device, it does not just mute it.
(() => {
const RELAY = window.LIVE_URL || (location.hostname === 'maurotitox-ctrlm.github.io' ? 'https://la-carrera.arquitectos-tsunami.workers.dev' : null);
const KEY = 'lacarrera.token', G = Game, on = {}, emit = (k, ...a) => on[k] && on[k](...a);
let mem = null;   // private mode: the session lasts for this visit
const token = { get() { try { return localStorage.getItem(KEY) || mem; } catch { return mem; } }, set(v) { mem = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private mode */ } } };
let ws = null, id = null, linked = false, tries = 0, retry = 0, lost = 0, elsewhere = false, heard = 0, sent = '', calls = new Map(), callN = 0, canVoice = false, again = 0, redo = null;   // again: voice to restore after a drop, 1 listening, 2 with the microphone on; redo: the restore under way
let skew = 0, stage = null, four = null, chess = null, music = null, tele = null, alien = null, npc = null, imp = null, mis = null, raid = null, chat = [], top = [];   // skew: the relay's clock minus this device's
const BOT = '_ultron';   // he has a voice, but he is not one of the people
const people = new Map();   // pid -> {v: voice, trail: [{t, x, y, d, w, s}]}: everyone online except this device

// ---------------------------------------------------------------- presence
// the trail is what they walked lately; game.js draws them a moment late along it, so movement is even on any network
function step(q, o) {
  let t = performance.now(); if (o.k) { const off = t - o.k; q.base = q.base == null || off < q.base || off - q.base > 1500 ? off : q.base + (off - q.base) * .02; q.trail.late = Math.max(off - q.base, (q.trail.late || 0) * .985); t = q.base + o.k; }   // the step's own time: messages that arrive together do not become a jump
  const z = q.trail[q.trail.length - 1]; if (z && t <= z.t) t = z.t + 1; if (z && t - z.t > 260) q.trail.push({ ...z, t: t - 110 }); q.trail.push({ t, x: o.x, y: o.y, d: o.d, w: o.w, s: o.s }); if (q.trail.length > 24) q.trail.splice(0, q.trail.length - 24);
}
const put = pid => { const a = G.actors[pid], q = people.get(pid); if (!a) return; const was = a.live; a.online = !!q || (linked && pid === id); a.live = q && q.trail.length ? q.trail : null; a.voice = q ? q.v : pid === id && V.on ? (V.mic ? 2 : 1) : 0; if (was && !a.live) G.sendHome(pid); };
const stay = q => { clearTimeout(q.bye); q.bye = 0; };
function part(pid) { const q = people.get(pid); if (!q || q.bye) return; q.v = 0; forget(pid); q.bye = setTimeout(() => { if (people.get(pid) === q) { people.delete(pid); refresh(); } }, 4500); refresh(); }   // they may be back in a moment
const refresh = () => { for (const pid of Object.keys(G.actors)) put(pid); emit('change'); };
const send = m => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
function rpc(op, o = {}) { return new Promise((ok, no) => { const n = ++callN, t = setTimeout(() => { calls.delete(n); no(new Error('tiempo')); }, 15e3); calls.set(n, r => { clearTimeout(t); r.error ? no(Object.assign(new Error(r.error), { left: r.left })) : ok(r); }); if (!send({ t: 'rpc', n, op, ...o })) { clearTimeout(t); calls.delete(n); no(new Error('red')); } }); }
function where() { const a = id && G.me === id && G.actors[id]; return a ? { t: 'm', x: Math.round(a.x), y: Math.round(a.y), d: a.dir, w: a.moving ? 1 : 0, s: a.moving ? 0 : a.chair ? 3 : a.sofa ? 2 : a.seat ? 1 : 0 } : null; }
function report(force) { const m = where(); if (!m) return; const k = JSON.stringify(m); if ((force || k !== sent) && send({ ...m, k: Math.round(performance.now()) % 1e9 + 1 })) sent = k; }

function connect() {
  clearTimeout(retry); if (!RELAY || elsewhere || (ws && ws.readyState < 2)) return;
  const s = ws = new WebSocket(RELAY.replace(/^http/, 'ws') + '/ws'); sent = '';
  s.onopen = () => { heard = Date.now(); s.send(JSON.stringify({ t: 'hi', av: 1, token: token.get() || undefined })); };
  s.onmessage = e => { if (ws !== s) return; heard = Date.now(); if (e.data !== 'pong') hear(JSON.parse(e.data)); };
  s.onclose = e => ended(s, e.code); setTimeout(() => { if (ws === s && s.readyState === 0) { s.close(); ended(s, 0); } }, 9e3);
}
function ended(s, code) {   // closed, or silent for too long
  if (ws !== s) return; ws = null; for (const f of [...calls.values()]) f({ error: 'red' }); calls.clear(); again = redo ? redo.n : V.on ? (V.mic || V.held ? 2 : 1) : 0; redo = null; hangUp();
  if (code === 4001) { elsewhere = true; again = 0; id = null; emit('elsewhere'); } if (code === 4003) { token.set(null); id = null; again = 0; emit('out'); }
  clearTimeout(lost); if (elsewhere || code === 4003) vanish(true); else lost = setTimeout(vanish, 6e3);   // phones drop out for a second or two: nobody disappears for that
  refresh(); if (!elsewhere) retry = setTimeout(connect, Math.min(3e4, 500 * 2 ** tries++) * (.7 + Math.random() * .6));
}
// after a change of network the old connection looks open but nobody hears it: ask, and start again without an answer
function probe(wait) { const s = ws; if (!s || s.readyState !== 1) return connect(); const h = heard; s.send('ping'); setTimeout(() => { if (ws === s && heard === h) { s.close(); ended(s, 0); } }, wait); }
const wake = () => { tries = 0; probe(2500); };
// the song goes on through a drop, but not when this person moves to another tab or device
function vanish(quiet) { const was = linked; linked = false; people.clear(); setStage(null); setFour(null); setChess(null); if (quiet === true) { setMusic(null); setTele(null); setAlien(null); setImp(null); mis = null; emit('mis', null); } refresh(); if (was && quiet !== true) emit('link', false); }
function setStage(s) { const was = stage; stage = s || null; if (was || stage) emit('stage', stage, was); rule(); }
function setFour(g) { const was = four; four = g || null; emit('four', four, was); }
function setChess(g) { const was = chess; chess = g || null; emit('chess', chess, was); }
function setMusic(g) { music = g || null; emit('music', music); }
function setTele(g) { tele = g || null; emit('tele', tele); }
function setAlien(g) { alien = g || null; emit('alien', alien); }   // goes on through a drop too: the page works the chase out by itself
function setNpc(g) { npc = g || null; }
function setImp(g) { const was = imp; imp = g || null; if (was || imp) emit('imp', imp, was); rule(); }   // El impostor: only what this person may know
function hear(m) {
  if (m.t === 'r') { const f = calls.get(m.n); calls.delete(m.n); if (f) f(m); return; }
  if (m.t === 'hi') {
    clearTimeout(lost); tries = 0; const back = !linked; linked = true; id = m.id || null; canVoice = !!m.voice; if (m.now) skew = m.now - Date.now(); const old = new Map(people); people.clear();
    for (const p of m.people) { const q = old.get(p.id) || { trail: [] }; stay(q); q.v = p.v; if (p.x != null) step(q, p); people.set(p.id, q); }
    top = m.top || []; if (m.expired) { token.set(null); emit('expired'); } if (id) emit('me', id); refresh(); if (back) emit('link', true); emit('top'); report(true); setStage(m.stage); setFour(m.four); setChess(m.chess); setMusic(m.music); setTele(m.tele); setAlien(m.alien); setNpc(m.npc); setImp(m.imp); mis = m.mis || null; emit('mis', mis); raid = m.raid || null; emit('raid', raid); chat = m.chat || []; emit('chat', chat); emit('desks', m.desks || {}); emit('fresh', m.fresh ? m.fresh.p : [], m.fresh ? m.fresh.feed : []); emit('read', m.read || 0);
    if (again) { const job = redo = { n: again }; again = 0; if (!id) redo = null; else join().then(() => job.n === 2 && mic(true)).catch(() => {}).finally(() => { if (redo === job) redo = null; }); } return;
  }
  if (m.t === 'm') { const q = people.get(m.id) || { v: 0, trail: [] }, fresh = !q.trail.length; stay(q); step(q, m); people.set(m.id, q); put(m.id); if (fresh) emit('change'); return; }
  if (m.t === 'in') { const q = people.get(m.id); if (q) stay(q); else people.set(m.id, { v: 0, trail: [] }); refresh(); if (!q) emit('arrive', m.id); return; }
  if (m.t === 'out') return part(m.id);
  if (m.t === 'v' && m.id === BOT) { if (npc) setNpc({ ...npc, v: m.v }); if (!m.v) forget(BOT); else if (m.pub && V.on) pull([BOT]); return; }
  if (m.t === 'npc') { skew = Math.max(skew, m.now - Date.now()); return setNpc(m.g); }
  if (m.t === 'npcsay') { if (window.Ultron) Ultron.say(m.x); emit('npcsay', m.x); return; }   // the event is for tests/test_ultron_vivo.py
  if (m.t === 'v') { const q = people.get(m.id); if (q) { const before = q.v; q.v = m.v; if (V.on && !before && m.v) Sound.fx('open'); } if (!m.v) forget(m.id); else if (m.pub && V.on && m.id !== id) pull([m.id]); refresh(); return; }
  if (m.t === 'vout') { hangUp(); refresh(); return; }
  if (m.t === 'stage') { skew = Math.max(skew, m.now - Date.now()); return setStage(m.s); }   // the message that travelled least gives the best clock
  if (m.t === 'four') return setFour(m.g);
  if (m.t === 'chess') { skew = Math.max(skew, m.now - Date.now()); return setChess(m.g); }
  if (m.t === 'music') { skew = Math.max(skew, m.now - Date.now()); return setMusic(m.g); }
  if (m.t === 'tele') { skew = Math.max(skew, m.now - Date.now()); return setTele(m.g); }
  if (m.t === 'alien') { skew = Math.max(skew, m.now - Date.now()); return setAlien(m.g); }
  if (m.t === 'term') return emit('term', m);
  if (m.t === 'fresh') return emit('fresh', m.p.map(p => ({ u: m.u, p })), m.feed);   // somebody changed something, here or in WhatsApp
  if (m.t === 'desk') return emit('desk', m.id, m.s);
  if (m.t === 'mz') return emit('mz', m);
  if (m.t === 'rz') return emit('rz', m);
  if (m.t === 'raid') { skew = Math.max(skew, m.now - Date.now()); raid = m.g; return emit('raid', raid); }
  if (m.t === 'mis') { skew = Math.max(skew, m.now - Date.now()); mis = m.g; return emit('mis', mis); }
  if (m.t === 'juke') return emit('juke', m.k, m.x);
  if (m.t === 'imp') { skew = Math.max(skew, m.now - Date.now()); return setImp(m.g); }
  if (m.t === 'top') { top = m.top; return emit('top', m.by, m.n); }
  if (m.t === 'e') { if (m.id !== id) G.react(m.id, m.k); return; }
  if (m.t === 'say') { const q = { id: m.id, x: m.x, at: m.at || Date.now() + skew }; if (!m.g) { chat = [...chat, q].slice(-60); emit('chat', chat, q); } if (m.id !== id) { G.say(m.id, short(m.x)); emit('said', m.id, m.x, !!m.g); } return; }   // g: from a game of El impostor, which has its own place to write
  if (m.t === 'bell') emit('bell', m.id);
}
setInterval(() => { report(); if (V.on && (G.room !== 'salon' || G.me !== id)) leave(); }, 110);
setInterval(() => { if (ws && ws.readyState === 1) probe(6e3); }, 25e3);
addEventListener('online', wake); if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', wake);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

async function post(path, body) { const r = await fetch(RELAY + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(r.status === 401 ? 'enlace' : 'red'); return r.json(); }
async function upload(name, data) {   // a file for one's own agent. Answers its key
  let r; try { r = await fetch(RELAY + '/term-up', { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-name': name, 'x-token': token.get() || '' }, body: data }); } catch { throw new Error('subida'); }
  const q = await r.json().catch(() => ({})); if (!r.ok || !q.k) throw new Error(['tipo', 'grande', 'cupo', 'sesion'].includes(q.error) ? q.error : 'subida'); return q.k;
}
async function login(ticket) { if (!RELAY) throw new Error('red'); const r = await post('/login', { ticket }); token.set(r.token); reopen(); return r.id; }
function reopen() { elsewhere = false; tries = 0; again = 0; redo = null; const s = ws; ws = null; clearTimeout(lost); hangUp(); vanish(true); if (s) s.close(); connect(); }
function logout() { const t = token.get(); token.set(null); id = null; if (t && RELAY) post('/logout', { token: t }).catch(() => {}); reopen(); refresh(); }

// ---------------------------------------------------------------- what the Salon shares
const act = (op, what, o = {}) => rpc(op, { ...o, do: what });
function react(k) { if (!id || !send({ t: 'e', k })) return false; G.react(id, k); return true; }   // shown here at once, without waiting for the relay
function say(x) { x = String(x).replace(/\s+/g, ' ').trim().slice(0, 240); if (!x || !id || !send({ t: 'say', x })) return false; G.say(id, short(x)); return true; }
const short = x => (x.length > 120 ? x.slice(0, 118).trimEnd() + '...' : x);   // over the character; the whole of it is in the chat

// ---------------------------------------------------------------- voice: one peer connection to the SFU, one change at a time
// held: the microphone was on and the debate closed it; it comes back when that person may talk again
const V = { on: false, busy: false, mic: false, held: false, pc: null, track: null, sender: null, ears: new Map(), mids: new Map(), chain: Promise.resolve(), blocked: false };
const seq = f => { const p = V.chain.then(f); V.chain = p.catch(() => {}); return p; };
const linkedUp = pc => new Promise((ok, no) => { const t = setTimeout(() => done(new Error('voz')), 15e3), done = e => { clearTimeout(t); pc.removeEventListener('connectionstatechange', look); e ? no(e) : ok(); }, look = () => { if (pc.connectionState === 'connected') done(); else if (/failed|closed/.test(pc.connectionState)) done(new Error('voz')); }; pc.addEventListener('connectionstatechange', look); look(); });
function forget(pid) { V.mids.delete(pid); const q = V.ears.get(pid); if (q) { q.el.pause(); q.el.srcObject = null; V.ears.delete(pid); } }
function hangUp() { if (V.track) { V.track.onended = null; V.track.stop(); } if (V.pc) V.pc.close(); for (const pid of [...V.ears.keys()]) forget(pid); const was = V.on; Object.assign(V, { on: false, busy: false, mic: false, held: false, pc: null, track: null, sender: null, blocked: false, chain: Promise.resolve() }); V.mids.clear(); Sound.duck(false); if (was) Sound.fx('close'); }
// in a fight, or watching one of its scenes, the Salon is not heard nor does it hear them. Nobody is taken out of the voice: it comes back by itself
const aboard = () => !!document.querySelector('.asalto,.nave,.vuelo'); let far = false;
function distance() { const v = aboard(); if (v === far) return; far = v; for (const q of V.ears.values()) q.el.muted = v; if (V.on) Sound.duck(!v); }
const mayTalk = () => !aboard() && (!stage || !stage.talk || stage.talk.includes(id)) && !(imp && imp.me && (imp.phase === 'play' || (imp.phase === 'meet' && imp.me.dead)));
function rule() {   distance(); // during a round only the table talks: the others are closed, and opened again afterwards
  if (!V.on || V.busy) return;
  if (V.mic && !mayTalk()) { mic(false, true).catch(() => {}); if (!far) emit('hush', true); else quietly = true; }
  else if (V.held && !V.mic && mayTalk()) mic(true).then(() => { if (!quietly) emit('hush', false); quietly = false; }).catch(() => { V.held = false; });
}
let quietly = false; setInterval(rule, 250);

async function join() {
  if (V.on || V.busy) return; if (!window.RTCPeerConnection) throw new Error('navegador'); V.busy = true; emit('change');
  try {
    report(true); const r = await rpc('join'), pc = V.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' });
    pc.ontrack = e => { const pid = [...V.mids].find(([, mid]) => mid === e.transceiver.mid)?.[0]; if (!pid || V.pc !== pc) return; const old = V.ears.get(pid); if (old) old.el.srcObject = null; const el = new Audio(); el.autoplay = true; el.muted = far; el.srcObject = new MediaStream([e.track]); V.ears.set(pid, { el, recv: e.receiver }); el.play().catch(() => { V.blocked = true; emit('change'); }); };
    pc.onconnectionstatechange = () => { if (V.pc === pc && pc.connectionState === 'failed') { leave(); emit('lost'); } };
    V.on = true; V.busy = false; Sound.duck(true); Sound.fx('open'); refresh(); pull(r.talkers || []);
  } catch (e) { hangUp(); refresh(); throw e; }
}
function pull(ids, last) {
  const pc = V.pc; if (!ids.length) return;
  seq(async () => {
    const want = ids.filter(q => !V.mids.has(q) && (people.has(q) || q === BOT)); if (V.pc !== pc || !want.length) return;
    const r = await rpc('pull', { ids: want }); if (V.pc !== pc) return; for (const [q, mid] of Object.entries(r.mids || {})) V.mids.set(q, mid);
    if (r.sdp) { await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await rpc('answer', { sdp: pc.localDescription.sdp }); }
    if (!last && want.some(q => !V.mids.has(q))) setTimeout(() => { if (V.pc === pc) pull(want, true); }, 1500);
  }).catch(e => { console.info('voz: pull', e.message); if (!last && V.pc === pc) setTimeout(() => { if (V.pc === pc) pull(ids, true); }, 2000); });
}
async function mic(want, byRule) {
  if (!V.on || V.busy || want === V.mic) return; const pc = V.pc;
  if (!want) { V.held = !!byRule; V.mic = false; if (V.track) { V.track.onended = null; V.track.stop(); V.track = null; } refresh(); await seq(async () => { if (V.pc !== pc) return; if (V.sender) await V.sender.replaceTrack(null); await rpc('mic', { on: false }); }); return; }
  if (!mayTalk()) { V.held = true; emit('change'); throw new Error('turno'); }
  V.busy = true; V.held = false; emit('change'); let track = null;
  try {
    if (!navigator.mediaDevices) throw new Error('navegador');
    track = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0];
    await seq(async () => {
      if (V.pc !== pc) throw new Error('salon');
      if (V.sender) { await V.sender.replaceTrack(track); await rpc('mic', { on: true }); }
      else { const tr = pc.addTransceiver(track, { direction: 'sendonly' }); await pc.setLocalDescription(await pc.createOffer()); const r = await rpc('pub', { mid: tr.mid, sdp: pc.localDescription.sdp }); if (V.pc !== pc) throw new Error('salon'); await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); await linkedUp(pc); await rpc('live'); V.sender = tr.sender; }
    });
    if (V.pc !== pc) throw new Error('salon'); V.track = track; V.mic = true; track.onended = () => mic(false).catch(() => {});
  } catch (e) { if (track) track.stop(); if (V.pc !== pc) throw new Error('fuera'); if (track && !V.sender) leave(); throw e; } finally { if (V.pc === pc) V.busy = false; refresh(); }
}
function leave() { redo = null; if (!V.on && !V.busy) return; send({ t: 'rpc', n: 0, op: 'leave' }); hangUp(); refresh(); }
addEventListener('pointerdown', () => { if (V.blocked) { V.blocked = false; for (const q of V.ears.values()) q.el.play().catch(() => { V.blocked = true; }); emit('change'); } }, { capture: true });
addEventListener('pagehide', () => leave());

// who is talking, from the levels the browser already measures
const loud = pid => { if (pid === BOT) { if (window.Ultron) Ultron.talk = performance.now() + 380; return; } const a = G.actors[pid]; if (a) a.talk = performance.now() + 380; };
setInterval(async () => {
  if (!V.on) return; for (const [pid, q] of V.ears) try { for (const r of (await q.recv.getStats()).values()) if (r.type === 'inbound-rtp' && r.audioLevel > .015) loud(pid); } catch { /* closed meanwhile */ }
  if (V.mic && V.sender) try { for (const r of (await V.sender.getStats()).values()) if (r.type === 'media-source' && r.audioLevel > .015) loud(id); } catch { /* closed meanwhile */ }
}, 160);

window.Live = { on, mz: q => send({ t: 'mz', ...q }), rz: q => send({ t: 'rz', ...q }), get raid() { return raid; }, get chat() { return chat; }, get far() { return far; }, get mis() { return mis; }, paper: f => `${RELAY}/paper/${f}`, upload, connect, login, logout, join, leave, mic, refresh, act, react, say, resume: reopen, V, people, now: () => Date.now() + skew, get enabled() { return !!RELAY; }, get linked() { return linked; }, get id() { return id; }, get online() { return !!ws && ws.readyState === 1; }, get canVoice() { return canVoice; }, get elsewhere() { return elsewhere; }, get stage() { return stage; }, get four() { return four; }, get chess() { return chess; }, get top() { return top; }, get music() { return music; }, get tele() { return tele; }, get alien() { return alien; }, get npc() { return npc; }, get imp() { return imp; }, mayTalk,
  isOn: pid => (linked && pid === id) || people.has(pid), inVoice: () => [...people.values()].filter(q => q.v).length + (V.on ? 1 : 0) };
})();
