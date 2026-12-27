// Prueba TJ Kart sin navegador: carreras completas de la IA y una persona con teclado; revisa que cada poder y trampa actúe.
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import { makeKit, buildChunk } from '../gp/engine/layout.js';
import { makeTrack } from '../gp/race.js';
import { makeKart, ITEMS } from '../gp/kart.js';
import { PILOTOS } from '../gp/karts.js';
const J = f => JSON.parse(readFileSync(new URL('../gp/' + f, import.meta.url))), idx = J('data/index.json'), raw = J('data/c0000.json'), ch = buildChunk(raw, { idx, kit: makeKit(J('art/kit.json')), landmarks: [] }), track = makeTrack(ch.segs, idx.race, idx.total);
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, used = {}, why = {};
for (const human of [false, true]) for (const level of ['tranqui', 'normal', 'fondo']) { const R = makeKart(track, { teams: PILOTOS, cross: raw.cross, laps: 3, level, rnd }); let t = 0, n = { wall: 0, boost: 0, hurtMe: 0 }, next = 0, key = 0, dr = false;
  while (!R.over && t < 900) { const c = R.me; let I = null; if (human) { if (t > next) { const k = track.k(c.s + c.v * 0.15), e = (track.lineAt(c.s + c.v * 0.35) * 0.7 - c.x) * 2.5 - c.v * c.v * k * 0.21; key = Math.abs(e) < 2.5 ? 0 : Math.sign(e); dr = Math.abs(k) > 0.012; next = t + 0.09; } I = { steer: key, throttle: 1, brake: 0, drift: dr, use: c.item && Math.floor(t * 2) % 5 === 0 }; }
    R.step(1 / 60, I); t += 1 / 60; for (const e of R.events) { if (e.type === 'use') used[e.item] = (used[e.item] || 0) + 1; if (e.type === 'hurt') { why[e.why] = (why[e.why] || 0) + 1; if (e.car.me) n.hurtMe++; } if (e.type in n) n[e.type]++; } R.events.length = 0; for (const c2 of R.cars) assert(Number.isFinite(c2.s + c2.x + c2.v + c2.y) && Math.abs(c2.x) <= 7.61); }
  assert(R.over, 'debe terminar'); const r = R.results(); console.log(human ? 'persona' : 'IA     ', level, 'gana', r[0].car.team.id, '| yo', r.find(q => q.car.me).pos, 'mejor vuelta', R.me.best.toFixed(1), '| muros', n.wall, 'turbos', n.boost, 'golpes', n.hurtMe, '| último a', r.at(-1).gap.toFixed(1)); assert(n.wall < 30); }
console.log('poderes usados', used, 'trompos por', why); for (const k of Object.keys(ITEMS)) assert(used[k], 'nadie usó ' + k); for (const k of ['salsa', 'cebra', 'churro', 'burro']) assert(why[k], 'nunca pegó: ' + k);
