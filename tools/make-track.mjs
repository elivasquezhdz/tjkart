// Hornea el circuito del Gran Premio de la Revu al formato de datos de Pixel Path (index.json + un solo trozo en bucle).
//   node tools/make-track.mjs [--sin-mapa]      (con tools/fachadas.json, de bake-overture.py, usa los edificios reales)
// El trazado sale del póster: Revolución hacia el sur, Torre, Constitución hacia el norte con la chicana de la Sexta,
// y Calle 1ra de regreso al Arco. Mide 3,500 m: las cuadras a lo largo son casi del tamaño real y lo ancho está estirado. El relieve y el horizonte son los reales de Tijuana.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { args, decodePNG, politeFetch, writeJSON, readJSON } from './lib.mjs';

const A = args(), ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'gp/data'), CACHE = join(ROOT, '.cache');
const LEN = 3500, STEP = 5;
const osm = A['sin-mapa'] ? null : readJSON(join(ROOT, 'tools/fachadas.json'), null);

// ------------------------------------------------------------ trazado, en pixeles del póster (y hacia abajo), en sentido horario
const V = [            // [x, y, radio en metros]
  [870, 1565, 40], [632, 1565, 52],                      // 1 y 2: la horquilla de la Torre
  [632, 1112, 60], [572, 1076, 45], [572, 1022, 45], [632, 986, 60],   // 3 y 4: la chicana de la Sexta
  [632, 587, 62], [870, 587, 58],                        // 5 y 6
];
const START_Y = 735;   // la meta, entre la 2da y la 3ra
function build(k) {    // k: metros por pixel -> puntos cada ~1 m, empezando en la meta
  const P = V.map(([x, y, r]) => [(x - 751) * k, (1076 - y) * k, r]), n = P.length, pts = [];
  const add = (x, y, hd) => pts.push([x, y, hd]);
  const arcs = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]);
    let t = v - u; while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; const d = p[2] * Math.tan(Math.abs(t) / 2);
    return { in: [p[0] - Math.cos(u) * d, p[1] - Math.sin(u) * d], out: [p[0] + Math.cos(v) * d, p[1] + Math.sin(v) * d], u, t, r: p[2] }; });
  const line = (a, b, hd) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 0.5) add(a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L, hd); };
  const start = [P[0][0], (1076 - START_Y) * k]; let cur = start; const apex = [];
  arcs.forEach(q => { line(cur, q.in, q.u); const m = Math.ceil(q.r * Math.abs(q.t) / 0.5), sg = Math.sign(q.t), cx = q.in[0] - Math.sin(q.u) * q.r * sg, cy = q.in[1] + Math.cos(q.u) * q.r * sg;
    apex.push(pts.length + (m >> 1));
    for (let i = 0; i < m; i++) { const h = q.u + q.t * i / m; add(cx + Math.sin(h) * q.r * sg, cy - Math.cos(h) * q.r * sg, h); } cur = q.out; });
  line(cur, start, -Math.PI / 2);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { pts, cum, total: cum.at(-1) + 0.5, apex: apex.map(i => cum[i]) };
}
let lo = 1, hi = 3; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (build(m).total < LEN) lo = m; else hi = m; }
const K = lo, T = build(K), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const at = s => { let a = 0, b = T.cum.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T.cum[m] <= s) a = m; else b = m; } return T.pts[a]; };
const sAt = (street, y) => { let best = null; T.pts.forEach((p, i) => { const south = Math.sin(p[2]) < -0.999, north = Math.sin(p[2]) > 0.999; if ((street === 'revu' ? south : north) && (!best || Math.abs(p[1] - y) < best[0])) best = [Math.abs(p[1] - y), T.cum[i]]; }); return best && best[0] < 3 ? best[1] : null; };

// ------------------------------------------------------------ relieve real (Terrain Tiles, AWS)
const tiles = new Map();
async function height(lon, lat, z) {
  const n = 2 ** z, xf = (lon + 180) / 360 * n, q = Math.sin(lat * Math.PI / 180), yf = (0.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * n, key = `${z}/${Math.floor(xf)}/${Math.floor(yf)}`;
  if (!tiles.has(key)) tiles.set(key, decodePNG(await politeFetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${key}.png`, { cacheDir: join(CACHE, 'terrarium'), gapMs: 30, binary: true })));
  const p = tiles.get(key), i = (Math.floor((yf % 1) * 256) * 256 + Math.floor((xf % 1) * 256)) * 4; return Math.max(-50, p.data[i] * 256 + p.data[i + 1] + p.data[i + 2] / 256 - 32768);
}
const O = { lon: -117.0375, lat: 32.5310 }, mLat = 111200, mLon = mLat * Math.cos(O.lat * Math.PI / 180);
// Perfil de cada avenida sobre su propio eje, de la 1ra a pasada la 10ma, cada ~5 m y promediado en ±20 m (la fuente ahí es
// un levantamiento de ~3 m sin edificios). Entre las dos avenidas (1ra, bulevar) se interpola de una a la otra.
const EJES = readJSON(join(ROOT, 'tools/fachadas.json')).ejes, U0 = -0.4, U1 = 9.9 /* ahí se acaban las dos calles: más al sur es ladera, no avenida */, DU = 0.04, xRevu = (870 - 751) * K, xConsti = (632 - 751) * K, perfil = {};
for (const st of ['revu', 'consti']) { const e = EJES[st], raw = []; for (let u = U0; u <= U1 + 1e-6; u += DU) { const i = Math.min(e.length - 2, Math.max(0, Math.floor((u - e[0][0]) / 0.2))), f = (u - e[i][0]) / 0.2; raw.push(await height(e[i][1] + (e[i + 1][1] - e[i][1]) * f, e[i][2] + (e[i + 1][2] - e[i][2]) * f, 15)); }
  perfil[st] = raw.map((_, i) => { let s = 0, w = 0; for (let j = -4; j <= 4; j++) if (raw[i + j] !== undefined) { s += raw[i + j]; w++; } return s / w; }); console.log(`altura real, ${st}, 1ra a 10ma:`, Array.from({ length: 10 }, (_, c) => perfil[st][Math.round((c - U0) / DU)].toFixed(1)).join(' ')); }
const hAt = (x, y) => { const u = ((1076 - y / K) - 587.4) / 92.6, q = Math.max(0, Math.min(perfil.revu.length - 1.001, (u - U0) / DU)), i = Math.floor(q), h = p => p[i] + (p[i + 1] - p[i]) * (q - i), t = Math.max(0, Math.min(1, (x - xConsti) / (xRevu - xConsti))); return h(perfil.consti) * (1 - t) + h(perfil.revu) * t; };
// el horizonte: celdas de 500 m con el promedio entre la media y la cima (a 1 km se perdían los cerros chicos), girado lo que
// la Revu se desvía del norte para que cada cerro quede hacia donde está de verdad
const er = EJES.revu, a0 = er[2], a1 = er.at(-6), giro = Math.atan2((a1[1] - a0[1]) * mLon, (a0[2] - a1[2]) * mLat);
const far = { x0: -30000, y0: -30000, cell: 500, w: 121, h: 121, heights: [] }; console.log('giro de la Revu respecto al norte:', (giro * 180 / Math.PI).toFixed(1) + '°');
for (let j = 0; j < 121; j++) for (let i = 0; i < 121; i++) { let s = 0, m = -99; for (const dx of [-170, 0, 170]) for (const dy of [-170, 0, 170]) { const x = (i - 60) * 500 + dx, y = (j - 60) * 500 + dy, v = await height(O.lon + (x * Math.cos(giro) - y * Math.sin(giro)) / mLon, O.lat + (x * Math.sin(giro) + y * Math.cos(giro)) / mLat, 11); s += v / 9; m = Math.max(m, v); } far.heights.push(Math.round((s + m) / 2)); }

// ------------------------------------------------------------ calles que cruzan
const names = ['Av. Revolución', 'Av. Constitución', 'Calle 1ra', 'Blvd. Agua Caliente'], name = t => { let i = names.indexOf(t); if (i < 0) i = names.push(t) - 1; return i; };
const CALLES = ['2da', '3ra', '4ta', '5ta', '6ta', '7ma', '8va', '9na', '10ma'], yCalle = i => (1076 - (680 + 92.6 * i)) * K;
const cross = [];
for (const st of ['revu', 'consti']) CALLES.forEach((c, i) => { const s = sAt(st, yCalle(i)); if (s == null || s < 12 || s > LEN - 12) return; if (st === 'consti' && (i === 4)) return; cross.push([Math.round(s), 11, name('Calle ' + c)]); });
cross.sort((a, b) => a[0] - b[0]);

// ------------------------------------------------------------ muestras
const ap = T.apex, nS = LEN / STEP, samples = [], xy = [];
for (let i = 0; i <= nS; i++) { const s = i === nS ? 0 : i * STEP, [x, y, hd] = at(s), road = s < ap[0] || s > ap[7] ? 0 : s < ap[1] ? 3 : s < ap[6] ? 1 : 2;
  const park = s > ap[0] - 70 && s < ap[1] + 60; samples.push([Math.round(wrap(hd) * 1000), Math.round(hAt(x, y) * 10), 'gp', 'pave', park ? 'grass' : 'pave', 0, road]); xy.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); }

// ------------------------------------------------------------ fachadas: las de OSM si se pasan, o lotes plausibles por avenida
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fronts = [], LOT = { revu: [['commercial', 6, 12, 10, 20], ['commercial', 6, 12, 10, 20], ['commercial', 6, 12, 10, 20], ['commercial', 6, 12, 10, 20], ['commercial', 6, 12, 10, 20], ['apartment', 16, 24, 14, 24], ['civic', 9, 13, 18, 26]], consti: [['commercial', 6, 11, 9, 18], ['commercial', 6, 11, 9, 18], ['commercial', 6, 11, 9, 18], ['residential', 7, 13, 9, 16], ['commercial', 6, 11, 9, 18], ['apartment', 16, 30, 14, 24]] };
const straight = (a, b, st) => { for (const sg of [-1, 1]) { let s = a + 2; while (s < b - 8) { const [type, h0, h1, w0, w1] = LOT[st][Math.floor(rnd() * LOT[st].length)], len = Math.min(b - s, w0 + rnd() * (w1 - w0)), x = cross.find(c => s < c[0] + 8 && s + len > c[0] - 8);
  if (x) { const l = x[0] - 8 - s; if (l > 6) fronts.push([Math.round(s), Math.round(l), sg * 12.2, 'commercial', Math.round(h0 + rnd() * 4), -1, 14]); s = x[0] + 8; continue; }
  fronts.push([Math.round(s), Math.round(len), sg * (12.2 + rnd() * 0.8), type, Math.round(h0 + rnd() * (h1 - h0)), -1, 14]); s += len; } } };
// u: posición entre calles (0 = 1ra, 9 = 10ma) -> metros de pista; en la chicana se interpola
const anchors = { revu: [], consti: [] }; for (const st of ['revu', 'consti']) for (let u = 0.3; u < 10.4; u += 0.05) { const s = sAt(st, (1076 - (587.4 + 92.6 * u)) * K); if (s != null) anchors[st].push([u, st === 'revu' && s > LEN / 2 ? s - LEN : s]); }
const sU = (st, u) => { const a = anchors[st]; if (u < a[0][0] || u > a.at(-1)[0]) return null; const i = Math.max(1, a.findIndex(p => p[0] >= u)), [u0, s0] = a[i - 1], [u1, s1] = a[i]; return s0 + (s1 - s0) * (u - u0) / (u1 - u0); };
if (osm) for (const [st, u0, u1, east, d, type, h, hint, depth] of osm.fachadas) { let a = sU(st, u0), b = sU(st, u1); if (a == null || b == null) continue; if (a > b) [a, b] = [b, a]; const sg = st === 'revu' ? -east : east, f = (s, l) => l >= 5 && fronts.push([Math.round(s), Math.round(l), Math.round(sg * (12.2 + Math.min(d, 14)) * 10) / 10, type, h, -1, depth, hint]);
  if (a < 0 && b > 0) { f(a + LEN, -a); f(0, b); } else f(a < 0 ? a + LEN : a, b - a); }
else { straight(0, ap[0] - 40, 'revu'); straight(ap[1] + 60, ap[2] - 30, 'consti'); straight(ap[5] + 30, ap[6] - 40, 'consti'); straight(ap[7] + 45, LEN, 'revu'); }
fronts.sort((a, b) => a[0] - b[0]);

// ------------------------------------------------------------ utilería de carrera: [s, lado en m (+ derecha), cosa]
const props = [], put = (s, side, o) => props.push([Math.round(((s % LEN) + LEN) % LEN), side, o]);
put(LEN - 6, 0, { code: 'arco', far: true });
for (let s = 150; s < ap[0] - 130; s += 62) put(s, 0, { code: 'papel', far: true, seed: Math.round(s) % 5 });
for (let s = ap[1] + 120; s < ap[2] - 80; s += 95) put(s, 0, { code: 'papel', far: true, seed: Math.round(s) % 5 });
for (const [i, d] of [[0, [150, 100, 50]], [2, [100, 50]], [6, [100, 50]]]) for (const m of d) for (const sg of [-1, 1]) put(ap[i] - 32 - m, sg * 9.3, { code: 'freno', text: String(m), far: true });
const nCurva = [1, 2, 3, 0, 0, 4, 5, 6]; ap.forEach((s, i) => { if (nCurva[i]) put(s - 38, (i === 2 ? 1 : -1) * 9.4, { code: 'curva', text: String(nCurva[i]), far: true }); });
for (const [a, b, d] of [[-150, 420, 1], [560, 760, 0.6], [ap[0] - 130, ap[1] + 90, 0.9], [ap[2] - 90, ap[5] + 70, 1], [ap[6] - 60, ap[7] + 60, 0.55]]) for (let s = a; s < b; s += 3) for (const sg of [-1, 1]) if (rnd() < d) put(s, sg * 10.5, { pic: 'gente-' + (1 + Math.floor(rnd() * 4)), hm: 1.95, flip: rnd() < 0.5 });
for (const [s, sd] of [[70, 1], [470, -1], [900, 1], [ap[5] + 160, -1]]) put(s, sd * 10.6, { pic: 'burro-cebra' });
for (const [s, sd] of [[300, 1], [640, -1], [ap[1] + 180, 1], [ap[2] - 60, 1], [ap[5] + 300, 1]]) put(s, sd * 10.6, { pic: 'taquero' });
for (const s of [ap[0] - 26, ap[1] - 40]) put(s, 31, { pic: 'lm-torre', hm: 34, far: true });   // la Torre, en el parque dentro de la horquilla: se ve al frenar y otra vez al salir de la 1
for (let s = ap[0] - 60; s < ap[1] + 50; s += 17) put(s, 14 + rnd() * 14, { pic: 'palma-' + (1 + Math.floor(rnd() * 2)) });
const hj = osm?.hitos.find(h => h[0] === 'jaialai'), jai = hj ? sU('revu', (hj[2] + hj[3]) / 2) : sAt('revu', yCalle(5) - 46 * K);

const chunk = { c: 0, s0: 0, len: LEN, step: STEP, names, samples, xy, fronts, backs: [], skyline: [], cross, rails: [], places: [], props, far };
if (osm) for (const [st, u, east, d, h, w] of osm.altos) { const s = sU(st, u); if (s != null) chunk.skyline.push([Math.round((s + LEN) % LEN), (st === 'revu' ? -east : east) * Math.max(45, d), 'apartment', h, w]); } else for (let s = 60; s < LEN; s += 95) if (rnd() < 0.55) chunk.skyline.push([s, (rnd() < 0.5 ? -1 : 1) * (55 + rnd() * 50), 'apartment', Math.round(34 + rnd() * 22), 22]);
const drs = [Math.round(sAt('revu', yCalle(1))), Math.round(sAt('revu', yCalle(7)))];
writeJSON(join(OUT, 'c0000.json'), chunk);
writeJSON(join(OUT, 'landmarks.json'), [{ qid: 'jaialai', name: 'Frontón Jai Alai', s: Math.round(jai), side: -14, h: 15, kind: 'building', score: 9 }]);
writeJSON(join(OUT, 'index.json'), { from: 'Arco Monumental', to: 'Arco Monumental', total: LEN, chunk: LEN, count: 1, step: STEP, loop: true, gp: true, country: 'mx', drive: 'right', units: 'km', centre: 'yellow', places: [], osm: !!osm,
  race: { drs, apex: ap.map(Math.round), corners: [[ap[0], 1, 'Torre de Agua Caliente', 'Frenada fuerte'], [ap[1], 2, 'Torre de Agua Caliente', 'Salida a la Constitución'], [ap[2], 3, 'Chicana de la Sexta', 'Zona de bares'], [ap[5], 4, 'Chicana de la Sexta', 'Salida'], [ap[6], 5, 'Curva de la Primera', ''], [ap[7], 6, 'Arco Monumental', 'Última curva, a la meta']].map(([s, n, a, b]) => ({ s: Math.round(s), n, name: a, note: b })) } }, true);
console.log(`escala ${K.toFixed(2)} m/px, ${LEN} m, curvas en ${ap.map(Math.round).join(', ')}, DRS ${drs.join(' a ')}, ${fronts.length} fachadas, ${cross.length} cruces, ${props.length} cosas`);
