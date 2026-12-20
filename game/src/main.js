// AURORA POST — main.js
// Bootstrap, input, game loop and state machine ('title' → 'hangar' / 'feats' → 'flight' ↔ 'paused' → 'debrief'),
// camera rigs (title cover cam, chase, cockpit, orbit, debrief backdrop), staged ?shot= scenes and UI action routing.
// Exports: AP.GAME (live game state on window). URL params: ?shot=title|flight|landing|debrief, ?lang=en|zh.
'use strict';
(function (AP) {
  const U = AP.U, M = AP.M, D = AP.DATA;
  const G = { state: 'title', time: 0, clock: 0, last: 0, dt: 0.016, shot: null, shotStaged: false, keys: {}, viewMode: 'chase', lookYaw: 0, lookPitch: 0, bigMap: false, drag: null, camRig: null, photo: false, daily: null, ctl: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false } };
  window.AP.GAME = G;
  let glc, hudc, hctx, boot;
  const K = G.keys;

  // ---------------- Setup ----------------
  function resize() {
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    G.cssW = w; G.cssH = h; G.dpr = dpr;
    glc.width = Math.max(2, Math.round(w * dpr)); glc.height = Math.max(2, Math.round(h * dpr));
    hudc.width = glc.width; hudc.height = glc.height;
    G.scale = Math.min(w / 1280, h / 720); G.ox = (w - 1280 * G.scale) / 2; G.oy = (h - 720 * G.scale) / 2;
    G.aspect = w / h;
    AP.Renderer.resize && AP.Renderer.resize();
  }

  function bootGame() {
    boot = document.getElementById('boot');
    glc = document.getElementById('gl'); hudc = document.getElementById('hud'); hctx = hudc.getContext('2d');
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get('lang');
    G.shot = params.get('shot');
    if (['title', 'flight', 'landing', 'debrief', 'cockpit', 'map', 'school', 'letters', 'settings', 'hangar', 'feats', 'logbook', 'league'].indexOf(G.shot) < 0) G.shot = null;
    G.noSave = !!G.shot;
    AP.DBG = params.get('dbg') || '';
    resize();
    window.addEventListener('resize', resize);
    // ---- world ----
    const gfx = AP.GL.init(glc);
    AP.Terrain.init();
    AP.Terrain.buildMesh();
    AP.Terrain.buildMap();
    AP.Mission.initMeta();
    AP.World.build();
    AP.Renderer.init(gfx);
    // ---- profile & language ----
    G.profile = G.shot ? AP.Mission.newProfile() : AP.Mission.loadProfile();
  AP.Mission.ensureSettings(G.profile);
  if (G.profile.sound === false) AP.Audio.on = false;
  AP.Audio.setVolume(G.profile.settings.volume);
  G.daily = AP.Mission.dailyFor(AP.Mission.todayStr());
    G.lang = langParam === 'zh' ? 'zh' : langParam === 'en' ? 'en' : (G.shot ? 'en' : (G.profile.lang || 'en'));
    AP.lang = G.lang;
    G.audio = AP.Audio;
    bindInput();
    if (G.shot) {
      stageShot(G.shot);
      if (langParam === 'zh') { /* profile language stays */ }
    } else gotoTitle();
    if (boot) boot.style.display = 'none';
    G.last = 0;
    requestAnimationFrame(frame);
  }

  // ---------------- State transitions & actions ----------------
  function gotoTitle() {
    G.state = 'title'; G.bigMap = false; G.photo = false; G.ceremony = null; G.epilogueOpen = false; G.epilogueShown = false; G.daily = AP.Mission.dailyFor(AP.Mission.todayStr()); G.lookYaw = 0; G.lookPitch = 0; G.fxOverride = null;
    G.profile.selected = U.clamp(G.profile.selected, 0, D.CONTRACTS.length - 1);
    AP.Mission.stageTitle(G);
    G.state = 'title';
  }
  function selectContract(i) {
    const n = D.CONTRACTS.length; G.profile.selected = ((i % n) + n) % n;
    if (!G.noSave) AP.Mission.saveProfile(G.profile);
    AP.Audio.blip('click');
  }
  function startSelected() {
    const idx = G.profile.selected;
    if (!AP.Mission.unlocked(G.profile, idx)) { G.toast('warn'); return; }
    startContract(idx);
  }
  function startContract(idx) {
    G.fxOverride = null; G.shotStaged = false; G.ceremony = null; G.epilogueOpen = false; G.epilogueShown = false; G.viewMode = 'chase'; G.lookYaw = 0; G.lookPitch = 0; G.bigMap = false; G.camRig = null; G.ctl = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: false };
    G.photo = false;
    AP.Mission.startSortie(G, idx, { events: true }); // seeded emergency events armed for live sorties
    AP.Audio.blip('ok');
  }
  function buyUpgrade(id) {
    const p = G.profile, u = D.UPGRADES.filter(x => x.id === id)[0];
    if (!u) return;
    AP.Mission.ensureUpgrades(p);
    const tier = AP.Mission.upTier(p, id), maxT = D.MAX_TIER || 3;
    if (tier >= maxT) return; // maxed out
    const cost = AP.Mission.upCost(u, tier);
    if (p.money < cost) { AP.Audio.blip('warn'); return; } // cannot overspend
    p.money -= cost; p.upgrades[id] = tier + 1;
    if (!G.noSave) AP.Mission.saveProfile(p);
    AP.Audio.blip('ring', tier + 2);
  }
  function repairPlane() {
    const p = G.profile, cost = AP.Mission.repairCost(p);
    if (cost <= 0 || p.money < cost) return;
    p.money -= cost; p.damage = 0; p.wear = 0; if (!G.noSave) AP.Mission.saveProfile(p); AP.Audio.blip('ok');
  }
  function cycleNav() {
    if (!G.flight || !G.mission) return;
    AP.Mission.cycleNav(G); G.morse = null; G.navNext = 0.25; AP.Audio.blip('nav', false);
  }
  function adjustFuel(d) { G.profile.fuelLoad = U.clamp(G.profile.fuelLoad + d, 40, 100); if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('click'); }
  function toggleLang() {
    G.lang = G.lang === 'zh' ? 'en' : 'zh'; AP.lang = G.lang; G.profile.lang = G.lang;
    if (!G.noSave) AP.Mission.saveProfile(G.profile);
  }
  function toggleSound() { AP.Audio.onKey(); const on = AP.Audio.toggle(); G.profile.sound = on; if (!G.noSave) AP.Mission.saveProfile(G.profile); }
  // Copy the localized debrief summary; clipboard access is fully guarded with a textarea fallback (summary also kept in G.clipboardText).
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) G.copyStatus = 'copied';
    } catch (err) { /* clipboard unavailable: summary remains in G.clipboardText */ }
  }
  function copySummary() {
    const text = AP.Mission.summaryText ? AP.Mission.summaryText(G) : '';
    G.clipboardText = text; G.copyStatus = text ? 'failed' : ''; G.copyUntil = G.clock + 3;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => { G.copyStatus = 'copied'; G.copyUntil = G.clock + 3; }, () => { fallbackCopy(text); });
      } else fallbackCopy(text);
    } catch (err) { try { fallbackCopy(text); } catch (e2) { /* guarded */ } }
    AP.Audio.blip(text ? 'ok' : 'warn');
  }
  function applyNaming() {
    const res = AP.Mission.namePlane(G, G.namingIdx || 0);
    G.namingOpen = false; if (res.ok) { G.namingAt = G.clock; AP.Audio.blip('ring', 4); }
  }
  function doPrestige() {
    const res = AP.Mission.prestige(G);
    if (res.ok) { G.prestigeConfirm = false; G.prestigeAt = G.clock; AP.Audio.blip('ring', 5); }
    else { G.prestigeConfirm = false; AP.Audio.blip('warn'); }
  }
  function debriefActivate(i) {
    const r = G.report; if (!r || !r.next) return;
    const ci = r.next[i]; if (ci === undefined) return;
    if (G.profile && AP.Mission.unlocked(G.profile, ci)) startContract(ci);
    else { G.profile.selected = ci; gotoTitle(); }
  }
  G.onAction = function (id) {
    AP.Audio.onKey();
    if (G.state === 'debrief' && G.epilogueOpen) { G.epilogueOpen = false; AP.Audio.blip('ring'); return; }
    if (id === 'fly') { AP.Audio.blip('click'); startSelected(); }
    else if (id.indexOf('card:') === 0) selectContract(parseInt(id.slice(5), 10));
    else if (id === 'hangar') { G.state = 'hangar'; AP.Audio.blip('click'); }
    else if (id === 'feats') { G.state = 'feats'; AP.Audio.blip('click'); }
    else if (id === 'league') { G.state = 'league'; AP.Audio.blip('click'); }
    else if (id === 'map') { G.state = 'map'; AP.Audio.blip('click'); }
    else if (id.indexOf('node:') === 0) selectContract(parseInt(id.slice(5), 10));
    else if (id === 'school') { G.state = 'school'; AP.Audio.blip('click'); }
    else if (id === 'letters') { G.state = 'letters'; AP.Audio.blip('click'); }
    else if (id === 'free') { AP.Audio.blip('ok'); AP.Mission.startFree(G); }
    else if (id.indexOf('lesson:') === 0) { AP.Audio.blip('ok'); AP.Mission.startLesson(G, id.slice(7)); }
    else if (id.indexOf('lessonsel:') === 0) { G.profile.schoolSel = parseInt(id.slice(10), 10); AP.Audio.blip('click'); }
    else if (id === 'settings') { G.state = 'settings'; AP.Audio.blip('click'); }
    else if (id === 'logbook') { G.state = 'logbook'; AP.Audio.blip('click'); }
    else if (id.indexOf('livery:') === 0) { const res = AP.Mission.selectLivery(G, id.slice(7)); if (res.ok) { if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('ring'); } else AP.Audio.blip('warn', 1); }
    else if (id === 'dailygo') { const d = G.daily || AP.Mission.dailyFor(AP.Mission.todayStr()); G.profile.selected = d.idx; AP.Audio.blip('click'); if (AP.Mission.unlocked(G.profile, d.idx)) startSelected(); else gotoTitle(); }
    else if (id.indexOf('set:') === 0) {
      const s = G.profile.settings, k = id.slice(4), keys = ['calm', 'standard', 'storm'], scales = D.HUD_SCALES;
      if (k === 'difficulty') s.difficulty = keys[(keys.indexOf(s.difficulty) + 1) % keys.length];
      else if (k === 'hud') { const i = scales.indexOf(s.hudScale); s.hudScale = scales[(Math.max(0, i) + 1) % scales.length]; }
      else if (k === 'flash') s.reduceFlash = !s.reduceFlash;
      else if (k === 'cb') s.colorblind = !s.colorblind;
      else if (k === 'largetext') s.largeText = !s.largeText;
      else if (k === 'invert') s.invertPitch = !s.invertPitch;
      else if (k === 'mute') { toggleSound(); }
      else if (k === 'vol-') { s.volume = Math.round(U.clamp(s.volume - 0.1, 0, 1) * 10) / 10; AP.Audio.setVolume(s.volume); }
      else if (k === 'vol+') { s.volume = Math.round(U.clamp(s.volume + 0.1, 0, 1) * 10) / 10; AP.Audio.setVolume(s.volume); }
      if (!G.noSave) AP.Mission.saveProfile(G.profile);
      AP.Audio.blip('click');
    }
    else if (id === 'back') { gotoTitle(); AP.Audio.blip('click'); }
    else if (id.indexOf('buy:') === 0) buyUpgrade(id.slice(4));
    else if (id === 'fuel-') adjustFuel(-10);
    else if (id === 'fuel+') adjustFuel(10);
    else if (id === 'repair') repairPlane();
    else if (id === 'fuelgrade') { const gs = D.FUEL_GRADES, i = gs.findIndex(g => g.id === (G.profile.fuelGrade || 'avgas')); G.profile.fuelGrade = gs[(Math.max(0, i) + 1) % gs.length].id; if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('click'); }
    else if (id === 'tankering') { G.profile.tankering = !G.profile.tankering; if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('click'); }
    else if (id === 'resume') { if (G.state === 'paused') { G.state = 'flight'; G.photo = false; } }
    else if (id === 'restart') { G.photo = false; startContract(G.contractIdx); }
    else if (id === 'abort') { G.photo = false; gotoTitle(); }
    else if (id === 'tutorial') {
      if (G.mission) { if (G.mission.tut && G.mission.tut.active) AP.Mission.skipTutorial(G); else AP.Mission.startTutorial(G, 0); if (G.state === 'paused') { G.state = 'flight'; G.photo = false; } }
      AP.Audio.blip('ok');
    }
    else if (id.indexOf('next:') === 0) {
      const ci = parseInt(id.slice(5), 10), slot = (G.report && G.report.next ? G.report.next : []).indexOf(ci);
      if (slot >= 0) { G.debriefSel = slot; debriefActivate(slot); }
    }
    else if (id === 'replay:play') { if (G.report) { G.replayPlaying = !G.replayPlaying; if (G.replayPlaying && (G.replayT || 0) >= G.report.time) G.replayT = 0; AP.Audio.blip('click'); } }
    else if (id === 'replay:speed') { const sp = [1, 2, 4], i = sp.indexOf(G.replaySpeed || 1); G.replaySpeed = sp[(i + 1) % sp.length]; AP.Audio.blip('click'); }
    else if (id === 'replay:scrub') { if (G.report) { G.replayT = U.sat(((AP.UI.hx === undefined ? 176 : AP.UI.hx) - 98) / 172) * G.report.time; G.replayPlaying = false; } }
    else if (id === 'copy:summary') copySummary();
    else if (id === 'day:0' || id === 'day:1' || id === 'day:2') { G.profile.flightDay = parseInt(id.slice(4), 10); if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('click'); }
    else if (id === 'map:forecast') { G.mapForecast = !(G.mapForecast !== false); AP.Audio.blip('click'); }
    else if (id === 'sort:open') { if (!G.sortOpen) { AP.Mission.startMailSort(G); AP.Audio.blip('click'); } }
    else if (id.indexOf('sort:pick') === 0) { const r = AP.Mission.pickMailSort(G, parseInt(id.slice(9), 10)); if (r && r.done) { G.sortResultUntil = G.clock + 6; AP.Audio.blip(r.ok ? 'ring' : 'warn', 2); } else AP.Audio.blip(r && r.ok ? 'ok' : 'click'); }
    else if (id === 'sort:skip') { AP.Mission.finishMailSort(G, true); G.sortResultUntil = G.clock + 6; AP.Audio.blip('click'); }
    else if (id === 'naming:ask') { G.namingOpen = true; const cur = D.PLANE_NAMES.findIndex(n => n.reg === G.profile.planeReg); G.namingIdx = cur < 0 ? 0 : cur; AP.Audio.blip('click'); }
    else if (id === 'naming:prev') { G.namingIdx = ((G.namingIdx || 0) + D.PLANE_NAMES.length - 1) % D.PLANE_NAMES.length; AP.Audio.blip('click'); }
    else if (id === 'naming:next') { G.namingIdx = ((G.namingIdx || 0) + 1) % D.PLANE_NAMES.length; AP.Audio.blip('click'); }
    else if (id === 'naming:yes') applyNaming();
    else if (id === 'naming:cancel') { G.namingOpen = false; AP.Audio.blip('click'); }
    else if (id === 'prestige:ask') { if (AP.Mission.canPrestige(G.profile)) { G.prestigeConfirm = true; AP.Audio.blip('click'); } }
    else if (id === 'prestige:yes') doPrestige();
    else if (id === 'prestige:cancel') { G.prestigeConfirm = false; AP.Audio.blip('click'); }
    else if (id === 'board') { gotoTitle(); }
  };
  G.toast = function (kind, arg) {
    if (kind === 'warn') { G.alertPulse = 1.2; G.alertHi = true; AP.Audio.blip('warn', arg); }
    else { AP.Audio.blip(kind, arg); }
  };

  // ---------------- Input ----------------
  const HANDLED = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'KeyG', 'KeyB', 'KeyC', 'KeyM', 'KeyP', 'KeyL', 'KeyN', 'KeyJ', 'KeyY', 'KeyK', 'KeyU', 'KeyH', 'KeyT', 'KeyV', 'KeyR', 'KeyX', 'Enter', 'Escape', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'];
  function logical(e) { return [(e.clientX - G.ox) / G.scale, (e.clientY - G.oy) / G.scale]; }
  function onKeyDown(code, repeat) {
    if (repeat) return;
    AP.Audio.onKey();
    if (G.namingOpen) {
      if (code === 'KeyY' || code === 'Enter') applyNaming();
      else if (code === 'Escape' || code === 'KeyU') { G.namingOpen = false; AP.Audio.blip('click'); }
      else if (code === 'ArrowLeft' || code === 'ArrowUp') { G.namingIdx = ((G.namingIdx || 0) + D.PLANE_NAMES.length - 1) % D.PLANE_NAMES.length; AP.Audio.blip('click'); }
      else if (code === 'ArrowRight' || code === 'ArrowDown') { G.namingIdx = ((G.namingIdx || 0) + 1) % D.PLANE_NAMES.length; AP.Audio.blip('click'); }
      return;
    }
    if (G.sortOpen) {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4') { const r = AP.Mission.pickMailSort(G, parseInt(code.slice(5), 10) - 1); if (r && r.done) { G.sortResultUntil = G.clock + 6; AP.Audio.blip(r.ok ? 'ring' : 'warn', 2); } else AP.Audio.blip(r && r.ok ? 'ok' : 'click'); }
      else if (code === 'Escape') { AP.Mission.finishMailSort(G, true); G.sortResultUntil = G.clock + 6; AP.Audio.blip('click'); }
      return;
    }
    if (G.prestigeConfirm) {
      if (code === 'KeyY') doPrestige();
      else if (code === 'KeyP' || code === 'Escape' || code === 'Enter') { G.prestigeConfirm = false; AP.Audio.blip('click'); }
      return;
    }
    if (code === 'KeyK') {
      // K photographs the aurora in flight / paused (rarity logged to the album, bonus at debrief).
      if ((G.state === 'flight' || G.state === 'paused') && G.flight && G.mission) { const res = AP.Mission.auroraPhoto(G); AP.Audio.blip(res.ok ? 'ring' : 'warn', res.ok ? 3 : undefined); }
      return;
    }
    if (code === 'KeyY') {
      // Y reads back the current Tower ATC clearance (taxi -> takeoff -> approach -> landing) in flight / paused.
      if ((G.state === 'flight' || G.state === 'paused') && G.flight && G.mission && G.mission.atc) { const res = AP.Mission.atcReadback(G); AP.Audio.blip(res.ok ? 'ok' : 'warn'); }
      return;
    }
    if (code === 'KeyL') { toggleLang(); return; }
    if (code === 'KeyN') {
      // In flight / paused N tunes the next VOR beacon; in menus it remains the sound on/off toggle.
      if (G.state === 'flight' || G.state === 'paused') cycleNav(); else toggleSound();
      return;
    }
    if (code === 'KeyJ') {
      // J toggles carb heat in flight / paused (warms the engine, prevents cold-running power loss and low oil pressure).
      if ((G.state === 'flight' || G.state === 'paused') && G.flight && !G.flight.crashed) { AP.Flight.toggleCarbHeat(G.flight); AP.Audio.blip('click'); }
      return;
    }
    if (code === 'KeyO') {
      if (G.state === 'settings') gotoTitle();
      else if (['title', 'map', 'school', 'letters', 'hangar', 'feats'].indexOf(G.state) >= 0) { G.state = 'settings'; AP.Audio.blip('click'); }
      return;
    }
    if (code === 'Escape') { onEscape(); return; }
    switch (G.state) {
      case 'title':
        if (code === 'ArrowUp') selectContract(G.profile.selected - 1);
        else if (code === 'ArrowDown') selectContract(G.profile.selected + 1);
        else if (code === 'Enter') startSelected();
        else if (code === 'KeyH') G.onAction('hangar');
        else if (code === 'KeyG') G.onAction('league');
        else if (code === 'KeyP') { if (AP.Mission.canPrestige(G.profile)) { G.prestigeConfirm = true; AP.Audio.blip('click'); } }
        else if (code === 'KeyU') G.onAction('naming:ask');
        else if (code === 'KeyS') G.onAction('sort:open');
        else if (code === 'ArrowLeft' || code === 'ArrowRight') { G.profile.flightDay = ((G.profile.flightDay || 0) + (code === 'ArrowRight' ? 1 : 2)) % 3; if (!G.noSave) AP.Mission.saveProfile(G.profile); AP.Audio.blip('click'); }
        else if (code === 'KeyT') G.onAction('feats');
        else if (code === 'KeyM') G.onAction('map');
        else if (code === 'KeyF') G.onAction('school');
        else if (code === 'KeyB') G.onAction('logbook');
        break;
      case 'hangar':
        if (code === 'KeyH') gotoTitle(); else if (code === 'ArrowLeft') adjustFuel(-10); else if (code === 'ArrowRight') adjustFuel(10);
        break;
      case 'feats':
        if (code === 'KeyT') gotoTitle();
        break;
      case 'school': {
        const nL = D.LESSONS.length, ssel = G.profile.schoolSel || 0;
        if (code === 'KeyF') gotoTitle();
        else if (code === 'ArrowUp') { G.profile.schoolSel = (ssel + nL - 1) % nL; AP.Audio.blip('click'); }
        else if (code === 'ArrowDown') { G.profile.schoolSel = (ssel + 1) % nL; AP.Audio.blip('click'); }
        else if (code === 'Enter') { AP.Audio.blip('ok'); AP.Mission.startLesson(G, D.LESSONS[ssel].id); }
        break;
      }
      case 'letters':
        if (code === 'KeyB') gotoTitle();
        break;
      case 'logbook':
        if (code === 'KeyB') gotoTitle();
        else if (code === 'KeyP') { if (AP.Mission.canPrestige(G.profile)) { G.prestigeConfirm = true; AP.Audio.blip('click'); } }
        break;
      case 'league':
        if (code === 'KeyG') gotoTitle();
        break;
      case 'map':
        if (code === 'KeyM') gotoTitle();
        else if (code === 'KeyF') G.onAction('map:forecast');
        else if (code === 'ArrowUp') selectContract(G.profile.selected - 3);
        else if (code === 'ArrowDown') selectContract(G.profile.selected + 3);
        else if (code === 'ArrowLeft') selectContract(G.profile.selected - 1);
        else if (code === 'ArrowRight') selectContract(G.profile.selected + 1);
        else if (code === 'Enter') startSelected();
        break;
      case 'flight':
        if (code === 'KeyP') { G.state = 'paused'; G.photo = true; AP.Audio.blip('click'); } // P = photo pause: HUD hidden, free camera
        else if (code === 'KeyC') { G.viewMode = G.viewMode === 'chase' ? 'cockpit' : G.viewMode === 'cockpit' ? 'orbit' : 'chase'; AP.Audio.blip('click'); }
        else if (code === 'KeyF') AP.Flight.toggleFlaps(G.flight);
        else if (code === 'KeyG') AP.Flight.toggleGear(G.flight);
        else if (code === 'KeyM') G.bigMap = !G.bigMap;
        else if (code === 'KeyT') {
          // T skips the active guided tutorial prompt, or replays it from step 1 once finished / idle.
          if (G.mission) { if (G.mission.tut && G.mission.tut.active) { AP.Mission.skipTutorial(G); AP.Audio.blip('click'); } else { AP.Mission.startTutorial(G, 0); AP.Audio.blip('ok'); } }
        }
        else if (code === 'KeyR') { if (G.mission && G.mission.free) { AP.Mission.toggleFreeRival(G); AP.Audio.blip('click'); } }
        else if (code === 'KeyV') { if (AP.Mission.divert(G)) AP.Audio.blip('warn'); }
        // Space in the air queues a mail drop; on the ground it is only the held takeoff assist (never a drop)
        else if (code === 'Space') { if (G.flight && !G.flight.onGround && !G.flight.crashed) G.dropRequested = true; }
        break;
      case 'paused':
        if (code === 'KeyP') { G.state = 'flight'; G.photo = false; AP.Audio.blip('click'); }
        else if (code === 'KeyC') { G.viewMode = G.viewMode === 'chase' ? 'cockpit' : G.viewMode === 'cockpit' ? 'orbit' : 'chase'; G.cam = null; AP.Audio.blip('click'); }
        else if (code === 'KeyT') G.onAction('tutorial'); // pause/help: replay or skip the tutorial and resume
        else if (code === 'KeyR') startContract(G.contractIdx);
        else if (code === 'KeyX') gotoTitle();
        break;
      case 'debrief':
        if (G.epilogueOpen) { if (code === 'Enter' || code === 'Space' || code === 'KeyB' || code === 'Escape') { G.epilogueOpen = false; AP.Audio.blip('ring'); } return; }
        if (code === 'Space') { if (G.report) { G.replayPlaying = !G.replayPlaying; if (G.replayPlaying && (G.replayT || 0) >= G.report.time) G.replayT = 0; AP.Audio.blip('click'); } }
        else if (code === 'ArrowLeft') G.debriefSel = (G.debriefSel + 2) % 3;
        else if (code === 'ArrowRight') G.debriefSel = (G.debriefSel + 1) % 3;
        else if (code === 'Enter') debriefActivate(G.debriefSel);
        else if (code === 'Digit1') debriefActivate(0); else if (code === 'Digit2') debriefActivate(1); else if (code === 'Digit3') debriefActivate(2);
        else if (code === 'KeyB') gotoTitle();
        break;
    }
  }
  function onEscape() {
    if (G.state === 'debrief' && G.epilogueOpen) { G.epilogueOpen = false; AP.Audio.blip('ring'); return; }
    if (G.state === 'flight') { G.state = 'paused'; G.photo = false; }
    else if (G.state === 'paused') { G.state = 'flight'; G.photo = false; }
    else if (G.state === 'hangar' || G.state === 'feats' || G.state === 'map' || G.state === 'school' || G.state === 'letters' || G.state === 'settings' || G.state === 'logbook' || G.state === 'league' || G.state === 'debrief') gotoTitle();
  }
  function bindInput() {
    window.addEventListener('keydown', e => {
      if (HANDLED.indexOf(e.code) >= 0) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0 || G.state === 'title' || G.state === 'paused' || G.state === 'debrief') e.preventDefault(); }
      K[e.code] = true; onKeyDown(e.code, e.repeat);
    });
    window.addEventListener('keyup', e => { K[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in K) K[k] = false; });
    hudc.addEventListener('pointermove', e => {
      const q = logical(e); AP.UI.hx = q[0]; AP.UI.hy = q[1]; G.mouse = { x: q[0], y: q[1] };
      if (G.drag) {
        const dx = q[0] - G.drag.lx, dy = q[1] - G.drag.ly; G.drag.lx = q[0]; G.drag.ly = q[1];
        if (Math.hypot(q[0] - G.drag.sx, q[1] - G.drag.sy) > 5) G.drag.moved = true;
        if (G.state === 'flight') {
          G.lookYaw = U.clamp(G.lookYaw + dx * 0.0048, -1.35, 1.35);
          G.lookPitch = U.clamp(G.lookPitch - dy * 0.0034, -0.32, 0.55);
          G.lookHoldT = G.clock;
        } else if (G.drag.scrub && G.state === 'debrief' && G.report) { G.replayT = U.sat((q[0] - 98) / 172) * G.report.time; G.replayPlaying = false; }
      }
    });
    hudc.addEventListener('pointerdown', e => {
      AP.Audio.onKey(); if (hudc.setPointerCapture) { try { hudc.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      const q = logical(e); AP.UI.hx = q[0]; AP.UI.hy = q[1]; G.mouse = { x: q[0], y: q[1] };
      if (G.state === 'flight') { G.drag = { sx: q[0], sy: q[1], lx: q[0], ly: q[1], moved: false }; }
      else {
        G.drag = { sx: q[0], sy: q[1], lx: q[0], ly: q[1], moved: false, click: true };
        if (G.state === 'debrief' && G.report && q[0] >= 92 && q[0] <= 276 && q[1] >= 312 && q[1] <= 344) { G.drag.scrub = true; G.replayT = U.sat((q[0] - 98) / 172) * G.report.time; G.replayPlaying = false; }
      }
    });
    hudc.addEventListener('pointerup', e => {
      const q = logical(e); AP.UI.hx = q[0]; AP.UI.hy = q[1];
      const d = G.drag; G.drag = null;
      if (!d) return;
      if (G.state === 'flight') { if (d.moved) G.lookHoldT = G.clock; return; }
      if (d.scrub) return;
      if (Math.hypot(q[0] - d.sx, q[1] - d.sy) < 8) {
        const reg = AP.UI.press(q[0], q[1]);
        if (reg && !reg.disabled) G.onAction(reg.id);
      }
    });
    hudc.addEventListener('pointercancel', () => { G.drag = null; });
    hudc.addEventListener('contextmenu', e => e.preventDefault());
  }
  // Translate held keys into control axes (pure, so headless tests can exercise the real mapping).
  // Arcade-friendly scheme: Up/W pitches up AND opens the throttle, Down/S pitches down AND eases the throttle,
  // and holding Space on the ground before liftoff is a takeoff assist (throttle up + pitch up). Shift/Ctrl
  // still work as throttle-only keys, Q/E stay rudder, and left/right (incl. A/D) roll in the air or steer on the ground.
  AP.applyControls = function (c, K, f) {
    const up = !!(K.ArrowUp || K.KeyW), down = !!(K.ArrowDown || K.KeyS);
    const assist = !!K.Space && !!f && f.onGround && !f.landed;
    c.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    c.roll = ((K.ArrowRight || K.KeyD) ? 1 : 0) - ((K.ArrowLeft || K.KeyA) ? 1 : 0);
    c.yaw = (K.KeyE ? 1 : 0) - (K.KeyQ ? 1 : 0);
    c.throttle = ((K.ShiftLeft || K.ShiftRight || up || assist) ? 1 : 0) - ((K.ControlLeft || K.ControlRight || down) ? 1 : 0);
    if (assist) { c.throttle = 1; c.pitch = 1; }
    c.brake = !!K.KeyB;
  };
  function readCtl() {
    AP.applyControls(G.ctl, K, G.flight);
    // accessibility: optional inverted pitch once airborne (ground takeoff roll keeps Up/W = rotate & throttle)
    if (G.profile.settings && G.profile.settings.invertPitch && G.flight && !G.flight.onGround) G.ctl.pitch = -G.ctl.pitch;
  }

  // ---------------- Cameras ----------------
  function camTitle() {
    const f = G.flight, b = M.basis(f.yaw, 0, 0), t = G.time;
    // closer, lower hero framing: the twin-prop fills more of the open left half without touching the route board
    const ox = -8.8 + Math.sin(t * 0.2) * 0.4, oy = 4.7 + Math.sin(t * 0.16 + 1) * 0.12, oz = 21.2;
    const tx = 11.2, ty = 2.1, tz = -12.5;
    const eye = [f.x + b.R[0] * ox + b.U[0] * oy - b.F[0] * oz, f.y + b.U[1] * oy, f.z + b.R[2] * ox + b.U[2] * oy - b.F[2] * oz];
    const tgt = [f.x + b.R[0] * tx + b.U[0] * ty - b.F[0] * tz, f.y + b.U[1] * ty, f.z + b.R[2] * tx + b.U[2] * ty - b.F[2] * tz];
    return AP.Camera.make(eye, tgt, [0, 1, 0], 50, G.aspect, 0, 0.6, 46000);
  }
  function camChase(f, dt) {
    const t = G.time;
    if (!G.camRig) G.camRig = { yaw: f.yaw, x: 0, y: 0, z: 0, fov: 61, init: false };
    const rig = G.camRig;
    const k = rig.init ? U.expK(4.2, dt) : 1;
    rig.yaw = U.lerpAngle(rig.yaw, f.yaw, k);
    const ly = rig.yaw + G.lookYaw, lp = G.lookPitch;
    // closer chase framing (plane reads large on screen); staged scenes get a tighter, lower hero camera
    const landShot = G.shotStaged && G.stageKind === 'landing';
    const flightShot = G.shotStaged && G.stageKind === 'flight';
    const dist = (landShot ? 15.0 : flightShot ? 13.6 : 17.4) + U.clamp(f.speed - 45, 0, 35) * (landShot ? 0.03 : flightShot ? 0.035 : 0.05);
    const camH = landShot ? 3.0 : flightShot ? 3.35 : 4.4;
    const ex = f.x - Math.sin(ly) * dist * Math.cos(lp * 0.7), ez = f.z + Math.cos(ly) * dist * Math.cos(lp * 0.7), ey = f.y + camH + lp * 13 + dist * Math.sin(lp * 0.7);
    const kp = rig.init ? U.expK(7.5, dt) : 1;
    rig.x = U.lerp(rig.x, ex, kp); rig.y = U.lerp(rig.y, ey, kp); rig.z = U.lerp(rig.z, ez, kp);
    rig.fov = U.lerp(rig.fov, (landShot ? 56 : flightShot ? 58 : 60) + U.clamp((f.speed - 55) * 0.25, -5, 9), rig.init ? U.expK(2, dt) : 1);
    rig.init = true;
    const sh = (f.shake || 0) * 0.4;
    const sx = (U.noise2(t * 23.1, 3.7) - 0.5) * 2 * sh, sy = (U.noise2(t * 19.3, 9.1) - 0.5) * 2 * sh;
    const fx = Math.sin(rig.yaw), fz = -Math.cos(rig.yaw), rx = Math.cos(rig.yaw), rz = Math.sin(rig.yaw);
    const eye = [rig.x + rx * sx + Math.sin(t * 0.55) * 0.12, rig.y + sy + Math.sin(t * 0.42 + 1) * 0.1, rig.z + rz * sx];
    const ahead = 13 + f.speed * 0.11;
    const tgtY = landShot ? 1.35 : flightShot ? 0.85 : 1.8;
    const tgt = [f.x + fx * ahead, f.y + tgtY + Math.sin(f.pitch) * 2.5 + (f.onGround ? 0.9 : 0), f.z + fz * ahead];
    return AP.Camera.make(eye, tgt, [0, 1, 0], rig.fov, G.aspect, f.roll * 0.1);
  }
  function camCockpit(f) {
    // pilot's eye just above the glareshield: the nose deck fills the lower centre while the aurora, gate and
    // coastline stay framed by the windshield; the HUD paints the canopy pillars and prop-blur arcs on top
    const t = G.time, b = M.basis(f.yaw + G.lookYaw * 0.8, f.pitch - 0.05 + G.lookPitch * 0.8, f.roll);
    const eye = [f.x + b.U[0] * 1.66 + b.F[0] * 2.3, f.y + b.U[1] * 1.66 + b.F[1] * 2.3, f.z + b.U[2] * 1.66 + b.F[2] * 2.3];
    const sh = (f.shake || 0) * 0.05, sy = (U.noise2(t * 22, 1) - 0.5) * sh * 2, sxp = (U.noise2(t * 18, 4) - 0.5) * sh * 2;
    const dir = U.vnorm([b.F[0] + b.R[0] * sxp, b.F[1] + sy, b.F[2] + b.R[2] * sxp]);
    return AP.Camera.make(eye, [eye[0] + dir[0] * 200, eye[1] + dir[1] * 200, eye[2] + dir[2] * 200], [0, 1, 0], 70, G.aspect, f.roll + sxp * 0.6, 0.25, 46000);
  }
  function camOrbit(f) {
    const t = G.time, a = t * 0.22 + 0.7, rad = 27 + 3 * Math.sin(t * 0.13);
    const eye = [f.x + Math.sin(a) * rad, f.y + 6.2 + 2 * Math.sin(t * 0.17), f.z + Math.cos(a) * rad];
    return AP.Camera.make(eye, [f.x, f.y + 0.8, f.z], [0, 1, 0], 50, G.aspect, 0, 0.6, 46000);
  }
  function camDebriefBg() {
    // brighter backdrop: over the sea north of Havenport toward Gull Rock, Kestrel and the aurora
    const t = G.time, eye = [1430 + Math.sin(t * 0.05) * 28, 178 + Math.sin(t * 0.07) * 6, 1620], tgt = [1880, 250, -2600];
    return AP.Camera.make(eye, tgt, [0, 1, 0], 52, G.aspect, 0, 1, 46000);
  }
  function updateCamera(dt) {
    const st = G.state;
    if (st === 'title' || st === 'hangar' || st === 'feats' || st === 'map' || st === 'school' || st === 'letters' || st === 'settings' || st === 'logbook' || st === 'league') G.cam = camTitle();
    else if (st === 'debrief') G.cam = camDebriefBg();
    else if (st === 'paused') {
      const pf = G.flight;
      if (G.photo) { if (G.viewMode === 'orbit') G.cam = camOrbit(pf); else if (G.viewMode === 'cockpit') G.cam = camCockpit(pf); else G.cam = G.cam || camChase(pf, 0.016); }
      else if (!G.cam) G.cam = camChase(pf, 0);
    }
    else {
      const f = G.flight;
      if (G.viewMode === 'cockpit') G.cam = camCockpit(f);
      else if (G.viewMode === 'orbit') G.cam = camOrbit(f);
      else G.cam = camChase(f, dt);
    }
  }

  // ---------------- Scene assembly ----------------
  function planeVisual(f, rpm, titleLike) {
    const pl = {
      x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, roll: f.roll, throttle: f.throttle, rpm: rpm,
      propAngle: f.propAngle || 0, gear: f.gear, flaps: f.flaps, rollIn: f.rollIn || 0, pitchIn: f.pitchIn || 0, yawIn: f.yawIn || 0,
      landingLight: f.landingLight !== false, crashed: f.crashed, trails: f.trails, title: !!titleLike,
      onGround: !!f.onGround, groundSpeed: f.groundSpeed || 0, burst: f.burstT || 0
    };
    return pl;
  }
  // Ground crew & taxi operations: marshallers with wands, follow-me truck lights, taxi guidance arrows and A+ chocks/ribbon party.
  function groundOpsFor(st, g, scene) {
    const ops = { crews: [], trucks: [], arrows: [], ceremony: null };
    const addAirport = (ap, isArrival) => {
      if (!ap) return null;
      const u = isArrival ? 26 : -ap.len * 0.16, off = ap.wid * 0.5 + (isArrival ? 5 : 8), scA = isArrival ? 0.6 : 0.45;
      const bx = (isArrival ? ap.thrX : ap.x) + ap.dirx * u + ap.rx * off, bz = (isArrival ? ap.thrZ : ap.z) + ap.dirz * u + ap.rz * off;
      ops.crews.push({ x: bx, z: bz, y: ap.elev, phase: isArrival ? 0.9 : 0.3, sc: scA });
      const tx = isArrival ? ap.thrX + ap.dirx * 34 + ap.rx * (ap.wid * 0.5 + 25) : ap.x - ap.dirx * (ap.len * 0.28) + ap.rx * (ap.wid * 0.5 + 19);
      const tz = isArrival ? ap.thrZ + ap.dirz * 34 + ap.rz * (ap.wid * 0.5 + 25) : ap.z - ap.dirz * (ap.len * 0.28) + ap.rz * (ap.wid * 0.5 + 19);
      ops.trucks.push({ x: tx, z: tz, y: ap.elev, dirx: ap.dirx, dirz: ap.dirz, phase: isArrival ? 0.5 : 0.1, sc: scA * 0.9 });
      for (let k = 0; k < 8; k++) {
        const au = isArrival ? -74 + k * 14 : -ap.len * 0.46 + k * ap.len * 0.13, av = isArrival ? ap.wid * 0.5 + 11 : ap.wid * 0.5 + 12;
        ops.arrows.push({ x: (isArrival ? ap.thrX : ap.x) + ap.dirx * au + ap.rx * av, z: (isArrival ? ap.thrZ : ap.z) + ap.dirz * au + ap.rz * av, ang: Math.atan2(ap.dirx, -ap.dirz), ph: k, sc: scA * 0.95 });
      }
      if (isArrival) ops.ceremony = { x: bx + ap.rx * 9, z: bz + ap.rz * 9, y: ap.elev, ang: Math.atan2(ap.dirx, -ap.dirz), sc: 0.6 };
      return { id: ap.id };
    };
    if (st === 'title' || st === 'hangar' || st === 'feats' || st === 'map' || st === 'school' || st === 'letters' || st === 'settings' || st === 'logbook' || st === 'league') {
      const f0 = g.flight;
      if (f0) {
        const fx = Math.sin(f0.yaw), fz = -Math.cos(f0.yaw), rx0 = Math.cos(f0.yaw), rz0 = Math.sin(f0.yaw), at = (du, dv) => ({ x: f0.x + fx * du + rx0 * dv, z: f0.z + fz * du + rz0 * dv });
        const mp = at(11, -3), tp = at(26, -10);
        ops.crews.push({ x: mp.x, z: mp.z, y: AP.Terrain.groundAt(mp.x, mp.z), phase: 0.35, sc: 0.13 });
        ops.trucks.push({ x: tp.x, z: tp.z, y: AP.Terrain.groundAt(tp.x, tp.z), dirx: fx, dirz: fz, phase: 0.2, sc: 0.14 });
        for (let k = 0; k < 6; k++) { const q = at(14 + k * 5.5, -5 + k * 1.7); ops.arrows.push({ x: q.x, z: q.z, ang: Math.atan2(fx, -fz), ph: k + 1.4, sc: 0.15 }); }
      } else addAirport(AP.Mission.apById('haven'), false);
    }
    else if ((st === 'flight' || st === 'paused') && g.contract) {
      const dep = AP.Mission.apById(g.contract.from), arr = g.mission && g.mission.destAp ? g.mission.destAp : AP.Mission.apById(g.contract.to);
      addAirport(dep, false);
      const arrOut = addAirport(arr, true);
      const stagedLanding = g.shotStaged && g.stageKind === 'landing';
      const liveCeremony = g.ceremony && arrOut && g.ceremony.apId === arr.id && !g.mission.staged;
      if (!stagedLanding && !liveCeremony) ops.ceremony = null;
    }
    return ops;
  }
  function buildScene(dt) {
    const st = G.state, f = G.flight;
    const scene = { time: G.time, dt, cam: G.cam, viewMode: st === 'flight' || st === 'paused' ? G.viewMode : 'chase', plane: null, weather: { storm: null, precip: 'none', amount: 0 }, rings: [], dropZone: null, dropPod: null, destApId: null, surge: 0, thermals: D.THERMALS || [], skyEvent: null, livery: G.profile && G.profile.livery ? G.profile.livery : 'classic_red' };
    // aurora surge level drives sky/sea/curtain brightness; menus and the recorder use a bright fixed backdrop
    scene.dawn = 0;
    // date-driven season: deep winter / midwinter thaw / spring light (snow, ice floes, aurora gain, town lanterns)
    const seasDate = (G.daily && G.daily.date) || AP.Mission.todayStr();
    scene.seasonCfg = AP.Mission.seasonFor(seasDate); scene.season = scene.seasonCfg.id;
    if (st !== 'debrief') scene.groundOps = groundOpsFor(st, G, scene);
    // timed night sky event (corona / moonbow / meteor shower / satellite train) for the live flight view & staged flight
    if ((st === 'flight' || st === 'paused') && G.mission && G.contract && !(G.shotStaged && G.stageKind === 'landing')) {
      const ske = AP.Mission.skyEventAt ? AP.Mission.skyEventAt(G.mission.time, G.contractIdx, G.contract.par) : null;
      scene.skyEvent = ske ? ske.def.id : null;
    }
    // dynamic time-of-night: dusk -> deep night -> pre-dawn rim as the sortie progresses (title/staged flight stay peak night)
    let todP = 0.5, todDusk = 0, todPre = 0;
    if (st === 'flight' || st === 'paused') {
      if (G.shotStaged) { if (G.stageKind === 'landing') { todP = 0.94; todPre = 0.62; } }
      else if (G.mission && G.contract && G.contract.par) { todP = U.sat(G.mission.time / G.contract.par); todDusk = 1 - U.smooth(0, 0.26, todP); todPre = U.smooth(0.72, 1.0, todP) * 0.9; }
    }
    scene.todP = todP; scene.todDusk = todDusk; scene.todPre = todPre;
    if (st === 'debrief') scene.surge = 0.92;
    else if (st === 'title' || st === 'hangar' || st === 'feats' || st === 'map' || st === 'school' || st === 'letters' || st === 'settings' || st === 'logbook' || st === 'league') scene.surge = G.mission ? 1.0 : 0.5;
    else if (G.mission) { scene.surge = AP.Mission.surgeAt(G.mission.time, G.contractIdx).lvl; scene.dawn = G.contract && G.contract.dawn ? 1 : 0; }
    if (G.profile && G.profile.settings) { if (G.profile.settings.reduceFlash) scene.flashScale = 0.3; if (G.profile.settings.colorblind) scene.cb = true; }
    if (st === 'debrief' && G.report && G.report.finale) {
      scene.celebration = { finale: true };
      const cam = G.cam;
      if (cam && cam.fwd) {
        const tanV = Math.tan(U.rad(cam.fov) * 0.5), tanH = tanV * cam.aspect;
        const rayAt = (sx, sy, dist) => {
          const nx = (sx - 640) / 640, ny = (360 - sy) / 360;
          const dx = cam.fwd[0] + cam.right[0] * nx * tanH + cam.up[0] * ny * tanV, dy = cam.fwd[1] + cam.right[1] * nx * tanH + cam.up[1] * ny * tanV, dz = cam.fwd[2] + cam.right[2] * nx * tanH + cam.up[2] * ny * tanV, L = Math.hypot(dx, dy, dz) || 1;
          return { x: cam.eye[0] + dx / L * dist, y: cam.eye[1] + dy / L * dist, z: cam.eye[2] + dz / L * dist };
        };
        scene.festival = true;
        scene.festSites = [[130, 112, 1.05, 1.0, 0.82, 0.38, 1.85, 1.45], [330, 96, 1.42, 0.42, 1.0, 0.88, 1.65, 1.40], [540, 116, 1.78, 1.0, 0.5, 0.72, 1.95, 1.55], [660, 90, 1.22, 0.78, 0.54, 1.0, 1.75, 1.42], [940, 108, 1.62, 1.0, 0.84, 0.4, 1.9, 1.50], [1120, 98, 1.34, 0.44, 1.0, 0.88, 1.6, 1.38], [640, 628, 1.5, 1.0, 0.78, 0.36, 1.8, 1.45]].map(a => {
          const w = rayAt(a[0], a[1], 1300);
          return [w.x, w.z, 0, a[2], a[3], a[4], a[5], undefined, undefined, a[6], w.y - 110, a[7]];
        });
      }
    }
    if (st === 'debrief' || !f) return scene;
    if (st === 'title' || st === 'hangar' || st === 'feats' || st === 'map' || st === 'school' || st === 'letters' || st === 'settings' || st === 'logbook' || st === 'league') {
      f.propAngle = (f.propAngle || 0) + dt * (8 + (0.5 + 0.08 * Math.sin(G.time * 0.8)) * 80);
      scene.plane = planeVisual(f, 0.5 + 0.08 * Math.sin(G.time * 0.8), true);
      scene.plane.trails = null;
      if (G.shotStaged && G.stageKind === 'title' && G.cam) {
        // staged cover: festival bursts, VESPER ghost and a harbour searchlight framed in the open sky beside the board
        const cam = G.cam, tanV = Math.tan(U.rad(cam.fov) * 0.5), tanH = tanV * cam.aspect;
        const rayAt = (sx, sy, dist) => {
          const nx = (sx - 640) / 640, ny = (360 - sy) / 360;
          const dx = cam.fwd[0] + cam.right[0] * nx * tanH + cam.up[0] * ny * tanV, dy = cam.fwd[1] + cam.right[1] * nx * tanH + cam.up[1] * ny * tanV, dz = cam.fwd[2] + cam.right[2] * nx * tanH + cam.up[2] * ny * tanV, L = Math.hypot(dx, dy, dz) || 1;
          return { x: cam.eye[0] + dx / L * dist, y: cam.eye[1] + dy / L * dist, z: cam.eye[2] + dz / L * dist };
        };
        scene.festival = true;
        scene.festSites = [[582, 222, 430, 1.30, 1.0, 0.78, 0.35, 0.32, 0.16], [708, 266, 430, 1.55, 0.78, 0.52, 1.0, 0.32, 0.16], [176, 372, 460, 1.75, 0.35, 1.0, 0.86, 0.34, 0.17], [452, 352, 500, 1.36, 1.0, 0.46, 0.62, 0.34, 0.17]].map(a => {
          const w = rayAt(a[0], a[1], a[2]);
          return [w.x, w.z, 0, a[3], a[4], a[5], a[6], undefined, undefined, a[7], w.y - 98, a[8]];
        });
        const vp = rayAt(674, 340, 125), cyaw = Math.atan2(cam.fwd[0], -cam.fwd[2]);
        scene.rival = { x: vp.x, y: vp.y, z: vp.z, yaw: cyaw - 0.8, pitch: 0.04, roll: 0 };
        const ep = rayAt(614, 424, 220), hx = cam.fwd[0] * 0.12 - cam.right[0] * 0.99, hz = cam.fwd[2] * 0.12 - cam.right[2] * 0.99, hl = Math.hypot(hx, hz) || 1;
        scene.harbourBeams = [{ x: ep.x, y: ep.y, z: ep.z, ang: Math.atan2(-hx / hl, -hz / hl), tilt: 0.96 }];
      }
      return scene;
    }
    const M_ = G.mission, rpmV = st === 'paused' ? 0.3 : (f.onGround && !f.landed && f.throttle < 0.05 ? 0.18 : 0.25 + f.throttle * 0.75);
    f.propAngle = (f.propAngle || 0) + dt * (6 + rpmV * 100) * (st === 'paused' ? 0.2 : (G.shotStaged ? 0.45 : 1));
    const pl = planeVisual(f, rpmV, false);
    if (G.viewMode === 'cockpit' && st !== 'paused') { pl.pitchIn = G.ctl.pitch; pl.rollIn = G.ctl.roll; pl.yawIn = G.ctl.yaw; }
    scene.plane = pl;
    scene.destApId = M_.destAp ? M_.destAp.id : null;
    const it = M_.items[M_.idx];
    if (!f.crashed && it) {
      for (let i = M_.idx; i < M_.items.length; i++) {
        const q = M_.items[i];
        if (q.type === 'ring') { scene.rings.push({ x: q.x, y: q.y, z: q.z, nx: q.nx, nz: q.nz, r: q.r, active: i === M_.idx }); if (i > M_.idx) break; }
        else break;
      }
      if (it.type === 'drop' && M_.phase === 'route') scene.dropZone = { x: it.x, z: it.z, gy: it.gy, r: it.r };
      if (M_.dropPod) scene.dropPod = M_.dropPod;
    }
    const stSrc = M_.effStorm || M_.storm;
    const storm = stSrc ? { x: stSrc.x, z: stSrc.z, r: stSrc.r, intensity: stSrc.intensity } : null;
    scene.weather.storm = storm;
    if (G.shotStaged && G.fxOverride) { scene.weather.precip = G.fxOverride.precip; scene.weather.amount = G.fxOverride.amount; }
    else if (!f.landed && f.inStorm > 0.12) { scene.weather.precip = 'rain'; scene.weather.amount = U.clamp(f.inStorm * 1.15, 0, 1); }
    // Aurora Festival: harbour fireworks light up while the surge peaks (flight/paused; staged landing stays clean)
    if ((st === 'flight' || st === 'paused') && scene.surge > 0.55 && !(G.shotStaged && G.stageKind === 'landing')) scene.festival = true;
    // rival ghost plane (VESPER) and active emergency-event visuals
    if (M_.rival) { const rp = M_.rivalOverride || M_.rival.pos; if (rp) scene.rival = { x: rp.x, y: rp.y, z: rp.z, yaw: rp.yaw || 0, pitch: rp.pitch || 0.02, roll: 0 }; }
    if (M_.emg) {
      if (M_.emg.type === 'sputter') scene.emg = { type: 'sputter', level: 1 };
      else if (M_.emg.type === 'birds') scene.flock = { x: M_.emg.x, y: M_.emg.y, z: M_.emg.z, dx: M_.emg.vx, dz: M_.emg.vz };
      else if (M_.emg.type === 'whiteout') scene.whiteout = (M_.emg.lvl || 0) * (G.profile.settings && G.profile.settings.reduceFlash ? 0.45 : 1);
    }
    // personal-best ghost: replay the stored teal path for this contract at its record pace
    const pbRec = G.profile && G.profile.pb && G.contract ? G.profile.pb[G.contract.id] : null;
    if (pbRec && pbRec.samples && pbRec.samples.length > 1 && st === 'flight' && !M_.staged && M_.time <= pbRec.time + 2) {
      const sm = pbRec.samples, tt = M_.time; let i = 1; while (i < sm.length - 1 && sm[i][0] < tt) i++;
      const a = sm[i - 1], b = sm[i], k = U.clamp((tt - a[0]) / Math.max(0.01, b[0] - a[0]), 0, 1);
      scene.pbGhost = { x: U.lerp(a[1], b[1], k), y: U.lerp(a[2], b[2], k) / 3.28084, z: U.lerp(a[3], b[3], k), yaw: Math.atan2(b[1] - a[1], -(b[3] - a[3])) };
    }
    return scene;
  }

  // ---------------- Staged screenshot scenes ----------------
  function stageShot(kind) {
    G.shotStaged = true; G.fxOverride = null; G.stageKind = kind;
    if (G.profile && (kind === 'title' || kind === 'flight' || kind === 'landing' || kind === 'cockpit')) { G.profile.livery = 'festival_gold'; if (G.profile.feats.indexOf('festival_ring') < 0) G.profile.feats.push('festival_ring'); G.profile.auroraAlbum = [{ rarity: 'rare', kp: 5, surge: 62, cid: 0, t: 120 }, { rarity: 'epic', kp: 7, surge: 88, cid: 1, t: 180 }, { rarity: 'legend', kp: 9, surge: 100, cid: 2, t: 210 }]; G.profile.planeName = AP.D(D.PLANE_NAMES[0].name); G.profile.planeReg = D.PLANE_NAMES[0].reg; G.profile.namingDone = true; G.profile.flightDay = 0; }
    if (kind === 'title') {
      AP.Mission.stageTitle(G); G.state = 'title'; G.profile.selected = 0;
      G.camRig = null; updateCamera(0);
    } else if (kind === 'flight') {
      AP.Mission.stageFlight(G); G.state = 'flight'; G.viewMode = 'chase'; G.camRig = null; G.lookYaw = 0.0; G.lookPitch = 0; G.shotStaged = true;
      updateCamera(0.016); updateCamera(0.016);
    } else if (kind === 'map') {
      // bonus preview (?shot=map): campaign chart with a partly completed profile
      AP.Mission.stageTitle(G); G.state = 'map'; G.profile.unlocked = 11; G.profile.done = ['first-light', 'lowmoor-drop', 'keepers-relief', 'aurora-circuit', 'skarn-precision']; G.profile.selected = 5; G.profile.money = 1240; G.profile.feats = ['first_light', 'greased', 'gate_runner', 'vesper'];
    } else if (kind === 'settings') {
      AP.Mission.stageTitle(G); G.state = 'settings';
    } else if (kind === 'league') {
      AP.Mission.stageTitle(G); G.state = 'league';
    } else if (kind === 'logbook') {
      AP.Mission.stageTitle(G); G.state = 'logbook';
      Object.assign(G.profile.stats, { flights: 18, landings: 14, pay: 4820, bestGrade: 'A+', festival: 7, pbBeats: 4, whiteouts: 2, gates: 64, drops: 5, rivalWins: 9, bestScore: 96, grades: { 'A+': 5, A: 4, B: 3, C: 1, D: 1, F: 0 } });
      G.profile.done = ['first-light', 'lowmoor-drop', 'keepers-relief', 'aurora-circuit', 'skarn-precision', 'polar-dawn']; G.profile.money = 1450; G.profile.feats = ['first_light', 'greased', 'gate_runner', 'vesper', 'festival_ring', 'pb_beat', 'school_grad']; G.profile.lessons = ['takeoff', 'gates', 'storm', 'landing']; G.profile.wear = 28; G.profile.damage = 12;
      G.profile.upgrades = { engine: 2, gear: 1, deice: 2, tanks: 1, lamps: 1 };
      G.profile.pb = { 'first-light': { time: 292, grade: 'A', samples: [] }, 'lowmoor-drop': { time: 268, grade: 'B', samples: [] }, 'keepers-relief': { time: 301, grade: 'A', samples: [] }, 'aurora-circuit': { time: 344, grade: 'A+', samples: [] } };
    } else if (kind === 'hangar') {
      AP.Mission.stageTitle(G); G.state = 'hangar'; G.profile.upgrades = { engine: 2, gear: 1, deice: 2, tanks: 3, lamps: 1 }; G.profile.money = 1240; G.profile.damage = 34; G.profile.wear = 46;
    } else if (kind === 'feats') {
      AP.Mission.stageTitle(G); G.state = 'feats'; G.profile.lessons = ['takeoff', 'gates', 'storm']; G.profile.done = ['first-light', 'lowmoor-drop', 'keepers-relief', 'aurora-circuit', 'skarn-precision', 'polar-dawn']; G.profile.feats = ['first_light', 'greased', 'gate_runner', 'vesper', 'festival_ring', 'pb_beat', 'school_grad'];
      G.profile.stats = { flights: 11, landings: 9, pay: 3820, bestGrade: 'A+', festival: 4, pbBeats: 2, whiteouts: 1 };
    } else if (kind === 'school') {
      AP.Mission.stageTitle(G); G.state = 'school'; G.profile.lessons = ['takeoff', 'gates']; G.profile.schoolSel = 1; G.profile.money = 1240;
    } else if (kind === 'letters') {
      AP.Mission.stageTitle(G); G.state = 'letters'; G.profile.done = ['first-light', 'lowmoor-drop', 'keepers-relief', 'aurora-circuit', 'skarn-precision', 'polar-dawn'];
    } else if (kind === 'cockpit') {
      // bonus staged scene (?shot=cockpit): chase-flight staging seen from the pilot's seat with the gauge panel
      AP.Mission.stageFlight(G); G.state = 'flight'; G.viewMode = 'cockpit'; G.camRig = null; G.lookYaw = 0; G.lookPitch = 0; G.shotStaged = true;
      updateCamera(0.016); updateCamera(0.016);
    } else if (kind === 'landing') {
      AP.Mission.stageLanding(G); G.state = 'flight'; G.viewMode = 'chase'; G.camRig = null; G.lookYaw = -0.21; G.lookPitch = 0; G.shotStaged = true;
      G.ceremony = { apId: 'kestrel', t: 12 };
      updateCamera(0.016); updateCamera(0.016);
    } else if (kind === 'debrief') {
      AP.Mission.stageDebrief(G); G.state = 'debrief'; G.debriefSel = 0; G.cam = camDebriefBg();
    }
  }

  // VOR ident: once every few seconds the tuned beacon keys its Morse callsign as short/long 760 Hz blips.
  function updateNavIdent(dt) {
    const M = G.mission, f = G.flight; if (!M || !f || f.crashed || M.phase === 'done') return;
    if (G.morse) {
      G.morse.t -= dt;
      if (G.morse.t <= 0) {
        const seq = G.morse.seq;
        if (G.morse.i < seq.length) {
          const ch = seq[G.morse.i++]; AP.Audio.blip('nav', ch === '-'); M.navIdentPulse = M.time;
          G.morse.t = (ch === '-' ? 0.22 : 0.085) + 0.075;
        } else { G.morse = null; G.navNext = 6.5; }
      }
    } else {
      G.navNext = (G.navNext === undefined ? 0.7 : G.navNext) - dt;
      if (G.navNext <= 0) { const b = D.NAV[((G.navIdx || 0) % D.NAV.length)]; G.morse = { i: 0, t: 0.03, seq: b.morse }; }
    }
  }

  // ---------------- Frame ----------------
  function update(dt) {
    const st = G.state, f = G.flight;
    G.alertPulse = Math.max(0, (G.alertPulse || 0) - dt * 3.5);
    if (st === 'flight') {
      if (G.shotStaged) { /* frozen physics, living visuals */ }
      else {
        readCtl();
        f.pitchIn = G.ctl.pitch; f.rollIn = G.ctl.roll; f.yawIn = G.ctl.yaw;
        if (G.drag == null && G.lookHoldT !== undefined && G.clock - G.lookHoldT > 0.45) { const d = U.expK(1.4, dt); G.lookYaw = U.lerp(G.lookYaw, 0, d); G.lookPitch = U.lerp(G.lookPitch, 0, d); }
        AP.Mission.update(G, dt);
        if (f && f.onGround) { for (let k = 0; k < 4; k++) f.trails[k].length = 0; }
        if (f) { const rr = f.touchdown; if (rr) { f.pitchIn = 0; f.rollIn = 0; f.yawIn = 0; } }
      }
    }
    if (G.sortOpen && AP.Mission.tickMailSort) AP.Mission.tickMailSort(G, dt);
    if (G.state === 'debrief' && G.report && G.report.finale && !G.epilogueShown) { G.epilogueShown = true; G.epilogueOpen = true; G.epilogueT = G.clock; }
    if (st === 'debrief' && G.report && G.replayPlaying) {
      G.replayT = Math.min(G.report.time, (G.replayT || 0) + dt * (G.replaySpeed || 1));
      if (G.replayT >= G.report.time) G.replayPlaying = false;
    }
    updateCamera(dt);
    if (!G.shotStaged && (st === 'flight' || st === 'paused')) updateNavIdent(dt);
  }

  let uiCursor = '';
  function frame(now) {
    requestAnimationFrame(frame);
    G.frames = (G.frames || 0) + 1;
    const ts = (now || 0) / 1000; let dt = G.last ? ts - G.last : 0.016; G.last = ts;
    if (!(dt > 0)) dt = 0.016; if (dt > 0.05) dt = 0.05;
    G.dt = dt; G.clock += dt; G.time += dt * (G.state === 'paused' ? 0.15 : 1);
    if (G.state === 'debrief') G.debriefT = (G.debriefT || 0) + dt; // drives the landing-grade stamp pop-in (also in staged shots)
    try {
      // Staged screenshot mode: the WebGL scene is rendered once; later rAF ticks only repaint the 2D HUD
      // (keeps the compositor presenting while virtual time fast-forwards on software rasterisers).
      if (!(G.shot && G.frames > 1)) {
        update(dt);
        const scene = buildScene(dt);
        AP.Renderer.render(scene);
        if (G.shot && !G.snap) { // freeze the rendered 3D frame for cheap subsequent composite ticks
          const sc = document.createElement('canvas'); sc.width = glc.width; sc.height = glc.height;
          sc.getContext('2d').drawImage(glc, 0, 0); G.snap = sc;
        }
      }
      paintHud();
      AP.Audio.update(G);
    } catch (err) {
      if (!G._errShown) { G._errShown = true; console.error(err); if (boot) { boot.style.display = 'flex'; boot.style.textAlign = 'left'; boot.textContent = 'ERROR: ' + (err && err.stack ? err.stack : err); } }
    }
  }

  // ---- 2D overlay: HUD / menus for the current state ----
  function paintHud() {
    const ctx = hctx, st = G.state;
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); ctx.clearRect(0, 0, G.cssW, G.cssH);
    if (G.snap) ctx.drawImage(G.snap, 0, 0, G.cssW, G.cssH);
    ctx.setTransform(G.dpr * G.scale, 0, 0, G.dpr * G.scale, G.dpr * G.ox, G.dpr * G.oy);
    AP.UI.hot = [];
    if (st === 'title') AP.Screens.drawTitle(ctx, G);
    else if (st === 'hangar') AP.Screens.drawHangar(ctx, G);
    else if (st === 'feats') AP.Screens.drawFeats(ctx, G);
    else if (st === 'map') AP.Screens.drawCampaign(ctx, G);
    else if (st === 'school') AP.Screens.drawSchool(ctx, G);
    else if (st === 'letters') AP.Screens.drawLetters(ctx, G, false);
    else if (st === 'settings') AP.Screens.drawSettings(ctx, G);
    else if (st === 'logbook') AP.Screens.drawLogbook(ctx, G);
    else if (st === 'league') AP.Screens.drawLeague(ctx, G);
    else if (st === 'flight' || st === 'paused') {
      if (st === 'paused' && G.photo) {
        // photo mode: HUD hidden for clean shots; only a tiny translucent hint pill remains
        const pt = AP.L('photo.hint'), pw2 = AP.UI.tw(ctx, pt, AP.font(700, 12)) + 30;
        AP.UI.rrect(ctx, 640 - pw2 / 2, 682, pw2, 26, 13); ctx.fillStyle = 'rgba(5,8,22,0.55)'; ctx.fill();
        AP.UI.text(ctx, pt, 640, 699, AP.font(700, 12), 'rgba(235,240,250,0.82)', 'center');
      } else {
        const hs = G.profile && G.profile.settings ? (G.profile.settings.hudScale || 1) : 1;
        AP.UI.textBoost = G.profile && G.profile.settings && G.profile.settings.largeText ? 1.16 : 1;
        if (hs !== 1) { ctx.save(); ctx.translate(640 * (1 - hs), 360 * (1 - hs)); ctx.scale(hs, hs); AP.HUD.draw(ctx, G); ctx.restore(); }
        else AP.HUD.draw(ctx, G);
        AP.UI.textBoost = 1;
        if (G.ceremony && !G.photo) {
          // A+ landing / arrival ceremony confetti: drifting multicoloured strips + golden glints across the frame
          const cc = ['#ffd166', '#4df0cf', '#ff7eb6', '#9db8ff', '#fff3d6'], gt = G.time || 0;
          ctx.save();
          for (let k = 0; k < 64; k++) {
            const sp = 70 + (k % 6) * 26, px = ((k * 211.7 + Math.sin(gt * 1.3 + k * 0.9) * 34) % 1300 + 1300) % 1300 - 10;
            const py = ((gt * sp + k * 137.3) % 760 + 760) % 760 - 20;
            ctx.save(); ctx.translate(px, py); ctx.rotate(gt * (2.2 + (k % 4) * 0.6) + k); ctx.globalAlpha = 0.86;
            ctx.fillStyle = cc[k % cc.length]; ctx.fillRect(-5.2, -2.4, 10.4, 4.8); ctx.restore();
          }
          for (let k = 0; k < 14; k++) {
            const tw = 0.5 + 0.5 * Math.sin(gt * 5.2 + k * 1.7), gx = ((k * 173.3 + 61) % 1210) + 35, gy = ((gt * (46 + (k % 4) * 14) + k * 181.1) % 680) + 20;
            ctx.globalAlpha = 0.35 + 0.5 * tw; ctx.fillStyle = '#fff0c4';
            ctx.beginPath(); ctx.arc(gx, gy, 2.2 + (k % 3) * 0.7, 0, 6.2832); ctx.fill();
          }
          ctx.restore();
        }
        if (st === 'paused') AP.Screens.drawPause(ctx, G);
      }
    }
    else if (st === 'debrief') AP.Screens.drawDebrief(ctx, G);
    if (G.namingOpen) AP.Screens.drawNamingModal(ctx, G);
    if (G.sortOpen) AP.Screens.drawSortModal(ctx, G);
    if (G.prestigeConfirm) AP.Screens.drawPrestigeConfirm(ctx, G);
    const reg = st === 'flight' ? null : AP.UI.press(AP.UI.hx, AP.UI.hy);
    const cur = reg && !reg.disabled ? 'pointer' : st === 'flight' ? (G.drag ? 'grabbing' : 'crosshair') : 'default';
    if (cur !== uiCursor) { uiCursor = cur; hudc.style.cursor = cur; }
  }

  window.addEventListener('load', function () {
    try { bootGame(); }
    catch (err) {
      console.error(err);
      const b = document.getElementById('boot'); if (b) { b.style.display = 'flex'; b.style.textAlign = 'left'; b.style.fontSize = '13px'; b.style.padding = '20px'; b.textContent = 'ERROR: ' + (err && err.stack ? err.stack : err); }
    }
  });
})(window.AP);
