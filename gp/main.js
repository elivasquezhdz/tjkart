// main.js: une todo. El motor de Pixel Path dibuja la calle, race.js corre la carrera, y aquí viven los controles y la pantalla.
import { createRoad } from './engine/road.js';
import { TEAMS, drawCar } from './cars.js';
import { makeTrack, makeRace, clamp } from './race.js';
import { makeAudio } from './audio.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), snd = makeAudio();
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('gprevu.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('gprevu.' + k, JSON.stringify(v)); } catch {} } };
const tactil = matchMedia('(pointer: coarse)').matches || Q.has('touch'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; document.body.classList.toggle('tactil', tactil);
const opt = { team: 0, laps: 3, level: 'normal', assist: tactil ? 1 : 0, ...store.get('opt', {}) };
const fmt = t => !t ? '-' : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;

// ------------------------------------------------------------ el motor, a la forma de la pantalla
const CAM = 6.5;
let road, track, base = 38, demo = Q.has('demo');
let low = false, slow = 0;   // si el aparato no alcanza, baja la resolución una vez
async function setup() {
  const ar = innerHeight / Math.max(1, innerWidth), tall = ar > 1, W = Math.round((tall ? 256 : 400) * (low ? 0.75 : 1)), H = clamp(Math.round(W * ar), 170, 520);
  const r = await createRoad($('c'), { width: W, height: H, camH: 2.4, focal: tall ? 0.9 : 0.62, horizon: tall ? 0.42 : 0.5, draw: low ? 220 : 320 });
  r.streamAround(0); while (!r.ready(0)) await new Promise(f => setTimeout(f, 20));
  if (!track) track = makeTrack(r.chunks.get(0).segs, r.IDX.race, r.LEN); r.setLine(track.line); base = r.FOCAL / CAM; road = r;
}
await setup();
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(setup, 250); });

// ------------------------------------------------------------ controles: teclado, táctil y control
const key = { left: 0, right: 0, up: 0, down: 0 }; let drsTap = false, padWas = {};
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
addEventListener('keydown', e => { snd.start(); if (screenIs !== 'race') { if (e.code === 'Escape' && screenIs === 'pause') resume(); return; } if (MAP[e.code]) { key[MAP[e.code]] = 1; e.preventDefault(); } if (e.repeat) return; if (e.code === 'Space') { drsTap = true; e.preventDefault(); } if (e.code === 'KeyP' || e.code === 'Escape') pause(); if (e.code === 'KeyM') snd.toggle(); });
addEventListener('keyup', e => { if (MAP[e.code]) key[MAP[e.code]] = 0; });
addEventListener('blur', () => { for (const k in key) key[k] = 0; }); document.addEventListener('visibilitychange', () => { if (document.hidden && screenIs === 'race') pause(); });
for (const b of $('touch').children) { const k = { left: 'left', right: 'right', brake: 'down' }[b.dataset.k], set = v => e => { e.preventDefault(); snd.start(); b.classList.toggle('dn', !!v); if (k) key[k] = v; else if (v) drsTap = true; }; b.addEventListener('pointerdown', e => { set(1)(e); try { b.setPointerCapture(e.pointerId); } catch {} }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, set(0)); b.addEventListener('contextmenu', e => e.preventDefault()); }
addEventListener('pointerdown', () => snd.start());
let wantDrs = false;
function input() {
  let steer = key.right - key.left, throttle = tactil ? 1 - key.down : key.up, brake = key.down;
  const pad = [...(navigator.getGamepads?.() || [])].find(Boolean); if (pad) { const ax = pad.axes[0] || 0, bt = i => pad.buttons[i]?.value || 0; if (Math.abs(ax) > 0.12) steer = Math.sign(ax) * (Math.abs(ax) - 0.12) / 0.88; if (bt(14)) steer = -1; if (bt(15)) steer = 1; throttle = Math.max(throttle, bt(7)); brake = Math.max(brake, bt(6)); if (bt(0) && !padWas.a) drsTap = true; if (bt(9) && !padWas.p) pause(); padWas = { a: bt(0), p: bt(9) }; }
  if (drsTap) { if (race.me.drsOk) wantDrs = !wantDrs; drsTap = false; } if (!race.me.drsOk) wantDrs = false;
  return { steer, throttle, brake, drs: wantDrs };
}

// ------------------------------------------------------------ pantallas
let race, screenIs = 'menu', acc = 0, last = performance.now(), shake = 0, sparks = [], camX = 0, noticeT = 0, endT = 0;
const show = s => { screenIs = s; for (const [id, on] of [['menu', s === 'menu'], ['hud', s !== 'menu'], ['touch', tactil && s === 'race'], ['pausa', s === 'pause'], ['fin', s === 'end']]) $(id).hidden = !on; const cr = $('credits'), inMenu = s === 'menu' && innerWidth <= 860; cr.hidden = tactil && s === 'race'; cr.classList.toggle('flujo', inMenu); (inMenu ? $('menu').firstElementChild : document.body).append(cr); };
function menu() { snd.quiet(); race = makeRace(track, { teams: TEAMS, player: opt.team, laps: 99, level: 'normal' }); for (let i = 0; i < 60 * 14; i++) race.step(1 / 60, null); race.events.length = 0; $('rec').textContent = store.get('best', 0) ? `Tu récord: ${fmt(store.get('best', 0))}` : ''; show('menu'); }
function start(mode) { store.set('opt', opt); snd.start(); race = makeRace(track, { teams: TEAMS, player: opt.team, laps: +opt.laps, level: opt.level, mode, assist: !!+opt.assist }); camX = race.me.x; sparks = []; shake = 0; wantDrs = false; endT = 0; lastGain = 0; $('mapa').append(dots[race.me.team.id]); $('aviso').className = ''; $('luces').className = mode === 'solo' ? '' : 'on'; [...$('luces').children].forEach(i => i.className = ''); show('race'); if (mode === 'solo') notice('Vuelta de salida', 2.2); last = performance.now(); document.activeElement?.blur(); }
function pause() { if (screenIs !== 'race') return; for (const k in key) key[k] = 0; snd.quiet(); show('pause'); $('p-go').focus(); }
function resume() { show('race'); last = performance.now(); document.activeElement?.blur(); }
function notice(t, s = 1.6) { const a = $('aviso'); a.textContent = t; a.className = 'on'; noticeT = s; }
function finish() {
  const r = race.results(), me = r.find(x => x.car.me); $('fin').querySelector('h2').textContent = me.pos === 1 ? '¡Ganaste el Gran Premio de la Revu!' : me.pos <= 3 ? `Podio: llegaste en ${me.pos}.º lugar` : `Llegaste en ${me.pos}.º lugar`;
  $('fin').querySelector('p').textContent = `Vuelta más rápida: ${race.fastest.car.team.driver}, ${fmt(race.fastest.t)}.`;
  $('fin').querySelector('tbody').innerHTML = r.map(x => `<tr class="${x.car.me ? 'me' : ''}"><td>${x.pos}</td><td><i style="background:${x.car.team.a}"></i>${x.car.me ? 'Tú' : x.car.team.driver}</td><td>${x.pos === 1 ? fmt(x.time) : `+${x.gap.toFixed(3)}`}</td><td>${x.best ? fmt(x.best) : '-'}</td></tr>`).join('');
  snd.quiet(); snd.fanfare(me.pos <= 3); show('end'); $('f-again').focus();
}
$('b-race').onclick = () => start('race'); $('b-solo').onclick = () => start('solo'); $('b-pausa').onclick = pause; $('p-go').onclick = resume; $('p-menu').onclick = $('f-menu').onclick = menu; $('f-again').onclick = () => start('race'); $('p-snd').onclick = e => { e.target.textContent = `Sonido: ${snd.toggle() ? 'sí' : 'no'}`; };
for (const g of document.querySelectorAll('[data-op]')) { const k = g.dataset.op, paint = () => { for (const b of g.children) b.setAttribute('aria-pressed', String(b.value === String(opt[k]))); }; g.onclick = e => { if (e.target.value) { opt[k] = e.target.value; store.set('opt', opt); paint(); } }; paint(); }
function team(d) { opt.team = (opt.team + d + TEAMS.length) % TEAMS.length; const t = TEAMS[opt.team], c = $('t-car'), g = c.getContext('2d'); g.clearRect(0, 0, 220, 110); drawCar(g, t, 122, 88, 48, 0.52, 48); $('t-name').textContent = t.name; $('t-driver').textContent = `En lugar de ${t.driver}`; if (d) { store.set('opt', opt); race.cars.forEach(c2 => { c2.me = c2.id === opt.team; }); race.me = race.cars.find(c2 => c2.me); } }
$('t-prev').onclick = () => team(-1); $('t-next').onclick = () => team(1);

// ------------------------------------------------------------ el mapa, con el trazo del póster
const XY = road.chunks.get(0).d.xy, xs = XY.map(p => p[0]), ys = XY.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2, mk = 216 / (Math.max(...ys) - Math.min(...ys)), toMap = (x, y) => [60 + (x - mx) * mk, 120 - (y - my) * mk];
const posAt = s => { const t = track.mod(s) / 5, i = Math.floor(t), f = t - i, a = XY[i], b = XY[i + 1] || XY[0]; return toMap(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); };
const PATH = 'M' + XY.map(p => toMap(...p).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
const trazo = w => { const [ax, ay] = posAt(track.drs[0]), [, by] = posAt(track.drs[1]), [sx, sy] = posAt(0); return `<path d="${PATH}" fill="none" stroke="#f5f1e8" stroke-width="${w + 3}" stroke-linejoin="round"/><path d="${PATH}" fill="none" stroke="#e8352e" stroke-width="${w}" stroke-linejoin="round"/><path d="M${ax - 8} ${ay}V${by}" stroke="#ffc72c" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M${sx - w / 2 - 1.5} ${sy}h${w + 3}" stroke="#15171c" stroke-width="2.4"/>`; };
$('plano').innerHTML = trazo(7) + track.corners.map(c => { const [x, y] = posAt(c.s), out = c.n === 3 || c.n === 4 ? 14 : x > 60 ? 15 : -15; return `<circle cx="${x + out}" cy="${y}" r="7" fill="#ffc72c"/><text x="${x + out}" y="${y + 3.4}" font-size="10" text-anchor="middle" fill="#15171c">${c.n}</text>`; }).join('');
const dots = {}; $('mapa').innerHTML = trazo(5) + TEAMS.map(t => `<circle r="4" id="d-${t.id}" fill="${t.a}" stroke="#15171c" stroke-width="1.2"/>`).join(''); TEAMS.forEach(t => { dots[t.id] = $('d-' + t.id); });

// ------------------------------------------------------------ marcadores
const GEARS = [0, 17, 28, 39, 50, 62, 74, 85, 120]; const gearOf = v => { let g = 1; while (g < 8 && v > GEARS[g]) g++; return g; }, rpmOf = v => { const g = gearOf(v); return clamp(0.35 + 0.65 * (v - GEARS[g - 1] * 0.55) / (Math.min(99, GEARS[g]) - GEARS[g - 1] * 0.55), 0.18, 1); };
let hudT = 0, lastCorner = 0, lastGain = 0;
function hud(dt) {
  const me = race.me, v = Math.round(me.v * 3.6); $('h-v').textContent = v; $('h-g').textContent = me.v < 0.5 ? 'N' : gearOf(me.v); $('rev').firstChild.style.transform = `scaleX(${rpmOf(me.v)})`; $('h-drs').className = me.drs ? 'on' : me.drsOk ? 'ok' : ''; $('touch').children[2].style.opacity = me.drsOk ? 1 : 0.45;
  const started = me.lap >= 1; $('h-t').textContent = started ? fmt(Math.max(0.001, race.t - (me.lapStart || 0))) : '-';
  if (noticeT > 0 && (noticeT -= dt) <= 0) $('aviso').className = '';
  if ((hudT -= dt) > 0) return; hudT = 0.12;
  $('h-lap').textContent = race.mode === 'solo' ? Math.max(0, me.lap) || '-' : `${clamp(me.lap, 1, race.laps)}/${race.laps}`; $('h-last').textContent = fmt(me.last); $('h-best').textContent = fmt(me.best); $('h-best').className = race.fastest?.car === me ? 'pb' : '';
  const P = race.order.indexOf(me) + 1; $('pos').firstChild.textContent = race.mode === 'solo' ? '' : P; $('pos').lastChild.textContent = race.mode === 'solo' ? '' : `/${race.cars.length}`; $('tabla').hidden = race.mode === 'solo';
  $('tabla').innerHTML = race.order.map((c, i) => { const f = race.order[i - 1]; return `<li class="${c.me ? 'me' : ''}"><span>${i + 1}</span><i style="background:${c.team.a}"></i>${c.me ? 'TÚ' : c.team.tag}<span>${!i ? 'Líder' : c.done ? 'Meta' : '+' + ((f.s - c.s) / Math.max(18, c.v)).toFixed(1)}</span></li>`; }).join('');
  for (const c of race.cars) { const [x, y] = posAt(c.s), d = dots[c.team.id]; d.setAttribute('cx', x); d.setAttribute('cy', y); if (c.me) { d.setAttribute('r', 6); d.setAttribute('stroke', '#f5f1e8'); } else { d.setAttribute('r', 4); d.setAttribute('stroke', '#15171c'); } }
  for (const t of TEAMS) dots[t.id].style.display = race.cars.some(c => c.team === t) ? '' : 'none';
  const s = track.mod(me.s), nx = track.corners.find(c => c.s - s > 5 && c.s - s < 60 + me.v * 2.2), k = $('curva'); if (nx && race.state === 'go') { if (lastCorner !== nx.n) { lastCorner = nx.n; k.querySelector('b').textContent = nx.n; k.querySelector('strong').textContent = nx.name; k.querySelector('span').textContent = nx.note; } k.className = 'on'; } else k.className = '';
}
function events() {
  for (const e of race.events) switch (e.type) {
    case 'light': { [...$('luces').children].forEach((i, n) => { i.className = n < e.n ? 'on' : ''; }); if (e.n) snd.beep(440); break; }
    case 'go': $('luces').className = ''; snd.beep(880, 0.5); notice('¡Arrancan!', 1.2); break;
    case 'wall': if (e.car.me) { snd.thud(e.force); shake = Math.min(5, 1 + e.force / 3); burst(Math.sign(e.car.x)); } break;
    case 'bump': snd.thud(e.force); shake = Math.min(3, 1 + e.force / 6); break;
    case 'drsReady': notice(tactil ? 'DRS listo' : 'DRS listo: Espacio', 1.4); snd.beep(1200, 0.1, 0.12); break;
    case 'drsOn': snd.beep(1600, 0.12, 0.12); break;
    case 'gain': if (race.t > 6 && race.t - lastGain > 2.5) { lastGain = race.t; notice(`Subes a P${e.pos}`, 1); } break;
    case 'lap': if (e.car.me) { if (race.mode === 'solo') { const b = store.get('best', 0); if (!b || e.t < b) { store.set('best', e.t); notice(`${fmt(e.t)}, nuevo récord`, 3); snd.fanfare(true); } else notice(`${fmt(e.t)} (+${(e.t - b).toFixed(3)})`, 2.6); } else if (e.car.lap === race.laps && !e.car.done) notice('Última vuelta', 2); } break;
    case 'over': endT = 3.2; notice(race.order[0] === race.me ? '¡Victoria!' : 'Bandera a cuadros', 3); break;
  }
  race.events.length = 0;
}

// ------------------------------------------------------------ un cuadro
function burst(sd) { if (calm) return; for (let i = 0; i < 16; i++) sparks.push({ x: race.me.x + sd * 1, y: 0.3 + Math.random() * 0.5, z: CAM + Math.random() * 3, vx: -sd * Math.random() * 6, vy: 1 + Math.random() * 4, vz: -4 - Math.random() * 12, t: 0.5 }); }
function draw(dt) {
  const me = race.me, cs = me.s - CAM; camX += (me.x * 0.86 - camX) * Math.min(1, dt * 9); shake = Math.max(0, shake - dt * 14);
  const hdAt = s => { const i = Math.floor(track.mod(s) / 2), a = road.roadAt(i * 2).hd, b = road.roadAt(((i + 1) % track.n) * 2).hd; return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (track.mod(s) / 2 - i); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), h0 = hdAt(cs);
  const things = []; for (const c of race.cars) { let z = c.s - cs; if (race.mode !== 'solo') { z = ((z + track.len / 2) % track.len + track.len) % track.len - track.len / 2; } if (z < 1.5 || z > 600) continue;
    // hacia dónde apunta el auto visto desde la cámara: la curva de la pista, su propia dirección y el ángulo de la mirada
    const bend = c.me ? track.k(c.s) * 3.5 : clamp(-wrap(hdAt(c.s) - h0), -1.2, 1.2) * -1, yaw = -bend + clamp((c.vx || 0) / Math.max(12, c.v), -0.3, 0.3) * (c.me ? 0.9 : 0.6) + (c.me ? c.steer * 0.13 : -Math.atan2(c.x - camX, z) * 0.8);
    things.push({ z, x: c.x, draw: (g, x, y, sc) => drawCar(g, c.team, x, y, sc, yaw, base, { drs: c.drs, brake: c.brake > 0.2, bounce: c.me && !calm && c.v > 20 && (c.off || (race.t * 30 | 0) % 5 === 0) ? -1 : 0 }) });
    if (c.me && c.slide > 0.96 && c.v > 20) things.push({ z: z - 0.02, x: c.x, draw: (g, x, y, sc) => { g.fillStyle = 'rgba(225,222,215,.4)'; for (let i = 0; i < 7; i++) { const r = Math.round((0.15 + Math.random() * 0.3) * sc); g.fillRect(Math.round(x + (i & 1 ? 1 : -1) * (0.75 + Math.random() * 0.5) * sc), Math.round(y - Math.random() * 0.6 * sc), r, r); } } }); }
  sparks = sparks.filter(p => (p.t -= dt) > 0); for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 12 * dt; if (p.z > 1.3) things.push({ z: p.z, x: p.x, draw: (g, x, y, sc) => { g.fillStyle = Math.random() < 0.5 ? '#ffc72c' : '#fff3c4'; g.fillRect(Math.round(x), Math.round(y - Math.max(0, p.y) * sc), 2, 1); } }); }
  road.T.now += dt; road.render(cs, me.v, { x: camX, things, shake: calm ? 0 : (Math.random() - 0.5) * shake * 2 });
}
let frozen = false;
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (frozen) return;
  if (screenIs === 'pause' || screenIs === 'end') return;
  acc += dt; const inp = screenIs === 'race' && !demo ? input() : null; while (acc > 1 / 120) { race.step(1 / 120, inp); acc -= 1 / 120; }
  if (screenIs === 'menu') race.events.length = 0; else { events(); hud(dt); const me = race.me, near = race.cars.filter(c => !c.me).reduce((m, c) => { const d = Math.abs(c.s - me.s); return d < m[0] ? [d, c] : m; }, [1e9, me]); snd.engine(rpmOf(me.v) * (race.state === 'grid' ? 0.4 + 0.6 * me.throttle : 1), race.state === 'grid' ? (inp?.throttle || 0) : me.throttle, me.v, me.slide > 0.9 ? 1 : 0, race.state === 'grid' || track.mod(me.s) < 400 ? 1 : 0.35, { rpm: rpmOf(near[1].v), near: Math.max(0, 1 - near[0] / 45) }); if (endT > 0 && (endT -= dt) <= 0) finish(); }
  const t0 = performance.now(); draw(dt); slow = slow * 0.97 + (performance.now() - t0) * 0.03; if (slow > 17 && !low) { low = true; setup(); }
}
$('credits').innerHTML = `Motor de calle: <a href="https://github.com/jonwheatley/pixel-path" target="_blank" rel="noopener">Pixel Path</a>, de Jon Wheatley (MIT). Relieve: Terrain Tiles (Mapzen, AWS).${road.IDX.osm ? ' Edificios: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> y Overture Maps (ODbL).' : ''}`;
menu(); team(0); requestAnimationFrame(tick);
window.__gp = { start, menu, draw, hud, finish, get race() { return race; }, freeze(v) { frozen = v; last = performance.now(); }, setDemo(v) { demo = v; }, run(sec) { for (let i = 0; i < sec * 120; i++) race.step(1 / 120, null); events(); hudT = 0; hud(0.016); for (let i = 0; i < 20; i++) draw(0.016); } };   // para las pruebas
