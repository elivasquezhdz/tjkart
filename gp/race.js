// race.js: la física y la carrera. Sin DOM: corre igual en el navegador y en las pruebas (tools/test-race.mjs).
// Cada auto vive en coordenadas de pista: s (metros recorridos desde la meta; negativo en la parrilla) y x (metros a la
// derecha del centro). La curvatura empuja hacia afuera con v², y la dirección solo alcanza hasta cierto límite.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const VTOP = 91, VDRS = 97;            // m/s: 328 y 349 km/h
const ACC = 15.5, BRK = 36, COAST = 5, PUSH = 0.5, STEER = 12.5, WALL = 7.35;   // WALL: hasta dónde llega el centro del auto antes del muro
export const LEVELS = { tranqui: 0.9, normal: 0.965, fondo: 1.01 };

export function makeTrack(segs, race, loopLen) {    // segs: las rebanadas de 2 m que dibuja el motor (rumbo hd y ancho rw)
  const SEG = 2, n = Math.round(loopLen / SEG), K = new Float32Array(n), wr = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (let i = 0; i < n; i++) K[i] = wr(segs[(i + 1) % n].hd - segs[(i + n - 1) % n].hd) / (2 * SEG);   // + = izquierda
  const idx = s => ((Math.floor(s / SEG) % n) + n) % n, k = s => K[idx(s)];
  // la trazada: una liga elástica dentro de la pista, que busca el camino más corto y por eso toca los vértices
  const X = new Float32Array(n), rw = 5.4;
  for (let it = 0; it < 6000; it++) { const sp = it < 3000 ? 12 : it < 5000 ? 5 : 2; for (let i = it % 2; i < n; i += 2) { const a = X[(i + n - sp) % n], b = X[(i + sp) % n], pull = -K[i] * (sp * SEG) ** 2 / 2; X[i] = clamp(X[i] + ((a + b) / 2 + pull - X[i]) * 0.8, -rw, rw); } }
  const line = Float32Array.from(X, (_, i) => { let s = 0; for (let j = -8; j <= 8; j++) s += X[(i + j + n) % n]; return s / 17; });
  const vmaxAt = grip => { const v = Float32Array.from(K, q => Math.min(VTOP + 10, Math.sqrt(grip / Math.max(1e-4, Math.abs(q))))); for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * BRK * 0.8 * SEG)); return v; };
  return { len: loopLen, n, K, k, idx, line, lineAt: s => line[idx(s)], profile: vmaxAt(20.5), vmaxAt, drs: race.drs, corners: race.corners,
    inDrs: s => { const m = ((s % loopLen) + loopLen) % loopLen; return m > race.drs[0] && m < race.drs[1]; }, mod: s => ((s % loopLen) + loopLen) % loopLen };
}

// cuenta las vueltas de un auto que pasó de `before` a c.s; la usan el Gran Premio y los karts
export function countLap(R, c, before, emit) {
  const L = R.track.len, a = Math.floor(before / L), b = Math.floor(c.s / L); if (b <= a) return;
  const over = (c.s - b * L) / Math.max(1, c.v), now = R.t - over;       // el instante exacto del cruce, entre dos cuadros
  if (b >= 1) { c.last = now - c.lapStart; if (!c.best || c.last < c.best) { c.best = c.last; } if (!R.fastest || c.last < R.fastest.t) { R.fastest = { t: c.last, car: c }; emit('fastest', { car: c, t: c.last }); } emit('lap', { car: c, t: c.last }); }
  c.lapStart = now; c.lap = b + 1;
  if (b >= R.laps && !c.done) { c.done = true; c.finish = now; c.lap = R.laps; emit('finish', { car: c }); }
}
export const classify = cars => cars.slice().sort((a, b) => (a.done && b.done) ? a.finish - b.finish : a.done ? -1 : b.done ? 1 : b.s - a.s);
// al terminar el jugador, los que faltan se clasifican por distancia, con un tiempo estimado a la velocidad media v
export const resultsOf = (R, v) => { const lead = R.order[0]; return R.order.map((c, i) => { const fin = c.done ? c.finish : R.t + (R.laps * R.track.len - c.s) / v; return { pos: i + 1, car: c, time: fin, gap: fin - (lead.done ? lead.finish : R.t), best: c.best, est: !c.done }; }); };

export function makeRace(track, { teams, player = 0, laps = 3, level = 'normal', mode = 'race', assist = false, rnd = Math.random }) {
  const L = track.len, solo = mode === 'solo', order = teams.map((_, i) => i).filter(i => i !== player), grid = solo ? [player] : [...order.slice(0, 7), player, ...order.slice(7)].slice(0, teams.length);
  const cars = grid.map((ti, i) => ({ id: ti, team: teams[ti], me: ti === player, s: solo ? -300 : -6 - i * 8, x: i & 1 ? 3 : -3, v: solo ? 60 : 0, steer: 0, brake: 0, throttle: 0, lap: 0, lapT: 0, last: 0, best: 0, total: 0, drs: false, drsOk: false, done: false, finish: 0, hit: 0, off: false, skill: teams[ti].pace * LEVELS[level], phase: rnd() * 6, react: 0.12 + rnd() * 0.35, gate: -1e9, lastPassT: [] }));
  const R = { track, cars, me: cars.find(c => c.me), laps: solo ? Infinity : laps, mode, t: 0, state: solo ? 'go' : 'grid', lights: 0, wait: 0, order: cars.slice(), events: [], over: false, fastest: null };
  const lightsOut = 5.6 + rnd() * 1.8, emit = (type, d = {}) => R.events.push({ type, ...d });

  function drive(c, inp, dt) {
    const k = track.k(c.s), draft = R.order.some(o => o !== c && o.s - c.s > 5 && o.s - c.s < 38 && Math.abs(o.x - c.x) < 1.5) && c.v > 45;
    const vt = (c.drs ? VDRS : VTOP) + (draft ? 3.5 : 0); c.draft = draft;
    c.throttle += (inp.throttle - c.throttle) * Math.min(1, dt * 12); c.brake += (inp.brake - c.brake) * Math.min(1, dt * 16); c.steer += (inp.steer - c.steer) * Math.min(1, dt * 9);
    const a = c.throttle * ACC * Math.max(-0.4, 1 - (c.v / vt) ** 2.1) * (0.55 + 0.45 * Math.min(1, c.v / 18)) - c.brake * BRK - (1 - c.throttle) * COAST * Math.min(1, c.v / 20);
    c.v = Math.max(0, c.v + a * dt);
    const push = c.v * c.v * k * PUSH, hold = STEER * clamp(c.v / 16, 0, 1) * (c.brake > 0.3 && c.v > 40 ? 0.8 : 1);   // k > 0 (izquierda) avienta a la derecha
    const extra = Math.max(0, Math.abs(push) - hold), p2 = inp.human ? push * 0.5 + Math.sign(push) * extra * 1.6 : push;   // a la persona el auto le sigue media curva solo, hasta que se pasa del límite
    c.vx = c.steer * hold * (inp.human ? 0.8 : 1) + p2; c.slide = extra > 0 ? 1 : Math.abs(push) / hold; c.x += c.vx * dt;
    if (c.slide >= 1) c.v -= 9 * dt;                                      // pasado del límite: las llantas raspan velocidad
    c.off = Math.abs(c.x) > 7; if (c.off) c.v -= c.v * 0.25 * dt;
    c.hit = Math.max(0, c.hit - dt);
    if (Math.abs(c.x) > WALL) { const sg = Math.sign(c.x), into = Math.max(0, c.vx * sg); c.x = sg * WALL; c.v *= Math.exp(-dt * 1.5) * (c.hit > 0 ? 1 : 1 - clamp(into / 38, 0, 0.45)); if (into > 1.2) { if (c.hit <= 0) emit('wall', { car: c, force: into }); c.hit = 0.35; } }
    const before = c.s; c.s += c.v * dt; c.total = R.t; return before;
  }

  // la IA: sigue la trazada, frena con el perfil de velocidad y se abre para rebasar
  function ai(c, dt) {
    const m = track.idx(c.s + c.v * 0.12), skill = c.skill * (1 + 0.006 * Math.sin(R.t * 0.21 + c.phase)), gap = c.me ? 0 : R.me.s - c.s, band = R.me.done || solo ? 1 : 1 + clamp(gap / 9000, -0.022, 0.03);
    let vt = track.profile[m] * Math.min(1.04, skill * band), tx = track.lineAt(c.s + c.v * 0.35);
    if (R.state === 'go' && c.s < 120) tx = c.x * 0.6 + tx * 0.4;
    for (const o of R.order) { if (o === c) continue; const d = o.s - c.s; if (d > -5.5 && d < 5.5 && Math.abs(o.x - c.x) < 3) tx = c.x + Math.sign(c.x - o.x || 1) * 1.5;   // lado a lado: deja espacio
      if (d > 3 && d < 12 + c.v * 0.45 && Math.abs(o.x - (Math.abs(tx - c.x) > 3 ? c.x : tx)) < 2.4 && c.v > o.v - 3) { const side = o.x > 0 ? -1 : 1; tx = clamp(o.x + side * 3, -5.8, 5.8); if (d < 7.5 && Math.abs(o.x - c.x) < 1.9) vt = Math.min(vt, o.v - 0.5); } }
    tx = clamp(tx, -5.9, 5.9); const k = track.k(c.s + c.v * 0.05), push = c.v * c.v * k * PUSH, want = clamp((tx - c.x) * 2.2, -5, 5), steer = clamp((want - push) / Math.max(1.5, STEER * clamp(c.v / 16, 0, 1)), -1, 1);
    c.wantDrs = true;
    return { steer, throttle: c.v < vt - 0.3 ? 1 : c.v < vt ? 0.6 : 0, brake: c.v > vt + 1.2 ? clamp((c.v - vt) / 6, 0.3, 1) : 0 };
  }

  function step(dt, inp) {
    if (R.state === 'grid') { R.wait += dt; const l = clamp(Math.floor(R.wait - 0.8), 0, 5); if (l !== R.lights) { R.lights = l; emit('light', { n: l }); } if (R.wait > lightsOut) { R.state = 'go'; R.lights = 0; R.t = 0; for (const c of cars) c.lapStart = 0; emit('go'); } return; }
    R.t += dt;
    for (const c of cars) {
      let I = c.me && !c.done && inp ? { ...inp, human: true } : ai(c, dt); if (c.done) { I.throttle = Math.min(I.throttle, 0.45); if (c.v > 50) I.throttle = 0; }
      if (!c.me && R.t < c.react) I = { steer: 0, throttle: 0, brake: 0 };
      if (c.me && !c.done && inp && assist) { const lim = track.profile[track.idx(c.s + c.v * 0.1)] * 1.0; if (c.v > lim + 1) { I.throttle = 0; I.brake = Math.max(I.brake, clamp((c.v - lim) / 5, 0.3, 1)); } }
      // DRS: a menos de un segundo del de adelante en la meta, desde la vuelta 2 (en vuelta rápida, siempre)
      const zone = track.inDrs(c.s); if (!zone) { c.drsOk = false; c.gate = -1; } else if (c.gate < 0) { c.gate = 1; const ahead = R.order.filter(o => o !== c && o.s > c.s).reduce((m, o) => Math.min(m, o.s - c.s), 1e9); c.drsOk = solo || (c.lap >= 2 && ahead / Math.max(20, c.v) < 1); if (c.drsOk && c.me) emit('drsReady'); }
      const want = c.me && inp && !c.done ? inp.drs : c.wantDrs; if (c.drs && (!zone || I.brake > 0.2)) { c.drs = false; if (c.me) emit('drsOff'); } else if (!c.drs && zone && c.drsOk && want && I.brake < 0.1) { c.drs = true; if (c.me) emit('drsOn'); }
      const before = drive(c, I, dt); if (before < 0 && c.s >= 0) { c.lapStart = R.t - c.s / Math.max(1, c.v); c.lap = 1; if (!solo) c.lapStart = 0; } else countLap(R, c, before, emit);
    }
    // choques entre autos: el de atrás pierde velocidad y los dos se separan
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { const p = cars[i], q = cars[j], d = p.s - q.s, lat = p.x - q.x; if (Math.abs(d) > 5 || Math.abs(lat) > 1.95) continue;
      const back = d < 0 ? p : q, front = d < 0 ? q : p, side = Math.sign(back.x - front.x) || 1, ov = 1.95 - Math.abs(lat);
      if (Math.abs(d) > 3.4 && ov > 0.5) { const dv = back.v - front.v; if (dv > 0) { back.v = front.v - Math.min(3, dv * 0.25); front.v += Math.min(4, dv * 0.3); if ((back.me || front.me) && dv > 1.5) emit('bump', { force: dv }); } back.s = Math.min(back.s, front.s - 5 + 0.02); }
      else { back.x += side * ov * 0.5; front.x -= side * ov * 0.5; if ((back.me || front.me) && !(back.rub > R.t)) { emit('bump', { force: 2 }); back.rub = R.t + 0.4; } back.v *= 1 - 0.35 * dt; } for (const c of [p, q]) c.x = clamp(c.x, -WALL, WALL); }
    const was = R.order.indexOf(R.me); R.order = classify(cars); const is = R.order.indexOf(R.me); if (is < was && R.t > 3) emit('gain', { pos: is + 1 }); if (is > was && R.t > 3) emit('lose', { pos: is + 1 });
    if (R.me.done && !R.over) { R.over = true; emit('over'); }
  }
  return Object.assign(R, { step, results: () => resultsOf(R, 55) });
}
