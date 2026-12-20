// AURORA POST — hud.js
// Shared UI drawing toolkit (glass panels, text, keycaps, emblem, buttons) + the in-flight HUD:
// top bar, heading ribbon, ALT/SPD tapes, engine bars, attitude ball, lamp strip, minimap, world
// objective markers, landing guidance panel (localizer / glideslope / PAPI), warnings and cockpit panel.
// Exports: AP.UI (rrect, text, spaced, tw, panel, bracket, bar, button, chip, keycap, emblem, gradeColor,
// press, marker) and AP.HUD (draw, attitude, minimap, marker3D, landingPanel, warnings, bigMap, cockpitPanel).
'use strict';
(function (AP) {
  const U = AP.U, D = AP.DATA, C = AP.C = {
    indigo: '#070b22', amber: '#ffb347', amberHi: '#ffd98a', amberDeep: '#c97a22', teal: '#4df0cf', tealDim: '#2c9a92',
    cream: '#f7efe2', dim: '#9db0d4', red: '#ff5b5b', green: '#86f08f', line: 'rgba(255,179,71,0.42)', lineTeal: 'rgba(77,240,207,0.38)'
  };
  const FH = '"Bahnschrift","Segoe UI","Microsoft YaHei",sans-serif', FB = '"Segoe UI","Microsoft YaHei",sans-serif', FM = '"Cascadia Mono","Consolas",monospace';
  AP.font = (w, s, fam) => w + ' ' + s + 'px ' + (fam === 'm' ? FM : fam === 'b' ? FB : FH);
  const L = AP.L, T = AP.Terrain;
  const UI = AP.UI = { hot: [], hx: 0, hy: 0 };

  // ---------------- UI toolkit ----------------
  UI.rrect = function (ctx, x, y, w, h, r) {
    r = Math.min(r === undefined ? 8 : r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  };
  // Larger HUD text accessibility option: UI.textBoost scales font pixel sizes while drawing the flight HUD only.
  UI.textBoost = 1;
  UI.boostFont = function (font) {
    const b = UI.textBoost;
    if (!b || b === 1 || typeof font !== 'string') return font;
    return font.replace(/(\d+(?:\.\d+)?)px/, function (m, n) { return (Math.round(parseFloat(n) * b * 10) / 10) + 'px'; });
  };
  UI.text = function (ctx, s, x, y, font, color, align, base) {
    ctx.font = UI.boostFont(font); ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'alphabetic'; ctx.fillText(s, x, y);
  };
  // Letter-spaced text (canvas letterSpacing is not universal in older engines).
  UI.spaced = function (ctx, s, x, y, font, color, gap, align) {
    ctx.font = UI.boostFont(font); ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    if (!gap) { ctx.textAlign = align || 'left'; ctx.fillText(s, x, y); return; }
    let w = 0; const ws = [];
    for (let i = 0; i < s.length; i++) { ws.push(w); w += ctx.measureText(s[i]).width + gap; }
    w -= gap;
    let sx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    for (let i = 0; i < s.length; i++) ctx.fillText(s[i], sx + ws[i], y);
  };
  UI.tw = function (ctx, s, font) { ctx.font = UI.boostFont(font); return ctx.measureText(s).width; };
  // Glass panel with amber hairline, soft inner top light and optional corner brackets.
  UI.panel = function (ctx, x, y, w, h, o) {
    o = o || {};
    const r = o.r === undefined ? 9 : o.r;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, o.top || 'rgba(15,23,60,0.84)'); g.addColorStop(1, o.bot || 'rgba(6,10,30,0.90)');
    UI.rrect(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = o.lw || 1.2; ctx.strokeStyle = o.stroke || C.line; ctx.stroke();
    ctx.save(); UI.rrect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(1, r - 1.5)); ctx.clip();
    const hl = ctx.createLinearGradient(0, y, 0, y + 16); hl.addColorStop(0, 'rgba(160,190,255,0.13)'); hl.addColorStop(1, 'rgba(160,190,255,0)');
    ctx.fillStyle = hl; ctx.fillRect(x, y, w, 16); ctx.restore();
    if (o.tick) UI.bracket(ctx, x + 4, y + 4, w - 8, h - 8, 11, o.tick === true ? C.amber : o.tick, 1.6);
  };
  UI.bracket = function (ctx, x, y, w, h, len, color, lw) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lw || 1.5; ctx.beginPath();
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
    ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
    ctx.stroke(); ctx.restore();
  };
  UI.bar = function (ctx, x, y, w, h, frac, color, bg) {
    UI.rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg || 'rgba(255,255,255,0.10)'; ctx.fill();
    const f = U.sat(frac); if (f > 0.01) { UI.rrect(ctx, x, y, Math.max(h, w * f), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
  };
  // Button registered as a clickable hot region; returns hovered state.
  UI.button = function (ctx, id, x, y, w, h, label, o) {
    o = o || {};
    const hov = UI.hx >= x && UI.hx <= x + w && UI.hy >= y && UI.hy <= y + h && !o.disabled;
    UI.hot.push({ id, x, y, w, h, disabled: !!o.disabled });
    const primary = o.kind === 'primary', danger = o.kind === 'danger';
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (primary) { g.addColorStop(0, hov ? '#ffcf7d' : '#ffbd5c'); g.addColorStop(1, hov ? '#f5a43a' : '#e0902d'); }
    else if (danger) { g.addColorStop(0, hov ? 'rgba(120,30,40,0.95)' : 'rgba(80,22,32,0.85)'); g.addColorStop(1, 'rgba(48,12,22,0.9)'); }
    else { g.addColorStop(0, o.active || hov ? 'rgba(40,74,104,0.92)' : 'rgba(20,32,74,0.86)'); g.addColorStop(1, o.active || hov ? 'rgba(20,44,70,0.94)' : 'rgba(10,16,44,0.92)'); }
    UI.rrect(ctx, x, y, w, h, o.r === undefined ? 7 : o.r); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = o.disabled ? 'rgba(140,150,180,0.3)' : primary ? 'rgba(255,240,200,0.85)' : o.active ? C.teal : C.line; ctx.lineWidth = o.active ? 1.8 : 1.2; ctx.stroke();
    const fs = o.fs || 14;
    UI.text(ctx, label, x + w / 2, y + h / 2 + (o.sub ? -5 : 1), '700 ' + fs + 'px ' + FH, o.disabled ? 'rgba(200,205,225,0.45)' : primary ? '#1a1030' : o.active ? C.cream : hov || o.active ? C.cream : C.amberHi, 'center', 'middle');
    if (o.sub) UI.text(ctx, o.sub, x + w / 2, y + h / 2 + 11, '600 10.5px ' + FB, primary ? 'rgba(35,20,10,0.78)' : C.dim, 'center', 'middle');
    return hov;
  };
  UI.chip = function (ctx, x, y, label, color, o) {
    o = o || {}; const fs = o.fs || 11.5, font = '700 ' + fs + 'px ' + FH, w = o.w || (UI.tw(ctx, label, font) + 16), h = o.h || fs + 10;
    UI.rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = o.fill || 'rgba(20,70,74,0.55)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
    UI.text(ctx, label, x + w / 2, y + h / 2 + 1, font, color, 'center', 'middle'); return w;
  };
  UI.keycap = function (ctx, x, y, label, o) {
    o = o || {}; const fs = o.fs || 11, font = '700 ' + fs + 'px ' + FB, tw = Math.max(fs, UI.tw(ctx, label, font) + 10), h = o.h || 20;
    UI.rrect(ctx, x, y, tw, h, 4); ctx.fillStyle = o.fill || 'rgba(255,214,150,0.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,190,110,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    UI.text(ctx, label, x + tw / 2, y + h / 2 + 1, font, o.color || C.amberHi, 'center', 'middle'); return tw + 5;
  };
  // Aurora Post emblem: round badge with aurora ribbons and an envelope/wing mark.
  UI.emblem = function (ctx, cx, cy, r) {
    ctx.save();
    const g = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#1a2a6a'); g.addColorStop(1, '#070c26');
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, 6.2832); ctx.clip();
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const x = cx - r + (2 * r) * i / 20, y = cy - r * (0.22 + k * 0.2) + Math.sin(i * 0.55 + k * 1.4) * r * 0.12;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = k === 0 ? C.teal : k === 1 ? 'rgba(90,200,220,0.85)' : 'rgba(170,120,240,0.75)'; ctx.lineWidth = Math.max(1.6, r * 0.11); ctx.lineCap = 'round'; ctx.stroke();
    }
    ctx.restore();
    // envelope glyph
    ctx.beginPath(); ctx.moveTo(cx - r * 0.36, cy + r * 0.12); ctx.lineTo(cx + r * 0.36, cy + r * 0.12); ctx.lineTo(cx + r * 0.36, cy + r * 0.5); ctx.lineTo(cx - r * 0.36, cy + r * 0.5); ctx.closePath();
    ctx.fillStyle = '#ffd98a'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.36, cy + r * 0.14); ctx.lineTo(cx, cy + r * 0.36); ctx.lineTo(cx + r * 0.36, cy + r * 0.14); ctx.strokeStyle = '#8a4d12'; ctx.lineWidth = Math.max(1.2, r * 0.07); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.strokeStyle = C.amber; ctx.lineWidth = Math.max(1.8, r * 0.1); ctx.stroke();
    ctx.restore();
  };
  UI.gradeColor = (g) => (g === 'A+' || g === 'A') ? C.teal : g === 'B' ? C.amberHi : g === 'C' ? C.amber : g === 'D' ? '#ff9b5a' : C.red;
  UI.press = function (u, v) { // returns the top-most hot region under the pointer
    for (let i = UI.hot.length - 1; i >= 0; i--) { const r = UI.hot[i]; if (u >= r.x && u <= r.x + r.w && v >= r.y && v <= r.y + r.h) return r; }
    return null;
  };
  UI.marker = function (ctx, x, y, r, color, pulsing, glow) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r, 0); ctx.lineTo(0, r); ctx.lineTo(-r, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(8,14,36,0.85)'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = color; ctx.stroke();
    if (glow) { ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, 6.2832); ctx.fillStyle = color; ctx.fill(); }
    ctx.restore();
  };

  // ---------------- Flight HUD ----------------
  const HUD = AP.HUD = {};
  HUD.draw = function (ctx, g) {
    if (!g.flight || !g.mission) return;
    const f = g.flight, M = g.mission, c = g.contract, t = g.time, paused = g.state === 'paused';
    const hdg = U.wrap360(U.deg(f.yaw)), altFt = f.y * 3.28084, aglFt = Math.max(0, f.agl) * 3.28084;
    const spdKt = f.speed * 1.94384, gsKt = (f.onGround ? f.groundSpeed : Math.hypot(f.x, f.z) * 0 + f.speed) * 1.94384;
    const vsFpm = f.vy * 196.85, obj = AP.Mission.objective(g);
    const fuelPct = f.fuel, lowFuel = fuelPct <= D.BINGO_PCT;
    ctx.save();
    ctx.lineJoin = 'round';
    if (g.viewMode !== 'cockpit' && g.state === 'flight') HUD.registrationOnPlane(ctx, g);
    if (g.viewMode === 'cockpit') HUD.cockpitFrame(ctx, g);
    // ---------- top bar ----------
    UI.panel(ctx, 18, 12, 1244, 46, { r: 10, tick: true, lw: 1.3 });
    UI.emblem(ctx, 43, 35, 15);
    UI.text(ctx, M.free ? L('free.tag') : g.lesson ? L('ls.tag', { n: String(D.LESSONS.findIndex(l => l.id === g.lesson.id) + 1).padStart(2, '0') }) : L('contractN', { n: String(g.contractIdx + 1).padStart(2, '0'), t: D.CONTRACTS.length }), 66, 26, AP.font(600, 11.5), C.amber, 'left');
    UI.text(ctx, AP.D(c.name), 66, 47, AP.font(700, 18.5), C.cream, 'left');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(250, 22, 1.2, 26);
    const objText = L(obj.key, obj.args), objKey = L('obj.' + obj.kind + '.short');
    UI.text(ctx, obj.kind === 'ring' ? L('hud.ring', { n: obj.n, t: obj.t }) : obj.kind === 'drop' ? L('hud.drop') : obj.kind === 'land' ? L('lp.mode') : obj.kind === 'rollout' ? L('obj.done') : obj.kind === 'free' ? L('obj.freeShort') : '', 268, 25, AP.font(700, 11.5), C.teal, 'left');
    UI.text(ctx, objText.length > 46 && AP.lang === 'zh' ? objText.slice(0, 46) + '…' : objText, 268, 46, AP.font(700, 15.5), C.cream, 'left');
    // dist & timer (free flight hides the timer/par pressure)
    const distTxt = (obj.distNM !== undefined ? obj.distNM.toFixed(2) : '—') + ' ' + L('nm');
    UI.text(ctx, L('hud.dist'), 900, 25, AP.font(700, 11), C.teal, 'right');
    UI.text(ctx, distTxt, 900, 47, AP.font(700, 21), C.amberHi, 'right');
    UI.text(ctx, L('hud.time'), 1010, 25, AP.font(700, 11), C.teal, 'right');
    if (M.free) {
      UI.text(ctx, L('free.timer'), 1005, 47, AP.font(700, 21), C.teal, 'left');
      UI.text(ctx, L('free.par'), 1246, 44, AP.font(600, 11.5), C.dim, 'right');
    } else {
      const overPar = M.time > c.par;
      UI.text(ctx, U.fmtTime(M.time), 1005, 48, AP.font(700, 25), overPar ? C.red : C.cream, 'left');
      UI.text(ctx, L('db.par') + ' ' + U.fmtTimeT(c.par), 1246, 44, AP.font(600, 12), overPar ? C.red : C.dim, 'right');
    }

    // ---------- heading ribbon ----------
    UI.panel(ctx, 470, 64, 340, 42, { r: 9, lw: 1.1 });
    ctx.save(); UI.rrect(ctx, 476, 67, 328, 36, 7); ctx.clip();
    // Decluttered heading ribbon: ticks every 10°, labels only every 20° (plus N/E/S/W), hidden behind the centre box.
    const ppd = 2.0, cxm = 640;
    for (let d = Math.floor((hdg - 68) / 10) * 10; d <= hdg + 68; d += 10) {
      const x = cxm + (d - hdg) * ppd, dd = U.wrap360(d), major = dd % 20 === 0, card = dd % 90 === 0;
      ctx.strokeStyle = card ? C.amberHi : major ? 'rgba(247,239,226,0.8)' : 'rgba(157,176,212,0.5)'; ctx.lineWidth = card ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(x, card ? 69 : 70); ctx.lineTo(x, card || major ? 76 : 73); ctx.stroke();
      if ((major || card) && Math.abs(x - cxm) >= 44) {
        const lbl = card ? (dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : 'W') : String(Math.round(dd / 10)).padStart(2, '0');
        UI.text(ctx, lbl, x, 90, AP.font(700, card ? 13.5 : 11.5), card ? C.amber : 'rgba(247,239,226,0.8)', 'center');
      }
    }
    ctx.restore();
    // heading box & pointer
    UI.rrect(ctx, 601, 88, 78, 21, 6); ctx.fillStyle = 'rgba(6,10,28,0.96)'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.3; ctx.stroke();
    UI.text(ctx, String(Math.round(hdg) % 360).padStart(3, '0') + '°', 640, 104, AP.font(700, 15.5), C.amberHi, 'center');
    ctx.beginPath(); ctx.moveTo(640, 64); ctx.lineTo(634, 72); ctx.lineTo(646, 72); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill();
    if (obj.bearing !== undefined && obj.kind !== 'rollout' && obj.kind !== 'done') {
      const db = U.wrap360(obj.bearing - hdg + 180) - 180, mx = cxm + U.clamp(db * ppd, -156, 156), inV = Math.abs(db) < 100;
      ctx.save(); ctx.globalAlpha = inV ? 1 : 0.55;
      ctx.beginPath(); ctx.moveTo(mx, 67); ctx.lineTo(mx + 6, 73); ctx.lineTo(mx, 79); ctx.lineTo(mx - 6, 73); ctx.closePath();
      ctx.fillStyle = obj.kind === 'land' ? C.amber : C.teal; ctx.fill();
      ctx.restore();
    }

    // ---------- rival ghost race strip (top-right) + gate streak bar (top-left) mirroring the heading ribbon ----------
    if (M.rival && M.rivalOn !== false) HUD.raceBar(ctx, g, M, f);
    if (M.totalGates > 0 && !M.free && g.viewMode !== 'cockpit') HUD.streakBar(ctx, g, M);
    if (!M.free && g.viewMode !== 'cockpit') HUD.cargoChip(ctx, g, M, f);
    const paxLanding = M.landing && !f.landed && !f.crashed;
    if (g.viewMode !== 'cockpit' && !paxLanding && !M.free) { HUD.paxChip(ctx, g, M, f); }
    if (g.viewMode !== 'cockpit' && !paxLanding) { HUD.auroraSciChip(ctx, g, M, f); }
    if (g.viewMode !== 'cockpit' && !g.lesson && !M.free) HUD.tutorialChip(ctx, g, M, f, paxLanding);
    HUD.navPanel(ctx, g, M, f, hdg);
    // ---------- left: ALT tape + VS ----------
    UI.panel(ctx, 22, 136, 116, 250, { r: 9 });
    UI.text(ctx, L('hud.alt'), 80, 153, AP.font(700, 11), C.teal, 'center');
    ctx.save(); UI.rrect(ctx, 27, 162, 106, 178, 5); ctx.clip();
    const altY = 250, ppf = 0.27;
    for (let a = Math.max(0, Math.floor((altFt - 330) / 100) * 100); a <= altFt + 330; a += 100) {
      const y = altY - (altFt - a) * ppf; if (y < 150 || y > 350) continue;
      ctx.strokeStyle = 'rgba(247,239,226,0.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(a % 200 === 0 ? 46 : 39, y); ctx.stroke();
      UI.text(ctx, U.comma(a), 132, y + 4, AP.font(600, 12.5), 'rgba(247,239,226,0.62)', 'right');
    }
    ctx.restore();
    UI.rrect(ctx, 32, 231, 96, 37, 7); ctx.fillStyle = 'rgba(6,10,28,0.95)'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.stroke();
    UI.text(ctx, U.comma(Math.round(altFt / 10) * 10), 80, 257, AP.font(700, 26), C.amberHi, 'center');
    UI.text(ctx, L('hud.agl') + ' ' + U.comma(Math.round(aglFt / 10) * 10) + ' ' + L('db.alt').replace('ALT ', ''), 80, 374, AP.font(600, 11.5), C.dim, 'center');
    UI.panel(ctx, 22, 392, 116, 48, { r: 9 });
    UI.text(ctx, L('hud.vs'), 80, 406, AP.font(700, 10), C.teal, 'center');
    // signed vertical speed: ▲ + climb, ▼ − descent (descent of 1,500+ fpm turns red)
    const vsCol = vsFpm <= -1500 ? C.red : Math.abs(vsFpm) > 150 ? C.amberHi : C.cream;
    UI.text(ctx, (vsFpm >= 0 ? '▲ +' : '▼ −') + U.comma(Math.abs(Math.round(vsFpm / 10) * 10)), 80, 426, AP.font(700, 18), vsCol, 'center');
    UI.text(ctx, 'FPM', 80, 436, AP.font(600, 8.5), C.dim, 'center');

    // ---------- right: SPD tape + engine bars ----------
    UI.panel(ctx, 1142, 136, 116, 250, { r: 9 });
    UI.text(ctx, L('hud.spd'), 1200, 153, AP.font(700, 11), C.teal, 'center');
    ctx.save(); UI.rrect(ctx, 1147, 162, 106, 178, 5); ctx.clip();
    const spdY = 250, ppk = 0.62;
    for (let s = Math.max(0, Math.floor((spdKt - 130) / 10) * 10); s <= spdKt + 130; s += 10) {
      const y = spdY - (spdKt - s) * ppk; if (y < 150 || y > 350) continue;
      ctx.strokeStyle = 'rgba(247,239,226,0.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(1254, y); ctx.lineTo(s % 20 === 0 ? 1238 : 1245, y); ctx.stroke();
      if (s % 20 === 0) UI.text(ctx, String(s), 1145, y + 4, AP.font(600, 12.5), 'rgba(247,239,226,0.62)', 'left');
    }
    // stall band (red hatched low-speed margin)
    const sy = spdY - (spdKt - 42) * ppk; ctx.fillStyle = 'rgba(255,80,70,0.16)'; ctx.fillRect(1147, sy, 106, Math.max(0, 340 - sy));
    ctx.restore();
    UI.rrect(ctx, 1152, 231, 96, 37, 7); ctx.fillStyle = 'rgba(6,10,28,0.95)'; ctx.fill(); ctx.strokeStyle = f.stall ? C.red : C.amber; ctx.lineWidth = 1.6; ctx.stroke();
    UI.text(ctx, String(Math.round(spdKt)), 1200, 257, AP.font(700, 26), f.stall ? C.red : C.amberHi, 'center');
    UI.text(ctx, 'GS ' + Math.round(gsKt) + ' ' + L('kt'), 1200, 374, AP.font(600, 11.5), C.dim, 'center');
    UI.panel(ctx, 1142, 392, 116, 112, { r: 9 });
    const rows = [
      [L('hud.thr'), Math.round(f.throttle * 100) + '%', f.throttle, C.amber],
      [L('hud.fuel'), Math.round(fuelPct) + '%', fuelPct / 100, lowFuel ? C.red : C.teal],
      [L('hud.temp'), Math.round(f.engineTemp) + '°', (f.engineTemp - 40) / 72, f.overheat ? C.red : (f.engineTemp < 52 && !f.carbHeat) ? '#9fe8ff' : C.amberHi]
    ];
    rows.forEach((r, i) => {
      const y = 407 + i * 31;
      UI.text(ctx, r[0], 1150, y, AP.font(700, 10.5), C.teal, 'left'); UI.text(ctx, r[1], 1250, y, AP.font(700, 12.5), i === 1 && lowFuel ? C.red : C.cream, 'right');
      UI.bar(ctx, 1150, y + 5, 100, 7, r[2], r[3]);
    });
    if (M.reservePct) { const rtx = 1150 + 100 * U.clamp(M.reservePct / 100, 0.02, 1); ctx.fillStyle = '#ffb347'; ctx.fillRect(rtx - 1, 443, 2, 10); ctx.fillRect(rtx - 3, 441, 6, 2); } // planned reserve marker on the fuel bar
    // carb heat + oil pressure chip (J toggles carb heat; carb heat keeps the engine warm and the oil pressure up)
    const lowOilP = (f.oilPress === undefined ? 62 : f.oilPress) < 42, coldEngP = f.engineTemp < 52 && !f.carbHeat;
    UI.text(ctx, L('hud.carb') + ' ' + (f.carbHeat ? L('hud.on') : L('hud.off')), 1150, 498, AP.font(700, 8.8), f.carbHeat ? C.amberHi : coldEngP ? '#9fe8ff' : C.dim, 'left');
    UI.text(ctx, 'OIL ' + Math.round(f.oilPress === undefined ? 62 : f.oilPress), 1250, 498, AP.font(700, 8.8), lowOilP ? C.red : C.cream, 'right');
    // aurora surge meter: live geomagnetic swell (brightens the curtains, surge gates earn a bonus)
    const sgl = AP.Mission.surgeAt ? AP.Mission.surgeAt(M.time, g.contractIdx).lvl : 0, surging = sgl > 0.55;
    UI.panel(ctx, 1142, 512, 116, 48, { r: 9, stroke: surging ? 'rgba(255,179,71,0.55)' : undefined });
    UI.text(ctx, L('hud.aurora'), 1150, 527, AP.font(700, 10.5), C.teal, 'left');
    UI.text(ctx, surging ? L('hud.surge') : sgl > 0.2 ? L('hud.active') : L('hud.calm'), 1250, 527, AP.font(700, 10.5), surging ? C.amberHi : C.dim, 'right');
    UI.bar(ctx, 1150, 533, 100, 7, Math.max(0.06, sgl), surging ? C.amber : C.teal);
    UI.text(ctx, surging ? L('hud.surgeHint') : L('hud.surgeGates', { n: M.surgeGates || 0 }), 1150, 552, AP.font(600, 9), surging ? C.amberHi : C.dim, 'left');

    // ---------- bottom strip: gear/flap/ice/dmg/brake lamps + wind ----------
    const landingMode = M.landing && !f.landed && !f.crashed && obj.kind === 'land';
    const gearOk = f.gearDown && f.gear > 0.9;
    const chips = [
      { k: L('hud.gear'), v: f.gear > 0.05 && f.gear < 0.95 ? L('hud.transit') : f.gearDown ? L('hud.down') : L('hud.up'), col: f.gearDown ? (f.gear < 0.95 ? C.amber : C.teal) : (landingMode ? C.red : C.cream) },
      { k: L('hud.flap'), v: f.flaps === 0 ? '0' : 'F' + f.flaps, col: f.flaps > 0 ? C.teal : C.cream },
      { k: L('hud.ice'), v: Math.round(f.ice * 100) + '%', col: f.ice > 0.45 ? C.red : f.ice > 0.2 ? C.amber : C.teal },
      { k: L('hud.dmg'), v: Math.round(f.damage) + '%', col: f.damage > 60 ? C.red : f.damage > 20 ? C.amber : C.teal },
      { k: L('hud.brk'), v: g.ctl && g.ctl.brake ? L('hud.on') : L('hud.off'), col: g.ctl && g.ctl.brake ? C.amber : C.dim }
    ];
    const cockpit = g.viewMode === 'cockpit';
    if (!cockpit) {
      UI.panel(ctx, 282, 662, 716, 42, { r: 10, lw: 1.2 });
      chips.forEach((ch, i) => {
        const x = 292 + i * 72;
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 65, 671, 1, 24);
        UI.text(ctx, ch.k, x, 676, AP.font(700, 9.5), C.teal, 'left'); UI.text(ctx, ch.v, x, 695, AP.font(700, 14.5), ch.col, 'left');
      });
      // wind compass: arrow shows where the wind is blowing relative to the nose
      const wr = AP.Flight.windRel(f), wx = 696, wy = 683;
      ctx.beginPath(); ctx.arc(wx, wy, 14, 0, 6.2832); ctx.fillStyle = 'rgba(6,10,28,0.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(77,240,207,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(wr.relAngle);
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fillStyle = C.teal; ctx.fill(); ctx.restore();
      const wlH = AP.Mission.windLayer ? AP.Mission.windLayer(f.agl) : { id: 'surface', mul: 1 };
      UI.text(ctx, L('hud.wind') + ' · ' + L('wind.' + wlH.id) + ' ×' + wlH.mul.toFixed(2), 720, 676, AP.font(700, 9.2), C.teal, 'left');
      const baseKt = Math.round(f.wind.kt), gustShow = wr.gust && wr.gust >= baseKt + 3;
      UI.text(ctx, Math.round(wr.fromDir) + '° / ' + String(baseKt).padStart(2, '0') + (gustShow ? 'G' + String(wr.gust).padStart(2, '0') : '') + ' ' + L('kt'), 720, 693, AP.font(700, 15), C.cream, 'left');
      UI.text(ctx, (wr.head >= 0 ? 'HD ' : 'TL ') + Math.abs(Math.round(wr.head)) + '  ' + 'XW ' + (wr.cross >= 0 ? 'R' : 'L') + Math.abs(Math.round(wr.cross)), 978, 690, AP.font(600, 11.5), C.dim, 'right');
      // attitude indicator
      HUD.attitude(ctx, 640, 590, 62, f, t);
    } else {
      HUD.cockpitPanel(ctx, g, chips);
    }

    // ---------- minimap + co-pilot radio log ----------
    HUD.minimap(ctx, g, obj);
    if (!cockpit) { HUD.radioPanel(ctx, g); HUD.thermalChip(ctx, g, M, f); }

    // ---------- landing guidance panel ----------
    if (landingMode) HUD.landingPanel(ctx, g, obj);

    // ---------- world-space objective markers: gate chevrons + diamond/distance label ----------
    if (obj.kind === 'ring' && obj.x !== undefined && !f.crashed && !f.landed) HUD.ringChevrons(ctx, g, obj);
    if (obj.x !== undefined && !f.crashed && obj.kind !== 'rollout' && obj.kind !== 'done' && !(obj.kind === 'land' && landingMode)) {
      HUD.marker3D(ctx, g, obj, hdg);
    }
    if (M.side && M.side.active && !M.side.done && !f.crashed) HUD.sideMarker(ctx, g, M, f, hdg);
    const skeH = (AP.Mission.skyEventAt && g.contract && !(g.shotStaged && g.stageKind === 'landing') && !M.free && !M.lesson) ? AP.Mission.skyEventAt(M.time, g.contractIdx, g.contract.par) : null;
    if (skeH) HUD.skyChip(ctx, g, M, f, skeH);
    if (M.atc) HUD.atcChip(ctx, g, M, f);
    if (g.viewMode !== 'cockpit') HUD.horizonChip(ctx, g, f, M);
    // ---------- flight-school checklist, pass stamp & free-flight hint ----------
    if (g.lesson) HUD.lessonPanel(ctx, g, M, f);
    if (M.free && !M.bigMap) {
      const ft = L('hint.free'), fw = UI.tw(ctx, ft, AP.font(700, 12.5)) + 32;
      UI.rrect(ctx, 640 - fw / 2, 496, fw, 28, 14); ctx.fillStyle = 'rgba(6,10,28,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(77,240,207,0.4)'; ctx.lineWidth = 1.1; ctx.stroke();
      UI.text(ctx, ft, 640, 515, AP.font(700, 12.5), C.teal, 'center');
    }
    // ---------- live feat-unlock toast ----------
    if (g.achToast && M.time < g.achToast.until && g.viewMode !== 'cockpit') HUD.achToastDraw(ctx, g, M);
    // ---------- emergency banner + aurora whiteout vignette ----------
    if (M.emg && M.emg.type === 'whiteout' && M.emg.lvl > 0.01) HUD.whiteout(ctx, g, M.emg.lvl);
    if (M.banner && M.time < M.banner.until) {
      const bt = L(M.banner.key), bw = UI.tw(ctx, bt, AP.font(700, 14.5)) + 44, bx = 640 - bw / 2, by = 112, bl = U.sat((M.banner.until - M.time) / 0.4);
      ctx.save(); ctx.globalAlpha = bl;
      UI.rrect(ctx, bx, by, bw, 32, 16); ctx.fillStyle = 'rgba(52,18,10,0.92)'; ctx.fill(); ctx.strokeStyle = C.red; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(bx + 18, by + 16, 4, 0, 6.2832); ctx.fillStyle = (Math.sin(t * 14) > 0 ? C.red : C.amberHi); ctx.fill();
      UI.text(ctx, bt, bx + 30, by + 21, AP.font(700, 14.5), '#ffe4d6', 'left');
      ctx.restore();
    }
    // ---------- warnings & hints ----------
    HUD.warnings(ctx, g, obj, landingMode, hdg);
    if (g.bigMap) HUD.bigMap(ctx, g);
    ctx.restore();
  };

  // Gate streak strip (top-left, mirrors the race strip): consecutive clean gates fill six pips and unlock
  // multiplier tiers ×1.25 / ×1.50 / ×2.00 shown live on the HUD; misses reset the streak.
  HUD.streakBar = function (ctx, g, M) {
    const x = 148, y = 64, w = 310, h = 42, s = M.streak || 0, mult = AP.Mission.streakMult(s), tier = s >= 6 ? 'III' : s >= 4 ? 'II' : s >= 2 ? 'I' : '—', hot = s >= 2;
    UI.panel(ctx, x, y, w, h, { r: 9, lw: 1.1, stroke: hot ? 'rgba(255,179,71,0.55)' : 'rgba(77,240,207,0.28)' });
    ctx.beginPath(); ctx.arc(x + 15, y + 15, 3.2, 0, 6.2832); ctx.fillStyle = hot ? C.amberHi : C.teal; ctx.fill();
    UI.text(ctx, AP.L('hud.streak'), x + 24, y + 19, AP.font(700, 10.5), hot ? C.amberHi : C.teal, 'left');
    UI.text(ctx, '×' + mult.toFixed(2) + ' · ' + AP.L('hud.streakTier', { t: tier }), x + w - 12, y + 19, AP.font(700, 12), hot ? C.amberHi : C.dim, 'right');
    for (let k = 0; k < 6; k++) {
      const px = x + 16 + k * 20, py = y + 27, on = k < Math.min(6, s);
      UI.rrect(ctx, px, py, 16, 7, 3); ctx.fillStyle = on ? (k >= 3 ? C.amberHi : C.amber) : 'rgba(255,255,255,0.09)'; ctx.fill();
      ctx.strokeStyle = on ? 'rgba(255,220,150,0.7)' : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1; ctx.stroke();
    }
    UI.text(ctx, 'STREAK ' + s + (M.bestStreak > s ? '  ·  BEST ' + M.bestStreak : ''), x + w - 12, y + 34, AP.font(700, 9.2, 'm'), hot ? C.cream : C.dim, 'right');
  };

  // Feat-unlock toast: slides in under the heading ribbon with a gold medal burst when Wren or Control unlocks a feat mid-flight.
  HUD.achToastDraw = function (ctx, g, M) {
    const t = g.achToast, left = t.until - M.time, k = U.sat((4.2 - left) / 0.3), fade = U.sat(left / 0.5) * k;
    const f = D.FEATS.filter(x => x.id === t.id)[0]; if (!f) return;
    const nm = AP.D(f.name), y = 152 - (1 - k) * 14, w = 268, x = 640 - w / 2;
    ctx.save(); ctx.globalAlpha = fade;
    const gl = ctx.createLinearGradient(x, 0, x + w, 0); gl.addColorStop(0, 'rgba(46,32,8,0.94)'); gl.addColorStop(0.5, 'rgba(70,46,10,0.96)'); gl.addColorStop(1, 'rgba(46,32,8,0.94)');
    UI.rrect(ctx, x, y, w, 40, 20); ctx.fillStyle = gl; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 24, y + 20, 12, 0, 6.2832); ctx.fillStyle = C.amberHi; ctx.fill(); ctx.strokeStyle = '#fff4d6'; ctx.lineWidth = 1.4; ctx.stroke();
    UI.text(ctx, '★', x + 24, y + 25, AP.font(700, 13), '#2c1a04', 'center');
    UI.text(ctx, AP.L('ach.unlocked'), x + 44, y + 15, AP.font(700, 8.8), C.teal, 'left');
    UI.text(ctx, UI.ellipsis(ctx, nm, w - 58, AP.font(700, 14)), x + 44, y + 31, AP.font(700, 14), C.cream, 'left');
    ctx.restore();
  };

  // Flight-school checklist card (top-right under the race strip) with live ticked steps and a pass stamp overlay.
  HUD.lessonPanel = function (ctx, g, M, f) {
    const ls = g.lesson; if (!ls || g.viewMode === 'cockpit') return;
    const def = ls.def, x = 836, y = 112, w = 290, rows = def.steps.length, h = 34 + rows * 21;
    UI.panel(ctx, x, y, w, h, { r: 10, lw: 1.2, stroke: ls.done ? 'rgba(77,240,207,0.7)' : 'rgba(255,179,71,0.45)' });
    ctx.beginPath(); ctx.arc(x + 15, y + 15, 3.2, 0, 6.2832); ctx.fillStyle = ls.done ? C.teal : C.amber; ctx.fill();
    UI.text(ctx, L('ls.tag', { n: String(D.LESSONS.findIndex(l => l.id === ls.id) + 1).padStart(2, '0') }) + ' · ' + AP.D(def.name), x + 24, y + 19, AP.font(700, 10.5), ls.done ? C.teal : C.amberHi, 'left');
    def.steps.forEach((st, i) => {
      const yy = y + 39 + i * 21, done = i < ls.step, cur = i === ls.step && !ls.done;
      ctx.beginPath(); ctx.arc(x + 16, yy - 3.5, 5.5, 0, 6.2832); ctx.fillStyle = done ? C.teal : 'rgba(255,255,255,0.08)'; ctx.fill();
      ctx.strokeStyle = done ? C.teal : cur ? C.amber : 'rgba(160,175,205,0.5)'; ctx.lineWidth = 1.3; ctx.stroke();
      if (done) UI.text(ctx, '✓', x + 16, yy, AP.font(700, 9.5), '#062028', 'center');
      UI.text(ctx, UI.ellipsis(ctx, L(st.key), w - 46, AP.font(done ? 600 : 700, 11, 'b')), x + 28, yy, AP.font(done ? 600 : 700, 11, 'b'), done ? 'rgba(180,230,220,0.75)' : cur ? C.cream : 'rgba(200,210,232,0.6)', 'left');
    });
    if (ls.done) {
      // pass stamp pops onto the center of the screen
      const k = U.sat(ls.passT / 0.28), sc = 1 + 0.45 * Math.pow(1 - k, 3), a = U.sat(k * 1.6);
      ctx.save(); ctx.translate(640, 400); ctx.rotate(-0.08); ctx.scale(sc, sc); ctx.globalAlpha = a;
      ctx.shadowColor = C.teal; ctx.shadowBlur = 26;
      UI.rrect(ctx, -168, -42, 336, 84, 14); ctx.fillStyle = 'rgba(10,44,48,0.92)'; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 3; ctx.stroke();
      ctx.shadowBlur = 0; UI.rrect(ctx, -159, -33, 318, 66, 10); ctx.strokeStyle = 'rgba(77,240,207,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
      UI.text(ctx, '★ ' + L('ls.passed') + ' ★', 0, -6, AP.font(700, 25), C.teal, 'center');
      UI.text(ctx, L('ls.passReward', { c: def.reward }), 0, 20, AP.font(700, 14), C.amberHi, 'center');
      ctx.restore();
    }
  };

  // Rival ghost race strip: "RACE · VESPER" with live signed gap and a twin-marker course bar, plus a small
  // projected VESPER tag over the ghost itself.
  HUD.raceBar = function (ctx, g, M, f) {
    const r = M.rival; if (!r) return;
    const x = 836, y = 64, w = 290, h = 42;
    UI.panel(ctx, x, y, w, h, { r: 9, lw: 1.1, stroke: 'rgba(158,120,255,0.5)' });
    ctx.beginPath(); ctx.arc(x + 15, y + 14, 3.2, 0, 6.2832); ctx.fillStyle = 'rgba(170,136,255,0.95)'; ctx.fill();
    UI.text(ctx, L('race.title'), x + 24, y + 18, AP.font(700, 10.5), '#c9b6ff', 'left');
    const ahead = r.gapSec >= 0, gapTxt = (ahead ? '+' : '−') + Math.abs(r.gapSec).toFixed(1) + 's';
    UI.text(ctx, gapTxt, x + w - 12, y + 19, AP.font(700, 14.5), ahead ? C.teal : C.amberHi, 'right');
    const bx = x + 14, bw = w - 28, by = y + 27;
    UI.rrect(ctx, bx, by, bw, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
    const pp = U.sat(r.planeArc / Math.max(1, r.total)), rp = U.sat(r.rivalArc / Math.max(1, r.total));
    // course track with a teal player arrow and a violet VESPER diamond
    UI.rrect(ctx, bx, by, Math.max(3, bw * Math.min(pp, rp)), 6, 3); ctx.fillStyle = ahead ? 'rgba(77,240,207,0.34)' : 'rgba(170,136,255,0.34)'; ctx.fill();
    const vx = bx + bw * rp, px = bx + bw * pp;
    ctx.save(); ctx.translate(vx, by + 3); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#b79cff'; ctx.fillRect(-3.6, -3.6, 7.2, 7.2); ctx.restore();
    ctx.beginPath(); ctx.moveTo(px + 4.6, by + 3); ctx.lineTo(px - 3.6, by - 2.2); ctx.lineTo(px - 3.6, by + 8.2); ctx.closePath(); ctx.fillStyle = C.teal; ctx.fill();
    // world-space VESPER tag
    if (g.cam && g.cam.project && !f.crashed) {
      const p = g.cam.project(g.cam, r.pos.x, r.pos.y + 4.2, r.pos.z);
      if (p.ok && p.front && p.x > 150 && p.x < 1130 && p.y > 100 && p.y < 660) {
        const lbl = L('race.tag'), lw = UI.tw(ctx, lbl, AP.font(700, 10)) + 16;
        UI.rrect(ctx, p.x - lw / 2, p.y - 20, lw, 18, 9); ctx.fillStyle = 'rgba(24,14,56,0.82)'; ctx.fill(); ctx.strokeStyle = 'rgba(170,136,255,0.8)'; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4, p.y - 6); ctx.lineTo(p.x + 4, p.y - 6); ctx.closePath(); ctx.fillStyle = '#b79cff'; ctx.fill();
        UI.text(ctx, lbl, p.x, p.y - 7, AP.font(700, 10), '#d9ccff', 'center');
      }
    }
  };

  // Aurora whiteout overlay: thick pale-teal vignette, drifting scan shimmer and glowing instrument rims.
  HUD.whiteout = function (ctx, g, lvl) {
    const rf = g.profile && g.profile.settings && g.profile.settings.reduceFlash;
    const a = U.sat(lvl) * (rf ? 0.42 : 1);
    const rg = ctx.createRadialGradient(640, 320, 120, 640, 360, 720);
    rg.addColorStop(0, 'rgba(190,246,236,0)'); rg.addColorStop(0.55, 'rgba(180,242,232,' + (0.20 * a).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(214,252,246,' + (0.78 * a).toFixed(3) + ')');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 1280, 720);
    if (!rf) {
      ctx.save(); ctx.globalAlpha = 0.10 * a; ctx.strokeStyle = '#d6fff8'; ctx.lineWidth = 1.2;
      for (let yy = 60 + ((g.time * 90) % 16); yy < 700; yy += 16) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(1280, yy); ctx.stroke(); }
      ctx.restore();
    }
    // instruments glow teal through the haze
    ctx.save(); ctx.shadowColor = C.teal; ctx.shadowBlur = 22 * a; ctx.strokeStyle = 'rgba(170,250,235,' + (0.65 * a).toFixed(3) + ')'; ctx.lineWidth = 2;
    UI.rrect(ctx, 32, 231, 96, 37, 7); ctx.stroke(); UI.rrect(ctx, 1152, 231, 96, 37, 7); ctx.stroke();
    if (g.viewMode === 'cockpit') { for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(322 + k * 128, 636, 52, 0, 6.2832); ctx.stroke(); } }
    ctx.restore();
  };

  // Artificial horizon ball with bank scale and fixed aircraft symbol.
  HUD.attitude = function (ctx, cx, cy, r, f, t) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 6.2832); ctx.fillStyle = 'rgba(7,11,32,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(-f.roll); ctx.translate(0, U.clamp(f.pitch, -1.2, 1.2) * 128);
    const g = ctx.createLinearGradient(0, -160, 0, 0); g.addColorStop(0, '#1c4f9a'); g.addColorStop(1, '#3d8fd0');
    ctx.fillStyle = g; ctx.fillRect(-160, -220, 320, 220);
    const gg = ctx.createLinearGradient(0, 0, 0, 160); gg.addColorStop(0, '#7a4a1e'); gg.addColorStop(1, '#2c1a10');
    ctx.fillStyle = gg; ctx.fillRect(-160, 0, 320, 220);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-160, 0); ctx.lineTo(160, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(247,239,226,0.75)'; ctx.lineWidth = 1.4;
    for (let k = -3; k <= 3; k++) {
      if (!k) continue; const y = -k * 26, w = k > 0 ? 22 : 16 + k * 2;
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(0, -132); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // bank arc + aircraft symbol
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(247,239,226,0.65)'; ctx.lineWidth = 1.4;
    [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].forEach(d => {
      const a = U.rad(d - 90), r0 = r - 3, r1 = d % 30 === 0 ? r - 10 : r - 7;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    });
    ctx.rotate(f.roll);
    ctx.beginPath(); ctx.moveTo(0, -r + 4); ctx.lineTo(-5, -r + 12); ctx.lineTo(5, -r + 12); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-14, 0); ctx.lineTo(-9, 6); ctx.lineTo(-4, 0); ctx.moveTo(34, 0); ctx.lineTo(14, 0); ctx.lineTo(9, 6); ctx.lineTo(4, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, 6.2832); ctx.fillStyle = '#ffe3ae'; ctx.fill();
    ctx.restore();
  };

  // Cargo chip (top-left under the streak strip): class badge, weight and the live handling rule for this sortie.
  HUD.cargoChip = function (ctx, g, M, f) {
    const c = g.contract; if (!c) return;
    const id = c.cargoType || 'letters', cg = AP.Mission.cargoOf(c), x = 148, y = 110, w = 310, h = 26;
    const ICON = { letters: '✉', medicine: '✚', fish: '≈', parts: '⚙', fireworks: '✦' };
    let stTxt, stCol, hot = false;
    if (cg.fragile) {
      hot = true;
      if ((f.turb || 0) > 0.55) { stTxt = L('cargo.stTurb'); stCol = C.red; }
      else { stTxt = L('cargo.stFragile'); stCol = C.amberHi; }
    } else if (cg.perish) {
      const fresh = Math.round(U.clamp(1 - M.time / c.par, 0, 1) * 100);
      stTxt = L('cargo.stFresh', { p: fresh }); stCol = fresh > 55 ? C.teal : fresh > 20 ? C.amber : C.red; hot = fresh <= 55;
    } else if (cg.heavy) { hot = true; stTxt = L('cargo.stHeavy'); stCol = C.amberHi; }
    else if (cg.volatile) {
      const noIce = (f.peakIce || 0) < 0.1 && (f.ice || 0) < 0.1;
      hot = !noIce;
      if (noIce) { stTxt = L('cargo.stVolatile'); stCol = C.teal; } else { stTxt = L('cargo.stIced'); stCol = C.red; }
    } else { stTxt = L('cargo.stStd'); stCol = C.teal; }
    UI.panel(ctx, x, y, w, h, { r: 8, lw: 1.1, stroke: hot ? 'rgba(255,179,71,0.55)' : 'rgba(77,240,207,0.32)' });
    UI.rrect(ctx, x + 5, y + 5, 18, 16, 4); ctx.fillStyle = 'rgba(255,179,71,0.2)'; ctx.fill();
    UI.text(ctx, ICON[id] || '✉', x + 14, y + 17.5, AP.font(700, 11), C.amberHi, 'center');
    UI.text(ctx, L('hud.cargo') + ' · ' + AP.D(cg.short).toUpperCase() + (c.cargo ? ' ' + c.cargo + ' ' + L('kg') : ''), x + 29, y + 17.5, AP.font(700, 10.2), C.cream, 'left');
    UI.text(ctx, stTxt, x + w - 10, y + 17.5, AP.font(700, 9.6), stCol, 'right');
  };

  // VOR navigation panel (bottom-right): tuned beacon, Morse ident, relative-bearing needle dial and bearing/dist readout.
  HUD.navPanel = function (ctx, g, M, f, hdg) {
    const info = AP.Mission.navInfo ? AP.Mission.navInfo(g, f) : null; if (!info) return;
    const b = info.beacon, x = 1052, y = 568, w = 206, h = 140;
    const tunedDest = !!(M.destAp && b.ap === M.destAp.id), onCorridor = tunedDest && !M.free && (M.navOnT || 0) >= 1.0;
    const identHi = M.navIdentPulse !== undefined && Math.abs(M.time - M.navIdentPulse) < 0.4;
    UI.panel(ctx, x, y, w, h, { r: 10, lw: 1.2, stroke: onCorridor ? 'rgba(77,240,207,0.55)' : 'rgba(255,179,71,0.38)' });
    ctx.beginPath(); ctx.arc(x + 13, y + 14, 3, 0, 6.2832); ctx.fillStyle = onCorridor ? C.teal : C.amber; ctx.fill();
    UI.text(ctx, L('hud.nav'), x + 21, y + 18, AP.font(700, 10.2), C.teal, 'left');
    UI.text(ctx, L('hud.navTune'), x + w - 10, y + 18, AP.font(700, 8.6), C.amberHi, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(x + 10, y + 24, w - 20, 1);
    // station badge, name, live Morse ident string
    UI.rrect(ctx, x + 10, y + 30, 22, 22, 5); ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.3; ctx.stroke();
    UI.text(ctx, b.letter, x + 21, y + 46, AP.font(700, 15), C.amberHi, 'center');
    UI.text(ctx, UI.ellipsis(ctx, AP.D(b.name), 118, AP.font(700, 11.2)), x + 39, y + 39, AP.font(700, 11.2), C.cream, 'left');
    UI.text(ctx, L('hud.navIdent') + ' ' + b.morse.split('').map(ch => ch === '-' ? '—' : '·').join(' '), x + 39, y + 51, AP.font(700, 9.2, 'm'), identHi ? C.amberHi : C.dim, 'left');
    // compass rose with needle rotated to the beacon's relative bearing
    const cx = x + 44, cy = y + 94, R = 27;
    ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, 6.2832); ctx.fillStyle = 'rgba(6,10,28,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.5)'; ctx.lineWidth = 1.3; ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * 6.2832; ctx.strokeStyle = 'rgba(247,239,226,0.5)'; ctx.lineWidth = k % 3 === 0 ? 1.6 : 1;
      ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * (R - 1), cy - Math.cos(a) * (R - 1)); ctx.lineTo(cx + Math.sin(a) * (R - 7), cy - Math.cos(a) * (R - 7)); ctx.stroke();
    }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(U.rad(info.rel));
    ctx.strokeStyle = C.amberHi; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -R + 7); ctx.lineTo(0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -R + 5); ctx.lineTo(-4.4, -R + 13); ctx.lineTo(4.4, -R + 13); ctx.closePath(); ctx.fillStyle = C.amberHi; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx - 3.5, cy - R - 5); ctx.lineTo(cx + 3.5, cy - R - 5); ctx.closePath(); ctx.fillStyle = C.cream; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 6.2832); ctx.fillStyle = C.amber; ctx.fill();
    // readouts: magnetic bearing, distance, relative angle
    const rx = x + 82;
    UI.text(ctx, L('hud.navBearing'), rx, y + 68, AP.font(700, 8.6), C.teal, 'left');
    UI.text(ctx, String(Math.round(info.bearing) % 360).padStart(3, '0') + '°', rx, y + 87, AP.font(700, 19), C.amberHi, 'left');
    UI.text(ctx, info.distNM.toFixed(2) + ' ' + L('nm'), rx, y + 103, AP.font(700, 11.5), C.cream, 'left');
    UI.text(ctx, (info.rel >= 0 ? 'R ' : 'L ') + Math.abs(Math.round(info.rel)) + '°', x + w - 10, y + 103, AP.font(700, 10.5), C.cream, 'right');
    const stTxt = onCorridor ? L('hud.navGuided') : (tunedDest && !M.free) ? L('hud.navAlign') : L('hud.navAid'), stCol = onCorridor ? C.teal : tunedDest ? C.amberHi : C.dim;
    UI.rrect(ctx, x + 10, y + 122, w - 20, 13, 5); ctx.fillStyle = onCorridor ? 'rgba(16,70,74,0.75)' : 'rgba(8,16,38,0.75)'; ctx.fill();
    UI.text(ctx, stTxt, x + 14, y + 131.5, AP.font(700, 8.8), stCol, 'left');
    UI.text(ctx, L('hud.navTo') + ' ' + b.letter, x + w - 14, y + 131.5, AP.font(700, 8.8), C.dim, 'right');
  };

  // Registration tail number painted on the rear fuselage (projected from the 3D aircraft; used in title & chase flight).
  HUD.registrationOnPlane = function (ctx, g) {
    const f = g && g.flight, cam = g && g.cam, p = g && g.profile;
    if (!f || !cam || !cam.eye || !p || !AP.Camera || !AP.Camera.project) return;
    const project = AP.Camera.project;
    const reg = p.planeReg || 'AP-000'; if (!reg) return;
    const fx = Math.sin(f.yaw), fz = -Math.cos(f.yaw), rx = Math.cos(f.yaw), rz = Math.sin(f.yaw);
    const lat = (cam.eye[0] - f.x) * rx + (cam.eye[2] - f.z) * rz;
    // side of the fuselage facing the camera; when the camera sits dead astern (chase view) use the starboard shoulder
    const side = Math.abs(lat) < 0.9 ? 1 : (lat >= 0 ? 1 : -1);
    const back = 2.25, x = f.x - fx * back + rx * side * 1.1, z = f.z - fz * back + rz * side * 1.1, y = f.y + 1.16;
    const pb = project(cam, x, y, z);
    if (!pb.ok || !pb.front || pb.x < 40 || pb.x > 1240 || pb.y < 40 || pb.y > 690) return;
    const dist = Math.hypot(cam.eye[0] - x, cam.eye[1] - y, cam.eye[2] - z), pc = 720 / (2 * Math.max(5, dist) * Math.tan(U.rad(cam.fov || 55) / 2));
    const fs = U.clamp(pc * 0.34, 7, 22);
    let ang;
    if (g.state === 'title') {
      // align with the fuselage axis as projected, always reading left-to-right on screen
      const pa = project(cam, x + fx * 1.7, y, z + fz * 1.7), pbk = project(cam, x - fx * 1.7, y - 0.1, z - fz * 1.7);
      let vx = pa.x - pbk.x, vy = pa.y - pbk.y; if (!pa.ok || !pbk.ok || vx < 0) { vx = -vx; vy = -vy; }
      ang = U.clamp(Math.atan2(vy, vx), -0.55, 0.55);
    } else ang = U.clamp(f.roll * 0.35 - 0.09, -0.4, 0.4);
    ctx.save(); ctx.translate(pb.x, pb.y); ctx.rotate(ang); ctx.font = AP.font(900, Math.round(fs * 10) / 10);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1.4, fs * 0.18); ctx.strokeStyle = 'rgba(14,10,28,0.8)'; ctx.strokeText(reg, 0, 0);
    ctx.fillStyle = 'rgba(255,240,208,0.96)'; ctx.fillText(reg, 0, 0); ctx.restore();
  };

  // Passenger seat chip: named traveller + live comfort meter (turbulence, bank and landing affect it).
  HUD.paxChip = function (ctx, g, M, f) {
    if (!M.passenger || M.comfort === null || M.comfort === undefined) return;
    const x = 148, y = 140, w = 310, h = 24, cf = U.clamp(M.comfort, 0, 100), col = cf >= 70 ? C.teal : cf >= 40 ? C.amberHi : C.red;
    UI.panel(ctx, x, y, w, h, { r: 8, lw: 1.1, stroke: cf < 40 ? 'rgba(255,91,91,0.6)' : cf >= 70 ? 'rgba(77,240,207,0.34)' : 'rgba(255,179,71,0.5)' });
    UI.text(ctx, '● ' + L('hud.pax') + ' · ' + UI.ellipsis(ctx, AP.D(M.passenger.name), 112, AP.font(700, 8.8)), x + 9, y + 16.2, AP.font(700, 8.8), C.cream, 'left');
    UI.bar(ctx, x + 152, y + 9, 60, 6, cf / 100, col, 'rgba(255,255,255,0.10)');
    UI.text(ctx, L('hud.comfort') + ' ' + Math.round(cf) + '%', x + w - 9, y + 16.2, AP.font(700, 8.2), col, 'right');
  };

  // Aurora science chip: Kp forecast, live surge % and the K photograph / album counter.
  HUD.auroraSciChip = function (ctx, g, M, f) {
    const dateStr = (g.daily && g.daily.date) ? g.daily.date : AP.Mission.todayStr();
    const kp = AP.Mission.kpIndex ? AP.Mission.kpIndex(dateStr, g.contractIdx) : 3;
    const surge = M.staged ? 1 : (AP.Mission.surgeAt ? AP.Mission.surgeAt(M.time, g.contractIdx).lvl : 0);
    const albumN = (g.profile && g.profile.auroraAlbum) ? g.profile.auroraAlbum.length : 0;
    const x = 148, y = 168, w = 310, h = 24, hot = kp >= 6 || surge > 0.55;
    UI.panel(ctx, x, y, w, h, { r: 8, lw: 1.1, stroke: hot ? 'rgba(190,150,255,0.6)' : 'rgba(160,175,215,0.3)' });
    UI.text(ctx, '✦ AURORA SCI · Kp ' + kp + ' · ' + Math.round(surge * 100) + '%', x + 9, y + 16.2, AP.font(700, 9.2), hot ? '#e6d6ff' : C.cream, 'left');
    UI.text(ctx, L('hud.photoK') + ' · ' + L('hud.album') + ' ' + albumN, x + w - 9, y + 16.2, AP.font(700, 8.6), hot ? '#d6b8ff' : C.dim, 'right');
  };

  // Onboarding tutorial chip (top-left under the cargo / passenger / aurora chips; docks one slot higher in landing mode).
  HUD.tutorialChip = function (ctx, g, M, f, compact) {
    const tut = M.tut; if (!tut || !tut.active || g.viewMode === 'cockpit' || g.lesson || M.free) return;
    const st = U.clamp(tut.step | 0, 0, 3), x = 148, y = compact ? 138 : 196, w = 310, h = 42;
    UI.panel(ctx, x, y, w, h, { r: 8, lw: 1.2, stroke: 'rgba(255,179,71,0.62)' });
    UI.rrect(ctx, x + 5, y + 5, 18, 16, 4); ctx.fillStyle = 'rgba(255,179,71,0.24)'; ctx.fill();
    UI.text(ctx, '▶', x + 14, y + 17.5, AP.font(700, 9.2), C.amberHi, 'center');
    UI.text(ctx, L('tut.hdr', { n: st + 1, t: 4 }), x + 29, y + 17, AP.font(700, 9.6), C.amber, 'left');
    UI.text(ctx, L('tut.skip'), x + w - 9, y + 17, AP.font(700, 8.2), 'rgba(215,224,244,0.78)', 'right');
    UI.text(ctx, UI.ellipsis(ctx, L('tut.s' + (st + 1)), w - 20, AP.font(600, 9.8, 'b')), x + 9, y + 30.5, AP.font(600, 9.8, 'b'), C.cream, 'left');
    UI.bar(ctx, x + 8, y + 36.5, w - 16, 3, (st + 0.4) / 4, C.amber);
  };

  // Thermal/soaring chip (above the co-pilot radio card): live lift when riding a thermal column and the soaring bonus timer.
  HUD.thermalChip = function (ctx, g, M, f) {
    const th = M.inThermal || 0, tS = M.thermalT || 0; if (th <= 0.06 && tS < 3) return;
    const x = 264, y = 552, w = 300, h = 21, lift = M.thermalLift || 0, soaring = tS >= 3;
    UI.rrect(ctx, x, y, w, h, 10); ctx.fillStyle = soaring ? 'rgba(32,66,40,0.86)' : 'rgba(10,44,50,0.84)'; ctx.fill();
    ctx.strokeStyle = soaring ? C.teal : 'rgba(255,179,71,0.6)'; ctx.lineWidth = 1.1; ctx.stroke();
    UI.text(ctx, L('hud.thermal'), x + 12, y + 14.2, AP.font(700, 9.4), soaring ? C.teal : C.amberHi, 'left');
    UI.text(ctx, th > 0.06 ? L('hud.thermalLift', { v: lift.toFixed(1) }) : L('hud.soaring'), x + 68, y + 14.2, AP.font(700, 9.4), C.cream, 'left');
    UI.text(ctx, soaring ? L('hud.soaringChip', { t: tS.toFixed(1) }) : '', x + w - 10, y + 14.2, AP.font(700, 9.2), C.teal, 'right');
  };

  // Mini-map: cached chart + storm shading, route, gates, nearest strip highlight, aircraft.
  function mapXY(g, x, z, x0, y0, w, h) { return [x0 + (x + D.MAP_HALF) / (2 * D.MAP_HALF) * w, y0 + (z + D.MAP_HALF) / (2 * D.MAP_HALF) * h]; }
  HUD.minimap = function (ctx, g, obj) {
    const f = g.flight, M = g.mission, t = g.time, x = 22, y = 514, w = 236, h = 194;
    UI.panel(ctx, x, y, w, h, { r: 10, lw: 1.2 });
    UI.text(ctx, L('hud.mapHeader'), x + 12, y + 18, AP.font(700, 11), C.teal, 'left');
    UI.text(ctx, L('hud.mapSpan'), x + w - 10, y + 18, AP.font(600, 10.5), C.dim, 'right');
    const mx0 = x + 9, my0 = y + 25, mw = w - 18, mh = h - 33;
    ctx.save(); UI.rrect(ctx, mx0, my0, mw, mh, 6); ctx.clip();
    ctx.fillStyle = '#0a1233'; ctx.fillRect(mx0, my0, mw, mh);
    ctx.globalAlpha = 0.96; ctx.drawImage(T.mapCanvas, mx0, my0, mw, mh); ctx.globalAlpha = 1;
    // ---- weather radar layer: range rings centred on the aircraft, rotating sweep, drifting storm cells with icing tags ----
    const [rpx, rpy] = mapXY(g, f.x, f.z, mx0, my0, mw, mh), RR = Math.max(mw, mh) * 0.62;
    ctx.save(); ctx.strokeStyle = 'rgba(77,240,207,0.22)'; ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(rpx, rpy, RR * k / 3, 0, 6.2832); ctx.stroke(); }
    const swA = (t * 1.5) % 6.2832, swG = ctx.createRadialGradient(rpx, rpy, 2, rpx, rpy, RR);
    swG.addColorStop(0, 'rgba(77,240,207,0.26)'); swG.addColorStop(1, 'rgba(77,240,207,0)');
    ctx.beginPath(); ctx.moveTo(rpx, rpy); ctx.arc(rpx, rpy, RR, swA - 0.55, swA); ctx.closePath(); ctx.fillStyle = swG; ctx.fill();
    ctx.strokeStyle = 'rgba(120,255,225,0.55)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(rpx, rpy); ctx.lineTo(rpx + Math.cos(swA) * RR, rpy + Math.sin(swA) * RR); ctx.stroke();
    ctx.restore();
    // drifting storm cells (ice-blue cores + dashed icing rings + ICE tag)
    if (M.cells && AP.Mission.cellAt) M.cells.forEach((cell, ci) => {
      const cp = AP.Mission.cellAt(cell, M.time), [cx, cy] = mapXY(g, cp.x, cp.z, mx0, my0, mw, mh), rx = cell.r / (2 * D.MAP_HALF) * mw * 1.45, ry = cell.r / (2 * D.MAP_HALF) * mh * 1.45;
      const cg = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx); cg.addColorStop(0, 'rgba(96,150,235,0.52)'); cg.addColorStop(0.6, 'rgba(70,110,200,0.34)'); cg.addColorStop(1, 'rgba(70,110,200,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 6.2832); ctx.fill();
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(150,225,255,0.7)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, 6.2832); ctx.stroke(); ctx.restore();
      UI.text(ctx, '❄', cx, cy + 3.4, AP.font(700, 9.5), 'rgba(210,245,255,0.95)', 'center');
      if (ci === 0) UI.text(ctx, L('radar.cellTag'), cx + rx * 0.55 + 2, cy - ry * 0.55, AP.font(700, 7.5), 'rgba(170,225,255,0.85)', 'left');
    });
    // storm front
    if (M.storm) {
      const [sx, sy] = mapXY(g, M.storm.x, M.storm.z, mx0, my0, mw, mh), rx = M.storm.r / (2 * D.MAP_HALF) * mw, ry = M.storm.r / (2 * D.MAP_HALF) * mh;
      const rg = ctx.createRadialGradient(sx, sy, rx * 0.1, sx, sy, rx);
      rg.addColorStop(0, 'rgba(58,60,104,0.62)'); rg.addColorStop(0.75, 'rgba(48,52,92,0.42)'); rg.addColorStop(1, 'rgba(58,60,104,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, 6.2832); ctx.fill();
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(170,180,230,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    }
    // VOR beacons: all stations as small roses, the tuned one amber with a pulsing ring
    D.NAV.forEach((nb, ni) => {
      const [vx, vy] = mapXY(g, nb.x, nb.z, mx0, my0, mw, mh), tuned = ni === ((g.navIdx || 0) % D.NAV.length);
      if (tuned) { ctx.strokeStyle = 'rgba(255,179,71,0.85)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(vx, vy, 5.5 + 1.6 * Math.sin(t * 5), 0, 6.2832); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(vx, vy, 3.4, 0, 6.2832); ctx.fillStyle = tuned ? C.amberHi : 'rgba(12,26,56,0.9)'; ctx.fill();
      ctx.strokeStyle = tuned ? '#2a1604' : 'rgba(255,190,120,0.65)'; ctx.lineWidth = 1; ctx.stroke();
      UI.text(ctx, nb.letter, vx, vy + 2.8, AP.font(700, 6.4), tuned ? '#2a1604' : 'rgba(255,220,170,0.9)', 'center');
    });
    // route: flown part amber, remaining dashed teal
    const items = M.items;
    ctx.lineWidth = 1.6;
    const pathPts = [{ x: f.x, z: f.z }];
    for (let i = M.idx; i < items.length; i++) { const it = items[i]; pathPts.push(i === items.length - 1 ? { x: M.destAp.thrX, z: M.destAp.thrZ } : { x: it.x, z: it.z }); }
    ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(77,240,207,0.85)'; ctx.beginPath();
    pathPts.forEach((p, i) => { const [px, py] = mapXY(g, p.x, p.z, mx0, my0, mw, mh); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,179,71,0.65)'; ctx.beginPath();
    for (let i = 0; i < Math.min(M.idx + 1, items.length); i++) { const it = items[i], [px, py] = mapXY(g, it.x, it.z, mx0, my0, mw, mh); if (i === 0) ctx.moveTo(mx0 + mw / 2, my0 + mh / 2); ctx.lineTo(px, py); }
    ctx.stroke();
    // gate markers
    for (let i = 0; i < items.length; i++) {
      const it = items[i]; if (it.type === 'land') continue;
      const [px, py] = mapXY(g, it.x, it.z, mx0, my0, mw, mh);
      if (it.type === 'drop') { ctx.fillStyle = i < M.idx ? C.amber : C.amberHi; ctx.fillRect(px - 3, py - 3, 6, 6); ctx.strokeStyle = 'rgba(10,14,36,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(px - 3, py - 3, 6, 6); }
      else {
        const act = i === M.idx && M.phase === 'route';
        ctx.beginPath(); ctx.arc(px, py, act ? 4.2 + 0.8 * Math.sin(t * 5) : 3, 0, 6.2832);
        ctx.fillStyle = i < M.idx ? 'rgba(255,179,71,0.55)' : act ? C.teal : 'rgba(12,30,50,0.8)'; ctx.fill();
        ctx.strokeStyle = i < M.idx ? C.amber : C.teal; ctx.lineWidth = act ? 1.8 : 1.2; ctx.stroke();
      }
    }
    // runways of every airport & labels for the destination
    D.AIRPORTS.forEach(ap => {
      const [ax, ay] = mapXY(g, ap.x, ap.z, mx0, my0, mw, mh), hl = ap.len / (2 * D.MAP_HALF) * mw;
      ctx.strokeStyle = ap.id === M.destAp.id ? C.amber : 'rgba(247,239,226,0.55)'; ctx.lineWidth = ap.id === M.destAp.id ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(ax - ap.dirx * hl, ay - ap.dirz * hl); ctx.lineTo(ax + ap.dirx * hl, ay + ap.dirz * hl); ctx.stroke();
    });
    // emergency ice strips (dashed cyan-white bars, ❄ tag) and thermal markers (teal ^)
    (D.ICE_STRIPS || []).forEach(st => {
      const [x1, y1] = mapXY(g, st.x - st.dirx * st.len * 0.5, st.z - st.dirz * st.len * 0.5, mx0, my0, mw, mh);
      const [x2, y2] = mapXY(g, st.x + st.dirx * st.len * 0.5, st.z + st.dirz * st.len * 0.5, mx0, my0, mw, mh);
      ctx.save(); ctx.setLineDash([3, 2]); ctx.strokeStyle = 'rgba(160,228,255,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
      UI.text(ctx, '❄', (x1 + x2) / 2, (y1 + y2) / 2 - 4, AP.font(700, 7.5), 'rgba(190,238,255,0.98)', 'center');
    });
    (D.THERMALS || []).forEach(th => {
      const [tx, ty] = mapXY(g, th.x, th.z, mx0, my0, mw, mh);
      ctx.beginPath(); ctx.arc(tx, ty, 3.1, 0, 6.2832); ctx.strokeStyle = 'rgba(130,245,210,0.62)'; ctx.lineWidth = 1; ctx.stroke();
      UI.text(ctx, '▲', tx, ty + 2.2, AP.font(700, 5.6), 'rgba(170,250,225,0.9)', 'center');
    });
    // distress beacon side objective: pulsing rose SOS diamond
    if (M.side && M.side.active && !M.side.done) {
      const [sx2, sy2] = mapXY(g, M.side.site.x, M.side.site.z, mx0, my0, mw, mh), pl2 = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.strokeStyle = 'rgba(255,122,168,' + (0.55 + 0.4 * pl2).toFixed(2) + ')'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(sx2, sy2, 5 + 2.4 * pl2, 0, 6.2832); ctx.stroke();
      ctx.save(); ctx.translate(sx2, sy2); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#ff8fb8'; ctx.fillRect(-2.6, -2.6, 5.2, 5.2); ctx.restore();
      UI.text(ctx, 'SOS', sx2, sy2 - 8, AP.font(700, 7), '#ffd6e4', 'center');
    }
    // bingo / nearest alternate strip highlight
    if (f.bingo && !f.landed && M.nearest && !M.diverted) {
      const [nx, ny] = mapXY(g, M.nearest.x, M.nearest.z, mx0, my0, mw, mh), pr = 9 + 4 * Math.sin(t * 6);
      ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(nx, ny, pr, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,91,91,0.5)'; ctx.beginPath(); ctx.arc(nx, ny, pr + 5, 0, 6.2832); ctx.stroke();
    }
    // active objective diamond
    if (obj && obj.x !== undefined && obj.kind !== 'land') {
      const [ox, oy] = mapXY(g, obj.x, obj.z, mx0, my0, mw, mh);
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(Math.PI / 4); ctx.fillStyle = obj.kind === 'drop' ? C.amberHi : C.teal; ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.restore();
    }
    // rival ghost diamond (violet) & destination ring
    if (M.rival && M.rivalOn !== false && M.rival.pos) {
      const [rx2, ry2] = mapXY(g, M.rival.pos.x, M.rival.pos.z, mx0, my0, mw, mh);
      if (rx2 > mx0 && rx2 < mx0 + mw && ry2 > my0 && ry2 < my0 + mh) { ctx.save(); ctx.translate(rx2, ry2); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#b79cff'; ctx.fillRect(-3.2, -3.2, 6.4, 6.4); ctx.strokeStyle = 'rgba(10,14,40,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(-3.2, -3.2, 6.4, 6.4); ctx.restore(); }
    }
    if (M.destAp) { const [dx2, dy2] = mapXY(g, M.destAp.thrX, M.destAp.thrZ, mx0, my0, mw, mh); ctx.beginPath(); ctx.arc(dx2, dy2, 5.6, 0, 6.2832); ctx.strokeStyle = 'rgba(255,179,71,0.9)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    // radar status chip (IN CELL / SCAN)
    UI.rrect(ctx, mx0 + 6, my0 + mh - 17, 52, 13, 5); ctx.fillStyle = (f.inStorm > 0.12) ? 'rgba(90,26,26,0.85)' : 'rgba(8,16,38,0.8)'; ctx.fill();
    UI.text(ctx, f.inStorm > 0.12 ? L('radar.inStorm') : L('radar.scanning'), mx0 + 32, my0 + mh - 7.5, AP.font(700, 8), f.inStorm > 0.12 ? '#ffd0c8' : C.teal, 'center');
    // emergency ice-strip chip (highlights when a rescue landing is eligible: low fuel or storm exposure)
    const iceRdy = AP.Mission.rescueEligible ? AP.Mission.rescueEligible(g, M, f, g.contract) : false, iceLbl = iceRdy ? L('ice.radarReady') : L('ice.radarStrips');
    const iceW = UI.tw(ctx, iceLbl, AP.font(700, 8)) + 14;
    UI.rrect(ctx, mx0 + mw - 6 - iceW, my0 + mh - 17, iceW, 13, 5); ctx.fillStyle = iceRdy ? 'rgba(16,66,84,0.9)' : 'rgba(8,16,38,0.8)'; ctx.fill();
    ctx.strokeStyle = iceRdy ? 'rgba(130,225,255,0.85)' : 'rgba(130,225,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    UI.text(ctx, iceLbl, mx0 + mw - 6 - iceW / 2, my0 + mh - 7.5, AP.font(700, 8), iceRdy ? '#c9f2ff' : 'rgba(160,220,245,0.85)', 'center');
    // aircraft icon
    const [px, py] = mapXY(g, f.x, f.z, mx0, my0, mw, mh);
    ctx.save(); ctx.translate(px, py); ctx.rotate(f.yaw);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath();
    ctx.fillStyle = '#fff4e0'; ctx.fill(); ctx.strokeStyle = '#0a1030'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    // N indicator + frame
    UI.text(ctx, 'N', mx0 + 8, my0 + 14, AP.font(700, 12), C.amberHi, 'center');
    ctx.beginPath(); ctx.moveTo(mx0 + 8, my0 + 17); ctx.lineTo(mx0 + 5, my0 + 23); ctx.lineTo(mx0 + 11, my0 + 23); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill();
    ctx.restore();
    UI.rrect(ctx, mx0, my0, mw, mh, 6); ctx.strokeStyle = 'rgba(255,179,71,0.35)'; ctx.lineWidth = 1.1; ctx.stroke();
  };

  // Co-pilot radio log: the newest three short lines from G.radio (fed by real mission events: ground, gates,
  // tower clearance, bingo, divert, icing, drop results), oldest faded at the top and newest brightest below.
  // Wren co-pilot radio card: round portrait medallion (headset + shoulders), WREN header, the newest three
  // messages and a small WREN MORALE meter that fills with clean flying and pays a bonus at debrief.
  HUD.radioPanel = function (ctx, g) {
    const log = g.radio || [], M = g.mission, x = 264, y = 576, w = 300, h = 84;
    UI.panel(ctx, x, y, w, h, { r: 9, lw: 1.1 });
    // portrait medallion
    const px = x + 24, py = y + 21, acc = HUD.liveryAccent(g);
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, 15, 0, 6.2832); ctx.fillStyle = 'rgba(12,24,46,0.95)'; ctx.fill();
    ctx.strokeStyle = acc; ctx.lineWidth = 1.6; ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, 15, 0, 6.2832); ctx.clip();
    // shoulders + neck
    ctx.beginPath(); ctx.ellipse(px, py + 15, 12, 9, 0, 0, 6.2832); ctx.fillStyle = 'rgba(38,96,110,0.95)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(px, py + 11.5, 4.6, 4.5, 0, 0, 6.2832); ctx.fillStyle = '#e6b58f'; ctx.fill();
    // head + hair + headset
    ctx.beginPath(); ctx.arc(px, py - 2, 6.4, 0, 6.2832); ctx.fillStyle = '#f2c7a2'; ctx.fill();
    ctx.beginPath(); ctx.arc(px, py - 4.2, 6.8, Math.PI * 1.02, Math.PI * 1.98); ctx.fillStyle = '#3a2a2a'; ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(px, py - 3.2, 7.6, -1.2, 1.25); ctx.stroke();
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(px - 7.4, py - 2.2, 1.7, 0, 6.2832); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(x + 38, y + 11, 2.4, 0, 6.2832); ctx.fillStyle = C.teal; ctx.fill(); // live dot
    UI.text(ctx, 'WREN · ' + L('hud.radio'), x + 45, y + 18, AP.font(700, 10.2), C.teal, 'left');
    UI.text(ctx, '121.50 MHz', x + w - 10, y + 18, AP.font(600, 9.2, 'm'), C.dim, 'right');
    const lines = log.slice(-3);
    for (let i = 0; i < 3; i++) {
      const msg = lines[i + lines.length - 3], yy = y + 34 + i * 14;
      if (!msg) { if (i === 2) UI.text(ctx, L('radio.standby'), x + 12, yy, AP.font(600, 11, 'b'), 'rgba(157,176,212,0.55)', 'left'); continue; }
      const newest = i === lines.length - 1, txt = UI.ellipsis(ctx, L(msg.key, msg.args), w - 50, AP.font(newest ? 700 : 600, 11, 'b'));
      UI.text(ctx, '›', x + 24, yy, AP.font(700, 12), newest ? C.amber : 'rgba(255,179,71,0.55)', 'left');
      UI.text(ctx, txt, x + 36, yy, AP.font(newest ? 700 : 600, 11, 'b'), newest ? C.cream : (i === lines.length - 2 ? 'rgba(247,239,226,0.72)' : 'rgba(247,239,226,0.46)'), 'left');
    }
    // morale meter
    const mor = M && M.morale !== undefined ? U.clamp(M.morale, 0, 100) : 50, mc = mor >= 75 ? C.teal : mor >= 45 ? C.amber : C.red;
    UI.text(ctx, L('morale.label'), x + 12, y + 76, AP.font(700, 8.2), C.teal, 'left');
    UI.bar(ctx, x + 58, y + 70, w - 122, 6, mor / 100, mc, 'rgba(255,255,255,0.09)');
    UI.text(ctx, Math.round(mor) + '%', x + w - 10, y + 76, AP.font(700, 9.2, 'm'), mc, 'right');
  };

  // Mini artificial-horizon chip in chase / orbit views: live sky-ground window, aircraft tick and pitch/bank readouts.
  HUD.horizonChip = function (ctx, g, f, M) {
    const au = AP.Mission.auxInstruments ? AP.Mission.auxInstruments(g, f) : { pitchDeg: 0, bankDeg: 0 };
    const x = 1004, y = 110, w = 122, h = 24;
    UI.rrect(ctx, x, y, w, h, 8); ctx.fillStyle = 'rgba(6,12,30,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); UI.rrect(ctx, x + 4, y + 4, 40, 16, 4); ctx.clip();
    ctx.translate(x + 24, y + 12); ctx.rotate(-(f.roll || 0)); ctx.translate(0, U.clamp(f.pitch || 0, -1, 1) * 26);
    ctx.fillStyle = '#2a6ab0'; ctx.fillRect(-42, -42, 84, 42); ctx.fillStyle = '#6b4320'; ctx.fillRect(-42, 0, 84, 42);
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x + 13, y + 12); ctx.lineTo(x + 18, y + 12); ctx.moveTo(x + 30, y + 12); ctx.lineTo(x + 35, y + 12); ctx.stroke();
    UI.rrect(ctx, x + 4, y + 4, 40, 16, 4); ctx.strokeStyle = 'rgba(255,179,71,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    UI.text(ctx, L('hud.pitch') + ' ' + (au.pitchDeg >= 0 ? '+' : '−') + Math.abs(au.pitchDeg) + '°', x + 49, y + 10.5, AP.font(700, 7.2, 'm'), C.cream, 'left');
    UI.text(ctx, L('hud.bank') + ' ' + (au.bankDeg >= 0 ? '+' : '−') + Math.abs(au.bankDeg) + '°', x + 49, y + 20, AP.font(700, 7.2, 'm'), C.teal, 'left');
  };

  // Tower ATC clearance chip: current clearance awaiting Y readback (taxi -> takeoff -> approach -> landing) or CLEARED 4/4.
  HUD.atcChip = function (ctx, g, M, f) {
    const A = M.atc, step = A.step; let txt, col, border;
    if (step >= 4) {
      txt = L('hud.atc') + ' · ' + L('atc.done') + ' · ' + (A.pattern ? '4/4' : '3/4'); col = A.pattern ? C.teal : C.amberHi; border = A.pattern ? 'rgba(77,240,207,0.6)' : 'rgba(255,179,71,0.45)';
    } else {
      const names = ['taxi', 'takeoff', 'approach', 'landing'], nm = L('atc.' + names[step]);
      const waiting = (step === 2 && !A.approachIssued) || (step === 3 && !A.landingIssued);
      txt = L('hud.atc') + ' · ' + nm + ' · ' + (waiting ? L('atc.standby') : L('atc.readback'));
      col = waiting ? C.dim : C.amberHi; border = waiting ? 'rgba(255,255,255,0.16)' : 'rgba(255,179,71,0.62)';
    }
    const w = UI.tw(ctx, txt, AP.font(700, 9.8)) + 24, x = 640 - w / 2, y = 110;
    UI.rrect(ctx, x, y, w, 26, 8); ctx.fillStyle = 'rgba(6,12,30,0.86)'; ctx.fill(); ctx.strokeStyle = border; ctx.lineWidth = 1.1; ctx.stroke();
    UI.text(ctx, txt, 640, y + 17.4, AP.font(700, 9.8), col, 'center');
  };

  // Timed night sky event chip: event name, seconds remaining and witness bonus.
  HUD.skyChip = function (ctx, g, M, f, ske) {
    const def = ske.def, txt = '✦ ' + AP.D(def.name).toUpperCase() + ' · ' + Math.ceil(ske.remain) + 's · +' + def.bonusPct + '%';
    const w = UI.tw(ctx, txt, AP.font(700, 10.6)) + 28, x = 640 - w / 2, y = 140 + (M.side && M.side.active && !M.side.done ? 29 : 0), pulse = 0.6 + 0.4 * Math.sin(g.time * 3.4);
    UI.rrect(ctx, x, y, w, 23, 11); ctx.fillStyle = 'rgba(26,14,44,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(190,150,255,' + (0.55 + 0.35 * pulse).toFixed(2) + ')'; ctx.lineWidth = 1.3; ctx.stroke();
    UI.text(ctx, txt, 640, y + 15.5, AP.font(700, 10.6), '#efe2ff', 'center');
  };

  // Distress beacon side objective: pulsing rose SOS diamond at the site + top-centre callout with live distance.
  HUD.sideMarker = function (ctx, g, M, f, hdg) {
    const ss = M.side.site, dx = ss.x - f.x, dz = ss.z - f.z, distNM = Math.hypot(dx, dz) / 1852, pulse = 0.5 + 0.5 * Math.sin(g.time * 5);
    let sx = null, sy = null;
    if (g.cam && g.cam.project) { const pr = g.cam.project(g.cam, ss.x, AP.Terrain.groundAt(ss.x, ss.z) + 26, ss.z); if (pr.ok && pr.front && pr.x > 60 && pr.x < 1220 && pr.y > 120 && pr.y < 640) { sx = pr.x; sy = pr.y; } }
    if (sx !== null) {
      ctx.save(); ctx.globalAlpha = 0.4 + 0.35 * pulse; ctx.beginPath(); ctx.arc(sx, sy, 18 + pulse * 6, 0, 6.2832); ctx.strokeStyle = '#ff7aa8'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(40,12,26,0.88)'; ctx.fillRect(-9, -9, 18, 18); ctx.strokeStyle = '#ff9ac0'; ctx.lineWidth = 2; ctx.strokeRect(-9, -9, 18, 18); ctx.restore();
      UI.text(ctx, 'SOS', sx, sy + 3.5, AP.font(700, 7.5), '#ffd6e4', 'center');
      const lbl = 'SOS · ' + AP.D(ss.name) + ' · ' + distNM.toFixed(2) + ' ' + L('nm'), lw = UI.tw(ctx, lbl, AP.font(700, 11)) + 18;
      UI.rrect(ctx, sx - lw / 2, sy - 46, lw, 21, 10); ctx.fillStyle = 'rgba(34,10,24,0.86)'; ctx.fill(); ctx.strokeStyle = '#ff9ac0'; ctx.lineWidth = 1.2; ctx.stroke();
      UI.text(ctx, lbl, sx, sy - 31, AP.font(700, 11), '#ffe0ec', 'center');
    }
    const txt = L('hud.sideBeacon', { d: distNM.toFixed(1) }), tw = UI.tw(ctx, txt, AP.font(700, 11.2)) + 30, cx = 640, yy = 112;
    UI.rrect(ctx, cx - tw / 2, yy, tw, 25, 12); ctx.fillStyle = 'rgba(40,12,26,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,154,192,' + (0.55 + 0.35 * pulse).toFixed(2) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
    UI.text(ctx, txt, cx, yy + 17, AP.font(700, 11.2), '#ffe0ec', 'center');
  };

  // Chevrons projected onto the active gate rim, notched inward like a fly-through aperture. They stay crisp
  // at any distance and pair with the 3D torus, inner tint and rim halo so the gate reads as a real portal.
  HUD.ringChevrons = function (ctx, g, obj) {
    const cam = g.cam, it = obj.item; if (!cam || !it) return;
    const R = it.r, yaw = Math.atan2(it.nx, it.nz), ax = Math.cos(yaw), az = -Math.sin(yaw), n = 12;
    const pc = AP.Camera.project(cam, it.x, it.y, it.z); if (!pc.front) return;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.PI / n;
      const p = AP.Camera.project(cam, it.x + ax * R * Math.cos(a), it.y + R * Math.sin(a), it.z + az * R * Math.cos(a));
      if (!p.front) continue;
      let dx = pc.x - p.x, dy = pc.y - p.y; const dist = Math.hypot(dx, dy) || 1; dx /= dist; dy /= dist;
      if (dist < 26 || dist > 460) continue;
      const s = U.clamp(dist * 0.085, 4.5, 12) * (i % 2 ? 0.82 : 1), nx = -dy, ny = dx;
      const ox = p.x - dx * s * 0.2, oy = p.y - dy * s * 0.2;
      const cbR = !!(g.profile && g.profile.settings && g.profile.settings.colorblind);
      ctx.strokeStyle = cbR ? (i % 2 ? 'rgba(255,232,70,0.98)' : 'rgba(90,170,255,0.98)') : (i % 2 ? 'rgba(255,225,150,0.95)' : 'rgba(190,255,240,0.95)');
      ctx.lineWidth = Math.max(2, s * 0.3);
      ctx.beginPath();
      ctx.moveTo(ox + nx * s - dx * s * 0.5, oy + ny * s - dy * s * 0.5);
      ctx.lineTo(ox + dx * s, oy + dy * s);
      ctx.lineTo(ox - nx * s - dx * s * 0.5, oy - ny * s - dy * s * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  };

  // World-space objective diamond with distance label; clamps to screen edge when off-screen.
  HUD.marker3D = function (ctx, g, obj, hdg) {
    const cam = g.cam, f = g.flight; if (!cam) return;
    const pr = AP.Camera.project(cam, obj.x, obj.y, obj.z);
    let sx = pr.x, sy = pr.y, edge = false;
    const vis = pr.front && sx > 74 && sx < 1206 && sy > 128 && sy < 640;
    if (!vis) {
      edge = true;
      let dx, dy;
      if (pr.front) { dx = pr.x - 640; dy = pr.y - 360; } else { const rel = U.rad(obj.bearing - hdg); dx = Math.sin(rel); dy = -Math.cos(rel) * -1; dy = Math.cos(rel); }
      const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      if (!pr.front && Math.abs(dy) < 0.2 && dx === 0) dy = 1;
      const tx = dx > 0 ? (1196 - 640) / dx : dx < 0 ? (640 - 84) / -dx : 1e9;
      const ty = dy > 0 ? (632 - 360) / dy : dy < 0 ? (360 - 140) / -dy : 1e9;
      const tt = Math.min(tx, ty); sx = 640 + dx * tt; sy = 360 + dy * tt;
    }
    const cbM = !!(g.profile && g.profile.settings && g.profile.settings.colorblind);
    const col = obj.kind === 'drop' ? (cbM ? '#f0e442' : C.amberHi) : obj.kind === 'land' ? (cbM ? '#e69f00' : C.amber) : (cbM ? '#56b4e9' : C.teal);
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 5);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.3 * pulse; ctx.beginPath(); ctx.arc(sx, sy, 16 + pulse * 5, 0, 6.2832); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.globalAlpha = 1; UI.marker(ctx, sx, sy, 9, col, pulse, true);
    const label = (obj.kind === 'drop' ? L('hud.drop') : obj.kind === 'land' ? L('hud.land') + ' ' + AP.D(obj.ap.name) : L('hud.ring', { n: obj.n, t: obj.t })) + ' · ' + obj.distNM.toFixed(2) + ' ' + L('nm');
    const fs = 13, font = AP.font(700, fs), tw = UI.tw(ctx, label, font) + 20, ly = sy < 210 ? sy + 20 : sy - 44, lx = U.clamp(sx - tw / 2, 60, 1220 - tw);
    UI.rrect(ctx, lx, ly, tw, 25, 12); ctx.fillStyle = 'rgba(6,10,28,0.86)'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
    UI.text(ctx, label, lx + tw / 2, ly + 17, font, C.cream, 'center');
    if (edge) { // arrow pointing outward
      const ang = Math.atan2(sy - 360, sx - 640);
      ctx.translate(sx, sy); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(11, -6); ctx.lineTo(11, 6); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  };

  // Landing guidance panel: PAPI, localizer, glideslope, threshold distance, crosswind.
  HUD.landingPanel = function (ctx, g, obj) {
    const info = AP.Mission.landingInfo(g); if (!info) return;
    const f = g.flight, ap = info.ap, x = 144, y = 138, w = 236, h = 342;
    UI.panel(ctx, x, y, w, h, { r: 10, tick: C.teal, lw: 1.3 });
    UI.text(ctx, L('lp.mode'), x + 14, y + 24, AP.font(700, 15.5), C.teal, 'left');
    UI.text(ctx, L('lp.rwy', { rwy: ap.rwyNum }) + ' · ' + AP.D(ap.name), x + 14, y + 42, AP.font(700, 13), C.cream, 'left');
    ctx.fillStyle = 'rgba(255,179,71,0.25)'; ctx.fillRect(x + 12, y + 50, w - 24, 1);
    // PAPI row (computed from glideslope angle): 2 white / 2 red on glide
    const whites = info.papi.filter(v => v).length;
    UI.text(ctx, L('lp.papi'), x + 14, y + 72, AP.font(700, 10.5), C.teal, 'left');
    for (let i = 0; i < 4; i++) {
      const cx = x + 120 + i * 27, cy = y + 68, white = info.papi[i];
      ctx.beginPath(); ctx.arc(cx, cy, 11.5, 0, 6.2832); ctx.fillStyle = white ? 'rgba(255,244,220,0.2)' : 'rgba(255,90,80,0.2)'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, 7.2, 0, 6.2832); ctx.fillStyle = white ? '#fff3d6' : '#ff4c3c'; ctx.fill();
      ctx.strokeStyle = white ? 'rgba(255,240,210,0.9)' : 'rgba(255,120,100,0.9)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    const papiTxt = whites === 2 ? L('lp.on') : whites < 2 ? L('lp.low') : L('lp.high');
    UI.text(ctx, papiTxt, x + w - 14, y + 96, AP.font(700, 12.5), whites === 2 ? C.teal : C.amber, 'right');
    UI.text(ctx, whites + ' W / ' + (4 - whites) + ' R', x + 14, y + 96, AP.font(700, 11.5), C.dim, 'left');
    // localizer (dot shows aircraft position relative to centreline: right of centre → dot right)
    const barX = x + 24, barW = w - 48, midX = barX + barW / 2;
    UI.text(ctx, L('lp.loc'), x + 14, y + 122, AP.font(700, 10.5), C.teal, 'left');
    UI.text(ctx, L('lp.left'), barX - 14, y + 123, AP.font(600, 10), C.dim, 'right'); UI.text(ctx, L('lp.right'), barX + barW + 14, y + 123, AP.font(600, 10), C.dim, 'left');
    UI.rrect(ctx, barX, y + 130, barW, 12, 6); ctx.fillStyle = 'rgba(4,8,24,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(157,176,212,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = C.amber; ctx.fillRect(midX - 1, y + 127, 2, 18); ctx.fillRect(midX - 5, y + 134, 10, 2);
    const lx = midX + U.clamp(info.locDev / 55, -1, 1) * (barW / 2 - 9), onLoc = Math.abs(info.locDev) < 9;
    ctx.save(); ctx.translate(lx, y + 136); ctx.rotate(Math.PI / 4); ctx.fillStyle = onLoc ? C.teal : C.amberHi; ctx.fillRect(-5, -5, 10, 10); ctx.strokeStyle = '#07102a'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
    // glideslope (dot right = high, dot left = low)
    UI.text(ctx, L('lp.gs'), x + 14, y + 166, AP.font(700, 10.5), C.teal, 'left');
    UI.text(ctx, L('lp.low'), barX - 14, y + 167, AP.font(600, 10), C.dim, 'right'); UI.text(ctx, L('lp.high'), barX + barW + 14, y + 167, AP.font(600, 10), C.dim, 'left');
    UI.rrect(ctx, barX, y + 174, barW, 12, 6); ctx.fillStyle = 'rgba(4,8,24,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(157,176,212,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = C.amber; ctx.fillRect(midX - 1, y + 171, 2, 18); ctx.fillRect(midX - 5, y + 178, 10, 2);
    const gx = midX + U.clamp(info.gsDev / 45, -1, 1) * (barW / 2 - 9), onGs = Math.abs(info.gsDev) < 9;
    ctx.save(); ctx.translate(gx, y + 180); ctx.rotate(Math.PI / 4); ctx.fillStyle = onGs ? C.teal : C.amberHi; ctx.fillRect(-5, -5, 10, 10); ctx.strokeStyle = '#07102a'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
    // threshold distance + alt
    UI.text(ctx, L('lp.thr'), x + 14, y + 212, AP.font(700, 10.5), C.teal, 'left');
    UI.text(ctx, info.distNM.toFixed(2) + ' ' + L('nm'), x + 14, y + 242, AP.font(700, 29), C.amberHi, 'left');
    UI.text(ctx, L('hud.alt'), x + w - 14, y + 212, AP.font(700, 10.5), C.teal, 'right');
    UI.text(ctx, U.comma(Math.round(f.y * 3.28084 / 10) * 10), x + w - 14, y + 240, AP.font(700, 21), C.cream, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(x + 12, y + 254, w - 24, 1);
    // crosswind & wind
    const wr = info.wRel;
    UI.text(ctx, L('lp.xwind'), x + 14, y + 273, AP.font(700, 10.5), C.teal, 'left');
    const xwTxt = (wr.cross >= 0 ? L('lp.right') + ' ' : L('lp.left') + ' ') + Math.abs(Math.round(wr.cross)) + ' ' + L('kt');
    UI.text(ctx, xwTxt, x + w - 14, y + 273, AP.font(700, 15), Math.abs(wr.cross) > 12 ? C.amber : C.cream, 'right');
    UI.text(ctx, L('hud.wind') + ' ' + Math.round(wr.fromDir) + '° / ' + Math.round(f.wind.kt) + ' ' + L('kt') + '  ·  GS ' + (info.idealDeg).toFixed(1) + '°', x + 14, y + 292, AP.font(600, 11.5), C.dim, 'left');
    // configuration check line
    let note = '', nc = C.teal;
    if (!f.gearDown || f.gear < 0.95) { note = L('hud.gear') + ': ' + L('hud.up') + ' — G'; nc = C.red; }
    else if (f.flaps === 0 && info.distThr < 3200) { note = L('hud.flap') + ' 0 — F'; nc = C.amber; }
    else if (f.speed > 52) { note = 'SPD ' + Math.round(f.speed * 1.944) + ' ' + L('kt'); nc = C.amber; }
    if (note) { UI.rrect(ctx, x + 12, y + 304, w - 24, 28, 7); ctx.fillStyle = 'rgba(60,26,10,0.6)'; ctx.fill(); ctx.strokeStyle = nc; ctx.lineWidth = 1; ctx.stroke(); UI.text(ctx, note, x + w / 2, y + 323, AP.font(700, 12.5), nc, 'center'); }
  };

  // Warning chips & contextual hints.
  HUD.warnings = function (ctx, g, obj, landingMode, hdg) {
    const f = g.flight, M = g.mission, t = g.time, list = [];
    if (f.stall && !f.onGround && !f.crashed) list.push(['warn.stall', {}, C.red, true]);
    if (!f.onGround && !f.landed && !f.crashed && f.agl < 55 && f.vy < -5.5) list.push(['warn.pullup', {}, C.red, true]);
    if (f.overspeed) list.push(['warn.overspeed', {}, C.red, true]);
    if (f.fuel <= 0 && !f.landed) list.push(['warn.fuelOut', {}, C.red, true]);
    if (f.bingo && !f.landed && !f.crashed && !M.diverted) list.push(['warn.bingo', { ap: AP.D((M.nearest || M.destAp).name) }, C.red, true]);
    else if (M.diverted && !f.landed) list.push(['warn.diverted', { ap: AP.D(M.destAp.name) }, C.amber, false]);
    if (obj.kind === 'drop' && !f.crashed && !f.onGround) {
      if (obj.inRange) list.push(['warn.dropNow', {}, C.teal, true]);
      else if (obj.dist < 2200) list.push(['warn.dropRange', {}, C.amberHi, false]);
    }
    if (f.ice > 0.22 && !f.landed) list.push(['warn.ice', { n: Math.round(f.ice * 100) }, f.ice > 0.45 ? C.red : C.amber, f.ice > 0.3]);
    if (f.overheat) list.push(['warn.overheat', {}, C.red, false]);
    if (f.fuel > 0 && f.fuel <= 24 && f.fuel > D.BINGO_PCT && !f.landed) list.push(['warn.lowFuel', { p: Math.round(f.fuel) }, C.amber, false]);
    if (landingMode && (!f.gearDown || f.gear < 0.95)) list.push(['warn.gear', {}, C.red, true]);
    list.slice(0, 3).forEach((it, i) => {
      const txt = L(it[0], it[1]), font = AP.font(700, 15), tw = UI.tw(ctx, txt, font) + 30, x = 640 - tw / 2, y = 116 + i * 36;
      const a = it[3] ? 0.72 + 0.28 * Math.sin(t * 8) : 1;
      ctx.save(); ctx.globalAlpha = a;
      UI.rrect(ctx, x, y, tw, 29, 8); ctx.fillStyle = it[2] === C.red ? 'rgba(84,14,24,0.86)' : it[2] === C.teal ? 'rgba(8,60,64,0.86)' : 'rgba(70,42,10,0.86)'; ctx.fill();
      ctx.strokeStyle = it[2]; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
      UI.text(ctx, txt, 640, y + 20, font, it[2] === C.red ? '#ffd9d2' : it[2] === C.teal ? '#d9fff8' : '#ffeac6', 'center');
    });
    // contextual hint pill
    let hint = '';
    if (!f.crashed && !f.landed) {
      if (f.onGround && f.groundSpeed < 31) hint = L('hint.takeoff');
      else if (M.intro > 0) hint = L('hint.cockpit');
    }
    if (hint && g.state === 'flight') {
      const font = AP.font(700, 13.5), tw = UI.tw(ctx, hint, font) + 28, x = 640 - tw / 2, y = g.viewMode === 'cockpit' ? 466 : 502;
      UI.rrect(ctx, x, y, tw, 27, 13); ctx.fillStyle = 'rgba(6,10,28,0.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.4)'; ctx.lineWidth = 1; ctx.stroke();
      UI.text(ctx, hint, 640, y + 19, font, C.amberHi, 'center');
    }
  };

  // Large tactical map overlay (M): chart + airports, legend, storm & wind.
  HUD.bigMap = function (ctx, g) {
    const f = g.flight, M = g.mission, t = g.time, x = 230, y = 96, w = 820, h = 548;
    UI.panel(ctx, x, y, w, h, { r: 14, tick: true, lw: 1.4 });
    UI.text(ctx, L('ui.bigmap'), x + 24, y + 34, AP.font(700, 19), C.amber, 'left');
    UI.text(ctx, AP.D(g.contract.name) + ' · ' + L('hg.selected').replace('SELECTED ', '') + '', x + 24, y + 54, AP.font(600, 13), C.teal, 'left');
    UI.text(ctx, L('ui.bigmapClose'), x + w - 24, y + 34, AP.font(700, 12.5), C.dim, 'right');
    const mx0 = x + 24, my0 = y + 70, ms = 440;
    ctx.save(); UI.rrect(ctx, mx0, my0, ms, ms, 8); ctx.clip();
    ctx.fillStyle = '#0a1233'; ctx.fillRect(mx0, my0, ms, ms);
    ctx.drawImage(T.mapCanvas, mx0, my0, ms, ms);
    if (M.storm) {
      const [sx, sy] = mapXY(g, M.storm.x, M.storm.z, mx0, my0, ms, ms), rr = M.storm.r / (2 * D.MAP_HALF) * ms;
      const rg = ctx.createRadialGradient(sx, sy, rr * 0.1, sx, sy, rr); rg.addColorStop(0, 'rgba(58,60,104,0.62)'); rg.addColorStop(1, 'rgba(58,60,104,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, 6.2832); ctx.fill(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(170,180,230,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    }
    // route + items
    const items = M.items; ctx.lineWidth = 2.4; ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(77,240,207,0.9)'; ctx.beginPath();
    const from = { x: f.x, z: f.z }; let first = true;
    [from].concat(items.slice(M.idx).map((it, i) => i + M.idx === items.length - 1 ? { x: M.destAp.thrX, z: M.destAp.thrZ } : it)).forEach(p => { const [px, py] = mapXY(g, p.x, p.z, mx0, my0, ms, ms); if (first) { ctx.moveTo(px, py); first = false; } else ctx.lineTo(px, py); });
    ctx.stroke(); ctx.setLineDash([]);
    items.forEach((it, i) => {
      const [px, py] = mapXY(g, it.x, it.z, mx0, my0, ms, ms);
      if (it.type === 'land') return;
      ctx.beginPath(); ctx.arc(px, py, i === M.idx && M.phase === 'route' ? 7 : 5, 0, 6.2832);
      ctx.fillStyle = i < M.idx ? 'rgba(255,179,71,0.6)' : i === M.idx ? C.teal : 'rgba(10,30,52,0.85)'; ctx.fill(); ctx.strokeStyle = i < M.idx ? C.amber : C.teal; ctx.lineWidth = 2; ctx.stroke();
      if (it.type === 'drop') UI.text(ctx, '★', px, py - 9, AP.font(700, 13), C.amberHi, 'center');
    });
    D.AIRPORTS.forEach((ap, i) => {
      const [ax, ay] = mapXY(g, ap.x, ap.z, mx0, my0, ms, ms), hl = ap.len / (2 * D.MAP_HALF) * ms;
      ctx.strokeStyle = ap.id === M.destAp.id ? C.amber : 'rgba(247,239,226,0.7)'; ctx.lineWidth = ap.id === M.destAp.id ? 3.2 : 2.2;
      ctx.beginPath(); ctx.moveTo(ax - ap.dirx * hl, ay - ap.dirz * hl); ctx.lineTo(ax + ap.dirx * hl, ay + ap.dirz * hl); ctx.stroke();
      UI.text(ctx, AP.D(ap.name), ax + 8, ay - 6, AP.font(700, 12), ap.id === M.destAp.id ? C.amberHi : C.cream, 'left');
    });
    // emergency ice strips: dashed cyan bars with name + ❄ glyph
    (D.ICE_STRIPS || []).forEach(st => {
      const [ix, iy] = mapXY(g, st.x, st.z, mx0, my0, ms, ms), hl = st.len / (2 * D.MAP_HALF) * ms, dest = st.id === M.destAp.id;
      ctx.save(); ctx.setLineDash([7, 5]); ctx.strokeStyle = dest ? '#9fe8ff' : 'rgba(160,228,255,0.9)'; ctx.lineWidth = dest ? 3.4 : 2.4;
      ctx.beginPath(); ctx.moveTo(ix - st.dirx * hl, iy - st.dirz * hl); ctx.lineTo(ix + st.dirx * hl, iy + st.dirz * hl); ctx.stroke(); ctx.restore();
      UI.text(ctx, '❄ ' + AP.D(st.name), ix + 8, iy + 12, AP.font(700, 10.5), dest ? '#c9f2ff' : 'rgba(180,230,255,0.9)', 'left');
    });
    (D.THERMALS || []).forEach(th => {
      const [tx, ty] = mapXY(g, th.x, th.z, mx0, my0, ms, ms), rr = th.r / (2 * D.MAP_HALF) * ms;
      ctx.beginPath(); ctx.arc(tx, ty, rr, 0, 6.2832); ctx.strokeStyle = 'rgba(130,245,210,0.5)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
      UI.text(ctx, '▲', tx, ty + 3.5, AP.font(700, 8.5), 'rgba(170,250,225,0.95)', 'center');
    });
    if (M.side && M.side.active && !M.side.done) {
      const [sx3, sy3] = mapXY(g, M.side.site.x, M.side.site.z, mx0, my0, ms, ms), pl3 = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.strokeStyle = 'rgba(255,122,168,' + (0.55 + 0.4 * pl3).toFixed(2) + ')'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(sx3, sy3, 13 + 5 * pl3, 0, 6.2832); ctx.stroke();
      ctx.save(); ctx.translate(sx3, sy3); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#ff8fb8'; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
      UI.text(ctx, 'SOS · ' + AP.D(M.side.site.name), sx3 + 12, sy3 - 8, AP.font(700, 11), '#ffd6e4', 'left');
    }
    if (f.bingo && !f.landed && M.nearest && !M.diverted) {
      const [nx, ny] = mapXY(g, M.nearest.x, M.nearest.z, mx0, my0, ms, ms); ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(nx, ny, 22 + 5 * Math.sin(t * 6), 0, 6.2832); ctx.stroke();
    }
    const [px, py] = mapXY(g, f.x, f.z, mx0, my0, ms, ms);
    ctx.save(); ctx.translate(px, py); ctx.rotate(f.yaw); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fillStyle = '#fff4e0'; ctx.fill(); ctx.strokeStyle = '#0a1030'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
    ctx.restore();
    UI.rrect(ctx, mx0, my0, ms, ms, 8); ctx.strokeStyle = C.line; ctx.lineWidth = 1.3; ctx.stroke();
    // legend column
    const lx = mx0 + ms + 26; let ly = my0 + 16;
    UI.text(ctx, L('hud.wind'), lx, ly, AP.font(700, 11), C.teal, 'left'); ly += 24;
    const wr = AP.Flight.windRel(f);
    UI.text(ctx, Math.round(wr.fromDir) + '° / ' + Math.round(f.wind.kt) + ' ' + L('kt'), lx, ly, AP.font(700, 20), C.cream, 'left'); ly += 20;
    UI.text(ctx, 'HD ' + Math.round(wr.head) + '  XW ' + (wr.cross >= 0 ? 'R' : 'L') + Math.abs(Math.round(wr.cross)) + ' ' + L('kt'), lx, ly, AP.font(600, 12.5), C.dim, 'left'); ly += 30;
    UI.text(ctx, L('board'), lx, ly, AP.font(700, 11), C.teal, 'left'); ly += 22;
    D.AIRPORTS.forEach((ap, i) => {
      const d = Math.hypot(ap.x - f.x, ap.z - f.z) / 1852, dest = ap.id === M.destAp.id;
      UI.text(ctx, (dest ? '◆ ' : '· ') + AP.D(ap.name), lx, ly, AP.font(dest ? 700 : 600, 14), dest ? C.amberHi : C.cream, 'left');
      UI.text(ctx, d.toFixed(1) + ' ' + L('nm'), lx + 214, ly, AP.font(600, 13), C.dim, 'right'); ly += 23;
    });
    ly += 4;
    UI.text(ctx, '❄ ' + L('ice.legend'), lx, ly, AP.font(700, 11), '#9fe8ff', 'left'); ly += 21;
    (D.ICE_STRIPS || []).forEach(st => {
      const d = Math.hypot(st.x - f.x, st.z - f.z) / 1852, dest = st.id === M.destAp.id, rescue = AP.Mission.rescueEligible && AP.Mission.rescueEligible(g, M, f, g.contract);
      UI.text(ctx, (dest ? '◆ ' : '· ') + AP.D(st.name) + (dest && rescue ? ' ★' : ''), lx, ly, AP.font(dest ? 700 : 600, 12), dest ? (rescue ? C.teal : C.amberHi) : 'rgba(180,230,255,0.9)', 'left');
      UI.text(ctx, d.toFixed(1) + ' ' + L('nm'), lx + 214, ly, AP.font(600, 11.5), C.dim, 'right'); ly += 20;
    });
    ly += 4;
    if (M.storm) { UI.chip(ctx, lx, ly, L('weather') + ': ' + L('storm') + ' ' + Math.round(M.storm.intensity * 100) + '%', C.amber, { fs: 12 }); ly += 32; }
    UI.text(ctx, L('ui.bigmapClose'), lx, my0 + ms - 14, AP.font(700, 13), C.amberHi, 'left');
  };

  HUD.hexA = function (hex, a) { const h = String(hex || '#ffb347').replace('#', ''); const r = parseInt(h.slice(0, 2), 16) || 255, g = parseInt(h.slice(2, 4), 16) || 179, b = parseInt(h.slice(4, 6), 16) || 71; return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };
  HUD.liveryAccent = function (g) { const l = AP.Mission && AP.Mission.liveryById ? AP.Mission.liveryById(g.profile && g.profile.livery) : null; return l && l.accent ? l.accent : '#ffb347'; };

  // Cockpit canopy framing drawn behind the HUD glass: windshield A-pillars, top bow, glareshield lip and the
  // hazy arcs of the spinning propellers at the lower corners (sells the pilot's-seat view without hiding the sky).
  HUD.cockpitFrame = function (ctx, g) {
    const t = g.time || 0, acc = HUD.liveryAccent(g);
    // canopy bow across the top of the windshield
    let lg = ctx.createLinearGradient(0, 40, 0, 128); lg.addColorStop(0, 'rgba(4,7,18,0.92)'); lg.addColorStop(0.7, 'rgba(5,8,22,0.72)'); lg.addColorStop(1, 'rgba(5,8,22,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(1280, 40); ctx.lineTo(1280, 100); ctx.quadraticCurveTo(640, 132, 0, 100); ctx.closePath(); ctx.fill();
    // A-pillars sweeping from the canopy corners down to the glareshield
    for (let s = -1; s <= 1; s += 2) {
      const x0 = s < 0 ? 0 : 1280, xa = s < 0 ? 176 : 1104, xb = s < 0 ? 116 : 1164, xc = s < 0 ? 236 : 1044, xd = s < 0 ? 282 : 998;
      ctx.beginPath(); ctx.moveTo(x0, 96); ctx.lineTo(xa, 96); ctx.lineTo(xb + (s < 0 ? 34 : -34), 566); ctx.lineTo(xc - (s < 0 ? 10 : -10), 566); ctx.closePath();
      const pg = ctx.createLinearGradient(x0, 0, xd, 0); pg.addColorStop(0, 'rgba(4,7,18,0.94)'); pg.addColorStop(0.72, 'rgba(8,12,28,0.82)'); pg.addColorStop(1, 'rgba(12,18,38,0.5)');
      ctx.fillStyle = pg; ctx.fill();
      ctx.strokeStyle = 'rgba(255,179,71,0.22)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(xd, 110); ctx.lineTo(xb + (s < 0 ? 34 : -34), 566); ctx.stroke();
      // prop-blur arc: faint translucent sweep of the spinning blades beyond each windshield corner
      const px = s < 0 ? 214 : 1066, py = 540, rot = t * 11 * s;
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot * 0.08);
      for (let k = 0; k < 5; k++) {
        const a0 = k * 1.2566 + rot, a1 = a0 + 0.75;
        ctx.strokeStyle = HUD.hexA(acc, (0.12 + 0.06 * Math.sin(t * 5 + k)).toFixed(2)); ctx.lineWidth = 7 - k * 0.6;
        ctx.beginPath(); ctx.arc(0, 0, 92 - k * 9, a0, a1); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.2832); ctx.fillStyle = HUD.hexA(acc, 0.75); ctx.fill(); ctx.restore();
    }
    // side consoles filling the lower corners (they frame the nose deck and carry the minimap / status panels)
    for (let s = -1; s <= 1; s += 2) {
      const cx0 = s < 0 ? 0 : 1016, cx1 = s < 0 ? 266 : 1280;
      const cg = ctx.createLinearGradient(0, 552, 0, 720); cg.addColorStop(0, 'rgba(9,12,26,0.55)'); cg.addColorStop(0.22, 'rgba(8,11,24,0.94)'); cg.addColorStop(1, 'rgba(4,6,16,0.98)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(cx0, 720); ctx.lineTo(cx0 + (s < 0 ? 18 : -18), 556); ctx.lineTo(cx1, 548); ctx.lineTo(cx1, 720); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,179,71,0.24)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx0 + (s < 0 ? 20 : -20), 558); ctx.lineTo(cx1, 550); ctx.stroke();
    }
    // glareshield lip just above the instrument panel
    lg = ctx.createLinearGradient(0, 500, 0, 574); lg.addColorStop(0, 'rgba(5,8,20,0)'); lg.addColorStop(0.62, 'rgba(5,8,20,0.86)'); lg.addColorStop(1, 'rgba(9,12,24,0.96)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(150, 574); ctx.quadraticCurveTo(640, 508, 1130, 574); ctx.lineTo(1130, 596); ctx.lineTo(150, 596); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = HUD.hexA(acc, 0.42); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(170, 570); ctx.quadraticCurveTo(640, 504, 1110, 570); ctx.stroke();
  };

  // Cockpit instrument panel (viewMode === 'cockpit'): six round gauges (incl. oil pressure) and a small annunciator.
  HUD.cockpitPanel = function (ctx, g, chips) {
    const f = g.flight, t = g.time, x = 256, y = 566, w = 768, h = 140;
    ctx.save();
    UI.rrect(ctx, x, y, w, h + 14, 22); const gd = ctx.createLinearGradient(0, y, 0, y + h); gd.addColorStop(0, '#161a2c'); gd.addColorStop(1, '#070a16');
    ctx.fillStyle = gd; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    UI.rrect(ctx, x + 10, y + 8, w - 20, 3, 2); ctx.fillStyle = 'rgba(255,200,120,0.22)'; ctx.fill();
    const cy = y + 70, R = 38, dial = (cx, label, unit) => {
      ctx.beginPath(); ctx.arc(cx, cy, R + 5, 0, 6.2832); ctx.fillStyle = '#0b0f1f'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fillStyle = '#070b18'; ctx.fill();
      UI.text(ctx, label, cx, y + 132, AP.font(700, 10.5), C.teal, 'center');
      UI.text(ctx, unit, cx, y + 12, AP.font(600, 9), C.dim, 'center');
    };
    const needle = (cx, a, len, col, wd) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.strokeStyle = col; ctx.lineWidth = wd || 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -len); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.2832); ctx.fillStyle = C.amber; ctx.fill(); };
    const ticks = (cx, n, r0, r1, col) => { ctx.strokeStyle = col || 'rgba(247,239,226,0.6)'; ctx.lineWidth = 1.4; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke(); } };
    // 1. Airspeed
    let cx = x + 56; dial(cx, L('ck.airspeed'), 'KT'); ticks(cx, 12, R - 8, R - 2); needle(cx, -Math.PI * 0.75 + U.sat(f.speed * 1.94384 / 180) * Math.PI * 1.5, R - 12, C.amberHi);
    UI.text(ctx, String(Math.round(f.speed * 1.94384)), cx, cy + 24, AP.font(700, 15), C.cream, 'center');
    // 2. Attitude
    cx += 104; dial(cx, L('ck.attitude'), '');
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R - 6, 0, 6.2832); ctx.clip(); ctx.translate(cx, cy); ctx.rotate(-f.roll); ctx.translate(0, U.clamp(f.pitch, -1.1, 1.1) * 38);
    ctx.fillStyle = '#2a6ab0'; ctx.fillRect(-60, -70, 120, 70); ctx.fillStyle = '#6b4320'; ctx.fillRect(-60, 0, 120, 70);
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(60, 0); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 16, cy); ctx.stroke();
    // 3. Altimeter
    cx += 104; dial(cx, L('ck.alt'), 'FT'); ticks(cx, 12, R - 8, R - 2); needle(cx, -Math.PI * 0.75 + ((f.y * 3.28084) % 1000) / 1000 * Math.PI * 1.5, R - 13, C.amberHi);
    UI.text(ctx, U.comma(Math.round(f.y * 3.28084 / 10) * 10), cx, cy + 26, AP.font(700, 13), C.cream, 'center');
    // 4. Heading (HSI)
    cx += 104; dial(cx, L('ck.heading'), '°');
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-f.yaw); ticks(0, 12, R - 8, R - 2); ctx.restore();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(f.roll * 0.15); ctx.beginPath(); ctx.moveTo(0, -R + 8); ctx.lineTo(5, -R + 16); ctx.lineTo(-5, -R + 16); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill(); ctx.restore();
    needle(cx, 0, R - 14, C.amberHi, 2.8); UI.text(ctx, Math.round(U.wrap360(U.deg(f.yaw))).toString().padStart(3, '0') + '°', cx, cy + 26, AP.font(700, 13), C.cream, 'center');
    // 5. Engine (throttle & temperature)
    cx += 104; dial(cx, L('ck.engine'), 'RPM ×100');
    ctx.strokeStyle = 'rgba(255,90,80,0.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 5, -Math.PI * 0.25, Math.PI * 0.1); ctx.stroke();
    needle(cx, -Math.PI * 0.75 + U.sat(f.throttle) * Math.PI * 1.5, R - 14, f.overheat ? C.red : C.teal);
    UI.text(ctx, Math.round(f.engineTemp) + '°', cx, cy + 26, AP.font(700, 14), f.overheat ? C.red : C.cream, 'center');
    // 6. Oil pressure (psi): red low-oil arc, teal normal band, cold/hot shading
    cx += 104; dial(cx, L('ck.oil'), 'PSI');
    const oilP = f.oilPress === undefined ? 62 : f.oilPress, lowOil = oilP < 42, coldEng = f.engineTemp < 52 && !f.carbHeat;
    ctx.strokeStyle = 'rgba(255,90,80,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 5, -Math.PI * 0.75, -Math.PI * 0.75 + 0.24 * Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(77,240,207,0.45)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(cx, cy, R - 5, -Math.PI * 0.75 + 0.42 * Math.PI * 1.5, -Math.PI * 0.75 + 0.8 * Math.PI * 1.5); ctx.stroke();
    ticks(cx, 10, R - 8, R - 2);
    needle(cx, -Math.PI * 0.75 + U.sat(oilP / 100) * Math.PI * 1.5, R - 12, lowOil ? C.red : coldEng ? '#9fe8ff' : C.teal);
    UI.text(ctx, String(Math.round(oilP)), cx, cy + 24, AP.font(700, 14), lowOil ? C.red : C.cream, 'center');
    // compact annunciator strip along the top edge (GEAR / FLAP / ICE / DMG / BRK / CARB)
    let sx0 = x + 22;
    chips.slice(0, 5).forEach(ch => {
      UI.text(ctx, ch.k, sx0, y + 16, AP.font(700, 7.4), C.teal, 'left'); sx0 += UI.tw(ctx, ch.k, AP.font(700, 7.4)) + 3;
      UI.text(ctx, ch.v, sx0, y + 16, AP.font(700, 8.2), ch.col, 'left'); sx0 += UI.tw(ctx, ch.v, AP.font(700, 8.2)) + 12;
    });
    UI.text(ctx, L('hud.carb'), sx0, y + 16, AP.font(700, 7.4), C.teal, 'left'); sx0 += UI.tw(ctx, L('hud.carb'), AP.font(700, 7.4)) + 3;
    UI.text(ctx, f.carbHeat ? L('hud.on') : L('hud.off'), sx0, y + 16, AP.font(700, 8.2), f.carbHeat ? C.amberHi : coldEng ? '#9fe8ff' : C.dim, 'left');
    // auxiliary instruments 2×2: turn coordinator, fuel flow, outside air temperature, altimeter setting
    const au = AP.Mission.auxInstruments ? AP.Mission.auxInstruments(g, f) : { turn: 0, fuelFlow: 0, oat: 0, baro: 1013 };
    const mini = (mx, my, lab, val, frac, col, kind) => {
      const R2 = 18;
      ctx.beginPath(); ctx.arc(mx, my, R2 + 2.5, 0, 6.2832); ctx.fillStyle = '#0b0f1f'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(mx, my, R2, 0, 6.2832); ctx.fillStyle = '#070b18'; ctx.fill();
      if (kind === 'turn') {
        ctx.save(); ctx.translate(mx, my); ctx.rotate(-au.turn * 0.5); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-11, 1); ctx.lineTo(-4, 1); ctx.lineTo(0, -2.6); ctx.lineTo(4, 1); ctx.lineTo(11, 1); ctx.stroke(); ctx.restore();
        ctx.strokeStyle = 'rgba(247,239,226,0.4)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(mx, my + 6.2, 8.6, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx + au.turn * 5, my + 9.3, 2.0, 0, 6.2832); ctx.fillStyle = Math.abs(au.turn) > 0.75 ? C.red : C.cream; ctx.fill();
        UI.text(ctx, String(val), mx, my - 2.2, AP.font(700, 7.2, 'm'), col, 'center');
      } else {
        for (let k = 0; k < 7; k++) { const a = -Math.PI * 0.75 + k / 6 * Math.PI * 1.5; ctx.strokeStyle = 'rgba(247,239,226,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * (R2 - 1), my + Math.sin(a) * (R2 - 1)); ctx.lineTo(mx + Math.cos(a) * (R2 - 4), my + Math.sin(a) * (R2 - 4)); ctx.stroke(); }
        const na = -Math.PI * 0.75 + U.sat(frac) * Math.PI * 1.5;
        ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(na) * (R2 - 5), my + Math.sin(na) * (R2 - 5)); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx, my, 2.3, 0, 6.2832); ctx.fillStyle = C.amber; ctx.fill();
        UI.text(ctx, String(val), mx, my + 12, AP.font(700, 7.2, 'm'), col, 'center');
      }
      UI.text(ctx, lab, mx, my + 26.5, AP.font(700, 6.0), C.teal, 'center');
    };
    mini(x + 648, y + 58, L('ck.turn'), (au.turn >= 0 ? 'R' : 'L') + Math.round(Math.abs(au.turn) * 100), 0.5, C.cream, 'turn');
    mini(x + 716, y + 58, L('ck.flow'), Math.round(au.fuelFlow), au.fuelFlow / 40, C.amberHi, 'dial');
    mini(x + 648, y + 106, L('ck.oat'), au.oat + '°', (au.oat + 30) / 50, au.oat <= 0 ? '#9fe8ff' : C.amberHi, 'dial');
    mini(x + 716, y + 106, L('ck.altSet'), au.baro, (au.baro - 980) / 60, au.baro < 1000 ? C.amberHi : C.cream, 'dial');
    ctx.restore();
  };

  HUD.mapXY = mapXY;
})(window.AP);
