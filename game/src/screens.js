// AURORA POST — screens.js
// Full-screen interfaces drawn on the HUD canvas over the live 3D scene:
// title + route board, hangar & fuel planner, logbook/feats, pause overlay, and the flight-recorder debrief.
// Exports: AP.Screens — controlsStrip, drawTitle, drawHangar, drawFeats, drawPause, drawDebrief
// (also adds UI.wrap and UI.ellipsis text layout helpers to AP.UI).
'use strict';
(function (AP) {
  const U = AP.U, D = AP.DATA, C = AP.C, UI = AP.UI, L = AP.L, FONT = AP.font;
  const S = AP.Screens = {};
  const CTL_STRIP = [['↑↓ WS', 'ctl.pitch'], ['←→ AD', 'ctl.roll'], ['Q E', 'ctl.rudder'], ['SPACE', 'ctl.assist'], ['SHIFT CTRL', 'ctl.throttle'], ['F', 'ctl.flaps'], ['G', 'ctl.gear'], ['B', 'ctl.brake'], ['C', 'ctl.camera'], ['M', 'ctl.map'], ['P', 'ctl.pause'], ['L', 'ctl.lang']];

  // Word/CJK-aware wrapping; returns the y after the last drawn line.
  UI.wrap = function (ctx, text, x, y, maxW, font, color, lh, maxLines) {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const tokens = [], re = /[\u2e80-\u9fff\uff00-\uffef]|[^\s\u2e80-\u9fff\uff00-\uffef]+|\s+/g; let m;
    while ((m = re.exec(text)) !== null) tokens.push(m[0]);
    let line = '', lines = []; const lim = maxLines || 3;
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i], test = line + tk;
      if (ctx.measureText(test).width > maxW && line.trim() !== '') {
        lines.push(line.trim()); line = tk.trim() === '' ? '' : tk;
        if (lines.length >= lim) break;
      } else line = test;
    }
    if (line.trim() !== '' && lines.length < lim) lines.push(line.trim());
    lines.forEach((ln, k) => ctx.fillText(ln, x, y + k * lh));
    return y + lines.length * lh;
  };
  UI.ellipsis = function (ctx, text, maxW, font) {
    ctx.font = font; if (ctx.measureText(text).width <= maxW) return text;
    let s = text; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  };

  // Bottom controls strip shared by the title screen.
  S.controlsStrip = function (ctx, g) {
    UI.panel(ctx, 18, 664, 1244, 42, { r: 10, lw: 1.2 });
    let x = 32; const y = 675;
    CTL_STRIP.forEach(it => {
      x += UI.keycap(ctx, x, y, it[0], { h: 20 });
      const lab = L(it[1]), f = FONT(700, 10.5);
      UI.text(ctx, lab, x, y + 14, f, 'rgba(247,239,226,0.82)', 'left'); x += UI.tw(ctx, lab, f) + 11;
    });
    UI.text(ctx, 'N ' + L(g.audio.on ? 'ui.sndOn' : 'ui.sndOff'), 1244, y + 14, FONT(700, 10.5), C.teal, 'right');
  };

  function contractChipLine(ctx, c, idx, g) {
    const meta = AP.Mission.meta[idx] || { distNM: 6.5 };
    const thunder = !!c.storm, sw = thunder ? L('storm') + ' ' + Math.round(c.storm.intensity * 100) + '%' : L('clear');
    return { meta, thunder, sw };
  }

  // ---------------- TITLE / ROUTE BOARD ----------------
  S.drawTitle = function (ctx, g) {
    const p = g.profile, t = g.time, n = D.CONTRACTS.length, sel = U.clamp(p.selected, 0, n - 1), c = D.CONTRACTS[sel];
    // legibility veil: deep indigo on the left, open sky in the middle, panel on the right
    let lg = ctx.createLinearGradient(0, 0, 760, 0);
    lg.addColorStop(0, 'rgba(5,8,24,0.90)'); lg.addColorStop(0.52, 'rgba(5,8,24,0.66)'); lg.addColorStop(1, 'rgba(5,8,24,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, 760, 720);
    lg = ctx.createLinearGradient(0, 560, 0, 720); lg.addColorStop(0, 'rgba(5,8,24,0)'); lg.addColorStop(1, 'rgba(5,8,24,0.82)');
    ctx.fillStyle = lg; ctx.fillRect(0, 560, 1280, 160);
    // ---- hero wordmark ----
    UI.emblem(ctx, 76, 86, 30);
    UI.spaced(ctx, 'NIGHT MAIL WING  ·  SHATTERED COAST', 118, 82, FONT(700, 12), C.amber, 2, 'left');
    UI.spaced(ctx, AP.lang === 'zh' ? '极光邮政 · 夜航邮路' : 'AURORA POST  ·  TWIN-PROP MAIL SERVICE', 118, 101, FONT(700, 11.5), C.teal, 1.6, 'left');
    const tg = ctx.createLinearGradient(0, 116, 0, 204); tg.addColorStop(0, '#fff6e4'); tg.addColorStop(0.55, '#ffd082'); tg.addColorStop(1, '#ffab3d');
    ctx.save(); ctx.shadowColor = 'rgba(255,150,50,0.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 3;
    UI.spaced(ctx, 'AURORA POST', 50, 198, FONT(900, AP.lang === 'zh' ? 92 : 94), tg, 2, 'left');
    ctx.restore();
    const rl = ctx.createLinearGradient(52, 0, 600, 0); rl.addColorStop(0, C.teal); rl.addColorStop(0.5, 'rgba(255,179,71,0.8)'); rl.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = rl; ctx.fillRect(52, 216, 548, 2.4);
    UI.spaced(ctx, L('tagline'), 54, 247, FONT(700, AP.lang === 'zh' ? 23 : 21), C.cream, AP.lang === 'zh' ? 4 : 2.2, 'left');
    UI.spaced(ctx, L('tagline2'), 54, 272, FONT(700, 12.5), C.teal, 1.5, 'left');
    // pilot status pill
    const rk = AP.Mission.rankName(p.stats.pay), pillTxt = L('pilot') + ' · ' + rk + '    ◆    ' + U.comma(p.money) + ' ' + L('credits') + '    ◆    ' + p.feats.length + ' / ' + D.FEATS.length + ' ' + L('featsShort');
    const pw = UI.tw(ctx, pillTxt, FONT(700, 13)) + 44;
    UI.rrect(ctx, 52, 292, pw, 34, 17); ctx.fillStyle = 'rgba(8,13,38,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(70, 309, 4.5, 0, 6.2832); ctx.fillStyle = C.teal; ctx.fill();
    UI.text(ctx, pillTxt, 82, 314, FONT(700, 13), C.cream, 'left');
    UI.button(ctx, 'settings', 52 + pw + 12, 292, 136, 34, L('setBtn'), { fs: 11.5 });
    UI.button(ctx, 'logbook', 52 + pw + 12 + 136 + 8, 292, 124, 34, L('lbBtn'), { fs: 11.5 });
    // rival league chip: live standings rank / points + today's rival of the day
    const lgr = AP.Mission.leagueRank ? AP.Mission.leagueRank(g) : { rank: 1, pts: 0 };
    const rdOb = AP.Mission.rivalOfDay ? AP.Mission.rivalOfDay(g.daily ? g.daily.date : AP.Mission.todayStr()) : null;
    const lgTxt = L('lg.chip', { r: lgr.rank }) + ' · ' + L('lg.chipPts', { p: lgr.pts }) + '   ◆   ' + L('lg.rivalChip') + ' · ' + (rdOb ? AP.D(rdOb.name) : 'VESPER');
    const lw2 = UI.tw(ctx, lgTxt, FONT(700, 11.5)) + 40;
    UI.rrect(ctx, 52, 334, lw2, 28, 14); ctx.fillStyle = 'rgba(8,13,38,0.76)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.45)'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath(); ctx.arc(68, 348, 4.2, 0, 6.2832); ctx.fillStyle = C.amberHi; ctx.fill();
    UI.text(ctx, lgTxt, 80, 352.6, FONT(700, 11.5), C.cream, 'left');
    // New Game Plus golden badge: PRESTIGE rank + permanent multiplier once earned, or NEW GAME+ READY when Aurora Crown is cleared
    const canPr = AP.Mission.canPrestige && AP.Mission.canPrestige(p), prN = p.prestige || 0;
    if (canPr || prN > 0) {
      const prTxt = canPr ? '✦ ' + L('pr.ready') : '✦ ' + L('pr.badgeMul', { n: prN, m: AP.Mission.prestigeMul(p).toFixed(2) });
      const pbw = UI.tw(ctx, prTxt, FONT(700, 10.5)) + 30, pbx = 52 + lw2 + 10;
      UI.rrect(ctx, pbx, 334, pbw, 28, 14); ctx.fillStyle = canPr ? 'rgba(98,60,10,0.94)' : 'rgba(62,42,10,0.88)'; ctx.fill();
      ctx.strokeStyle = C.amberHi; ctx.lineWidth = canPr ? 1.9 : 1.2; ctx.stroke();
      UI.text(ctx, prTxt, pbx + pbw / 2, 352.6, FONT(700, 10.5), C.amberHi, 'center');
      if (canPr) UI.hot.push({ id: 'prestige:ask', x: pbx, y: 334, w: pbw, h: 28 });
    }
    // story chapter card: current chapter brief, completed-chapter outro, or finale epilogue (never blocks any route)
    if (AP.Mission.chapterCardFor) {
      const card = AP.Mission.chapterCardFor(p), cw = 234, cx0 = 52, cy0 = 376;
      UI.rrect(ctx, cx0, cy0, cw, 108, 10); ctx.fillStyle = 'rgba(8,13,38,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.42)'; ctx.lineWidth = 1.1; ctx.stroke();
      const head = card.mode === 'epilogue' ? '✦ ' + L('ch.epilogue') : card.mode === 'outro' ? '✓ ' + L('ch.outro') + ' · ' + card.idx + 1 + '/' + D.CHAPTERS.length : L('ch.card', { n: card.idx + 1, t: D.CHAPTERS.length });
      UI.text(ctx, head, cx0 + 10, cy0 + 15, FONT(700, 8.6), C.amberHi, 'left');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(card.def.name), 100, FONT(700, 8.2)), cx0 + cw - 10, cy0 + 15, FONT(700, 8.2), C.teal, 'right');
      UI.wrap(ctx, card.text, cx0 + 10, cy0 + 29, cw - 20, FONT(600, 8.3, 'b'), 'rgba(225,232,246,0.88)', 10.6, 6);
    }
    // call to action
    const breathe = 0.72 + 0.28 * Math.sin(t * 3.2);
    ctx.save(); ctx.globalAlpha = breathe;
    let kx = 54; kx += UI.keycap(ctx, kx, 622, 'ENTER', { fs: 14, h: 28, fill: 'rgba(255,179,71,0.9)', color: '#1a1030' }) + 4;
    UI.spaced(ctx, L('pressEnter'), kx + 4, 643, FONT(700, 21), C.amberHi, 2.4, 'left');
    ctx.restore();
    // ---- route board panel ----
    const px = 756, py = 64, pw2 = 500, ph = 584;
    UI.panel(ctx, px, py, pw2, ph, { r: 14, tick: true, lw: 1.4 });
    UI.text(ctx, L('board'), px + 22, py + 34, FONT(700, 24), C.amber, 'left');
    UI.text(ctx, L('contractN', { n: String(sel + 1).padStart(2, '0'), t: n }), px + pw2 - 22, py + 32, FONT(700, 13), C.teal, 'right');
    const kpSel = AP.Mission.kpIndex ? AP.Mission.kpIndex((g.daily && g.daily.date) || AP.Mission.todayStr(), sel) : 3;
    UI.text(ctx, 'Kp ' + kpSel + (kpSel >= 6 ? ' ▲' : ''), px + pw2 - 146, py + 32, FONT(700, 12), kpSel >= 6 ? C.amberHi : C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.32)'; ctx.fillRect(px + 18, py + 44, pw2 - 36, 1);
    const unlocked = AP.Mission.unlocked(p, sel), done = AP.Mission.contractDone(p, c), cc = contractChipLine(ctx, c, sel, g);
    // chips row
    let chx = px + 18;
    chx += UI.chip(ctx, chx, py + 54, L('type.' + c.type), C.teal, { fs: 11.5 }) + 8;
    chx += UI.chip(ctx, chx, py + 54, cc.thunder ? L('storm') + ' ' + Math.round(c.storm.intensity * 100) + '%' : L('clear'), cc.thunder ? C.amberHi : C.tealDim, { fs: 11.5, fill: cc.thunder ? 'rgba(90,50,12,0.55)' : 'rgba(20,60,70,0.45)' }) + 8;
    const cgB = AP.Mission.cargoOf(c);
    chx += UI.chip(ctx, chx, py + 54, '✉ ' + AP.D(cgB.short), C.amberHi, { fs: 11, fill: 'rgba(80,48,12,0.55)' }) + 8;
    if (g.daily && sel === g.daily.idx) chx += UI.chip(ctx, chx, py + 54, '★ ' + L('daily.badge'), C.amberHi, { fs: 11, fill: 'rgba(90,50,12,0.6)' }) + 8;
    if (done) UI.chip(ctx, px + pw2 - 84, py + 54, '✓ ' + L('done'), C.teal, { fs: 11.5, w: 70 });
    else if (!unlocked) UI.chip(ctx, px + pw2 - 92, py + 54, L('locked'), C.red, { fs: 11.5, w: 78, fill: 'rgba(80,16,26,0.55)' });
    // name & description
    UI.text(ctx, UI.ellipsis(ctx, AP.D(c.name), pw2 - 44, FONT(700, 27)), px + 20, py + 104, FONT(700, 27), unlocked ? C.cream : 'rgba(247,239,226,0.6)', 'left');
    UI.wrap(ctx, AP.D(c.desc), px + 20, py + 126, pw2 - 40, FONT(600, 13.2, 'b'), unlocked ? 'rgba(247,239,226,0.86)' : 'rgba(200,208,230,0.6)', 17.5, 2);
    // cargo class card: icon, localized class name + kg, and the one-line handling rule for this sortie
    const cg = AP.Mission.cargoOf(c), cIcon = ({ letters: '✉', medicine: '✚', fish: '≈', parts: '⚙', fireworks: '✦' })[c.cargoType || 'letters'] || '✉';
    UI.rrect(ctx, px + 18, py + 148, pw2 - 36, 36, 8); ctx.fillStyle = 'rgba(28,42,76,0.62)'; ctx.fill();
    ctx.strokeStyle = cg.fragile || cg.heavy || cg.volatile ? 'rgba(255,179,71,0.48)' : 'rgba(77,240,207,0.36)'; ctx.lineWidth = 1.1; ctx.stroke();
    UI.rrect(ctx, px + 26, py + 155, 22, 22, 5); ctx.fillStyle = 'rgba(255,179,71,0.2)'; ctx.fill();
    UI.text(ctx, cIcon, px + 37, py + 171, FONT(700, 13), C.amberHi, 'center');
    UI.text(ctx, AP.D(cg.name), px + 56, py + 164, FONT(700, 12.5), C.cream, 'left');
    UI.text(ctx, L('hud.cargo') + ' · ' + AP.D(cg.short) + ' · ' + c.cargo + ' ' + L('kg'), px + pw2 - 26, py + 164, FONT(700, 10.2), C.amberHi, 'right');
    UI.text(ctx, UI.ellipsis(ctx, AP.D(cg.desc), pw2 - 84, FONT(600, 9.6, 'b')), px + 56, py + 177, FONT(600, 9.6, 'b'), 'rgba(205,218,240,0.86)', 'left');
    // metric cells
    const cells = [
      [L('pay'), U.comma(c.pay) + ' c', C.amberHi, 22],
      [L('par'), U.fmtTimeT(c.par), C.cream, 21],
      [L('dist'), cc.meta.distNM.toFixed(1) + ' ' + L('nm'), C.cream, 21],
      [L('wind'), String(c.wind.dir).padStart(3, '0') + '° / ' + String(c.wind.kt).padStart(2, '0'), C.cream, 19],
      [L('cargo'), c.cargo + ' ' + L('kg'), C.cream, 19]
    ];
    const colX = [px + 20, px + 108, px + 186, px + 270, px + 386];
    cells.forEach((cell, i) => {
      UI.text(ctx, cell[0], colX[i], py + 197, FONT(700, 10.5), C.teal, 'left');
      UI.text(ctx, cell[1], colX[i], py + 218, FONT(700, cell[3]), cell[2], 'left');
    });
    ctx.fillStyle = 'rgba(255,179,71,0.2)'; ctx.fillRect(px + 18, py + 230, pw2 - 36, 1);
    // contract list (window of 5 around selection)
    const vis = 5, start = U.clamp(sel - 2, 0, Math.max(0, n - vis)), rowH = 43, gap = 5, ly0 = py + 238;
    for (let k = 0; k < vis; k++) {
      const i = start + k; if (i >= n) break;
      const ci = D.CONTRACTS[i], y = ly0 + k * (rowH + gap), isSel = i === sel, ok = AP.Mission.unlocked(p, i), dn = AP.Mission.contractDone(p, ci);
      const hov = UI.hx >= px + 12 && UI.hx <= px + pw2 - 12 && UI.hy >= y && UI.hy <= y + rowH;
      UI.hot.push({ id: 'card:' + i, x: px + 12, y, w: pw2 - 24, h: rowH });
      if (isSel) {
        const gsel = ctx.createLinearGradient(px + 12, 0, px + pw2 - 12, 0); gsel.addColorStop(0, 'rgba(22,86,96,0.92)'); gsel.addColorStop(1, 'rgba(10,34,58,0.92)');
        UI.rrect(ctx, px + 12, y, pw2 - 24, rowH, 8); ctx.fillStyle = gsel; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 1.7; ctx.stroke();
        ctx.fillStyle = C.teal; ctx.fillRect(px + 12, y + 8, 3, rowH - 16);
      } else {
        UI.rrect(ctx, px + 12, y, pw2 - 24, rowH, 8); ctx.fillStyle = hov ? 'rgba(24,36,84,0.82)' : 'rgba(11,17,46,0.66)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1; ctx.stroke();
      }
      const dim = !ok;
      UI.text(ctx, String(i + 1).padStart(2, '0'), px + 26, y + 26, FONT(700, 13.5), dim ? 'rgba(255,179,71,0.45)' : C.amber, 'left');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(ci.name), 250, FONT(700, 15.5)), px + 54, y + 19, FONT(700, 15.5), dim ? 'rgba(247,239,226,0.5)' : C.cream, 'left');
      const wIcon = ci.finale ? '♛' : ci.storm ? '⛈' : ci.surgeLock ? '✦' : ci.dawn ? '◐' : '☾';
      const pbR = p.pb && p.pb[ci.id], pbTxt = pbR ? 'PB ' + U.fmtTimeT(Math.round(pbR.time)) : 'PB —';
      UI.text(ctx, UI.ellipsis(ctx, L('type.' + ci.type) + ' ' + contractStars(ci, i) + ' ' + wIcon + ' · ' + pbTxt + ' · ' + contractFeatHint(ci), 352, FONT(700, 9)), px + 54, y + 34, FONT(700, 9), dim ? 'rgba(77,240,207,0.45)' : C.teal, 'left');
      UI.text(ctx, U.comma(ci.pay) + ' c', px + pw2 - 26, y + 19, FONT(700, 14.5), dim ? 'rgba(255,217,138,0.45)' : C.amberHi, 'right');
      const st = !ok ? L('locked') : dn ? '✓ ' + L('done') : isSel ? (AP.lang === 'zh' ? '已选中' : 'SELECTED') : (AP.lang === 'zh' ? '可执行' : 'READY');
      if (g.daily && g.daily.idx === i) { UI.text(ctx, '★ ' + L('daily.badge') + ' · ' + st, px + pw2 - 26, y + 34, FONT(700, 9.2), C.amberHi, 'right'); }
      else UI.text(ctx, st, px + pw2 - 26, y + 34, FONT(700, 9.2), !ok ? C.red : dn ? C.teal : isSel ? C.cream : C.dim, 'right');
    }
    // scroll hint
    UI.text(ctx, (start > 0 ? '▲ ' : '') + (start + vis < n ? '▼' : ''), px + pw2 - 24, ly0 + vis * (rowH + gap) + 8, FONT(700, 11), C.dim, 'right');
    // 3-day weather outlook strip with selectable tailwind windows (click a day or ← → on title)
    if (AP.Mission.forecastFor) {
      const fcList = AP.Mission.forecastFor((g.daily && g.daily.date) || AP.Mission.todayStr(), sel), selDay = p.flightDay || 0;
      for (let di = 0; di < 3; di++) {
        const fd = fcList[di], ox = px + 18 + di * 146, oy = py + 478, ow = 142, oh = 22, act = di === selDay;
        UI.hot.push({ id: 'day:' + di, x: ox, y: oy, w: ow, h: oh });
        UI.rrect(ctx, ox, oy, ow, oh, 6); ctx.fillStyle = act ? 'rgba(22,86,96,0.84)' : fd.bonus ? 'rgba(74,48,12,0.66)' : 'rgba(10,16,40,0.68)'; ctx.fill();
        ctx.strokeStyle = act ? C.teal : fd.bonus ? 'rgba(255,179,71,0.68)' : 'rgba(255,255,255,0.10)'; ctx.lineWidth = act ? 1.4 : 1; ctx.stroke();
        UI.text(ctx, L(['fc.d0', 'fc.d1', 'fc.d2'][di]) + ' ' + fd.dir + '°/' + String(fd.kt).padStart(2, '0'), ox + 6, oy + 15, FONT(700, 8.1), act ? C.cream : fd.bonus ? C.amberHi : C.dim, 'left');
        UI.text(ctx, fd.bonus ? L('fc.tail', { p: 4 }) : '', ox + ow - 6, oy + 15, FONT(700, 7.6), C.amberHi, 'right');
      }
    }
    // pre-flight mail sorting & aircraft naming buttons (+ Wren's result line)
    UI.button(ctx, 'sort:open', 420, 586, 150, 28, '✉ ' + L('sort.btn') + (p.sortPending ? ' +' + p.sortPending + '%' : ''), { fs: 9.4 });
    UI.button(ctx, 'naming:ask', 580, 586, 170, 28, '✎ ' + (p.planeName ? UI.ellipsis(ctx, p.planeName + ' · ' + (p.planeReg || 'AP-000'), 142, FONT(700, 9)) : L('name.btn') + ' ' + (p.planeReg || 'AP-000')), { fs: 9 });
    if (g.sortResult && (g.clock || 0) < (g.sortResultUntil || 0)) {
      const sr = g.sortResult, stxt = 'Wren: ' + L(sr.correct >= 4 ? 'sort.wrenGood' : sr.correct > 0 ? 'sort.wrenOk' : 'sort.wrenSkip', { n: sr.correct, p: sr.pct });
      UI.text(ctx, UI.ellipsis(ctx, stxt, 330, FONT(700, 8.4)), 420, 579, FONT(700, 8.4), C.amberHi, 'left');
    }
    // action buttons: primary row (Fly / School / Free Flight) + quiet secondary row (Hangar / Feats / Map)
    const by1 = py + 506, by2 = py + 544, bh = 31;
    UI.button(ctx, 'fly', px + 14, by1, 200, bh, L('fly'), { kind: 'primary', fs: 14, disabled: !unlocked });
    UI.button(ctx, 'school', px + 222, by1, 126, bh, L('schoolBtn'), { fs: 11.5 });
    UI.button(ctx, 'free', px + 356, by1, 130, bh, L('freeBtn'), { fs: 11.5 });
    UI.button(ctx, 'hangar', px + 14, by2, 112, bh, L('hangar'), { fs: 10.5 });
    UI.button(ctx, 'feats', px + 134, by2, 112, bh, L('feats'), { fs: 10.5 });
    UI.button(ctx, 'map', px + 254, by2, 112, bh, L('mapBtn'), { fs: 10.5 });
    UI.button(ctx, 'league', px + 374, by2, 112, bh, L('lgBtn'), { fs: 10.5 });
    if (AP.HUD && AP.HUD.registrationOnPlane) AP.HUD.registrationOnPlane(ctx, g);
    S.controlsStrip(ctx, g);
  };

  // Contract board hints: difficulty stars (1-5), weather glyph and a signature feat hint.
  function contractStars(c, i) {
    let n = 1 + Math.floor(i / 4) + (c.storm ? 2 : 0) + (c.type === 'storm' ? 1 : 0) + (c.surgeLock ? 2 : 0) + (c.dawn ? 1 : 0) + ((c.type === 'drop' || c.type === 'precision') ? 1 : 0) + (c.finale ? 3 : 0);
    n = U.clamp(Math.round(n), 1, 5); return '★'.repeat(n) + '☆'.repeat(5 - n);
  }
  function contractFeatHint(c) {
    const id = c.finale ? 'aurora_crown' : c.type === 'storm' ? 'storm_rider' : c.surgeLock ? 'festival_ring' : c.dawn ? 'pb_beat' : c.type === 'drop' ? 'first_light' : c.type === 'precision' ? 'greased' : c.type === 'lighthouse' ? 'bingo_land' : 'gate_runner';
    const ft = D.FEATS.filter(x => x.id === id)[0]; return '✦ ' + (ft ? AP.D(ft.name) : '');
  }

  // ---------------- HANGAR & FUEL PLANNER ----------------
  S.drawHangar = function (ctx, g) {
    const p = g.profile, sel = p.selected, c = D.CONTRACTS[sel], meta = AP.Mission.meta[sel] || { distNM: 6.5 };
    ctx.fillStyle = 'rgba(4,7,20,0.74)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 110, 34, 1060, 654, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 142, 74, 18);
    UI.text(ctx, L('hg.title'), 170, 82, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('hg.credits'), 1132, 66, FONT(700, 11), C.teal, 'right');
    UI.text(ctx, U.comma(p.money) + ' c', 1132, 92, FONT(700, 24), C.amberHi, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(132, 100, 1016, 1);
    // upgrade rows
    const T_ = id => AP.Mission.upTier(p, id);
    D.UPGRADES.forEach((u, i) => {
      const y = 108 + i * 88, tier = T_(u.id), maxT = D.MAX_TIER || 3, maxed = tier >= maxT, cost = maxed ? 0 : AP.Mission.upCost(u, tier), can = !maxed && p.money >= cost;
      UI.panel(ctx, 132, y, 520, 80, { r: 9, stroke: maxed ? 'rgba(77,240,207,0.55)' : tier > 0 ? 'rgba(255,179,71,0.48)' : 'rgba(255,179,71,0.28)', top: 'rgba(13,20,52,0.85)', bot: 'rgba(8,12,34,0.9)' });
      UI.rrect(ctx, 146, y + 16, 34, 34, 8); ctx.fillStyle = tier > 0 ? 'rgba(20,80,84,0.8)' : 'rgba(70,44,14,0.75)'; ctx.fill(); ctx.strokeStyle = tier > 0 ? C.teal : C.amber; ctx.lineWidth = 1.3; ctx.stroke();
      UI.text(ctx, ({ engine: 'E', gear: 'B', deice: '❄', tanks: 'T', lamps: 'R' })[u.id] || '·', 163, y + 40, FONT(700, 18), tier > 0 ? C.teal : C.amberHi, 'center');
      UI.text(ctx, AP.D(u.name), 192, y + 26, FONT(700, 16.5), C.cream, 'left');
      UI.text(ctx, L('hg.tier', { n: tier }), 192 + UI.tw(ctx, AP.D(u.name), FONT(700, 16.5)) + 10, y + 25, FONT(700, 10.5), tier > 0 ? C.amberHi : C.dim, 'left');
      for (let k = 0; k < maxT; k++) {
        UI.rrect(ctx, 448 + k * 20, y + 13, 15, 15, 4); ctx.fillStyle = k < tier ? (tier >= maxT ? C.teal : C.amber) : 'rgba(255,255,255,0.07)'; ctx.fill();
        ctx.strokeStyle = k < tier ? (tier >= maxT ? C.teal : C.amberHi) : 'rgba(255,179,71,0.3)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
      UI.wrap(ctx, AP.D(u.desc), 192, y + 44, 292, FONT(600, 10.8, 'b'), 'rgba(200,212,236,0.86)', 13.6, 2);
      if (maxed) {
        UI.rrect(ctx, 486, y + 24, 150, 38, 7); ctx.fillStyle = 'rgba(16,70,74,0.75)'; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 1.3; ctx.stroke();
        UI.text(ctx, '✓ ' + L('hg.maxed'), 561, y + 48, FONT(700, 13), C.teal, 'center');
      } else UI.button(ctx, 'buy:' + u.id, 486, y + 24, 150, 38, can ? L('hg.buy') : L('hg.poor'), { fs: 13, sub: U.comma(cost) + ' c', disabled: !can, kind: can ? 'primary' : 'ghost', fs2: 11 });
    });
    // fuel planner
    const fx = 664, fy = 112, fw = 472;
    UI.panel(ctx, fx, fy, fw, 258, { r: 11 });
    UI.text(ctx, L('hg.fuel'), fx + 20, fy + 28, FONT(700, 17), C.amber, 'left');
    UI.text(ctx, AP.D(c.name), fx + fw - 20, fy + 28, FONT(700, 13), C.teal, 'right');
    UI.text(ctx, L('hg.fuelLoad'), fx + 20, fy + 56, FONT(700, 11), C.teal, 'left');
    UI.text(ctx, p.fuelLoad + '%', fx + fw - 20, fy + 60, FONT(700, 28), C.amberHi, 'right');
    UI.bar(ctx, fx + 20, fy + 66, fw - 40, 18, (p.fuelLoad - 40) / 60, C.teal, 'rgba(255,255,255,0.09)');
    for (let k = 0; k <= 6; k++) { ctx.fillStyle = 'rgba(6,10,28,0.7)'; ctx.fillRect(fx + 20 + (fw - 40) * k / 6 - 1, fy + 66, 2, 18); }
    UI.button(ctx, 'fuel-', fx + 20, fy + 94, 46, 32, '−', { fs: 20, disabled: p.fuelLoad <= 40 });
    UI.button(ctx, 'fuel+', fx + fw - 66, fy + 94, 46, 32, '+', { fs: 20, disabled: p.fuelLoad >= 100 });
    UI.text(ctx, L('hg.cap') + ': ' + Math.round(100 * (1 + 0.12 * T_('tanks'))) + '%', fx + fw / 2, fy + 110, FONT(700, 12.5), C.cream, 'center');
    UI.text(ctx, (AP.lang === 'zh' ? '当前装载 ' : 'Loaded ') + Math.round(p.fuelLoad * (1 + 0.12 * T_('tanks'))) + ' u   ·   ' + (AP.lang === 'zh' ? '油少爬升更轻快' : 'less fuel climbs brisker'), fx + fw / 2, fy + 124, FONT(600, 11), C.dim, 'center');
    // fuel grade cycle + tankering toggle
    const fgP = AP.Mission.fuelGrade ? AP.Mission.fuelGrade(p, p.fuelGrade) : { id: 'avgas', name: { en: 'Avgas 100LL', zh: '100LL 航空汽油' }, priceMul: 1, burnMul: 1 };
    UI.button(ctx, 'fuelgrade', fx + 20, fy + 131, 218, 20, (AP.lang === 'zh' ? '燃油：' : 'Fuel: ') + AP.D(fgP.name) + ' ×' + fgP.priceMul.toFixed(2), { fs: 8.8, r: 5 });
    UI.button(ctx, 'tankering', fx + 244, fy + 131, 208, 20, L('hg.tankering') + ': ' + (p.tankering ? L('hg.tankerOn') : L('hg.tankerOff')), { fs: 8.8, r: 5, active: !!p.tankering });
    // route estimate with grade burn, tankering, reserve planning and reputation-based fuel price
    const capMul = 1 + 0.12 * T_('tanks'), burnEst = (6.2 + meta.distNM * 4.6) * (fgP.burnMul || 1), plannedF = AP.Mission.plannedFuel ? AP.Mission.plannedFuel(p) : p.fuelLoad, burnPct = Math.min(plannedF, burnEst / capMul), arr = plannedF - burnPct;
    const depApF = AP.Mission.apById(c.from), fuelPrice = AP.Mission.fuelPrice ? AP.Mission.fuelPrice(p, c.from, fgP.id) : 1.2, repTierF = AP.Mission.repTierForPoints ? AP.Mission.repTierForPoints((p.townRep && p.townRep[c.from]) || 0) : { index: 0 }, reservePct = AP.Mission.reserveFor ? AP.Mission.reserveFor(c) : 14;
    const rowsF = [[L('hg.selected'), AP.D(c.name) + ' · ' + L('type.' + c.type)], [L('hg.routeDist'), meta.distNM.toFixed(1) + ' ' + L('nm') + ' · ' + L('hg.reserveShort', { r: reservePct + '%' })], [L('hg.estBurn'), '≈ ' + Math.round(burnPct) + '%' + (p.tankering ? '  (+15%)' : '')], [L('hg.margin'), '≈ ' + Math.round(arr) + '%']];
    rowsF.forEach((r, i) => {
      const yy = fy + 170 + i * 17;
      UI.text(ctx, r[0], fx + 20, yy, FONT(700, 10.4), C.teal, 'left');
      UI.text(ctx, r[1], fx + fw - 20, yy, FONT(700, 11.4), i === 3 && arr < reservePct ? C.red : C.cream, 'right');
    });
    UI.text(ctx, L('hg.fuelLine', { town: AP.D(depApF.town || depApF.name), p: fuelPrice.toFixed(2), d: repTierF.index * 5, r: reservePct }), fx + 20, fy + 238, FONT(700, 9.4), C.amberHi, 'left');
    UI.text(ctx, UI.ellipsis(ctx, L('hg.fuelNote'), fw - 40, FONT(600, 8.8, 'b')), fx + 20, fy + 250, FONT(600, 8.8, 'b'), 'rgba(190,202,228,0.78)', 'left');
    // repair panel: airframe damage + accumulated wear share one combined repair bill
    const ry = 382;
    UI.panel(ctx, fx, ry, fw, 100, { r: 11 });
    UI.text(ctx, L('hg.repair'), fx + 20, ry + 24, FONT(700, 16), C.amber, 'left');
    const wearV = Math.round(p.wear || 0), rcost = AP.Mission.repairCost(p), canRep = rcost > 0 && p.money >= rcost;
    UI.text(ctx, L('hg.dmg'), fx + 20, ry + 44, FONT(700, 10.5), C.teal, 'left');
    UI.text(ctx, Math.round(p.damage) + '%', fx + 284, ry + 45, FONT(700, 15), p.damage > 0 ? C.red : C.teal, 'right');
    UI.bar(ctx, fx + 20, ry + 50, 264, 8, p.damage / 100, p.damage > 50 ? C.red : C.amber);
    UI.text(ctx, L('hg.wear'), fx + 20, ry + 72, FONT(700, 10.5), C.teal, 'left');
    UI.text(ctx, wearV + '%', fx + 284, ry + 73, FONT(700, 15), wearV > 50 ? C.red : wearV > 20 ? C.amberHi : C.teal, 'right');
    UI.bar(ctx, fx + 20, ry + 78, 264, 8, wearV / 100, wearV > 50 ? C.red : C.amberHi);
    if (rcost <= 0) {
      UI.rrect(ctx, fx + fw - 158, ry + 32, 138, 40, 8); ctx.fillStyle = 'rgba(16,70,74,0.65)'; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 1.2; ctx.stroke();
      UI.text(ctx, '✓ ' + L('hg.fixed'), fx + fw - 89, ry + 57, FONT(700, 12.5), C.teal, 'center');
    } else UI.button(ctx, 'repair', fx + fw - 158, ry + 30, 138, 44, L('hg.repairBtn'), { fs: 13.5, sub: U.comma(rcost) + ' c', disabled: !canRep, kind: canRep ? 'primary' : 'ghost' });
    UI.text(ctx, rcost > 0 && !canRep ? L('hg.poor') : '', fx + fw - 158, ry + 90, FONT(700, 9.6), C.red, 'center');
    // airframe preview & refit stat bars: side-view plane ink with equipped parts glowing, plus five capability bars
    const sy = 494, up = { engine: T_('engine'), gear: T_('gear'), deice: T_('deice'), tanks: T_('tanks'), lamps: T_('lamps') };
    UI.panel(ctx, fx, sy, fw, 150, { r: 11 });
    UI.text(ctx, L('hg.airframe'), fx + 20, sy + 24, FONT(700, 15), C.amber, 'left');
    UI.text(ctx, L('st.flights') + ' ' + p.stats.flights + ' · ' + L('st.landings') + ' ' + p.stats.landings, fx + fw - 14, sy + 23, FONT(600, 10), C.dim, 'right');
    // --- stylised side elevation (nose left) ---
    const livP = AP.Mission.liveryById(p.livery), swP = livP.swatch, livBody = 'rgba(' + Math.round((swP[0] * 0.72 + 0.26) * 255) + ',' + Math.round((swP[1] * 0.72 + 0.26) * 255) + ',' + Math.round((swP[2] * 0.72 + 0.26) * 255) + ',0.96)';
    const ax = fx + 126, ay = sy + 92;
    ctx.save();
    // hangar bay glow behind the aircraft
    const bg = ctx.createRadialGradient(ax, ay, 4, ax, ay, 108); bg.addColorStop(0, up.engine || up.lamps ? 'rgba(255,179,71,0.16)' : 'rgba(77,240,207,0.08)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg; ctx.fillRect(fx + 14, sy + 32, 226, 112);
    // propulsion glow + prop disc when tuned engines are fitted
    if (up.engine) {
      ctx.save(); ctx.translate(ax - 14, ay + 3); ctx.strokeStyle = 'rgba(255,200,120,0.55)'; ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, 22 - k * 5, k * 2.1, k * 2.1 + 1.15); ctx.stroke(); }
      ctx.restore();
    }
    // fuselage
    UI.rrect(ctx, ax - 62, ay - 12, 126, 26, 12); ctx.fillStyle = livBody; ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.92)'; ctx.fillRect(ax - 54, ay + 1, 114, 4);
    // belly tanks
    if (up.tanks) {
      ctx.fillStyle = 'rgba(255,179,71,0.95)'; UI.rrect(ctx, ax - 16, ay + 11, 42, 9, 4.5); ctx.fill();
      ctx.strokeStyle = 'rgba(77,240,207,0.9)'; ctx.lineWidth = 1.3; UI.rrect(ctx, ax - 16, ay + 11, 42, 9, 4.5); ctx.stroke();
    }
    // wing + leading edge boots
    ctx.beginPath(); ctx.moveTo(ax - 28, ay + 2); ctx.lineTo(ax + 30, ay - 2); ctx.lineTo(ax + 42, ay + 8); ctx.lineTo(ax - 36, ay + 10); ctx.closePath();
    ctx.fillStyle = livBody; ctx.fill();
    ctx.strokeStyle = up.deice ? C.teal : 'rgba(120,130,155,0.8)'; ctx.lineWidth = up.deice ? 2.6 : 1.2; ctx.beginPath(); ctx.moveTo(ax - 36, ay + 10); ctx.lineTo(ax + 42, ay + 8); ctx.stroke();
    // tail fin + stabiliser
    ctx.beginPath(); ctx.moveTo(ax + 46, ay - 8); ctx.lineTo(ax + 60, ay - 36); ctx.lineTo(ax + 72, ay - 36); ctx.lineTo(ax + 68, ay - 8); ctx.closePath(); ctx.fillStyle = 'rgba(20,150,160,0.95)'; ctx.fill();
    ctx.fillStyle = 'rgba(255,179,71,0.9)'; ctx.fillRect(ax + 57, ay - 20, 14, 4);
    ctx.beginPath(); ctx.moveTo(ax + 52, ay - 2); ctx.lineTo(ax + 88, ay - 8); ctx.lineTo(ax + 88, ay - 2); ctx.lineTo(ax + 54, ay + 4); ctx.closePath(); ctx.fillStyle = 'rgba(220,218,208,0.9)'; ctx.fill();
    // nacelle
    UI.rrect(ctx, ax - 36, ay - 2, 46, 14, 6); ctx.fillStyle = up.engine ? 'rgba(255,190,96,0.96)' : 'rgba(205,208,216,0.88)'; ctx.fill();
    ctx.strokeStyle = up.engine ? C.teal : 'rgba(110,120,145,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    // main gear + wheels
    [[-8, false], [24, false]].forEach(g => {
      const gx = ax + g[0]; ctx.strokeStyle = 'rgba(140,150,170,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, ay + 9); ctx.lineTo(gx, ay + 27); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, ay + 29, up.gear ? 8.5 : 6.5, 0, 6.2832); ctx.fillStyle = up.gear ? 'rgba(30,36,54,0.98)' : 'rgba(46,52,70,0.95)'; ctx.fill();
      ctx.strokeStyle = up.gear ? C.teal : 'rgba(120,130,150,0.8)'; ctx.lineWidth = up.gear ? 2.2 : 1.2; ctx.stroke();
    });
    // tailwheel
    ctx.beginPath(); ctx.arc(ax + 58, ay + 20, 3.6, 0, 6.2832); ctx.fillStyle = 'rgba(50,56,74,0.95)'; ctx.fill();
    // landing lamps + beam cone when night lamps are fitted
    ctx.beginPath(); ctx.arc(ax - 61, ay - 2, 3.6, 0, 6.2832); ctx.fillStyle = up.lamps ? C.amberHi : 'rgba(180,186,200,0.75)'; ctx.fill();
    if (up.lamps) {
      const cb = ctx.createLinearGradient(ax - 62, 0, ax - 108, 0); cb.addColorStop(0, 'rgba(255,224,150,0.55)'); cb.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = cb; ctx.beginPath(); ctx.moveTo(ax - 62, ay - 5); ctx.lineTo(ax - 108, ay + 2); ctx.lineTo(ax - 108, ay + 20); ctx.lineTo(ax - 62, ay + 1); ctx.closePath(); ctx.fill();
    }
    // tier details: skis under the wheels, radio mast + antenna arcs, extra tank pods
    [-8, 24].forEach(gx0 => { if (up.gear <= 0) return; const gx = ax + gx0; ctx.strokeStyle = up.gear >= 2 ? C.amberHi : C.amber; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(gx - 8, ay + 38); ctx.lineTo(gx + 10, ay + 35); ctx.stroke(); });
    if (up.tanks >= 2) { ctx.fillStyle = 'rgba(255,179,71,0.85)'; UI.rrect(ctx, ax + 28, ay + 11, 26, 7, 3.5); ctx.fill(); }
    if (up.deice >= 2) { ctx.strokeStyle = 'rgba(180,246,238,0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax - 30, ay + 6); ctx.lineTo(ax + 36, ay + 4); ctx.stroke(); }
    if (up.lamps > 0) {
      ctx.strokeStyle = 'rgba(200,210,230,0.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax + 18, ay - 12); ctx.lineTo(ax + 18, ay - 12 - 10 - up.lamps * 3); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax + 18, ay - 12 - 10 - up.lamps * 3, 2.6, 0, 6.2832); ctx.fillStyle = up.lamps >= 3 ? C.teal : C.amberHi; ctx.fill();
      for (let k = 0; k < up.lamps; k++) { ctx.strokeStyle = 'rgba(255,179,71,' + (0.5 - k * 0.12) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ax + 18, ay - 12 - 10 - up.lamps * 3, 6 + k * 4, -2.4, -0.7); ctx.stroke(); }
      if (up.lamps >= 2) { const cb2 = ctx.createLinearGradient(ax - 62, 0, ax - 122, 0); cb2.addColorStop(0, 'rgba(255,224,150,0.4)'); cb2.addColorStop(1, 'rgba(255,224,150,0)'); ctx.fillStyle = cb2; ctx.beginPath(); ctx.moveTo(ax - 62, ay - 8); ctx.lineTo(ax - 122, ay - 4); ctx.lineTo(ax - 122, ay + 24); ctx.lineTo(ax - 62, ay + 1); ctx.closePath(); ctx.fill(); }
    }
    // fitted-part callout ticks
    const ticks = [[up.tanks > 0, ax + 5, ay + 21, 'TANKS'], [up.deice > 0, ax + 3, ay + 2, 'DE-ICE'], [up.engine > 0, ax - 13, ay - 12, 'ENGINE'], [up.gear > 0, ax + 8, ay + 40, 'GEAR'], [up.lamps > 0, ax - 62, ay - 12, 'LAMPS']];
    ticks.forEach(t => { if (!t[0]) return; ctx.beginPath(); ctx.arc(t[1], t[2], 2.4, 0, 6.2832); ctx.fillStyle = C.teal; ctx.fill(); });
    ctx.restore();
    // --- capability bars ---
    const bars = [
      [L('hg.power'), 0.55 + 0.15 * up.engine, C.amber], [L('hg.range'), 0.55 + 0.15 * up.tanks, C.teal],
      [L('hg.ice'), 0.22 + 0.26 * up.deice, C.teal], [L('hg.brake'), 0.5 + 0.166 * up.gear, C.teal], [L('hg.light'), 0.42 + 0.193 * up.lamps, C.amberHi]
    ];
    bars.forEach((b, i) => {
      const yy = sy + 46 + i * 19.5, bx0 = fx + 252, bw = 200;
      UI.text(ctx, b[0], bx0, yy, FONT(700, 9.5), C.teal, 'left');
      UI.text(ctx, Math.round(b[1] * 100) + '%', bx0 + bw, yy, FONT(700, 10.5), b[1] >= 0.99 ? C.amberHi : C.cream, 'right');
      UI.bar(ctx, bx0, yy + 4, bw, 6, b[1], b[2]);
    });
    // livery picker: six swatches (free / credits / feat unlocks), selected one outlined in teal
    UI.panel(ctx, 132, 548, 520, 52, { r: 9, stroke: 'rgba(255,179,71,0.3)', top: 'rgba(13,20,52,0.85)', bot: 'rgba(8,12,34,0.9)' });
    UI.text(ctx, L('hg.livery'), 142, 565, FONT(700, 9.5), C.teal, 'left');
    UI.text(ctx, AP.D(AP.Mission.liveryById(p.livery).name), 142, 585, FONT(700, 11), C.amberHi, 'left');
    (D.LIVERIES || []).forEach((lv, li) => {
      const lx = 250 + li * 66, ly = 556, lw = 60, lh = 36, unl = AP.Mission.liveryUnlocked(p, lv), sel = p.livery === lv.id, hov = UI.hx >= lx && UI.hx <= lx + lw && UI.hy >= ly && UI.hy <= ly + lh, sw = lv.swatch, u = lv.unlock || {};
      UI.hot.push({ id: 'livery:' + lv.id, x: lx, y: ly, w: lw, h: lh });
      const sr = Math.round(sw[0] * 255), sg = Math.round(sw[1] * 255), sb = Math.round(sw[2] * 255);
      UI.rrect(ctx, lx, ly, lw, lh, 6); ctx.fillStyle = 'rgb(' + Math.round(sr * 0.26 + 8) + ',' + Math.round(sg * 0.26 + 10) + ',' + Math.round(sb * 0.26 + 22) + ')'; ctx.fill();
      ctx.fillStyle = 'rgb(' + sr + ',' + sg + ',' + sb + ')'; UI.rrect(ctx, lx + 5, ly + 5, lw - 10, 5, 2.5); ctx.fill();
      ctx.strokeStyle = sel ? C.teal : hov ? C.amberHi : 'rgba(255,255,255,0.18)'; ctx.lineWidth = sel ? 2 : 1; UI.rrect(ctx, lx, ly, lw, lh, 6); ctx.stroke();
      UI.text(ctx, UI.ellipsis(ctx, AP.D(lv.name), lw - 6, FONT(700, 7.4)), lx + lw / 2, ly + 21, FONT(700, 7.4), sel ? C.teal : 'rgba(235,240,250,0.88)', 'center');
      UI.text(ctx, sel ? '✓' : unl ? 'EQ' : (u.cost ? U.comma(u.cost) : 'LOCK'), lx + lw / 2, ly + 31.5, FONT(700, 7.2), sel ? C.teal : unl ? C.dim : (u.cost ? C.amberHi : C.red), 'center');
    });
    UI.button(ctx, 'back', 132, 606, 330, 44, L('hg.back'), { fs: 14 });
  };

  // ---------------- LOGBOOK & FEATS ----------------
  S.drawFeats = function (ctx, g) {
    const p = g.profile, rk = AP.Mission.rankIndex(p.stats.pay), cur = D.RANKS[rk], next = D.RANKS[rk + 1];
    ctx.fillStyle = 'rgba(4,7,20,0.74)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 120, 44, 1040, 632, { r: 16, tick: true, lw: 1.5 });
    UI.text(ctx, L('ft.title'), 156, 94, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('ft.unlocked', { n: p.feats.length, t: D.FEATS.length }), 1132, 92, FONT(700, 14), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(142, 108, 996, 1);
    // left: rank card
    UI.panel(ctx, 142, 122, 372, 468, { r: 12 });
    UI.text(ctx, L('ft.rank'), 164, 150, FONT(700, 11.5), C.teal, 'left');
    UI.text(ctx, AP.D(cur.name), 164, 196, FONT(700, 34), C.amberHi, 'left');
    UI.emblem(ctx, 438, 176, 37);
    const prog = next ? U.sat((p.stats.pay - cur.xp) / (next.xp - cur.xp)) : 1;
    UI.text(ctx, L('ft.progress'), 164, 240, FONT(700, 11), C.teal, 'left');
    UI.bar(ctx, 164, 248, 328, 12, prog, C.teal);
    UI.text(ctx, next ? U.comma(p.stats.pay) + ' / ' + U.comma(next.xp) + ' c   ·   ' + L('ft.nextRank', { r: AP.D(next.name) }) : L('ft.max'), 164, 280, FONT(700, 12.5), C.cream, 'left');
    ctx.fillStyle = 'rgba(255,179,71,0.2)'; ctx.fillRect(164, 294, 328, 1);
    const rows = [
      [L('st.flights'), String(p.stats.flights)], [L('st.landings'), String(p.stats.landings)], [L('st.pay'), U.comma(p.stats.pay) + ' c'],
      [L('st.best'), p.stats.bestGrade || '—'], [L('hg.credits'), U.comma(p.money) + ' c'], [L('hg.owned'), String(D.UPGRADES.filter(u => AP.Mission.upTier(p, u.id) > 0).length) + ' / ' + D.UPGRADES.length]
    ];
    rows.forEach((r, i) => {
      const yy = 326 + i * 38;
      UI.text(ctx, r[0], 164, yy, FONT(700, 12.5), C.dim, 'left'); UI.text(ctx, r[1], 492, yy + 1, FONT(700, 17), C.cream, 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(164, yy + 10, 328, 1);
    });
    // routes completed progress (X / total contracts)
    const doneIds = p.done || [], doneN = D.CONTRACTS.filter(c => doneIds.indexOf(c.id) >= 0).length, totC = D.CONTRACTS.length;
    UI.text(ctx, L('ft.routes'), 164, 550, FONT(700, 11), C.teal, 'left'); UI.text(ctx, doneN + ' / ' + totC, 492, 551, FONT(700, 13), doneN >= totC ? C.amberHi : C.cream, 'right');
    UI.bar(ctx, 164, 558, 328, 8, totC ? doneN / totC : 0, C.amber);
    // right: feat grid (2 columns x 10 compact rows) with per-feat progress bars
    UI.text(ctx, L('ft.list'), 538, 146, FONT(700, 11.5), C.teal, 'left');
    const cw = 306, ch = 42, gx = 8, gy = 3, x0 = 538, y0 = 150;
    const stormTot = D.CONTRACTS.filter(c => c.type === 'storm').length;
    D.FEATS.forEach((f, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = x0 + col * (cw + gx), y = y0 + row * (ch + gy), un = p.feats.indexOf(f.id) >= 0;
      UI.rrect(ctx, x, y, cw, ch, 8); ctx.fillStyle = un ? 'rgba(16,58,70,0.82)' : 'rgba(10,15,40,0.72)'; ctx.fill();
      ctx.strokeStyle = un ? C.teal : 'rgba(255,255,255,0.09)'; ctx.lineWidth = un ? 1.4 : 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 15, y + 20, 8.5, 0, 6.2832); ctx.fillStyle = un ? C.teal : 'rgba(120,130,160,0.25)'; ctx.fill();
      UI.text(ctx, un ? '✓' : '·', x + 15, y + 23.5, FONT(700, 10.5), un ? '#062028' : 'rgba(220,226,240,0.5)', 'center');
      // progress + counter
      let prg = un ? 1 : 0, lbl = un ? '✓' : '0/1';
      const sid = f.id;
      if (sid === 'first_light') { prg = un ? 1 : (p.stats.flights > 0 ? 0.5 : 0); lbl = un ? '✓' : '0/1'; }
      else if (sid === 'greased') { prg = un ? 1 : ((p.stats.bestGrade === 'A' || p.stats.bestGrade === 'A+') ? 1 : 0); lbl = un ? '✓' : 'A'; }
      else if (sid === 'storm_rider') { const n = D.CONTRACTS.filter(c => c.type === 'storm' && doneIds.indexOf(c.id) >= 0).length; prg = un ? 1 : (stormTot ? n / stormTot : 0); lbl = un ? '✓' : n + '/' + stormTot; }
      else if (sid === 'night_owl') { prg = un ? 1 : Math.min(1, (p.stats.landings || 0) / 5); lbl = un ? '✓' : (p.stats.landings || 0) + '/5'; }
      else if (sid === 'centurion') { prg = un ? 1 : Math.min(1, (p.stats.pay || 0) / 5000); lbl = un ? '✓' : Math.round(p.stats.pay || 0) + '/5000'; }
      else if (sid === 'coast_legend' || sid === 'letters_all') { prg = un ? 1 : (totC ? doneN / totC : 0); lbl = un ? '✓' : doneN + '/' + totC; }
      else if (sid === 'school_grad') { const n = (p.lessons || []).length; prg = un ? 1 : n / D.LESSONS.length; lbl = un ? '✓' : n + '/' + D.LESSONS.length; }
      else if (sid === 'upgrade_owner') { const n = D.UPGRADES.filter(u0 => AP.Mission.upTier(p, u0.id) > 0).length; prg = un ? 1 : n / D.UPGRADES.length; lbl = un ? '✓' : n + '/' + D.UPGRADES.length; }
      else if (sid === 'tier_master') { const m = Math.max.apply(null, D.UPGRADES.map(u0 => AP.Mission.upTier(p, u0.id))); prg = un ? 1 : m / (D.MAX_TIER || 3); lbl = un ? '✓' : 'T' + m + '/3'; }
      UI.text(ctx, UI.ellipsis(ctx, AP.D(f.name), cw - 100, FONT(700, 12)), x + 28, y + 16, FONT(700, 12), un ? C.amberHi : 'rgba(247,239,226,0.6)', 'left');
      UI.text(ctx, lbl, x + cw - 10, y + 16, FONT(700, 9.5, 'm'), un ? C.teal : prg > 0 ? C.amberHi : C.dim, 'right');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(f.desc), cw - 40, FONT(600, 8.9, 'b')), x + 28, y + 28, FONT(600, 8.9, 'b'), un ? 'rgba(236,240,250,0.86)' : 'rgba(180,190,215,0.55)', 'left');
      UI.bar(ctx, x + 28, y + 34.5, cw - 40, 4.5, prg, un ? C.teal : prg > 0 ? C.amber : 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0.08)');
    });
    UI.button(ctx, 'back', 142, 606, 250, 44, L('ft.back'), { fs: 13 });
    UI.button(ctx, 'letters', 402, 606, 210, 44, L('lettersBtn') + ' (' + p.done.length + '/' + D.CONTRACTS.length + ')', { fs: 12 });
  };

  // ---------------- FLIGHT SCHOOL (F key / title button): lesson list with saved pass stamps ----------------
  S.drawSchool = function (ctx, g) {
    const p = g.profile, t = g.time, sel = U.clamp(p.schoolSel || 0, 0, D.LESSONS.length - 1), doneN = D.LESSONS.filter(l => p.lessons.indexOf(l.id) >= 0).length;
    ctx.fillStyle = 'rgba(4,7,20,0.78)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 150, 40, 980, 640, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 184, 82, 17);
    UI.text(ctx, L('ls.title'), 210, 90, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('ls.sub', { n: doneN, t: D.LESSONS.length }), 1096, 86, FONT(700, 13), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(172, 108, 936, 1);
    D.LESSONS.forEach((l, i) => {
      const y = 124 + i * 92, passed = p.lessons.indexOf(l.id) >= 0, isSel = i === sel, hov = (g.mouse && g.mouse.y >= y && g.mouse.y <= y + 82 && g.mouse.x >= 172 && g.mouse.x <= 1108);
      UI.hot.push({ id: 'lessonsel:' + i, x: 172, y, w: 760, h: 82 });
      UI.panel(ctx, 172, y, 760, 82, { r: 10, stroke: isSel ? C.teal : passed ? 'rgba(77,240,207,0.35)' : hov ? 'rgba(255,179,71,0.5)' : 'rgba(255,179,71,0.22)', top: isSel ? 'rgba(16,52,62,0.9)' : 'rgba(13,20,52,0.82)', bot: 'rgba(8,12,34,0.9)' });
      if (isSel) { ctx.fillStyle = C.teal; ctx.fillRect(172, y + 8, 3, 66); }
      // lesson index medallion
      ctx.beginPath(); ctx.arc(202, y + 40, 19, 0, 6.2832); ctx.fillStyle = passed ? C.teal : 'rgba(70,44,14,0.75)'; ctx.fill();
      ctx.strokeStyle = passed ? C.teal : C.amber; ctx.lineWidth = 1.5; ctx.stroke();
      UI.text(ctx, passed ? '✓' : String(i + 1), 202, y + 46, FONT(700, 18), passed ? '#062028' : C.amberHi, 'center');
      UI.text(ctx, AP.D(l.name), 234, y + 28, FONT(700, 17), C.cream, 'left');
      UI.wrap(ctx, AP.D(l.desc), 234, y + 44, 480, FONT(600, 11.4, 'b'), 'rgba(205,216,238,0.86)', 14, 2);
      // step checklist preview
      UI.text(ctx, l.steps.length + ' ' + L('ls.steps'), 732, y + 28, FONT(700, 10), C.teal, 'right');
      UI.text(ctx, '+' + l.reward + ' c', 732, y + 47, FONT(700, 14), C.amberHi, 'right');
      UI.button(ctx, 'lesson:' + l.id, 780, y + 20, 136, 42, passed ? L('ls.again') : L('ls.start'), { fs: 13, kind: isSel ? 'primary' : 'ghost' });
    });
    // right column: selected lesson detail card
    const dx = 952, dy = 124, dw = 160;
    UI.panel(ctx, dx, dy, dw, 402, { r: 11 });
    const l = D.LESSONS[sel], passed = p.lessons.indexOf(l.id) >= 0;
    UI.text(ctx, l.name.en ? AP.D(l.name) : '', dx + 14, dy + 28, FONT(700, 13), C.amber, 'left');
    UI.text(ctx, L('ls.checklist'), dx + 14, dy + 62, FONT(700, 10), C.teal, 'left');
    l.steps.forEach((st, k) => UI.wrap(ctx, '□ ' + L(st.key), dx + 14, dy + 80 + k * 42, dw - 28, FONT(600, 10.2, 'b'), 'rgba(225,232,246,0.86)', 12.5, 2));
    UI.text(ctx, L('ls.reward'), dx + 14, dy + 236, FONT(700, 10), C.teal, 'left');
    UI.text(ctx, '+' + l.reward + ' c', dx + dw - 14, dy + 238, FONT(700, 17), C.amberHi, 'right');
    UI.text(ctx, passed ? '★ ' + L('ls.passed') : L('ls.notYet'), dx + 14, dy + 268, FONT(700, 11), passed ? C.teal : C.dim, 'left');
    UI.text(ctx, L('ls.hint'), dx + 14, dy + 300, FONT(700, 10), C.amber, 'left');
    UI.wrap(ctx, L('ls.instr'), dx + 14, dy + 316, dw - 28, FONT(600, 10, 'b'), 'rgba(190,202,228,0.82)', 12.5, 5);
    if (passed) {
      // pass stamp
      ctx.save(); ctx.translate(dx + dw / 2, dy + 440); ctx.rotate(-0.09); ctx.globalAlpha = 0.92;
      UI.rrect(ctx, -62, -20, 124, 40, 7); ctx.fillStyle = 'rgba(16,70,74,0.8)'; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 2.2; ctx.stroke();
      UI.rrect(ctx, -57, -15, 114, 30, 5); ctx.lineWidth = 1; ctx.stroke();
      UI.text(ctx, '★ ' + L('ls.passed') + ' ★', 0, -1, FONT(700, 12), C.teal, 'center'); ctx.restore();
    }
    UI.button(ctx, 'back', 172, 604, 300, 44, L('ls.back'), { fs: 13.5 });
    UI.button(ctx, 'free', 486, 604, 230, 44, L('freeBtn'), { fs: 13 });
    UI.text(ctx, L('ls.keys'), 732, 631, FONT(600, 11), C.dim, 'left');
  };

  // ---------------- LETTERS ALBUM: collected letters from delivered contracts ----------------
  S.drawLetters = function (ctx, g) {
    const p = g.profile, doneIds = p.done || [], got = D.CONTRACTS.filter(c => doneIds.indexOf(c.id) >= 0).length, t = g.time;
    ctx.fillStyle = 'rgba(4,7,20,0.78)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 56, 26, 1168, 668, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 88, 62, 17);
    UI.text(ctx, L('lt.title'), 114, 70, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('lt.sub', { n: got, t: D.CONTRACTS.length }), 1196, 66, FONT(700, 12.5), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(78, 88, 1124, 1);
    const cw = 270, ch = 124, gx = 12, gy = 11, x0 = 80, y0 = 102;
    D.CONTRACTS.forEach((c, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = x0 + col * (cw + gx), y = y0 + row * (ch + gy), lt = D.LETTERS[i], has = doneIds.indexOf(c.id) >= 0;
      UI.rrect(ctx, x, y, cw, ch, 10); ctx.fillStyle = has ? 'rgba(20,26,52,0.94)' : 'rgba(10,14,34,0.78)'; ctx.fill();
      ctx.strokeStyle = has ? 'rgba(255,179,71,0.45)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = has ? 1.4 : 1; ctx.stroke();
      // wax seal emblem
      ctx.beginPath(); ctx.arc(x + 22, y + 22, 11, 0, 6.2832); ctx.fillStyle = has ? '#b3261e' : 'rgba(80,84,104,0.5)'; ctx.fill();
      ctx.strokeStyle = has ? 'rgba(255,200,180,0.55)' : 'rgba(160,170,195,0.3)'; ctx.lineWidth = 1.3; ctx.stroke();
      UI.text(ctx, has ? '✉' : '?', x + 22, y + 26.5, FONT(700, 11.5), has ? '#ffe6dc' : 'rgba(200,206,224,0.5)', 'center');
      if (has) {
        UI.text(ctx, UI.ellipsis(ctx, AP.D(lt.title), cw - 60, FONT(700, 12)), x + 40, y + 20, FONT(700, 12), C.amberHi, 'left');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(lt.from) + ' → ' + AP.D(lt.to), cw - 24, FONT(600, 8.6)), x + 12, y + 40, FONT(600, 8.6), C.teal, 'left');
        UI.wrap(ctx, AP.D(lt.story), x + 12, y + 54, cw - 24, FONT(600, 9.2, 'b'), 'rgba(220,228,244,0.86)', 11, 3);
        UI.wrap(ctx, AP.D(lt.thanks), x + 12, y + 88, cw - 24, FONT(600, 9, 'b'), 'rgba(255,214,160,0.86)', 10.8, 3);
      } else {
        UI.text(ctx, L('lt.locked'), x + 40, y + 14, FONT(700, 12), 'rgba(200,208,230,0.55)', 'left');
        UI.text(ctx, String(i + 1).padStart(2, '0') + ' · ' + L('type.' + c.type), x + 40, y + 31, FONT(700, 8.8), 'rgba(77,240,207,0.5)', 'left');
        UI.wrap(ctx, L('lt.lockedHint', { name: AP.D(c.name) }), x + 12, y + 54, cw - 24, FONT(600, 9.4, 'b'), 'rgba(170,182,208,0.62)', 12, 3);
      }
    });
    UI.button(ctx, 'back', 80, 634, 260, 42, L('lt.back'), { fs: 13 });
  };

  // ---------------- CAMPAIGN MAP (title button / M key) ----------------
  // Archipelago chart rendered from the live heightfield (cached), with 12 contract nodes, route curves,
  // stars for cleared routes, lock states, storm cells, and an aurora forecast / risk-reward brief per node.
  function campaignForecast(c, i) {
    if (c.storm) return { lvl: 5, key: 'fc.storm', col: C.red };
    if (c.surgeLock) return { lvl: 5, key: 'fc.surge', col: '#b79cff' };
    if (c.dawn) return { lvl: 3, key: 'fc.dawn', col: C.amberHi };
    const k = i % 3;
    return k === 0 ? { lvl: 4, key: 'fc.strong', col: C.teal } : k === 1 ? { lvl: 3, key: 'fc.good', col: C.teal } : { lvl: 2, key: 'fc.calm', col: C.dim };
  }
  S.drawCampaign = function (ctx, g) {
    const p = g.profile, sel = U.clamp(p.selected, 0, D.CONTRACTS.length - 1), c = D.CONTRACTS[sel], t = g.time, n = D.CONTRACTS.length;
    const doneIds = p.done || [], doneN = D.CONTRACTS.filter(x => doneIds.indexOf(x.id) >= 0).length;
    ctx.fillStyle = 'rgba(4,7,20,0.78)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 56, 26, 1168, 668, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 86, 62, 17);
    UI.text(ctx, L('cm.title'), 112, 70, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('cm.sub', { n: doneN, t: n }), 1196, 66, FONT(700, 12.5), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(76, 88, 1128, 1);
    const mx = 76, my = 102, mw = 820, mh = 494;
    UI.rrect(ctx, mx, my, mw, mh, 12); ctx.fillStyle = 'rgba(6,14,34,0.94)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
    // --- cached heightfield chart raster (once per page) ---
    if (!S._campMap) {
      const cv = document.createElement('canvas'); cv.width = 164; cv.height = 98; const cc = cv.getContext('2d'), img = cc.createImageData(164, 98), dd = img.data;
      for (let py = 0; py < 98; py++) for (let px = 0; px < 164; px++) {
        const wxw = -3700 + (px / 163) * 8700, wzw = -3900 + (py / 97) * 8600, h = AP.Terrain.heightAt(wxw, wzw), o = (py * 164 + px) * 4;
        let r, gg, b;
        if (h <= 0.2) { const d = U.sat(-h / 14); r = 10 + d * 6; gg = 24 + d * 14; b = 52 + d * 22; }
        else if (h < 30) { const k = h / 30; r = 14 + k * 12; gg = 44 + k * 14; b = 40 + k * 10; }
        else if (h < 78) { const k = (h - 30) / 48; r = 26 + k * 40; gg = 58 + k * 34; b = 50 + k * 36; }
        else { const k = U.sat((h - 78) / 50); r = 66 + k * 70; gg = 92 + k * 58; b = 86 + k * 86; }
        dd[o] = r; dd[o + 1] = gg; dd[o + 2] = b; dd[o + 3] = 255;
      }
      cc.putImageData(img, 0, 0); S._campMap = cv;
    }
    ctx.save(); UI.rrect(ctx, mx + 1, my + 1, mw - 2, mh - 2, 11); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.drawImage(S._campMap, mx, my, mw, mh);
    const wx = x => mx + (x + 3700) / 8700 * mw, wz = z => my + (z + 3900) / 8600 * mh;
    // graticule + compass
    ctx.strokeStyle = 'rgba(160,200,255,0.08)'; ctx.lineWidth = 1;
    for (let k = 1; k < 8; k++) { ctx.beginPath(); ctx.moveTo(mx + mw * k / 8, my); ctx.lineTo(mx + mw * k / 8, my + mh); ctx.stroke(); }
    for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(mx, my + mh * k / 5); ctx.lineTo(mx + mw, my + mh * k / 5); ctx.stroke(); }
    UI.text(ctx, 'N', mx + 22, my + 26, FONT(700, 15), C.amberHi, 'center');
    ctx.beginPath(); ctx.moveTo(mx + 22, my + 32); ctx.lineTo(mx + 16, my + 44); ctx.lineTo(mx + 28, my + 44); ctx.closePath(); ctx.fillStyle = C.amber; ctx.fill();
    // --- weather forecast layer: moving cold/warm fronts + wind flow arrows for the selected flight day ---
    const fcMapDate = (g.daily && g.daily.date) || AP.Mission.todayStr(), fcMap = AP.Mission.forecastFor ? AP.Mission.forecastFor(fcMapDate, sel) : [], selDayM = p.flightDay || 0;
    if (g.mapForecast !== false && fcMap.length) {
      for (let di = 0; di < 2; di++) {
        const fd = fcMap[(selDayM + di) % 3], f0 = fd.front, baseX = ((-3400 + (f0.x + t * f0.speed * 55)) % 7400 + 7400) % 7400 - 3700, colF = di === 0 ? '150,215,255' : '255,166,120';
        ctx.save(); ctx.strokeStyle = 'rgba(' + colF + ',' + (di === 0 ? 0.85 : 0.45) + ')'; ctx.lineWidth = di === 0 ? 3 : 2; ctx.setLineDash(di === 0 ? [] : [6, 5]);
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) { const wzf = -3300 + k * 275, wxf = baseX + Math.sin(k * 0.55 + t * 0.7 + di) * 260 + wzf * f0.tilt * 0.28, px2 = wx(wxf), pz2 = wz(wzf); if (k === 0) ctx.moveTo(px2, pz2); else ctx.lineTo(px2, pz2); }
        ctx.stroke(); ctx.setLineDash([]);
        for (let k = 2; k <= 22; k += 4) {
          const wzf = -3300 + k * 275, wxf = baseX + Math.sin(k * 0.55 + t * 0.7 + di) * 260 + wzf * f0.tilt * 0.28, px2 = wx(wxf), pz2 = wz(wzf);
          ctx.beginPath(); ctx.arc(px2, pz2, 5, 0, Math.PI, true); ctx.strokeStyle = 'rgba(' + colF + ',0.9)'; ctx.lineWidth = 2; ctx.stroke();
          if (di === 0) { const rp = (t * 0.8 + k * 0.17) % 1; ctx.beginPath(); ctx.moveTo(px2 - 12, pz2 + 8 + rp * 12); ctx.lineTo(px2 - 17, pz2 + 16 + rp * 12); ctx.strokeStyle = 'rgba(160,220,255,' + (0.55 * (1 - rp)).toFixed(2) + ')'; ctx.lineWidth = 1.3; ctx.stroke(); }
        }
        ctx.restore();
        const lx = wx(baseX), lz = wz(-3300) - 8;
        UI.text(ctx, (di === 0 ? L('cm.frontCold') : L('cm.frontWarm')) + ' · ' + L(['fc.d0', 'fc.d1', 'fc.d2'][(selDayM + di) % 3]), U.clamp(lx, mx + 70, mx + mw - 70), U.clamp(lz, my + 16, my + mh - 70), FONT(700, 9), 'rgba(' + colF + ',0.96)', 'center');
      }
      const fdW = fcMap[selDayM], towardW = U.rad(fdW.dir + 180);
      for (let k = 0; k < 6; k++) {
        const wxp = -2800 + k * 1100, wzp = -1900 + (k % 2) * 3000, px2 = wx(wxp), pz2 = wz(wzp), dx = Math.sin(towardW) * 22, dz = -Math.cos(towardW) * 22;
        ctx.strokeStyle = 'rgba(200,235,255,0.48)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(px2, pz2); ctx.lineTo(px2 + dx, pz2 + dz); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px2 + dx, pz2 + dz); ctx.lineTo(px2 + dx - Math.sin(towardW) * 7 - Math.cos(towardW) * 4, pz2 + dz + Math.cos(towardW) * 7 - Math.sin(towardW) * 4); ctx.lineTo(px2 + dx - Math.sin(towardW) * 7 + Math.cos(towardW) * 4, pz2 + dz + Math.cos(towardW) * 7 + Math.sin(towardW) * 4); ctx.closePath(); ctx.fillStyle = 'rgba(200,235,255,0.48)'; ctx.fill();
      }
    }
    // storm cells (dashed amber/red rings)
    D.CONTRACTS.forEach(cc0 => { if (!cc0.storm) return; const sx = wx(cc0.storm.x), sz = wz(cc0.storm.z), sr = cc0.storm.r / 8700 * mw * 1.05; ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,110,90,0.42)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sz, sr, 0, 6.2832); ctx.stroke(); ctx.restore(); });
    // route curves + nodes
    const nodes = [];
    D.CONTRACTS.forEach((ci, i) => {
      const r = AP.Mission.buildRoute(ci, i), ok = AP.Mission.unlocked(p, i), dn = doneIds.indexOf(ci.id) >= 0, isSel = i === sel;
      ctx.strokeStyle = isSel ? 'rgba(255,205,120,0.95)' : dn ? 'rgba(77,240,207,0.5)' : ok ? 'rgba(255,179,71,0.34)' : 'rgba(160,170,200,0.16)';
      ctx.lineWidth = isSel ? 2.4 : 1.3; ctx.beginPath();
      for (let k = 0; k <= 24; k++) { const q = r.curve(k / 24), px2 = wx(q.x), pz2 = wz(q.z); if (k === 0) ctx.moveTo(px2, pz2); else ctx.lineTo(px2, pz2); }
      ctx.stroke();
      const qn = r.curve(0.55); nodes.push({ i, x: wx(qn.x), y: wz(qn.z), ok, dn, isSel, ci });
    });
    // airports
    D.AIRPORTS.forEach(ap => {
      const ax = wx(ap.x), az = wz(ap.z);
      ctx.save(); ctx.translate(ax, az); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(8,14,32,0.9)'; ctx.fillRect(-3.4, -3.4, 6.8, 6.8); ctx.strokeStyle = C.cream; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
      const trAp = AP.Mission.townRepTier ? AP.Mission.townRepTier(g, ap.id) : { index: 0 };
      UI.text(ctx, AP.D(ap.name) + (trAp.index > 0 ? ' ' + '★'.repeat(Math.min(3, trAp.index)) : ''), ax + 8, az + 3.5, FONT(700, 8.8), 'rgba(235,240,250,0.72)', 'left');
    });
    // nodes (drawn above routes/labels)
    nodes.forEach(nd => {
      UI.hot.push({ id: 'node:' + nd.i, x: nd.x - 16, y: nd.y - 16, w: 32, h: 32 });
      if (nd.isSel) { const pr = 18 + 2.2 * Math.sin(t * 4.2); ctx.beginPath(); ctx.arc(nd.x, nd.y, pr, 0, 6.2832); ctx.strokeStyle = 'rgba(255,200,110,0.85)'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(nd.x, nd.y, 11, 0, 6.2832);
      ctx.fillStyle = nd.dn ? 'rgba(16,96,96,0.95)' : nd.ok ? 'rgba(38,28,10,0.95)' : 'rgba(14,18,34,0.95)'; ctx.fill();
      ctx.strokeStyle = nd.dn ? C.teal : nd.ok ? C.amber : 'rgba(150,160,190,0.55)'; ctx.lineWidth = nd.ok ? 2.2 : 1.4; ctx.stroke();
      if (nd.dn) UI.text(ctx, '★', nd.x, nd.y + 4.5, FONT(700, 13), '#ffe6a8', 'center');
      else if (nd.ok) UI.text(ctx, String(nd.i + 1), nd.x, nd.y + 4, FONT(700, 11), C.amberHi, 'center');
      else UI.text(ctx, '×', nd.x, nd.y + 4.5, FONT(700, 12), 'rgba(160,170,195,0.7)', 'center');
    });
    ctx.restore();
    UI.button(ctx, 'map:forecast', mx + mw - 146, my + 8, 136, 22, L('cm.forecastLayer') + ': ' + (g.mapForecast !== false ? L('cm.on') : L('cm.off')), { fs: 8.6, r: 5 });
    if (AP.Mission.forecastFor) {
      const fcm = AP.Mission.forecastFor((g.daily && g.daily.date) || AP.Mission.todayStr(), sel), sdm = p.flightDay || 0;
      for (let di = 0; di < 3; di++) {
        const fd = fcm[di], bx = mx + mw - 146 + di * 45, by = my + 34, act = di === sdm;
        UI.hot.push({ id: 'day:' + di, x: bx, y: by, w: 42, h: 20 });
        UI.rrect(ctx, bx, by, 42, 20, 5); ctx.fillStyle = act ? 'rgba(22,86,96,0.88)' : fd.bonus ? 'rgba(74,48,12,0.74)' : 'rgba(10,16,40,0.78)'; ctx.fill(); ctx.strokeStyle = act ? C.teal : fd.bonus ? C.amberHi : 'rgba(255,255,255,0.12)'; ctx.lineWidth = act ? 1.4 : 1; ctx.stroke();
        UI.text(ctx, L(['fc.d0', 'fc.d1', 'fc.d2'][di]).slice(0, 3), bx + 21, by + 13.5, FONT(700, 7.4), act ? C.cream : fd.bonus ? C.amberHi : C.dim, 'center');
      }
    }
    // --- harbour town reputation cards: six harbour towns with tier stars, rep bars, pay bonus and maintenance discount ---
    if (AP.Mission.townRepTier) {
      const cw = 128, cg = 6, cx0 = mx + 10, cy0 = my + mh - 62;
      D.AIRPORTS.forEach((ap, ai) => {
        const tr = AP.Mission.townRepTier(g, ap.id), isSelTown = ap.id === c.to, fx = cx0 + ai * (cw + cg);
        UI.rrect(ctx, fx, cy0, cw, 52, 8); ctx.fillStyle = 'rgba(6,12,30,0.88)'; ctx.fill(); ctx.strokeStyle = isSelTown ? C.amberHi : tr.index >= 3 ? 'rgba(77,240,207,0.55)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = isSelTown ? 1.7 : 1; ctx.stroke();
        UI.text(ctx, UI.ellipsis(ctx, AP.D(ap.town || ap.name), cw - 52, FONT(700, 9.8)), fx + 8, cy0 + 14, FONT(700, 9.8), isSelTown ? C.amberHi : C.cream, 'left');
        UI.text(ctx, tr.index > 0 ? '★'.repeat(Math.min(3, tr.index)) : '·', fx + cw - 8, cy0 + 14, FONT(700, 8.4), tr.index >= 3 ? C.teal : tr.index > 0 ? C.amberHi : C.dim, 'right');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(tr.def.name), 66, FONT(700, 8.6)), fx + 8, cy0 + 27, FONT(700, 8.6), tr.index >= 2 ? C.teal : tr.index === 1 ? C.amberHi : C.dim, 'left');
        UI.text(ctx, tr.pts + 'p', fx + cw - 8, cy0 + 27, FONT(700, 8.2, 'm'), C.cream, 'right');
        UI.bar(ctx, fx + 8, cy0 + 31, cw - 16, 5, tr.prog, tr.index >= 3 ? C.teal : C.amber);
        UI.text(ctx, tr.def.bonusPct > 0 ? L('rep.bonus', { p: tr.def.bonusPct, d: tr.def.maintDisc }) : L('rep.none'), fx + 8, cy0 + 46, FONT(700, 7.5), tr.def.bonusPct > 0 ? C.teal : C.dim, 'left');
      });
    }
    // --- right-hand brief panel ---
    const ix = 912, iy = 102, iw = 292;
    UI.panel(ctx, ix, iy, iw, 494, { r: 12 });
    const ok = AP.Mission.unlocked(p, sel), dn = doneIds.indexOf(c.id) >= 0;
    UI.text(ctx, L('contractN', { n: String(sel + 1).padStart(2, '0'), t: n }), ix + 18, iy + 28, FONT(700, 11.5), C.amber, 'left');
    UI.chip(ctx, ix + iw - 18 - (dn ? 76 : ok ? 74 : 74), iy + 12, dn ? '★ ' + L('cm.done') : ok ? L('cm.ready') : L('cm.locked'), dn ? C.teal : ok ? C.amberHi : C.red, { fs: 9.6, w: dn ? 76 : 74, fill: dn ? 'rgba(16,70,74,0.6)' : ok ? 'rgba(70,44,14,0.6)' : 'rgba(70,16,26,0.55)' });
    UI.text(ctx, UI.ellipsis(ctx, AP.D(c.name), iw - 36, FONT(700, 20)), ix + 18, iy + 64, FONT(700, 20), C.cream, 'left');
    UI.text(ctx, L('type.' + c.type), ix + 18, iy + 84, FONT(700, 10.5), C.teal, 'left');
    ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(ix + 16, iy + 94, iw - 32, 1);
    const pbRec = p.pb && p.pb[c.id];
    const stats = [[L('pay'), U.comma(c.pay) + ' c'], [L('par'), U.fmtTimeT(c.par)], [L('cm.rival'), U.fmtTimeT(Math.round(AP.Mission.rivalTime(c, sel)))], [L('pb.best'), pbRec ? U.fmtTimeT(Math.round(pbRec.time)) : '—']];
    stats.forEach((st, k) => {
      const yy = iy + 116 + k * 21;
      UI.text(ctx, st[0], ix + 18, yy, FONT(700, 10.2), C.teal, 'left'); UI.text(ctx, st[1], ix + iw - 18, yy + 1, FONT(700, 13.5), k === 2 ? '#c9b6ff' : k === 3 ? C.teal : C.cream, 'right');
    });
    ctx.fillStyle = 'rgba(255,179,71,0.18)'; ctx.fillRect(ix + 16, iy + 194, iw - 32, 1);
    UI.wrap(ctx, AP.D(c.desc), ix + 18, iy + 210, iw - 36, FONT(600, 10.8, 'b'), 'rgba(225,232,246,0.86)', 13.8, 4);
    // aurora forecast block
    const fc = campaignForecast(c, sel), fy0 = iy + 288;
    UI.rrect(ctx, ix + 14, fy0, iw - 28, 88, 9); ctx.fillStyle = 'rgba(8,14,36,0.8)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.stroke();
    UI.text(ctx, L('cm.forecast'), ix + 26, fy0 + 19, FONT(700, 10), C.teal, 'left');
    for (let k = 0; k < 5; k++) { UI.rrect(ctx, ix + 26 + k * 30, fy0 + 28, 24, 7, 3); ctx.fillStyle = k < fc.lvl ? fc.col : 'rgba(255,255,255,0.10)'; ctx.fill(); }
    UI.text(ctx, L(fc.key), ix + 178, fy0 + 36, FONT(700, 9.2), fc.col, 'right');
    UI.wrap(ctx, L(fc.key + 'Hint'), ix + 26, fy0 + 54, iw - 52, FONT(600, 10.2, 'b'), 'rgba(200,212,236,0.8)', 12.5, 2);
    // carried letter brief (wax seal + title + sender → recipient)
    const ltC = D.LETTERS[sel];
    if (ltC) {
      ctx.beginPath(); ctx.arc(ix + 28, iy + 398, 10, 0, 6.2832); ctx.fillStyle = dn ? '#b3261e' : 'rgba(80,84,104,0.55)'; ctx.fill();
      ctx.strokeStyle = dn ? 'rgba(255,205,185,0.55)' : 'rgba(160,170,195,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
      UI.text(ctx, dn ? '✉' : '·', ix + 28, iy + 402, FONT(700, 10), '#ffe8de', 'center');
      UI.text(ctx, L('lt.carried') + ' · ' + UI.ellipsis(ctx, AP.D(ltC.title), 190, FONT(700, 10)), ix + 46, iy + 395, FONT(700, 10), dn ? C.amberHi : C.cream, 'left');
      UI.wrap(ctx, AP.D(ltC.from) + ' → ' + AP.D(ltC.to), ix + 46, iy + 408, iw - 62, FONT(600, 9.4, 'b'), 'rgba(190,202,228,0.82)', 11.5, 2);
    }
    // cleared stamp
    if (dn) UI.text(ctx, '★★★ ' + L('cm.done'), ix + iw / 2, iy + 478, FONT(700, 14), C.teal, 'center');
    else if (!ok) UI.text(ctx, L('cm.locked'), ix + iw / 2, iy + 478, FONT(700, 11.5), C.red, 'center');
    else UI.text(ctx, L('cm.enterHint'), ix + iw / 2, iy + 478, FONT(600, 11.5), C.dim, 'center');
    // --- bottom bar ---
    UI.button(ctx, 'back', 76, 614, 210, 44, L('cm.back'), { fs: 13 });
    UI.button(ctx, 'fly', 298, 614, 232, 44, L('fly'), { kind: 'primary', fs: 14.5, disabled: !ok });
    UI.text(ctx, L('cm.keys'), 550, 641, FONT(600, 11), C.dim, 'left');
    UI.button(ctx, 'letters', 972, 614, 220, 44, L('lettersBtn') + ' (' + doneN + '/' + n + ')', { fs: 12 });
  };

  // ---------------- PILOT LOGBOOK (B key / title button): lifetime stats, grading breakdown, daily contract, records ----------------
  // ---------------- RIVAL LEAGUE STANDINGS (G on title) ----------------
  S.drawLeague = function (ctx, g) {
    const p = g.profile, t = g.time; AP.Mission.ensureSettings(p);
    const rows = AP.Mission.leagueTable(g), rd = AP.Mission.rivalOfDay(g.daily ? g.daily.date : AP.Mission.todayStr()), lg = p.league || { rounds: 0, wins: 0, bestPos: 7, last: null };
    ctx.fillStyle = 'rgba(4,7,20,0.80)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 110, 30, 1060, 660, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 144, 72, 17);
    UI.text(ctx, L('lg.title'), 170, 80, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('lg.sub'), 1136, 76, FONT(700, 12), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(132, 96, 1016, 1);
    // standings table
    const tx = 132, ty = 110, tw = 600;
    UI.panel(ctx, tx, ty, tw, 486, { r: 12 });
    UI.text(ctx, L('lg.pos'), tx + 22, ty + 26, FONT(700, 10), C.teal, 'left');
    UI.text(ctx, L('lg.pilot'), tx + 68, ty + 26, FONT(700, 10), C.teal, 'left');
    UI.text(ctx, L('lg.persona'), tx + 216, ty + 26, FONT(700, 10), C.teal, 'left');
    UI.text(ctx, L('lg.pts'), tx + tw - 24, ty + 26, FONT(700, 10), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(tx + 16, ty + 34, tw - 32, 1);
    rows.forEach((row, i) => {
      const y = ty + 46 + i * 60, h = 52, you = row.you, rkCol = i === 0 ? C.amberHi : i === 1 ? '#d8e3f6' : i === 2 ? '#e8a06a' : C.dim;
      UI.rrect(ctx, tx + 14, y, tw - 28, h, 9); ctx.fillStyle = you ? 'rgba(22,86,96,0.78)' : i % 2 ? 'rgba(12,18,48,0.62)' : 'rgba(16,24,58,0.5)'; ctx.fill();
      ctx.strokeStyle = you ? C.teal : 'rgba(255,255,255,0.08)'; ctx.lineWidth = you ? 1.8 : 1; ctx.stroke();
      UI.text(ctx, String(i + 1).padStart(2, '0'), tx + 28, y + 33, FONT(700, 21), rkCol, 'left');
      const col = row.col || [1, 0.8, 0.4], rgb = Math.round(col[0] * 255) + ',' + Math.round(col[1] * 255) + ',' + Math.round(col[2] * 255);
      ctx.beginPath(); ctx.arc(tx + 82, y + 26, 11, 0, 6.2832); ctx.fillStyle = 'rgba(' + rgb + ',0.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      UI.text(ctx, '✦', tx + 82, y + 30.5, FONT(700, 11), '#1a1030', 'center');
      UI.text(ctx, (you ? L('lg.you') : AP.D(row.name)) + (you ? '  ·  ' + (AP.lang === 'zh' ? '本地邮差' : 'LOCAL POSTMAN') : ''), tx + 102, y + 22, FONT(700, 15.5), you ? C.cream : C.amberHi, 'left');
      const persona = row.you ? (AP.lang === 'zh' ? '本地邮差——你的联赛战绩。' : 'Local postman — your league record.') : AP.D(row.rival.persona);
      UI.text(ctx, UI.ellipsis(ctx, persona, 260, FONT(600, 10.2, 'b')), tx + 102, y + 39, FONT(600, 10.2, 'b'), 'rgba(205,216,238,0.82)', 'left');
      UI.text(ctx, String(row.pts) + ' ' + L('pts'), tx + tw - 24, y + 32, FONT(700, 20), you ? C.teal : C.cream, 'right');
      UI.bar(ctx, tx + 404, y + 39, 118, 5, row.pts / Math.max(10, rows[0].pts || 1), you ? C.teal : 'rgba(' + rgb + ',0.9)');
      if (!row.you && row.id === rd.id) UI.text(ctx, '★ ' + L('lg.rivalChip'), tx + tw - 24, y + 13, FONT(700, 8.2), C.amberHi, 'right');
    });
    // right: rival of the day + season summary + rules
    const rx = 750, rw = 388;
    UI.panel(ctx, rx, 110, rw, 262, { r: 12, stroke: 'rgba(255,179,71,0.55)' });
    UI.text(ctx, '★ ' + L('lg.rivalDay'), rx + 22, 140, FONT(700, 13), C.amber, 'left');
    UI.text(ctx, String(g.daily ? g.daily.date : AP.Mission.todayStr()), rx + rw - 22, 140, FONT(700, 11), C.teal, 'right');
    const rc = rd.col || [0.67, 0.45, 1.0], rrgb = Math.round(rc[0] * 255) + ',' + Math.round(rc[1] * 255) + ',' + Math.round(rc[2] * 255);
    ctx.beginPath(); ctx.arc(rx + 56, 190, 26, 0, 6.2832); ctx.fillStyle = 'rgba(' + rrgb + ',0.95)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 2; ctx.stroke();
    UI.text(ctx, '✦', rx + 56, 199, FONT(700, 24), '#1a1030', 'center');
    UI.text(ctx, AP.D(rd.name), rx + 96, 184, FONT(700, 24), C.cream, 'left');
    UI.text(ctx, UI.ellipsis(ctx, AP.D(rd.persona), 272, FONT(600, 11.2, 'b')), rx + 96, 203, FONT(600, 11.2, 'b'), 'rgba(205,216,238,0.86)', 'left');
    UI.chip(ctx, rx + 96, 212, L('lg.pace', { p: Math.round(rd.pace * 100) }), C.amberHi, { fs: 10, fill: 'rgba(80,48,12,0.55)' });
    UI.wrap(ctx, L('lg.rivalDayHint'), rx + 22, 262, rw - 44, FONT(600, 11, 'b'), 'rgba(205,216,238,0.84)', 14.5, 2);
    UI.text(ctx, L('lg.rounds') + ' ' + (lg.rounds || 0) + '   ·   ' + L('lg.wins') + ' ' + (lg.wins || 0) + '   ·   ' + L('lg.best') + ' P' + (lg.bestPos || 7), rx + 22, 306, FONT(700, 11), C.teal, 'left');
    UI.bar(ctx, rx + 22, 318, rw - 44, 8, Math.min(1, (lg.rounds || 0) / 12), C.teal);
    if (lg.last) UI.text(ctx, L('lg.last') + ': P' + lg.last.pos + ' · +' + lg.last.pts + ' ' + L('pts'), rx + 22, 350, FONT(700, 10.5), C.cream, 'left');
    else if (!lg.rounds) UI.text(ctx, L('lg.empty'), rx + 22, 350, FONT(600, 10.4, 'b'), C.dim, 'left');
    UI.panel(ctx, rx, 384, rw, 212, { r: 12 });
    UI.text(ctx, L('lg.rules'), rx + 22, 414, FONT(700, 13), C.amber, 'left');
    UI.wrap(ctx, L('lg.rulesBody'), rx + 22, 436, rw - 44, FONT(600, 11.4, 'b'), 'rgba(205,216,238,0.86)', 16, 6);
    UI.button(ctx, 'back', 132, 618, 300, 44, L('lg.back'), { fs: 13 });
    UI.text(ctx, L('lg.keys'), 678, 645, FONT(600, 11), C.dim, 'left');
  };

  S.drawLogbook = function (ctx, g) {
    const p = g.profile, t = g.time; AP.Mission.ensureSettings(p); const st = p.stats;
    const rk = AP.Mission.rankIndex(st.pay), cur = D.RANKS[rk], next = D.RANKS[rk + 1], daily = g.daily || AP.Mission.dailyFor(AP.Mission.todayStr()), dc = D.CONTRACTS[daily.idx];
    ctx.fillStyle = 'rgba(4,7,20,0.80)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 110, 30, 1060, 660, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 144, 72, 17);
    UI.text(ctx, L('lb.title'), 170, 80, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('lb.sub'), 1136, 76, FONT(700, 12), C.teal, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(132, 96, 1016, 1);
    // story chapter completion stamps: five circular seals across the logbook header
    if (AP.Mission.chapterDone) {
      const cx0 = 396, step = 72, cyS = 60, rS = 14, curCh = AP.Mission.currentChapterIdx(p);
      D.CHAPTERS.forEach((ch, i) => {
        const cx = cx0 + i * step, doneC = AP.Mission.chapterDone(p, i), curC = !doneC && i === curCh;
        ctx.beginPath(); ctx.arc(cx, cyS, rS, 0, 6.2832); ctx.fillStyle = doneC ? 'rgba(98,60,10,0.92)' : 'rgba(8,13,38,0.74)'; ctx.fill();
        ctx.strokeStyle = doneC ? C.amberHi : curC ? C.teal : 'rgba(160,175,205,0.42)'; ctx.lineWidth = doneC ? 2 : curC ? 1.7 : 1.1; ctx.stroke();
        if (doneC) { ctx.beginPath(); ctx.arc(cx, cyS, rS - 3.6, 0, 6.2832); ctx.strokeStyle = 'rgba(255,214,150,0.55)'; ctx.lineWidth = 1; ctx.stroke(); UI.text(ctx, '★', cx, cyS + 3.6, FONT(700, 11), C.amberHi, 'center'); }
        else UI.text(ctx, String(i + 1), cx, cyS + 3.8, FONT(700, 11), curC ? C.teal : C.dim, 'center');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(ch.short), 66, FONT(700, 6.4)), cx, cyS + 25, FONT(700, 6.4), doneC ? C.amberHi : curC ? C.teal : C.dim, 'center');
      });
      // aurora album summary: rarity medallions with lifetime counts
      const aurC = AP.Mission.auroraCounts ? AP.Mission.auroraCounts(p) : { common: 0, rare: 0, epic: 0, legend: 0, total: 0 };
      UI.text(ctx, L('hud.albumFull'), 748, 56, FONT(700, 7.4), C.amber, 'left');
      ['common', 'rare', 'epic', 'legend'].forEach((rk, ri) => {
        const ax = 748 + (ri % 2) * 98, ay = 61 + Math.floor(ri / 2) * 15, rc = rk === 'legend' ? C.amberHi : rk === 'epic' ? '#c9a8ff' : rk === 'rare' ? C.teal : C.dim;
        UI.rrect(ctx, ax, ay, 92, 13, 4); ctx.fillStyle = 'rgba(10,16,40,0.78)'; ctx.fill(); ctx.strokeStyle = rc; ctx.lineWidth = 0.9; ctx.stroke();
        UI.text(ctx, L('aur.' + rk).slice(0, 5), ax + 5, ay + 9.6, FONT(700, 6.2), rc, 'left');
        UI.text(ctx, '×' + (aurC[rk] || 0), ax + 87, ay + 9.6, FONT(700, 7, 'm'), C.cream, 'right');
      });
    }
    // left: rank + grading breakdown + records
    UI.panel(ctx, 132, 110, 372, 486, { r: 12 });
    UI.text(ctx, L('ft.rank'), 154, 138, FONT(700, 11), C.teal, 'left');
    UI.text(ctx, '✈ ' + (p.planeName || L('name.unnamed')) + ' · ' + (p.planeReg || 'AP-000') + (p.namingDone ? '  ✦' : ''), 154, 160, FONT(700, 9.4), p.namingDone ? C.amberHi : C.teal, 'left');
    UI.text(ctx, AP.D(cur.name), 154, 180, FONT(700, 30), C.amberHi, 'left');
    if ((p.prestige || 0) > 0 || (AP.Mission.canPrestige && AP.Mission.canPrestige(p))) {
      const canPrL = AP.Mission.canPrestige && AP.Mission.canPrestige(p), prNL = p.prestige || 0;
      const prTxtL = canPrL ? '✦ ' + L('pr.ready') : '✦ ' + L('pr.badgeMul', { n: prNL, m: AP.Mission.prestigeMul(p).toFixed(2) });
      const pwL = UI.tw(ctx, prTxtL, FONT(700, 9.4)) + 20, pxL = 492 - pwL;
      UI.rrect(ctx, pxL, 124, pwL, 22, 11); ctx.fillStyle = canPrL ? 'rgba(98,60,10,0.95)' : 'rgba(62,42,10,0.9)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = canPrL ? 1.7 : 1.1; ctx.stroke();
      UI.text(ctx, prTxtL, pxL + pwL / 2, 139, FONT(700, 9.4), C.amberHi, 'center');
    }
    const prog = next ? U.sat((st.pay - cur.xp) / (next.xp - cur.xp)) : 1;
    UI.bar(ctx, 154, 194, 328, 10, prog, C.teal);
    UI.text(ctx, next ? U.comma(st.pay) + ' / ' + U.comma(next.xp) + ' c  ·  ' + L('ft.nextRank', { r: AP.D(next.name) }) : L('ft.max'), 154, 222, FONT(700, 11.5), C.cream, 'left');
    UI.text(ctx, L('lb.grades'), 154, 256, FONT(700, 10.5), C.teal, 'left');
    const gs = ['A+', 'A', 'B', 'C', 'D', 'F'], gmax = Math.max(1, Math.max.apply(null, gs.map(k => (st.grades && st.grades[k]) || 0)));
    gs.forEach((k, i) => {
      const yy = 278 + i * 23, n = (st.grades && st.grades[k]) || 0;
      UI.text(ctx, k, 154, yy, FONT(700, 11.5), k === 'A+' || k === 'A' ? C.teal : k === 'B' ? C.amberHi : C.dim, 'left');
      UI.bar(ctx, 190, yy - 8, 230, 8, n / gmax, k === 'A+' || k === 'A' ? C.teal : k === 'B' ? C.amber : k === 'F' ? C.red : C.amberHi);
      UI.text(ctx, String(n), 492, yy, FONT(700, 11.5), C.cream, 'right');
    });
    UI.text(ctx, L('lb.bestScore') + ': ' + (st.bestScore || 0) + ' / 100   ·   ' + L('st.best') + ' ' + (st.bestGrade || '—'), 154, 438, FONT(700, 11.5), C.cream, 'left');
    UI.text(ctx, L('st.pay') + ': ' + U.comma(st.pay) + ' c   ·   ' + L('lb.credits') + ': ' + U.comma(st.pay) + ' c', 154, 460, FONT(600, 11), C.dim, 'left');
    UI.text(ctx, L('ft.routes') + ': ' + (p.done || []).length + ' / ' + D.CONTRACTS.length + '   ·   ' + L('hg.owned') + ': ' + D.UPGRADES.filter(u => AP.Mission.upTier(p, u.id) > 0).length + ' / 5', 154, 482, FONT(600, 11), C.dim, 'left');
    UI.bar(ctx, 154, 498, 328, 8, D.UPGRADES.reduce((a, u) => a + AP.Mission.upTier(p, u.id), 0) / (D.UPGRADES.length * (D.MAX_TIER || 3)), C.amber);
    UI.text(ctx, L('lb.streak') + ': ' + (st.landStreak || 0) + '  ·  ' + L('lb.streakBest') + ' ' + (st.landStreakBest || 0), 154, 530, FONT(700, 12), C.teal, 'left');
    const wearL = Math.round(p.wear || 0), dmgL = Math.round(p.damage || 0);
    UI.text(ctx, L('hg.wear') + ': ' + wearL + '%', 154, 554, FONT(700, 11), wearL > 50 ? C.red : C.amberHi, 'left');
    UI.bar(ctx, 300, 547, 180, 8, wearL / 100, wearL > 50 ? C.red : C.amberHi);
    UI.text(ctx, L('hud.dmg') + ' ' + dmgL + '%', 492, 554, FONT(700, 10), dmgL > 0 ? C.red : C.dim, 'right');
    // compact harbour town reputation cards (six towns: tier stars, progress bar, bonus %, points)
    if (AP.Mission.townRepTier) {
      const twid = 51, tgap = 4, ty0 = 561;
      D.AIRPORTS.forEach((ap, ai) => {
        const tr = AP.Mission.townRepTier(g, ap.id), tx0 = 154 + ai * (twid + tgap);
        UI.rrect(ctx, tx0, ty0, twid, 29, 5); ctx.fillStyle = 'rgba(10,18,44,0.78)'; ctx.fill(); ctx.strokeStyle = tr.index >= 3 ? 'rgba(77,240,207,0.6)' : tr.index > 0 ? 'rgba(255,179,71,0.42)' : 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.stroke();
        const nm = AP.lang === 'zh' ? AP.D(ap.name).slice(0, 2) : ap.id.slice(0, 3).toUpperCase();
        UI.text(ctx, nm, tx0 + 4, ty0 + 10.5, FONT(700, 7.1), tr.index >= 2 ? C.teal : tr.index === 1 ? C.amberHi : C.dim, 'left');
        UI.text(ctx, tr.index > 0 ? '★'.repeat(Math.min(2, tr.index)) : '·', tx0 + twid - 4, ty0 + 10.5, FONT(700, 6.2), C.amberHi, 'right');
        UI.bar(ctx, tx0 + 4, ty0 + 14, twid - 8, 4, tr.prog, tr.index >= 3 ? C.teal : C.amber);
        UI.text(ctx, tr.def.bonusPct > 0 ? '+' + tr.def.bonusPct + '%' : '0', tx0 + 4, ty0 + 25.5, FONT(700, 6.4), tr.def.bonusPct > 0 ? C.cream : C.dim, 'left');
        UI.text(ctx, tr.pts + 'p', tx0 + twid - 4, ty0 + 25.5, FONT(700, 6.4, 'm'), C.dim, 'right');
      });
    }
    // right: lifetime tiles (4x2)
    const tiles = [
      [L('st.flights'), String(st.flights)], [L('st.landings'), String(st.landings)], [L('lb.gates'), String(st.gates || 0)], [L('lb.drops'), String(st.drops || 0)],
      [L('lb.rivalWins'), String(st.rivalWins || 0)], [L('lb.festival'), String(st.festival || 0)], [L('lb.whiteouts'), String(st.whiteouts || 0)], [L('hud.ring').replace(' {n}/{t}', ''), String((p.feats || []).length) + ' / ' + D.FEATS.length]
    ];
    tiles.forEach((tl, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = 520 + col * 154, y = 110 + row * 68;
      UI.panel(ctx, x, y, 146, 58, { r: 9 });
      UI.text(ctx, tl[0], x + 12, y + 20, FONT(700, 8.8), C.teal, 'left');
      UI.text(ctx, tl[1], x + 12, y + 44, FONT(700, 21), C.amberHi, 'left');
    });
    // daily contract card
    UI.panel(ctx, 520, 252, 300, 190, { r: 11, stroke: 'rgba(255,179,71,0.55)' });
    ctx.save(); ctx.translate(764, 278); ctx.rotate(-0.08);
    UI.rrect(ctx, -56, -14, 112, 28, 6); ctx.fillStyle = 'rgba(52,32,8,0.85)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 1.6; ctx.stroke();
    UI.text(ctx, '★ ' + L('daily.badge') + ' ★', 0, 3, FONT(700, 10), C.amberHi, 'center'); ctx.restore();
    UI.text(ctx, L('lb.dailyTitle'), 536, 300, FONT(700, 11), C.teal, 'left');
    UI.text(ctx, daily.date, 804, 300, FONT(700, 11), C.amberHi, 'right');
    UI.text(ctx, UI.ellipsis(ctx, AP.D(dc.name), 268, FONT(700, 18)), 536, 328, FONT(700, 18), C.cream, 'left');
    UI.text(ctx, L('type.' + dc.type) + '  ·  ' + U.comma(dc.pay) + ' c  ·  ' + U.fmtTimeT(dc.par), 536, 348, FONT(700, 10.5), C.teal, 'left');
    UI.wrap(ctx, L('lb.dailyHint'), 536, 368, 266, FONT(600, 10.2, 'b'), 'rgba(205,216,238,0.84)', 13, 2);
    UI.button(ctx, 'dailygo', 536, 396, 152, 32, L('lb.go'), { fs: 11.5, kind: 'primary' });
    // records list (PB per contract, 2 cols x 6)
    UI.panel(ctx, 834, 252, 302, 344, { r: 11 });
    UI.text(ctx, L('lb.records'), 850, 276, FONT(700, 12), C.amber, 'left');
    D.CONTRACTS.forEach((ci, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = 850 + col * 144, y = 294 + row * 34, rec = p.pb && p.pb[ci.id];
      UI.text(ctx, UI.ellipsis(ctx, AP.D(ci.name), 132, FONT(700, 9.4)), x, y, FONT(700, 9.4), rec ? C.cream : 'rgba(190,200,225,0.6)', 'left');
      UI.text(ctx, rec ? U.fmtTimeT(Math.round(rec.time)) + ' · ' + (rec.grade || '—') : '—', x, y + 13, FONT(700, 10.8), rec ? C.teal : C.dim, 'left');
    });
    // wildlife species checklist (persisted sightings across all sorties)
    {
      const spc = (st.species) || {}, spN = (D.WILDLIFE || []).filter(w => (spc[w.id] || 0) > 0).length;
      UI.text(ctx, L('lb.species'), 850, 540, FONT(700, 11), C.amber, 'left');
      UI.text(ctx, spN + ' / ' + (D.WILDLIFE || []).length, 1136, 540, FONT(700, 10), spN >= (D.WILDLIFE || []).length ? C.teal : C.dim, 'right');
      (D.WILDLIFE || []).forEach((w, i) => {
        const col = i % 2, row = Math.floor(i / 2), sx = 850 + col * 146, sy = 558 + row * 19, n = spc[w.id] || 0, has = n > 0;
        ctx.beginPath(); ctx.arc(sx + 5, sy - 3.4, 5.2, 0, 6.2832); ctx.fillStyle = has ? 'rgba(77,240,207,0.9)' : 'rgba(255,255,255,0.08)'; ctx.fill(); ctx.strokeStyle = has ? C.teal : 'rgba(160,175,205,0.5)'; ctx.lineWidth = 1.1; ctx.stroke();
        if (has) UI.text(ctx, '✓', sx + 5, sy - 0.2, FONT(700, 7.6), '#062028', 'center');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(w.name), 96, FONT(600, 9, 'b')), sx + 15, sy, FONT(600, 9, 'b'), has ? C.cream : 'rgba(190,200,225,0.6)', 'left');
        UI.text(ctx, has ? '×' + n : '—', sx + 132, sy, FONT(700, 8.8, 'm'), has ? C.teal : C.dim, 'right');
      });
    }
    // right column lower: achievements summary + back
    UI.panel(ctx, 520, 452, 616, 144, { r: 11 });
    UI.text(ctx, L('ft.list') + ': ' + (p.feats || []).length + ' / ' + D.FEATS.length + '   ·   ' + L('ls.sub', { n: (p.lessons || []).length, t: D.LESSONS.length }) + '   ·   ' + L('lt.sub', { n: (p.done || []).length, t: D.CONTRACTS.length }), 536, 478, FONT(700, 12), C.amber, 'left');
    // season + festival calendar (deterministic by date): active festival and next three upcoming events with bonus contracts
    const calDate = daily.date, seasn = AP.Mission.seasonFor(calDate), fests = AP.Mission.festivalsFor(calDate).slice(0, 4), activeFe = AP.Mission.activeFestival(calDate);
    UI.text(ctx, L('lb.calendar') + ' · ' + AP.D(seasn.name).toUpperCase(), 536, 500, FONT(700, 10.2), C.amber, 'left');
    UI.text(ctx, L('lb.festActive') + (activeFe ? ' · ' + AP.D(activeFe.name) + ' +' + activeFe.bonusPct + '%' : ' · —'), 1120, 500, FONT(700, 9), C.teal, 'right');
    fests.forEach((f, i) => {
      const fx = 536 + i * 148, fy = 510, fw = 140, fh = 64, act = f.active;
      UI.rrect(ctx, fx, fy, fw, fh, 8); ctx.fillStyle = act ? 'rgba(22,86,96,0.80)' : 'rgba(12,18,48,0.62)'; ctx.fill(); ctx.strokeStyle = act ? C.teal : 'rgba(255,255,255,0.10)'; ctx.lineWidth = act ? 1.6 : 1; ctx.stroke();
      UI.text(ctx, (act ? '★ ' : '') + f.startStr.slice(5).replace('-', '/') + '–' + f.endStr.slice(5).replace('-', '/'), fx + 8, fy + 14, FONT(700, 8.4), act ? C.teal : C.dim, 'left');
      UI.text(ctx, '+' + f.bonusPct + '%', fx + fw - 8, fy + 14, FONT(700, 9), C.amberHi, 'right');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(f.def.name), fw - 16, FONT(700, 10)), fx + 8, fy + 28, FONT(700, 10), act ? C.cream : C.amberHi, 'left');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(D.CONTRACTS[f.contractIdx].name), fw - 16, FONT(600, 8.5, 'b')), fx + 8, fy + 41, FONT(600, 8.5, 'b'), 'rgba(220,230,246,0.88)', 'left');
      UI.text(ctx, act ? L('lb.active') : L('lb.upcoming') + ' ' + (f.daysTo > 0 ? f.daysTo + L('lb.days') : ''), fx + 8, fy + 56, FONT(700, 8.2), act ? C.teal : C.dim, 'left');
      UI.text(ctx, U.comma(D.CONTRACTS[f.contractIdx].pay) + ' c', fx + fw - 8, fy + 56, FONT(600, 8, 'm'), C.dim, 'right');
    });
    // wildlife species checklist strip (persisted sightings across all sorties)
    {
      const spcL = (st.species) || {}; let spx = 536;
      const lab = L('lb.species') + ':';
      UI.text(ctx, lab, spx, 587.5, FONT(700, 8.3), C.amber, 'left'); spx += UI.tw(ctx, lab, FONT(700, 8.3)) + 8;
      (D.WILDLIFE || []).forEach(w => {
        const n = spcL[w.id] || 0, has = n > 0, txt = (has ? '✓ ' : '○ ') + AP.D(w.name) + (has ? ' ×' + n : '');
        UI.text(ctx, txt, spx, 587.5, FONT(700, 8.1), has ? C.teal : C.dim, 'left'); spx += UI.tw(ctx, txt, FONT(700, 8.1)) + 11;
      });
    }
    UI.button(ctx, 'back', 132, 618, 300, 44, L('lb.back'), { fs: 13 });
    UI.button(ctx, 'letters', 444, 618, 210, 44, L('lettersBtn') + ' (' + (p.done || []).length + '/' + D.CONTRACTS.length + ')', { fs: 12 });
    UI.text(ctx, L('lb.keys'), 678, 645, FONT(600, 11), C.dim, 'left');
    {
      const canPrB = AP.Mission.canPrestige && AP.Mission.canPrestige(p), prNB = p.prestige || 0;
      if (canPrB || prNB > 0) {
        const bTxt = canPrB ? '✦ ' + L('pr.logBtn') : '✦ ' + L('pr.badgeMul', { n: prNB, m: AP.Mission.prestigeMul(p).toFixed(2) });
        UI.rrect(ctx, 884, 618, 242, 44, 9); ctx.fillStyle = canPrB ? 'rgba(98,60,10,0.95)' : 'rgba(52,36,10,0.9)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = canPrB ? 1.8 : 1.2; ctx.stroke();
        UI.text(ctx, bTxt, 884 + 121, 645, FONT(700, 11.5), C.amberHi, 'center');
        if (canPrB) UI.hot.push({ id: 'prestige:ask', x: 884, y: 618, w: 242, h: 44 });
      }
    }
  };

  // New Game Plus confirmation modal (drawn over the title / logbook; Y confirms, P / Esc cancels).
  S.drawPrestigeConfirm = function (ctx, g) {
    const p = g.profile, cur = p.prestige || 0, next = cur + 1, mulNext = 1 + 0.15 * next, mulNow = AP.Mission.prestigeMul(p);
    ctx.fillStyle = 'rgba(2,4,12,0.74)'; ctx.fillRect(0, 0, 1280, 720);
    const x = 330, y = 170, w = 620, h = 330;
    UI.panel(ctx, x, y, w, h, { r: 16, tick: true, lw: 1.6, stroke: 'rgba(255,179,71,0.78)' });
    UI.text(ctx, '✦ ' + L('pr.title'), x + 30, y + 44, FONT(700, 24), C.amber, 'left');
    UI.text(ctx, L('pr.confirmTitle'), x + 30, y + 82, FONT(700, 17), C.cream, 'left');
    UI.wrap(ctx, L('pr.confirmBody', { n: next, m: mulNext.toFixed(2) }), x + 30, y + 112, w - 60, FONT(600, 12.2, 'b'), 'rgba(225,232,246,0.9)', 17, 5);
    UI.text(ctx, L('pr.kept'), x + 30, y + 214, FONT(600, 10.8, 'b'), C.teal, 'left');
    UI.text(ctx, '✦ ' + L('pr.badgeMul', { n: next, m: mulNext.toFixed(2) }) + '   (' + L('pr.now') + ' ×' + mulNow.toFixed(2) + ')', x + 30, y + 240, FONT(700, 12.2), C.amberHi, 'left');
    UI.button(ctx, 'prestige:yes', x + 30, y + 268, 270, 42, L('pr.yes'), { kind: 'primary', fs: 13 });
    UI.button(ctx, 'prestige:cancel', x + 320, y + 268, 270, 42, L('pr.no'), { fs: 12 });
  };

  // Naming ceremony modal: curated names + registration tail, confirm with Y/click to paint the fuselage & earn the feat.
  S.drawNamingModal = function (ctx, g) {
    const p = g.profile, list = D.PLANE_NAMES, idx = ((g.namingIdx || 0) % list.length + list.length) % list.length, opt = list[idx];
    ctx.fillStyle = 'rgba(2,4,12,0.74)'; ctx.fillRect(0, 0, 1280, 720);
    const x = 330, y = 176, w = 620, h = 340;
    UI.panel(ctx, x, y, w, h, { r: 16, tick: true, lw: 1.6, stroke: 'rgba(255,179,71,0.78)' });
    UI.text(ctx, '✎ ' + L('name.title'), x + 30, y + 44, FONT(700, 24), C.amber, 'left');
    UI.text(ctx, L('name.hint'), x + 30, y + 76, FONT(600, 11.2, 'b'), 'rgba(225,232,246,0.86)', 'left');
    UI.rrect(ctx, x + 30, y + 96, w - 60, 92, 12); ctx.fillStyle = 'rgba(10,16,40,0.86)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    UI.text(ctx, '✈', x + 64, y + 152, FONT(700, 32), C.amberHi, 'center');
    UI.text(ctx, AP.D(opt.name), x + 104, y + 138, FONT(700, 30), C.cream, 'left');
    UI.rrect(ctx, x + 104, y + 152, 122, 26, 6); ctx.fillStyle = 'rgba(98,60,10,0.9)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 1.3; ctx.stroke();
    UI.text(ctx, opt.reg, x + 165, y + 169.5, FONT(700, 15), C.amberHi, 'center');
    UI.text(ctx, 'REG ' + opt.reg + ' · ' + (p.namingDone ? L('name.current') : L('name.newBadge')), x + w - 48, y + 170, FONT(700, 9.4), C.teal, 'right');
    UI.button(ctx, 'naming:prev', x + 30, y + 204, 170, 34, L('name.prev'), { fs: 11 });
    UI.button(ctx, 'naming:next', x + 210, y + 204, 170, 34, L('name.next'), { fs: 11 });
    UI.text(ctx, (idx + 1) + ' / ' + list.length, x + 480, y + 226, FONT(700, 11), C.dim, 'center');
    UI.button(ctx, 'naming:yes', x + 30, y + 262, 300, 44, L('name.ceremony'), { kind: 'primary', fs: 13 });
    UI.button(ctx, 'naming:cancel', x + 346, y + 262, 244, 44, L('name.cancel'), { fs: 12 });
  };

  // Pre-flight mail sorting minigame modal: timed 6-letter sort by town, click or keys 1–4, skippable.
  S.drawSortModal = function (ctx, g) {
    if (!g.sortOpen || !g.sortRound) return;
    const r = g.sortRound, idx = g.sortIdx || 0, item = r[Math.min(idx, r.length - 1)], p = g.profile;
    ctx.fillStyle = 'rgba(2,4,12,0.74)'; ctx.fillRect(0, 0, 1280, 720);
    const x = 280, y = 148, w = 720, h = 430;
    UI.panel(ctx, x, y, w, h, { r: 16, tick: true, lw: 1.6, stroke: 'rgba(255,179,71,0.78)' });
    UI.emblem(ctx, x + 44, y + 38, 14);
    UI.text(ctx, '✉ ' + L('sort.title'), x + 70, y + 44, FONT(700, 22), C.amber, 'left');
    UI.text(ctx, L('sort.progress', { n: Math.min(idx + 1, r.length), t: r.length }), x + w - 30, y + 42, FONT(700, 12.5), C.teal, 'right');
    UI.text(ctx, L('sort.time'), x + 30, y + 80, FONT(700, 10), C.dim, 'left');
    UI.bar(ctx, x + 80, y + 72, w - 130, 9, (g.sortT || 0) / 14, (g.sortT || 0) < 4 ? C.red : C.teal);
    UI.text(ctx, Math.max(0, g.sortT || 0).toFixed(1) + 's', x + w - 30, y + 81, FONT(700, 13, 'm'), (g.sortT || 0) < 4 ? C.red : C.cream, 'right');
    // current letter card
    UI.rrect(ctx, x + 30, y + 98, w - 60, 104, 12); ctx.fillStyle = 'rgba(12,18,46,0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.45)'; ctx.lineWidth = 1.3; ctx.stroke();
    UI.rrect(ctx, x + 48, y + 116, 76, 66, 6); ctx.fillStyle = 'rgba(255,243,220,0.94)'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(90,60,30,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 50, y + 132); ctx.lineTo(x + 122, y + 132); ctx.moveTo(x + 50, y + 152); ctx.lineTo(x + 106, y + 152); ctx.stroke();
    UI.text(ctx, '✉', x + 86, y + 160, FONT(700, 14), '#b3261e', 'center');
    UI.text(ctx, L('sort.to'), x + 144, y + 126, FONT(700, 9.6), C.teal, 'left');
    UI.text(ctx, item ? item.sender : '', x + 144, y + 144, FONT(700, 14.5), C.cream, 'left');
    const tAp = item ? AP.Mission.apById(item.town) : null;
    UI.text(ctx, '→ ' + (tAp ? AP.D(tAp.name) : ''), x + 144, y + 184, FONT(700, 25), C.amberHi, 'left');
    UI.text(ctx, UI.ellipsis(ctx, item ? (AP.D(item.sender) + ' · ' + AP.D(tAp ? (tAp.town || tAp.name) : '')) : '', 250, FONT(600, 9.5, 'b')), x + w - 48, y + 146, FONT(600, 9.5, 'b'), C.dim, 'right');
    // four destination buttons 2×2 with keycap hints
    if (item) item.choices.forEach((tid, ci) => {
      const ap = AP.Mission.apById(tid), bx = x + 30 + (ci % 2) * 335, by = y + 218 + Math.floor(ci / 2) * 58;
      UI.button(ctx, 'sort:pick' + ci, bx, by, 325, 48, '', { r: 9 });
      UI.keycap(ctx, bx + 14, by + 14, String(ci + 1), { h: 20 });
      UI.text(ctx, AP.D(ap.name), bx + 52, by + 25, FONT(700, 15), C.cream, 'left');
      UI.text(ctx, AP.D(ap.town || ap.name), bx + 52, by + 39, FONT(600, 9.2), C.dim, 'left');
    });
    UI.text(ctx, UI.ellipsis(ctx, L('sort.hint'), w - 170, FONT(600, 9.2, 'b')), x + 30, y + 382, FONT(600, 9.2, 'b'), 'rgba(195,208,234,0.86)', 'left');
    UI.button(ctx, 'sort:skip', x + w - 148, y + 366, 118, 30, L('sort.skip'), { fs: 10 });
  };

  // ---------------- SETTINGS & ACCESSIBILITY (O key / title button) ----------------
  S.drawSettings = function (ctx, g) {
    const p = g.profile, st = AP.Mission.ensureSettings(p);
    ctx.fillStyle = 'rgba(4,7,20,0.80)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 210, 56, 860, 608, { r: 16, tick: true, lw: 1.5 });
    UI.emblem(ctx, 244, 96, 17);
    UI.text(ctx, L('set.title'), 270, 104, FONT(700, 25), C.amber, 'left');
    UI.text(ctx, L('set.sub'), 1036, 100, FONT(600, 11.5), C.dim, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.3)'; ctx.fillRect(234, 124, 812, 1);
    const rows = [
      { label: L('set.difficulty'), sub: L('diffDesc.' + st.difficulty), val: L('diff.' + st.difficulty), col: st.difficulty === 'storm' ? C.amberHi : st.difficulty === 'calm' ? C.teal : C.cream, btn: L('set.change'), id: 'set:difficulty' },
      { label: L('set.hudScale'), sub: L('set.hudSub'), val: Math.round((st.hudScale || 1) * 100) + '%', col: C.cream, btn: L('set.change'), id: 'set:hud' },
      { label: L('set.largeText'), sub: L('set.largeTextSub'), val: st.largeText ? L('set.on') : L('set.off'), col: st.largeText ? C.teal : C.dim, btn: L('set.toggle'), id: 'set:largetext' },
      { label: L('set.reduceFlash'), sub: L('set.flashSub'), val: st.reduceFlash ? L('set.on') : L('set.off'), col: st.reduceFlash ? C.teal : C.dim, btn: L('set.toggle'), id: 'set:flash' },
      { label: L('set.cb'), sub: L('set.cbSub'), val: st.colorblind ? L('set.on') : L('set.off'), col: st.colorblind ? C.teal : C.dim, btn: L('set.toggle'), id: 'set:cb' },
      { label: L('set.invert'), sub: L('set.invertSub'), val: st.invertPitch ? L('set.on') : L('set.off'), col: st.invertPitch ? C.teal : C.dim, btn: L('set.toggle'), id: 'set:invert' },
      { label: L('set.mute'), sub: L('set.muteSub'), val: (p.sound === false || !AP.Audio.on) ? L('set.muted') : L('set.on'), col: (p.sound === false || !AP.Audio.on) ? C.red : C.teal, btn: L('set.toggle'), id: 'set:mute' }
    ];
    rows.forEach((r, i) => {
      const y = 134 + i * 52;
      UI.panel(ctx, 234, y, 812, 46, { r: 9, stroke: i === 0 ? 'rgba(255,179,71,0.4)' : 'rgba(255,255,255,0.10)', top: 'rgba(13,20,52,0.82)', bot: 'rgba(8,12,34,0.9)' });
      UI.text(ctx, r.label, 254, y + 20, FONT(700, 14.2), C.cream, 'left');
      UI.text(ctx, r.sub, 254, y + 35, FONT(600, 10, 'b'), 'rgba(190,202,228,0.8)', 'left');
      UI.text(ctx, r.val, 842, y + 29, FONT(700, 14.5), r.col, 'center');
      UI.button(ctx, r.id, 912, y + 6, 118, 34, r.btn, { fs: 11.5 });
    });
    UI.panel(ctx, 234, 502, 812, 54, { r: 9, stroke: 'rgba(255,179,71,0.25)', top: 'rgba(13,20,52,0.82)', bot: 'rgba(8,12,34,0.9)' });
    UI.text(ctx, L('set.volume'), 254, 525, FONT(700, 14.5), C.cream, 'left');
    UI.text(ctx, L('set.volSub'), 254, 542, FONT(600, 10.4, 'b'), 'rgba(190,202,228,0.8)', 'left');
    UI.bar(ctx, 596, 530, 240, 10, st.volume || 0, C.amber);
    UI.button(ctx, 'set:vol-', 850, 512, 38, 34, '−', { fs: 18 });
    UI.button(ctx, 'set:vol+', 894, 512, 38, 34, '+', { fs: 18 });
    UI.text(ctx, Math.round((st.volume || 0) * 100) + '%', 1024, 536, FONT(700, 18), C.amberHi, 'center');
    UI.text(ctx, L('set.saved'), 640, 580, FONT(600, 11), C.dim, 'center');
    UI.button(ctx, 'back', 234, 592, 300, 42, L('set.back'), { fs: 13.5 });
    UI.text(ctx, L('set.keys'), 556, 618, FONT(600, 11), C.dim, 'left');
  };

  // ---------------- PAUSE ----------------
  S.drawPause = function (ctx, g) {
    ctx.fillStyle = 'rgba(4,7,20,0.62)'; ctx.fillRect(0, 0, 1280, 720);
    UI.panel(ctx, 262, 76, 756, 566, { r: 16, tick: true, lw: 1.5 });
    UI.spaced(ctx, L('ps.title'), 640, 138, FONT(700, 38), C.amber, 6, 'center');
    UI.text(ctx, AP.D(g.contract.name) + '  ·  ' + U.fmtTime(g.mission.time) + '  ·  ' + U.fmtTimeT(g.contract.par), 640, 164, FONT(700, 13), C.teal, 'center');
    ctx.fillStyle = 'rgba(255,179,71,0.28)'; ctx.fillRect(290, 178, 700, 1);
    UI.text(ctx, L('ps.controls'), 300, 204, FONT(700, 11.5), C.teal, 'left');
    const items = [['↑ ↓ / W S', 'ctl.pitch'], ['← → / A D', 'ctl.roll'], ['Q / E', 'ctl.rudder'], ['SHIFT / CTRL', 'ctl.throttle'], ['F', 'ctl.flaps'], ['G', 'ctl.gear'], ['B', 'ctl.brake'], ['SPACE', 'ctl.assistDrop'], ['V', 'ctl.divert'], ['C', 'ctl.camera'], ['M', 'ctl.map'], ['MOUSE', 'ctl.look']];
    items.forEach((it, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = 300 + col * 352, y = 222 + row * 34;
      UI.keycap(ctx, x, y, it[0], { fs: 11.5, h: 24 }); UI.text(ctx, L(it[1]), x + 122, y + 17, FONT(700, 14), C.cream, 'left');
    });
    UI.text(ctx, L('ps.lang') + '   ·   N ' + L(g.audio.on ? 'ui.sndOn' : 'ui.sndOff'), 640, 458, FONT(700, 12.5), C.dim, 'center');
    UI.text(ctx, L('ps.look'), 640, 478, FONT(600, 12.5, 'b'), C.dim, 'center');
    UI.text(ctx, L('ps.contract'), 640, 508, FONT(700, 10.5), C.teal, 'center');
    UI.button(ctx, 'resume', 296, 548, 206, 46, L('ps.resume'), { kind: 'primary', fs: 14.5 });
    UI.button(ctx, 'restart', 514, 548, 232, 46, L('ps.restart'), { fs: 14 });
    UI.button(ctx, 'abort', 758, 548, 232, 46, L('ps.abort'), { fs: 14, kind: 'danger' });
    UI.button(ctx, 'tutorial', 296, 602, 694, 30, (g.mission && g.mission.tut && g.mission.tut.active) ? L('tut.skipBtn') : L('tut.replayBtn'), { fs: 11, r: 8 });
  };

  // ---------------- DEBRIEF / FLIGHT RECORDER ----------------
  function mapBBox(report) {
    const pts = report.samples.map(s => [s.x, s.z]);
    report.route.items.forEach(it => pts.push([it.x, it.z]));
    const ap = report.destAp; if (ap) { pts.push([ap.x + ap.dirx * ap.len * 0.5, ap.z + ap.dirz * ap.len * 0.5], [ap.x - ap.dirx * ap.len * 0.5, ap.z - ap.dirz * ap.len * 0.5]); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); });
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, span = Math.max(x1 - x0, z1 - z0, 2000) * 1.32;
    return { cx, cz, span };
  }
  function drawRouteMap(ctx, report, x, y, w, h, replayT) {
    const bb = mapBBox(report), t = AP.Terrain, cx = x + w / 2, cy = y + h / 2, sc = Math.min(w, h) / bb.span; // px per metre
    const toPx = (wx, wz) => [cx + (wx - bb.cx) * sc, cy + (wz - bb.cz) * sc];
    ctx.save(); UI.rrect(ctx, x, y, w, h, 7); ctx.clip();
    ctx.fillStyle = '#08102c'; ctx.fillRect(x, y, w, h);
    // draw the cached square chart, cropped to the route bbox
    const H = D.MAP_HALF, S_ = t.mapCanvas.width;
    const sx = (bb.cx - bb.span / 2 + H) / (2 * H) * S_, sz = (bb.cz - bb.span / 2 + H) / (2 * H) * S_, sw = bb.span / (2 * H) * S_;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(t.mapCanvas, sx, sz, sw, sw, cx - (bb.span / 2) * sc, cy - (bb.span / 2) * sc, bb.span * sc, bb.span * sc);
    // subtle chart grid
    ctx.strokeStyle = 'rgba(160,190,255,0.07)'; ctx.lineWidth = 1;
    for (let gx = x + 40; gx < x + w; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
    for (let gy = y + 40; gy < y + h; gy += 40) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
    // storm front
    const st = report.c.storm;
    if (st) {
      const [sx2, sy2] = toPx(st.x, st.z), rr = st.r * sc;
      const rg = ctx.createRadialGradient(sx2, sy2, rr * 0.1, sx2, sy2, rr); rg.addColorStop(0, 'rgba(90,84,150,0.5)'); rg.addColorStop(0.8, 'rgba(70,70,130,0.3)'); rg.addColorStop(1, 'rgba(70,70,130,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sx2, sy2, rr, 0, 6.2832); ctx.fill();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(190,180,240,0.65)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(sx2, sy2, rr, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      UI.text(ctx, L('storm').toUpperCase(), sx2, sy2 - rr - 7, FONT(700, 10), 'rgba(210,200,250,0.9)', 'center');
    }
    // route trace coloured by altitude (teal low → amber high)
    const sm = report.samples; let mn = 1e9, mx = -1e9; sm.forEach(s => { mn = Math.min(mn, s.altFt); mx = Math.max(mx, s.altFt); });
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < sm.length; i++) {
      const a = sm[i - 1], b = sm[i], k = (a.altFt - mn) / Math.max(1, mx - mn);
      const p1 = toPx(a.x, a.z), p2 = toPx(b.x, b.z);
      ctx.strokeStyle = 'rgb(' + Math.round(60 + 200 * k) + ',' + Math.round(235 - 60 * k) + ',' + Math.round(205 - 140 * k) + ')';
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    }
    // gates & drops
    report.route.items.forEach((it, i) => {
      if (it.type === 'land') return; const [px, py] = toPx(it.x, it.z), hit = it.type === 'drop' ? report.dropsOk > 0 : i < report.ringsHit;
      ctx.beginPath(); ctx.arc(px, py, 4.6, 0, 6.2832); ctx.fillStyle = hit ? 'rgba(8,20,40,0.9)' : 'rgba(60,20,20,0.9)'; ctx.fill();
      ctx.strokeStyle = hit ? C.teal : C.red; ctx.lineWidth = 2; ctx.stroke();
      if (it.type === 'drop') UI.text(ctx, '★', px, py - 8, FONT(700, 12), C.amberHi, 'center');
    });
    // replay trace: bright re-traced line, moving plane dot and ticked gate rings up to the replay head time
    {
      const tot = sm.length ? (sm[sm.length - 1].t || 1) : 1, headT = replayT === undefined ? tot : U.clamp(replayT, 0, tot);
      for (let i = 1; i < sm.length; i++) {
        if (sm[i - 1].t > headT) break;
        const a = sm[i - 1], b = sm[i], p1 = toPx(a.x, a.z), p2 = toPx(b.x, b.z);
        ctx.strokeStyle = 'rgba(255,232,170,0.92)'; ctx.lineWidth = 2.3; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      }
      let hi = 0; while (hi < sm.length - 1 && sm[hi + 1].t <= headT) hi++;
      const hp = sm.length ? toPx(sm[hi].x, sm[hi].z) : toPx(bb.cx, bb.cz);
      ctx.beginPath(); ctx.arc(hp[0], hp[1], 8, 0, 6.2832); ctx.fillStyle = 'rgba(77,240,207,0.26)'; ctx.fill();
      ctx.beginPath(); ctx.arc(hp[0], hp[1], 4.2, 0, 6.2832); ctx.fillStyle = '#fff4e0'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.stroke();
      report.route.items.forEach((it, i) => {
        if (it.type !== 'ring' || i >= report.ringsHit) return;
        let best = 1e18, tg = 1; sm.forEach(sm2 => { const d = (sm2.x - it.x) * (sm2.x - it.x) + (sm2.z - it.z) * (sm2.z - it.z); if (d < best) { best = d; tg = sm2.t; } });
        if (tg <= headT + 0.02) { const [px, py] = toPx(it.x, it.z); ctx.beginPath(); ctx.arc(px, py, 7.6, 0, 6.2832); ctx.strokeStyle = 'rgba(255,220,140,0.85)'; ctx.lineWidth = 1.7; ctx.stroke(); UI.text(ctx, '✓', px, py + 3.4, FONT(700, 9.5), '#ffe6a8', 'center'); }
      });
    }
    // start & landing markers + airport labels
    const from = AP.Mission.apById(report.route.fromId), to = report.route.destId ? AP.Mission.apById(report.route.destId) : (report.destAp || null);
    const [fx, fy] = toPx(sm[0].x, sm[0].z); ctx.beginPath(); ctx.arc(fx, fy, 5, 0, 6.2832); ctx.fillStyle = C.amber; ctx.fill();
    UI.text(ctx, AP.D(from.name).toUpperCase(), fx + 9, fy + 4, FONT(700, 11), C.amberHi, 'left');
    if (to) {
      const [tx, ty] = toPx(to.thrX, to.thrZ), hl = 15;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.atan2(-to.dirz, to.dirx)); ctx.strokeStyle = C.teal; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-hl, 0); ctx.lineTo(hl, 0); ctx.stroke(); ctx.restore();
      UI.text(ctx, AP.D(to.name).toUpperCase() + ' · RWY ' + to.rwyNum, tx + 12, ty - 6, FONT(700, 11), C.teal, 'left');
    }
    ctx.restore();
    UI.rrect(ctx, x, y, w, h, 7); ctx.strokeStyle = 'rgba(255,179,71,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  function drawGraph(ctx, report, x, y, w, h, replayT) {
    const sm = report.samples; if (!sm.length) return;
    const gx = x + 46, gy = y + 20, gw = w - 78, gh = h - 52, T_ = report.time;
    const maxAlt = Math.max(600, Math.ceil(Math.max.apply(null, sm.map(s => s.altFt)) / 200) * 200);
    const maxSpd = 90;
    // grid & axes
    ctx.strokeStyle = 'rgba(150,170,220,0.14)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) { const yy = gy + gh * i / 4; ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke(); }
    for (let i = 0; i <= 4; i++) { const xx = gx + gw * i / 4; ctx.beginPath(); ctx.moveTo(xx, gy); ctx.lineTo(xx, gy + gh); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,179,71,0.3)'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
    for (let i = 0; i <= 4; i++) {
      UI.text(ctx, U.comma(Math.round(maxAlt * (1 - i / 4))), gx - 7, gy + gh * i / 4 + 4, FONT(600, 10.5), 'rgba(77,240,207,0.9)', 'right');
      UI.text(ctx, String(Math.round(maxSpd * (1 - i / 4))), gx + gw + 7, gy + gh * i / 4 + 4, FONT(600, 10.5), 'rgba(255,179,71,0.9)', 'left');
      UI.text(ctx, U.fmtTime(T_ * i / 4), gx + gw * i / 4, gy + gh + 16, FONT(600, 10.5), C.dim, i === 0 ? 'left' : i === 4 ? 'right' : 'center');
    }
    // altitude filled area + line
    const altPts = sm.map(s => [gx + gw * U.sat(s.t / T_), gy + gh * (1 - s.altFt / maxAlt)]);
    const spdPts = sm.map(s => [gx + gw * U.sat(s.t / T_), gy + gh * (1 - Math.min(maxSpd, s.spdKt) / maxSpd)]);
    ctx.beginPath(); ctx.moveTo(altPts[0][0], gy + gh); altPts.forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(altPts[altPts.length - 1][0], gy + gh); ctx.closePath();
    const ag = ctx.createLinearGradient(0, gy, 0, gy + gh); ag.addColorStop(0, 'rgba(77,240,207,0.34)'); ag.addColorStop(1, 'rgba(77,240,207,0.03)'); ctx.fillStyle = ag; ctx.fill();
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.beginPath(); altPts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 2.2; ctx.beginPath(); spdPts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();
    // touchdown marker
    if (report.landed) {
      const tx = gx + gw, ty = gy + gh * (1 - Math.min(1, (report.destAp ? report.destAp.elev * 3.28 + 12 : 20) / maxAlt));
      ctx.beginPath(); ctx.arc(tx, ty, 4, 0, 6.2832); ctx.fillStyle = '#fff4e0'; ctx.fill();
    }
    // replay playhead cursor across the altitude & speed graph
    if (replayT !== undefined && sm.length) {
      const hT = U.clamp(replayT, 0, T_), hx = gx + gw * U.sat(hT / T_);
      let i = 1; while (i < sm.length - 1 && sm[i].t < hT) i++;
      const a = sm[i - 1], b = sm[i], k = U.clamp((hT - a.t) / Math.max(0.001, b.t - a.t), 0, 1), altNow = U.lerp(a.altFt, b.altFt, k), spdNow = U.lerp(a.spdKt, b.spdKt, k);
      ctx.strokeStyle = 'rgba(255,244,224,0.6)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(hx, gy); ctx.lineTo(hx, gy + gh); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(hx, gy + gh * (1 - U.sat(altNow / maxAlt)), 4.4, 0, 6.2832); ctx.fillStyle = '#fff4e0'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, gy + gh * (1 - U.clamp(spdNow, 0, maxSpd) / maxSpd), 3.6, 0, 6.2832); ctx.fillStyle = C.amberHi; ctx.fill();
    }
  }
  // Wren's epilogue card + celebratory fireworks & confetti overlay, shown after completing Aurora Crown on a runway.
  S.drawEpilogue = function (ctx, g, r) {
    const t = g.time || 0, w = 680, h = 388, x = 300, y = 158;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,20,0.58)'; ctx.fillRect(0, 0, 1280, 720);
    // grand finale 2D fireworks in the open bands around the card
    const fwCols = [[255, 210, 110], [86, 240, 208], [255, 130, 180], [150, 170, 255], [255, 236, 170], [120, 245, 190]];
    const bursts = [[150, 86, 0.0], [1140, 80, 1.3], [250, 612, 2.1], [1030, 606, 0.7], [640, 70, 3.0], [92, 380, 4.1], [1190, 410, 2.7]];
    bursts.forEach((b, bi) => {
      const cyc = 2.9 + (bi % 3) * 0.35, ph = ((((t * 0.9 + b[2]) % cyc) + cyc) % cyc) / cyc, col = fwCols[bi % fwCols.length];
      if (ph < 0.16) {
        const k = ph / 0.16; ctx.globalAlpha = 0.85; ctx.fillStyle = 'rgba(255,236,200,' + (0.7 * (1 - k * 0.4)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(b[0], b[1] + k * 42, 4.5 - k * 2, 0, 6.2832); ctx.fill();
      } else if (ph < 0.92) {
        const bp = (ph - 0.16) / 0.76, rad = 26 + bp * 88, a = Math.pow(1 - bp, 0.85), cy = b[1] + 42 - bp * bp * 8;
        const rg = ctx.createRadialGradient(b[0], cy, 2, b[0], cy, rad);
        rg.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.20 * a).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
        ctx.globalAlpha = 1; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b[0], cy, rad, 0, 6.2832); ctx.fill();
        for (let k = 0; k < 26; k++) {
          const an = k * 0.2417 + bi * 0.7, el = Math.sin(k * 1.7 + bi) * 0.3 + 0.12, rr = rad * (0.55 + 0.45 * Math.sin(k * 0.9 + 1.2));
          const px = b[0] + Math.cos(an) * rr, py = cy + el * rr * 0.9 + bp * bp * 14;
          ctx.globalAlpha = Math.max(0, 0.9 * a); ctx.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
          ctx.beginPath(); ctx.arc(px, py, k % 4 === 0 ? 2.6 : 1.7, 0, 6.2832); ctx.fill();
        }
      }
    });
    // falling confetti ribbons across the top and bottom bands
    const confCols = ['#ffd166', '#4df0cf', '#ff7eb6', '#9db8ff', '#fff3d6'];
    for (let k = 0; k < 48; k++) {
      const sp = 38 + (k % 5) * 13, px = ((k * 97.3 + Math.sin(t * 0.9 + k) * 26) % 1280 + 1280) % 1280, py0 = ((t * sp + k * 131.7) % 760 + 760) % 760;
      const py = k % 2 === 0 ? (py0 % 190) - 12 : 548 + (py0 % 190);
      ctx.save(); ctx.translate(px, py); ctx.rotate(t * (1.6 + (k % 3) * 0.5) + k); ctx.globalAlpha = 0.82;
      ctx.fillStyle = confCols[k % confCols.length]; ctx.fillRect(-4.5, -2.1, 9, 4.2); ctx.restore();
    }
    ctx.globalAlpha = 1;
    const pul = 0.5 + 0.5 * Math.sin(t * 3.2);
    ctx.shadowColor = 'rgba(255,179,71,0.65)'; ctx.shadowBlur = 28 + 10 * pul;
    UI.panel(ctx, x, y, w, h, { r: 16, tick: true, lw: 1.8, stroke: 'rgba(255,179,71,0.85)', top: 'rgba(22,26,66,0.96)', bot: 'rgba(8,10,32,0.97)' });
    ctx.shadowBlur = 0;
    UI.emblem(ctx, x + 50, y + 46, 17);
    UI.spaced(ctx, '★ ' + L('epi.title') + ' ★', x + w / 2, y + 51, FONT(700, 27), C.amber, 1.6, 'center');
    UI.text(ctx, L('epi.sub'), x + w / 2, y + 76, FONT(700, 11.5), C.teal, 'center');
    ctx.fillStyle = 'rgba(255,179,71,0.30)'; ctx.fillRect(x + 30, y + 90, w - 60, 1);
    // Wren radio portrait
    const wx = x + w / 2, wy = y + 128;
    ctx.beginPath(); ctx.arc(wx, wy, 27, 0, 6.2832); ctx.fillStyle = 'rgba(20,40,60,0.95)'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(wx, wy - 5, 9, 0, 6.2832); ctx.fillStyle = '#ffe3ae'; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, wy + 15, 14, Math.PI, 0, false); ctx.fillStyle = '#ffe3ae'; ctx.fill();
    ctx.strokeStyle = C.amberHi; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(wx, wy - 2, 17, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    UI.rrect(ctx, wx + 10, wy - 6, 16, 11, 3); ctx.fillStyle = C.amberHi; ctx.fill();
    UI.text(ctx, 'WREN · 121.50 MHz', wx, y + 170, FONT(700, 10.5), C.teal, 'center');
    UI.wrap(ctx, L('epi.body'), x + 42, y + 194, w - 84, FONT(600, 13.6, 'b'), '#fff3df', 21, 6);
    UI.text(ctx, L('epi.dismiss'), x + w / 2, y + h - 18, FONT(700, 11), C.amberHi, 'center');
    ctx.restore();
  };

  S.drawDebrief = function (ctx, g) {
    const r = g.report; if (!r) return;
    const c = r.c, t = g.time, p = g.profile, rpt = g.replayT === undefined ? r.time : U.clamp(g.replayT, 0, r.time);
    // veil: deep indigo with a hint of live aurora behind
    const vg = ctx.createLinearGradient(0, 0, 0, 720); vg.addColorStop(0, 'rgba(5,8,25,0.26)'); vg.addColorStop(0.5, 'rgba(5,8,25,0.46)'); vg.addColorStop(1, 'rgba(4,6,20,0.68)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 1280, 720);
    // ---- header ----
    UI.emblem(ctx, 42, 36, 18);
    UI.spaced(ctx, L('db.title'), 72, 33, FONT(700, 25), C.amber, 1.6, 'left');
    const subTxt = L('db.sub') + '  ·  ' + AP.D(c.name) + (r.chapter ? '  ·  ' + L('ch.tag', { n: r.chapter.n, t: r.chapter.of, name: AP.D(D.CHAPTERS[r.chapter.idx].name) }) : '') + (r.diverted ? '  ·  ' + L('db.diverted') : '') + (r.planeName ? '  ·  ' + r.planeName + ' · ' + (r.planeReg || 'AP-000') : '');
    UI.text(ctx, subTxt, 73, 52, FONT(700, 12), C.teal, 'left');
    const from = AP.Mission.apById(r.route.fromId), to = r.destAp || AP.Mission.apById(r.route.toId);
    UI.text(ctx, L('db.summary', { from: AP.D(from.name).toUpperCase(), to: AP.D(to.name).toUpperCase() }) + '  ·  RWY ' + to.rwyNum, 1256, 30, FONT(700, 14.5), C.cream, 'right');
    UI.text(ctx, L('db.timeUsed') + ' ' + U.fmtTime(r.time) + '  ·  ' + L('db.par') + ' ' + U.fmtTimeT(r.par) + '  ·  ' + L('pilot') + ' ' + AP.D(D.RANKS[p.stats ? AP.Mission.rankIndex(Math.max(0, p.stats.pay - r.total)) : 0].name).toUpperCase(), 1256, 50, FONT(600, 12), C.dim, 'right');
    ctx.fillStyle = 'rgba(255,179,71,0.32)'; ctx.fillRect(24, 62, 1232, 1);
    // ---- col 1: route map + altitude/speed graph ----
    UI.panel(ctx, 24, 72, 432, 306, { r: 11 });
    UI.text(ctx, L('db.route'), 42, 96, FONT(700, 13), C.amber, 'left');
    const pbTxt = r.pb && r.pb.delta !== undefined ? '  ·  PB ' + (r.pb.delta <= 0 ? '−' : '+') + Math.abs(r.pb.delta).toFixed(1) + 's' : '';
    UI.text(ctx, (r.cleanGates ? L('db.cleanFlight') : L('hg.selected')) + pbTxt, 438, 96, FONT(700, 10.5), pbTxt && r.pb.delta <= 0 ? C.teal : r.cleanGates ? C.teal : C.dim, 'right');
    const copiedNow = g.copyStatus === 'copied' && (g.clock || 0) < (g.copyUntil || 0);
    const copyTxt = copiedNow ? L('db.copied') : (g.copyStatus === 'failed' && (g.clock || 0) < (g.copyUntil || 0) ? L('db.copyFail') : L('db.copySummary'));
    UI.button(ctx, 'copy:summary', 150, 80, 126, 21, copyTxt, { fs: 9.2, r: 5 });
    drawRouteMap(ctx, r, 40, 106, 400, 204, rpt);
    if (r.daily) {
      ctx.save(); ctx.translate(118, 132); ctx.rotate(-0.07);
      UI.rrect(ctx, -64, -17, 128, 34, 7); ctx.fillStyle = 'rgba(52,32,8,0.82)'; ctx.fill(); ctx.strokeStyle = C.amberHi; ctx.lineWidth = 2; ctx.stroke();
      UI.rrect(ctx, -59, -12, 118, 24, 5); ctx.strokeStyle = 'rgba(255,179,71,0.55)'; ctx.lineWidth = 1; ctx.stroke();
      UI.text(ctx, '★ ' + L('db.daily') + ' ★', 0, 3, FONT(700, 10.5), C.amberHi, 'center'); ctx.restore();
    }
    // flight-recorder replay transport: play / pause, scrub track, time readout and speed cycle (Space toggles, drag scrubs)
    {
      const bx = 40, by = 314, bh = 28, trkX = 98, trkW = 172, trkY = 324;
      UI.rrect(ctx, bx, by, 400, bh, 8); ctx.fillStyle = 'rgba(6,10,28,0.9)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,179,71,0.42)'; ctx.lineWidth = 1.1; ctx.stroke();
      UI.button(ctx, 'replay:play', bx + 6, by + 4, 38, 20, g.replayPlaying ? '❚❚' : '▶', { fs: 10.2, r: 5 });
      UI.rrect(ctx, trkX, trkY, trkW, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
      const rprog = U.sat(rpt / Math.max(1, r.time));
      UI.rrect(ctx, trkX, trkY, Math.max(5, trkW * rprog), 6, 3); ctx.fillStyle = C.teal; ctx.fill();
      ctx.beginPath(); ctx.arc(trkX + trkW * rprog, trkY + 3, 5.2, 0, 6.2832); ctx.fillStyle = '#fff4e0'; ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.5; ctx.stroke();
      UI.hot.push({ id: 'replay:scrub', x: trkX - 5, y: by + 2, w: trkW + 10, h: bh - 4 });
      UI.text(ctx, U.fmtTime(rpt) + '/' + U.fmtTime(r.time), trkX + trkW + 6, by + 17.5, FONT(700, 8.1, 'm'), C.cream, 'left');
      UI.button(ctx, 'replay:speed', 356, by + 4, 38, 20, (g.replaySpeed || 1) + '×', { fs: 10, r: 5 });
      UI.spaced(ctx, L('db.replay'), 401, by + 17.2, FONT(700, 7.4), C.dim, 0.6, 'left');
    }
    // map legend
    const ly = 362;
    const rlg = ctx.createLinearGradient(42, 0, 110, 0); rlg.addColorStop(0, '#3cebcd'); rlg.addColorStop(1, '#ffb347');
    UI.rrect(ctx, 42, ly - 8, 68, 7, 3.5); ctx.fillStyle = rlg; ctx.fill();
    UI.text(ctx, 'LOW → HIGH', 116, ly - 1, FONT(700, 9.5), C.dim, 'left');
    ctx.beginPath(); ctx.arc(206, ly - 4, 4, 0, 6.2832); ctx.fillStyle = '#0a1430'; ctx.fill(); ctx.strokeStyle = C.teal; ctx.lineWidth = 2; ctx.stroke();
    UI.text(ctx, AP.lang === 'zh' ? '光环' : 'GATE', 215, ly - 1, FONT(700, 9.5), C.dim, 'left');
    UI.text(ctx, '★ ' + L('hud.drop'), 264, ly - 1, FONT(700, 9.5), C.dim, 'left');
    UI.text(ctx, '· ' + L('storm'), 342, ly - 1, FONT(700, 9.5), C.dim, 'left');
    UI.panel(ctx, 24, 386, 432, 226, { r: 11 });
    UI.text(ctx, L('db.graph'), 42, 410, FONT(700, 13), C.amber, 'left');
    ctx.strokeStyle = C.teal; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(292, 406); ctx.lineTo(310, 406); ctx.stroke();
    UI.text(ctx, L('db.alt'), 314, 410, FONT(700, 9.5), C.teal, 'left');
    ctx.strokeStyle = C.amber; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(374, 406); ctx.lineTo(392, 406); ctx.stroke();
    UI.text(ctx, L('db.spd'), 396, 410, FONT(700, 9.5), C.amber, 'left');
    drawGraph(ctx, r, 32, 416, 418, 172, rpt);
    // ---- col 2: landing grade + events ----
    UI.panel(ctx, 468, 72, 370, 332, { r: 11, stroke: r.crashed ? 'rgba(255,91,91,0.6)' : 'rgba(255,179,71,0.42)' });
    const td = r.td;
    if (r.crashed) {
      UI.text(ctx, L('db.crashTitle'), 488, 98, FONT(700, 13), C.red, 'left');
      UI.text(ctx, L('db.crashed'), 820, 98, FONT(700, 11.5), C.red, 'right');
      const reason = r.crash ? L(r.crash.key, r.crash.params) : L('crash.sink', { v: '—' });
      UI.wrap(ctx, reason, 488, 150, 330, FONT(700, 25), '#ffe1dc', 32, 3);
      UI.text(ctx, L('db.crashedAt', { ap: AP.D(to.name) }) + '  ·  ' + U.fmtTime(r.time), 488, 246, FONT(600, 12.5, 'b'), C.dim, 'left');
      UI.text(ctx, L('pay.void'), 488, 274, FONT(700, 12.5, 'b'), C.dim, 'left');
    } else {
      UI.text(ctx, L('db.grade'), 488, 98, FONT(700, 13), C.amber, 'left');
      UI.text(ctx, L('db.score', { n: r.score }), 820, 98, FONT(700, 12), C.teal, 'right');
      const gc = UI.gradeColor(r.grade);
      // stamp-style pop-in: the grade letter drops onto the card (overshoot → settle) inside a rotated double-line ring
      const stK = U.sat((g.debriefT === undefined ? 1 : g.debriefT) / 0.26), stE = 1 - Math.pow(1 - stK, 3);
      const stSc = 1 + 0.55 * Math.pow(1 - stE, 2), stA = U.sat(stK * 1.6), stampA = U.sat((stK - 0.2) / 0.55) * (0.72 + 0.28 * stE);
      if (stampA > 0.01) {
        ctx.save(); ctx.translate(546, 194); ctx.rotate(-0.085); ctx.globalAlpha = stampA; ctx.strokeStyle = gc;
        UI.rrect(ctx, -58, -66, 116, 132, 12); ctx.lineWidth = 2.6; ctx.stroke();
        UI.rrect(ctx, -52, -60, 104, 120, 8); ctx.lineWidth = 1; ctx.globalAlpha = stampA * 0.5; ctx.stroke();
        ctx.restore();
      }
      ctx.save(); ctx.globalAlpha = stA; ctx.translate(530, 205); ctx.scale(stSc, stSc); ctx.translate(-530, -205);
      ctx.shadowColor = gc; ctx.shadowBlur = 26 + 18 * (1 - stE);
      UI.text(ctx, r.grade, 494, 248, FONT(900, r.grade.length > 1 ? 118 : 140), gc, 'left');
      ctx.restore();
      UI.text(ctx, L('db.touchdown'), 652, 128, FONT(700, 10.5), C.teal, 'left');
      const side = td.lateral >= 0 ? L('dir.right') : L('dir.left');
      const info = [
        [L('part.sink'), td.sink.toFixed(1) + ' m/s'], [L('part.center'), Math.abs(td.lateral).toFixed(1) + ' m ' + side], [L('part.zone'), Math.round(td.zone) + ' m'],
        [L('part.speed'), Math.round(td.speedKt) + ' kt'], [L('part.bank'), td.bankDeg.toFixed(1) + '°']
      ];
      info.forEach((it, i) => {
        UI.text(ctx, it[0], 652, 150 + i * 23, FONT(700, 10.5), C.dim, 'left');
        UI.text(ctx, it[1], 820, 151 + i * 23, FONT(700, 14), C.cream, 'right');
      });
      ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.fillRect(486, 270, 334, 1);
      const parts = [
        ['part.sink', r.pts.sink, r.max.sink], ['part.center', r.pts.center, r.max.center], ['part.zone', r.pts.zone, r.max.zone], ['part.speed', r.pts.speed, r.max.speed], ['part.bank', r.pts.bank, r.max.bank]
      ];
      if (r.max.xwind && r.pts.xwind !== undefined) parts.push(['part.xwind', r.pts.xwind, r.max.xwind]);
      const pStep = parts.length > 5 ? 19.4 : 23, pTop = parts.length > 5 ? 284 : 288;
      parts.forEach((pt, i) => {
        const yy = pTop + i * pStep, col = pt[1] / pt[2] >= 0.85 ? C.teal : pt[1] / pt[2] >= 0.55 ? C.amberHi : C.red;
        UI.text(ctx, L(pt[0]), 488, yy, FONT(700, parts.length > 5 ? 10 : 10.5), C.dim, 'left');
        UI.bar(ctx, 592, yy - 8, 172, parts.length > 5 ? 7 : 8, pt[1] / pt[2], col);
        UI.text(ctx, pt[1] + '/' + pt[2], 820, yy, FONT(700, parts.length > 5 ? 11 : 11.5), C.cream, 'right');
      });
    }
    UI.panel(ctx, 468, 414, 370, 160, { r: 11 });
    UI.text(ctx, L('db.events'), 486, 437, FONT(700, 13), C.amber, 'left');
    if (r.chapter && r.chapter.justCompleted) UI.text(ctx, '★ ' + L('ch.outro') + ' ' + r.chapter.n + '/' + r.chapter.of, 820, 437, FONT(700, 10.2), C.amberHi, 'right');
    const evs = r.events.slice(0, 8), evCol = { info: C.amberHi, good: C.teal, warn: C.amber, bad: C.red };
    evs.forEach((e, i) => {
      const yy = 454 + i * 15.4, col = evCol[e.type] || C.cream;
      ctx.beginPath(); ctx.arc(491, yy - 3.5, 2.9, 0, 6.2832); ctx.fillStyle = col; ctx.fill();
      UI.text(ctx, U.fmtTime(e.t), 500, yy, FONT(700, 10.4, 'm'), C.teal, 'left');
      UI.text(ctx, UI.ellipsis(ctx, L(e.key, e.args), 290, FONT(600, 10.8, 'b')), 548, yy, FONT(600, 10.8, 'b'), col === C.red ? '#ffc9c2' : C.cream, 'left');
    });
    // delivered letter strip: wax seal + letter title + sender → recipient + a short thank-you line
    if (r.letter) {
      const lt = r.letter, delivered = r.landed && !r.crashed;
      UI.panel(ctx, 468, 580, 370, 32, { r: 9, stroke: delivered ? 'rgba(255,179,71,0.45)' : 'rgba(255,255,255,0.12)' });
      ctx.beginPath(); ctx.arc(486, 596, 11, 0, 6.2832); ctx.fillStyle = delivered ? '#b3261e' : 'rgba(80,84,104,0.55)'; ctx.fill();
      ctx.strokeStyle = delivered ? 'rgba(255,205,185,0.6)' : 'rgba(160,170,195,0.35)'; ctx.lineWidth = 1.3; ctx.stroke();
      UI.text(ctx, delivered ? '✉' : '·', 486, 600.5, FONT(700, 11), '#ffe8de', 'center');
      if (delivered) {
        UI.text(ctx, UI.ellipsis(ctx, AP.D(lt.title), 190, FONT(700, 11.2)), 503, 592, FONT(700, 11.2), C.amberHi, 'left');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(lt.from) + ' → ' + AP.D(lt.to), 160, FONT(600, 8.2)), 828, 592, FONT(600, 8.2), C.dim, 'right');
        UI.text(ctx, UI.ellipsis(ctx, AP.D(lt.thanks), 324, FONT(600, 9, 'b')), 503, 605, FONT(600, 9, 'b'), 'rgba(232,238,250,0.88)', 'left');
      } else {
        UI.text(ctx, L('lt.undelivered') + ' · ' + AP.D(lt.title), 503, 596, FONT(600, 10.5), C.dim, 'left');
      }
    }
    // ---- col 3: pay ledger + feats ----
    UI.panel(ctx, 850, 72, 406, 338, { r: 11 });
    UI.text(ctx, L('db.pay'), 868, 96, FONT(700, 13), C.amber, 'left');
    UI.text(ctx, AP.D(c.name), 1238, 96, FONT(600, 11.5), C.dim, 'right');
    const lines = r.lines.slice(0, 16), nL = Math.max(10, lines.length), dense = lines.length > 10, ultra = lines.length > 12;
    const lStep = Math.min(17.6, 184 / nL), lFs = ultra ? 9.3 : dense ? 10.1 : 11.2, lAmt = ultra ? 10.5 : dense ? 11.4 : 12.6, lBase = dense ? 115 : 117;
    lines.forEach((ln, i) => {
      const yy = lBase + i * lStep, neg = ln.amt < 0, zero = ln.amt === 0, isPts = ln.pts !== undefined;
      UI.text(ctx, UI.ellipsis(ctx, L(ln.key, ln.args), 272, FONT(600, lFs, 'b')), 868, yy, FONT(600, lFs, 'b'), isPts ? C.teal : zero ? C.dim : C.cream, 'left');
      const amtTxt = isPts ? '+' + ln.pts + ' ' + L('pts') : (zero ? (neg ? '−' : '+') + '0 c' : (neg ? '−' : '+') + U.comma(Math.abs(ln.amt)) + ' c');
      UI.text(ctx, amtTxt, 1238, yy, FONT(700, lAmt), isPts ? C.teal : zero ? C.dim : neg ? '#ffb08e' : C.amberHi, 'right');
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(868, yy + 4, 370, 1);
    });
    ctx.fillStyle = 'rgba(255,179,71,0.35)'; ctx.fillRect(868, 300, 370, 1.4);
    UI.text(ctx, L('pay.total'), 868, 327, FONT(700, 12.5), C.amber, 'left');
    UI.text(ctx, (r.total > 0 ? '+ ' : '') + U.comma(r.total) + ' c', 1238, 333, FONT(700, 33), r.total > 0 ? C.teal : C.red, 'right');
    UI.text(ctx, L('pay.bank'), 868, 361, FONT(700, 10.5), C.dim, 'left');
    UI.text(ctx, U.comma(r.bankAfter) + ' c', 1238, 362, FONT(700, 15), C.cream, 'right');
    let note = '', ncol = C.teal;
    if (r.rankUp) { note = L('db.newRank', { r: AP.D(D.RANKS[r.rankAfter].name) }); ncol = C.amberHi; }
    else if (!r.crashed && r.newUnlock && p) { note = AP.lang === 'zh' ? '新合同已解锁' : 'NEW CONTRACT UNLOCKED'; ncol = C.teal; }
    else if (r.diverted) { note = L('db.diverted'); ncol = C.amber; }
    else if (!r.crashed) { note = L('st.pay') + ' ' + U.comma(p ? p.stats.pay : r.bankAfter) + ' c'; ncol = C.dim; }
    if (note) UI.text(ctx, note, 868, 388, FONT(700, 11.5), ncol, 'left');
    // feats
    UI.panel(ctx, 850, 420, 406, 192, { r: 11 });
    UI.text(ctx, L('db.feats'), 868, 444, FONT(700, 13), C.amber, 'left');
    if (!r.feats.length) UI.text(ctx, L('db.noFeats'), 868, 480, FONT(600, 13, 'b'), C.dim, 'left');
    r.feats.slice(0, 3).forEach((fid, i) => {
      const f = D.FEATS.filter(q => q.id === fid)[0]; if (!f) return;
      const yy = 460 + i * 44;
      ctx.beginPath(); ctx.arc(882, yy + 3, 11, 0, 6.2832); ctx.fillStyle = 'rgba(77,240,207,0.9)'; ctx.fill();
      UI.text(ctx, '✓', 882, yy + 8, FONT(700, 13), '#062028', 'center');
      UI.text(ctx, AP.D(f.name).toUpperCase(), 902, yy, FONT(700, 15), C.amberHi, 'left');
      UI.text(ctx, UI.ellipsis(ctx, AP.D(f.desc), 330, FONT(600, 11.5, 'b')), 902, yy + 18, FONT(600, 11.5, 'b'), 'rgba(220,228,244,0.82)', 'left');
    });
    // ---- bottom: next contracts + route board button ----
    UI.text(ctx, L('db.next'), 26, 636, FONT(700, 11.5), C.amber, 'left');
    UI.text(ctx, '◀ ▶  ·  ENTER  ·  ESC', 1256, 636, FONT(700, 10.5), C.dim, 'right');
    const nx = r.next || [];
    nx.slice(0, 3).forEach((ci, i) => {
      const nc = D.CONTRACTS[ci], ok = p ? AP.Mission.unlocked(p, ci) : true, meta = AP.Mission.meta[ci] || { distNM: 6.5 };
      const x = 24 + i * 290, y = 644, w = 280, h = 52, selN = g.debriefSel === i;
      UI.hot.push({ id: 'next:' + ci, x, y, w, h });
      const hov = UI.hx >= x && UI.hx <= x + w && UI.hy >= y && UI.hy <= y + h;
      UI.rrect(ctx, x, y, w, h, 9); ctx.fillStyle = hov || selN ? 'rgba(18,52,74,0.94)' : 'rgba(12,18,48,0.88)'; ctx.fill();
      ctx.strokeStyle = selN || hov ? C.teal : ok ? C.line : 'rgba(255,255,255,0.1)'; ctx.lineWidth = selN ? 1.8 : 1.1; ctx.stroke();
      UI.text(ctx, UI.ellipsis(ctx, AP.D(nc.name), 200, FONT(700, 15)), x + 14, y + 22, FONT(700, 15), ok ? C.cream : 'rgba(247,239,226,0.5)', 'left');
      UI.text(ctx, L('type.' + nc.type) + '  ·  ' + U.comma(nc.pay) + ' c  ·  ' + meta.distNM.toFixed(1) + ' ' + L('nm'), x + 14, y + 40, FONT(700, 10.5), ok ? C.teal : 'rgba(77,240,207,0.45)', 'left');
      UI.text(ctx, ok ? '▶' : L('locked'), x + w - 14, y + 31, FONT(700, ok ? 15 : 10.5), ok ? C.amberHi : C.red, 'right');
    });
    UI.button(ctx, 'board', 902, 644, 354, 52, L('db.board'), { kind: 'primary', fs: 16 });
    if (g.epilogueOpen && r.finale) S.drawEpilogue(ctx, g, r);
  };

  AP.Screens = S;
})(window.AP);
