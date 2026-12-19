// AURORA POST — audio.js
// Fully synthesised WebAudio soundscape: twin-engine drone, wind rush, night-radio pad, stall horn,
// warnings and short chimes. Starts on the first user gesture (never during headless screenshots).
// Exports: AP.Audio — start(), toggle(), update(game), blip(kind), onKey(). Mute with N.
'use strict';
(function (AP) {
  const A = { ctx: null, on: true, ready: false };
  let ctx, master, eng = [], engGain, engFilter, windGain, windFilter, padGain, horn, hornGain, alertGain, alertOsc, noiseBuf;

  function gainNode(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function osc(type, freq, dest, g) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; const gn = gainNode(g === undefined ? 1 : g); o.connect(gn); gn.connect(dest); o.start(); return { o, gn, base: freq }; }

  A.start = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    A.ctx = ctx;
    master = gainNode(A.on ? 0.55 : 0); master.connect(ctx.destination);
    // white-noise buffer shared by wind & impact effects
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine: two detuned saw/triangle pairs through a low-pass
    engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 340; engFilter.Q.value = 1.2;
    engGain = gainNode(0.0); engFilter.connect(engGain); engGain.connect(master);
    eng.push(osc('sawtooth', 62, engFilter, 0.4), osc('triangle', 93, engFilter, 0.32), osc('sawtooth', 64.7, engFilter, 0.4), osc('triangle', 96.5, engFilter, 0.3));
    // wind rush: looping noise through a band-pass
    const wn = ctx.createBufferSource(); wn.buffer = noiseBuf; wn.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 420; windFilter.Q.value = 0.6;
    windGain = gainNode(0); wn.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); wn.start();
    // ambient pad: warm minor chord with slow shimmer
    const padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 680;
    padGain = gainNode(0.1); padFilter.connect(padGain); padGain.connect(master);
    osc('sine', 110, padFilter, 0.5); osc('sine', 164.8, padFilter, 0.35); osc('sine', 220, padFilter, 0.3); osc('triangle', 329.6, padFilter, 0.12);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = gainNode(0.045); lfo.connect(lg); lg.connect(padGain.gain); lfo.start();
    // stall horn (square beep modulated by update) & alert chime oscillator
    hornGain = gainNode(0); horn = osc('square', 520, hornGain, 0.6); hornGain.connect(master);
    alertGain = gainNode(0); alertOsc = osc('sine', 880, alertGain, 0.5); alertGain.connect(master);
    A.ready = true;
  };
  A.toggle = function () { A.on = !A.on; if (master) master.gain.value = A.on ? 0.55 : 0; return A.on; };

  // Called every frame with the game object.
  A.update = function (g) {
    if (!ctx || !A.ready) return;
    const f = g.flight, state = g.state;
    let thr = 0, spd = 0, stall = 0, shake = 0;
    if (f && state !== 'title' && state !== 'hangar' && state !== 'feats') {
      thr = f.throttle; spd = f.speed; stall = (f.stall && !f.crashed) ? 1 : 0; shake = f.shake;
      if (f.crashed || g.state === 'debrief') { thr = 0; spd = 0; stall = 0; if (g.state === 'debrief') thr = 0.06; }
      if (g.state === 'paused') { stall = 0; }
    }
    const t = ctx.currentTime, rpm = 0.22 + thr * 0.78;
    engFilter.frequency.setTargetAtTime(260 + rpm * 700, t, 0.15);
    for (let i = 0; i < eng.length; i++) {
      const det = i < 2 ? 0 : 1.03;
      eng[i].o.frequency.setTargetAtTime((46 + rpm * 74 + (i % 2) * 27) * det, t, 0.12);
    }
    engGain.gain.setTargetAtTime(0.055 + thr * 0.09, t, 0.2);
    windGain.gain.setTargetAtTime(Math.min(0.24, spd * spd * 0.000028) * (state === 'flight' ? 1 : 0.3), t, 0.25);
    windFilter.frequency.setTargetAtTime(260 + spd * 9, t, 0.3);
    padGain.gain.setTargetAtTime(g.state === 'flight' ? 0.05 : 0.11, t, 0.6);
    const beep = (Math.sin(t * 17) > 0 ? 1 : 0.15);
    hornGain.gain.setTargetAtTime(stall ? 0.11 * beep : 0, t, 0.02);
    horn.o.frequency.setTargetAtTime(500 + Math.sin(t * 30) * 25, t, 0.05);
    const alert = g.alertPulse > 0 ? 1 : 0;
    alertGain.gain.setTargetAtTime(alert * 0.06, t, 0.03);
    alertOsc.o.frequency.setTargetAtTime(880 + (g.alertHi ? 180 : 0), t, 0.02);
  };

  // One-shot effects: 'ok' chime, 'warn' double beep, 'ring' sparkle, 'drop' thud, 'crash' boom, 'click' UI tick.
  A.blip = function (kind) {
    if (!ctx || !A.on) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), gn = ctx.createGain();
    o.connect(gn); gn.connect(master);
    let dur = 0.16;
    if (kind === 'ring') { o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.22); dur = 0.38; gn.gain.setValueAtTime(0.12, t); }
    else if (kind === 'ok') { o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + 0.09); dur = 0.28; gn.gain.setValueAtTime(0.12, t); }
    else if (kind === 'warn') { o.type = 'square'; o.frequency.setValueAtTime(420, t); dur = 0.3; gn.gain.setValueAtTime(0.07, t); o.frequency.setValueAtTime(330, t + 0.14); }
    else if (kind === 'click') { o.type = 'triangle'; o.frequency.setValueAtTime(720, t); dur = 0.05; gn.gain.setValueAtTime(0.08, t); }
    else if (kind === 'drop') { o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.3); dur = 0.34; gn.gain.setValueAtTime(0.25, t); }
    else if (kind === 'crash') { o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.9); dur = 1.0; gn.gain.setValueAtTime(0.3, t);
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; const ng = gainNode(0.35); const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700; n.connect(nf); nf.connect(ng); ng.connect(master); ng.gain.setValueAtTime(0.4, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 1.1); n.start(t); n.stop(t + 1.2); }
    else { o.type = 'sine'; o.frequency.setValueAtTime(520, t); dur = 0.12; gn.gain.setValueAtTime(0.08, t); }
    gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.start(t); o.stop(t + dur + 0.03);
  };

  A.onKey = function () { if (!ctx) A.start(); };

  AP.Audio = A;
})(window.AP);
