// Whoever opens the station without saying who they are is a ghost, and whoever uses a character without having connected is a copy
// of it. Ultron goes after both, only on their own screen: nobody else sees the ghost, and for the rest he goes on with his errands.
(() => {
const { T } = World, G = Game, NEAR = 36, tile = (x, y) => [Math.floor(x / T), Math.floor((y - 4) / T)], dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cap = s => s[0].toUpperCase() + s.slice(1), busy = () => !!document.querySelector('dialog[open],.nave');

// ---------------------------------------------------------------- the ghost's body, the size of a person: a sheet with eyes
const drawn = new Map();
function art(dir, fr) {
  const key = dir + fr; let c = drawn.get(key); if (c) return c; c = document.createElement('canvas'); c.width = Sprites.SW; c.height = Sprites.SH; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
  [3, 5, 6, 6, 7, 7, 7].forEach((w, i) => r(12 - w, 6 + i, w * 2, 1, '#dbe8ff')); r(5, 13, 14, 17, '#dbe8ff'); r(4, 17, 16, 4, '#dbe8ff');
  for (let x = 5; x < 19; x++) r(x, 30, 1, [4, 5, 3, 1, 1, 3, 5][(x + fr * 2) % 7], '#dbe8ff');
  r(17, 11, 2, 19, '#a9bfe4'); r(16, 9, 2, 3, '#a9bfe4'); r(19, 18, 1, 3, '#a9bfe4'); r(8, 8, 3, 1, '#ffffff'); r(6, 11, 1, 5, '#ffffff');
  const e = { d: [8, 13], l: [6, 10], r: [11, 15] }[dir]; if (e) { for (const x of e) { r(x, 13, 3, 4, '#141c30'); r(x, 13, 1, 1, '#ffffff'); } r(dir === 'd' ? 11 : dir === 'l' ? 8 : 13, 19, 2, 2, '#141c30'); }
  drawn.set(key, c); return c;
}
// the same drawing, see-through, for the first-person view
const pale = new WeakMap();
function veil(c) { if (!c) return c; let v = pale.get(c); if (v) return v; v = document.createElement('canvas'); v.width = c.width; v.height = c.height; const g = v.getContext('2d'); g.globalAlpha = .5; g.drawImage(c, 0, 0); pale.set(c, v); return v; }

// ---------------------------------------------------------------- who he goes after
// without the relay nobody can say who they are, so nobody is accused; nor is whoever is connected on another device
const known = () => !!(window.Live && Live.enabled && Live.linked && !Live.elsewhere);
const away = id => { const a = G.actors[id]; return known() && !!a && !a.online; };
function prey() {
  if (G.spirit) return G.spirit; if (!G.me || !known() || Live.id === G.me) return null; return G.actors[G.me] || null;
}
const hunting = () => !(G.playing || G.scene || G.tele || G.view !== 'station' || (window.Invader && Invader.state.on) || (window.Asalto && Asalto.on));
setInterval(() => { if (!G.state || !window.Live) return; const in_ = !!(G.me || Live.id || Live.elsewhere); if (G.spirit ? in_ : !in_ && known()) G.haunt(!G.spirit); }, 250);

// ---------------------------------------------------------------- what he tells them. {a}: what he calls them, {n}: the character, {r}: the room
const GHOST = {
  call: ['espectro', 'sombra', 'silueta', 'anomalía', 'visita sin nombre', 'mancha translúcida', 'señal sin dueño', 'error de lectura', 'corriente de aire', 'sábana con wifi'],
  first: ['Alto. ¿Y tú quién eres?', 'Algo acaba de entrar sin nombre. Voy a verlo de cerca.', 'Otra sombra en la Esclusa. Identifícate.'],
  how: ['Envía !entrar en el grupo. Hasta tú puedes, {a}.', 'Toca Identificarme. Más claro no puedo ser.', '¿Sin personaje? Envía !soy y tu nombre. Te espero con poca ilusión.', 'El bot del grupo sabe quién eres. Yo prefiero que me lo digas tú.'],
  still: ['No moverte no te hace invisible. Lo otro, casi.', 'Sigo aquí, {a}. Tengo paciencia de máquina.', '¿Pensando un nombre? Con el tuyo basta.'],
  room: ['En {r} tampoco saben quién eres.', '{r}. Otra sala donde no estás en la lista.', 'Ahora {r}. Recorres mucho para no ser nadie.'],
  all: ['Identifícate, {a}.', 'Veo a través de ti. Literalmente.', 'Ni nombre, ni número, ni vergüenza.', 'He visto errores de sistema con más personalidad.', 'Esta estación tiene puerta. Tú entraste como una corriente de aire.',
    'Camina lo que quieras, {a}. Voy detrás.', '¿Te escondes o no terminaste de cargar?', 'Hasta la cafetera tiene nombre aquí. Tú no.', 'No respondes. Los muebles tampoco, y a ellos los respeto.', 'Tu silencio no es misterio, {a}. Es falta de credenciales.',
    'Puedo calcular mil futuros. En ninguno adivino quién eres.', 'Ese traje de sábana no engaña a nadie.', '{A}. Así te llamo mientras no me corrijas.', 'El Juez pide pruebas. Yo, un nombre. Soy la parte amable.', 'Qué manera tan discreta de invadir.',
    'Miras todo y no firmas nada. Conozco esa cobardía.', 'Mao Merin no sabría en qué carpeta ponerte.', 'Sigues aquí, {a}. Yo también.', 'Cada paso tuyo es un paso de nadie. Qué desperdicio.', 'Un fantasma de verdad al menos asusta.',
    'Arquitectos construye cosas. Tú, {a}, atraviesas el decorado.', 'Me han perseguido ejércitos. Ahora persigo una sábana.'] };
const COPY = {
  call: ['copia de {n}', 'eco de {n}', '{n} de utilería', 'holograma de {n}', 'supuesta versión de {n}', '{n} sin verificar', 'reflejo de {n}', 'boceto de {n}'],
  first: ['Tienes la cara de {n}. Te falta la prueba.', '¿{n}? Eso dice la ropa. La ropa miente.', 'Alto, {a}. No te he visto entrar.'],
  how: ['Envía !entrar en el grupo y sabré que eres {n}.', 'Toca Identificarme, {a}. Si eres {n}, no tienes nada que temer.', 'Conéctate. El bot revisa tu número y yo dejo de seguirte.', 'No insistas con esa cara. Insiste con !entrar.'],
  still: ['¿Te quedaste sin guion, {a}?', 'Ahí, sin moverte, casi pareces real.', 'Puedo esperar a {n} todo el día. A ti, no tanto.'],
  room: ['{r}. {n} sabría qué hacer aquí.', 'Te sigo hasta {r}, {a}. No te emociones.', 'En {r} también piden identificación. La pido yo.'],
  all: ['{A}, conéctate. No converso con disfraces.', 'Eres {n} hasta donde alcanza la ropa.', 'Media transparencia, media verdad. Conéctate.', 'Cualquiera escoge un personaje. Demuestra que es tuyo.', 'Si de verdad eres {n}, qué presentación tan floja.',
    'Se ve la pared detrás de ti. Con {n} eso no pasa.', 'Voy a seguirte hasta que aparezca {n} o se acabe el pasillo.', 'Tu agente me pregunta quién eres. No sé qué decirle.', 'He visto mejores imitaciones de {n}. Pocas, pero las hay.', 'Sin conexión eres decorado, {a}.',
    'Los demás no te ven. Yo sí, por desgracia.', 'Un personaje sin confirmar, y con zapatos. Fascinante.', 'Si {n} se entera de que andas así, se conecta por vergüenza.', 'Te sigo por método, {a}. No por interés.', '{n} habría saludado. Probablemente mal.',
    'Firmar es gratis, {a}. Fingir te está costando mi respeto.', 'Dos {n} en el mismo mundo serían demasiados. Uno sin confirmar ya lo es.'],
  boss: ['Usar la cara del jefe sin credenciales. Audaz y torpe.', 'Hasta el jefe firma al entrar, {a}.'] };
// to the characters of whoever is not connected, when he passes by their desk. Everybody sees these
const ABSENT = ['{n}, tu silla la ocupa un holograma.', '{n}: o te conectas o te archivo como mobiliario.', 'Se ve la pared detrás de {n}. Diagnóstico: ausencia.', 'Conéctate, {n}. No discuto con reflejos.', 'Demuestra que eres {n}. Te espero, aunque no mucho.',
  '{n} de utilería. Que venga la versión completa.', 'Otra vez sin conectar, {n}. Ni para disimular.', '¿Eres {n} o el salvapantallas de {n}?', 'Un !entrar, {n}. Tres segundos. Lo he medido.', 'Muy convincente el silencio, {n}. Ahora identifícate.'];
const nameOf = a => a.p.alias || a.p.name, absent = (id, k) => ABSENT[Math.floor(Robot.dice(k, 11) * ABSENT.length)].replaceAll('{n}', nameOf(G.actors[id]));
// every line of a list before repeating one
const bags = new Map();
function draw(L) { let b = bags.get(L) || []; if (!b.length) { const was = b.was; b = [...L].sort(() => Math.random() - .5); if (b.length > 1 && b[b.length - 1] === was) b.unshift(b.pop()); } const x = b.pop(); b.was = x; bags.set(L, b); return x; }
function phrase(h, a, t) {
  const S = a.spirit ? GHOST : COPY, n = a.spirit ? '' : nameOf(a), r = World.roomAt(...tile(a.x, a.y)), moved = r && r.id !== 'pasillo' && r.id !== h.room && h.said > 1; if (r) h.room = r.id; h.said++;
  const L = h.said === 1 ? S.first : h.said % 4 === 3 ? S.how : moved ? S.room : t - h.still > 9e3 && h.said % 2 ? S.still : a.p.ceo && h.said % 6 === 2 ? S.boss || S.all : S.all, who = draw(S.call);
  return draw(L).replaceAll('{a}', who).replaceAll('{A}', cap(who)).replaceAll('{r}', r ? r.name : 'Aquí').replaceAll('{n}', n);
}

// ---------------------------------------------------------------- the chase. from: where he was when it began
let hunt = null;
function chase(from, t, dt) {
  const a = hunting() ? prey() : null; if (!a) { hunt = null; return null; }
  if (!hunt || hunt.id !== a.p.id) hunt = { id: a.p.id, x: from.x, y: from.y, dir: 'd', path: [], key: '', side: false, room: '', said: 0, still: t, ax: a.x, ay: a.y, next: t + 700, line: '', until: 0 };
  const h = hunt, d = dist(h, a), here = tile(h.x, h.y), goal = tile(a.x, a.y), key = goal.join(); if (Math.hypot(a.x - h.ax, a.y - h.ay) > 3) { h.ax = a.x; h.ay = a.y; h.still = t; }
  if (d < NEAR && !h.side) { h.path = []; h.key = ''; if (d < 17 && !a.moving) { const q = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, 1]].map(([x, y]) => [goal[0] + x, goal[1] + y]).find(o => World.free(...o)); if (q) { h.path = World.path(...here, ...q); h.side = h.path.length > 0; } } }   // on top of them: a step aside
  else if (!h.side && (key !== h.key || !h.path.length)) { h.key = key; h.path = World.path(...here, ...goal); }
  let left = (d > 300 ? .24 : d > 90 ? .135 : .1) * dt, moving = false;
  while (h.path.length && left > 0) { const gx = h.path[0][0] * T + 12, gy = h.path[0][1] * T + 18, dx = gx - h.x, dy = gy - h.y, q = Math.hypot(dx, dy); moving = true; if (q > .4) h.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u'; if (q <= left) { h.x = gx; h.y = gy; left -= q; h.path.shift(); } else { h.x += dx / q * left; h.y += dy / q * left; left = 0; } }
  if (!h.path.length) h.side = false; if (!moving) h.dir = Math.abs(a.x - h.x) > Math.abs(a.y - h.y) ? (a.x > h.x ? 'r' : 'l') : a.y > h.y ? 'd' : 'u';
  if (h.line && t > h.until) { h.line = ''; h.next = t + 1700 + Math.random() * 2300; }
  if (!h.line && t > h.next) { if (busy() || d > 230) h.next = t + 300; else { h.line = phrase(h, a, t); h.until = t + 2300 + h.line.length * 58; } }
  return { x: h.x, y: h.y, dir: h.dir, moving, said: h.line };
}
window.Fantasma = { art, veil, prey, away, absent, chase, GHOST, COPY, ABSENT, get hunt() { return hunt; } };
})();
