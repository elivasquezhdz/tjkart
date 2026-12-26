// Prueba la carrera sin navegador: arma el circuito con el mismo layout.js que dibuja la calle y deja correr a la IA.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import { makeKit, buildChunk } from '../gp/engine/layout.js';
import { makeTrack, makeRace } from '../gp/race.js';
const J = f => JSON.parse(readFileSync(new URL('../gp/' + f, import.meta.url))), idx = J('data/index.json'), ch = buildChunk(J('data/c0000.json'), { idx, kit: makeKit(J('art/kit.json')), landmarks: [] });
const track = makeTrack(ch.segs, idx.race, idx.total), turn = track.K.reduce((a, b) => a + b * 2, 0);
assert(Math.abs(turn + 2 * Math.PI) < 0.02, 'el circuito debe cerrar una vuelta completa en sentido horario: ' + turn);
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, src = readFileSync(new URL('../gp/cars.js', import.meta.url), 'utf8'), TEAMS = (await import('data:text/javascript,' + encodeURIComponent(src))).TEAMS;
for (const level of ['tranqui', 'normal', 'fondo']) { const R = makeRace(track, { teams: TEAMS, player: 0, laps: 3, level, rnd }); let walls = 0, bumps = 0, t = 0, vmax = 0, vmin = 999;
  while (!R.over && t < 600) { R.step(1 / 60, null); t += 1 / 60; for (const e of R.events) { if (e.type === 'wall') walls++; if (e.type === 'bump') bumps++; } R.events.length = 0; if (R.t > 20) for (const c of R.cars) { assert(Number.isFinite(c.x + c.v + c.s)); vmax = Math.max(vmax, c.v); vmin = Math.min(vmin, c.v); } }
  assert(R.over, 'la carrera debe terminar'); const r = R.results(); console.log(level, 'ganador', r[0].car.team.tag, 'mejor vuelta', R.fastest.t.toFixed(2), 'velocidad', Math.round(vmin * 3.6), 'a', Math.round(vmax * 3.6), 'km/h; muros', walls, 'toques', bumps, 'dif. al último', r.at(-1).gap.toFixed(1));
  assert(walls < 40, 'demasiados golpes al muro'); }
console.log('línea x en curvas', idx.race.apex.map(s => track.lineAt(s).toFixed(1)).join(' '), 'v', idx.race.apex.map(s => Math.round(track.profile[track.idx(s)] * 3.6)).join(' '));
// una persona con teclado: dirección todo o nada, reacción de 80 ms y ayuda de frenado
{ const R = makeRace(track, { teams: TEAMS, player: 0, laps: 3, level: 'normal', assist: true, rnd }); let t = 0, walls = 0, key = 0, next = 0;
  while (!R.over && t < 600) { if (t > next) { const c = R.me, k = track.k(c.s + c.v * 0.12), drift = c.v * c.v * k * 0.25, e = (track.lineAt(c.s + c.v * 0.3) * 0.75 - c.x) * 2.5 - drift; key = Math.abs(e) < 2.5 ? 0 : Math.sign(e); next = t + 0.08; } R.step(1 / 60, { steer: key, throttle: 1, brake: 0, drs: true }); t += 1 / 60; walls += R.events.filter(e => e.type === 'wall' && e.car.me).length; R.events.length = 0; }
  assert(R.over); console.log('teclado con ayuda: lugar', R.results().find(r => r.car.me).pos, 'mejor vuelta', R.me.best.toFixed(2), 'muros', walls); assert(walls < 12); }
