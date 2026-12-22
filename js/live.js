// Live presence and voice. Connects to the relay (Cloudflare), which knows positions and who is in the Salon, nothing
// else. A device proves who it is with the private link the bot sends for !entrar; without it you only watch.
// The microphone is captured only while it is on: turning it off releases the device, it does not just mute it.
(() => {
const RELAY = window.LIVE_URL || (location.hostname === 'maurotitox-ctrlm.github.io' ? 'https://la-carrera.arquitectos-tsunami.workers.dev' : null);
const KEY = 'lacarrera.token', G = Game, on = {}, emit = (k, ...a) => on[k] && on[k](...a);
let mem = null;   // private mode: the session lasts for this visit
const token = { get() { try { return localStorage.getItem(KEY) || mem; } catch { return mem; } }, set(v) { mem = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private mode */ } } };
let ws = null, id = null, tries = 0, retry = 0, elsewhere = false, heard = 0, sent = '', calls = new Map(), callN = 0, canVoice = false, again = 0;   // again: voice to restore after a drop, 1 listening, 2 with the microphone on
const people = new Map();   // pid -> {pos, v}: everyone online except this device

// ---------------------------------------------------------------- presence
const put = pid => { const a = G.actors[pid], q = people.get(pid); if (!a) return; const was = a.live; a.online = !!q || pid === id; a.live = q && q.pos ? q.pos : null; a.voice = q ? q.v : pid === id && V.on ? (V.mic ? 2 : 1) : 0; if (was && !a.live) G.sendHome(pid); };
const refresh = () => { for (const pid of Object.keys(G.actors)) put(pid); emit('change'); };
const send = m => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };
function rpc(op, o = {}) { return new Promise((ok, no) => { const n = ++callN, t = setTimeout(() => { calls.delete(n); no(new Error('tiempo')); }, 15e3); calls.set(n, r => { clearTimeout(t); r.error ? no(new Error(r.error)) : ok(r); }); if (!send({ t: 'rpc', n, op, ...o })) { clearTimeout(t); calls.delete(n); no(new Error('red')); } }); }
function where() { const a = id && G.me === id && G.actors[id]; return a ? { t: 'm', x: Math.round(a.x), y: Math.round(a.y), d: a.dir, w: a.moving ? 1 : 0, s: a.moving ? 0 : a.sofa ? 2 : a.seat ? 1 : 0 } : null; }
function report(force) { const m = where(); if (!m) return; const k = JSON.stringify(m); if ((force || k !== sent) && send(m)) sent = k; }

function connect() {
  clearTimeout(retry); if (!RELAY || elsewhere || (ws && ws.readyState < 2)) return;
  const s = ws = new WebSocket(RELAY.replace(/^http/, 'ws') + '/ws'); sent = '';
  s.onopen = () => { heard = Date.now(); s.send(JSON.stringify({ t: 'hi', token: token.get() || undefined })); };
  s.onmessage = e => { heard = Date.now(); if (e.data !== 'pong') hear(JSON.parse(e.data)); };
  s.onclose = e => {
    if (ws !== s) return; ws = null; people.clear(); for (const f of [...calls.values()]) f({ error: 'red' }); calls.clear(); again = V.on ? (V.mic ? 2 : 1) : 0; hangUp();
    if (e.code === 4001) { elsewhere = true; again = 0; id = null; emit('elsewhere'); } if (e.code === 4003) { token.set(null); id = null; again = 0; emit('out'); }
    refresh(); if (!elsewhere) retry = setTimeout(connect, Math.min(3e4, 1500 * 2 ** tries++) * (.7 + Math.random() * .6));
  };
}
function hear(m) {
  if (m.t === 'r') { const f = calls.get(m.n); calls.delete(m.n); if (f) f(m); return; }
  const pos = o => (o.x == null ? null : { x: o.x, y: o.y, d: o.d, w: o.w, s: o.s });
  if (m.t === 'hi') { tries = 0; id = m.id || null; canVoice = !!m.voice; people.clear(); for (const p of m.people) people.set(p.id, { pos: pos(p), v: p.v }); if (m.expired) { token.set(null); emit('expired'); } if (id) emit('me', id); refresh(); report(true); if (again) { const open = again === 2; again = 0; if (id) join().then(() => open && mic(true)).catch(() => {}); } return; }
  if (m.t === 'm') { const q = people.get(m.id) || { v: 0 }, fresh = !q.pos; q.pos = pos(m); people.set(m.id, q); put(m.id); if (fresh) emit('change'); return; }
  if (m.t === 'in') { people.set(m.id, { pos: null, v: 0 }); refresh(); emit('arrive', m.id); return; }
  if (m.t === 'out') { people.delete(m.id); forget(m.id); refresh(); return; }
  if (m.t === 'v') { const q = people.get(m.id); if (q) { const before = q.v; q.v = m.v; if (V.on && !before && m.v) Sound.fx('open'); } if (!m.v) forget(m.id); else if (m.pub && V.on && m.id !== id) pull([m.id]); refresh(); return; }
  if (m.t === 'vout') { hangUp(); refresh(); }
}
setInterval(() => { report(); if (V.on && (G.room !== 'salon' || G.me !== id)) leave(); }, 110);
setInterval(() => { if (!ws || ws.readyState !== 1) return; if (Date.now() - heard > 7e4) return ws.close(); ws.send('ping'); }, 25e3);
addEventListener('online', () => { tries = 0; connect(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tries = 0; connect(); } });

async function post(path, body) { const r = await fetch(RELAY + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(r.status === 401 ? 'enlace' : 'red'); return r.json(); }
async function login(ticket) { if (!RELAY) throw new Error('red'); const r = await post('/login', { ticket }); token.set(r.token); reopen(); return r.id; }
function reopen() { elsewhere = false; tries = 0; again = 0; const s = ws; ws = null; hangUp(); people.clear(); if (s) s.close(); connect(); }
function logout() { const t = token.get(); token.set(null); id = null; if (t && RELAY) post('/logout', { token: t }).catch(() => {}); reopen(); refresh(); }

// ---------------------------------------------------------------- voice: one peer connection to the SFU, one change at a time
const V = { on: false, busy: false, mic: false, pc: null, track: null, sender: null, ears: new Map(), mids: new Map(), chain: Promise.resolve(), blocked: false };
const seq = f => { const p = V.chain.then(f); V.chain = p.catch(() => {}); return p; };
const linked = pc => new Promise((ok, no) => { const t = setTimeout(() => done(new Error('voz')), 15e3), done = e => { clearTimeout(t); pc.removeEventListener('connectionstatechange', look); e ? no(e) : ok(); }, look = () => { if (pc.connectionState === 'connected') done(); else if (/failed|closed/.test(pc.connectionState)) done(new Error('voz')); }; pc.addEventListener('connectionstatechange', look); look(); });
function forget(pid) { V.mids.delete(pid); const q = V.ears.get(pid); if (q) { q.el.pause(); q.el.srcObject = null; V.ears.delete(pid); } }
function hangUp() { if (V.track) { V.track.onended = null; V.track.stop(); } if (V.pc) V.pc.close(); for (const pid of [...V.ears.keys()]) forget(pid); const was = V.on; Object.assign(V, { on: false, busy: false, mic: false, pc: null, track: null, sender: null, blocked: false, chain: Promise.resolve() }); V.mids.clear(); Sound.duck(false); if (was) Sound.fx('close'); }

async function join() {
  if (V.on || V.busy) return; if (!window.RTCPeerConnection) throw new Error('navegador'); V.busy = true; emit('change');
  try {
    report(true); const r = await rpc('join'), pc = V.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }], bundlePolicy: 'max-bundle' });
    pc.ontrack = e => { const pid = [...V.mids].find(([, mid]) => mid === e.transceiver.mid)?.[0]; if (!pid || V.pc !== pc) return; const old = V.ears.get(pid); if (old) old.el.srcObject = null; const el = new Audio(); el.autoplay = true; el.srcObject = new MediaStream([e.track]); V.ears.set(pid, { el, recv: e.receiver }); el.play().catch(() => { V.blocked = true; emit('change'); }); };
    pc.onconnectionstatechange = () => { if (V.pc === pc && pc.connectionState === 'failed') { leave(); emit('lost'); } };
    V.on = true; V.busy = false; Sound.duck(true); Sound.fx('open'); refresh(); pull(r.talkers || []);
  } catch (e) { hangUp(); refresh(); throw e; }
}
function pull(ids, last) {
  const pc = V.pc; if (!ids.length) return;
  seq(async () => {
    const want = ids.filter(q => !V.mids.has(q) && people.has(q)); if (V.pc !== pc || !want.length) return;
    const r = await rpc('pull', { ids: want }); if (V.pc !== pc) return; for (const [q, mid] of Object.entries(r.mids || {})) V.mids.set(q, mid);
    if (r.sdp) { await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await rpc('answer', { sdp: pc.localDescription.sdp }); }
    if (!last && want.some(q => !V.mids.has(q))) setTimeout(() => { if (V.pc === pc) pull(want, true); }, 1500);
  }).catch(e => { console.info('voz: pull', e.message); if (!last && V.pc === pc) setTimeout(() => { if (V.pc === pc) pull(ids, true); }, 2000); });
}
async function mic(want) {
  if (!V.on || V.busy || want === V.mic) return; const pc = V.pc;
  if (!want) { V.mic = false; if (V.track) { V.track.onended = null; V.track.stop(); V.track = null; } refresh(); await seq(async () => { if (V.pc !== pc) return; if (V.sender) await V.sender.replaceTrack(null); await rpc('mic', { on: false }); }); return; }
  V.busy = true; emit('change'); let track = null;
  try {
    if (!navigator.mediaDevices) throw new Error('navegador');
    track = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0];
    await seq(async () => {
      if (V.pc !== pc) throw new Error('salon');
      if (V.sender) { await V.sender.replaceTrack(track); await rpc('mic', { on: true }); }
      else { const tr = pc.addTransceiver(track, { direction: 'sendonly' }); await pc.setLocalDescription(await pc.createOffer()); const r = await rpc('pub', { mid: tr.mid, sdp: pc.localDescription.sdp }); if (V.pc !== pc) throw new Error('salon'); await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); await linked(pc); await rpc('live'); V.sender = tr.sender; }
    });
    if (V.pc !== pc) throw new Error('salon'); V.track = track; V.mic = true; track.onended = () => mic(false).catch(() => {});
  } catch (e) { if (track) track.stop(); if (V.pc !== pc) throw new Error('fuera'); if (track && !V.sender) leave(); throw e; } finally { if (V.pc === pc) V.busy = false; refresh(); }
}
function leave() { if (!V.on && !V.busy) return; send({ t: 'rpc', n: 0, op: 'leave' }); hangUp(); refresh(); }
addEventListener('pointerdown', () => { if (V.blocked) { V.blocked = false; for (const q of V.ears.values()) q.el.play().catch(() => { V.blocked = true; }); emit('change'); } }, { capture: true });
addEventListener('pagehide', () => leave());

// who is talking, from the levels the browser already measures
const loud = pid => { const a = G.actors[pid]; if (a) a.talk = performance.now() + 380; };
setInterval(async () => {
  if (!V.on) return; for (const [pid, q] of V.ears) try { for (const r of (await q.recv.getStats()).values()) if (r.type === 'inbound-rtp' && r.audioLevel > .015) loud(pid); } catch { /* closed meanwhile */ }
  if (V.mic && V.sender) try { for (const r of (await V.sender.getStats()).values()) if (r.type === 'media-source' && r.audioLevel > .015) loud(id); } catch { /* closed meanwhile */ }
}, 160);

window.Live = { on, connect, login, logout, join, leave, mic, refresh, resume: reopen, V, people, get enabled() { return !!RELAY; }, get id() { return id; }, get online() { return !!ws && ws.readyState === 1; }, get canVoice() { return canVoice; }, get elsewhere() { return elsewhere; }, isOn: pid => pid === id || people.has(pid), inVoice: () => [...people.values()].filter(q => q.v).length + (V.on ? 1 : 0) };
})();
