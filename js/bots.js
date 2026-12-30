// The five bots that work with Grok Bot, in their office behind Mao Merin. One family of robots, drawn in code: the same colours
// and shapes as their profile pictures. on: it already takes orders
(() => {
const { shade, outline } = Sprites, T = 24, INK = '#0b0d12', BLUE = '#3f8fe0', CORAL = '#ef6a4a', VIOLET = '#9a63e0', GREEN = '#35b57c', GOLD = '#e8ab2e';
// desk: its left tile, its row and how many tiles it is wide. The robot stands behind the middle of it
const LIST = [
  { id: 'investigador', name: 'Investigador', c: BLUE, ink: '#9cc9ff', desk: [33, 41, 2], job: 'Busca negocios y datos en la web, y anota de dónde salió cada uno.' },
  { id: 'taller', name: 'Taller', c: GOLD, ink: '#ffd34a', desk: [38, 41, 3], on: true, job: 'Recibe lo que pides con !grok y lo trabaja en un computador en la nube. Entrega textos, tablas, páginas y documentos en el grupo Taller.' },
  { id: 'ventas', name: 'Ventas', c: CORAL, ink: '#ffab94', desk: [44, 41, 2], job: 'Escribe mensajes de venta cortos, distintos para cada negocio.' },
  { id: 'creador', name: 'Creador', c: VIOLET, ink: '#cfb0ff', desk: [35, 44, 2], job: 'Arma páginas de muestra, documentos y archivos.' },
  { id: 'revisor', name: 'Revisor', c: GREEN, ink: '#8fe6bd', desk: [42, 44, 2], job: 'Comprueba los datos, los enlaces y la calidad antes de entregar.' },
];
for (const b of LIST) { const [x, y, w] = b.desk; b.x = (x + w / 2) * T; b.y = y * T - 4; }
const LAMPS = [BLUE, CORAL, VIOLET, GREEN], cache = new Map();

const HEAD = {
  taller(r, eye, f) {
    r(13, 4, 2, 4, shade(GOLD, -.45)); r(11, 1, 6, 4, '#e5483f'); r(12, 2, 2, 1, '#ffffff');
    box(r, 3, 8, 22, 13, GOLD); r(6, 11, 16, 7, INK); eye(8, 13, 4, 3, '#7fe0a0'); eye(16, 13, 4, 3, '#7fe0a0');
    r(9, 24, 10, 4, INK); LAMPS.forEach((c, i) => r(10 + i * 2, 25, 1, 2, f < 0 || f % 4 === i ? shade(c, .3) : shade(c, -.55)));   // the bots it coordinates
  },
  investigador(r, eye) {
    r(13, 6, 2, 3, shade(BLUE, -.45)); r(8, 2, 2, 2, '#cfe6ff'); r(18, 2, 2, 2, '#cfe6ff'); r(9, 4, 10, 2, '#cfe6ff'); r(11, 6, 6, 1, '#9fc4ea'); r(13, 1, 2, 3, '#ffd27a');
    box(r, 4, 9, 20, 12, BLUE); r(6, 12, 16, 6, INK); eye(8, 13, 3, 4, '#8fd8ff');
    r(21, 20, 2, 2, '#b9722c'); r(22, 22, 2, 4, '#b9722c'); r(14, 9, 9, 11, '#f0c04c'); r(13, 11, 11, 7, '#f0c04c'); r(15, 11, 7, 7, '#12395f'); r(16, 12, 5, 5, '#8fd8ff'); r(16, 12, 2, 2, '#ffffff');   // the magnifying glass
  },
  ventas(r, eye, f) {
    box(r, 5, 8, 18, 13, CORAL); r(7, 11, 14, 7, INK);
    for (const x of [9, 16]) { r(x, 13, 3, 1, '#ffe08a'); r(x - 1, 14, 1, 1, '#ffe08a'); r(x + 3, 14, 1, 1, '#ffe08a'); } r(11, 16, 6, 1, '#ffe08a');
    r(4, 6, 20, 2, '#e9edf5'); r(3, 7, 1, 4, '#e9edf5'); r(24, 7, 1, 4, '#e9edf5'); r(2, 11, 4, 6, '#39415a'); r(22, 11, 4, 6, '#39415a'); r(3, 17, 1, 3, '#e9edf5'); r(4, 19, 4, 1, '#e9edf5');   // the headset
    r(12, 22, 4, 2, '#ffd65c'); r(13, 24, 2, 4, '#ffd65c'); r(13, 25, 2, 1, '#d99a18'); r(12, 28, 4, 2, '#ffd65c');
  },
  creador(r) {
    box(r, 5, 9, 18, 12, VIOLET); r(7, 12, 14, 6, INK); for (const x of [10, 17]) { r(x, 13, 1, 4, '#ffe9a8'); r(x - 1, 14, 3, 2, '#ffe9a8'); }
    r(4, 6, 19, 3, '#e8486f'); r(6, 4, 14, 2, '#e8486f'); r(7, 4, 7, 1, '#ff7d9b'); r(5, 9, 17, 1, '#a82c50'); r(12, 2, 2, 2, '#a82c50');   // beret
    r(23, 14, 3, 11, '#ffc933'); r(25, 14, 1, 11, '#d99a18'); r(23, 25, 3, 1, '#d8dde8'); r(23, 26, 3, 2, '#ff8fb0'); r(23, 12, 3, 2, '#f1cf9c'); r(24, 11, 1, 1, '#2a2a33');   // pencil
  },
  revisor(r, eye) {
    box(r, 7, 3, 14, 18, GREEN); r(9, 5, 10, 2, shade(GREEN, -.3));
    for (const x of [5, 15]) { r(x, 9, 8, 7, '#f4f7fb'); r(x + 1, 10, 6, 5, '#0f2b22'); eye(x + 3, 11, 2, 3, '#bff5d8'); } r(13, 11, 2, 1, '#f4f7fb'); r(12, 18, 4, 1, INK);   // glasses
    r(15, 21, 10, 12, '#a5713a'); r(16, 23, 8, 9, '#f7f3e6'); r(18, 20, 4, 2, '#c9d1dc'); for (const [x, y] of [[17, 27], [18, 28], [19, 29], [20, 28], [21, 27], [22, 26], [22, 25]]) r(x, y, 1, 2, '#1f9d63');   // clipboard
  },
};
const box = (r, x, y, w, h, c) => { r(x, y + 1, w, h - 2, c); r(x + 1, y, w - 2, h, c); r(x + 1, y, w - 2, 1, shade(c, .42)); r(x, y + 1, 1, h - 2, shade(c, .28)); r(x + w - 2, y + 1, 2, h - 2, shade(c, -.26)); r(x + 1, y + h - 1, w - 2, 1, shade(c, -.36)); };

// t: the clock, 0 when the visitor asked for less movement
function art(id, t, busy) {
  const n = LIST.findIndex(b => b.id === id), b = LIST[n], k = t + n * 430, up = t && Math.floor(k / (busy ? 240 : 620)) % 2 ? 1 : 0, shut = !!t && k % 4300 < 130, f = busy && t ? Math.floor(t / 260) % 4 : -1, key = [id, up, shut, f].join(); if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = 28; c.height = 38; const g = c.getContext('2d'), still = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); }, r = (x, y, w, h, q) => still(x, y + 1 - up, w, h, q);
  for (const x of [9, 15]) { still(x, 31, 4, 4, '#2c3036'); still(x - 1, 34, 6, 2, '#454b53'); }
  r(12, 20, 4, 3, shade(b.c, -.5)); box(r, 8, 22, 12, 10, b.c); r(4, 23 + (busy ? up : 0), 3, 7, shade(b.c, -.14)); r(21, 23 + (busy ? 1 - up : 0), 3, 7, shade(b.c, -.3));
  HEAD[id](r, (x, y, w, h, q) => (shut ? r(x, y + h - 1, w, 1, shade(q, -.3)) : (r(x, y, w, h, q), r(x, y, 1, 1, '#ffffff'))), f);
  outline(c); cache.set(key, c); return c;
}
// who Taller is working for: the engine says since when, and one that never ended stops counting by itself
const busy = S => Object.entries((S && S.grok) || {}).filter(([, t]) => Date.now() - new Date(t) < 50 * 6e4).map(([id]) => id);
// for whom one of them works now. The other four only when Taller shares out a large order
const work = (S, id) => busy(S).filter(p => id === 'taller' || ((S && S.grok4) || []).includes(p));
window.Bots = { LIST, LAMPS, art, busy, work, of: id => LIST.find(b => b.id === id) };
})();
