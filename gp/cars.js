// cars.js: los monoplazas. Un modelo 3D pequeño, hecho de cajas y cilindros, se dibuja por software a un sprite de pixel art
// para cada ángulo, tamaño y equipo (y se guarda). Así el auto gira de verdad en las curvas sin pintar cuadros a mano.
export const TEAMS = [
  { id: 'revu', name: 'Escudería Revu', driver: 'R. Avenida', tag: 'AVE', a: '#e8352e', b: '#f5f1e8', pace: 0.99 },
  { id: 'zonkey', name: 'Burro-Cebra Racing', driver: 'Z. Rayas', tag: 'RAY', a: '#f2f0ea', b: '#1b1c22', pace: 0.985 },
  { id: 'pastor', name: 'Al Pastor GP', driver: 'T. Trompo', tag: 'TRO', a: '#f08a24', b: '#2f8f4e', pace: 0.98 },
  { id: 'playas', name: 'Playas Motorsport', driver: 'M. Malecón', tag: 'MAL', a: '#22a7b8', b: '#f7d774', pace: 0.975 },
  { id: 'otay', name: 'Otay Turbo', driver: 'O. Mesa', tag: 'MES', a: '#2b4fae', b: '#ffc72c', pace: 0.97 },
  { id: 'sexta', name: 'Sexta Nocturna', driver: 'N. Bares', tag: 'BAR', a: '#6a35a8', b: '#ff6fb1', pace: 0.965 },
  { id: 'cerro', name: 'Cerro Colorado', driver: 'C. Antenas', tag: 'ANT', a: '#8f2a20', b: '#e9b07a', pace: 0.96 },
  { id: 'libertad', name: 'La Libertad F1', driver: 'L. Colonia', tag: 'COL', a: '#2f9e55', b: '#f5f1e8', pace: 0.955 },
  { id: 'rio', name: 'Zona Río', driver: 'P. Paseo', tag: 'PAS', a: '#9fb0bd', b: '#1f5fa0', pace: 0.95 },
  { id: 'linea', name: 'La Línea Racing', driver: 'E. Espera', tag: 'ESP', a: '#ffc72c', b: '#15171c', pace: 0.945 },
];
export const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// ------------------------------------------------------------ el modelo: x a la derecha, y arriba, z hacia adelante, en metros
const DARK = [30, 31, 37], TYRE = [36, 36, 40], RIM = [92, 96, 104], CARB = [46, 48, 56];
export function modeler() {   // cajas, llantas, bolas y conos: con esto se arman los monoplazas y los karts
  const F = [], quad = (p, c) => F.push([p, c]);
  // un prisma entre dos secciones rectangulares [x0,x1,y0,y1] en z0 y z1
  const box = (s0, z0, s1, z1, c, top = c) => { const v = (s, z) => [[s[0], s[2], z], [s[1], s[2], z], [s[1], s[3], z], [s[0], s[3], z]], a = v(s0, z0), b = v(s1, z1); quad(a, c); quad([b[1], b[0], b[3], b[2]], c); quad([a[3], a[2], b[2], b[3]], top); quad([a[1], a[0], b[0], b[1]], DARK); quad([a[0], a[3], b[3], b[0]], c); quad([a[2], a[1], b[1], b[2]], c); };
  const wheel = (cx, z, r, w) => { const n = 14; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI, p = (x, t, k = 1) => [x, r + Math.sin(t) * r * k, z + Math.cos(t) * r * k], x0 = cx - w / 2, x1 = cx + w / 2;
      quad([p(x0, a), p(x1, a), p(x1, b), p(x0, b)], i & 1 ? TYRE : [44, 44, 49]); for (const x of [x0, x1]) { quad([p(x, a), p(x, b), p(x, b, 0.62), p(x, a, 0.62)], i % 7 < 2 ? [214, 180, 60] : TYRE); quad([p(x, a, 0.62), p(x, b, 0.62), [x, r, z]], RIM); } } };
  const ball = (cx, cy, cz, rx, ry, rz, c) => { const p = (i, j) => { const a = i / 10 * 2 * Math.PI, b = j / 6 * Math.PI; return [cx + Math.cos(a) * Math.sin(b) * rx, cy + Math.cos(b) * ry, cz + Math.sin(a) * Math.sin(b) * rz]; }; for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) quad([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], typeof c === 'function' ? c(i, j) : c); };
  const cone = (cx, cz, y0, r0, y1, r1, c) => { for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1) / 12 * 2 * Math.PI, p = (t, y, r) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r], k = typeof c === 'function' ? c(i) : c; quad([p(a, y0, r0), p(b, y0, r0), p(b, y1, r1), p(a, y1, r1)], k); quad([p(a, y1, r1), p(b, y1, r1), [cx, y1, cz]], k); quad([p(a, y0, r0), p(b, y0, r0), [cx, y0, cz]], k); } };
  return { F, quad, box, wheel, ball, cone };
}
function model(team, drs, brake) {
  const { F, box, wheel } = modeler(), A = hex(team.a), B = hex(team.b);
  wheel(-0.8, 0.45, 0.37, 0.42); wheel(0.8, 0.45, 0.37, 0.42); wheel(-0.82, 3.9, 0.35, 0.34); wheel(0.82, 3.9, 0.35, 0.34);
  box([-0.72, 0.72, 0.05, 0.11], 0.7, [-0.72, 0.72, 0.05, 0.11], 3.4, DARK);                        // piso
  box([-0.5, 0.5, 0.1, 0.34], 0.12, [-0.4, 0.4, 0.05, 0.12], 0.9, CARB);                            // difusor
  box([-0.13, 0.13, 0.3, 0.6], 0.15, [-0.25, 0.25, 0.12, 0.98], 1.9, A, A); box([-0.03, 0.03, 0.6, 0.98], 0.35, [-0.03, 0.03, 0.95, 1.05], 1.7, B);   // cubierta del motor y aleta
  box([-0.17, 0.17, 0.72, 1.08], 1.75, [-0.15, 0.15, 0.78, 1.05], 2.1, B, A);                       // toma de aire
  for (const s of [-1, 1]) { const m = (a, b) => s > 0 ? [a, b] : [-b, -a]; box([...m(0.15, 0.42), 0.12, 0.36], 0.9, [...m(0.2, 0.74), 0.1, 0.56], 2.0, A, A); box([...m(0.2, 0.74), 0.1, 0.56], 2.0, [...m(0.22, 0.68), 0.12, 0.6], 2.9, B, A); box([...m(0.66, 0.92), 0.62, 0.74], 2.95, [...m(0.66, 0.9), 0.62, 0.72], 3.05, A); }   // pontones y espejos
  box([-0.36, 0.36, 0.1, 0.55], 2.0, [-0.3, 0.3, 0.12, 0.6], 3.1, A); box([-0.3, 0.3, 0.12, 0.6], 3.1, [-0.1, 0.1, 0.12, 0.3], 5.1, A, B);                // monocasco y nariz
  box([-0.14, 0.14, 0.6, 0.93], 2.3, [-0.13, 0.13, 0.62, 0.88], 2.6, B, [255, 199, 44]);            // casco
  for (const s of [-1, 1]) box([s * 0.27 - 0.03, s * 0.27 + 0.03, 0.8, 0.88], 2.0, [s * 0.22 - 0.03, s * 0.22 + 0.03, 0.8, 0.88], 2.9, DARK); box([-0.25, 0.25, 0.8, 0.88], 2.9, [-0.05, 0.05, 0.8, 0.88], 3.1, DARK);   // halo
  box([-0.95, 0.95, 0.09, 0.15], 4.85, [-0.95, 0.95, 0.07, 0.12], 5.35, A, B); for (const s of [-1, 1]) box([s * 0.95 - 0.02, s * 0.95 + 0.02, 0.07, 0.34], 4.75, [s * 0.95 - 0.02, s * 0.95 + 0.02, 0.07, 0.28], 5.4, B);   // alerón delantero
  for (const s of [-1, 1]) box([s * 0.6 - 0.03, s * 0.6 + 0.03, 0.42, 1.06], -0.22, [s * 0.6 - 0.03, s * 0.6 + 0.03, 0.42, 1.02], 0.35, B);                 // alerón trasero
  box([-0.6, 0.6, 0.78, 0.84], -0.05, [-0.6, 0.6, 0.76, 0.8], 0.3, A); if (drs) box([-0.6, 0.6, 1.0, 1.03], -0.2, [-0.6, 0.6, 1.0, 1.03], 0.05, B); else box([-0.6, 0.6, 0.86, 1.04], -0.2, [-0.6, 0.6, 0.84, 0.9], 0.02, A, B);
  box([-0.05, 0.05, 0.34, 0.78], 0.1, [-0.05, 0.05, 0.34, 0.78], 0.25, CARB);
  box([-0.09, 0.09, 0.36, 0.5], -0.02, [-0.09, 0.09, 0.36, 0.5], 0.1, brake ? [255, 70, 50] : [150, 24, 24]);                                                // luz trasera
  return F;
}

// ------------------------------------------------------------ rasterizador: caja de profundidad, luz por cara, contorno oscuro
const CAMD = 6.5, CAMY = 2.4;                 // desde dónde se ve el auto: igual que la cámara de la carrera
function raster(faces, yaw, ppm, tall = 1.9, piv = 1.6) {            // ppm: pixeles por metro a CAMD
  const W = Math.ceil(ppm * (2.6 + Math.abs(Math.sin(yaw)) * 3.6)), H = Math.ceil(ppm * tall), GY = Math.round(H - ppm * 0.38), im = new ImageData(W, H), Z = new Float32Array(W * H).fill(1e9), foc = ppm * CAMD, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const P = ([x, y, z]) => { const zz = z - piv, X = x * cy + zz * sy, Zz = -x * sy + zz * cy + piv, d = CAMD + Zz; return [W / 2 + X * foc / d, GY + (CAMY - y) * foc / d - CAMY * ppm, d, X, y, Zz]; };
  for (const [pts, col] of faces) { const q = pts.map(P), u = [q[1][3] - q[0][3], q[1][4] - q[0][4], q[1][5] - q[0][5]], v = [q[2][3] - q[0][3], q[2][4] - q[0][4], q[2][5] - q[0][5]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(...n) || 1; n = n.map(k => k / L); if (n[0] * q[0][3] + n[1] * (q[0][4] - CAMY) + n[2] * (q[0][5] + CAMD) > 0) n = n.map(k => -k);
    const lum = Math.round((0.62 + 0.5 * Math.max(0, n[1]) + 0.2 * Math.max(0, -n[0]) + 0.16 * Math.max(0, -n[2])) * 9) / 9, c = col.map(k => Math.min(255, k * lum));
    for (let i = 1; i + 1 < q.length; i++) { const [a, b, d] = [q[0], q[i], q[i + 1]], ar = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(ar) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], d[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w1 = ((px - a[0]) * (d[1] - a[1]) - (py - a[1]) * (d[0] - a[0])) / ar, w2 = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / ar; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
        const z = a[2] + (b[2] - a[2]) * w1 + (d[2] - a[2]) * w2, k = y * W + x; if (z < Z[k]) { Z[k] = z; im.data.set([c[0], c[1], c[2], 255], k * 4); } } } }
  if (ppm > 14) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (Z[k] < 1e8) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && Z[Y * W + X] < 1e8) { im.data.set([16, 16, 22, 255], k * 4); break; } } }
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(im, 0, 0); return { c, gy: GY, ppm };
}
const CACHE = new Map(), MODELS = new Map(), STEPA = Math.PI / 36, SIZES = [1, 0.62, 0.38, 0.22, 0.12];
export function sprite(team, yaw, scale, base, { drs = false, brake = false } = {}) {   // scale: px por metro que se necesitan; base: los del auto del jugador
  const yi = team.model ? ((Math.round(yaw / STEPA) % 72) + 72) % 72 : Math.max(-14, Math.min(14, Math.round(yaw / STEPA))), want = scale / base; let si = 0; while (si < SIZES.length - 1 && SIZES[si + 1] >= want * 0.92) si++;
  const mk = team.id + (drs ? 'd' : '') + (brake ? 'b' : ''), key = mk + yi + '|' + si + '|' + base; let s = CACHE.get(key); if (s) return s;
  if (!MODELS.has(mk)) MODELS.set(mk, (team.model || model)(team, drs, brake)); s = raster(MODELS.get(mk), yi * STEPA, base * SIZES[si], team.tall, team.piv); if (CACHE.size > 1500) CACHE.clear(); CACHE.set(key, s); return s;
}
// dibuja el auto con las llantas traseras en (x, y); sc: px por metro ahí
export function drawCar(g, team, x, y, sc, yaw, base, o = {}) {
  const w = (team.wide || 2.1) * sc; g.fillStyle = 'rgba(10,10,16,.35)'; g.fillRect(Math.round(x - w / 2), Math.round(y - 0.12 * sc), Math.round(w), Math.max(1, Math.round(0.17 * sc)));
  const s = sprite(team, yaw, sc, base, o), k = Math.abs(sc / s.ppm - 1) < 0.03 ? 1 : sc / s.ppm; g.imageSmoothingEnabled = false; if (o.alpha) g.globalAlpha = o.alpha;
  g.drawImage(s.c, Math.round(x - s.c.width * k / 2), Math.round(y - s.gy * k + (o.bounce || 0)), Math.round(s.c.width * k), Math.round(s.c.height * k)); g.globalAlpha = 1;
}
