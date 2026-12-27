// kart.js: las reglas de TJ Kart, sin DOM. Misma pista y mismas coordenadas que race.js (s a lo largo, x a lo ancho, y de alto),
// con derrapes, brincos, piñatas con poderes y trampas de la calle.
import { clamp, countLap, classify, resultsOf } from './race.js';
export const ITEMS = {
  taco: ['Taco', 'Turbo'], orden: ['Orden de tacos', 'Tres turbos'], churro: ['Churro', 'Se lanza hacia adelante'], salsa: ['Salsa', 'Déjala atrás: resbala'],
  sombrero: ['Sombrero', 'Te cubre de un golpe'], burro: ['Burro-cebra', 'Persigue al de adelante'], pinata: ['Piñata', 'Frena a todos los de adelante'],
};
// qué tan seguido sale cada uno, del primer lugar al último
const ODDS = { taco: [2, 4], orden: [0, 4], churro: [3, 3], salsa: [5, 0.5], sombrero: [4, 1], burro: [0, 3.5], pinata: [-0.8, 1.8] };
const VMAX = 45, VBOOST = 61, HOLD = 11.5, PUSH = 0.25, WALL = 7.6, G = 15;
export const LEVELS = { tranqui: 0.9, normal: 0.965, fondo: 1.015 };

export function makeWorld(track, cross) {      // dónde va cada cosa: siempre igual, para poder aprenderse la pista
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, W = { boxes: [], pads: [], topes: [], baches: [], cebras: [], salsas: [], shots: [] };
  for (const s of [250, 800, 1340, 1790, 2540, 3130]) for (const x of [-4.8, -1.6, 1.6, 4.8]) W.boxes.push({ s, x, off: 0 });
  for (const [s, x] of [[130, 3.8], [400, -3.8], [930, 0], [1300, 3.5], [1660, -3.5], [2010, 3.8], [2560, -2], [2830, 3.8], [3190, -3], [3400, 0]]) W.pads.push({ s, x });
  W.topes = [660, 1910, 2720].map(s => ({ s }));
  const taken = s => [...W.boxes, ...W.pads, ...W.topes].some(o => Math.abs(o.s - s) < 22);
  for (let s = 300; s < track.len - 160; s += 105 + rnd() * 90) if (!taken(s) && Math.abs(track.k(s)) < 0.004) { W.baches.push({ s, x: -5.5 + rnd() * 11, r: 0.9 + rnd() * 0.5 }); if (rnd() < 0.45) W.baches.push({ s: s + 4 + rnd() * 4, x: -5.5 + rnd() * 11, r: 0.8 + rnd() * 0.4 }); }
  cross.filter((_, i) => i % 3 === 2).forEach((c, i) => { if (Math.abs(track.k(c[0])) < 0.004) W.cebras.push({ s: c[0], ph: i * 1.7, sp: 0.62 + (i % 3) * 0.12, x: 0, dir: 1, id: i }); });
  return W;
}

export function makeKart(track, { teams, cross, player = 0, laps = 3, level = 'normal', rnd = Math.random }) {
  const L = track.len, order = teams.map((_, i) => i).filter(i => i !== player), grid = [...order.slice(0, 5), player, ...order.slice(5)], wrap = d => ((d + L / 2) % L + L) % L - L / 2;
  const cars = grid.map((ti, i) => ({ id: ti, team: teams[ti], me: ti === player, s: -6 - i * 8, x: i & 1 ? 3 : -3, y: 0, vy: 0, v: 0, vx: 0, steer: 0, brake: 0, throttle: 0, slide: 0, lap: 0, last: 0, best: 0, done: false, finish: 0, boost: 0, slow: 0, spin: 0, safe: 0, shield: 0, drift: 0, charge: 0, item: null, uses: 0, roll: 0, wait: 0, hole: 0, wasDrift: false, wasUse: false, react: 0.1 + rnd() * 0.4, skill: teams[ti].pace * LEVELS[level], ph: rnd() * 6 }));
  const W = makeWorld(track, cross), R = { track, cars, me: cars.find(c => c.me), laps, mode: 'kart', t: 0, state: 'grid', lights: 0, wait: 0, order: cars.slice(), events: [], over: false, fastest: null, world: W, paint: 1 };
  const go = 4.6, emit = (type, d = {}) => R.events.push({ type, ...d }), prof = track.vmaxAt(33);

  function hurt(c, why, by) {                   // un golpe: trompo, a menos que traiga sombrero o acabe de recibir otro
    if (c.safe > 0 || c.spin > 0) return false; if (c.shield > 0) { c.shield = 0; c.safe = 0.8; emit('shield', { car: c }); return false; }
    c.spin = 1.15; c.safe = 2.6; c.boost = 0; c.drift = 0; c.charge = 0; emit('hurt', { car: c, why, by }); return true;
  }
  const turbo = (c, t) => { c.boost = Math.max(c.boost, t); c.slow = 0; if (c.me) emit('boost'); };
  function give(c) { const p = R.order.indexOf(c) / (cars.length - 1), w = Object.entries(ODDS).map(([k, [a, b]]) => [k, Math.max(0, a + (b - a) * p)]); let r = rnd() * w.reduce((s, q) => s + q[1], 0); for (const [k, v] of w) if ((r -= v) <= 0) { c.item = k; break; } c.item ||= 'taco'; c.uses = c.item === 'orden' ? 3 : 1; c.wait = 1 + rnd() * 3; c.held = 0; if (c.me) emit('item', { item: c.item }); }
  function use(c) {
    const k = c.item, ahead = R.order[R.order.indexOf(c) - 1]; if (!k || c.spin > 0 || c.roll > 0) return;
    if (k === 'taco' || k === 'orden') turbo(c, 1.5); else if (k === 'churro') W.shots.push({ kind: 'churro', s: c.s + 3, x: c.x, v: Math.max(c.v, 30) + 34, by: c, t: 2.4 });
    else if (k === 'burro') W.shots.push({ kind: 'burro', s: c.s + 3, x: c.x, v: 66, by: c, target: ahead && !ahead.done ? ahead : null, t: 9 });
    else if (k === 'salsa') { W.salsas.push({ s: track.mod(c.s - 3.2), x: c.x, r: 1.5, by: c, t: 28 }); R.paint++; } else if (k === 'sombrero') c.shield = 9;
    else if (k === 'pinata') { for (const o of cars) if (o.s > c.s && !o.done) { if (o.shield > 0) { o.shield = 0; emit('shield', { car: o }); } else { o.slow = 3; o.boost = 0; } } }
    emit('use', { car: c, item: k }); if (--c.uses <= 0) { c.item = null; c.wait = 0; }
  }

  function ai(c, dt) {
    const gap = c.me ? 0 : R.me.s - c.s, band = R.me.done ? 1 : 1 + clamp(gap / 2600, -0.07, 0.07), k0 = track.k(c.s + c.v * 0.1), dice = o => Math.abs(Math.sin(o.s * 12.9 + c.id * 78.2 + c.lap * 37.7)) < 0.8;   // casi siempre ve la trampa, no siempre
    let vt = Math.min(prof[track.idx(c.s + c.v * 0.12)] * Math.min(1.05, c.skill * band), VMAX * c.team.vel * c.skill * band), tx = track.lineAt(c.s + c.v * 0.4) * 0.85 + Math.sin(R.t * 0.3 + c.ph) * 0.8;
    if (c.s < 90) tx = c.x * 0.7 + tx * 0.3; if (c.boost > 0) vt = VBOOST;
    if (!c.item && c.roll <= 0) { const b = W.boxes.filter(o => !o.off && wrap(o.s - c.s) > 2 && wrap(o.s - c.s) < 45).sort((p, q) => Math.abs(p.x - c.x) - Math.abs(q.x - c.x))[0]; if (b) tx = b.x; }
    for (const o of R.order) if (o !== c) { const d = o.s - c.s; if (Math.abs(d) < 2.6 && Math.abs(o.x - c.x) < 2.2) tx = c.x + (Math.sign(c.x - o.x) || 1) * 1.5; else if (d > 2 && d < 16 && Math.abs(o.x - tx) < 1.8 && c.v > o.v - 1) tx = clamp(o.x + (o.x > 0 ? -2.6 : 2.6), -6, 6); }
    for (const [list, r] of [[W.baches, 1.7], [W.salsas, 2.2], [W.cebras, 2.4]]) for (const o of list) { const d = wrap(o.s - c.s); if (d > 1 && d < 32 && Math.abs(o.x - tx) < r && dice(o)) tx = clamp(o.x + (tx > o.x ? r : -r) + (o.dir ? -o.dir * 1.2 : 0), -6.3, 6.3); }
    const hop = c.y <= 0 && W.topes.some(o => { const d = wrap(o.s - c.s); return d > 5 && d < 9 && dice(o); });
    const hold = HOLD * c.team.giro * clamp(c.v / 12, 0, 1), push = c.v * c.v * k0 * PUSH, steer = clamp((clamp((clamp(tx, -6.3, 6.3) - c.x) * 2.2, -5.5, 5.5) - push) / Math.max(1.5, hold), -1, 1);
    let fire = false; if (c.item) { c.wait -= dt; c.held += dt; if (c.wait <= 0) { const i = R.order.indexOf(c), a = R.order[i - 1], b = R.order[i + 1]; fire = c.held > 9 || { taco: Math.abs(track.k(c.s + 40)) < 0.004, orden: Math.abs(track.k(c.s + 40)) < 0.004, churro: a && a.s - c.s < 55 && Math.abs(a.x - c.x) < 1.6, salsa: b && c.s - b.s < 22, sombrero: true, burro: !!a, pinata: i > 0 }[c.item]; if (fire) c.wait = 1.2 + rnd() * 1.5; } }
    return { steer, throttle: c.v < vt ? 1 : 0, brake: c.v > vt + 2 ? 0.7 : 0, hop, use: fire };
  }

  function drive(c, I, dt) {
    for (const k of ['boost', 'slow', 'spin', 'safe', 'shield', 'hole']) c[k] = Math.max(0, c[k] - dt); if (c.roll > 0 && (c.roll -= dt) <= 0) { c.roll = 0; give(c); }
    const T = c.team, k = track.k(c.s), air = c.y > 0 || c.vy > 0; if (c.spin > 0) I = { steer: 0, throttle: 0, brake: 0 };
    c.throttle = I.throttle; c.brake = I.brake; c.steer += (I.steer - c.steer) * Math.min(1, dt * 11);
    // brinco y derrape: se brinca al apretar; si al caer sigues girando, derrapas y cargas chispas
    const press = I.drift && !c.wasDrift; c.wasDrift = !!I.drift; if ((press || I.hop) && !air) { c.vy = 4.7; if (c.me) emit('hop'); }
    if (I.human) { if (I.drift && !c.drift && c.y < 0.35 && c.vy <= 0 && Math.abs(I.steer) > 0.3 && c.v > 18) { c.drift = Math.sign(I.steer); c.charge = 0; }
      if (c.drift && (!I.drift || c.v < 14)) { if (!I.drift && c.charge > 0.7) turbo(c, c.charge > 1.6 ? 1.15 : 0.6); c.drift = 0; c.charge = 0; } if (c.drift) c.charge += dt * (1 + 0.35 * c.steer * c.drift); }
    else { const was = c.drift; c.drift = Math.abs(k) > 0.012 && c.v > 25 ? -Math.sign(k) : 0; if (c.drift) c.charge += dt; else if (was) { if (c.charge > 1 && rnd() < 0.55 * c.skill) c.boost = Math.max(c.boost, 0.5); c.charge = 0; } }
    const off = Math.abs(c.x) > 7; c.off = off; let vt = c.boost > 0 ? VBOOST : VMAX * T.vel * (I.human ? 1 : 1.04) * (off ? 0.72 : 1); if (c.slow > 0) vt *= 0.58;
    let a = c.boost > 0 ? 46 : 17 * T.acel; a = c.v < vt ? a * I.throttle * Math.max(0.12, 1 - (c.v / vt) ** 2.4) + (c.boost > 0 && !I.throttle ? 20 : 0) : -(c.v - vt) * 1.8; a -= I.brake * 30 + (I.throttle ? 0 : 7) * Math.min(1, c.v / 8); if (c.spin > 0) a = -c.v * 1.5 - 4; if (air && a < 0) a *= 0.3;
    c.v = Math.max(0, c.v + a * dt);
    const hold = HOLD * T.giro * clamp(c.v / 12, 0, 1), push = c.v * c.v * k * PUSH; c.slide = clamp(Math.abs(push) / hold, 0, 1);
    c.vx = (c.drift && I.human ? c.drift * hold * (0.72 + 0.62 * c.steer * c.drift) : c.steer * hold) + push * (I.human ? 0.85 : 1) + (c.bump || 0); if (c.bump) c.bump *= Math.exp(-dt * 6);
    c.x += c.vx * dt; if (c.y > 0 || c.vy > 0) { c.y += c.vy * dt; c.vy -= G * dt; if (c.y <= 0) { c.y = 0; c.vy = 0; } }
    if (Math.abs(c.x) > WALL) { const sg = Math.sign(c.x); c.x = sg * WALL; if (Math.abs(c.vx) > 2.5) { c.v *= 0.78; c.bump = -sg * 5; c.drift = 0; c.charge = 0; if (c.me) emit('wall', { car: c, force: Math.abs(c.vx) }); } else c.v -= c.v * 0.8 * dt; }
    const before = c.s; c.s += c.v * dt;
    const use1 = I.use && !c.wasUse; c.wasUse = !!I.use && I.human; if (use1) use(c);
    return before;
  }

  function touch(c, before) {                   // piñatas, tapetes, topes, baches, salsa y burros-cebra
    const hit = (s, w) => { const d = wrap(s - c.s), d0 = wrap(s - before); return Math.abs(d) < w || (d0 > 0 && d <= 0); };
    for (const b of W.boxes) if (!b.off && Math.abs(b.x - c.x) < 1.5 && hit(b.s, 1.2)) { b.off = 5; emit('box', { car: c, box: b }); if (!c.item && c.roll <= 0) c.roll = 1.1; }
    if (c.y < 0.25) { for (const p of W.pads) if (Math.abs(p.x - c.x) < 1.9 && hit(p.s, 2.5) && c.boost < 0.6) turbo(c, 0.95); }
    if (c.y < 0.12 && c.hole <= 0) { for (const o of W.topes) if (hit(o.s, 0.7)) { c.v *= 0.62; c.vy = 2.6; c.hole = 0.8; if (c.me) emit('tope'); }
      for (const o of W.baches) if (Math.abs(o.x - c.x) < o.r + 0.45 && hit(o.s, 0.9)) { c.hole = 0.8; if (c.boost <= 0) c.v *= 0.6; c.vy = 2; c.drift = 0; if (c.me) emit('bache'); }
      for (const o of W.salsas) if (!(o.by === c && o.t > 27) && Math.abs(o.x - c.x) < o.r + 0.4 && hit(o.s, 1.1)) { o.t = 0; hurt(c, 'salsa', o.by); } }
    for (const o of W.cebras) if (c.y < 1.1 && Math.abs(o.x - c.x) < 1.5 && hit(o.s, 1)) hurt(c, 'cebra');
  }

  function step(dt, inp) {
    R.clock = (R.clock || 0) + dt; for (const z of W.cebras) { const a = R.clock * z.sp + z.ph, x = Math.sin(a) * 10.5; z.dir = Math.cos(a) > 0 ? 1 : -1; z.x = x; }
    if (R.state === 'grid') { R.wait += dt; const l = clamp(Math.floor(R.wait - 0.6), 0, 3); if (l !== R.lights) { R.lights = l; emit('count', { n: 4 - l }); } if (inp && inp.throttle && R.press === undefined) R.press = R.wait; if (!inp?.throttle) R.press = undefined;
      if (R.wait > go) { R.state = 'go'; R.t = 0; for (const c of cars) c.lapStart = 0; const early = go - (R.press ?? go); if (inp && !inp.auto && early > 0.02 && early < 0.9) turbo(R.me, 1.1); emit('go'); } return; }   // salida turbo: acelera justo antes del "¡Ya!"
    R.t += dt; for (const b of W.boxes) b.off = Math.max(0, b.off - dt); let n = W.salsas.length; W.salsas = W.salsas.filter(o => (o.t -= dt) > 0); if (W.salsas.length !== n) R.paint++;
    for (const c of cars) { const human = c.me && inp && !c.done, I = human ? { ...inp, human: true } : R.t < c.react && !c.me ? { steer: 0, throttle: 0, brake: 0 } : ai(c, dt); if (c.done) I.use = false; const before = drive(c, I, dt); touch(c, before); if (before < 0 && c.s >= 0) { c.lapStart = 0; c.lap = 1; } else countLap(R, c, before, emit); }
    for (const p of W.shots) { p.t -= dt; const b4 = p.s; p.s += p.v * dt; if (p.kind === 'burro') { const g = p.target; if (g && (g.done || g.s < p.s - 6)) p.target = null; const tx = p.target ? p.target.x : track.lineAt(p.s); p.x += clamp(tx - p.x, -9 * dt, 9 * dt); if (g && g.s - p.s < 260 && g.s > p.s) p.v = Math.max(66, g.v + 14); if (!g) p.t = Math.min(p.t, 1.5); }
      for (const c of cars) if (c !== p.by && p.t > 0 && Math.abs(c.x - p.x) < 1.35 && c.y < 1.2) { const d = wrap(c.s - p.s), d0 = wrap(c.s - b4); if (Math.abs(d) < 1.4 || (d0 > 0 && d <= 0)) { p.t = 0; hurt(c, p.kind, p.by); } } }
    W.shots = W.shots.filter(p => p.t > 0);
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const p = cars[i], q = cars[j], d = wrap(p.s - q.s), lat = p.x - q.x; if (Math.abs(d) > 2.2 || Math.abs(lat) > 1.55 || Math.abs(p.y - q.y) > 1) continue; const sg = Math.sign(lat) || 1, ov = 1.55 - Math.abs(lat); p.x += sg * ov * 0.5; q.x -= sg * ov * 0.5; p.bump = sg * 3; q.bump = -sg * 3; if (Math.abs(d) > 1.2) { const b = d < 0 ? p : q, f = b === p ? q : p; if (b.v > f.v) { const dv = (b.v - f.v) * 0.4; b.v -= dv; f.v += dv; } } if ((p.me || q.me) && !(R.rub > R.t)) { R.rub = R.t + 0.4; emit('bump', { force: 3 }); } }
    R.order = classify(cars); if (R.me.done && !R.over) { R.over = true; emit('over'); }
  }
  return Object.assign(R, { step, results: () => resultsOf(R, 42) });
}
