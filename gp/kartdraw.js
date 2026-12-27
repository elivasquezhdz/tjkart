// kartdraw.js: cómo se ven los poderes y las trampas de TJ Kart. Lo que está pintado en la calle (baches, topes, sarapes, salsa)
// va por pixel en el asfalto, con su perspectiva; lo demás son sprites que el motor ordena por profundidad.
import { drawCar } from './cars.js';
const SARAPE = [[232, 53, 46], [255, 199, 44], [63, 163, 168], [245, 241, 232], [232, 106, 160], [60, 154, 90]], h2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
export function paintWorld(W, track) {
  const P = [], put = p => { for (let s = Math.floor(p.s0 / 2); s <= Math.floor(p.s1 / 2); s++) (P[s] ||= []).push(p); };
  const blot = (o, r, rl, col) => put({ s0: o.s - rl, s1: o.s + rl, x0: o.x - r, x1: o.x + r, col: (x, s) => { const u = x / r - 1, v = s / rl - 1, a = Math.atan2(v, u), d = Math.hypot(u, v) / (0.82 + 0.1 * Math.sin(a * 3 + o.s) + 0.08 * Math.sin(a * 7 + o.x)); return d < 1 ? col(d, u, v) : null; } });
  for (const o of W.salsas) blot(o, o.r + 0.3, (o.r + 0.3) * 1.5, (d, u, v) => d > 0.88 ? [120, 18, 14] : h2(Math.floor(u * 7), Math.floor(v * 7)) < 0.1 ? [255, 214, 120] : u + v < -0.5 && d < 0.75 ? [255, 120, 96] : [214, 40, 28]);
  for (const o of W.baches) blot(o, o.r + 0.25, (o.r + 0.25) * 1.5, (d, u, v) => d > 0.82 ? [128, 122, 112] : v > 0.25 && d < 0.8 ? [58, 44, 36] : d < 0.5 ? [104, 128, 146] : [30, 26, 26]);   // con su charquito
  for (const o of W.topes) put({ s0: o.s - 0.8, s1: o.s + 0.8, x0: -7, x1: 7, col: (x, s) => s < 0.18 || s > 1.42 ? [40, 38, 36] : Math.floor((x + s) / 0.9) & 1 ? [255, 199, 44] : [34, 34, 38] });
  for (const o of W.pads) put({ s0: o.s - 3, s1: o.s + 3, x0: o.x - 1.6, x1: o.x + 1.6, col: (x, s) => { const c = Math.abs(x - 1.6), v = (s + c * 0.9) % 2.4; if (s < 0.25 || s > 5.75) return Math.floor(x / 0.2) & 1 ? [245, 241, 232] : null; if (v < 0.75 && c < 1.2) return [255, 255, 240]; return SARAPE[Math.floor(x / 0.27) % 6]; } });
  return P;
}
const stand = (g, im, x, y, w, h) => im && g.drawImage(im, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h));
const shadow = (g, x, y, w, sc) => { g.fillStyle = 'rgba(10,10,16,.32)'; g.fillRect(Math.round(x - w * sc / 2), Math.round(y - 0.08 * sc), Math.round(w * sc), Math.max(1, Math.round(0.16 * sc))); };
export function kartThings(R, road, track, cs) {
  const out = [], W = R.world, add = (s, x, draw, far = 260) => { const z = track.mod(s - cs + track.len / 2) - track.len / 2; if (z > 1.5 && z < far) out.push({ z, x, draw }); }, T = road.T.now;
  for (const b of W.boxes) if (!b.off) add(b.s, b.x, (g, x, y, sc) => { shadow(g, x, y, 0.9, sc); const sp = Math.cos(T * 2.4 + b.x), k = 1.7 * sc; stand(g, road.picture('item-pinata'), x, y - (0.35 + Math.sin(T * 3 + b.x) * 0.12) * sc, k * (0.45 + 0.55 * Math.abs(sp)), k); });
  for (const z of W.cebras) add(z.s, z.x, (g, x, y, sc) => { shadow(g, x, y, 1.6, sc); const im = road.picture('cebra-' + (1 + (Math.floor((R.clock || 0) * 7) & 1))); if (!im) return; const h = 2.1 * sc, w = h * im.width / im.height; g.save(); g.translate(Math.round(x), Math.round(y)); if (z.dir > 0) g.scale(-1, 1); g.drawImage(im, Math.round(-w / 2), Math.round(-h), Math.round(w), Math.round(h)); g.restore(); });
  for (const p of W.shots) add(p.s, p.x, (g, x, y, sc) => { if (p.kind === 'burro') { shadow(g, x, y, 1, sc); stand(g, road.picture('cebra-atras-' + (1 + (Math.floor(p.t * 12) & 1))), x, y - Math.abs(Math.sin(p.t * 19)) * 0.2 * sc, 1.25 * sc, 2 * sc); } else { shadow(g, x, y, 0.8, sc); const im = road.picture('item-churro'); g.save(); g.translate(Math.round(x), Math.round(y - 0.6 * sc)); g.rotate(Math.floor(p.t * 16) * Math.PI / 4); g.drawImage(im, -0.6 * sc, -0.6 * sc, 1.2 * sc, 1.2 * sc); g.restore(); } });
  return out;
}
// un kart con todo lo que le esté pasando: turbo, chispas del derrape, trompo, sombrero, dulces
export function kartLook(g, road, R, c, x, y, sc, yaw, base) {
  const T = road.T.now, up = c.y * sc, px = m => Math.max(1, Math.round(m * sc)), dot = (dx, dy, m, col) => { g.fillStyle = col; g.fillRect(Math.round(x + dx * sc - m * sc / 2), Math.round(y - up - dy * sc - m * sc / 2), px(m), px(m)); };
  if (c.spin > 0) yaw += (1.15 - c.spin) / 1.15 * Math.PI * 4; else if (c.drift) yaw += c.drift * 0.38;
  if (c.safe > 0 && c.spin <= 0 && (T * 14 | 0) & 1) return;                 // parpadea mientras nadie le puede pegar
  drawCar(g, c.team, x, y, sc, yaw, base, { bounce: Math.round(-up - (c.off && (T * 20 | 0) & 1 ? 1 : 0)) });
  if (c.boost > 0) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) dot(s * 0.3 + (Math.random() - 0.5) * 0.1, 0.4 - i * 0.1, 0.34 - i * 0.08 + Math.random() * 0.12, ['#e8352e', '#ff9a2e', '#fff3c4'][i]);
  if (c.drift && c.y <= 0) { const col = c.charge > 1.6 ? '#ff5fa8' : c.charge > 0.7 ? '#ffc72c' : '#dfe6ee'; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) dot(s * (0.6 + Math.random() * 0.4), Math.random() * 0.4, 0.07 + Math.random() * 0.1, col); }
  if (c.shield > 0 && (c.shield > 2 || (T * 8 | 0) & 1)) { const a = T * 3, w = 1.15 * sc; stand(g, road.picture('item-sombrero'), x + Math.cos(a) * 0.05 * sc, y - up - 1.55 * sc, w, w * 0.6); }
  if (c.slow > 0) for (let i = 0; i < 5; i++) dot(Math.sin(i * 2.4 + T * 4) * 0.7, 1.9 - ((T * 1.4 + i * 0.4) % 1.9), 0.14, ['#e86aa0', '#ffc72c', '#3fa3a8', '#f5f1e8', '#e8352e'][i]);
}
