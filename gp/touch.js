// touch.js: el manejo del celular, como en los juegos de carreras móviles. Acelera solo.
//   toques:   mantén un lado de la pantalla para girar hacia allá
//   inclinar: gira ladeando el celular; mantén el dedo para frenar (Gran Premio) o derrapar (kart)
// En los dos: desliza hacia arriba para el turbo o el DRS, y hacia abajo sin soltar para derrapar o frenar.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SWIPE = 34;
export function makeGestures(el, { onUp }) {
  const F = new Map(), tilt = { on: false, steer: 0, seen: false }, now = () => performance.now();
  const add = e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} F.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, t: now(), kind: 'hold', side: e.clientX < innerWidth / 2 ? -1 : 1 }); };
  const move = e => { const f = F.get(e.pointerId); if (!f) return; e.preventDefault(); f.x = e.clientX; const dx = e.clientX - f.x0, dy = e.clientY - f.y0;
    if (f.kind === 'hold' && Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx) * 1.1) { if (dy < 0) { f.kind = 'up'; onUp(); } else { f.kind = 'down'; f.xd = e.clientX; } } };
  const end = e => F.delete(e.pointerId);
  el.addEventListener('pointerdown', add); el.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, end);
  el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  const orient = e => {                          // cuánto está ladeado el celular respecto al piso, sin importar cómo lo gires
    if (e.beta === null || e.gamma === null) return; const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r, a = (screen.orientation?.angle ?? window.orientation ?? 0) * r;
    const lean = Math.asin(clamp(Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a), -1, 1)) / r;
    tilt.steer = Math.sign(lean) * clamp((Math.abs(lean) - 2) / 18, 0, 1); tilt.seen = true;
  };
  return {
    clear: () => F.clear(),
    // iPhone pide permiso, y solo lo acepta si se llama desde un toque
    async askTilt() { try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return false; if (!tilt.on) { tilt.on = true; addEventListener('deviceorientation', orient); } return true; } catch { return false; } },
    tiltOk: () => tilt.seen,
    read(mode, kart) {
      const useTilt = mode === 'inclinar' && tilt.seen, t = now(); let steer = useTilt ? tilt.steer : 0, brake = 0, drift = 0, n = 0; const held = { '-1': 0, 1: 0 };
      for (const f of F.values()) {
        if (f.kind === 'down') { if (kart) drift = 1; else brake = 1; if (!useTilt && kart) steer += clamp(f.side + (f.x - f.xd) / 70, -1, 1); continue; }   // al derrapar, mover el dedo abre o cierra la curva
        if (f.kind !== 'hold') continue; const age = t - f.t; if (useTilt) { if (age > 170) { n++; if (kart) drift = 1; else brake = 1; } continue; }
        held[f.side] = Math.max(held[f.side], age); steer += f.side * clamp((age - 30) / 90, 0, 1);              // entra suave, para que deslizar no jale el volante
      }
      if (n > 1) { brake = 1; drift = 0; }
      if (held[-1] > 170 && held[1] > 170) { brake = 1; steer = 0; }                                          // los dos lados a la vez: freno
      return { steer: clamp(steer, -1, 1), brake, drift };
    },
  };
}
