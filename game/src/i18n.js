// AURORA POST — i18n.js
// Bilingual interface dictionary (English + Simplified Chinese). Exports: AP.L(key, args) -> translated string with
// {placeholder} substitution, AP.D(obj) -> active-language value of a {en, zh} data object, AP.I18N, AP.lang.
'use strict';
window.AP = window.AP || {};
(function (AP) {
  AP.lang = 'en';
  const S = {
    en: {
      'tagline': 'NIGHT MAIL OVER THE SHATTERED COAST', 'tagline2': 'TWIN-PROP MAIL · AURORA SKIES · SIX ISLAND STRIPS', 'pressEnter': 'PRESS ENTER TO FLY',
      'board': 'ROUTE BOARD', 'contractN': 'CONTRACT {n} / {t}', 'pay': 'PAY', 'par': 'PAR TIME', 'dist': 'DISTANCE', 'wind': 'WIND', 'cargo': 'CARGO',
      'weather': 'WEATHER', 'clear': 'CLEAR NIGHT', 'storm': 'STORM FRONT', 'fly': 'ENTER — FLY', 'hangar': 'H — HANGAR', 'feats': 'T — FEATS', 'locked': 'LOCKED',
      'done': 'DONE', 'credits': 'CREDITS', 'pilot': 'PILOT', 'featsShort': 'FEATS', 'nm': 'NM', 'kt': 'KT', 'kg': 'KG', 'type.gates': 'AURORA GATES',
      'type.drop': 'MAIL DROP', 'type.precision': 'PRECISION LANDING', 'type.storm': 'STORM FRONT', 'type.lighthouse': 'LIGHTHOUSE RELIEF', 'ctl.pitch': 'THR + PITCH',
      'ctl.roll': 'ROLL / STEER', 'ctl.rudder': 'RUDDER', 'ctl.throttle': 'THROTTLE', 'ctl.assist': 'TAKEOFF ASSIST', 'ctl.assistDrop': 'TAKEOFF ASSIST / DROP',
      'ctl.flaps': 'FLAPS', 'ctl.gear': 'GEAR', 'ctl.brake': 'BRAKE', 'ctl.camera': 'CAMERA',
      'ctl.map': 'MAP', 'ctl.lang': '中文', 'ctl.drop': 'DROP MAIL', 'ctl.divert': 'DIVERT', 'ctl.pause': 'PAUSE', 'ctl.look': 'MOUSE DRAG — LOOK', 'hud.alt': 'ALT FT',
      'hud.spd': 'SPD KT', 'hud.vs': 'VERT SPEED', 'hud.thr': 'THROTTLE', 'hud.fuel': 'FUEL', 'hud.temp': 'ENG TEMP', 'hud.dist': 'DIST', 'hud.time': 'TIME',
      'hud.agl': 'AGL', 'hud.gear': 'GEAR', 'hud.flap': 'FLAP', 'hud.ice': 'ICE', 'hud.dmg': 'DMG', 'hud.brk': 'BRK', 'hud.wind': 'WIND', 'hud.up': 'UP',
      'hud.down': 'DOWN', 'hud.transit': 'MOVING', 'hud.on': 'ON', 'hud.off': 'OFF', 'hud.ring': 'RING {n}/{t}', 'hud.drop': 'DROP ZONE',
      'hud.mapHeader': 'TACTICAL MAP', 'hud.mapSpan': '7 NM', 'hud.aurora': 'AURORA', 'hud.surge': 'SURGE', 'hud.active': 'ACTIVE', 'hud.calm': 'CALM',
      'hud.surgeHint': 'SURGE · GATES +2%', 'hud.surgeGates': 'SURGE GATES {n}',
      'radio.surgeUp': 'Gull Rock Light: Surge up — gates +2% bonus.', 'radio.surgeDown': 'Gull Rock Light: Surge easing — skies calm.',
      'radio.surgeGate': 'Control: Surge gate {n} — bonus credited.', 'radio.thread': 'Control: Dead centre — textbook gate!',
      'hud.radio': 'CO-PILOT RADIO', 'radio.standby': 'Standing by…', 'radio.ground': 'Ground: Runway {rwy} clear — wind {wd}/{wk}.',
      'radio.gate': 'Control: Gate {n}/{t} clean — {d} m off centre.', 'radio.gateMiss': 'Control: Gate {n} missed — circle back.',
      'radio.course': 'Control: Gates clean — contact {ap} Tower.', 'radio.tower': '{ap} Tower: Rwy {rwy}, cleared to land.',
      'radio.ice': 'Gull Rock Light: Icing — descend to shed.', 'radio.aurora': 'Gull Rock Light: Aurora is up — storm west.',
      'radio.bingo': 'Ground: Bingo fuel — {ap} is closest (V).', 'radio.divert': 'Tower: {ap} Rwy {rwy} cleared — take your time.',
      'radio.dropOk': 'Post Office: Parcel delivered — {d} m off beacon.', 'radio.bull': 'Post Office: Bullseye — {d} m from the beacon!',
      'radio.dropMiss': 'Post Office: Missed — circle back and retry.', 'obj.ring': 'RING {n}/{t} · FLY THROUGH THE AURORA GATE',
      'obj.drop': 'DROP ZONE · PRESS SPACE INSIDE THE LIT ZONE', 'obj.land': 'LAND AT {ap} · RUNWAY {rwy}', 'obj.rollout': 'ROLLOUT · BRAKE TO A STOP',
      'obj.done': 'CONTRACT COMPLETE', 'warn.stall': 'STALL — LOWER THE NOSE', 'warn.ice': 'ICING {n}% — DESCEND BELOW 330 FT TO SHED IT',
      'warn.bingo': 'FUEL BINGO — PRESS V TO DIVERT TO {ap}', 'warn.pullup': 'TERRAIN — PULL UP', 'warn.overspeed': 'OVERSPEED',
      'warn.dropNow': 'DROP ZONE — PRESS SPACE', 'warn.dropRange': 'DROP ZONE — FLY LOWER AND CLOSER', 'warn.overheat': 'ENGINE OVERHEAT',
      'warn.diverted': 'DIVERTED TO {ap}', 'warn.fuelOut': 'FLAMEOUT — GLIDE TO THE NEAREST STRIP', 'warn.lowFuel': 'LOW FUEL — {p}%',
      'hint.takeoff': 'HOLD UP / W TO TAKE OFF - LEFT/RIGHT STEER - DOWN/S SLOW + DESCEND - SPACE DROP MAIL', 'hint.cockpit': 'C — CHANGE CAMERA · M — EXPANDED MAP · P — PAUSE',
      'lp.mode': 'LANDING MODE', 'lp.rwy': 'RWY {rwy}', 'lp.thr': 'THRESHOLD', 'lp.loc': 'LOCALIZER', 'lp.gs': 'GLIDESLOPE', 'lp.papi': 'PAPI',
      'lp.xwind': 'CROSSWIND', 'lp.low': 'LOW', 'lp.high': 'HIGH', 'lp.on': 'ON GLIDE', 'lp.left': 'L', 'lp.right': 'R',
      'ev.start': 'Brakes released — {ap} Runway {rwy}', 'ev.liftoff': 'Positive rate — airborne from {ap}', 'ev.gate': 'Gate {n}/{t} cleared — {d} m off centre',
      'ev.gateMissed': 'Gate {n} missed — circle back through the ring', 'ev.gateAll': 'Aurora gates complete — {n} clean',
      'ev.surgeGate': 'Aurora surge gate {n} — bonus credited',
      'ev.dropOk': 'Mail drop in zone — {d} m from the beacon', 'ev.dropBull': 'Bullseye drop — {d} m from the beacon',
      'ev.dropMiss': 'Drop missed the zone — rejoin and try again', 'ev.tower': 'Tower · Runway {rwy} cleared to land at {ap}',
      'ev.bingo': 'Fuel bingo ({p}%) — press V to divert to {ap}', 'ev.divert': 'Diverting to {ap} — land at the highlighted strip',
      'ev.touchdown': 'Touchdown at {ap} — sink {sink} m/s, {side} m {sideDir} of centreline', 'ev.vacated': 'Runway vacated — landing grade {grade}',
      'ev.crashed': 'Flight ended — {reason}', 'ev.overheat': 'Engine overheating — ease off the throttle', 'ev.fuelOut': 'Engines flamed out — fuel exhausted',
      'ev.icePeak': 'Wing ice reached {p}% in the storm front', 'ev.iceShed': 'Wing ice shedding — {p}% remains', 'crash.water': 'Ditched in the sea',
      'crash.gear': 'Belly landing — the landing gear was retracted', 'crash.sink': 'Hard impact — sink rate {v} m/s', 'crash.bank': 'Wing strike — bank angle {v}°',
      'crash.terrain': 'Flew into high ground', 'crash.runway': 'Hard landing — gear collapsed at {v} m/s', 'crash.structure': 'Airframe failed after overload',
      'crash.rough': 'Force-landed on rough ground', 'part.sink': 'SINK RATE', 'part.center': 'CENTERLINE', 'part.zone': 'TOUCHDOWN ZONE',
      'part.speed': 'TOUCHDOWN SPEED', 'part.bank': 'WINGS LEVEL', 'dir.right': 'right', 'dir.left': 'left', 'pay.base': 'Contract base pay', 'pay.time': 'Time bonus',
      'pay.landing': 'Landing grade {g} bonus', 'pay.gates': 'Clean gate bonus ({n}/{t})', 'pay.surge': 'Aurora surge bonus ({n} gates)', 'pay.drop': 'Drop accuracy bonus', 'pay.divert': 'Divert penalty',
      'pay.fuel': 'Fuel & handling', 'pay.void': 'Contract void — aircraft did not arrive', 'pay.total': 'TOTAL EARNED', 'pay.bank': 'BANK AFTER CLEARING',
      'pay.timeOver': 'Time overrun penalty', 'pay.damage': 'Airframe damage penalty', 'db.title': 'FLIGHT RECORDER', 'db.sub': 'VOYAGE REPORT',
      'db.route': 'ROUTE TRACE', 'db.graph': 'ALTITUDE & SPEED', 'db.grade': 'LANDING GRADE', 'db.events': 'FLIGHT EVENTS', 'db.pay': 'PAY LEDGER',
      'db.feats': 'FEATS EARNED', 'db.next': 'NEXT CONTRACTS', 'db.board': 'ENTER — ROUTE BOARD', 'db.crashTitle': 'WHAT HAPPENED', 'db.alt': 'ALT FT',
      'db.spd': 'KTS', 'db.par': 'PAR', 'db.diverted': 'DIVERTED', 'db.crashed': 'CONTRACT FAILED', 'db.noFeats': 'No new feats this flight',
      'db.newRank': 'RANK UP — {r}', 'db.touchdown': 'TOUCHDOWN REPORT', 'db.cleanFlight': 'CLEAN FLIGHT', 'db.score': 'SCORE {n}/100',
      'db.crashedAt': 'Aircraft lost near {ap}', 'db.summary': 'FROM {from} TO {to}', 'db.timeUsed': 'FLIGHT TIME', 'hg.title': 'HANGAR & REFITS',
      'hg.fuel': 'FUEL PLANNER', 'hg.fuelLoad': 'FUEL LOAD',
      'hg.fuelNote': 'Less fuel climbs faster; more fuel buys options. Fuel burned is billed at 1.2 c per percent plus 10 c handling.', 'hg.cap': 'Tank capacity',
      'hg.selected': 'PLANNED FOR', 'hg.routeDist': 'Route distance', 'hg.estBurn': 'Estimated burn', 'hg.margin': 'Fuel on arrival', 'hg.repair': 'AIRFRAME REPAIR',
      'hg.dmg': 'Airframe damage', 'hg.repairBtn': 'REPAIR', 'hg.fixed': 'AIRFRAME SOUND', 'hg.stats': 'AIRCRAFT & CAREER', 'hg.owned': 'FITTED', 'hg.buy': 'BUY',
      'hg.back': 'ESC — BACK TO ROUTE BOARD', 'hg.credits': 'CREDITS', 'hg.poor': 'NOT ENOUGH CREDITS', 'st.power': 'Engine power', 'st.brakes': 'Braking force',
      'st.lamps': 'Night lamps', 'st.deice': 'De-ice boots', 'st.flights': 'Sorties flown', 'st.landings': 'Landings', 'st.pay': 'Career earnings',
      'st.best': 'Best landing', 'st.standard': 'Standard', 'st.enhanced': 'Enhanced', 'st.fitted': 'Fitted', 'st.none': 'None', 'ft.title': 'PILOT LOGBOOK & FEATS',
      'ft.rank': 'PILOT RANK', 'ft.progress': 'PROGRESS TO NEXT RANK', 'ft.list': 'FEATS', 'ft.back': 'ESC — BACK TO ROUTE BOARD', 'ft.unlocked': '{n} / {t} UNLOCKED',
      'ft.max': 'TOP RANK REACHED', 'ft.nextRank': 'NEXT: {r}', 'ps.title': 'PAUSED', 'ps.resume': 'P — RESUME', 'ps.restart': 'R — RESTART SORTIE',
      'ps.abort': 'X — ABORT TO ROUTE BOARD', 'ps.controls': 'FLIGHT CONTROLS', 'ps.look': 'Hold the mouse and drag to look around the aircraft.',
      'ps.contract': 'CURRENT CONTRACT', 'ps.lang': 'L — SWITCH LANGUAGE', 'ui.sndOn': 'SOUND ON', 'ui.sndOff': 'SOUND OFF', 'ui.bigmap': 'TACTICAL MAP',
      'ui.bigmapClose': 'M — CLOSE MAP'
    },
    zh: {
      'tagline': '碎片海岸的夜航邮路', 'tagline2': '双发螺旋桨邮政机 · 极光夜空 · 六座海岛跑道', 'pressEnter': '按回车键起飞', 'board': '航线板', 'contractN': '合同 {n} / {t}', 'pay': '报酬', 'par': '标准用时',
      'dist': '航程', 'wind': '风向风速', 'cargo': '邮件载重', 'weather': '天气', 'clear': '晴朗夜空', 'storm': '风暴锋面', 'fly': '回车 — 起飞', 'hangar': 'H — 机库', 'feats': 'T — 成就',
      'locked': '未解锁', 'done': '已完成', 'credits': '积分', 'pilot': '飞行员', 'featsShort': '成就', 'nm': '海里', 'kt': '节', 'kg': '千克', 'type.gates': '极光环线',
      'type.drop': '低空投递', 'type.precision': '精准着陆', 'type.storm': '风暴快线', 'type.lighthouse': '灯塔补给', 'ctl.pitch': '油门 + 俯仰', 'ctl.roll': '横滚 / 转向', 'ctl.rudder': '方向舵',
      'ctl.throttle': '油门', 'ctl.assist': '起飞助推', 'ctl.assistDrop': '起飞助推 / 投递', 'ctl.flaps': '襟翼', 'ctl.gear': '起落架', 'ctl.brake': '刹车', 'ctl.camera': '视角', 'ctl.map': '地图', 'ctl.lang': 'EN', 'ctl.drop': '投递邮件',
      'ctl.divert': '备降', 'ctl.pause': '暂停', 'ctl.look': '鼠标拖动 — 环视', 'hud.alt': '高度 英尺', 'hud.spd': '空速 节', 'hud.vs': '垂直速度', 'hud.thr': '油门', 'hud.fuel': '燃油',
      'hud.temp': '引擎温度', 'hud.dist': '距离', 'hud.time': '时间', 'hud.agl': '离地', 'hud.gear': '起落架', 'hud.flap': '襟翼', 'hud.ice': '结冰', 'hud.dmg': '损伤', 'hud.brk': '刹车',
      'hud.wind': '风', 'hud.up': '收起', 'hud.down': '放下', 'hud.transit': '收放中', 'hud.on': '开', 'hud.off': '关', 'hud.ring': '光环 {n}/{t}', 'hud.drop': '空投区',
      'hud.mapHeader': '战术地图', 'hud.mapSpan': '7 海里', 'hud.aurora': '极光', 'hud.surge': '涌动', 'hud.active': '活跃', 'hud.calm': '平静',
      'hud.surgeHint': '涌动 · 光环 +2%', 'hud.surgeGates': '涌动光环 {n}',
      'radio.surgeUp': '鸥岩灯塔：极光涌动 — 光环奖励 +2%。', 'radio.surgeDown': '鸥岩灯塔：涌动渐息 — 夜空恢复平静。',
      'radio.surgeGate': '管制：涌动光环 {n} — 奖励已计入。', 'radio.thread': '管制：正中靶心 — 教科书式穿环！',
      'hud.radio': '副驾驶电台', 'radio.standby': '守听中…', 'radio.ground': '地面：{rwy} 号跑道已放行 — 风 {wd}/{wk}。',
      'radio.gate': '管制：{n}/{t} 号光环通过 — 偏 {d} 米。', 'radio.gateMiss': '管制：{n} 号光环未过 — 盘旋重试。',
      'radio.course': '管制：光环全过 — 联系 {ap} 塔台。', 'radio.tower': '{ap} 塔台：{rwy} 号跑道可以降落。',
      'radio.ice': '鸥岩灯塔：机翼结冰 — 下降高度除冰。', 'radio.aurora': '鸥岩灯塔：极光正美 — 西边有风暴。',
      'radio.bingo': '地面：燃油告急 — 最近 {ap}，按 V 备降。', 'radio.divert': '塔台：{ap} {rwy} 号跑道已放行，注意速度。',
      'radio.dropOk': '邮局：邮件已送达 — 距信标 {d} 米。', 'radio.bull': '邮局：正中靶心 — 距信标仅 {d} 米！',
      'radio.dropMiss': '邮局：未命中 — 盘旋后重试。', 'obj.ring': '光环 {n}/{t} · 穿过极光闸门', 'obj.drop': '空投区 · 在灯光区内按空格投递', 'obj.land': '降落 {ap} · 跑道 {rwy}',
      'obj.rollout': '着陆滑跑 · 刹车停稳', 'obj.done': '合同完成', 'warn.stall': '失速 — 压低机头', 'warn.ice': '机翼结冰 {n}% — 下降至 330 英尺以下除冰', 'warn.bingo': '燃油告急 — 按 V 备降 {ap}',
      'warn.pullup': '前方地形 — 拉起', 'warn.overspeed': '超速', 'warn.dropNow': '空投区 — 按空格投递', 'warn.dropRange': '空投区 — 再低一点、再近一点', 'warn.overheat': '引擎过热',
      'warn.diverted': '已备降 {ap}', 'warn.fuelOut': '熄火 — 滑翔至最近跑道', 'warn.lowFuel': '燃油偏低 — {p}%', 'hint.takeoff': '按住 ↑ / W 起飞 - ←/→ 转向 - ↓ / S 减速下降 - 空格 投放邮件',
      'hint.cockpit': 'C — 切换视角 · M — 放大地图 · P — 暂停', 'lp.mode': '降落引导', 'lp.rwy': '跑道 {rwy}', 'lp.thr': '跑道入口', 'lp.loc': '航向道', 'lp.gs': '下滑道',
      'lp.papi': 'PAPI 坡度灯', 'lp.xwind': '侧风', 'lp.low': '偏低', 'lp.high': '偏高', 'lp.on': '下滑道正确', 'lp.left': '左', 'lp.right': '右', 'ev.start': '松开刹车 — {ap} {rwy} 号跑道',
      'ev.liftoff': '离地爬升 — 离开 {ap}', 'ev.gate': '通过 {n}/{t} 号光环 — 偏离中心 {d} 米', 'ev.gateMissed': '{n} 号光环未通过 — 盘旋回来重新穿过', 'ev.gateAll': '极光闸门全部通过 — {n} 个干净利落', 'ev.surgeGate': '极光涌动光环 {n} — 奖励已计入',
      'ev.dropOk': '邮件落入空投区 — 距信标 {d} 米', 'ev.dropBull': '正中靶心 — 距信标仅 {d} 米', 'ev.dropMiss': '空投偏离区域 — 重新进入航线再试', 'ev.tower': '塔台 · 允许在 {ap} {rwy} 号跑道降落',
      'ev.bingo': '燃油告急（{p}%）— 按 V 备降 {ap}', 'ev.divert': '正在备降 {ap} — 请降落高亮跑道', 'ev.touchdown': '在 {ap} 接地 — 下沉率 {sink} 米/秒，偏离中线 {side} 米',
      'ev.vacated': '脱离跑道 — 着陆评级 {grade}', 'ev.crashed': '飞行终止 — {reason}', 'ev.overheat': '引擎过热 — 请收小油门', 'ev.fuelOut': '引擎熄火 — 燃油耗尽',
      'ev.icePeak': '风暴锋面中机翼结冰达到 {p}%', 'ev.iceShed': '机翼正在除冰 — 剩余 {p}%', 'crash.water': '坠入海中', 'crash.gear': '机腹迫降 — 起落架未放下', 'crash.sink': '重着陆 — 下沉率 {v} 米/秒',
      'crash.bank': '翼尖触地 — 坡度 {v}°', 'crash.terrain': '撞上山体', 'crash.runway': '重着陆 — 起落架在 {v} 米/秒下沉率下折断', 'crash.structure': '过载导致机体解体', 'crash.rough': '在崎岖地面迫降',
      'part.sink': '下沉率', 'part.center': '中线偏离', 'part.zone': '接地区域', 'part.speed': '接地速度', 'part.bank': '机翼水平', 'dir.right': '右', 'dir.left': '左',
      'pay.base': '合同基础报酬', 'pay.time': '时间奖励', 'pay.landing': '着陆评级 {g} 奖励', 'pay.gates': '光环精准奖励（{n}/{t}）', 'pay.surge': '极光涌动奖励（{n} 个光环）', 'pay.drop': '空投精度奖励', 'pay.divert': '备降扣款',
      'pay.fuel': '燃油与地勤费', 'pay.void': '合同作废 — 飞机未能抵达', 'pay.total': '本次总收入', 'pay.bank': '结算后积分', 'pay.timeOver': '超时扣款', 'pay.damage': '机体损伤扣款',
      'db.title': '飞行记录仪', 'db.sub': '航次报告', 'db.route': '航迹图', 'db.graph': '高度与速度', 'db.grade': '着陆评级', 'db.events': '飞行事件', 'db.pay': '报酬明细', 'db.feats': '新获成就',
      'db.next': '后续合同', 'db.board': '回车 — 返回航线板', 'db.crashTitle': '事故说明', 'db.alt': '高度 英尺', 'db.spd': '节', 'db.par': '标准', 'db.diverted': '已备降',
      'db.crashed': '合同失败', 'db.noFeats': '本次飞行没有新成就', 'db.newRank': '军衔晋升 — {r}', 'db.touchdown': '接地报告', 'db.cleanFlight': '干净利落', 'db.score': '得分 {n}/100',
      'db.crashedAt': '飞机损毁于 {ap} 附近', 'db.summary': '{from} 至 {to}', 'db.timeUsed': '飞行用时', 'hg.title': '机库与改装', 'hg.fuel': '燃油规划', 'hg.fuelLoad': '燃油装载',
      'hg.fuelNote': '油少爬升快，油多更从容。实际消耗按每 1% 收 1.2 积分，另加 10 积分地勤费。', 'hg.cap': '油箱容量', 'hg.selected': '当前合同', 'hg.routeDist': '航线距离', 'hg.estBurn': '预计耗油',
      'hg.margin': '到达余油', 'hg.repair': '机体维修', 'hg.dmg': '机体损伤', 'hg.repairBtn': '维修', 'hg.fixed': '机体完好', 'hg.stats': '飞机与生涯', 'hg.owned': '已装配', 'hg.buy': '购买',
      'hg.back': 'ESC — 返回航线板', 'hg.credits': '积分', 'hg.poor': '积分不足', 'st.power': '引擎功率', 'st.brakes': '制动力', 'st.lamps': '夜航灯', 'st.deice': '机翼除冰',
      'st.flights': '飞行架次', 'st.landings': '着陆次数', 'st.pay': '生涯总收入', 'st.best': '最佳着陆', 'st.standard': '标准', 'st.enhanced': '强化', 'st.fitted': '已装配', 'st.none': '无',
      'ft.title': '飞行日志与成就', 'ft.rank': '飞行员军衔', 'ft.progress': '距下一军衔', 'ft.list': '成就列表', 'ft.back': 'ESC — 返回航线板', 'ft.unlocked': '已解锁 {n} / {t}',
      'ft.max': '已达最高军衔', 'ft.nextRank': '下一级：{r}', 'ps.title': '已暂停', 'ps.resume': 'P — 继续飞行', 'ps.restart': 'R — 重新开始', 'ps.abort': 'X — 放弃并返回航线板',
      'ps.controls': '飞行操作', 'ps.look': '按住鼠标拖动可环视飞机。', 'ps.contract': '当前合同', 'ps.lang': 'L — 切换语言', 'ui.sndOn': '声音开', 'ui.sndOff': '声音关', 'ui.bigmap': '战术地图',
      'ui.bigmapClose': 'M — 关闭地图'
    }
  };
  AP.I18N = S;
  // L(key, args): translate in the active language; unknown keys fall back to English and then the key itself.
  AP.L = function (key, args) {
    let s = S[AP.lang][key];
    if (s === undefined) s = S.en[key];
    if (s === undefined) return key;
    if (args) s = s.replace(/\{(\w+)\}/g, (m, k) => (args[k] !== undefined ? args[k] : m));
    return s;
  };
  // D(obj): pick the active language from a {en, zh} data object.
  AP.D = function (obj) { return obj ? (obj[AP.lang] || obj.en || '') : ''; };
})(window.AP);
