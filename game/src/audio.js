// AURORA POST — audio.js
// Fully synthesised WebAudio soundscape: twin-engine drone, wind rush, night-radio pad, stall horn,
// warnings and short chimes. Starts on the first user gesture (never during headless screenshots).
// Exports: AP.Audio — start(), toggle(), update(game), blip(kind), onKey(). Mute with N.
'use strict';
(function (AP) {
  const A = { ctx: null, on: true, ready: false, vol: 1 };
  let ctx, master, eng = [], engGain, engFilter, windGain, windFilter, padGain, horn, hornGain, alertGain, alertOsc, noiseBuf;
  let rainGain, rainFilter, rumbleGain, rumbleFilter; // storm rain patter + landing rollout rumble layers

  function gainNode(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function osc(type, freq, dest, g) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; const gn = gainNode(g === undefined ? 1 : g); o.connect(gn); gn.connect(dest); o.start(); return { o, gn, base: freq }; }

  A.start = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    A.ctx = ctx;
    master = gainNode(A.on ? 0.55 * A.vol : 0); master.connect(ctx.destination);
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
    // rain patter (band-passed noise high up) and landing rollout rumble (low-passed noise) — both silent until needed
    const rn = ctx.createBufferSource(); rn.buffer = noiseBuf; rn.loop = true; rn.playbackRate.value = 1.6;
    rainFilter = ctx.createBiquadFilter(); rainFilter.type = 'bandpass'; rainFilter.frequency.value = 2600; rainFilter.Q.value = 0.9;
    rainGain = gainNode(0); rn.connect(rainFilter); rainFilter.connect(rainGain); rainGain.connect(master); rn.start();
    const rm = ctx.createBufferSource(); rm.buffer = noiseBuf; rm.loop = true; rm.playbackRate.value = 0.55;
    rumbleFilter = ctx.createBiquadFilter(); rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 95; rumbleFilter.Q.value = 0.7;
    rumbleGain = gainNode(0); rm.connect(rumbleFilter); rumbleFilter.connect(rumbleGain); rumbleGain.connect(master); rm.start();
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
  A.toggle = function () { A.on = !A.on; if (master) master.gain.value = A.on ? 0.55 * A.vol : 0; return A.on; };
  A.setVolume = function (v) { A.vol = Math.max(0, Math.min(1, Number(v) || 0)); if (master) master.gain.value = A.on ? 0.55 * A.vol : 0; return A.vol; };

  // Called every frame with the game object.
  A.update = function (g) {
    if (!ctx || !A.ready) return;
    const f = g.flight, state = g.state;
    let thr = 0, spd = 0, stall = 0, shake = 0;
    if (f && state !== 'title' && state !== 'hangar' && state !== 'feats' && state !== 'map' && state !== 'school' && state !== 'letters' && state !== 'settings' && state !== 'logbook' && state !== 'league') {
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
    // soundscape depth: rain patter inside storm cells/fronts + landing rollout rumble (both respect mute via master gain)
    const stormLvl = (f && (state === 'flight' || state === 'paused')) ? (f.inStorm || 0) : 0;
    rainGain.gain.setTargetAtTime(Math.min(0.09, stormLvl * 0.15), t, 0.3);
    rainFilter.frequency.setTargetAtTime(2300 + spd * 24, t, 0.4);
    const rollV = (f && state === 'flight' && f.onGround && !f.crashed) ? (f.groundSpeed || 0) : 0;
    rumbleGain.gain.setTargetAtTime(Math.min(0.24, rollV * 0.0055), t, 0.16);
    rumbleFilter.frequency.setTargetAtTime(85 + rollV * 3.4, t, 0.2);
    if (!A.on) { A._wasLanded = !!(f && f.landed); A._radLen = g.radio ? g.radio.length : 0; A._radT = g.radio && g.radio.length ? g.radio[g.radio.length - 1].t : -1; A._lastState = state; return; }
    // debrief stamp thud + paper rustle on entering the recorder screen
    if (state === 'debrief' && A._lastState !== 'debrief') {
      const o4 = ctx.createOscillator(), g4 = gainNode(0.4); o4.type = 'sine'; o4.connect(g4); g4.connect(master);
      o4.frequency.setValueAtTime(104, t); o4.frequency.exponentialRampToValueAtTime(42, t + 0.2); g4.gain.setValueAtTime(0.34, t); g4.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o4.start(t); o4.stop(t + 0.3);
      const pn = ctx.createBufferSource(); pn.buffer = noiseBuf; const pf = ctx.createBiquadFilter(); pf.type = 'bandpass'; pf.frequency.value = 2700; pf.Q.value = 0.8;
      const pg = gainNode(0.07); pn.connect(pf); pf.connect(pg); pg.connect(master); pg.gain.setValueAtTime(0.075, t + 0.04); pg.gain.exponentialRampToValueAtTime(0.0008, t + 0.36); pn.start(t + 0.04); pn.stop(t + 0.4);
    }
    A._lastState = state;
    // festival distant booms while the aurora surge peaks over the harbour towns
    const surLvl = (g.mission && AP.Mission && AP.Mission.surgeAt) ? AP.Mission.surgeAt(g.mission.time, g.contractIdx || 0).lvl : 0;
    const festival = (state === 'flight' || state === 'paused') && surLvl > 0.55 && !(g.shotStaged && g.stageKind === 'landing');
    if (festival) {
      if (A._festNext === undefined) A._festNext = t + 0.6;
      if (t >= A._festNext) {
        A._festNext = t + 1.6 + Math.random() * 1.4;
        const bf = 72 + Math.random() * 26, bg = 0.10 + Math.random() * 0.04;
        const bo = ctx.createOscillator(), bgn = gainNode(bg); bo.type = 'sine'; bo.connect(bgn); bgn.connect(master);
        bo.frequency.setValueAtTime(bf, t); bo.frequency.exponentialRampToValueAtTime(bf * 0.42, t + 0.55); bgn.gain.setValueAtTime(0.0008, t); bgn.gain.setValueAtTime(bg, t + 0.03); bgn.gain.exponentialRampToValueAtTime(0.0008, t + 0.72); bo.start(t); bo.stop(t + 0.76);
        const bn = ctx.createBufferSource(); bn.buffer = noiseBuf; const bfilt = ctx.createBiquadFilter(); bfilt.type = 'lowpass'; bfilt.frequency.value = 240 + Math.random() * 120;
        const bng = gainNode(bg * 0.9); bn.connect(bfilt); bfilt.connect(bng); bng.connect(master); bng.gain.setValueAtTime(bg, t); bng.gain.exponentialRampToValueAtTime(0.0008, t + 0.5); bn.start(t); bn.stop(t + 0.55);
      }
    } else A._festNext = undefined;
    // touchdown thump: low body drop + low-passed noise burst on the landing transition
    const landedNow = !!(f && f.landed && !f.crashed && state === 'flight');
    if (landedNow && !A._wasLanded) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf; const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 280;
      const ng = gainNode(0.55); n.connect(nf); nf.connect(ng); ng.connect(master); ng.gain.setValueAtTime(0.5, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.42); n.start(t); n.stop(t + 0.46);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; const g2 = gainNode(0.5); o2.connect(g2); g2.connect(master);
      o2.frequency.setValueAtTime(92, t); o2.frequency.exponentialRampToValueAtTime(36, t + 0.3); g2.gain.setValueAtTime(0.45, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.36); o2.start(t); o2.stop(t + 0.4);
    }
    A._wasLanded = landedNow;
    // radio static blip whenever a new message lands in the co-pilot log
    const rl = g.radio ? g.radio.length : 0, rT = rl ? g.radio[rl - 1].t : -1;
    if (rl > 0 && (rl !== A._radLen || rT !== A._radT) && state !== 'title' && state !== 'hangar' && state !== 'feats' && state !== 'map' && state !== 'school' && state !== 'letters' && state !== 'settings' && state !== 'logbook' && state !== 'league') {
      const rKey = g.radio && rl ? g.radio[rl - 1].key : '', isWren = String(rKey).indexOf('wren') >= 0; // Wren's handset gets a brighter double-dab squelch
      const sn = ctx.createBufferSource(); sn.buffer = noiseBuf; const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = isWren ? 2250 : 1750; sf.Q.value = 1.1;
      const sg = gainNode(isWren ? 0.115 : 0.09); sn.connect(sf); sf.connect(sg); sg.connect(master); sg.gain.setValueAtTime(isWren ? 0.11 : 0.09, t); sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.085); sn.start(t); sn.stop(t + 0.1);
      const o3 = ctx.createOscillator(); o3.type = 'triangle'; const g3 = gainNode(isWren ? 0.06 : 0.05); o3.connect(g3); g3.connect(master);
      o3.frequency.setValueAtTime(isWren ? 1320 : 1180, t + 0.07); o3.frequency.setValueAtTime(isWren ? 1760 : 1480, t + 0.105); if (isWren) o3.frequency.setValueAtTime(1580, t + 0.145);
      g3.gain.setValueAtTime(0.045, t + 0.07); g3.gain.exponentialRampToValueAtTime(0.0008, t + (isWren ? 0.2 : 0.16)); o3.start(t + 0.07); o3.stop(t + (isWren ? 0.22 : 0.18));
    }
    A._radLen = rl; A._radT = rT;
  };

  // One-shot effects: 'ok' chime, 'warn' double beep, 'ring' sparkle (optionally an ascending arpeggio whose
  // length follows the gate streak), 'drop' thud, 'crash' boom, 'click' UI tick.
  A.blip = function (kind, arg) {
    if (!ctx || !A.on) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), gn = ctx.createGain();
    o.connect(gn); gn.connect(master);
    let dur = 0.16;
    if (kind === 'ring' && typeof arg === 'number' && arg > 0) {
      // gate-streak arpeggio: one pentatonic step per gate in the streak (2 notes minimum, 6 maximum)
      const steps = [0, 3, 5, 7, 10, 12, 15], n = Math.min(6, Math.max(2, Math.round(arg) + 1)), notes = [];
      for (let k = 0; k < n; k++) {
        const on2 = ctx.createOscillator(), gg = ctx.createGain(); on2.connect(gg); gg.connect(master);
        on2.type = k === n - 1 ? 'sine' : 'triangle';
        const f = 660 * Math.pow(2, steps[k] / 12), ts = t + k * 0.062;
        on2.frequency.setValueAtTime(f, ts); on2.frequency.exponentialRampToValueAtTime(f * 1.5, ts + 0.2);
        gg.gain.setValueAtTime(0.0008, t); gg.gain.setValueAtTime(0.105 - k * 0.008, ts); gg.gain.exponentialRampToValueAtTime(0.0008, ts + 0.26);
        on2.start(ts); on2.stop(ts + 0.3); notes.push(on2);
        if (arg >= 3 && k >= 1) { // harmony layer: soft fifth/octave under the arpeggio once the streak heats up
          const oh = ctx.createOscillator(), gh = ctx.createGain(); oh.connect(gh); gh.connect(master); oh.type = 'sine';
          const fh = f * (k % 2 ? 0.5 : 1.5); oh.frequency.setValueAtTime(fh, ts); oh.frequency.exponentialRampToValueAtTime(fh * 1.25, ts + 0.24);
          gh.gain.setValueAtTime(0.0008, t); gh.gain.setValueAtTime(0.042, ts); gh.gain.exponentialRampToValueAtTime(0.0008, ts + 0.28); oh.start(ts); oh.stop(ts + 0.32);
        }
      }
      o.disconnect(); gn.disconnect();
      return notes;
    }
    if (kind === 'ring') { o.type = 'sine'; o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.22); dur = 0.38; gn.gain.setValueAtTime(0.12, t); }
    else if (kind === 'ok') { o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.setValueAtTime(990, t + 0.09); dur = 0.28; gn.gain.setValueAtTime(0.12, t); }
    else if (kind === 'warn') { o.type = 'square'; o.frequency.setValueAtTime(420, t); dur = 0.3; gn.gain.setValueAtTime(0.07, t); o.frequency.setValueAtTime(330, t + 0.14); }
    else if (kind === 'click') { o.type = 'triangle'; o.frequency.setValueAtTime(720, t); dur = 0.05; gn.gain.setValueAtTime(0.08, t); }
    else if (kind === 'nav') { o.type = 'sine'; o.frequency.setValueAtTime(760, t); dur = arg ? 0.22 : 0.085; gn.gain.setValueAtTime(0.055, t); } // VOR ident: dot (short) / dash (long) at 760 Hz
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
