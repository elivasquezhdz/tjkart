// Dibuja por código todo el pixel art del circuito (fachadas de la Revu, monumentos, público, palmas) y escribe gp/art/kit.json.
//   node tools/make-art.mjs
// El kit tiene el formato de Pixel Path: cualquier imagen se puede cambiar después por arte de RetroDiffusion con el mismo nombre.
import { readFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeJSON, writePNG } from './lib.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), ART = join(ROOT, 'gp/art');
const src = readFileSync(join(ROOT, 'gp/engine/road.js'), 'utf8'), a0 = src.indexOf('const FONT = '), FONT = new Function(src.slice(a0, src.indexOf('})();', a0) + 5) + ' return FONT;')();

let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), C = c => typeof c === 'string' ? hex(c) : c, sh = (c, k) => C(c).map(v => Math.max(0, Math.min(255, Math.round(v * k))));
function canvas(w, h) {
  const data = new Uint8Array(w * h * 4);
  const g = { width: w, height: h, data,
    put(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; c = C(c); data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; },
    clear(x, y) { if (x >= 0 && y >= 0 && x < w && y < h) data[(y * w + x) * 4 + 3] = 0; },
    rect(x, y, rw, rh, c) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < Math.round(rh); j++) for (let i = 0; i < Math.round(rw); i++) g.put(x + i, y + j, c); },
    oval(cx, cy, rx, ry, c) { for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) g.put(cx + x, cy + y, c); },
    line(x0, y0, x1, y1, c, t = 1) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) g.rect(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, t, t, c); },
    tw(t, k = 1) { return [...t].reduce((s, ch) => s + (FONT[ch][0].length + 1) * k, -k); },
    text(t, x, y, c, k = 1) { for (const ch of t) { FONT[ch].forEach((r, j) => [...r].forEach((b, i) => b === '#' && g.rect(x + i * k, y + j * k, k, k, c))); x += (FONT[ch][0].length + 1) * k; } },
    noise(k) { for (let i = 0; i < w * h; i++) if (data[i * 4 + 3] && rnd() < 0.16) { const f = 1 + (rnd() - 0.5) * k; for (let j = 0; j < 3; j++) data[i * 4 + j] = Math.min(255, data[i * 4 + j] * f); } } };
  return g;
}
const PICS = {}, GLASS = ['#35506b', '#2c4259', '#41617d'];
function save(name, g, role, hm, extra = {}) { let r = [0, 0, 0], n = 0; for (let i = 0; i < g.data.length; i += 4) if (g.data[i + 3]) { r = r.map((v, j) => v + g.data[i + j]); n++; } writePNG(join(ART, name + '.png'), g); PICS[name] = { file: `art/${name}.png`, role, w: g.width, h: g.height, hm, avg: r.map(v => Math.round(v / n)), drop: false, flags: [], ...extra }; }

function win(g, x, y, w, h, frame, lit) { g.rect(x - 1, y - 1, w + 2, h + 2, frame); g.rect(x, y, w, h, lit ? '#e9b85a' : pick(GLASS)); g.line(x, y + 2, x + Math.min(w, h) / 2, y, sh(GLASS[2], 1.4)); g.rect(x + (w >> 1), y, 1, h, frame); g.rect(x - 2, y + h + 1, w + 4, 2, sh(frame, 1.25)); }
const INK = '#15171c', CREAM = '#f5f1e8';
// una fachada de la Revu: planta baja con local, letrero, toldo; arriba ventanas, balcones y cornisa
function fachada({ name, wall, sign, scol, ink = CREAM, floors = 2, w = 112, style = 0, neon, awn }) {
  const fh = 30, h = 16 + 44 + fh * (floors - 1), g = canvas(w, h), trim = sh(wall, style === 1 ? 1.22 : 0.72), top = 8; g.rect(0, top, w, h - top, wall);
  if (style === 0) { g.rect(0, top - 2, w, 4, trim); g.rect(0, top + 4, w, 1, sh(wall, 0.8)); }
  if (style === 1) { for (let x = 0; x < w; x += 10) g.rect(x, top - 6, 6, 6, trim); g.rect(0, top - 1, w, 3, trim); }                    // almenas
  if (style === 2) { const m = w / 2; for (let x = 0; x < w; x++) { const k = Math.max(0, 1 - Math.abs(x - m) / (w * 0.3)); g.rect(x, top - Math.round(7 * Math.min(1, k * 1.8)), 1, 8, wall); g.put(x, top - Math.round(7 * Math.min(1, k * 1.8)), trim); } }   // frontón colonial
  if (style === 3) { g.rect(0, top - 5, w, 9, '#a3492e'); for (let x = 0; x < w; x += 5) { g.rect(x, top - 5, 2, 9, '#c3603c'); g.rect(x + 3, top + 3, 1, 1, '#6e2d1d'); } }   // teja
  for (let y = top + 6; y < h - 48; y += 5) if (style === 1) for (let x = (y / 5 & 1) * 6; x < w; x += 12) g.rect(x, y, 1, 4, sh(wall, 0.88));
  const cols = Math.max(2, Math.round(w / 28)), cw = w / cols;
  for (let f = 0; f < floors - 1; f++) for (let c = 0; c < cols; c++) { const x = Math.round(c * cw + cw / 2 - 6), y = top + 9 + f * fh; win(g, x, y, 12, 15, trim, rnd() < 0.18);
    if ((c + f) % 2 === 0) { g.rect(x - 4, y + 17, 20, 1, INK); for (let i = 0; i < 20; i += 3) g.rect(x - 4 + i, y + 12, 1, 6, INK); g.rect(x - 4, y + 11, 20, 1, INK); if (rnd() < 0.5) for (let i = 0; i < 6; i++) g.rect(x - 3 + i * 3, y + 9 + (i & 1), 2, 2, pick(['#d8343c', '#e86aa0', '#3f8f4a'])); }
    if (rnd() < 0.2) { g.rect(x + 1, y + 7, 10, 7, '#c9ccd0'); g.rect(x + 2, y + 9, 8, 1, '#8b9096'); g.rect(x + 2, y + 11, 8, 1, '#8b9096'); } }
  const sy = h - 46; g.rect(2, sy, w - 4, 13, sh(scol, 0.6)); g.rect(3, sy + 1, w - 6, 11, scol); const k = g.tw(sign, 1) * 1 < w - 14 ? 1 : 1, tw = g.tw(sign, k); g.text(sign, (w - tw) >> 1, sy + 3, ink, k);
  for (let x = 7; x < (w - tw) / 2 - 7; x += 6) { g.rect(x, sy + 5, 3, 3, ink); g.rect(w - x - 3, sy + 5, 3, 3, ink); }
  const by = h - 33; g.rect(0, by, w, 33, sh(wall, 0.82));
  if (awn) for (let x = 2; x < w - 2; x++) { const c = (x / 7 | 0) & 1 ? awn : CREAM; g.rect(x, by, 1, 6, c); g.rect(x, by + 6, 1, (x / 7 | 0) & 1 ? 2 : 1, sh(c, 0.75)); }
  const dx = pick([8, w - 26, (w >> 1) - 9]); for (let x = 6; x < w - 14; x += 24) { if (Math.abs(x - dx) < 20) continue; const ww = Math.min(20, w - 6 - x); g.rect(x - 1, by + 9, ww + 2, 18, INK); g.rect(x, by + 10, ww, 16, '#6d5a3c'); g.rect(x, by + 10, ww, 6, '#e6c27a'); for (let i = 1; i < ww - 2; i += 4) g.rect(x + i, by + 17 + (i >> 2 & 1), 3, 7, pick(['#d8343c', '#f0b030', '#3c8a5a', '#f5f1e8', '#3f6fb0', '#e86aa0'])); }
  g.rect(dx, by + 8, 18, 25, INK); g.rect(dx + 2, by + 10, 14, 23, '#3a2a22'); g.rect(dx + 2, by + 10, 14, 5, '#f0c25a');
  if (neon) { const nx = w - 15; const L = [...neon]; g.rect(nx, top + 5, 11, L.length * 9 + 4, INK); g.rect(nx + 1, top + 6, 9, L.length * 9 + 2, sh(scol, 0.8)); L.forEach((ch, i) => g.text(ch, nx + 3, top + 8 + i * 9, '#ffe28a')); }
  g.rect(0, h - 2, w, 2, sh(wall, 0.5)); g.noise(0.16); save(name, g, floors > 2 ? 'terrace' : 'shop', h / 9);
}
rmSync(ART, { recursive: true, force: true }); mkdirSync(ART, { recursive: true });
[ { sign: 'FARMACIA', wall: '#eef0ea', scol: '#1f8a4c', style: 0, awn: '#1f8a4c' }, { sign: 'CURIOS', wall: '#e8912d', scol: '#a11d2e', style: 2, awn: '#a11d2e' }, { sign: 'TACOS', wall: '#d8433a', scol: '#f3c02f', ink: INK, style: 0, awn: '#d8433a' },
  { sign: 'DENTISTA', wall: '#a9d3dc', scol: '#2a5c9a', style: 0 }, { sign: 'PLATA Y PIEL', wall: '#7a4fa0', scol: '#26203a', style: 1, awn: '#e05a9a' }, { sign: 'CANTINA', wall: '#c9793e', scol: '#4a1f1a', style: 3, neon: 'BAR' },
  { sign: 'MARISCOS', wall: '#3fa3a8', scol: '#f5f1e8', ink: '#a11d2e', style: 2, awn: '#2a5c9a' }, { sign: 'TORTAS', wall: '#f0cf5a', scol: '#c8322c', style: 0, awn: '#3c8a5a' }, { sign: 'SARAPES', wall: '#e0578f', scol: '#2a3f7a', style: 3, awn: '#f3c02f' },
  { sign: 'BILLAR', wall: '#4b6a58', scol: '#20302a', style: 1 }, { sign: 'CAFETERIA', wall: '#d9c39a', scol: '#5b3a28', style: 2, awn: '#5b3a28' }, { sign: 'DISCOS', wall: '#3d4f8c', scol: '#e8912d', ink: INK, style: 0, neon: 'ROCK' },
].forEach((o, i) => fachada({ ...o, name: 'local-' + (i + 1), w: 96 + (i * 13) % 40 }));
[ { sign: 'HOTEL NORTE', wall: '#e6dcc4', scol: '#a11d2e', neon: 'HOTEL', style: 2 }, { sign: 'SALON DE BAILE', wall: '#b8473d', scol: '#26203a', style: 1, neon: 'BAILE' }, { sign: 'MUEBLERIA', wall: '#8fb0a0', scol: '#2f5a48', style: 0 },
  { sign: 'ZAPATERIA', wall: '#e2a86a', scol: '#6a2f24', style: 0, awn: '#6a2f24' }, { sign: 'PASAJE', wall: '#d8d2c0', scol: '#2a5c9a', style: 3, awn: '#2a5c9a' } ].forEach((o, i) => fachada({ ...o, name: 'terraza-' + (i + 1), w: 104 + (i * 17) % 36, floors: 3 }));

// edificios altos
[['#d9cdb4', '#8a5a44', 'HOTEL'], ['#c8d2d6', '#3f5a72', 'OFICINAS'], ['#d98e63', '#5b2e24', 'HOTEL'], ['#e9e4d6', '#37746c', 'CLINICA']].forEach(([wall, t, s], i) => {
  const w = 116 + i * 8, fl = 6 + (i & 1), h = fl * 22 + 34, g = canvas(w, h); g.rect(0, 14, w, h - 14, wall); g.rect(0, 12, w, 4, t); g.rect(w * 0.3, 1, w * 0.4, 11, t); g.text(s, Math.round((w - g.tw(s)) / 2), 3, '#ffe28a');
  for (let f = 0; f < fl - 1; f++) for (let x = 8; x + 14 < w; x += 21) { win(g, x + 1, 22 + f * 22, 12, 11, t, rnd() < 0.16); if (i % 2 === 0) g.rect(x - 2, 35 + f * 22, 18, 3, sh(wall, 0.78)); }
  if (i & 1) for (let f = 0; f < fl; f++) g.rect(0, 18 + f * 22, w, 2, t);
  g.rect(0, h - 28, w, 28, sh(wall, 0.72)); for (let x = 6; x + 18 < w; x += 23) { g.rect(x, h - 23, 18, 21, INK); g.rect(x + 1, h - 22, 16, 18, '#6f8ea0'); g.rect(x + 1, h - 22, 16, 4, '#e6c27a'); } g.noise(0.12); save('alto-' + (i + 1), g, 'apartment', h / 9); });
[['#8fa8b8', '#48647c'], ['#b9a68c', '#5f5244']].forEach(([wall, gl], i) => { const w = 96, h = 260, g = canvas(w, h); g.rect(0, 8, w, h - 8, wall); g.rect(20, 0, 50, 8, sh(wall, 0.7)); for (let y = 16; y < h - 14; y += 10) for (let x = 5; x < w - 8; x += 11) g.rect(x, y, 8, 6, rnd() < 0.12 ? '#e9c878' : sh(gl, 0.85 + rnd() * 0.3)); save('torre-' + (i + 1), g, 'tower', 42); });
{ const w = 190, h = 104, g = canvas(w, h); g.rect(0, 22, w, h - 22, '#d8cba8'); g.rect(0, 18, w, 5, '#a99a74'); for (let y = 0; y < 18; y++) g.rect(w / 2 - 30 - y, y + 1, 60 + 2 * y, 1, '#c9ba94'); g.text('MERCADO', Math.round((w - g.tw('MERCADO')) / 2), 8, '#7a2a22');
  for (let x = 10; x < w - 14; x += 26) { g.rect(x, 34, 16, 66, INK); g.oval(x + 7.5, 40, 8, 8, INK); g.rect(x + 2, 40, 12, 60, '#4b6276'); g.oval(x + 7.5, 40, 6, 6, '#4b6276'); g.rect(x - 5, 30, 4, 74, '#efe6cc'); g.rect(x + 1, 80, 14, 20, pick(['#d8343c', '#f0b030', '#3c8a5a'])); } g.noise(0.1); save('mercado', g, 'civic', 11.5); }

// ------------------------------------------------------------ monumentos
{ // Frontón Palacio Jai Alai: arcos, franjas y torres moriscas
  const w = 300, h = 138, g = canvas(w, h), W1 = '#efe3c8', T = '#a8543a', gold = '#d9b45a'; g.rect(0, 40, w, h - 40, W1); g.rect(0, 37, w, 4, T); for (let x = 0; x < w; x += 8) g.rect(x, 32, 5, 5, T);
  for (const x of [8, 116, 158, 266]) { g.rect(x, 14, 26, h - 14, sh(W1, 0.95)); g.rect(x - 2, 14, 30, 4, T); for (let y = 0; y < 12; y++) g.rect(x + 13 - y, 2 + y, y * 2, 1, T); g.rect(x + 8, 24, 10, 16, INK); g.oval(x + 12.5, 24, 5, 5, INK); for (let y = 48; y < 90; y += 7) g.rect(x, y, 26, 2, T); }
  g.text('JAI ALAI', 150 - g.tw('JAI ALAI', 2) / 2, 46, '#a11d2e', 2); for (const x0 of [40, 78, 190, 228]) { g.rect(x0, 70, 28, 64, INK); g.oval(x0 + 13.5, 72, 14, 14, INK); g.oval(x0 + 13.5, 73, 12, 12, '#6e4a36'); g.rect(x0 + 2, 73, 24, 61, '#6e4a36'); g.rect(x0 + 5, 84, 8, 50, '#c8a468'); g.rect(x0 + 15, 84, 8, 50, '#c8a468'); g.rect(x0 - 3, 100, 34, 3, gold); }
  g.rect(118, 70, 64, 68, sh(W1, 0.9)); g.rect(124, 84, 52, 54, INK); g.oval(149.5, 84, 26, 18, INK); g.rect(128, 86, 44, 52, '#8c5a3c'); for (let x = 130; x < 170; x += 11) g.rect(x, 90, 8, 48, '#e6c27a'); g.rect(0, h - 4, w, 4, sh(W1, 0.6)); g.noise(0.08); save('lm-jaialai', g, 'landmark', 15); }
{ // la Torre de Agua Caliente: fuste blanco, arcos, remate de teja con campanario
  const w = 110, h = 300, g = canvas(w, h), W1 = '#f0e2bd', D = sh(W1, 0.78), T = '#b4552f', B = '#2f6f9a'; const bl = (x, y, bw, bh) => { g.rect(x, y, bw, bh, W1); g.rect(x + bw * 0.72, y, bw * 0.28, bh, D); };
  bl(8, 214, 94, 86); g.rect(5, 208, 100, 7, T); g.rect(38, 240, 34, 60, INK); g.oval(54.5, 240, 17, 17, INK); g.oval(54.5, 241, 13, 13, '#6a4a34'); g.rect(42, 241, 26, 59, '#6a4a34');
  bl(24, 110, 62, 98); g.rect(20, 104, 70, 7, T); for (const y of [122, 160]) { g.rect(46, y + 6, 18, 24, INK); g.oval(54.5, y + 7, 9, 9, INK); } for (let x = 26; x < 84; x += 6) g.rect(x, 198, 3, 5, B);
  bl(32, 52, 46, 52); for (const x of [36, 49, 62]) { g.rect(x, 66, 9, 34, INK); g.oval(x + 4, 66, 4.5, 5, INK); } g.rect(28, 46, 54, 7, T);
  bl(42, 24, 26, 22); g.rect(50, 30, 10, 16, INK); for (let y = 0; y < 18; y++) g.rect(55 - y, 6 + y, y * 2, 1, y % 4 < 2 ? T : B); g.rect(54, 0, 2, 8, '#d9b45a'); g.noise(0.08); save('lm-torre', g, 'landmark', 34); }

// ------------------------------------------------------------ palmas, laureles, puestos, público
for (let i = 1; i <= 2; i++) { const w = 80, h = 140, g = canvas(w, h); for (let y = 34; y < h; y++) { const x = 38 + Math.sin(y / 50 + i) * 3; g.rect(x, y, 5, 1, y % 5 < 2 ? '#7a5c40' : '#96744f'); g.rect(x + 4, y, 1, 1, '#5f4630'); }
  for (let a = 0; a < 15; a++) { const t = a / 15 * Math.PI * 2 + i, L = 30 + rnd() * 6; for (let k = 0; k < L; k++) { const x = 40 + Math.cos(t) * k, y = 34 + Math.sin(t) * k * 0.55 + k * k * 0.017; g.rect(x, y, 2, 4 - k / 12, a & 1 ? '#3f7a3c' : '#5f9a48'); } } g.oval(40, 36, 5, 4, '#6b5a34'); save('palma-' + i, g, 'tree', 13); }
for (let i = 1; i <= 2; i++) { const w = 70, h = 80, g = canvas(w, h); g.rect(32, 44, 6, 36, '#6a4c36'); for (let k = 0; k < 60; k++) { const a = rnd() * 7, r = rnd() * 22; g.oval(35 + Math.cos(a) * r, 28 + Math.sin(a) * r * 0.85, 7, 6, ['#2f6a38', '#3f7f42', '#54964c'][Math.min(2, Math.floor((40 - (28 + Math.sin(a) * r * 0.85)) / 14 + rnd()) < 0 ? 0 : Math.min(2, Math.floor(rnd() * 3)))]); } save('laurel-' + i, g, 'tree', 7); }
{ // el burro-cebra con su carreta
  const w = 92, h = 64, g = canvas(w, h); g.rect(36, 10, 54, 32, '#c8322c'); g.rect(38, 12, 50, 22, '#f3c02f'); g.oval(62.5, 26, 14, 10, '#e8912d'); g.text('TIJUANA', 42, 14, '#a11d2e'); for (let x = 36; x < 90; x += 6) g.rect(x, 6 + (x / 6 & 1) * 2, 5, 4, pick(['#e0578f', '#3fa3a8', '#f5f1e8']));
  for (const x of [50, 78]) { g.oval(x, 52, 10, 10, INK); g.oval(x, 52, 8, 8, '#c8322c'); g.oval(x, 52, 3, 3, '#f3c02f'); }
  g.oval(24, 38, 15, 9, '#f2efe6'); for (let x = 11; x < 38; x += 5) g.rect(x, 30 + Math.abs(x - 24) / 5, 2, 15 - Math.abs(x - 24) / 3, INK); for (const x of [13, 18, 30, 35]) { g.rect(x, 44, 3, 19, '#f2efe6'); for (let y = 46; y < 62; y += 5) g.rect(x, y, 3, 2, INK); }
  for (let k = 0; k < 14; k++) g.rect(14 - k * 0.5, 36 - k, 7, 2, k % 4 < 2 ? INK : '#f2efe6'); g.oval(6, 22, 6, 4, '#f2efe6'); g.rect(0, 22, 4, 4, '#4a4440'); g.rect(8, 11, 2, 8, '#4a4440'); g.rect(12, 11, 2, 8, '#4a4440'); g.put(6, 20, INK); g.rect(3, 14, 13, 2, '#e8912d'); g.rect(6, 10, 7, 4, '#e8912d'); save('burro-cebra', g, 'prop', 2.7); }
{ const w = 74, h = 66, g = canvas(w, h); for (let x = 0; x < w; x++) g.rect(x, 4 + (Math.abs(x - 37) >> 4), 1, 9, (x / 8 | 0) & 1 ? '#c8322c' : CREAM); g.rect(5, 12, 2, 28, '#8b9096'); g.rect(67, 12, 2, 28, '#8b9096'); g.rect(4, 38, 66, 22, '#d9dde0'); g.rect(4, 38, 66, 3, '#f5f7f8'); g.text('TACOS', 22, 46, '#c8322c'); for (const x of [16, 56]) g.oval(x, 60, 5, 5, INK);
  g.rect(33, 16, 9, 3, '#d8343c'); g.oval(37, 27, 5, 9, '#b8431f'); for (let y = 20; y < 36; y += 3) g.rect(33, y, 9, 1, '#e8912d'); g.oval(20, 25, 4, 4, '#b07850'); g.rect(15, 29, 11, 9, CREAM); g.rect(16, 20, 9, 2, CREAM); save('taquero', g, 'prop', 3); }
for (let i = 1; i <= 4; i++) { const w = 31, h = 20, g = canvas(w, h); for (const [oy, k] of [[0, 0.72], [3, 1]]) for (let x = 1 + oy; x < w - 5; x += 5 + Math.floor(rnd() * 2)) { const y = oy + Math.floor(rnd() * 3), c = sh(pick(['#c8322c', '#f3c02f', '#3fa3a8', '#f5f1e8', '#3d4f8c', '#e0578f', '#3c8a5a', '#e8912d']), k), sk = sh(pick(['#8a5a3c', '#b07850', '#c8956a', '#6e4630']), k); g.rect(x, y + 4, 5, h - y - 4, c); g.rect(x + 1, y + 1, 3, 3, sk); g.rect(x + 1, y, 3, 1, sh(pick(['#1c1613', '#3a261c', '#f3c02f', '#c8322c']), k)); if (rnd() < 0.3) { g.rect(x + 4, y - 0, 1, 5, sk); } } save('gente-' + i, g, 'crowd', 1.95); }
// ------------------------------------------------------------ TJ Kart: poderes, piñatas y burros-cebra
const O = INK, blob = (g, cx, cy, rx, ry, c) => { g.oval(cx, cy, rx + 1, ry + 1, O); g.oval(cx, cy, rx, ry, c); };
const taco = (g, x, y) => { for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.08 + i * 0.084); blob(g, x + 15 + Math.cos(a) * 11, y + 18 + Math.sin(a) * 13, 2.6, 2.6, ['#5fae4a', '#e8352e', '#8a4a2a', '#f5f1e8'][i % 4]); }   // relleno asomado
  for (let j = 0; j <= 13; j++) { const w = 13 * Math.sqrt(1 - ((13 - j) / 13.6) ** 2); g.rect(x + 13 - w - 1, y + 7 + j, w * 2 + 2, 2, O); } for (let j = 0; j <= 12; j++) { const w = 12 * Math.sqrt(1 - ((12 - j) / 12.6) ** 2); g.rect(x + 13 - w, y + 8 + j, w * 2, 1, j < 3 ? '#ffe08a' : '#f0b840'); } for (const [a, b] of [[7, 15], [13, 12], [18, 16], [12, 18]]) g.rect(x + a, y + b, 2, 1, '#c98a20'); };
const cebra = (g, ox, oy, f) => { const W1 = '#f2efe6', leg = f ? [[12, -3], [18, 3], [29, -3], [35, 3]] : [[12, 2], [18, -2], [29, 3], [35, -3]]; for (const [x, d] of leg) for (let y = 0; y < 17; y++) g.rect(ox + x + d * y / 14, oy + 27 + y, 3, 1, y > 14 ? O : y % 5 < 2 ? O : W1);
  g.oval(ox + 24, oy + 21, 15, 8, W1); for (let x = 12; x < 38; x += 5) g.rect(ox + x, oy + 13 + Math.abs(x - 24) / 4, 2, 15 - Math.abs(x - 24) / 2.5, O); g.line(ox + 38, oy + 17, ox + 42, oy + 26 + f * 2, O, 2);
  for (let k = 0; k < 14; k++) g.rect(ox + 14 - k * 0.5, oy + 18 - k, 7, 2, k % 4 < 2 ? O : W1); g.oval(ox + 6, oy + 5, 6, 4, W1); g.rect(ox, oy + 5, 4, 4, '#4a4440'); g.rect(ox + 9, oy - 5, 3, 8, '#4a4440'); g.rect(ox + 13, oy - 5, 3, 8, '#4a4440'); g.put(ox + 6, oy + 3, O); };
const item = (n, w, h, fn, hm = 1) => { const g = canvas(w, h); fn(g); save('item-' + n, g, 'item', hm); };
item('taco', 30, 26, g => taco(g, 1, 2)); item('orden', 40, 34, g => { taco(g, 0, 0); taco(g, 11, 2); taco(g, 5, 11); });
item('churro', 34, 34, g => { for (const [c, t] of [[O, 9], ['#b8702e', 7]]) g.line(4 - (t - 7) / 2, 23 - (t - 7) / 2, 23 - (t - 7) / 2, 4 - (t - 7) / 2, c, t); for (let i = 0; i < 20; i += 3) { g.line(5 + i, 24 - i, 9 + i, 28 - i, '#e0a050', 1); g.put(6 + i, 23 - i, '#fff3d0'); } });
item('salsa', 28, 34, g => { g.rect(10, 1, 8, 5, O); g.rect(11, 2, 6, 4, '#3c9a5a'); g.rect(8, 6, 12, 4, O); g.rect(9, 6, 10, 4, '#c8322c'); g.rect(4, 10, 20, 23, O); g.rect(5, 11, 18, 21, '#e8352e'); g.rect(6, 12, 2, 18, '#ff8a70'); g.rect(5, 17, 18, 9, CREAM); g.oval(14, 21, 5, 2, '#c8322c'); g.rect(18, 19, 3, 1, '#3c9a5a'); });
item('sombrero', 44, 26, g => { blob(g, 21.5, 19, 20, 5, '#e8a83a'); for (let x = 4; x < 40; x += 4) g.rect(x, 20 + (x > 12 && x < 32 ? 2 : 0), 2, 2, '#e8352e'); for (let y = 0; y < 16; y++) { const w = 5 + y * 0.42; g.rect(21.5 - w - 1, 2 + y, w * 2 + 2, 1, O); g.rect(21.5 - w, 2 + y, w * 2, 1, y > 11 ? '#2f8f4e' : '#f3c05a'); } g.rect(17, 1, 10, 1, O); }, 0.9);
item('burro', 46, 50, g => cebra(g, 1, 5, 0)); 
const estrella = (g, cx, cy, R) => { const cs = ['#e86aa0', '#ffc72c', '#3fa3a8', '#e8352e', '#8a5ac0', '#3c9a5a', '#f08a24']; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - Math.PI / 2; for (let r = R; r > 0; r -= 0.7) { const w = Math.max(0.6, (R - r) * 0.42); g.oval(cx + Math.cos(a) * r, cy + Math.sin(a) * r, w + 0.8, w + 0.8, O); } } for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - Math.PI / 2; for (let r = R - 2; r > 0; r -= 0.7) { const w = Math.max(0.5, (R - r) * 0.36); g.oval(cx + Math.cos(a) * r, cy + Math.sin(a) * r, w, w, Math.floor(r / 3) & 1 ? cs[i] : sh(cs[i], 1.25)); } } g.oval(cx, cy, R * 0.36, R * 0.36, CREAM); g.oval(cx, cy, R * 0.27, R * 0.27, '#e8352e'); };
item('pinata', 48, 48, g => estrella(g, 23.5, 24, 22), 1.7);
for (const f of [0, 1]) { const g = canvas(46, 50); cebra(g, 1, 5, f); save('cebra-' + (f + 1), g, 'item', 2.1); }
for (const f of [0, 1]) { const g = canvas(30, 50), W1 = '#f2efe6'; for (const [x, up] of [[7, f], [19, 1 - f]]) for (let y = 0; y < 18 - up * 5; y++) g.rect(x, 30 + y, 4, 1, y > 14 - up * 5 ? O : y % 5 < 2 ? O : W1); blob(g, 14.5, 24, 10, 10, W1); for (const x of [6, 10, 18, 22]) g.rect(x, 17, 2, 14, O); g.rect(14, 18, 2, 14, O); g.rect(13, 30, 4, 4, O); blob(g, 14.5, 10, 5, 5, W1); g.rect(9, 0, 3, 8, '#4a4440'); g.rect(18, 0, 3, 8, '#4a4440'); g.rect(13, 5, 4, 9, O); save('cebra-atras-' + (f + 1), g, 'item', 2); }
writeJSON(join(ART, 'kit.json'), { themes: [{ id: 'tj', from: 0 }], landmarks: { jaialai: 'lm-jaialai' }, pictures: Object.fromEntries(Object.entries(PICS).map(([k, p]) => [k, { theme: 'tj', ...p }])) }, true);
console.log(Object.keys(PICS).length, 'imágenes en gp/art');
// hoja de contactos para revisar de un vistazo
if (process.argv[2]) { const { newImage, blit } = await import('./lib.mjs'); const { readPNG } = await import('./lib.mjs'), sheet = newImage(1300, 1000, [120, 150, 180]); let x = 6, y = 6, rh = 0; for (const p of Object.values(PICS)) { const im = readPNG(join(ROOT, 'gp', p.file)); if (x + im.width > 1290) { x = 6; y += rh + 6; rh = 0; } blit(sheet, im, x, y, im.width, im.height); x += im.width + 6; rh = Math.max(rh, im.height); } writePNG(process.argv[2], sheet); }
