// audio.js: todo el sonido se sintetiza (motor, llantas, semáforo, público). Arranca con el primer toque o tecla.
export function makeAudio() {
  let ctx = null, on = true, N = {};
  const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  function start() {
    if (ctx) { ctx.resume?.(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC();
    const out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination); N.out = out;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2; const eg = ctx.createGain(); eg.gain.value = 0; lp.connect(eg).connect(out);
    N.osc = [[1, 'sawtooth', 0.5], [0.5, 'square', 0.28], [2.01, 'sawtooth', 0.16]].map(([m, type, vol]) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; v.gain.value = vol; o.connect(v).connect(lp); o.start(); return [o, m]; }); N.lp = lp; N.eg = eg;
    const mk = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = N.buf ||= noiseBuf(); s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q; const v = ctx.createGain(); v.gain.value = 0; s.connect(bp).connect(v).connect(out); s.start(0, Math.random()); return v; };
    N.wind = mk('bandpass', 700, 0.5); N.skid = mk('bandpass', 1900, 6); N.crowd = mk('bandpass', 950, 1.2);
    const ro = ctx.createOscillator(), rg = ctx.createGain(), rf = ctx.createBiquadFilter(); ro.type = 'sawtooth'; rg.gain.value = 0; rf.type = 'lowpass'; rf.frequency.value = 700; ro.connect(rf).connect(rg).connect(out); ro.start(); N.rival = [ro, rg];
  }
  const to = (p, v, t = 0.05) => p.setTargetAtTime(v, ctx.currentTime, t);
  return {
    start, get on() { return on; }, toggle() { on = !on; if (ctx) to(N.out.gain, on ? 0.5 : 0); return on; },
    engine(rpm, throttle, speed, slide, crowd, rival) { if (!ctx) return; const f = 55 + rpm * 235; for (const [o, m] of N.osc) to(o.frequency, f * m, 0.025); to(N.lp.frequency, 500 + rpm * 1700 + throttle * 1500); to(N.eg.gain, 0.1 + throttle * 0.13); to(N.wind.gain, Math.min(0.16, speed / 600)); to(N.skid.gain, slide * 0.16); to(N.crowd.gain, crowd * 0.11, 0.3); to(N.rival[0].frequency, 90 + rival.rpm * 220); to(N.rival[1].gain, rival.near * 0.1); },
    quiet() { if (!ctx) return; for (const g of [N.eg, N.wind, N.skid, N.crowd, N.rival[1]]) to(g.gain, 0, 0.1); },
    beep(f, d = 0.18, v = 0.25, type = 'square') { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(N.out); o.start(t); o.stop(t + d); },
    thud(k) { if (!ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = ctx.currentTime; s.buffer = N.buf; f.type = 'lowpass'; f.frequency.value = 420; g.gain.setValueAtTime(Math.min(1, 0.3 + k / 12), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); s.connect(f).connect(g).connect(N.out); s.start(t); s.stop(t + 0.3); },
    // una fanfarria corta de trompetas para el podio
    fanfare(win) { if (!ctx) return; (win ? [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45], [784, 0.7], [1047, 0.85]] : [[523, 0], [494, 0.2], [440, 0.4]]).forEach(([f, d]) => setTimeout(() => { this.beep(f, 0.32, 0.14, 'sawtooth'); this.beep(f * 1.26, 0.32, 0.09, 'sawtooth'); }, d * 1000)); },
  };
}
