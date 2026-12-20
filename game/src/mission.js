// AURORA POST — mission.js
// Career profile & persistence, route/objective generation, in-flight mission direction (gates, drops,
// landing clearance, bingo/divert, recorder), pay ledger + feats, and the staged screenshot sorties.
// Exports: AP.Mission — newProfile/loadProfile/saveProfile, rankIndex/rankName, unlocked, apById, buildRoute,
// initMeta, startSortie, update, finalize, divert, landingInfo, objective, event, stageTitle/stageFlight/stageLanding/stageDebrief.
'use strict';
(function (AP) {
  const U = AP.U, M4 = AP.M, D = AP.DATA, T = AP.Terrain, F = AP.Flight;
  const MS = {};
  const SAVE_KEY = 'aurora-post-save-v1';
  MS.SAVE_KEY = SAVE_KEY;

  // ---------------- Profile ----------------
  MS.leagueDefault = function () { const pts = { you: 0 }; D.RIVALS.forEach(r => { pts[r.id] = 0; }); return { pts, rounds: 0, wins: 0, bestPos: 7, last: null }; };
  MS.townRepDefault = function () { const o = {}; D.AIRPORTS.forEach(a => { o[a.id] = 0; }); return o; };
  MS.speciesDefault = function () { const o = {}; (D.WILDLIFE || []).forEach(w => { o[w.id] = 0; }); return o; };
  // 3-day weather outlook & tailwind planning windows (deterministic per date + contract).
  MS.forecastFor = function (dateStr, idx) {
    const ds = dateStr || MS.todayStr(), c = D.CONTRACTS[idx] || D.CONTRACTS[0], from = MS.apById(c.from), to = MS.apById(c.to), b0 = U.bearingTo(to.x - from.x, to.z - from.z);
    const out = []; let h = 5381;
    for (let i = 0; i < ds.length; i++) h = (Math.imul(h, 33) ^ ds.charCodeAt(i)) >>> 0;
    for (let d = 0; d < 3; d++) {
      let dir, kt;
      if (d === 0) { dir = c.wind.dir; kt = c.wind.kt; }
      else if (d === 1) { dir = U.wrap360(c.wind.dir + (((idx + h) % 2 ? 1 : -1) * (30 + (idx % 3) * 12))); kt = c.wind.kt + 4; }
      else { dir = U.wrap360(c.wind.dir + (((idx + h + 1) % 2 ? 1 : -1) * (50 + ((idx + 1) % 3) * 14))); kt = c.wind.kt + 8 + (idx % 2) * 3; }
      dir = Math.round(U.wrap360(dir)); kt = Math.max(2, Math.round(kt));
      const tailwindKt = Math.round(Math.cos(U.rad((dir + 180) - b0)) * kt * 10) / 10;
      out.push({ day: d, dir, kt, tailwindKt, bonus: d > 0 && tailwindKt >= 3, front: { x: -3400 + ((d * 2300 + (idx * 311 + h % 500)) % 6800), z: -2200 + ((d * 1300 + idx * 421 + h % 300) % 4600), tilt: -0.5 + ((d + idx) % 3) * 0.45, speed: 5 + d * 2 + (idx % 3) } });
    }
    return out;
  };
  MS.frontAt = function (f, t) { return { x: ((-3400 + (f.front ? 0 : 0) + (t * f.speed * 2.2)) % 7600 + 7600) % 7600 - 3700 + (f.front ? f.front.x + 3400 : 0), z: f.front ? f.front.z : 0, tilt: f.front ? f.front.tilt : 0 }; };
  // Pre-flight mail sorting minigame: 6 deterministic letters to sort by town within 14 s (skippable).
  MS.mailSortRound = function (dateStr) {
    const ds = dateStr || MS.todayStr(); let h = 2166136261 >>> 0;
    for (let i = 0; i < ds.length; i++) { h ^= ds.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const rng = U.rng(h), towns = D.AIRPORTS.map(a => a.id), items = [];
    const senders = ['Harbour Lights Hotel', 'Gull Rock Lighthouse', 'Kestrel Boatyard', 'Lowmoor Bakery', 'Drift Radio Station', 'Skarn Rangers Hut', 'Frosthollow Inn', 'Havenport Post Office'];
    for (let i = 0; i < 6; i++) {
      const ti = Math.floor(rng() * towns.length), target = towns[ti], choices = [target];
      while (choices.length < 4) { const t2 = towns[Math.floor(rng() * towns.length)]; if (choices.indexOf(t2) < 0) choices.push(t2); }
      for (let k = choices.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); const tmp = choices[k]; choices[k] = choices[j]; choices[j] = tmp; }
      items.push({ id: i, town: target, sender: senders[(i + Math.floor(rng() * 3)) % senders.length], choices });
    }
    return items;
  };
  MS.startMailSort = function (G) {
    G.sortRound = MS.mailSortRound((G.daily && G.daily.date) || MS.todayStr()); G.sortIdx = 0; G.sortCorrect = 0; G.sortT = 14; G.sortOpen = true; G.sortDone = false; G.sortResult = null;
    return G.sortRound;
  };
  MS.finishMailSort = function (G, skipped) {
    if (!G || !G.sortOpen && G.sortDone) return G && G.sortResult;
    const correct = G.sortCorrect || 0, pct = Math.round(correct * 0.5 * 10) / 10, p = G.profile;
    G.sortResult = { correct, pct, total: 6 };
    if (p && !p.namingGuardNoSave) {
      if (correct > 0 || !p.sortPending) { p.sortPending = pct; p.sortPendingCount = correct; }
      p.sortLast = correct;
      if (!G.noSave) MS.saveProfile(p);
    }
    G.sortOpen = false; G.sortDone = true; G.sortIdx = 0; G.sortCorrect = 0; G.sortT = 0;
    if (G.sortRound) G.sortRound = G.sortRound; // keep last round for result display
    return G.sortResult;
  };
  MS.pickMailSort = function (G, choiceIdx) {
    if (!G || !G.sortOpen || G.sortDone) return { ok: false };
    const item = G.sortRound[G.sortIdx]; if (!item) { MS.finishMailSort(G, false); return { ok: true, done: true }; }
    const pick = item.choices[choiceIdx], ok = pick === item.town;
    if (ok) G.sortCorrect = (G.sortCorrect || 0) + 1;
    G.sortIdx++;
    const done = G.sortIdx >= G.sortRound.length;
    if (done) MS.finishMailSort(G, false);
    return { ok, done, idx: G.sortIdx, correct: G.sortCorrect };
  };
  MS.tickMailSort = function (G, dt) { if (!G || !G.sortOpen) return; G.sortT = Math.max(0, (G.sortT || 0) - dt); if (G.sortT <= 0) MS.finishMailSort(G, false); };
  MS.namePlane = function (G, idx) {
    const p = G && G.profile; if (!p) return { ok: false };
    const opt = D.PLANE_NAMES[((idx || 0) % D.PLANE_NAMES.length + D.PLANE_NAMES.length) % D.PLANE_NAMES.length];
    p.planeName = AP.D(opt.name); p.planeReg = opt.reg; p.namingDone = true;
    let newFeat = false; if (p.feats.indexOf('named_plane') < 0) { p.feats.push('named_plane'); newFeat = true; }
    if (!G.noSave) MS.saveProfile(p);
    return { ok: true, name: p.planeName, reg: p.planeReg, feat: 'named_plane', newFeat: newFeat, idx: (idx || 0) % D.PLANE_NAMES.length };
  };
  MS.passengerFor = function (idx) { const id = D.PASSENGER_ROUTES && D.PASSENGER_ROUTES[idx]; return id ? (D.PASSENGERS.filter(p => p.id === id)[0] || null) : null; };
  MS.fuelGrade = function (p, id) { const want = id || (p && p.fuelGrade) || 'avgas'; return (D.FUEL_GRADES || []).filter(g => g.id === want)[0] || D.FUEL_GRADES[0]; };
  MS.plannedFuel = function (p) { const base = (p && p.fuelLoad) || 100; return U.clamp(base + (p && p.tankering ? 15 : 0), 0, 100); };
  MS.reserveFor = function (c) { return 10 + ((c && (c.storm || c.type === 'storm')) ? 4 : 0) + ((c && c.type === 'dawn') ? 4 : 0) + ((c && c.type === 'lighthouse') ? 2 : 0); };
  MS.fuelPrice = function (p, apId, gradeId) { const g = MS.fuelGrade(p, gradeId), tier = MS.repTierForPoints((p && p.townRep && p.townRep[apId]) || 0); return Math.round(1.2 * g.priceMul * (1 - 0.05 * tier.index) * 100) / 100; };
  MS.kpIndex = function (dateStr, idx) {
    const ds = dateStr || MS.todayStr(), str = 'kp:' + ds + ':' + (idx || 0) + ':' + MS.seasonFor(ds).id; let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return 1 + (h % 9);
  };
  MS.auroraCounts = function (p) {
    const c = { common: 0, rare: 0, epic: 0, legend: 0, total: 0 }; ((p && p.auroraAlbum) || []).forEach(s => { if (c[s.rarity] !== undefined) c[s.rarity]++; c.total++; }); return c;
  };
  MS.auroraPhoto = function (G) {
    const M = G && G.mission, f = G && G.flight, p = G && G.profile;
    if (!M || !f || !p || f.crashed) return { ok: false, reason: 'none' };
    if (f.onGround || f.landed) return { ok: false, reason: 'ground' };
    if ((M.auroraCool || 0) > 0) return { ok: false, reason: 'cooldown' };
    M.auroraShots = M.auroraShots || []; if (M.auroraShots.length >= 3) return { ok: false, reason: 'full' };
    const dateStr = (G.daily && G.daily.date) || MS.todayStr(), surge = M.staged ? Math.max(0.9, MS.surgeAt(M.time, G.contractIdx).lvl) : MS.surgeAt(M.time, G.contractIdx).lvl;
    const ske = MS.skyEventAt ? MS.skyEventAt(M.time, G.contractIdx, G.contract && G.contract.par) : null, storm = f.inStorm || 0;
    if (storm > 0.55) { MS.event(M, 'warn', 'ev.aurStorm', {}); return { ok: false, reason: 'storm' }; }
    if (surge < 0.18 && !ske) { MS.event(M, 'info', 'ev.aurDark', {}); return { ok: false, reason: 'dark' }; }
    const kp = MS.kpIndex(dateStr, G.contractIdx);
    let score = surge * 0.55 + U.clamp((f.agl || 0) / 220, 0, 1) * 0.13 + (ske ? 0.15 : 0) + (kp / 9) * 0.17 - storm * 0.15;
    score = Math.max(0, Math.min(1, score));
    const rarity = score >= 0.85 ? 'legend' : score >= 0.66 ? 'epic' : score >= 0.44 ? 'rare' : 'common';
    const shot = { rarity, kp, surge: Math.round(surge * 100), cid: G.contractIdx, t: Math.round(M.time || 0) };
    M.auroraShots.push(shot); M.auroraCool = 4;
    if (!p.auroraAlbum) p.auroraAlbum = []; p.auroraAlbum.push(shot); if (p.auroraAlbum.length > 30) p.auroraAlbum.shift();
    MS.event(M, 'good', 'ev.aurPhoto', { r: AP.L('aur.' + rarity), k: kp }); MS.radio(G, 'radio.aurPhoto', { r: AP.L('aur.' + rarity) }); MS.morale(G, 3);
    if (!M.staged && !G.noSave) MS.saveProfile(p);
    return { ok: true, rarity, kp, score: Math.round(score * 100), album: p.auroraAlbum.length };
  };
  MS.newProfile = function () {
    return {
      money: 300, unlocked: D.START_UNLOCK, selected: 0, fuelLoad: 100, damage: 0, wear: 0,
      upgrades: { engine: 0, gear: 0, deice: 0, tanks: 0, lamps: 0 },
      settings: Object.assign({}, D.SETTINGS_DEFAULT), pb: {}, livery: 'classic_red', liveries: [], fuelGrade: 'avgas', tankering: false, auroraAlbum: [], planeName: '', planeReg: 'AP-000', namingDone: false, flightDay: 0, sortPending: 0, sortPendingCount: 0, sortLast: 0, tutorialDone: false,
      feats: [], done: [], lessons: [], best: {}, stats: { flights: 0, landings: 0, pay: 0, bestGrade: '', festival: 0, pbBeats: 0, whiteouts: 0, gates: 0, drops: 0, rivalWins: 0, bestScore: 0, landStreak: 0, landStreakBest: 0, species: MS.speciesDefault(), grades: { 'A+': 0, A: 0, B: 0, C: 0, D: 0, F: 0 } }, league: MS.leagueDefault(), townRep: MS.townRepDefault(), prestige: 0, cycleCrown: false, lang: 'en', sound: true
    };
  };
  // Upgrade tiers: accept legacy booleans (true -> tier 1) and clamp to 0..3.
  MS.upTier = function (p, id) { const v = p && p.upgrades ? p.upgrades[id] : 0; return typeof v === 'number' ? Math.max(0, Math.min(D.MAX_TIER || 3, Math.floor(v))) : (v ? 1 : 0); };
  MS.upCost = function (u, tier) { return u.costs[Math.min(2, Math.max(0, tier | 0))]; };
  MS.ensureUpgrades = function (p) {
    if (!p.upgrades) p.upgrades = {};
    (D.UPGRADES || []).forEach(u => { p.upgrades[u.id] = MS.upTier(p, u.id); });
    return p.upgrades;
  };
  MS.ensureSettings = function (p) {
    if (!p.settings) p.settings = Object.assign({}, D.SETTINGS_DEFAULT);
    else { const d = D.SETTINGS_DEFAULT; for (const k in d) if (p.settings[k] === undefined) p.settings[k] = d[k]; }
    if (!p.pb) p.pb = {};
    if (!p.livery) p.livery = 'classic_red';
    if (p.wear === undefined) p.wear = 0;
    if (!p.league || typeof p.league !== 'object') p.league = MS.leagueDefault();
    if (!p.league.pts) p.league.pts = {};
    ['you'].concat(D.RIVALS.map(r => r.id)).forEach(k => { if (p.league.pts[k] === undefined) p.league.pts[k] = 0; });
    if (p.league.rounds === undefined) p.league.rounds = 0; if (p.league.wins === undefined) p.league.wins = 0; if (!p.league.bestPos) p.league.bestPos = 7;
    if (!p.townRep || typeof p.townRep !== 'object') p.townRep = MS.townRepDefault();
    D.AIRPORTS.forEach(a => { if (p.townRep[a.id] === undefined) p.townRep[a.id] = 0; });
    if (p.planeName === undefined) p.planeName = ''; if (p.planeReg === undefined) p.planeReg = 'AP-000'; if (p.namingDone === undefined) p.namingDone = false; if (p.flightDay === undefined) p.flightDay = 0; if (p.sortPending === undefined) p.sortPending = 0; if (p.sortPendingCount === undefined) p.sortPendingCount = 0; if (p.sortLast === undefined) p.sortLast = 0; if (p.tutorialDone === undefined) p.tutorialDone = false;
    if (p.fuelGrade === undefined) p.fuelGrade = 'avgas'; if (p.tankering === undefined) p.tankering = false; if (!Array.isArray(p.auroraAlbum)) p.auroraAlbum = [];
    if (p.prestige === undefined) p.prestige = 0;
    if (p.cycleCrown === undefined) p.cycleCrown = false;
    if (p.prestige === 0 && (p.done || []).indexOf('aurora-crown') >= 0) p.cycleCrown = true; // legacy crowned saves can prestige once
    if (!Array.isArray(p.liveries)) p.liveries = [];
    if (!p.stats) p.stats = {};
    const st = p.stats, defs = { flights: 0, landings: 0, pay: 0, bestGrade: '', festival: 0, pbBeats: 0, whiteouts: 0, gates: 0, drops: 0, rivalWins: 0, bestScore: 0, landStreak: 0, landStreakBest: 0 };
    if (!st.species) st.species = MS.speciesDefault();
    (D.WILDLIFE || []).forEach(w => { if (st.species[w.id] === undefined) st.species[w.id] = 0; });
    for (const k in defs) if (st[k] === undefined) st[k] = defs[k];
    if (!st.grades) st.grades = { 'A+': 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    else ['A+', 'A', 'B', 'C', 'D', 'F'].forEach(g => { if (st.grades[g] === undefined) st.grades[g] = 0; });
    return p.settings;
  };
  // Daily seeded contract (date string -> deterministic index/seed, identical for every pilot that day)
  MS.todayStr = function (dt) { const d = dt || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  MS.dailyFor = function (dateStr) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < dateStr.length; i++) { h ^= dateStr.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return { date: dateStr, seed: h, idx: h % D.CONTRACTS.length };
  };
  // Rival League: deterministic rival of the day + seeded field finishing times + standings table
  MS.rivalOfDayIdx = function (dateStr) {
    const str = 'league:' + (dateStr || '2026-01-01'); let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h % D.RIVALS.length;
  };
  MS.rivalOfDay = function (dateStr) { return D.RIVALS[MS.rivalOfDayIdx(dateStr)]; };
  MS.leagueRace = function (G, c, idx, finishTime, dateStr) {
    const rdIdx = MS.rivalOfDayIdx(dateStr), field = D.RIVALS.map((r, ri) => {
      const rng = U.rng(7100 + idx * 53 + ri * 101), t = Math.max(40, c.par * r.pace * (0.94 + rng() * 0.10) * (ri === rdIdx ? 0.985 : 1));
      return { id: r.id, time: Math.round(t * 10) / 10, you: false };
    });
    field.push({ id: 'you', time: Math.round(Math.max(1, finishTime) * 10) / 10, you: true });
    field.sort((a, b) => a.time - b.time || (a.you ? -1 : b.you ? 1 : 0));
    const pos = field.findIndex(e => e.you) + 1, pts = D.LEAGUE_PTS[pos - 1] || 0;
    return { field, rdIdx, rivalDay: D.RIVALS[rdIdx], pos, of: field.length, pts };
  };
  MS.leagueTable = function (G) {
    const pts = (G.profile && G.profile.league && G.profile.league.pts) || {};
    const rows = D.RIVALS.map(r => ({ id: r.id, rival: r, you: false, pts: pts[r.id] || 0, name: r.name, col: r.col, livery: r.livery }));
    rows.push({ id: 'you', rival: null, you: true, pts: pts.you || 0, name: { en: 'YOU', zh: '你' }, col: [1.0, 0.82, 0.38], livery: (G.profile && G.profile.livery) || 'classic_red' });
    rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : b.you ? 1 : 0));
    return rows;
  };
  MS.leagueRank = function (G) { const rows = MS.leagueTable(G); for (let i = 0; i < rows.length; i++) if (rows[i].you) return { rank: i + 1, of: rows.length, pts: rows[i].pts, rows }; return { rank: rows.length, of: rows.length, pts: 0, rows }; };

  // Date-driven season (deep winter / midwinter thaw / spring light) and recurring festival calendar.
  MS.parseDate = function (dateStr) { const p = String(dateStr || '2026-12-20').split('-'); return { y: parseInt(p[0], 10) || 2026, m: parseInt(p[1], 10) || 12, d: parseInt(p[2], 10) || 20 }; };
  MS.seasonFor = function (dateStr) {
    const ds = dateStr || MS.todayStr(), dt = MS.parseDate(ds);
    const def = D.SEASONS.filter(x => x.months.indexOf(dt.m) >= 0)[0] || D.SEASONS[0];
    return Object.assign({ dateStr: ds }, def);
  };
  function dayNum(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / 86400000); }
  function isoFromDay(n) { const dt = new Date(n * 86400000); return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0'); }
  MS.festivalsFor = function (dateStr) {
    const ds = dateStr || MS.todayStr(), p = MS.parseDate(ds), todayN = dayNum(p.y, p.m, p.d), out = [];
    D.FESTIVALS.forEach(def => {
      const sm = def.start[0], sd = def.start[1], em = def.end[0], ed = def.end[1];
      // latest occurrence start on/before today (check this year, last year and next year)
      let best = null;
      for (let yy = p.y - 1; yy <= p.y + 1; yy++) {
        const sN = dayNum(yy, sm, sd), eN = dayNum(yy + (em < sm || (em === sm && ed < sd) ? 1 : 0), em, ed);
        if (sN <= todayN) { if (!best || sN > best.sN) best = { sN, eN }; }
      }
      let active = false, sN, eN;
      if (best && todayN <= best.eN) { active = true; sN = best.sN; eN = best.eN; }
      else {
        sN = dayNum(p.y, sm, sd); if (sN <= todayN) sN = dayNum(p.y + 1, sm, sd);
        eN = dayNum(p.y + (sN === dayNum(p.y, sm, sd) ? (em < sm || (em === sm && ed < sd) ? 1 : 0) : 1), em, ed);
        if (eN < sN) eN = dayNum(p.y + 2, em, ed);
      }
      out.push({ def, active, startStr: isoFromDay(sN), endStr: isoFromDay(eN), startDay: sN, daysTo: Math.max(0, sN - todayN), contractIdx: def.contractIdx, bonusPct: def.bonusPct });
    });
    out.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.startDay - b.startDay);
    return out;
  };
  MS.activeFestival = function (dateStr) { const f = MS.festivalsFor(dateStr).filter(x => x.active)[0]; return f ? f.def : null; };

  // Drifting storm cells: two seeded cells per contract (deterministic closed-form drift -> sim-safe)
  MS.cellsFor = function (idx) {
    const r = U.rng(3300 + idx * 97), route = MS.buildRoute(D.CONTRACTS[idx], idx), cells = [];
    for (let k = 0; k < 2; k++) {
      const q = route.curve(0.36 + k * 0.28);
      let ax = q.x + (r() - 0.5) * 1500, az = q.z + (r() - 0.5) * 1500;
      if (idx === 0 && k === 0) { ax = 1910; az = 250; } // contract 0: a cell sits ahead-right of the departure corridor (staged flight + live threading)
      const ax2 = ax + (r() - 0.5) * 1500, az2 = az + (r() - 0.5) * 1500;
      cells.push({ ax, az, ax2, az2, r: 400 + r() * 170, intensity: 0.46 + r() * 0.24, sp: 0.030 + r() * 0.018, ph: r() * 6.28 });
    }
    return cells;
  };
  MS.cellAt = function (cell, t) { const k = 0.5 + 0.5 * Math.sin(t * cell.sp + cell.ph); return { x: U.lerp(cell.ax, cell.ax2, k), z: U.lerp(cell.az, cell.az2, k) }; };
  MS.diff = function (G) { return D.DIFFICULTY[(G.profile.settings && G.profile.settings.difficulty) || 'standard'] || D.DIFFICULTY.standard; };
  MS.loadProfile = function () {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw), d = MS.newProfile();
        Object.assign(d, p); Object.assign(d.upgrades, p.upgrades || {}); Object.assign(d.stats, p.stats || {});
        if (!Array.isArray(d.lessons)) d.lessons = [];
        if (!Array.isArray(d.feats)) d.feats = [];
        if (!Array.isArray(d.done)) d.done = [];
        MS.ensureSettings(d); MS.ensureUpgrades(d);
        return d;
      }
    } catch (e) { /* storage unavailable: fresh career */ }
    return MS.newProfile();
  };
  MS.saveProfile = function (p) { try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(p)); } catch (e) { /* ignore */ } };

  MS.rankIndex = function (xp) { let r = 0; for (let i = 0; i < D.RANKS.length; i++) if (xp >= D.RANKS[i].xp) r = i; return r; };
  MS.rankName = function (xp) { return AP.D(D.RANKS[MS.rankIndex(xp)].name); };
  MS.liveryById = function (id) { const L = D.LIVERIES || []; for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return L[0]; };
  MS.liveryUnlocked = function (p, l) {
    if (!l) return false; const u = l.unlock || {};
    if (u.free) return true;
    if (u.feat && (p.feats || []).indexOf(u.feat) >= 0) return true;
    return (p.liveries || []).indexOf(l.id) >= 0 || p.livery === l.id;
  };
  // Select or buy a livery: free / already-owned selects, credit-priced buys if affordable, feat-locked refuses.
  MS.selectLivery = function (G, id) {
    const p = G.profile, l = MS.liveryById(id); if (!l) return { ok: false, reason: 'none' };
    MS.ensureSettings(p);
    if (MS.liveryUnlocked(p, l)) { p.livery = l.id; return { ok: true, bought: false, livery: l.id }; }
    const u = l.unlock || {};
    if (u.cost) { if (p.money < u.cost) return { ok: false, reason: 'poor', cost: u.cost }; p.money -= u.cost; p.liveries.push(l.id); p.livery = l.id; return { ok: true, bought: true, cost: u.cost, livery: l.id }; }
    return { ok: false, reason: 'locked', feat: u.feat };
  };
  // Finale contract (last index) stays locked until at least 6 contracts are completed.
  MS.unlocked = function (p, i) { const last = D.CONTRACTS.length - 1, c = D.CONTRACTS[last]; if (i === last && c && c.finale) return (p.done || []).length >= 6; return i < p.unlocked; };
  MS.streakMult = function (n) { return n >= 6 ? 2.0 : n >= 4 ? 1.5 : n >= 2 ? 1.25 : 1.0; };
  function grantLive(G, id) {
    const p = G.profile; if (!p || !p.feats || p.feats.indexOf(id) >= 0) return false;
    p.feats.push(id); G.achToast = { id, until: (G.mission ? G.mission.time : 0) + 4.2 }; return true;
  }
  MS.cargoOf = function (c) { const id = (c && c.cargoType) || 'letters'; return (D.CARGO && D.CARGO[id]) || D.CARGO.letters; };
  MS.navInfo = function (G, f) {
    const N = D.NAV[((G.navIdx || 0) % D.NAV.length)], dx = N.x - f.x, dz = N.z - f.z, dist = Math.hypot(dx, dz), brg = U.bearingTo(dx, dz), hdg = U.wrap360(U.deg(f.yaw));
    return { idx: (G.navIdx || 0) % D.NAV.length, beacon: N, distNM: dist / 1852, bearing: brg, rel: ((brg - hdg + 540) % 360) - 180 };
  };
  MS.cycleNav = function (G) { G.navIdx = ((G.navIdx || 0) + 1) % D.NAV.length; return G.navIdx; };
  MS.repairCost = function (p) { return Math.ceil(p.damage || 0) * 3 + Math.ceil(p.wear || 0) * 2; };
  // Town reputation tiers (harbour standing from deliveries/landings) + deterministic sky-event windows.
  MS.repTierForPoints = function (pts) {
    const P = Math.max(0, pts || 0); let ix = 0;
    for (let i = 0; i < D.TOWN_REP_TIERS.length; i++) if (P >= D.TOWN_REP_TIERS[i].at) ix = i;
    const def = D.TOWN_REP_TIERS[ix], next = D.TOWN_REP_TIERS[ix + 1] || null, span = next ? next.at - def.at : 1;
    return { index: ix, def, next, prog: next ? U.clamp((P - def.at) / span, 0, 1) : 1, toNext: next ? Math.max(0, next.at - P) : 0, pts: P };
  };
  MS.townRepTier = function (G, apId) { const p = G && G.profile; return MS.repTierForPoints(p && p.townRep ? (p.townRep[apId] || 0) : 0); };
  MS.skyEventAt = function (t, idx, par) {
    const P = par || 320, dur = Math.max(16, P * 0.08), shift = (((idx || 0) * 7) % 5) * 0.01;
    for (let i = 0; i < D.SKY_EVENTS.length; i++) {
      const def = D.SKY_EVENTS[i], start = P * (def.frac + shift), end = start + dur;
      if (t >= start && t <= end) return { def, idx: i, start, end, remain: end - t, prog: (t - start) / dur };
    }
    return null;
  };
  // New Game Plus / prestige: available after clearing Aurora Crown in the current cycle; resets credits & upgrades, keeps all records.
  MS.prestigeMul = function (p) { return 1 + 0.15 * Math.max(0, Math.min(10, (p && p.prestige) || 0)); };
  MS.canPrestige = function (p) { return !!(p && p.cycleCrown === true); };
  MS.prestige = function (G) {
    const p = G && G.profile; if (!p) return { ok: false, reason: 'none' };
    MS.ensureSettings(p);
    if (!MS.canPrestige(p)) return { ok: false, reason: 'locked' };
    p.prestige = Math.min(20, (p.prestige || 0) + 1);
    p.money = 300; p.fuelLoad = 100; p.damage = 0; p.wear = 0; p.selected = 0; p.cycleCrown = false;
    p.upgrades = { engine: 0, gear: 0, deice: 0, tanks: 0, lamps: 0 };
    if (!G.noSave) MS.saveProfile(p);
    return { ok: true, prestige: p.prestige, mul: MS.prestigeMul(p) };
  };
  // Wildlife spotting: nearest species site within its radius & altitude band.
  MS.wildlifeAt = function (f) {
    if (!f) return null; const agl = f.agl || 0;
    for (let i = 0; i < D.WILDLIFE.length; i++) {
      const w = D.WILDLIFE[i]; if (agl > (w.maxAgl || 200)) continue;
      for (let k = 0; k < w.sites.length; k++) {
        const st = w.sites[k];
        if (Math.hypot(f.x - st.x, f.z - st.z) <= (w.r || 170)) return { def: w, site: st };
      }
    }
    return null;
  };
  // Tower ATC readback (Y): taxi -> takeoff -> approach -> landing; all four readbacks earn the traffic-pattern bonus.
  MS.atcReadback = function (G) {
    const M = G && G.mission, f = G && G.flight, A = M && M.atc;
    if (!A || !f || !G.contract) return { ok: false, reason: 'none' };
    if (f.crashed) return { ok: false, reason: 'crashed', step: A.step };
    const step = A.step;
    if (step >= 4) return { ok: true, reason: 'done', step: 4, done: null, pattern: !!A.pattern };
    if (step === 0) {
      if (!f.onGround || f.landed) return { ok: false, reason: 'airborne', step: 0, expected: 'taxi' };
      A.done.taxi = true; A.step = 1;
      const from = MS.apById(G.contract.from);
      MS.radio(G, 'radio.atcTakeoff', { rwy: from.rwyNum }); MS.morale(G, 2);
      return { ok: true, step: 0, done: 'taxi', next: 'takeoff' };
    }
    if (step === 1) {
      if (!f.onGround || f.landed) return { ok: false, reason: 'airborne', step: 1, expected: 'takeoff' };
      A.done.takeoff = true; A.step = 2; MS.morale(G, 2);
      return { ok: true, step: 1, done: 'takeoff', next: 'approach' };
    }
    if (step === 2) {
      if (f.landed) return { ok: false, reason: 'landed', step: 2, expected: 'approach' };
      A.done.approach = true; A.step = 3; MS.morale(G, 2);
      return { ok: true, step: 2, done: 'approach', next: 'landing' };
    }
    // step 3: landing clearance must have been issued by Tower and read back before touchdown
    if (!A.landingIssued) return { ok: false, reason: 'wait', step: 3, expected: 'landing' };
    if (f.landed) return { ok: false, reason: 'landed', step: 3, expected: 'landing' };
    A.done.landing = true; A.step = 4;
    A.pattern = !!(A.done.taxi && A.done.takeoff && A.done.approach && A.done.landing);
    if (A.pattern) {
      MS.radio(G, 'radio.atcPattern', {}); MS.event(M, 'good', 'ev.atcPattern', {}); G.toast('ring', 4); MS.morale(G, 6);
    }
    return { ok: true, step: 3, done: 'landing', next: null, pattern: A.pattern };
  };

  // Story chapters: non-blocking 5-chapter arc over the contracts & letters; chapter completion stamps live in the logbook.
  MS.chapterFor = function (contractIdx) {
    for (let i = 0; i < D.CHAPTERS.length; i++) { const ch = D.CHAPTERS[i]; if (ch.contracts.indexOf(contractIdx) >= 0) return { idx: i, def: ch, first: ch.contracts[0] === contractIdx, last: ch.contracts[ch.contracts.length - 1] === contractIdx }; }
    return { idx: 0, def: D.CHAPTERS[0], first: false, last: false };
  };
  MS.chapterDone = function (p, i) { const ch = D.CHAPTERS[i]; return !!ch && ch.contracts.every(k => (p.done || []).indexOf(D.CONTRACTS[k].id) >= 0); };
  MS.currentChapterIdx = function (p) { for (let i = 0; i < D.CHAPTERS.length; i++) if (!MS.chapterDone(p, i)) return i; return D.CHAPTERS.length - 1; };
  MS.allChaptersDone = function (p) { return D.CHAPTERS.every((ch, i) => MS.chapterDone(p, i)); };
  MS.chapterCardFor = function (p) {
    if (MS.allChaptersDone(p)) return { mode: 'epilogue', idx: D.CHAPTERS.length - 1, def: D.CHAPTERS[D.CHAPTERS.length - 1], text: AP.D(D.EPILOGUE) };
    const ci = MS.currentChapterIdx(p), ch = D.CHAPTERS[ci], doneN = ch.contracts.filter(k => (p.done || []).indexOf(D.CONTRACTS[k].id) >= 0).length;
    if (ci > 0 && doneN === 0) { const prev = D.CHAPTERS[ci - 1]; return { mode: 'outro', idx: ci - 1, def: prev, text: AP.D(prev.outro) }; }
    return { mode: 'intro', idx: ci, def: ch, text: AP.D(ch.intro) };
  };
  // Cockpit instruments+ helper: outside air temperature, altimeter setting, fuel flow and turn coordinator rates from the live flight state.
  MS.auxInstruments = function (g, f) {
    const dateStr = (g && g.daily && g.daily.date) || MS.todayStr(), s = MS.seasonFor(dateStr).id;
    const baseOat = s === 'winter' ? -4 : s === 'thaw' ? 3 : 8;
    const oat = Math.round(baseOat - (f.y || 0) * 0.0065);
    const stormOff = f.inStorm ? -8 * U.clamp(f.inStorm, 0, 1) : 0;
    const baro = Math.round(1013 + (s === 'winter' ? 4 : s === 'thaw' ? 0 : -3) + stormOff);
    const fuelFlow = f.fuel > 0 ? Math.round((8 + 24 * (f.throttle || 0) + 3 * U.clamp(((f.engineTemp || 46) - 46) / 62, 0, 1)) * 10) / 10 : 0;
    const turn = U.clamp((f.yawRate || 0) * 0.55 + (f.roll || 0) * 0.55, -1, 1);
    return { season: s, oat, baro, fuelFlow, turn, pitchDeg: Math.round((f.pitch || 0) * 57.2958), bankDeg: Math.round((f.roll || 0) * 57.2958) };
  };

  // Export summary text for the debrief copy button (localized; clipboard write itself is guarded in main.js).
  MS.summaryText = function (G) {
    const r = G && G.report; if (!r) return '';
    const c = r.c, from = MS.apById(r.route.fromId), to = r.destAp || MS.apById(r.route.toId);
    const out = [];
    out.push('AURORA POST — ' + AP.L('db.title') + ' · ' + AP.D(c.name));
    out.push(AP.L('db.summary', { from: AP.D(from.name).toUpperCase(), to: AP.D(to.name).toUpperCase() }) + ' · RWY ' + to.rwyNum);
    out.push(AP.L('hud.time') + ' ' + U.fmtTime(r.time) + ' / ' + AP.L('db.par') + ' ' + U.fmtTimeT(r.par) + ' · ' + AP.L('db.grade') + ' ' + (r.crashed ? '—' : r.grade + ' (' + r.score + '/100)') + ' · ' + AP.L('hud.ring').replace(' {n}/{t}', '') + ' ' + r.ringsHit + '/' + r.totalGates + ' · ' + AP.L('hud.drop') + ' ' + r.dropsOk + '/' + r.dropNeeded);
    out.push(AP.L('pay.total') + ': ' + (r.total > 0 ? '+ ' : '') + U.comma(r.total) + ' c · ' + AP.L('pay.bank') + ': ' + U.comma(r.bankAfter) + ' c');
    (r.lines || []).forEach(ln => {
      const amt = ln.pts !== undefined ? '+' + ln.pts + ' ' + AP.L('pts') : (ln.amt < 0 ? '-' : '+') + U.comma(Math.abs(ln.amt)) + ' c';
      out.push('  ' + AP.L(ln.key, ln.args) + '  ' + amt);
    });
    if (r.league) out.push('League: P' + r.league.pos + '/' + r.league.of + ' · +' + r.league.pts + ' pts · ' + AP.L('pay.league') + ' total ' + r.league.youTotal);
    if (r.townId && D.AIRPORTS.some(a => a.id === r.townId)) out.push(AP.L('rep.title') + ': ' + AP.D((D.AIRPORTS.filter(a => a.id === r.townId)[0]).town || (D.AIRPORTS.filter(a => a.id === r.townId)[0]).name) + ' ' + AP.D(MS.repTierForPoints(r.townTotal || 0).def.name) + ' (' + (r.townTotal || 0) + ' pts)');
    return out.join('\n');
  };
  MS.morale = function (G, d) { const M = G.mission; if (!M) return; M.morale = U.clamp((M.morale === undefined ? 50 : M.morale) + d, 0, 100); };
  MS.apById = function (id) { for (let i = 0; i < D.AIRPORTS.length; i++) if (D.AIRPORTS[i].id === id) return D.AIRPORTS[i]; return D.AIRPORTS[0]; };
  MS.contractDone = function (p, c) { return p.done.indexOf(c.id) >= 0; };

  MS.nearestAirport = function (f) {
    let best = D.AIRPORTS[0], bd = 1e12;
    for (let i = 0; i < D.AIRPORTS.length; i++) {
      const a = D.AIRPORTS[i], d = Math.hypot(f.x - a.x, f.z - a.z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  };

  // Emergency landing sites: nearest lit strip OR ice strip, plus wind-layer / thermal helpers.
  MS.nearestSite = function (f) {
    let best = D.AIRPORTS[0], bd = 1e12; const all = D.AIRPORTS.concat(D.ICE_STRIPS || []);
    for (let i = 0; i < all.length; i++) { const a = all[i], d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd) { bd = d; best = a; } }
    return best;
  };
  MS.nearestIce = function (f) {
    let strip = null, bd = 1e12; (D.ICE_STRIPS || []).forEach(a => { const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd) { bd = d; strip = a; } });
    return { strip, distM: bd };
  };
  MS.rescueEligible = function (G, M, f, c) {
    M = M || (G && G.mission); f = f || (G && G.flight); c = c || (G && G.contract); if (!M || !f || !c) return false;
    return (f.fuel <= 25) || ((M.stormT || 0) >= 2) || ((f.inStorm || 0) > 0.12) || !!f.bingo || c.id === 'storm-front' || c.type === 'storm';
  };
  MS.windLayer = function (agl) {
    const Ls = D.WIND_LAYERS, a = Math.max(0, agl || 0);
    for (let i = 0; i < Ls.length; i++) if (a < Ls[i].top) return Object.assign({ idx: i }, Ls[i]);
    return Object.assign({ idx: Ls.length - 1 }, Ls[Ls.length - 1]);
  };
  MS.thermalAt = function (f) {
    let best = null, bth = 0;
    (D.THERMALS || []).forEach(th => {
      const dist = Math.hypot(f.x - th.x, f.z - th.z);
      if (dist < th.r && (f.agl || 0) < th.top) { const k = (1 - U.smooth(th.r * 0.42, th.r, dist)) * (1 - U.smooth(th.top * 0.72, th.top, f.agl || 0)); if (k > bth) { bth = k; best = th; } }
    });
    return { th: bth, def: best };
  };

  // ---------------- Route builder: quadratic Bezier from departure to 1.5 km finals, bent away from storms ----------------
  MS.buildRoute = function (c, idx) {
    const from = MS.apById(c.from), to = MS.apById(c.to);
    const p0 = { x: from.thrX + from.dirx * 760, z: from.thrZ + from.dirz * 760, y: from.elev + 118 };
    const p2 = { x: to.thrX - to.dirx * 1500, z: to.thrZ - to.dirz * 1500, y: to.elev + 112 };
    const mx = (p0.x + p2.x) / 2, mz = (p0.z + p2.z) / 2;
    const ddx = p2.x - p0.x, ddz = p2.z - p0.z, L = Math.hypot(ddx, ddz) || 1;
    const perp = [-ddz / L, ddx / L];
    let bend = c.bend || 400;
    // bend away from the storm centre if the default curve would cut through it
    const sDot = (c.storm ? (c.storm.x - mx) * perp[0] + (c.storm.z - mz) * perp[1] : 0);
    if (c.storm && ((bend > 0 && sDot > 0) || (bend < 0 && sDot < 0))) bend = -bend;
    const ctrl = { x: mx + perp[0] * bend, z: mz + perp[1] * bend, y: Math.max(p0.y, p2.y) + 92 };
    const curve = function (t) {
      const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
      return { x: a * p0.x + b * ctrl.x + d * p2.x, y: a * p0.y + b * ctrl.y + d * p2.y, z: a * p0.z + b * ctrl.z + d * p2.z };
    };
    const tangent = function (t) {
      const x = 2 * (1 - t) * (ctrl.x - p0.x) + 2 * t * (p2.x - ctrl.x);
      const z = 2 * (1 - t) * (ctrl.z - p0.z) + 2 * t * (p2.z - ctrl.z), l = Math.hypot(x, z) || 1;
      return [x / l, z / l];
    };
    const drops = (c.drops || []).slice().sort((a, b) => a.t - b.t), m = drops.length + 1;
    const counts = U.distribute(c.gates || 0, m), items = [];
    for (let i = 0; i < m; i++) {
      const a = i === 0 ? 0.1 : drops[i - 1].t + 0.075, b = i === m - 1 ? 0.94 : drops[i].t - 0.075;
      for (let k = 0; k < counts[i]; k++) {
        const t = counts[i] === 1 ? (a + b) / 2 : a + (b - a) * k / (counts[i] - 1);
        const P = curve(t), tg = tangent(t);
        const y = Math.max(P.y, T.groundAt(P.x, P.z) + 95, 72);
        items.push({ type: 'ring', x: P.x, y, z: P.z, nx: tg[0], nz: tg[1], r: 40, t });
      }
      if (i < m - 1) {
        const dr = drops[i], gy = T.groundAt(dr.x, dr.z);
        items.push({ type: 'drop', x: dr.x, z: dr.z, gy, y: gy + 2, t: dr.t, r: 105 });
      }
    }
    const land = { type: 'land', ap: to, x: to.thrX, z: to.thrZ, y: to.elev, t: 1 };
    items.push(land);
    const pts = [{ x: p0.x, z: p0.z }].concat(items.map(it => ({ x: it.x, z: it.z })));
    let dist = 0; for (let i = 1; i < pts.length; i++) dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    return { items, from, to, p0, p2, ctrl, curve, tangent, distNM: dist / 1852, gatesTotal: items.filter(it => it.type === 'ring').length,
      dropsTotal: items.filter(it => it.type === 'drop').length };
  };
  MS.meta = [];
  MS.initMeta = function () {
    MS.meta = D.CONTRACTS.map((c, i) => {
      const r = MS.buildRoute(c, i);
      // return leg + departure/approach dogleg estimate for the route board
      return { distNM: Math.round((r.distNM + 1.9) * 10) / 10, gates: r.gatesTotal, drops: r.dropsTotal };
    });
  };

  // Co-pilot radio log: short messages keyed into AP.I18N, newest last (the HUD shows the last three).
  MS.radio = function (G, key, args) {
    if (!G.radio) G.radio = [];
    G.radio.push({ key, args: args || {}, t: G.mission ? G.mission.time : 0 });
    if (G.radio.length > 6) G.radio.shift();
  };

  // ---------------- Aurora surge: a slow geomagnetic swell that brightens the northern lights ----------------
  // 96 s cycle with a smooth peak window; each contract shifts the phase so sorties peak at different times.
  // The live level drives the sky/sea/curtain brightness, the HUD AURORA meter and the surge-gate pay bonus.
  MS.surgeAt = function (t, contractIdx) {
    const c = D.CONTRACTS[contractIdx || 0];
    if (c && c.surgeLock) return { lvl: c.surgeLock, phase: 0.72 }; // surge-chain contracts are locked at peak
    const cyc = 96, ph = ((((t + (contractIdx || 0) * 29) % cyc) + cyc) % cyc) / cyc;
    const lvl = U.smooth(0.46, 0.62, ph) * (1 - U.smooth(0.82, 0.94, ph));
    return { lvl, phase: ph };
  };

  // ---------------- Rival ghost racer VESPER: deterministic pace along the same route ----------------
  MS.rivalTime = function (c, idx) { return Math.max(75, c.par * (0.97 + ((idx * 37) % 13) * 0.012)); };
  function buildRival(c, idx, route) {
    const pts = [], pushP = (x, y, z) => {
      if (pts.length) { const p = pts[pts.length - 1]; if (Math.hypot(x - p.x, z - p.z) < 30) { p.x = x; p.y = y; p.z = z; return; } }
      pts.push({ x, y, z });
    };
    pushP(route.from.thrX, route.from.elev + 30, route.from.thrZ);
    route.items.forEach(it => { if (it.type === 'ring') pushP(it.x, it.y, it.z); else if (it.type === 'drop') pushP(it.x, it.gy + 55, it.z); });
    const to = route.to;
    pushP(to.thrX - to.dirx * 340, to.elev + 22, to.thrZ - to.dirz * 340);
    pushP(to.thrX, to.elev + 4, to.thrZ);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = cum[cum.length - 1] || 1, rt = MS.rivalTime(c, idx), speed = total / rt;
    return { time: rt, pts, cum, total, speed, pos: { x: pts[0].x, y: pts[0].y, z: pts[0].z, yaw: 0, pitch: 0 }, planeArc: 0, rivalArc: 0, gapSec: 0 };
  }
  function rivalPosAt(r, time) {
    const d = U.clamp(time / r.time, 0, 1) * r.total; let i = 1; while (i < r.cum.length - 1 && r.cum[i] < d) i++;
    const a = r.pts[i - 1], b = r.pts[i], seg = Math.max(1, r.cum[i] - r.cum[i - 1]), k = U.clamp((d - r.cum[i - 1]) / seg, 0, 1);
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    return { x: U.lerp(a.x, b.x, k), y: U.lerp(a.y, b.y, k), z: U.lerp(a.z, b.z, k), yaw: Math.atan2(dx / L, -dz / L), pitch: U.clamp(Math.atan2(b.y - a.y, Math.max(30, Math.hypot(dx, dz))) * 0.6, -0.22, 0.22) };
  }
  function planeArcOn(r, f) {
    let best = 1e9, arc = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1;
      const k = U.clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / L2, 0, 1), px = a.x + dx * k, pz = a.z + dz * k, d = Math.hypot(f.x - px, f.z - pz);
      if (d < best) { best = d; arc = r.cum[i - 1] + Math.hypot(dx, dz) * k; }
    }
    return arc;
  }
  MS._rivalPosAt = rivalPosAt;

  // Ghost-race progress, radio milestones and the seeded mid-flight emergency events (sputter, birds, whiteout).
  function updateRivalAndEmg(G, M, f, c, dt) {
    const r = M.rivalOn === false ? null : M.rival;
    if (r) {
      r.rivalArc = U.clamp(M.time / r.time, 0, 1) * r.total;
      r.planeArc = planeArcOn(r, f); r.gapSec = (r.planeArc - r.rivalArc) / Math.max(1, r.speed);
      if (!M.rivalMid && r.planeArc > r.total * 0.45 && !f.crashed) { M.rivalMid = true; MS.radio(G, 'radio.rivalMid', { s: Math.abs(Math.round(r.gapSec)) }); MS.radio(G, r.gapSec >= 0 ? 'radio.wrenAhead' : 'radio.wrenBehind', { s: Math.abs(Math.round(r.gapSec)) }); MS.morale(G, r.gapSec >= 0 ? 5 : -3); }
      if (!M.staged && !M.rivalOverride) r.pos = rivalPosAt(r, M.time);
    }
    if (!M.emg) {
      if (!M.emgOn || f.onGround || f.landed || f.crashed || M.phase !== 'route') return;
      for (let i = 0; i < M.emgPlan.length; i++) {
        const p = M.emgPlan[i]; if (p.done || M.emg || M.time < p.t) continue;
        p.done = true; if (M.time > p.t + 25) continue;
        const fwd = [Math.sin(f.yaw), -Math.cos(f.yaw)], rgt = [Math.cos(f.yaw), Math.sin(f.yaw)];
        M.banner = { key: 'emg.' + p.type, until: M.time + 4.4 };
        if (p.type === 'sputter') { M.emg = { type: 'sputter', t: 0, dur: 6.5, lowT: 0 }; MS.radio(G, 'radio.emgSputter', {}); }
        else if (p.type === 'birds') {
          const side = (i + G.contractIdx) % 2 ? 1 : -1;
          M.emg = { type: 'birds', t: 0, ttl: 7, x: f.x + fwd[0] * 150 - rgt[0] * 85 * side, y: f.y + 4, z: f.z + fwd[1] * 150 - rgt[1] * 85 * side, vx: rgt[0] * 25 * side, vz: rgt[1] * 25 * side, hit: false };
          MS.radio(G, 'radio.emgBirds', {});
        } else { M.emg = { type: 'whiteout', t: 0, dur: 6.5, lvl: 0 }; MS.radio(G, 'radio.emgWhite', {}); }
      }
    }
    const em = M.emg; if (!em) return;
    em.t += dt;
    if (em.type === 'sputter') {
      if (f.throttle <= 0.55) em.lowT += dt; else em.lowT = Math.max(0, em.lowT - dt * 0.5);
      if (em.lowT >= 1.1) { M.emg = null; MS.event(M, 'good', 'ev.sputterFixed', {}); MS.radio(G, 'radio.emgOk', {}); G.toast('ok'); return; }
      if (em.t >= em.dur) { f.damage = Math.min(100, f.damage + 4); M.emg = null; MS.event(M, 'warn', 'ev.sputterEnd', {}); return; }
    } else if (em.type === 'birds') {
      em.x += em.vx * dt; em.z += em.vz * dt; em.y += Math.sin(M.time * 1.7) * 2 * dt;
      if (!em.hit && em.t > 0.8 && Math.hypot(f.x - em.x, f.z - em.z) < 26 && Math.abs(f.y - em.y) < 18) {
        em.hit = true; f.speed *= 0.86; f.damage = Math.min(100, f.damage + 6);
        MS.event(M, 'warn', 'ev.birdsHit', {}); MS.radio(G, 'radio.emgHit', {}); G.toast('warn'); M.banner = { key: 'emg.birdsHit', until: M.time + 3 };
      }
      if (em.t >= em.ttl) { if (!em.hit) MS.event(M, 'good', 'ev.birdsClear', {}); M.emg = null; }
    } else {
      const clear = f.agl < 110 ? 2.0 : 1.0; em.t += dt * (clear - 1); em.lvl = Math.sin(U.clamp(em.t / em.dur, 0, 1) * Math.PI);
      if (em.t >= em.dur) { M.emg = null; M.flags.whiteoutPass = true; MS.event(M, 'info', 'ev.whiteoutPass', {}); grantLive(G, 'whiteout_surv'); }
    }
  }

  // ---------------- Onboarding tutorial: first-flight guided prompts (throttle -> climb -> rings -> landing) ----------------
  // Non-blocking HUD prompts; T skips an active run or replays from step 0 when finished/idle, and the pause (help) overlay has a replay/skip button.
  MS.startTutorial = function (G, step) {
    const M = G && G.mission; if (!M) return null;
    M.tut = { active: true, step: step || 0, t: 0, done: false, skipped: false, completed: false };
    return M.tut;
  };
  MS.finishTutorial = function (G, skipped) {
    const M = G && G.mission, p = G && G.profile; if (!M) return false;
    if (M.tut) { M.tut.active = false; M.tut.done = true; M.tut.skipped = !!skipped; M.tut.completed = !skipped; }
    if (p) { p.tutorialDone = true; if (!G.noSave) MS.saveProfile(p); }
    return true;
  };
  MS.skipTutorial = function (G) { return MS.finishTutorial(G, true); };
  MS.replayTutorial = function (G) { return MS.startTutorial(G, 0); };
  function updateTutorial(G, M, f, dt) {
    const tut = M.tut;
    if (!tut || !tut.active || M.free || M.lesson) return;
    tut.t = (tut.t || 0) + dt;
    if (f.crashed) return;
    const setStep = (ns) => { if (ns !== tut.step) { tut.step = ns; tut.t = 0; if (G.toast) G.toast('ok'); } };
    if (tut.step <= 0 && (f.throttle > 0.3 || f.groundSpeed > 5 || !f.onGround)) setStep(1);
    if (tut.step <= 1 && !f.onGround && (f.agl > 16 || f.airTime > 0.6)) setStep(2);
    if (tut.step <= 2 && (M.ringsHit >= 1 || M.landing || f.landed)) setStep(3);
    if (tut.step >= 3 && (f.landed || M.phase === 'rollout' || M.phase === 'done')) MS.finishTutorial(G, false);
  }
  MS.tickTutorial = updateTutorial;

  // ---------------- Sortie start ----------------
  MS.startSortie = function (G, idx, opts) {
    opts = opts || {};
    const c = D.CONTRACTS[idx], from = MS.apById(c.from);
    G.contractIdx = idx; G.contract = c;
    const route = MS.buildRoute(c, idx);
    MS.ensureUpgrades(G.profile); if (G.profile.settings) MS.ensureSettings(G.profile);
    const fuelLoad = opts.fuelLoad !== undefined ? opts.fuelLoad : MS.plannedFuel(G.profile);
    const damage = opts.damage !== undefined ? opts.damage : G.profile.damage;
    G.flight = F.create(from, c, G.profile.upgrades, fuelLoad, damage, G.profile.wear || 0);
    const fgS = MS.fuelGrade(G.profile, G.profile.fuelGrade);
    G.flight.landingLight = true;
    const M = {
      idx: 0, items: route.items, route, time: 0, phase: 'route', landing: false, destAp: route.to,
      diverted: false, landedOther: false, landedAp: null, nearest: null, nearRing: false,
      ringsHit: 0, missCount: 0, dropsOk: 0, dropsBull: 0, dropAcc: [], dropPod: null,
      towerAnnounced: false, samples: [], events: [], lastSample: 0, intro: 6.5, finalizeTimer: 0,
      storm: c.storm ? { x: c.storm.x, z: c.storm.z, r: c.storm.r, intensity: c.storm.intensity, dx: c.storm.drift[0], dz: c.storm.drift[1] } : null,
      startDamage: damage, staged: !!opts.staged, flags: { icePeak: false, iceShed: false, dropPod: null }, dropCooldown: 0,
      totalGates: route.gatesTotal, dropNeeded: route.dropsTotal, iceHint: false,
      surgeGates: 0, surgeUp: false, surgeBonus: 0, gustCool: 0, gustPeak: c.wind.kt,
      rival: null, rivalOverride: null, rivalMid: false, emgOn: !!opts.events, emg: null, emgPlan: [], banner: null
    };
    G.mission = M; G.flight.landingLight = true; G.lesson = null; G.freeFlight = false;
    M.morale = 50; M.diff = MS.diff(G); M.lampsTier = MS.upTier(G.profile, 'lamps'); M.streak = 0; M.bestStreak = 0; M.streakPts = 0; G.achToast = null;
    M.navOnT = 0; M.turbMax = 0; M.cargoDef = MS.cargoOf(c);
    M.stormT = 0; M.thermalT = 0; M.thermalCool = 0; M.inThermal = 0; M.thermalLift = 0; M.thermalDef = null;
    G.navIdx = Math.max(0, D.NAV.findIndex(nb => nb.id === c.from)); G.morse = null; G.navNext = 1.0; // default VOR tuned to departure station
    M.festivalRings = 0; M.festivalUp = false; M.cells = MS.cellsFor(idx); M.cellState = { inCell: false, threadT: 0, threads: 0 }; M.effStorm = null;
    M.rival = buildRival(c, idx, route); M.rival.pos = rivalPosAt(M.rival, 0);
    if (M.emgOn) {
      const er = U.rng(9100 + idx * 131), order = ['sputter', 'birds', 'whiteout'], rot = idx % 3;
      (M.diff.list || [0.30, 0.52, 0.74]).forEach((k, i) => M.emgPlan.push({ t: Math.round(c.par * (k + (er() - 0.5) * 0.05)), type: order[(i + rot) % 3], done: false }));
      M.emgPlan.sort((a, b) => a.t - b.t);
    }
    // Rescue missions: occasional distress-beacon side objective on odd-numbered live contracts (never required for the route)
    M.side = null;
    if (opts.events && !opts.staged && (idx % 2 === 1)) {
      const site = D.DISTRESS_SITES[Math.floor(idx / 2) % D.DISTRESS_SITES.length];
      M.side = { active: false, done: false, failed: false, t: Math.round(c.par * 0.38), site, dropDist: 0, spawnT: 0 };
    }
    M.hotT = 0; M.coldT = 0; M.carbOnT = 0; M.peakEngineT = 46; M.skyAcc = {}; M.skySeen = {}; M.skyCount = 0; M.sky = null;
    M.spotted = {};
    M.atc = { step: 0, done: { taxi: false, takeoff: false, approach: false, landing: false }, approachIssued: false, landingIssued: false, pattern: false };
    M.passenger = MS.passengerFor(idx); M.comfort = M.passenger ? 100 : null;
    M.fuelGrade = fgS.id; M.burnMul = fgS.burnMul; M.tankered = opts.fuelLoad === undefined && !!G.profile.tankering; M.fuelPrice = MS.fuelPrice(G.profile, c.from, fgS.id); M.reservePct = MS.reserveFor(c);
    const fcW = MS.forecastFor((G.daily && G.daily.date) || MS.todayStr(), idx)[G.profile.flightDay || 0] || { dir: c.wind.dir, kt: c.wind.kt, tailwindKt: 0 };
    M.windDay = G.profile.flightDay || 0; M.windDir = fcW.dir; M.windKt = fcW.kt; M.windTail = fcW.tailwindKt || 0; M.gustPeak = M.windKt;
    M.auroraShots = []; M.auroraCool = 0; M.reserveWarned = false;
    M.tut = (!opts.staged && G.profile && G.profile.tutorialDone === false) ? { active: true, step: 0, t: 0, done: false, skipped: false, completed: false } : null;
    G.radio = [];
    MS.event(M, 'info', 'ev.start', { ap: AP.D(from.name), rwy: from.rwyNum });
    MS.radio(G, 'radio.ground', { rwy: from.rwyNum, wd: M.windDir, wk: String(M.windKt).padStart(2, '0') });
    if (!opts.staged) { MS.radio(G, 'radio.rivalStart', {}); MS.radio(G, 'radio.atcTaxi', { rwy: from.rwyNum, wd: M.windDir, wk: String(M.windKt).padStart(2, '0') }); }
    if (G.profile.sortPending > 0 && !opts.staged) MS.radio(G, 'radio.wrenSort', { n: G.profile.sortPendingCount || 0, p: G.profile.sortPending });
    if (M.passenger && !opts.staged) MS.radio(G, 'radio.paxBoard', { n: AP.D(M.passenger.name), q: AP.D(M.passenger.quote) });
    MS.sample(M, G.flight, true);
    G.state = 'flight'; G.paused = false; G.bigMap = false; G.viewMode = G.viewMode || 'chase';
    G.lookYaw = 0; G.lookPitch = 0; G.camRig = null; G.rolloutDone = false; G.dropRequested = false;
    return M;
  };
  MS.event = function (M, type, key, args) {
    M.events.push({ t: M.time, type, key, args: args || {} });
    if (M.events.length > 80) M.events.shift();
  };

  // ---------------- Free Flight sandbox: no timer or fuel pressure, all islands, optional VESPER ghost ----------------
  MS.startFree = function (G) {
    const c = { id: 'free-flight', type: 'gates', name: { en: 'Free Flight', zh: '自由飞行' }, desc: { en: 'Sandbox', zh: '沙盒' }, pay: 0, par: 3600, cargo: 0, wind: { dir: 250, kt: 6 }, gates: 0, drops: [], bend: 400, storm: null };
    G.contractIdx = 0; G.contract = c;
    MS.ensureUpgrades(G.profile);
    G.flight = F.create(MS.apById('haven'), c, G.profile.upgrades, 100, 0, G.profile.wear || 0); G.flight.landingLight = true;
    const haven = MS.apById('haven'), r0 = MS.buildRoute(D.CONTRACTS[0], 0);
    const M = {
      idx: 0, items: [], route: { items: [], from: haven, to: haven, gatesTotal: 0, dropsTotal: 0 }, time: 0, phase: 'free', landing: false, destAp: haven,
      diverted: false, landedOther: false, landedAp: null, nearest: null, nearRing: false, ringsHit: 0, missCount: 0, dropsOk: 0, dropsBull: 0, dropAcc: [], dropPod: null,
      towerAnnounced: true, samples: [], events: [], lastSample: 0, intro: 0, finalizeTimer: 0, storm: null, startDamage: 0, staged: false,
      flags: { icePeak: false, iceShed: false }, dropCooldown: 0, totalGates: 0, dropNeeded: 0, surgeGates: 0, surgeUp: false, gustCool: 0, gustPeak: 6,
      rival: buildRival(D.CONTRACTS[0], 0, r0), rivalOverride: null, rivalMid: true, rivalOn: false, emgOn: false, emg: null, emgPlan: [], banner: null,
      free: true, freeStop: 0, lesson: null
    };
    M.rival.pos = rivalPosAt(M.rival, 0);
    G.mission = M; G.radio = []; G.freeFlight = true; G.lesson = null;
    MS.radio(G, 'radio.free', {});
    M.spotted = {}; M.atc = null; M.passenger = null; M.comfort = null; M.reservePct = 12; M.fuelPrice = 1.2; M.burnMul = 1; M.tankered = false; M.auroraShots = []; M.auroraCool = 0; M.fuelGrade = 'avgas';
    G.navIdx = 0; M.navOnT = 0; M.turbMax = 0; M.cargoDef = null; G.morse = null; G.navNext = 1.0;
    M.stormT = 0; M.thermalT = 0; M.thermalCool = 0; M.inThermal = 0; M.thermalLift = 0; M.thermalDef = null;
    G.state = 'flight'; G.paused = false; G.bigMap = false; G.viewMode = G.viewMode || 'chase'; G.lookYaw = 0; G.lookPitch = 0; G.camRig = null; G.dropRequested = false;
    return M;
  };
  MS.toggleFreeRival = function (G) {
    const M = G.mission; if (!M || !M.free) return false;
    M.rivalOn = !M.rivalOn;
    if (M.rivalOn) { M.rival.pos = rivalPosAt(M.rival, M.time); MS.radio(G, 'radio.rivalFreeOn', {}); } else MS.radio(G, 'radio.rivalFreeOff', {});
    return M.rivalOn;
  };

  // ---------------- Flight School: five guided lessons reusing contract sandboxes with live checklist steps ----------------
  function updateLesson(G, M, f, dt) {
    const ls = M.lesson, def = ls.def;
    if (ls.done) { ls.passT += dt; return; }
    if (f.crashed) {
      if (!ls.failed) { ls.failed = true; ls.failT = 0; MS.radio(G, 'lesson.fail', {}); G.toast('warn'); }
      ls.failT += dt; if (ls.failT > 2.4) MS.startLesson(G, ls.id);
      return;
    }
    const step = def.steps[ls.step]; if (!step) return;
    let ok = false;
    switch (step.id) {
      case 'thr': ok = f.throttle >= 0.8; break;
      case 'lift': ok = !f.onGround && f.speed > 24; break;
      case 'climb': ok = !f.onGround && f.agl >= 140; break;
      case 'gate1': ok = M.ringsHit >= 1; break;
      case 'gate2': ok = M.ringsHit >= 2; break;
      case 'iceUp': ok = f.peakIce >= 0.25; break;
      case 'iceShed': ok = f.peakIce >= 0.25 && f.ice <= 0.1; break;
      case 'glide': { const li = MS.landingInfo(G); ok = !!li && !f.onGround && li.distThr < 175 && f.agl < 48; break; }
      case 'land': ok = !!f.landed && !!f.touchdown && !f.touchdown.rough && f.touchdown.grade !== 'F' && f.touchdown.grade !== 'D'; break;
      case 'sputter': { if (M.emg && M.emg.type === 'sputter') ls.flags.sawSputter = true; ok = ls.flags.sawSputter && !M.emg && M.events.some(e => e.key === 'ev.sputterFixed'); break; }
      case 'safe': if (ls.step >= 1) { ls.flags.safeT += dt; ok = !f.onGround && f.agl > 60 && ls.flags.safeT > 2.2; } break;
    }
    if (!ok) return;
    ls.step++;
    if (ls.step < def.steps.length) MS.radio(G, step.key, {});
    else {
      ls.done = true; ls.passT = 0; G.toast('ring', 5);
      MS.radio(G, 'lesson.pass', { c: def.reward });
      const p = G.profile; p.money += def.reward; if (p.lessons.indexOf(def.id) < 0) p.lessons.push(def.id);
      if (!G.noSave) MS.saveProfile(p);
    }
  }
  MS.startLesson = function (G, id) {
    const def = D.LESSONS.filter(l => l.id === id)[0] || D.LESSONS[0];
    MS.startSortie(G, def.contract, { events: false, fuelLoad: 100 });
    const M = G.mission, f = G.flight, c = G.contract;
    G.freeFlight = false; M.intro = 0; M.phase = 'route'; M.diff = { wind: 1, ice: 1, events: 0, pay: 1, list: [] }; M.emgPlan = []; // lessons stay calm & standard
    const ls = { id: def.id, def, step: 0, done: false, passT: 0, failT: 0, failed: false, flags: { sawSputter: false, safeT: 0 } };
    M.lesson = ls; G.lesson = ls; M.tut = null;
    if (def.setup === 'gates') {
      const r1 = M.items[0]; f.x = r1.x - r1.nx * 285; f.z = r1.z - r1.nz * 285; f.y = r1.y + 1.2; f.yaw = Math.atan2(r1.nx, -r1.nz); f.pitch = 0.02; f.roll = 0;
      f.speed = 62; f.groundSpeed = 62; f.throttle = 0.55; f.gearDown = false; f.gear = 0; f.flaps = 0; f.onGround = false; f.landed = false; f.airTime = 20; f.landingLight = true;
      f.agl = f.y - AP.PLANE_H - AP.Terrain.groundAt(f.x, f.z); f.crashed = false; f.stall = false; f.ice = 0; f.damage = 0;
      baseWind(f, c.wind); syntheticTrails(f, 28);
    } else if (def.setup === 'storm') {
      const s2 = M.storm, gy = AP.Terrain.groundAt(s2.x, s2.z);
      f.x = s2.x; f.z = s2.z; f.y = gy + AP.PLANE_H + 330; f.yaw = U.rad(75); f.pitch = 0.03; f.roll = 0; f.speed = 58; f.groundSpeed = 58; f.throttle = 0.55;
      f.gearDown = false; f.gear = 0; f.onGround = false; f.landed = false; f.airTime = 30; f.landingLight = true; f.agl = 330; f.ice = 0.04; f.peakIce = 0.04; f.crashed = false; f.stall = false; f.damage = 0;
      baseWind(f, c.wind); syntheticTrails(f, 24);
    } else if (def.setup === 'landing') {
      const dst = MS.apById('kestrel'); M.destAp = dst; M.idx = M.items.length - 1; M.phase = 'route'; M.landing = true; M.towerAnnounced = true; M.ringsHit = M.totalGates;
      const d = 360; f.x = dst.thrX - dst.dirx * d; f.z = dst.thrZ - dst.dirz * d; f.y = dst.elev + AP.PLANE_H + 0.4 + d * Math.tan(U.rad(3.1));
      f.yaw = U.rad(dst.hdg); f.pitch = 0.012; f.roll = 0.02; f.speed = 38; f.throttle = 0.34; f.fuel = 100; f.fuelLoad = 100; f.fuelUsed = 0; f.engineTemp = 70; f.flaps = 3; f.gearDown = true; f.gear = 1;
      f.onGround = false; f.landed = false; f.airTime = 20; f.landingLight = true; f.vy = -2.0; f.agl = f.y - AP.PLANE_H - dst.elev; f.crashed = false; f.stall = false; f.damage = 0; f.ice = 0.06; f.gustKt = 11;
      baseWind(f, c.wind);
    } else if (def.setup === 'emergency') {
      f.x = 1520; f.z = 680; f.y = 235; f.yaw = U.rad(36); f.pitch = 0.02; f.roll = 0; f.speed = 60; f.groundSpeed = 60; f.throttle = 0.8; f.gearDown = false; f.gear = 0;
      f.onGround = false; f.landed = false; f.airTime = 20; f.landingLight = true; f.agl = f.y - AP.PLANE_H - AP.Terrain.groundAt(f.x, f.z); f.crashed = false; f.stall = false; f.damage = 0; f.ice = 0;
      baseWind(f, c.wind); syntheticTrails(f, 24);
      M.emg = { type: 'sputter', t: 0, dur: 14, lowT: 0 };
    }
    G.radio = []; MS.radio(G, 'lesson.start.' + def.id, {});
    G.state = 'flight'; G.paused = false; G.bigMap = false; G.viewMode = 'chase'; G.camRig = null; G.lookYaw = 0; G.lookPitch = 0; G.dropRequested = false;
    return ls;
  };
  MS.sample = function (M, f, force) {
    if (!force && M.samples.length > 0 && M.time - M.samples[M.samples.length - 1].t < 0.39) return;
    M.samples.push({ t: M.time, x: f.x, z: f.z, altFt: f.y * 3.28084, spdKt: f.speed * 1.94384 });
    if (M.samples.length > 1500) M.samples.splice(0, 100);
  };
  MS.towerMsg = function (G, ap) {
    const M = G.mission;
    if (M.towerAnnounced) return;
    M.towerAnnounced = true;
    MS.event(M, 'info', 'ev.tower', { rwy: ap.rwyNum, ap: AP.D(ap.name) });
    MS.radio(G, 'radio.tower', { ap: AP.D(ap.name), rwy: ap.rwyNum });
    MS.radio(G, 'radio.wrenClear', {});
    if (M.atc) { M.atc.landingIssued = true; MS.radio(G, 'radio.atcLanding', { ap: AP.D(ap.name), rwy: ap.rwyNum }); }
  };

  // Player-initiated divert (V): retarget the nearest lit strip and skip remaining gates.
  MS.divert = function (G) {
    const M = G.mission, f = G.flight;
    if (!M || !f || f.crashed || f.landed || M.phase === 'done') return false;
    const near = MS.nearestSite(f);
    if (M.diverted && M.destAp.id === near.id) return false;
    M.diverted = true; M.destAp = near; M.towerAnnounced = false;
    while (M.idx < M.items.length - 1) M.idx++;
    M.landing = true;
    MS.event(M, 'warn', 'ev.divert', { ap: AP.D(near.name) });
    MS.radio(G, 'radio.divert', { ap: AP.D(near.name), rwy: near.rwyNum });
    MS.towerMsg(G, near);
    return true;
  };

  // Landing guidance for the HUD, PAPI and localizer: geometry relative to the active destination runway.
  MS.landingInfo = function (G) {
    const M = G.mission, f = G.flight, ap = M ? M.destAp : null;
    if (!ap || !f) return null;
    const dx = f.x - ap.thrX, dz = f.z - ap.thrZ;
    const u = dx * ap.dirx + dz * ap.dirz, v = dx * ap.rx + dz * ap.rz;
    const distThr = -u; // positive when still before the threshold
    const alt = Math.max(0, f.y - AP.PLANE_H - ap.elev);
    const angle = Math.atan2(alt, Math.max(40, distThr)) * 180 / Math.PI;
    const idealDeg = 3.2, idealAlt = Math.max(0, distThr) * Math.tan(U.rad(idealDeg)) + 2.4;
    const gsDev = alt - idealAlt;               // metres above glide path (+ = high)
    const locDev = v;                           // metres right of centreline (+ = right)
    const ths = [idealDeg - 0.9, idealDeg - 0.3, idealDeg + 0.3, idealDeg + 0.9];
    const papi = ths.map(t => angle > t);
    return { ap, distThr, alt, angle, idealDeg, gsDev, locDev, papi, distNM: Math.max(0, distThr) / 1852,
      wRel: F.windRel(f), localizer: Math.atan2(v, Math.max(100, distThr)) * 57.2958 };
  };

  // Current objective summary (used by HUD top bar, markers and minimap).
  MS.objective = function (G) {
    const M = G.mission, f = G.flight;
    if (!M) return null;
    if (M.free) return { kind: 'free', key: 'obj.free', args: {}, label: AP.L('obj.free') };
    if (M.phase === 'done') return { kind: 'done', key: 'obj.done' };
    if (M.phase === 'rollout') return { kind: 'rollout', key: 'obj.rollout', x: f.x, y: f.y, z: f.z, dist: 0 };
    const it = M.items[M.idx];
    if (it.type === 'ring') {
      const dx = it.x - f.x, dz = it.z - f.z, dist = Math.hypot(dx, dz, it.y - f.y);
      return { kind: 'ring', item: it, n: M.ringsHit + 1, t: M.totalGates, x: it.x, y: it.y, z: it.z, dist, distNM: dist / 1852,
        bearing: U.bearingTo(dx, dz), key: 'obj.ring', args: { n: M.ringsHit + 1, t: M.totalGates }, label: AP.L('hud.ring', { n: M.ringsHit + 1, t: M.totalGates }) };
    }
    if (it.type === 'drop') {
      const dx = it.x - f.x, dz = it.z - f.z, dist = Math.hypot(dx, dz);
      return { kind: 'drop', item: it, x: it.x, y: it.y + 26, z: it.z, dist, distNM: dist / 1852, bearing: U.bearingTo(dx, dz),
        dh: dist, agl: f.agl, inRange: dist <= 105 && f.agl <= 95 && !f.crashed && !f.onGround, key: 'obj.drop', args: {}, label: AP.L('hud.drop') };
    }
    const ap = M.destAp, dx = ap.thrX - f.x, dz = ap.thrZ - f.z, dist = Math.hypot(dx, dz);
    return { kind: 'land', item: it, x: ap.thrX, y: ap.elev + 6, z: ap.thrZ, dist, distNM: dist / 1852, bearing: U.bearingTo(dx, dz), ap,
      key: 'obj.land', args: { ap: AP.D(ap.name), rwy: ap.rwyNum }, label: AP.D(ap.name) + ' · ' + AP.L('lp.rwy', { rwy: ap.rwyNum }) };
  };

  // ---------------- In-flight update ----------------
  MS.update = function (G, dt) {
    const M = G.mission, f = G.flight, c = G.contract;
    if (!M || !f || M.phase === 'done') return;
    updateTutorial(G, M, f, dt);
    M.time += dt; M.lastSample += dt; M.dropCooldown = Math.max(0, M.dropCooldown - dt);
    if (M.intro > 0) M.intro -= dt;
    if (M.storm) { M.storm.x += M.storm.dx * dt; M.storm.z += M.storm.dz * dt; }
    // aurora surge envelope: radio announces when the swell rises over the coast and when it eases off again
    const surgeNow = MS.surgeAt(M.time, G.contractIdx).lvl;
    if (!M.surgeUp && surgeNow > 0.55) { M.surgeUp = true; MS.radio(G, 'radio.surgeUp', {}); MS.radio(G, 'radio.wrenSurge', {}); }
    else if (M.surgeUp && surgeNow < 0.25) { M.surgeUp = false; MS.radio(G, 'radio.surgeDown', {}); }
    // harbour festival: fireworks launch over the towns while the surge peaks; burst rings pay a small bonus
    if (M.festivalUp !== true && surgeNow > 0.55 && !M.free && !M.lesson) { M.festivalUp = true; MS.radio(G, 'radio.festival', {}); }
    else if (M.festivalUp && surgeNow < 0.25) M.festivalUp = false;
    // control input from main; automatic gentle braking once landed / when parked
    const inp = { pitch: G.ctl.pitch, roll: G.ctl.roll, yaw: G.ctl.yaw, throttle: G.ctl.throttle, brake: G.ctl.brake };
    if (f.onGround) {
      if (f.landed) inp.brake = true;
      else if (G.ctl.throttle <= 0 && f.groundSpeed < 2.0) inp.brake = true;
    }
    const emgPow = (M.emg && M.emg.type === 'sputter') ? (0.52 + 0.16 * Math.sin(M.time * 21)) : 1;
    const wMul = M.diff ? M.diff.wind : 1, iMul = M.diff ? M.diff.ice : 1;
    // weather radar storm cells: pick whichever drifting cell / moving front grips the aircraft most strongly
    let effStorm = M.storm || null, effBest = 0;
    if (M.storm) { const d0 = Math.hypot(f.x - M.storm.x, f.z - M.storm.z); effBest = (1 - U.smooth(M.storm.r * 0.52, M.storm.r * 1.04, d0)) * M.storm.intensity; }
    if (M.cells) for (let ci = 0; ci < M.cells.length; ci++) { const cell = M.cells[ci], cp = MS.cellAt(cell, M.time), dc = Math.hypot(f.x - cp.x, f.z - cp.z), inf = (1 - U.smooth(cell.r * 0.52, cell.r * 1.04, dc)) * cell.intensity; if (inf > effBest) { effBest = inf; effStorm = { x: cp.x, z: cp.z, r: cell.r, intensity: cell.intensity }; } }
    M.effStorm = effStorm;
    const wl = MS.windLayer(f.agl);
    const wDirU = M.windDir !== undefined ? M.windDir : c.wind.dir, wKtU = M.windKt !== undefined ? M.windKt : c.wind.kt;
    F.update(f, inp, dt, { wind: { dir: wDirU + wl.dirOff, kt: wKtU * wMul * wl.mul }, storm: effStorm, time: M.time, cargo: c.cargo, power: emgPow, free: !!M.free, iceMul: iMul, heavy: M.cargoDef && M.cargoDef.heavy ? 1 : 0, burnMul: M.burnMul || 1 });
    M.windLayer = wl.id;
    updateRivalAndEmg(G, M, f, c, dt);
    // plane systems timers: hot/cold exposure and peak temperature feed the maintenance line & gauges
    M.auroraCool = Math.max(0, (M.auroraCool || 0) - dt);
    if (M.passenger && M.comfort !== null && !f.crashed) {
      const rollAbs = Math.abs(f.roll || 0), turbP = f.turb || 0; let dC = 0;
      if (turbP > 0.32) dC -= (turbP - 0.28) * 15 * dt;
      if (rollAbs > 0.30) dC -= (rollAbs - 0.28) * 20 * dt;
      if (dC === 0 && turbP < 0.15 && rollAbs < 0.16 && !f.onGround) dC += 0.5 * dt;
      M.comfort = U.clamp(M.comfort + dC, 0, 100);
      if (M.comfort < 65 && !M.flags.paxUneasy) { M.flags.paxUneasy = true; MS.radio(G, 'radio.paxUneasy', { n: AP.D(M.passenger.name) }); }
      if (M.comfort < 35 && !M.flags.paxAlarm) { M.flags.paxAlarm = true; MS.radio(G, 'radio.paxAlarm', { n: AP.D(M.passenger.name) }); }
    }
    if (!f.crashed && !f.landed && M.reservePct && f.fuel <= M.reservePct && !M.flags.reserveWarn) { M.flags.reserveWarn = true; if (!M.free) { MS.event(M, 'warn', 'ev.reserve', { p: Math.round(f.fuel), r: M.reservePct }); MS.radio(G, 'radio.wrenReserve', {}); } }
    M.peakEngineT = Math.max(M.peakEngineT || 0, f.engineTemp || 0);
    if (f.engineTemp > 104) M.hotT = (M.hotT || 0) + dt;
    if (f.engineTemp < 52 && !f.carbHeat) M.coldT = (M.coldT || 0) + dt;
    if (f.carbHeat) M.carbOnT = (M.carbOnT || 0) + dt;
    // rescue side objective: distress beacon goes live mid-route — divert and drop supplies inside the lit zone
    if (M.side && !M.side.active && !M.side.done && !M.side.failed && !M.free && !M.lesson && M.phase === 'route' && !f.crashed && !f.landed && M.time >= M.side.t) {
      M.side.active = true; M.side.spawnT = M.time;
      MS.event(M, 'warn', 'ev.distress', { ap: AP.D(M.side.site.name) });
      MS.radio(G, 'radio.distress', { ap: AP.D(M.side.site.name) }); MS.radio(G, 'radio.wrenDistress', { ap: AP.D(M.side.site.name) }); G.toast('warn');
    }
    // thermal columns: gentle free lift over the islands (visible shimmer + circling birds in the renderer)
    M.thermalCool = Math.max(0, (M.thermalCool || 0) - dt);
    const thNow = MS.thermalAt(f);
    if (!f.crashed && !f.landed && !f.onGround && thNow.th > 0.04) {
      const lift = thNow.th * (2.15 + 0.35 * Math.sin(M.time * 1.4));
      f.y += lift * dt; f.vy = (f.vy || 0) + lift * 0.2 * dt;
      M.inThermal = thNow.th; M.thermalLift = lift; M.thermalDef = thNow.def;
      if (thNow.th > 0.12) M.thermalT = (M.thermalT || 0) + dt;
      if (M.thermalCool <= 0) { M.thermalCool = 22; M.flags.thermalSeen = true; MS.event(M, 'good', 'ev.thermal', { ap: AP.D(thNow.def.name) }); MS.radio(G, 'radio.wrenThermal', {}); MS.morale(G, 4); }
    } else { M.inThermal = 0; M.thermalLift = 0; }
    if (!f.crashed && !f.onGround && ((f.inStorm || 0) > 0.05 || (f.turb || 0) > 0.45)) M.stormT = (M.stormT || 0) + dt;
    // night sky events: timed windows each sortie; radio announcement on entry, small bonus for witnessing >= 2.5 s airborne
    if (!M.free && !M.lesson) {
      const ske = MS.skyEventAt(M.time, G.contractIdx, c.par); M.sky = ske ? ske.def.id : null;
      if (ske) {
        if (!M.flags['sky_' + ske.def.id]) { M.flags['sky_' + ske.def.id] = true; MS.radio(G, ske.def.radio, {}); MS.event(M, 'info', 'ev.sky', { e: AP.D(ske.def.name) }); }
        if (!f.onGround && !f.landed && !f.crashed) {
          M.skyAcc[ske.def.id] = (M.skyAcc[ske.def.id] || 0) + dt;
          if (M.skyAcc[ske.def.id] >= 2.5 && !M.skySeen[ske.def.id]) {
            M.skySeen[ske.def.id] = true; M.skyCount = (M.skyCount || 0) + 1;
            MS.event(M, 'good', 'ev.skySeen', { e: AP.D(ske.def.name) });
            MS.radio(G, 'radio.skyBonus', { e: AP.D(ske.def.name) }); MS.morale(G, 4); G.toast('ok');
          }
        }
      }
    }
    if (!M.free && !M.lesson) {
      M.turbMax = Math.max(M.turbMax || 0, f.turb || 0);
      // beacon-guided arrival tracking: tuned VOR matches destination and the aircraft stays inside the localiser corridor
      const nb = D.NAV[((G.navIdx || 0) % D.NAV.length)];
      if (M.destAp && nb && nb.ap === M.destAp.id && (M.phase === 'route' || M.landing)) {
        const dxT = f.x - M.destAp.thrX, dzT = f.z - M.destAp.thrZ, dThr = -(dxT * M.destAp.dirx + dzT * M.destAp.dirz), locV = dxT * M.destAp.rx + dzT * M.destAp.rz;
        if (dThr > 15 && dThr < 900 && Math.abs(locV) < 24) M.navOnT = (M.navOnT || 0) + dt;
      }
    }
    // storm-cell entry warnings + storm threading bonus tracking (inside any front/cell for >= 1.2 s)
    if (M.cellState && !M.free && !M.lesson && !f.crashed) {
      const cs = M.cellState, inn = f.inStorm || 0;
      if (inn > 0.12) {
        cs.threadT += dt;
        if (!cs.inCell) { cs.inCell = true; MS.radio(G, 'radio.cellIn', {}); MS.radio(G, 'radio.wrenStorm', {}); MS.event(M, 'warn', 'ev.cellIn', {}); G.toast('warn'); }
      } else {
        if (cs.inCell) { cs.inCell = false; MS.radio(G, 'radio.cellOut', {}); MS.event(M, 'good', 'ev.cellOut', {}); }
        if (cs.threadT >= 1.2) { cs.threads++; MS.event(M, 'good', 'ev.stormThread', { n: cs.threads }); MS.radio(G, 'radio.cellThread', { n: cs.threads }); MS.radio(G, 'radio.wrenThreadStorm', { n: cs.threads }); MS.morale(G, 6); }
        cs.threadT = 0;
      }
    }
    if (M.free) {
      // sandbox: never finalize; reset on crash and relaunch after a 4 s stop on the ground
      if (f.crashed) { MS.startFree(G); return; }
      if (f.landed) { M.freeStop = (M.freeStop || 0) + (f.groundSpeed < 2 ? dt : 0); if (M.freeStop > 4) { MS.startFree(G); return; } } else M.freeStop = 0;
      if (M.lastSample >= 0.4) { M.lastSample = 0; MS.sample(M, f, true); }
      return;
    }
    if (M.lesson) {
      // lesson sandbox: ring gates still register, but contracts never finalize — the lesson checklist owns the outcome
      if (f.crashed) { updateLesson(G, M, f, dt); return; }
      const itL = M.items[M.idx];
      if (itL && itL.type === 'ring') {
        const dL = Math.hypot(itL.x - f.x, itL.y - f.y, itL.z - f.z);
        if (dL < itL.r + 14) {
          M.ringsHit++; M.nearRing = false; M.idx = Math.min(M.idx + 1, M.items.length - 1);
          MS.radio(G, 'radio.gate', { n: M.ringsHit, t: Math.max(M.totalGates, M.ringsHit), d: 2 }); G.toast('ring', M.ringsHit);
        }
      }
      updateLesson(G, M, f, dt);
      if (M.lastSample >= 0.4) { M.lastSample = 0; MS.sample(M, f, true); }
      return;
    }

    // --- crosswind gust front: radio warning on strong peaks (cooldown) and a one-time flight event ---
    M.gustCool = Math.max(0, (M.gustCool || 0) - dt);
    const gk = f.gustKt || 0, gPeak = Math.max(M.gustPeak || 0, gk);
    M.gustPeak = gPeak;
    const wrNow = F.windRel(f), xwAbs = Math.abs(wrNow.cross), excess = gk - wKtU;
    if (excess >= 3 && xwAbs >= 4 && M.gustCool <= 0 && !f.landed && !f.onGround) {
      M.gustCool = 11;
      MS.radio(G, 'radio.gust', { g: gk, x: Math.round(xwAbs) });
      if (!M.flags.gust) { M.flags.gust = true; MS.event(M, 'warn', 'ev.gust', { g: gPeak, x: Math.round(Math.max(xwAbs, 0)), side: AP.L(wrNow.cross >= 0 ? 'dir.right' : 'dir.left') }); G.toast('warn'); }
    }

    // --- consumed aircraft event flags ---
    const e = f.ev;
    if (e.lift) {
      MS.event(M, 'good', 'ev.liftoff', { ap: AP.D(MS.apById(c.from).name) }); G.toast('ok'); e.lift = false; MS.radio(G, 'radio.wrenLift', {}); MS.morale(G, 4);
      if (M.atc && M.atc.step < 2) M.atc.step = 2;
      if (M.atc && !M.atc.approachIssued) { M.atc.approachIssued = true; const apA = M.destAp || MS.apById(c.to); MS.radio(G, 'radio.atcApproach', { ap: AP.D(apA.name), rwy: apA.rwyNum }); }
    }
    if (e.overheat) { MS.event(M, 'warn', 'ev.overheat'); if (!M.flags.hotWarn) { M.flags.hotWarn = true; MS.radio(G, 'radio.wrenHot', {}); } MS.morale(G, -2); G.toast('warn'); e.overheat = false; }
    if (e.cold) { MS.event(M, 'warn', 'ev.cold'); if (!M.flags.coldWarn) { M.flags.coldWarn = true; MS.radio(G, 'radio.wrenCold', {}); MS.morale(G, -1); } G.toast('warn'); e.cold = false; }
    if (e.oilLow) { MS.event(M, 'warn', 'ev.oilLow'); if (!M.flags.oilWarn) { M.flags.oilWarn = true; MS.radio(G, 'radio.wrenOil', {}); MS.morale(G, -2); } G.toast('warn'); e.oilLow = false; }
    if (e.flameout) { MS.event(M, 'bad', 'ev.fuelOut'); G.toast('warn'); e.flameout = false; }
    if (e.bingo) { const near = MS.nearestSite(f); MS.event(M, 'warn', 'ev.bingo', { p: Math.round(f.fuel), ap: AP.D(near.name) }); MS.radio(G, 'radio.bingo', { ap: AP.D(near.name) }); MS.radio(G, 'radio.wrenLowFuel', {}); MS.radio(G, 'radio.wrenBingo', {}); MS.morale(G, -3); G.toast('warn'); e.bingo = false; }
    if (e.shed) {
      M.flags.iceShed = true; MS.event(M, 'good', 'ev.iceShed', { p: Math.round(f.ice * 100) }); G.toast('ok'); e.shed = false; MS.radio(G, 'radio.wrenIced', {}); MS.morale(G, 6); grantLive(G, 'ice_pilot');
    }
    if (f.ice > 0.45 && !M.flags.icePeak) { M.flags.icePeak = true; MS.event(M, 'warn', 'ev.icePeak', { p: Math.round(f.peakIce * 100) }); MS.radio(G, 'radio.ice', {}); MS.radio(G, 'radio.wrenIcing', {}); MS.morale(G, -4); G.toast('warn'); }
    if (f.bingo && !M.diverted) M.nearest = MS.nearestSite(f);

    // --- wildlife spotting: first airborne sighting per species logs radio/event/morale and persists in the logbook checklist ---
    if (!f.crashed && !f.landed && !f.onGround) {
      const wHit = MS.wildlifeAt(f); M.spotted = M.spotted || {};
      if (wHit && !M.spotted[wHit.def.id]) {
        M.spotted[wHit.def.id] = true;
        MS.event(M, 'good', 'ev.wild', { e: AP.D(wHit.def.name) });
        MS.radio(G, 'radio.wild_' + wHit.def.id, {}); MS.morale(G, 3); G.toast('ok');
        if (!M.staged && !G.shotStaged && G.profile && G.profile.stats) { const spc = G.profile.stats; if (!spc.species) spc.species = MS.speciesDefault(); spc.species[wHit.def.id] = (spc.species[wHit.def.id] || 0) + 1; }
      }
    }

    // --- crash / landing / rollout transitions ---
    if (f.crashed) {
      const reason = AP.L(f.crash.key, f.crash.params);
      MS.event(M, 'bad', 'ev.crashed', { reason });
      MS.sample(M, f, true); MS.finalize(G); return;
    }
    if (e.landed) {
      e.landed = false;
      const td = f.touchdown, ap = td.apId ? MS.apById(td.apId) : null;
      M.landedAp = ap; M.landing = false; M.phase = 'rollout'; M.finalizeTimer = 0; M.touchdownTime = M.time;
      const sideDir = AP.L(td.lateral >= 0 ? 'dir.right' : 'dir.left');
      const wg = td.grade || 'C'; MS.radio(G, (wg === 'A+' || wg === 'A') ? 'radio.wrenGradeA' : (wg === 'B' || wg === 'C') ? 'radio.wrenGradeB' : 'radio.wrenGradeC', { g: wg }); MS.morale(G, (wg === 'A+' || wg === 'A') ? 14 : (wg === 'B' || wg === 'C') ? 4 : -10);
      MS.event(M, 'info', 'ev.touchdown', { ap: ap ? AP.D(ap.name) : (AP.lang === 'zh' ? '场外' : 'rough ground'), sink: td.sink.toFixed(1), side: Math.abs(td.lateral).toFixed(1), sideDir });
      if (ap && !td.iceStrip && D.AIRPORTS.some(a => a.id === ap.id)) MS.radio(G, 'radio.mayor_' + ap.id, {});
      if (M.rival) {
        const bt = M.time <= M.rival.time, gapS = Math.abs(Math.round(M.time - M.rival.time));
        MS.radio(G, bt ? 'radio.rivalWin' : 'radio.rivalLose', { s: gapS });
        MS.event(M, bt ? 'good' : 'info', bt ? 'ev.rivalWin' : 'ev.rivalLose', { t: U.fmtTimeT(gapS) });
      }
      if (ap && ap.id !== M.destAp.id) M.landedOther = true;
      if (td && td.grade === 'A+' && ap && !td.iceStrip && !M.staged) G.ceremony = { apId: ap.id, t: M.time };
      if (M.passenger && M.comfort !== null) {
        const sgP = td ? td.grade : 'F'; let pen = sgP === 'A+' || sgP === 'A' ? 0 : sgP === 'B' ? 6 : sgP === 'C' ? 14 : sgP === 'D' ? 24 : 34;
        if (td && td.sink > 2.2) pen += 8; if (td && td.rough) pen += 10; if (td && td.iceStrip) pen += 8;
        M.comfort = U.clamp(M.comfort - pen, 0, 100);
        MS.radio(G, M.comfort >= 70 ? 'radio.paxGood' : M.comfort >= 40 ? 'radio.paxOk' : 'radio.paxRough', { n: AP.D(M.passenger.name) });
      }
      if (td && td.iceStrip && ap) {
        const rescue = MS.rescueEligible(G, M, f, c);
        M.flags.iceLanded = true; M.flags.rescueLanding = rescue;
        MS.event(M, 'warn', 'ev.iceStrip', { ap: AP.D(ap.name) });
        if (rescue) { MS.radio(G, 'radio.wrenIceRescue', {}); MS.event(M, 'good', 'ev.rescue', { ap: AP.D(ap.name) }); MS.morale(G, 8); G.toast('ok'); }
        else { MS.radio(G, 'radio.wrenIceLanded', {}); MS.morale(G, -4); G.toast('warn'); }
      }
      MS.sample(M, f, true);
    }
    if (M.phase === 'rollout') {
      M.finalizeTimer += dt;
      if (f.groundSpeed < 2.0 || M.finalizeTimer > 5.0) {
        const td = f.touchdown;
        MS.event(M, td.rough ? 'warn' : 'good', 'ev.vacated', { grade: td.grade });
        MS.sample(M, f, true); MS.finalize(G);
      }
      return;
    }

    // --- distress beacon side objective: Space inside the lit side zone drops emergency supplies ---
    if (M.side && M.side.active && !M.side.done && G.dropRequested && !f.onGround && !f.crashed && !f.landed) {
      const ss = M.side.site, sdh = Math.hypot(ss.x - f.x, ss.z - f.z);
      if (sdh <= 260 && f.agl <= 120) {
        G.dropRequested = false; M.side.done = true; M.side.active = false; M.side.dropDist = sdh;
        const sgy = T.groundAt(ss.x, ss.z);
        M.dropPod = { x: f.x, y: f.y - 2.2, z: f.z, vy: 1.5, t: 0, gy: sgy, tx: ss.x, tz: ss.z, sx: f.x, sz: f.z, landY: sgy, landed: false, landT: 0, side: true };
        MS.event(M, 'good', 'ev.distressOk', { ap: AP.D(ss.name), d: Math.round(sdh) });
        MS.radio(G, 'radio.distressOk', { d: Math.round(sdh) }); MS.radio(G, 'radio.wrenDistressOk', {});
        MS.morale(G, 10); G.toast('ring', 4); grantLive(G, 'good_samaritan');
      }
    }

    // --- objectives ---
    const it = M.items[M.idx], objKind = it.type;
    M.landing = objKind === 'land';
    if (objKind === 'ring') {
      const dist = Math.hypot(it.x - f.x, it.y - f.y, it.z - f.z);
      // surge-chain contracts: the gate only arms while the aurora surge is above the peak threshold
      if (dist < it.r + 6 + 2.5 * (M.lampsTier || 0) && !(c.type === 'surge' && surgeNow <= 0.55)) { // Radio & Lights tiers widen gate capture
        M.ringsHit++; M.nearRing = false;
        M.streak = (M.streak || 0) + 1; M.bestStreak = Math.max(M.bestStreak || 0, M.streak);
        const sMult = MS.streakMult(M.streak); if (sMult > 1) M.streakPts = (M.streakPts || 0) + (sMult - 1);
        const gateOff = Math.max(1, Math.round(dist * 0.35));
        MS.event(M, 'good', 'ev.gate', { n: M.ringsHit, t: M.totalGates, d: gateOff });
        MS.radio(G, 'radio.gate', { n: M.ringsHit, t: M.totalGates, d: gateOff });
        if (dist < 1.5) { MS.radio(G, 'radio.thread', {}); MS.radio(G, 'radio.wrenThread', {}); MS.morale(G, 4); }
        MS.radio(G, 'radio.wrenGate', { n: M.ringsHit }); MS.morale(G, 5);
        if (surgeNow > 0.55) {
          M.surgeGates++; M.festivalRings = (M.festivalRings || 0) + 1;
          MS.event(M, 'good', 'ev.surgeGate', { n: M.surgeGates });
          MS.radio(G, 'radio.surgeGate', { n: M.surgeGates });
          MS.event(M, 'good', 'ev.festivalRing', { n: M.festivalRings }); grantLive(G, 'festival_ring');
        }
        G.toast('ring', M.ringsHit); // streak length drives the ascending gate-chime arpeggio
        M.idx++;
        if (M.items[M.idx].type === 'land') {
          if (M.ringsHit > 0) { MS.event(M, 'good', 'ev.gateAll', { n: M.ringsHit }); MS.radio(G, 'radio.course', { ap: AP.D(M.destAp.name) }); }
          MS.towerMsg(G, M.destAp);
        }
      } else if (dist < 95 && !M.nearRing) {
        M.nearRing = true; M.nearRingN = M.ringsHit + 1;
      } else if (M.nearRing && dist > 175) {
        M.nearRing = false; M.missCount++; M.streak = 0;
        MS.event(M, 'warn', 'ev.gateMissed', { n: M.nearRingN || M.ringsHit + 1 }); MS.radio(G, 'radio.gateMiss', { n: M.nearRingN || M.ringsHit + 1 }); MS.radio(G, 'radio.wrenGateMiss', {}); MS.morale(G, -6); G.toast('warn');
      }
    } else if (objKind === 'drop') {
      if (G.dropRequested) {
        G.dropRequested = false;
        // Space on the ground is the takeoff assist: it must never release mail or log a missed drop
        if (!f.onGround) {
          const dh = Math.hypot(it.x - f.x, it.z - f.z), agl = f.agl;
          if (agl <= 95 && dh <= it.r) {
            M.dropsOk++; const bull = dh <= 45; if (bull) M.dropsBull++;
            M.dropAcc.push({ dh, agl, bull });
            const gy = T.groundAt(f.x, f.z);
            M.dropPod = { x: f.x, y: f.y - 2.2, z: f.z, vy: 1.5, t: 0, gy, tx: it.x, tz: it.z, sx: f.x, sz: f.z, landY: T.groundAt(it.x, it.z), landed: false, landT: 0 };
            MS.event(M, 'good', bull ? 'ev.dropBull' : 'ev.dropOk', { d: Math.round(dh) });
            MS.radio(G, 'radio.dropAway', {});
            MS.radio(G, bull ? 'radio.bull' : 'radio.dropOk', { d: Math.round(dh) }); MS.radio(G, 'radio.wrenDrop', {}); MS.morale(G, bull ? 8 : 4);
            G.toast(bull ? 'ring' : 'ok');
            M.idx++;
            if (M.items[M.idx].type === 'land') { MS.towerMsg(G, M.destAp); }
          } else {
            MS.event(M, 'warn', 'ev.dropMiss'); MS.radio(G, 'radio.dropMiss', {}); MS.radio(G, 'radio.wrenDropMiss', {}); MS.morale(G, -5); G.toast('warn');
          }
        }
      }
    } else if (objKind === 'land') {
      MS.towerMsg(G, M.destAp);
    }

    // --- cargo pod animation (visual) ---
    if (M.dropPod) {
      const p = M.dropPod; p.t += dt;
      if (!p.landed) {
        p.vy += 9.8 * dt * 0.55; p.y -= p.vy * dt;
        const k = U.sat(p.t / 2.6); p.x = U.lerp(p.sx, p.tx, k); p.z = U.lerp(p.sz, p.tz, k);
        if (p.t > 2.8 || p.y <= T.groundAt(p.x, p.z) + 1.4) { p.y = T.groundAt(p.x, p.z) + 1.2; p.landed = true; p.landT = 0; }
      } else { p.landT += dt; if (p.landT > 5.0) M.dropPod = null; }
    }
    if (M.lastSample >= 0.4) { M.lastSample = 0; MS.sample(M, f, true); }
  };

  // ---------------- Finalize: pay ledger, profile progression, feats ----------------
  function pctStr(v) { return (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 91)) + '%'; }
  MS.finalize = function (G) {
    const M = G.mission, f = G.flight, c = G.contract, p = G.profile;
    if (M.phase === 'done' && G.report) return G.report;
    M.phase = 'done'; MS.ensureSettings(p);
    const chInfo = MS.chapterFor(G.contractIdx), chWasDone = MS.chapterDone(p, chInfo.idx);
    const stormThreads = M.cellState ? (M.cellState.threads || 0) : 0;
    const crashed = !!f.crashed, td = f.touchdown, landed = !!f.landed;
    const totalGates = M.totalGates, ringsHit = M.ringsHit, cleanGates = ringsHit === totalGates && M.missCount === 0;
    const dropNeeded = M.dropNeeded, dropOk = M.dropsOk >= dropNeeded;
    const lines = [];
    const base = c.pay;
    const leagueDate = (G.daily && G.daily.idx === G.contractIdx) ? G.daily.date : MS.todayStr();
    const league = MS.leagueRace(G, c, G.contractIdx, landed && !crashed ? M.time : c.par * 4, leagueDate);
    const seasonF = MS.seasonFor(leagueDate), activeFest = MS.activeFestival(leagueDate);
    let maintOut = 0, paxTipOut = 0, paxPctOut = 0;
    const destApRep = M.destAp || MS.apById(c.to);
    let destTown = destApRep ? destApRep.id : c.to; if (!D.AIRPORTS.some(a => a.id === destTown)) destTown = c.to;
    const destApTown = D.AIRPORTS.filter(a => a.id === destTown)[0] || MS.apById(c.to);
    const repGain = crashed ? 0 : ((landed ? 2 : 0) + ((landed && td && !td.rough) ? 1 : 0) + (M.dropsOk || 0) * 3 + (M.dropsBull || 0) * 2 + (M.side && M.side.done ? 1 : 0));
    const townBefore = (p.townRep && p.townRep[destTown]) || 0, townAfter = townBefore + repGain;
    const repTierOld = MS.repTierForPoints(townBefore), repTierNew = MS.repTierForPoints(townAfter);
    const skySeenIds = Object.keys(M.skySeen || {}).filter(k => M.skySeen[k]), skyN0 = skySeenIds.length;
    const sortPct = Math.max(0, p.sortPending || 0), sortN = p.sortPendingCount || 0;
    const fcFin = MS.forecastFor(leagueDate, G.contractIdx)[M.windDay || 0] || null, planWin = (M.windDay || 0) > 0 && !!(fcFin && (fcFin.tailwindKt || 0) >= 3);
    const atcDoneN = ['taxi', 'takeoff', 'approach', 'landing'].filter(k => M.atc && M.atc.done[k]).length, atcPattern = atcDoneN === 4;
    const wildIds = Object.keys(M.spotted || {}).filter(k => M.spotted[k]);
    const rivalTime = M.rival ? M.rival.time : MS.rivalTime(c, G.contractIdx);
    const beatRival = !crashed && landed && M.time <= rivalTime;
    const timeBonus = (ratio) => ratio <= 1 ? 0.15 : -Math.min(0.3, (ratio - 1) * 0.5);
    if (crashed) {
      lines.push({ key: 'pay.void', amt: 0 });
    } else {
      lines.push({ key: 'pay.base', amt: base });
      if (sortPct > 0) lines.push({ key: 'pay.mailSort', amt: Math.round(base * sortPct / 100), args: { n: sortN, p: sortPct } });
      if (planWin) lines.push({ key: 'pay.planning', amt: Math.round(base * 0.04), args: { d: M.windDay || 0 } });
      const ratio = M.time / c.par, tb = timeBonus(ratio);
      lines.push({ key: tb >= 0 ? 'pay.time' : 'pay.timeOver', amt: Math.round(base * tb), args: { p: Math.round(Math.abs(tb) * 100) } });
      if (landed && td) { const lm = F.gradeMult[td.grade] || 0; const la = Math.round(base * lm); if (la !== 0) lines.push({ key: 'pay.landing', amt: la, args: { g: td.grade } }); }
      if (beatRival) lines.push({ key: 'pay.rival', amt: Math.round(base * 0.08), args: { t: U.fmtTimeT(rivalTime) } });
      if (ringsHit > 0) lines.push({ key: 'pay.gates', amt: Math.round(base * ((cleanGates ? 0.02 : 0.01) + 0.01 * (M.lampsTier || 0)) * ringsHit), args: { n: ringsHit, t: totalGates } });
      const streakPay = Math.round(base * 0.02 * (M.streakPts || 0));
      if (streakPay > 0) lines.push({ key: 'pay.streak', amt: streakPay, args: { n: M.bestStreak || 0, m: '×' + MS.streakMult(M.bestStreak || 0).toFixed(2) } });
      if (M.surgeGates > 0) { M.surgeBonus = Math.round(base * 0.02 * M.surgeGates); lines.push({ key: 'pay.surge', amt: M.surgeBonus, args: { n: M.surgeGates } }); }
      if (stormThreads > 0) lines.push({ key: 'pay.stormThread', amt: Math.round(base * 0.03 * stormThreads), args: { n: stormThreads } });
      const mor = M.morale === undefined ? 50 : M.morale, morPct = Math.max(0, Math.round((mor - 60) / 40 * 100));
      if (mor > 60) { const mb = Math.round(base * 0.03 * ((mor - 60) / 40)); if (mb > 0) lines.push({ key: 'pay.morale', amt: mb, args: { p: morPct } }); }
      if (landed && td && td.gustBonus > 0.05) lines.push({ key: 'pay.gust', amt: Math.round(base * 0.03 * td.gustBonus), args: { x: Math.round(td.xwindKt || 0), g: Math.round(td.gustKt || 0) } });
      if (M.festivalRings > 0) lines.push({ key: 'pay.festival', amt: Math.round(base * 0.015 * M.festivalRings), args: { n: M.festivalRings } });
      if (dropNeeded > 0 && dropOk) lines.push({ key: 'pay.drop', amt: Math.round(base * (0.03 + 0.018 * M.dropsBull)) });
      if (M.diverted || M.landedOther) lines.push({ key: 'pay.divert', amt: -Math.round(base * 0.25) });
      const dmgDelta = Math.max(0, f.damage - M.startDamage);
      if (dmgDelta > 0.5) lines.push({ key: 'pay.damage', amt: -Math.round(base * 0.004 * dmgDelta) });
      // cargo handling rules: fragile / perishable / volatile + beacon-guided arrival bonus
      const cgF = MS.cargoOf(c), hardTd = !!(td && (td.sink > 2.2 || td.rough)), turbHit = (M.turbMax || 0) > 0.55;
      if (cgF.fragile) { const pct = (hardTd ? 7 : 0) + (turbHit ? 4 : 0); if (pct > 0) lines.push({ key: 'pay.fragile', amt: -Math.round(base * pct / 100), args: { p: pct } }); }
      if (cgF.perish) { const fresh = U.clamp(1 - M.time / c.par, 0, 1), amt = Math.round(base * 0.08 * fresh); if (amt > 0) lines.push({ key: 'pay.perish', amt, args: { p: Math.round(fresh * 100) } }); }
      if (cgF.volatile && (f.peakIce || 0) < 0.1) lines.push({ key: 'pay.volatile', amt: Math.round(base * 0.07), args: {} });
      const navT = D.NAV[((G.navIdx || 0) % D.NAV.length)], navGuided = !!(landed && td && !td.rough && navT && M.destAp && navT.ap === M.destAp.id && (M.navOnT || 0) >= 1.0);
      if (navGuided) lines.push({ key: 'pay.nav', amt: Math.round(base * 0.03), args: { b: navT.letter } });
      const icePay = !!(td && td.iceStrip), rescuePay = icePay && MS.rescueEligible(G, M, f, c);
      if (rescuePay) lines.push({ key: 'pay.rescue', amt: Math.round(base * 0.12), args: { ap: M.landedAp ? AP.D(M.landedAp.name) : 'ice strip' } });
      if ((M.thermalT || 0) >= 3) lines.push({ key: 'pay.soaring', amt: Math.round(base * 0.04), args: { t: Math.round(M.thermalT) } });
      if (repTierNew.def.bonusPct > 0) lines.push({ key: 'pay.townRep', amt: Math.round(base * repTierNew.def.bonusPct / 100), args: { town: AP.D(destApTown.town || destApTown.name), t: AP.D(repTierNew.def.name), p: repTierNew.def.bonusPct } });
      if (skyN0 > 0) lines.push({ key: 'pay.sky', amt: Math.round(base * 0.02 * skyN0), args: { n: skyN0 } });
      if (activeFest && activeFest.contractIdx === G.contractIdx) lines.push({ key: 'pay.festBonus', amt: Math.round(base * activeFest.bonusPct / 100), args: { f: AP.D(activeFest.name), p: activeFest.bonusPct } });
      if (M.side && M.side.done) lines.push({ key: 'pay.distress', amt: Math.round(base * 0.10), args: { ap: AP.D(M.side.site.name), d: Math.round(M.side.dropDist || 0) } });
      if (M.passenger) { const cf = U.clamp(M.comfort === null || M.comfort === undefined ? 100 : M.comfort, 0, 100); paxPctOut = cf >= 85 ? 6 : cf >= 60 ? 4 : cf >= 35 ? 2 : 0; paxTipOut = Math.round(base * paxPctOut / 100); if (paxTipOut > 0) lines.push({ key: 'pay.paxTip', amt: paxTipOut, args: { n: AP.D(M.passenger.name), p: paxPctOut } }); }
      const aurN = Math.min(3, (M.auroraShots || []).length); if (aurN > 0) lines.push({ key: 'pay.auroraPhoto', amt: Math.round(base * 0.02 * aurN), args: { n: aurN } });
      lines.push({ key: 'pay.fuel', amt: -(Math.round(f.fuelUsed * (M.fuelPrice || 1.2)) + 10 + (M.tankered ? 4 : 0)) });
      const hotS = Math.round(M.hotT || 0), coldS = Math.round(M.coldT || 0), peakT = Math.round(M.peakEngineT || f.engineTemp || 0);
      const maintAmt0 = 6 + Math.min(24, Math.round(hotS * 1.4 + coldS * 0.5 + Math.max(0, (M.peakEngineT || 0) - 94) * 0.3));
      const maintAmt = Math.max(3, Math.round(maintAmt0 * (1 - repTierNew.def.maintDisc / 100))); // town reputation discount on maintenance
      maintOut = maintAmt; lines.push({ key: 'pay.maint', amt: -maintAmt, args: { t: peakT } });
      if (atcPattern) lines.push({ key: 'pay.atc', amt: Math.round(base * 0.05), args: {} });
      if (wildIds.length > 0) lines.push({ key: 'pay.wildlife', amt: Math.round(base * 0.03 * wildIds.length), args: { n: wildIds.length } });
    }
    lines.push({ key: 'pay.league', amt: 0, pts: league.pts, args: { pos: league.pos, n: league.of, r: AP.D(league.rivalDay.name) } });
    // difficulty pay multiplier (Calm 0.85x / Standard 1.0x / Storm 1.25x), shown as a ledger line next to base pay
    const diffObj = MS.diff(G);
    if (!crashed && diffObj.pay !== 1) {
      const total0 = Math.max(0, lines.reduce((s, l) => s + l.amt, 0)), adj = Math.round(total0 * (diffObj.pay - 1));
      if (adj !== 0) lines.splice(1, 0, { key: 'pay.diff', amt: adj, args: { p: Math.abs(Math.round((diffObj.pay - 1) * 100)), d: AP.L('diff.' + G.profile.settings.difficulty) } });
    }
    const pMul = MS.prestigeMul(p);
    if (!crashed && pMul !== 1) {
      const total1 = Math.max(0, lines.reduce((s, l) => s + l.amt, 0)), padj = Math.round(total1 * (pMul - 1));
      if (padj !== 0) lines.splice(1, 0, { key: 'pay.prestige', amt: padj, args: { r: p.prestige, p: Math.round((pMul - 1) * 100) } });
    }
    const total = crashed ? 0 : Math.max(0, lines.reduce((s, l) => s + l.amt, 0));
    const completed = !crashed && landed, onRunway = completed && td && !td.rough;
    const diverted = M.diverted || M.landedOther;
    // grade metrics for the report
    let grade = td ? td.grade : 'F', score = td ? td.score : 0, pts = td ? td.pts : { sink: 0, center: 0, zone: 0, speed: 0, bank: 0 };
    const maxPts = td ? td.max : { sink: 30, center: 25, zone: 25, speed: 15, bank: 5 };
    // personal best: store the fastest clean runway run per contract as a capped sample path (<= 64 points) for the teal PB ghost
    const pbOld = p.pb ? p.pb[c.id] : null;
    let pbDelta, pbNew = false;
    if (!G.shotStaged && !crashed && onRunway) {
      MS.ensureSettings(p);
      if (!pbOld || M.time < pbOld.time) {
        pbNew = true; pbDelta = pbOld ? M.time - pbOld.time : undefined;
        const src = M.samples || [], cap = 64, arr = [];
        if (src.length) {
          const stepN = Math.max(1, (src.length - 1) / (cap - 1));
          for (let k = 0; k < cap; k++) {
            const s = src[Math.min(src.length - 1, Math.round(k * stepN))], tt = Math.round(s.t * 10) / 10;
            if (!arr.length || arr[arr.length - 1][0] !== tt) arr.push([tt, Math.round(s.x), Math.round(s.altFt), Math.round(s.z)]);
          }
        }
        if (!arr.length) arr.push([0, Math.round(f.x), Math.round(f.y * 3.28084), Math.round(f.z)]);
        p.pb[c.id] = { time: Math.round(M.time * 100) / 100, grade, samples: arr };
      } else pbDelta = M.time - pbOld.time;
    } else if (pbOld) pbDelta = M.time - pbOld.time;
    const pbBest = p.pb && p.pb[c.id] ? p.pb[c.id].time : Math.round(M.time * 100) / 100;
    // profile mutation
    const before = { money: p.money, rank: MS.rankIndex(p.stats.pay), feats: p.feats.slice(), unlocked: p.unlocked };
    const newFeats = [];
    if (!G.shotStaged) {
      p.stats.flights++;
      const iceDone = completed && td && td.iceStrip;
      if (c.id === 'aurora-crown' && onRunway) p.cycleCrown = true;
      if (onRunway) {
        p.stats.landings++;
        if (!p.stats.bestGrade || ['F', 'D', 'C', 'B', 'A', 'A+'].indexOf(td.grade) > ['F', 'D', 'C', 'B', 'A', 'A+'].indexOf(p.stats.bestGrade)) p.stats.bestGrade = td.grade;
      }
      if (onRunway || iceDone) {
        if (p.done.indexOf(c.id) < 0) p.done.push(c.id);
        p.unlocked = Math.max(p.unlocked, Math.min(D.CONTRACTS.length, G.contractIdx + 2));
      }
      p.stats.pay += total; p.money += total;
      const st_ = p.stats; st_.gates = (st_.gates || 0) + ringsHit; st_.drops = (st_.drops || 0) + (M.dropsOk || 0);
      if (beatRival) st_.rivalWins = (st_.rivalWins || 0) + 1;
      st_.bestScore = Math.max(st_.bestScore || 0, score);
      if (onRunway && td && st_.grades && st_.grades[td.grade] !== undefined) st_.grades[td.grade]++;
      if (onRunway && td) { if (td.grade === 'A+' || td.grade === 'A') { st_.landStreak = (st_.landStreak || 0) + 1; st_.landStreakBest = Math.max(st_.landStreakBest || 0, st_.landStreak); } else st_.landStreak = 0; }
      else if (crashed || (td && td.rough)) st_.landStreak = 0;
      p.damage = crashed ? Math.max(70, Math.min(100, f.damage || 100)) : Math.min(100, f.damage);
      const hardW = !!(td && (td.sink > 2.2 || td.rough));
      const wAdd = 1 + (hardW ? 4 : 0) + (td && td.rough ? 5 : 0) + ((f.peakIce || 0) > 0.3 ? 3 : 0) + (((M.cellState && M.cellState.threads > 0) || M.flags.icePeak) ? 2 : 0) + (crashed ? 8 : 0);
      p.wear = U.clamp((p.wear || 0) + wAdd, 0, 100);
      const grant = (id, ok) => { if (ok && p.feats.indexOf(id) < 0) { p.feats.push(id); newFeats.push(id); } };
      grant('first_light', onRunway);
      grant('greased', onRunway && (td.grade === 'A' || td.grade === 'A+'));
      grant('gate_runner', onRunway && cleanGates && totalGates >= 5);
      grant('vesper', onRunway && beatRival);
      grant('storm_rider', onRunway && c.type === 'storm');
      grant('ice_pilot', !crashed && M.flags.iceShed);
      grant('bingo_land', onRunway && f.fuel <= 12);
      grant('night_owl', onRunway && p.stats.landings >= 5);
      grant('centurion', p.stats.pay >= 5000);
      const allDone = D.CONTRACTS.every(cc => p.done.indexOf(cc.id) >= 0);
      grant('coast_legend', allDone);
      grant('festival_ring', !crashed && (M.festivalRings || 0) > 0);
      grant('pb_beat', onRunway && pbNew && !!pbOld);
      grant('storm_landing', onRunway && c.type === 'storm');
      grant('school_grad', (p.lessons || []).length >= D.LESSONS.length);
      grant('letters_all', allDone);
      grant('upgrade_owner', D.UPGRADES.every(u => MS.upTier(p, u.id) >= 1));
      grant('whiteout_surv', !crashed && !!M.flags.whiteoutPass);
      grant('tier_master', D.UPGRADES.some(u => MS.upTier(p, u.id) >= (D.MAX_TIER || 3)));
      grant('rival_crush', onRunway && beatRival && (rivalTime - M.time) >= 15);
      grant('aurora_crown', onRunway && c.id === 'aurora-crown');
      grant('good_samaritan', !!(M.side && M.side.done));
      p.stats.festival = (p.stats.festival || 0) + (M.festivalRings || 0);
      p.stats.pbBeats = (p.stats.pbBeats || 0) + (pbNew && pbOld ? 1 : 0);
      p.stats.whiteouts = (p.stats.whiteouts || 0) + (M.flags.whiteoutPass ? 1 : 0);
      const lgP = p.league; league.field.forEach((e, i) => { lgP.pts[e.id] = (lgP.pts[e.id] || 0) + (D.LEAGUE_PTS[i] || 0); });
      lgP.rounds = (lgP.rounds || 0) + 1; if (league.pos === 1) lgP.wins = (lgP.wins || 0) + 1; lgP.bestPos = Math.min(lgP.bestPos || 7, league.pos);
      lgP.last = { contractIdx: G.contractIdx, pos: league.pos, pts: league.pts, date: leagueDate, rd: league.rivalDay.id };
      p.sortPending = 0; p.sortPendingCount = 0;
      if (!p.townRep) p.townRep = MS.townRepDefault();
      p.townRep[destTown] = townAfter;
      MS.saveProfile(p);
    } else {
      p.money += total; p.stats.pay += total;
      newFeats.push('first_light', 'greased', 'gate_runner', 'vesper');
    }
    const after = { money: p.money, rank: MS.rankIndex(p.stats.pay), unlocked: p.unlocked };
    const totalG = D.CONTRACTS.length;
    const next = [];
    for (let k = 1; k <= 3; k++) { const j = G.contractIdx + k; if (j < totalG) next.push(j); }
    for (let j = 0; j < totalG && next.length < 3; j++) if (next.indexOf(j) < 0 && j !== G.contractIdx) next.push(j);
    // dest airport name for the header
    const destAp = M.destAp || MS.apById(c.to);
    const chNowDone = MS.chapterDone(p, chInfo.idx);
    if (!chWasDone && chNowDone) MS.event(M, 'good', 'ev.chapterDone', { n: chInfo.idx + 1, name: AP.D(chInfo.def.name) });
    const isFinale = !crashed && completed && c.id === 'aurora-crown' && onRunway; // Aurora Crown landed on a runway: finale celebration + Wren epilogue card
    const report = {
      contractIdx: G.contractIdx, c, time: M.time, par: c.par, grade, score, pts, max: maxPts, td,
      finale: isFinale, epilogue: isFinale, celebration: isFinale,
      events: M.events.slice(), samples: M.samples.slice(), route: { items: M.items, fromId: c.from, toId: destAp.id, destId: destAp.id, diverted },
      crashed, crash: f.crash, landed, landedApId: M.landedAp ? M.landedAp.id : null, lines, total,
      feats: newFeats, moneyBefore: before.money, moneyAfter: after.money, bankAfter: p.money,
      rankBefore: before.rank, rankAfter: after.rank, rankUp: after.rank > before.rank,
      cleanGates, ringsHit, totalGates, dropsOk: M.dropsOk, dropNeeded, diverted, rough: !!(td && td.rough), fuelLeft: f.fuel,
      surgeGates: M.surgeGates || 0, surgeBonus: M.surgeBonus || 0, gustPeak: M.gustPeak || c.wind.kt, festivalRings: M.festivalRings || 0, lampsTier: M.lampsTier || 0,
      rival: { time: rivalTime, beat: beatRival, gap: M.time - rivalTime },
      letter: D.LETTERS[G.contractIdx] || D.LETTERS[0],
      pb: { time: pbBest, prev: pbOld ? pbOld.time : undefined, delta: pbDelta, isNew: pbNew },
      cargoType: (c.cargoType || 'letters'), navOnT: Math.round(M.navOnT || 0), navGuided: !!(M.destAp && D.NAV[((G.navIdx || 0) % D.NAV.length)] && D.NAV[((G.navIdx || 0) % D.NAV.length)].ap === M.destAp.id), wearAfter: p.wear || 0,
      stormThreads, bestStreak: M.bestStreak || 0, streakPts: M.streakPts || 0, landStreak: p.stats ? (p.stats.landStreak || 0) : 0, landStreakBest: p.stats ? (p.stats.landStreakBest || 0) : 0,
      morale: M.morale === undefined ? 50 : M.morale, moralePct: Math.max(0, Math.round(((M.morale === undefined ? 50 : M.morale) - 60) / 40 * 100)),
      league: { pos: league.pos, of: league.of, pts: league.pts, rivalDayId: league.rivalDay.id, youTotal: p.league.pts.you || 0, rounds: p.league.rounds || 0 },
      iceStrip: !!(td && td.iceStrip), rescue: !!(td && td.iceStrip && MS.rescueEligible(G, M, f, c)), thermalT: Math.round(M.thermalT || 0),
      seasonId: seasonF.id, festivalId: activeFest ? activeFest.id : null, side: M.side ? { done: !!M.side.done, siteId: M.side.site.id } : null,
      townId: destTown, townGain: repGain, townTotal: townAfter, townTier: repTierNew.index, townTierUp: repTierNew.index > repTierOld.index,
      skySeen: skySeenIds, skyCount: skyN0, replayHead: 0, prestige: p.prestige || 0, prestigeMul: pMul,
      mailSort: { n: sortN, pct: sortPct }, planning: planWin, flightDay: M.windDay || 0, windDir: M.windDir, windKt: M.windKt, planeName: p.planeName || '', planeReg: p.planeReg || 'AP-000',
      passenger: M.passenger ? { id: M.passenger.id, name: AP.D(M.passenger.name), comfort: Math.round(M.comfort === null || M.comfort === undefined ? 100 : M.comfort), tip: paxTipOut, pct: paxPctOut } : null,
      fuelGrade: M.fuelGrade || 'avgas', fuelPrice: M.fuelPrice || 1.2, tankered: !!M.tankered, reservePct: M.reservePct || 12,
      auroraPhotos: (M.auroraShots || []).slice(), auroraKp: MS.kpIndex(leagueDate, G.contractIdx),
      atc: { readbacks: atcDoneN, pattern: atcPattern }, spotted: wildIds, atcPattern: atcPattern,
      chapter: { idx: chInfo.idx, n: chInfo.idx + 1, of: D.CHAPTERS.length, complete: chNowDone, justCompleted: !chWasDone && chNowDone, first: chInfo.first, last: chInfo.last, finale: chInfo.last && chInfo.idx === D.CHAPTERS.length - 1, epilogue: chNowDone && chInfo.idx === D.CHAPTERS.length - 1 },
      maintCost: crashed ? 0 : maintOut, hotT: Math.round(M.hotT || 0), coldT: Math.round(M.coldT || 0), peakEngineT: Math.round(M.peakEngineT || 0), carbHeat: !!f.carbHeat,
      daily: (G.daily && G.daily.idx === G.contractIdx) ? { date: G.daily.date, seed: G.daily.seed, idx: G.daily.idx } : null,
      next, staged: !!G.shotStaged, destAp, newUnlock: after.unlocked > before.unlocked
    };
    G.report = report; G.state = 'debrief'; G.debriefSel = 0; G.debriefT = 0;
    G.replayT = 0; G.replayPlaying = true; G.replaySpeed = 1; G.copyStatus = ''; G.copyUntil = 0; G.clipboardText = '';
    return report;
  };

  // ---------------- Staged scenes for screenshots (?shot=...) ----------------
  // Pre-fill believable contrail ribbons behind the frozen aircraft so stills show wake history.
  function syntheticTrails(f, len) {
    const b = M4.basis(f.yaw, f.pitch, f.roll);
    const fx = Math.sin(f.yaw), fz = -Math.cos(f.yaw), rx = Math.cos(f.yaw), rz = Math.sin(f.yaw);
    const pts = AP.World.plane.trailPts;
    for (let k = 0; k < 4; k++) {
      const lp = pts[k], arr = [];
      for (let i = len; i >= 0; i--) {
        const d = 2 + i * 2.1, t = i / len;
        const side = lp[0] > 0 ? 1 : -1;
        const spread = (k < 2 ? 1.0 : 0.25) * (0.4 + 0.9 * t);
        const yb = 0.2 + (k < 2 ? 0.55 * t : -0.2 - 0.5 * t);
        arr.push({ x: f.x - fx * d + rx * (lp[0] * spread + side * 0.012 * d * d * 0.09) + rx * (lp[0] * (1 - spread) * 0.0),
          y: f.y + lp[1] + yb + Math.sin(t * 6 + k) * 0.25, z: f.z - fz * d + rz * (lp[0] * spread + side * 0.012 * d * d * 0.09) });
      }
      f.trails[k] = arr;
    }
  }
  function baseWind(f, wind) {
    const toward = U.rad(wind.dir + 180), sc = wind.kt * 0.5144 * 0.72;
    f.wind.x = Math.sin(toward) * sc; f.wind.z = -Math.cos(toward) * sc; f.wind.kt = wind.kt; f.wind.dir = wind.dir;
  }

  MS.stageTitle = function (G) {
    MS.startSortie(G, 0, { staged: true });
    MS.ensureSettings(G.profile);
    G.profile.league = { pts: { you: 44, vesper: 41, kate: 33, juno: 28, skye: 24, moor: 19, rook: 15 }, rounds: 5, wins: 1, bestPos: 1, last: null };
    G.profile.townRep = { haven: 14, kestrel: 12, skarn: 4, lowmoor: 8, drift: 6, frost: 3 };
    G.profile.prestige = 1; G.profile.cycleCrown = false;
    G.profile.stats.species = { whale: 2, seals: 1, puffins: 3, reindeer: 0 };
    G.profile.auroraAlbum = [{ rarity: 'rare', kp: 5, surge: 62, cid: 0, t: 120 }, { rarity: 'epic', kp: 7, surge: 88, cid: 1, t: 180 }, { rarity: 'legend', kp: 9, surge: 100, cid: 2, t: 210 }];
    G.profile.planeName = AP.D(D.PLANE_NAMES[0].name); G.profile.planeReg = D.PLANE_NAMES[0].reg; G.profile.namingDone = true; G.profile.flightDay = 0; G.profile.sortPending = 0; if (G.profile.feats.indexOf('named_plane') < 0) G.profile.feats.push('named_plane');
    const f = G.flight, ap = MS.apById('haven');
    const u = -ap.len * 0.23;
    f.x = ap.x + ap.dirx * u; f.z = ap.z + ap.dirz * u; f.y = ap.elev + AP.PLANE_H; f.yaw = U.rad(ap.hdg);
    f.pitch = 0.012; f.roll = 0; f.speed = 0; f.groundSpeed = 0; f.throttle = 0; f.gearDown = true; f.gear = 1; f.onGround = true; f.landed = false;
    f.landingLight = true; baseWind(f, G.contract.wind); f.agl = 0;
    G.state = 'title'; G.planeGround = true;
  };

  MS.stageFlight = function (G) {
    MS.startSortie(G, 0, { staged: true, fuelLoad: 100 });
    const st = D.STAGE.flight, f = G.flight, M = G.mission, c = G.contract;
    f.x = st.x; f.z = st.z; f.y = st.y; f.yaw = U.rad(st.hdg); f.pitch = st.pitch; f.roll = st.roll;
    f.speed = st.speed; f.groundSpeed = st.speed; f.throttle = st.throttle; f.fuel = st.fuel; f.fuelLoad = st.fuel; f.fuelUsed = 28;
    f.engineTemp = st.temp; f.onGround = false; f.landed = false; f.airTime = 40; f.gearDown = false; f.gear = 0; f.flaps = 0;
    f.landingLight = true; f.vy = st.speed * Math.sin(st.pitch); f.agl = f.y - AP.PLANE_H; f.crashed = false; f.stall = false; f.damage = 0;
    baseWind(f, c.wind); f.gustKt = 13; M.gustPeak = 13; // show the live gust readout on the HUD wind chip
    M.time = st.time; M.idx = 1; M.phase = 'route'; M.landing = false; M.ringsHit = 1; M.samples = []; M.intro = 0; M.dropPod = null; M.towerAnnounced = false;
    M.events = []; MS.event(M, 'info', 'ev.start', { ap: 'Havenport', rwy: '02' }); MS.event(M, 'good', 'ev.gate', { n: 1, t: 5, d: 4 });
    const paxStage = MS.passengerFor(0);
    G.radio = [{ key: 'radio.gate', args: { n: 1, t: 5, d: 4 }, t: 41 }, { key: 'radio.paxBoard', args: { n: AP.D(paxStage.name), q: AP.D(paxStage.quote) }, t: 150 }, { key: 'radio.wrenFestival', args: {}, t: 152 }];
    M.morale = 86; M.streak = 4; M.bestStreak = 4; M.streakPts = 1;
    G.navIdx = 1; M.navOnT = 1.4; M.navIdentPulse = st.time; G.morse = null; G.navNext = 99; // VOR tuned to destination Kestrel, on localiser
    M.inThermal = 0.82; M.thermalT = 5.4; M.thermalLift = 2.3; M.thermalDef = D.THERMALS[0]; M.stormT = 3; M.windLayer = MS.windLayer(f.agl).id; // thermal soaring + ridge layer for the HUD
    f.carbHeat = true; f.oilPress = 70; f.engineTemp = 86; M.peakEngineT = 92; M.hotT = 0; M.coldT = 0; M.carbOnT = 12; // engine systems readings for the flight HUD
    M.sky = 'meteor'; M.skySeen = { meteor: true }; M.skyCount = 1; M.skyAcc = { meteor: 6.2 }; // staged on the meteor-shower window (t=168 s) for HUD chip + renderer
    M.atc = { step: 2, done: { taxi: true, takeoff: true, approach: false, landing: false }, approachIssued: true, landingIssued: false, pattern: false }; // airborne: approach clearance awaiting Y readback
    M.spotted = { whale: true, puffins: true };
    M.comfort = 94; M.reservePct = 14; M.tankered = false; M.fuelPrice = 1.14; M.fuelGrade = 'avgas'; M.auroraShots = [];
    M.tut = { active: true, step: 2, t: 0, done: false, skipped: false, completed: false }; // staged flight previews the first-flight rings prompt chip
    M.surgeGates = 1; M.surgeUp = true; M.festivalUp = true; M.festivalRings = 2; // staged at t=168 s on the surge crest: harbour festival under way
    if (M.cellState) { M.cellState.threads = 1; M.cellState.inCell = false; }
    const fwd = [Math.sin(f.yaw), -Math.cos(f.yaw)], right = [Math.cos(f.yaw), Math.sin(f.yaw)];
    const r1 = M.items[1];
    r1.x = f.x + fwd[0] * 268 + right[0] * 17; r1.z = f.z + fwd[1] * 268 + right[1] * 17; r1.y = f.y + 8.5; r1.nx = fwd[0]; r1.nz = fwd[1];
    r1.t = 0.3;
    // VESPER ghost framed ahead-right of the gate, slightly ahead on the road so the race bar reads +2.6 s
    const gyaw = Math.atan2(fwd[0] + right[0] * 0.22, -(fwd[1] + right[1] * 0.22));
    M.rivalOverride = { x: f.x + fwd[0] * 76 + right[0] * 37, y: f.y + 6.4, z: f.z + fwd[1] * 76 + right[1] * 37, yaw: gyaw, pitch: 0.035 };
    M.rival.pos = M.rivalOverride; M.rivalMid = true;
    M.rival.planeArc = M.rival.total * 0.64; M.rival.rivalArc = M.rival.total * 0.60; M.rival.gapSec = 2.6;
    syntheticTrails(f, 46);
    if (G.shot) G.fxOverride = { precip: 'none', amount: 0 };
  };

  MS.stageLanding = function (G) {
    MS.startSortie(G, 0, { staged: true, fuelLoad: 100 });
    const st = D.STAGE.landing, f = G.flight, M = G.mission, c = G.contract, dst = MS.apById('kestrel');
    M.destAp = dst; M.idx = M.items.length - 1; M.phase = 'route'; M.ringsHit = M.totalGates; M.towerAnnounced = true;
    M.time = st.time; M.alt = 0; M.intro = 0; M.dropPod = null; M.samples = []; M.events = [];
    M.landing = true;
    MS.event(M, 'good', 'ev.gateAll', { n: M.totalGates });
    MS.event(M, 'info', 'ev.tower', { rwy: dst.rwyNum, ap: AP.D(dst.name) });
    G.radio = [{ key: 'radio.course', args: { ap: AP.D(dst.name) }, t: 104 }, { key: 'radio.tower', args: { ap: AP.D(dst.name), rwy: dst.rwyNum }, t: 210 }, { key: 'radio.wrenClear', args: {}, t: 212 }];
    M.morale = 78; M.streak = 3; M.bestStreak = 3; M.streakPts = 0.5; M.navOnT = 2.4; M.cargoDef = MS.cargoOf(c);
    M.atc = { step: 3, done: { taxi: true, takeoff: true, approach: true, landing: false }, approachIssued: true, landingIssued: true, pattern: false }; // landing clearance awaiting Y readback
    M.spotted = { seals: true }; M.comfort = 82; M.reservePct = 14; M.tankered = false; M.fuelPrice = 1.14; M.fuelGrade = 'avgas'; M.auroraShots = [];
    G.navIdx = 1; M.navIdentPulse = st.time; G.morse = null; G.navNext = 99;
    M.surgeGates = 3; M.surgeUp = true; M.festivalUp = true; M.festivalRings = 1; // staged at t=252 s, also inside the surge crest
    if (M.rival) { M.rival.pos = rivalPosAt(M.rival, M.time); M.rival.rivalArc = U.clamp(M.time / M.rival.time, 0, 1) * M.rival.total; M.rival.planeArc = M.rival.total * 0.93; M.rival.gapSec = 1.4; }
    const d = st.dist;
    f.x = dst.thrX - dst.dirx * d + dst.rx * st.lat; f.z = dst.thrZ - dst.dirz * d + dst.rz * st.lat;
    f.y = dst.elev + AP.PLANE_H + 0.4 + d * Math.tan(U.rad(3.1)); // shallow 3.1 deg glide: PAPI reads 2 white / 2 red even close in
    f.yaw = U.rad(dst.hdg); f.pitch = 0.012; f.roll = 0.03; f.speed = st.speed; f.throttle = 0.34; f.fuel = 62; f.fuelLoad = 100; f.fuelUsed = 34;
    f.engineTemp = 78; f.flaps = 3; f.gearDown = true; f.gear = 1; f.onGround = false; f.landed = false; f.airTime = 25;
    f.landingLight = true; f.vy = -2.0; f.agl = f.y - AP.PLANE_H - dst.elev; f.crashed = false; f.stall = false; f.damage = 0; f.ice = 0.06; f.carbHeat = false; f.oilPress = 64; M.peakEngineT = 92; M.hotT = 0; M.coldT = 0;
    baseWind(f, c.wind); f.gustKt = 12; M.gustPeak = 12; // gusting crosswind into Kestrel (HUD wind chip reads 250° / 06G12 KT)
    // VESPER ghost composed on final ahead-right of the threshold so the landing shot shows the rival on approach
    if (M.rival) {
      M.rivalOverride = { x: f.x + dst.dirx * 152 + dst.rx * 36, y: f.y + 7.5, z: f.z + dst.dirz * 152 + dst.rz * 36, yaw: Math.atan2(dst.dirx, -dst.dirz) - 0.10, pitch: 0.02 };
      M.rival.pos = M.rivalOverride; M.rival.gapSec = 1.2; M.rival.planeArc = M.rival.total * 0.90; M.rival.rivalArc = M.rival.total * 0.88;
    }
    // pre-bend trails so they don't intersect stands
    syntheticTrails(f, 20);
    for (let k = 0; k < 4; k++) f.trails[k].forEach(p => { p.y += 1.2; });
    if (G.shot) G.fxOverride = { precip: 'snow', amount: 0.7 };
  };

  // Curated but coherent flight-recorder data for ?shot=debrief (contract 0, landing grade A).
  MS.stageDebrief = function (G) {
    const idx = 0, c = D.CONTRACTS[idx], from = MS.apById(c.from), to = MS.apById(c.to);
    const route = MS.buildRoute(c, idx);
    const items = route.items, destAp = to, totalGates = route.gatesTotal;
    // route polyline for samples: climb-out → each gate → final threshold
    const poly = [{ x: from.thrX + from.dirx * 60, z: from.thrZ + from.dirz * 60 }, { x: route.p0.x, z: route.p0.z }];
    items.forEach(it => poly.push({ x: it.x, z: it.z }));
    poly.push({ x: to.thrX, z: to.thrZ });
    const cum = [0]; for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].z - poly[i - 1].z));
    const totalD = cum[cum.length - 1];
    const posAt = function (u) {
      const d = U.sat(u) * totalD; let i = 1; while (i < poly.length - 1 && cum[i] < d) i++;
      const k = (d - cum[i - 1]) / Math.max(1, cum[i] - cum[i - 1]);
      return { x: U.lerp(poly[i - 1].x, poly[i].x, k), z: U.lerp(poly[i - 1].z, poly[i].z, k) };
    };
    const altAt = function (u) { // metres above sea level
      const climb = U.smooth(0, 0.16, u), glide = U.smooth(0.7, 1, u);
      const cruise = U.lerp(from.elev + 150, to.elev + 190, U.smooth(0.25, 0.68, u));
      let h = U.lerp(from.elev + 34, cruise, climb);
      h = U.lerp(h, to.elev + 3.2, glide);
      return h + Math.sin(u * 11) * 3.5;
    };
    const spdAt = function (u) { // m/s
      const up = U.smooth(0.01, 0.2, u), dn = U.smooth(0.68, 0.93, u);
      return 37 + 29 * up - 29.5 * dn + Math.sin(u * 17) * 1.6 * (1 - dn);
    };
    const T_ = 292, samples = [];
    for (let i = 0; i <= 84; i++) {
      const u = Math.pow(i / 84, 1.04), t = u * T_, p = posAt(u), m = altAt(u);
      samples.push({ t, x: p.x, z: p.z, altFt: m * 3.28084, spdKt: i === 0 ? 0 : spdAt(u) * 1.94384 });
    }
    const pts = { sink: 23, center: 18, zone: 25, speed: 15, bank: 5 }, maxPts = { sink: 30, center: 25, zone: 25, speed: 15, bank: 5 };
    const td = { sink: 1.3, lateral: 6.8, zone: 94, speed: 36.5, speedKt: 70.9, bankDeg: 1.2, grade: 'A', score: 86, pts, max: maxPts, apId: 'kestrel', rough: false, damage: 0, xwindKt: 9, gustKt: 15, gustBonus: 0.62 };
    const events = [
      { t: 0, type: 'info', key: 'ev.start', args: { ap: AP.D(from.name), rwy: from.rwyNum } },
      { t: 41, type: 'good', key: 'ev.gate', args: { n: 1, t: totalGates, d: 4 } },
      { t: 92, type: 'good', key: 'ev.gate', args: { n: 3, t: totalGates, d: 5 } },
      { t: 95, type: 'good', key: 'ev.surgeGate', args: { n: 2 } },
      { t: 170, type: 'good', key: 'ev.gateAll', args: { n: totalGates } },
      { t: 205, type: 'info', key: 'ev.tower', args: { rwy: to.rwyNum, ap: AP.D(to.name) } },
      { t: 283, type: 'info', key: 'ev.touchdown', args: { ap: AP.D(to.name), sink: '1.3', side: '6.8', sideDir: AP.L('dir.right') } },
      { t: 292, type: 'good', key: 'ev.vacated', args: { grade: 'A' } }
    ];
    const lines = [
      { key: 'pay.base', amt: 480, args: {} },
      { key: 'pay.time', amt: 72, args: { p: 15 } },
      { key: 'pay.landing', amt: 86, args: { g: 'A' } },
      { key: 'pay.rival', amt: 24, args: { t: '05:04' } },
      { key: 'pay.gates', amt: 48, args: { n: totalGates, t: totalGates } },
      { key: 'pay.streak', amt: 10, args: { n: 4, m: '×1.50' } },
      { key: 'pay.surge', amt: 19, args: { n: 2 } },
      { key: 'pay.stormThread', amt: 14, args: { n: 1 } },
      { key: 'pay.gust', amt: 9, args: { x: 9, g: 15 } },
      { key: 'pay.nav', amt: 10, args: { b: 'K' } },
      { key: 'pay.fuel', amt: -125, args: {} },
      { key: 'pay.maint', amt: -12, args: { t: 86 } },
      { key: 'pay.league', amt: 0, pts: 14, args: { pos: 2, n: 7, r: AP.D(MS.rivalOfDay(MS.todayStr()).name) } }
    ];
    const report = {
      contractIdx: idx, c, time: T_, par: c.par, grade: 'A', score: 86, pts, max: maxPts, td, events, samples,
      route: { items, fromId: c.from, toId: c.to, destId: c.to, diverted: false },
      crashed: false, crash: null, landed: true, landedApId: 'kestrel', lines, total: 635,
      feats: ['first_light', 'greased', 'gate_runner', 'vesper'], moneyBefore: 300, moneyAfter: 935, bankAfter: 935,
      rankBefore: 0, rankAfter: 0, rankUp: false, cleanGates: true, ringsHit: totalGates, totalGates, dropsOk: 0, dropNeeded: 0,
      diverted: false, rough: false, fuelLeft: 66, surgeGates: 2, surgeBonus: 19, gustPeak: 15,
      rival: { time: 304, beat: true, gap: -12 }, letter: D.LETTERS[0], morale: 88, moralePct: 70, bestStreak: 4, streakPts: 1, landStreak: 3, landStreakBest: 5, cargoType: 'letters', navOnT: 2, navGuided: true, wearAfter: 12,
      league: { pos: 2, of: 7, pts: 14, rivalDayId: MS.rivalOfDayIdx(MS.todayStr()), youTotal: 44, rounds: 5 }, iceStrip: false, rescue: false, thermalT: 0,
      seasonId: 'winter', festivalId: null, side: null, maintCost: 12, hotT: 0, coldT: 0, peakEngineT: 86, carbHeat: false,
      townId: 'kestrel', townGain: 3, townTotal: 12, townTier: 2, townTierUp: false, skySeen: [], skyCount: 0,
      prestige: 1, prestigeMul: 1.15, atc: { readbacks: 4, pattern: true }, atcPattern: true, spotted: ['whale', 'puffins'],
      chapter: { idx: 0, n: 1, of: D.CHAPTERS.length, complete: false, justCompleted: false, first: true, last: false, finale: false, epilogue: false },
      passenger: null, fuelGrade: 'avgas', fuelPrice: 1.2, tankered: false, reservePct: 14, auroraPhotos: [], auroraKp: MS.kpIndex(MS.todayStr(), 0),
      mailSort: { n: 0, pct: 0 }, planning: false, flightDay: 0, windDir: D.CONTRACTS[0].wind.dir, windKt: D.CONTRACTS[0].wind.kt, planeName: AP.D(D.PLANE_NAMES[0].name), planeReg: D.PLANE_NAMES[0].reg,
      pb: { time: 292, prev: 295.2, delta: -3.2, isNew: true }, stormThreads: 1, daily: { date: 'DAILY', seed: 0, idx: 0 }, next: [1, 2, 3], staged: true, destAp, newUnlock: false, finale: false, epilogue: false, celebration: false
    };
    if (G.profile) {
      G.profile.stats.pay = 635; G.profile.money = 935; G.profile.done = ['first-light']; G.profile.feats = ['first_light', 'greased', 'gate_runner', 'vesper']; G.profile.unlocked = 4;
      MS.ensureSettings(G.profile); G.profile.pb['first-light'] = { time: 292, grade: 'A', samples: [[0, 2320, 259, -1780], [60, 2210, 720, -2140], [120, 2540, 900, -2520], [292, 2543, 12, -1993]] };
      G.profile.league = { pts: { you: 44, vesper: 41, kate: 33, juno: 28, skye: 24, moor: 19, rook: 15 }, rounds: 5, wins: 1, bestPos: 1, last: { contractIdx: 0, pos: 2, pts: 14, date: MS.todayStr(), rd: MS.rivalOfDay(MS.todayStr()).id } };
      G.profile.townRep = { haven: 14, kestrel: 12, skarn: 4, lowmoor: 8, drift: 6, frost: 3 };
      G.profile.prestige = 1; G.profile.cycleCrown = false; G.profile.stats.species = { whale: 2, seals: 1, puffins: 3, reindeer: 0 };
      G.profile.planeName = AP.D(D.PLANE_NAMES[0].name); G.profile.planeReg = D.PLANE_NAMES[0].reg; G.profile.namingDone = true; G.profile.flightDay = 0; G.profile.sortPending = 0;
      if (G.profile.feats.indexOf('named_plane') < 0) G.profile.feats.push('named_plane');
    }
    G.report = report; G.mission = null; G.flight = null; G.state = 'debrief'; G.debriefSel = 0; G.debriefT = 0;
    G.replayT = Math.round(report.time * 0.62); G.replayPlaying = false; G.replaySpeed = 2; G.copyStatus = ''; G.copyUntil = 0; G.clipboardText = '';
    return report;
  };

  AP.Mission = MS;
})(window.AP);
