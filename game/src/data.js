// AURORA POST — data.js
// Hand-authored world: island lobes [x, z, radius, peakHeight] in metres (x = east, z = south, north = -z).
// Also holds airstrips, towns, lighthouses, turbines, radio masts, contracts, hangar refits, feats and ranks.
// Exports: AP.DATA — MAP_HALF, LOBES, SHALLOW, AIRPORTS, TOWNS, LIGHTHOUSES, TURBINES, MASTS, CONTRACTS,
// UPGRADES, FEATS, RANKS, STAGE, BINGO_PCT, START_UNLOCK, TANK_L.
'use strict';
(function (AP) {
  const D = {};
  D.MAP_HALF = 6800;              // world half-extent used by maps and terrain grid
  D.START_UNLOCK = 3;             // first three contracts are open at the start of a career
  D.BINGO_PCT = 15;               // fuel bingo threshold (%)
  D.TANK_L = 100;                 // fuel capacity scale at 100% load

  // ---- Island massifs: overlapping rounded lobes fuse into ridged islands with irregular coasts ----
  D.LOBES = [
    // Havenport (home island, south-east)
    [760, 3860, 880, 62], [1260, 3740, 760, 92], [1120, 4250, 640, 58], [1560, 4060, 480, 46], [980, 3420, 520, 74], [520, 3620, 480, 60],
    // Kestrel Cay (north-east)
    [2320, -2460, 740, 125], [2760, -2140, 620, 105], [2470, -1880, 430, 70], [2020, -2680, 430, 86], [2950, -2650, 420, 80],
    // Skarn Shelf (snowbound mountain west of centre)
    [-2950, -700, 980, 370], [-2520, -320, 700, 265], [-3350, -220, 660, 250], [-2900, 80, 520, 180], [-3250, -950, 520, 210],
    // Lowmoor (south-west)
    [-2600, 3200, 980, 105], [-2050, 3000, 720, 86], [-3200, 2880, 700, 140], [-2500, 3700, 640, 72], [-2900, 3350, 420, 90],
    // Drift Atoll (east) and its lighthouse islet
    [4200, 1100, 620, 58], [4540, 900, 380, 42], [3860, 1360, 360, 32], [4950, 820, 210, 34],
    // Frosthollow (north-west, cold)
    [-3100, -3000, 850, 150], [-2700, -3300, 620, 135], [-3500, -2700, 600, 175], [-3300, -3600, 480, 105], [-2900, -2750, 420, 110],
    // Gull Rock (lighthouse islet on the Havenport-Kestrel run) and its neighbours
    [2150, 320, 280, 78], [2460, 150, 150, 34], [1800, 900, 260, 58],
    // Scenic outer islets, lighthouses and villages
    [300, -700, 430, 115], [-800, 1500, 480, 122], [-700, -2500, 350, 88], [3300, 2600, 430, 82], [-1400, 800, 300, 76],
    [700, -1400, 370, 98], [5300, 2400, 260, 50], [-4800, 1200, 380, 92], [-4600, -2200, 360, 102], [2880, -1850, 160, 40],
    [3950, 500, 210, 44], [-1500, -1500, 170, 36]
  ];
  // Largest lobes feed the sea shader's shallow-water / foam ring uniforms (kept to 8 for speed).
  D.SHALLOW = [[760, 3860, 880], [2320, -2460, 740], [-2950, -700, 980], [-2600, 3200, 980], [4200, 1100, 620],
    [-3100, -3000, 850], [2150, 320, 280], [2880, -1850, 160]];

  // ---- Airstrips. hdg = landing / take-off direction (deg clockwise from north). elev is computed by terrain.js ----
  D.AIRPORTS = [
    { id: 'haven', name: { en: 'Havenport', zh: '港湾镇' }, x: 900, z: 3900, hdg: 22, len: 880, wid: 34, town: { en: 'Havenport', zh: '港湾镇' } },
    { id: 'kestrel', name: { en: 'Kestrel Cay', zh: '红隼礁' }, x: 2500, z: -2300, hdg: 352, len: 620, wid: 36, town: { en: 'Kestrel', zh: '红隼镇' } },
    { id: 'skarn', name: { en: 'Skarn Shelf', zh: '斯卡恩台地' }, x: -2900, z: -500, hdg: 128, len: 500, wid: 24, town: { en: 'Skarn', zh: '斯卡恩' } },
    { id: 'lowmoor', name: { en: 'Lowmoor', zh: '低沼镇' }, x: -2600, z: 3100, hdg: 68, len: 760, wid: 34, town: { en: 'Lowmoor', zh: '低沼镇' } },
    { id: 'drift', name: { en: 'Drift Atoll', zh: '浮冰环礁' }, x: 4200, z: 1100, hdg: 38, len: 440, wid: 24, town: { en: 'Drift', zh: '浮冰站' } },
    { id: 'frost', name: { en: 'Frosthollow', zh: '霜谷' }, x: -3100, z: -3100, hdg: 118, len: 640, wid: 28, town: { en: 'Frosthollow', zh: '霜谷' } }
  ];

  // ---- Lit towns and villages. n = number of street/window light sprites; glow = soft amber bloom strength ----
  D.TOWNS = [
    // Havenport (home island) — dense town lights read behind the runway in the title shot
    { x: 860, z: 3330, r: 190, n: 132, glow: 1.0 }, { x: 560, z: 3540, r: 145, n: 62, glow: 0.7 }, { x: 1140, z: 3340, r: 110, n: 34, glow: 0.55 },
    // Kestrel Cay — main village west of the strip, harbour town east, hillside hamlets (all visible on approach and in flight)
    { x: 2070, z: -2520, r: 155, n: 78, glow: 1.0 }, { x: 2710, z: -2090, r: 125, n: 62, glow: 0.95 },
    { x: 2985, z: -2170, r: 95, n: 34, glow: 0.6 }, { x: 2260, z: -2080, r: 80, n: 28, glow: 0.5 },
    { x: -3260, z: -430, r: 110, n: 24, glow: 0.6 },
    { x: -2330, z: 3330, r: 170, n: 58, glow: 1 }, { x: -2870, z: 2960, r: 95, n: 18, glow: 0.4 },
    { x: 4400, z: 1040, r: 125, n: 34, glow: 0.8 },
    { x: -2880, z: -3010, r: 125, n: 34, glow: 0.8 }, { x: -3350, z: -3270, r: 85, n: 14, glow: 0.4 },
    { x: 300, z: -700, r: 120, n: 28, glow: 0.7 }, { x: -800, z: 1500, r: 140, n: 34, glow: 0.8 },
    { x: -700, z: -2500, r: 100, n: 16, glow: 0.4 }, { x: 3300, z: 2600, r: 120, n: 20, glow: 0.5 },
    { x: 700, z: -1400, r: 100, n: 18, glow: 0.5 }, { x: -1400, z: 800, r: 85, n: 12, glow: 0.3 },
    // Hamlets on the islands of the Havenport–Kestrel run (Gull Rock lighthouse rock and its neighbours), dense enough
    // that the snow islands in the flight shot read as inhabited coastlines with warm clusters below the aurora
    { x: 2090, z: 420, r: 76, n: 32, glow: 0.6 }, { x: 1825, z: 935, r: 86, n: 34, glow: 0.6 },
    { x: 2300, z: 255, r: 58, n: 18, glow: 0.5 }
  ];

  // Lit harbours and moored boats: boat/street lamps are scattered over open water within r of (x, z) that is
  // still close to shore, so coastal villages get a warm (and sometimes cool-white) harbour glow.
  D.HARBORS = [
    { x: 3335, z: -2030, r: 80, n: 28 },   // Kestrel east harbour, right of the approach
    { x: 2780, z: -1520, r: 110, n: 32 },  // boats off Kestrel's south coast
    { x: 1965, z: 490, r: 66, n: 18 },     // Gull Rock moorings
    { x: 1660, z: 900, r: 74, n: 18 },     // boats off the near islet
    { x: 1280, z: 3080, r: 90, n: 20 },    // Havenport north bay
    { x: -800, z: 1680, r: 80, n: 16 },    // boats off the west-coast village
    { x: 2830, z: 2360, r: 90, n: 14 }     // outer south-east islet
  ];

  // ---- Lighthouses: rotating beam + warm lantern room. Ground height computed by terrain.js ----
  D.LIGHTHOUSES = [
    { id: 'gull', x: 2150, z: 320, phase: 0.5, name: { en: 'Gull Rock Light', zh: '鸥岩灯塔' } },
    { id: 'kestrel', x: 2880, z: -1850, phase: 1.0, name: { en: 'Kestrel East Light', zh: '红隼东灯塔' } },
    { id: 'drift', x: 4950, z: 820, phase: 4.0, name: { en: 'Drift Atoll Light', zh: '浮冰灯塔' } }
  ];
  // Wind turbines on Lowmoor's ridge, radio masts with red obstruction beacons
  D.TURBINES = [{ x: -3140, z: 2790 }, { x: -3010, z: 2725 }, { x: -2880, z: 2685 }];
  D.MASTS = [{ x: 640, z: 3980, h: 82 }, { x: -2760, z: -3120, h: 64 }, { x: -2440, z: 3040, h: 58 }];

  // ---- Cargo classes: real handling rules per contract ----
  D.CARGO = {
    letters: { name: { en: 'Letters', zh: '信件' }, short: { en: 'LETTERS', zh: '信件' }, desc: { en: 'Standard mail sacks — no handling bonus or penalty.', zh: '普通邮袋——无额外奖惩。' } },
    medicine: { name: { en: 'Medicine (fragile)', zh: '药品（易碎）' }, short: { en: 'MED', zh: '药品' }, fragile: true, desc: { en: 'Fragile: hard landings or heavy turbulence cut pay.', zh: '易碎：重着陆或剧烈颠簸会扣减报酬。' } },
    fish: { name: { en: 'Fish (perishable)', zh: '鲜鱼（易腐）' }, short: { en: 'FISH', zh: '鲜鱼' }, perish: true, desc: { en: 'Perishable: bonus decays with flight time.', zh: '易腐：奖励随飞行时间递减。' } },
    parts: { name: { en: 'Machine parts (heavy)', zh: '机械零件（重货）' }, short: { en: 'PARTS', zh: '零件' }, heavy: true, desc: { en: 'Heavy: slower climb and +10% fuel burn.', zh: '重货：爬升更慢，油耗 +10%。' } },
    fireworks: { name: { en: 'Fireworks (volatile)', zh: '烟花（易燃）' }, short: { en: 'FIREWORKS', zh: '烟花' }, volatile: true, desc: { en: 'Volatile: bonus if delivered without wing icing.', zh: '易燃：机翼未结冰送达可获奖励。' } }
  };
  // ---- NAV beacons: VOR-style stations at each island airport (tune with N) ----
  D.NAV = [
    { id: 'haven', ap: 'haven', letter: 'H', morse: '....', x: 900, z: 3900, name: { en: 'Havenport VOR', zh: '港湾镇导航台' } },
    { id: 'kestrel', ap: 'kestrel', letter: 'K', morse: '-.-', x: 2500, z: -2300, name: { en: 'Kestrel Cay VOR', zh: '红隼礁导航台' } },
    { id: 'lowmoor', ap: 'lowmoor', letter: 'L', morse: '.-..', x: -2600, z: 3100, name: { en: 'Lowmoor VOR', zh: '低沼导航台' } },
    { id: 'skarn', ap: 'skarn', letter: 'S', morse: '...', x: -2900, z: -500, name: { en: 'Skarn Shelf VOR', zh: '斯卡尔导航台' } },
    { id: 'drift', ap: 'drift', letter: 'D', morse: '-..', x: 4200, z: 1100, name: { en: 'Drift Atoll VOR', zh: '浮冰导航台' } },
    { id: 'frost', ap: 'frost', letter: 'F', morse: '..-.', x: -3100, z: -3100, name: { en: 'Frosthollow VOR', zh: '霜谷导航台' } }
  ];

  // ---- Contracts (sorties). Wind direction is where the wind comes FROM (aviation convention). ----
  D.CONTRACTS = [
    {
      id: 'first-light', cargoType: 'letters', type: 'gates', from: 'haven', to: 'kestrel', gates: 5, drops: [],
      pay: 480, par: 320, cargo: 180, wind: { dir: 250, kt: 6 }, bend: 420,
      storm: { x: -2300, z: 520, r: 1400, intensity: 0.55, drift: [0, 0] },
      name: { en: 'First Light Run', zh: '破晓首航' },
      desc: { en: 'Carry the evening mail north through five aurora gates to Kestrel Cay. Mind the storm front off the port wing.',
        zh: '载着傍晚的第一袋邮件向北穿过五道极光闸门，抵达红隼礁。留意左舷外的风暴锋面。' }
    },
    {
      id: 'lowmoor-drop', cargoType: 'medicine', type: 'drop', from: 'haven', to: 'lowmoor', gates: 3, drops: [{ t: 0.68, x: -2330, z: 3330 }],
      pay: 560, par: 300, cargo: 220, wind: { dir: 300, kt: 9 }, bend: -360, storm: null,
      name: { en: 'Lowmoor Drop', zh: '低沼空投' },
      desc: { en: 'Bank west along the coast and drop the medical pouch inside the lit zone at Lowmoor. Low, slow and on target.',
        zh: '沿西海岸转向，在低沼镇灯光区内投下医疗邮包。又低又稳，正中目标。' }
    },
    {
      id: 'keepers-relief', cargoType: 'fish', type: 'lighthouse', from: 'kestrel', to: 'drift', gates: 3, drops: [],
      pay: 640, par: 310, cargo: 160, wind: { dir: 40, kt: 11 }, bend: -380, storm: null,
      name: { en: "Keeper's Relief", zh: '灯塔补给' },
      desc: { en: 'Night relief for the Drift Atoll light: lamps, letters and a hot meal. Land on the short 440-metre strip beside the beam.',
        zh: '为浮冰灯塔送去灯油、信件与热饭。降落在光束旁仅 440 米的短跑道上。' }
    },
    {
      id: 'aurora-circuit', cargoType: 'letters', type: 'gates', from: 'kestrel', to: 'lowmoor', gates: 6, drops: [],
      pay: 720, par: 360, cargo: 200, wind: { dir: 320, kt: 10 }, bend: 480, storm: null,
      name: { en: 'Aurora Circuit', zh: '极光环线' },
      desc: { en: 'A sweeping six-gate circuit across the heart of the archipelago, from Kestrel Cay to the Lowmoor coast.',
        zh: '六道极光闸门横贯群岛腹地，从红隼礁一路飞到低沼海岸。' }
    },
    {
      id: 'storm-front', cargoType: 'parts', type: 'storm', from: 'lowmoor', to: 'frost', gates: 4, drops: [],
      pay: 880, par: 330, cargo: 240, wind: { dir: 20, kt: 14 }, bend: -420,
      storm: { x: -1500, z: 200, r: 1700, intensity: 1.0, drift: [-2.2, 0.8] },
      name: { en: 'Storm Front Express', zh: '风暴快线' },
      desc: { en: 'The front is moving. Ice will build on the wings: descend low to shed it, or fit de-ice boots before you go.',
        zh: '锋面正在移动，机翼会不断结冰：下降高度除冰，或者先到机库装上除冰套。' }
    },
    {
      id: 'skarn-precision', cargoType: 'medicine', type: 'precision', from: 'frost', to: 'skarn', gates: 3, drops: [],
      pay: 840, par: 300, cargo: 140, wind: { dir: 150, kt: 8 }, bend: 350, storm: null,
      name: { en: 'Skarn Shelf Precision', zh: '雪岭精准降落' },
      desc: { en: 'A 500-metre shelf cut into a snowbound ridge. Keep it centred and make the touchdown whisper-soft.',
        zh: '海拔极高的雪山台地，跑道仅 500 米。保持中线，让接地轻如落雪。' }
    },
    {
      id: 'bingo-drift', cargoType: 'fish', type: 'gates', from: 'skarn', to: 'drift', gates: 4, drops: [],
      pay: 760, par: 290, cargo: 150, wind: { dir: 220, kt: 13 }, bend: -480,
      storm: { x: -500, z: 300, r: 1300, intensity: 0.5, drift: [0, 0] },
      name: { en: 'Bingo over Drift', zh: '浮冰环礁告急' },
      desc: { en: 'A long overwater leg into a headwind. Watch the gauge: if it reads BINGO, press V and divert to the nearest lit strip.',
        zh: '逆风长距离跨海。盯紧油表：一旦燃油告急，按 V 备降到最近的灯光跑道。' }
    },
    {
      id: 'night-owl', cargoType: 'letters', type: 'storm', from: 'haven', to: 'frost', gates: 5, drops: [],
      pay: 940, par: 340, cargo: 210, wind: { dir: 350, kt: 12 }, bend: 440,
      storm: { x: -700, z: -300, r: 1600, intensity: 0.85, drift: [1.4, -0.8] },
      name: { en: 'Night Owl Charter', zh: '夜枭包机' },
      desc: { en: 'A charter across the whole coast with a live front crossing your track. De-ice boots or a cool head both work.',
        zh: '横跨整条海岸线的包机航线，活动锋面正切过航路。除冰套或冷静的头脑都管用。' }
    },
    {
      id: 'twin-drops', cargoType: 'medicine', type: 'drop', from: 'kestrel', to: 'haven', gates: 3, drops: [{ t: 0.34, x: 1780, z: 940 }, { t: 0.72, x: 1050, z: 3520 }],
      pay: 700, par: 290, cargo: 260, wind: { dir: 280, kt: 8 }, bend: -340, storm: null,
      name: { en: 'Twin Drops', zh: '双点空投' },
      desc: { en: 'Two pouches, two drops and one sweeping return leg to Havenport. Line up each lit zone before you slow down.',
        zh: '两袋邮件、两次空投，再沿大弧线返回港湾镇。减速前先把每个灯光区对准。' }
    },
    {
      id: 'grand-circuit', cargoType: 'parts', type: 'gates', from: 'lowmoor', to: 'kestrel', gates: 7, drops: [],
      pay: 1100, par: 400, cargo: 230, wind: { dir: 310, kt: 11 }, bend: 420,
      storm: { x: -1300, z: 500, r: 1800, intensity: 0.9, drift: [0.8, -1.2] },
      name: { en: 'The Grand Circuit', zh: '环岛大环线' },
      desc: { en: 'Every light on the coast is watching. Seven gates, one storm front and the long run home to Kestrel Cay.',
        zh: '海岸上的每一盏灯都在看着你：七道闸门、一片风暴锋面，以及飞回红隼礁的漫长归途。' }
    },
    {
      id: 'polar-dawn', cargoType: 'fish', type: 'dawn', from: 'frost', to: 'haven', gates: 5, drops: [],
      pay: 1250, par: 235, cargo: 240, wind: { dir: 70, kt: 9 }, bend: -460, storm: null, dawn: true,
      name: { en: 'Polar Dawn', zh: '极地破晓' },
      desc: { en: 'The first mail flight of the dawn: a tight deadline race from Frosthollow to Havenport under a warming pink-and-amber horizon. Fast, smooth, early.',
        zh: '破晓时分的第一班邮机：在粉橙渐亮的天际线下，从霜谷限时飞抵港湾镇。又快、又稳、赶在时限之前。' }
    },
    {
      id: 'aurora-cascade', cargoType: 'fireworks', type: 'surge', from: 'drift', to: 'kestrel', gates: 5, drops: [],
      pay: 1050, par: 420, cargo: 190, wind: { dir: 200, kt: 10 }, bend: 240, storm: null, surgeLock: 0.92,
      name: { en: 'Aurora Cascade', zh: '极光涌动链' },
      desc: { en: 'The sky is locked at surge peak: five gates that only count while the aurora is blazing. Ride the cascade — every gate pays a surge bonus.',
        zh: '天空锁定在涌动峰值：五道闸门仅在极光炽烈时才算数。乘上涌动链——每一道闸门都附带涌动奖励。' }
    }
,
    {
      id: 'aurora-crown', cargoType: 'fireworks', type: 'finale', finale: true, from: 'kestrel', to: 'haven', gates: 4, drops: [{ t: 0.34, x: 1780, z: 940, }, { t: 0.72, x: 1050, z: 3520 }],
      pay: 1500, par: 380, cargo: 280, wind: { dir: 260, kt: 10 }, bend: -360, storm: { x: -300, z: 1400, r: 1500, intensity: 0.75, drift: [0.8, -0.6] }, surgeLock: 0.9,
      name: { en: 'Aurora Crown', zh: '极光之冠' },
      desc: { en: 'The finale: a long mail run under a locked aurora surge — storm cells, a drifting front, VESPER on your wing and two drops before a graded landing at Havenport.',
        zh: '终章：锁定极光涌动下的长途邮路——风暴单体、漂移锋面、并肩的暮星号，两次空投后降落港湾镇接受评级。' }
    }
  ];

  // ---- Flight School: five guided in-flight lessons (reusing contracts as sandboxes; steps tick off live) ----
  D.LESSONS = [
    { id: 'takeoff', name: { en: '01 · First Takeoff', zh: '01 · 第一次起飞' }, reward: 60, contract: 0, setup: 'runway',
      desc: { en: 'Hold Up / W to open the throttle and lift off, then climb into the night sky.', zh: '按住 ↑ / W 加油门并离地，然后爬升进入夜空。' },
      steps: [{ id: 'thr', key: 'ls.takeoff.s1' }, { id: 'lift', key: 'ls.takeoff.s2' }, { id: 'climb', key: 'ls.takeoff.s3' }] },
    { id: 'gates', name: { en: '02 · Aurora Gates', zh: '02 · 穿越光环' }, reward: 70, contract: 3, setup: 'gates',
      desc: { en: 'Thread two glowing aurora gates in a row to learn the mail route.', zh: '连续穿过两道光环，熟悉邮路闸门的节奏。' },
      steps: [{ id: 'gate1', key: 'ls.gates.s1' }, { id: 'gate2', key: 'ls.gates.s2' }] },
    { id: 'storm', name: { en: '03 · Icing & Storm', zh: '03 · 结冰与风暴' }, reward: 80, contract: 4, setup: 'storm',
      desc: { en: 'Climb in the storm front until ice builds, then descend low to shed it.', zh: '在风暴锋面中爬升让机翼结冰，再下降到低空除冰。' },
      steps: [{ id: 'iceUp', key: 'ls.storm.s1' }, { id: 'iceShed', key: 'ls.storm.s2' }] },
    { id: 'landing', name: { en: '04 · Crosswind Landing', zh: '04 · 侧风着陆' }, reward: 90, contract: 0, setup: 'landing',
      desc: { en: 'Ride the glide path into gusty Kestrel Cay and make a clean touchdown.', zh: '沿着下滑道进入阵风中的红隼礁，完成一次漂亮着陆。' },
      steps: [{ id: 'glide', key: 'ls.landing.s1' }, { id: 'land', key: 'ls.landing.s2' }] },
    { id: 'emergency', name: { en: '05 · Emergency Drill', zh: '05 · 应急演练' }, reward: 80, contract: 0, setup: 'emergency',
      desc: { en: 'An engine sputters mid-cruise: ease the throttle below 55% to recover, then stay airborne.', zh: '巡航中引擎喘振：把油门收到 55% 以下恢复动力，然后保持飞行。' },
      steps: [{ id: 'sputter', key: 'ls.emergency.s1' }, { id: 'safe', key: 'ls.emergency.s2' }] }
  ];

  // ---- Letters: one named mail letter carried by each contract (story arc + debrief wax-seal + Letters album) ----
  D.LETTERS = [
    { title: { en: 'The Lighthouse Keeper’s Recipe', zh: '守塔人的食谱' }, from: { en: 'Maren Holt, Kestrel Bakery', zh: '玛伦·霍尔特，红隼面包房' }, to: { en: 'Old Tomas, Kestrel East Light', zh: '老托马斯，红隼东灯塔' },
      story: { en: 'A card of sourdough starter and a promise to keep the lamp lit through the equinox gales.', zh: '一张酸面包酵种配方，还有一起守灯度过春分风暴的约定。' },
      thanks: { en: '“Tell the pilot the bread was still warm. The light will burn bright tonight.”', zh: '“告诉飞行员，面包还是温的。今晚的灯会一直亮着。”' } },
    { title: { en: 'A Prescription for Lowmoor', zh: '寄往低沼的处方' }, from: { en: 'Dr. Ilse Vane, Havenport Clinic', zh: '伊尔丝·瓦恩医生，港湾镇诊所' }, to: { en: 'The Aker family, Lowmoor', zh: '低沼的阿克尔一家' },
      story: { en: 'Winter tonic and a hand-drawn get-well card from the whole harbour school.', zh: '一瓶冬季药水，还有港湾学校孩子们手绘的康复贺卡。' },
      thanks: { en: '“Little Nils slept through the night. Thank you for flying low and slow.”', zh: '“小尼尔斯一觉睡到了天亮。谢谢你飞得又低又稳。”' } },
    { title: { en: 'Lamp Oil & Letters for Drift', zh: '给浮冰灯塔的灯油与信' }, from: { en: 'Coast Light Board', zh: '海岸灯塔委员会' }, to: { en: 'Keeper Ansel, Drift Atoll', zh: '安塞尔守塔人，浮冰环礁' },
      story: { en: 'A service ledger, a new wick, and three stamped postcards for the keeper’s collection.', zh: '一本检修记录、一根新灯芯，还有三张盖好戳的明信片。' },
      thanks: { en: '“Every ship on the atoll saw the beam spin tonight. Worth the short runway.”', zh: '“今晚环礁上的每艘船都看见了光束。这条短跑道值了。”' } },
    { title: { en: 'Aurora Postcards', zh: '极光明信片' }, from: { en: 'Class 4B, Kestrel School', zh: '红隼学校四年级乙班' }, to: { en: 'Pen pals across Lowmoor', zh: '低沼各地的笔友' },
      story: { en: 'Twenty hand-coloured postcards painted from the schoolyard during the last aurora.', zh: '二十张手绘明信片，画的是上次极光时校园里看到的夜空。' },
      thanks: { en: '“Our pen pals pinned every card above their desks. The whole coast is connected.”', zh: '“笔友把每张明信片都钉在了课桌上。整条海岸连在了一起。”' } },
    { title: { en: 'Frosthollow Weather Log', zh: '霜谷气象日志' }, from: { en: 'Stormwatch Station', zh: '风暴观测站' }, to: { en: 'Frosthollow Signal Hut', zh: '霜谷信号小屋' },
      story: { en: 'Barometer readings from the moving front, sealed in oilcloth against the ice.', zh: '活动锋面的气压读数，用油布仔细包好以防结冰。' },
      thanks: { en: '“Your drop landed square in the light. The forecast went out on time.”', zh: '“你的投递正好落在灯光区。预报准时发出了。”' } },
    { title: { en: 'The Skarn Sketchbook', zh: '斯卡尔速写本' }, from: { en: 'Anselm the Cartographer', zh: '制图师安塞尔姆' }, to: { en: 'The Skarn Shelf Refuge', zh: '斯卡尔雪岭避难所' },
      story: { en: 'Fresh charts of the snow shelf, with a margin note about the 500-metre strip.', zh: '最新的雪岭台地海图，页边还写着关于 500 米跑道的提醒。' },
      thanks: { en: '“Every line was drawn true. The refuge wall looks a little less lonely now.”', zh: '“每一条线都画得准极了。避难所的墙上不再那么冷清。”' } },
    { title: { en: 'Drift Atoll Supply Roster', zh: '浮冰环礁补给清单' }, from: { en: 'Havenport Harbour Office', zh: '港湾镇港务局' }, to: { en: 'Drift Atoll Co-op', zh: '浮冰环礁合作社' },
      story: { en: 'Ration cards and seed packets for the spring planting, plus a fuel chit for the generator.', zh: '春季播种用的配给卡和种子袋，还有一张发电机燃油凭条。' },
      thanks: { en: '“We made it on the last of the tank. The seeds are already in the ground.”', zh: '“靠着最后一点油我们撑过来了。种子已经下地了。”' } },
    { title: { en: 'Night Owl’s Love Letter', zh: '夜枭的情书' }, from: { en: 'Jonas, Havenport Post Room', zh: '约纳斯，港湾镇邮件室' }, to: { en: 'Elsa, Frosthollow', zh: '艾尔莎，霜谷' },
      story: { en: 'A sealed envelope with a sprig of dried heather tucked beneath the flap.', zh: '一封封好的信，封口下还夹着一小枝干石楠。' },
      thanks: { en: '“I read it twice before the stove. He remembered the heather. Write back soon.”', zh: '“我在炉火前读了两遍。他还记得石楠。快点回信啊。”' } },
    { title: { en: 'Two Parcels, Two Towns', zh: '两袋邮件，两座小镇' }, from: { en: 'Kestrel Fibre Guild', zh: '红隼织造行会' }, to: { en: 'Havenport & Lowmoor weavers', zh: '港湾镇与低沼的织工' },
      story: { en: 'Skeins of dyed wool in two pouches, one for each guild hall on the return leg.', zh: '两袋染色毛线分装两个邮包，返程途中各送一座会馆。' },
      thanks: { en: '“Both halls dyed their looms the same deep teal. A matching set, from the sky.”', zh: '“两座会馆把织机都染成了同样的深青色。像是一对从天上送来的礼物。”' } },
    { title: { en: 'The Grand Ledger', zh: '大环线总账' }, from: { en: 'Aurora Post Headquarters', zh: '极光邮政总局' }, to: { en: 'Every island postmaster', zh: '各岛邮政所长' },
      story: { en: 'The season’s route tallies, stamped and signed by the whole night shift.', zh: '本季度的航路统计，由整个夜班盖章签字。' },
      thanks: { en: '“Seven gates, one storm, and a perfect ledger. The coast has never been closer.”', zh: '“七道光环、一片风暴，还有一本完美的账册。海岸从未如此紧密。”' } },
    { title: { en: 'The First Dawn Post', zh: '破晓第一班邮' }, from: { en: 'Havenport Dawn Watch', zh: '港湾镇破晓守望队' }, to: { en: 'Frosthollow School', zh: '霜谷学校' },
      story: { en: 'The first letter of the new day: news, a timetable, and a pressed sunrise petal.', zh: '新一天的第一封信：近况、一张时刻表，还有一片压平的晨光花瓣。' },
      thanks: { en: '“You beat the sun to Frosthollow. The children cheered the plane in.”', zh: '“你比太阳更早抵达霜谷。孩子们欢呼着迎接飞机。”' } },
    { title: { en: 'The Cascade Confession', zh: '涌动链上的告白' }, from: { en: 'A shy lighthouse apprentice', zh: '腼腆的灯塔学徒' }, to: { en: 'The Drift Atoll baker', zh: '浮冰环礁的面包师' },
      story: { en: 'Written by aurora light while the whole sky burned green and violet over the gates.', zh: '是在整片天空被光环染成绿紫时，借着极光写下的。' },
      thanks: { en: '“The answer is yes. And yes, she said yes under the same lights.”', zh: '“答案是愿意。对，她也在同一片极光下说了愿意。”' } }
,
    { title: { en: 'The Crown Seal', zh: '王冠火漆印' }, from: { en: 'The Coast Postmasters', zh: '海岸各岛邮政所长' }, to: { en: 'Every pilot of the night mail', zh: '每一位夜航邮机飞行员' },
      story: { en: 'A hand-pressed amber seal and a single line: “For the one who flew the whole coast before dawn.”', zh: '一枚手工压制的琥珀色火漆印，只写了一行字：“献给在破晓前飞完整条海岸的人。”' },
      thanks: { en: '“The Crown stays with the crew who threaded storm, festival and rival alike. Thank you, Wren too.”', zh: '“这顶王冠属于穿越风暴、庆典与对手的机组。也谢谢你，Wren。”' } }
  ];

  // ---- Hangar refits (single-purchase upgrades) ----
  // Five upgrade lines x three tiers (0..3). Each tier has a real wired effect:
  //   engine -> +6% thrust/climb & cooler cruise per tier; gear -> +10% braking, +5% touchdown-zone window, lighter rough drag;
  //   deice  -> -26% ice build per tier, faster shedding; tanks -> +12% fuel capacity per tier;
  //   lamps  -> +2.5 m gate capture radius & +1% gate pay per tier (Radio & Lights)
  D.UPGRADES = [
    { id: 'engine', costs: [320, 560, 860], name: { en: 'Engine', zh: '引擎' },
      desc: { en: 'I–III: +6% thrust & climb per tier, cooler cruise, brighter prop arc.', zh: 'I–III 级：每级推力与爬升 +6%，巡航更凉，桨弧更亮。' } },
    { id: 'gear', costs: [280, 480, 760], name: { en: 'Skis & Brakes', zh: '雪橇与刹车' },
      desc: { en: 'I–III: +10% braking per tier, +5% touchdown-zone window, lighter rough-ground drag, coloured skis.', zh: 'I–III 级：每级制动 +10%、接地区域窗口 +5%，崎岖地面阻力更小，雪橇换色。' } },
    { id: 'deice', costs: [300, 520, 820], name: { en: 'De-ice Coils', zh: '除冰线圈' },
      desc: { en: 'I–III: −26% ice build per tier and faster shedding below the cloud deck.', zh: 'I–III 级：每级结冰速度 −26%，云底以下除冰更快。' } },
    { id: 'tanks', costs: [260, 460, 740], name: { en: 'Long-Range Tank', zh: '远程油箱' },
      desc: { en: 'I–III: +12% fuel capacity per tier on the belly tank pods.', zh: 'I–III 级：机腹油箱每级提升 12% 燃油容量。' } },
    { id: 'lamps', costs: [240, 420, 680], name: { en: 'Radio & Lights', zh: '电台与航灯' },
      desc: { en: 'I–III: +2.5 m gate capture radius & +1% gate pay per tier, antenna mast and brighter lamps.', zh: 'I–III 级：每级光环捕获半径 +2.5 米、光环报酬 +1%，加装天线桅杆与更亮航灯。' } }
  ];

  // ---- Feats (achievements) & ranks ----
  D.FEATS = [
    { id: 'first_light', name: { en: 'First Light', zh: '初航' }, desc: { en: 'Deliver your first mail contract.', zh: '完成你的第一份邮件合同。' } },
    { id: 'greased', name: { en: 'Greased', zh: '丝滑着陆' }, desc: { en: 'Earn an A or A+ landing grade.', zh: '获得 A 或 A+ 的着陆评级。' } },
    { id: 'gate_runner', name: { en: 'Gate Runner', zh: '穿环高手' }, desc: { en: 'Clear every aurora gate cleanly on a route with five or more.', zh: '在至少五道光环的航线上全部干净通过。' } },
    { id: 'storm_rider', name: { en: 'Storm Rider', zh: '风暴骑士' }, desc: { en: 'Complete a storm-front delivery.', zh: '完成一次风暴锋面航线。' } },
    { id: 'ice_pilot', name: { en: 'Ice Pilot', zh: '除冰专家' }, desc: { en: 'Build heavy wing ice, then shed it by descending.', zh: '机翼严重结冰后，通过下降高度成功除冰。' } },
    { id: 'bingo_land', name: { en: 'Bingo Fuel', zh: '极限油量' }, desc: { en: 'Land safely with 12% fuel or less.', zh: '在燃油不超过 12% 的情况下安全降落。' } },
    { id: 'night_owl', name: { en: 'Night Owl', zh: '夜航常客' }, desc: { en: 'Complete five contracts after dark.', zh: '完成五份夜间邮件合同。' } },
    { id: 'centurion', name: { en: 'Coast Courier', zh: '千里邮差' }, desc: { en: 'Earn 5,000 career credits.', zh: '生涯累计收入达到 5000 积分。' } },
    { id: 'vesper', name: { en: 'Vesper Slayer', zh: '超越暮星' }, desc: { en: 'Beat the rival ghost mail plane VESPER to touchdown.', zh: '在着陆前击败幽灵邮机“暮星号”。' } },
    { id: 'festival_ring', name: { en: 'Festival Flyer', zh: '庆典穿环' }, desc: { en: 'Fly through a festival burst ring during an aurora surge.', zh: '在极光涌动期间穿过一道庆典烟花环。' } },
    { id: 'pb_beat', name: { en: 'New Horizon', zh: '刷新纪录' }, desc: { en: 'Beat your personal best time on any contract.', zh: '在任意合同上刷新个人最佳时间。' } },
    { id: 'storm_landing', name: { en: 'Storm Landfall', zh: '风暴着陆' }, desc: { en: 'Complete a storm-front contract with a runway landing.', zh: '在风暴锋面合同上完成跑道着陆。' } },
    { id: 'school_grad', name: { en: 'Flight School Grad', zh: '飞行学校毕业' }, desc: { en: 'Pass all five Flight School lessons.', zh: '通过飞行学校的全部五节课程。' } },
    { id: 'letters_all', name: { en: 'Postmaster', zh: '邮政总长' }, desc: { en: 'Deliver all twelve letters to complete the album.', zh: '送达全部十二封信，集齐整本信册。' } },
    { id: 'upgrade_owner', name: { en: 'Refit Owner', zh: '全系改装' }, desc: { en: 'Own at least one tier in all five upgrade lines.', zh: '五条改装线各拥有至少一级。' } },
    { id: 'whiteout_surv', name: { en: 'Whiteout Survivor', zh: '白障幸存者' }, desc: { en: 'Fly safely through an aurora whiteout event.', zh: '安全飞越一次极光白障事件。' } },
    { id: 'tier_master', name: { en: 'Master Mechanic', zh: '首席机械师' }, desc: { en: 'Fully upgrade any line to Tier III.', zh: '将任意一条改装线升到 III 级。' } },
    { id: 'rival_crush', name: { en: 'Vesper Demolition', zh: '完胜暮星' }, desc: { en: 'Beat VESPER to touchdown by 15 seconds or more.', zh: '领先暮星号 15 秒以上完成着陆。' } },
    { id: 'aurora_crown', name: { en: 'Aurora Crown', zh: '极光之冠' }, desc: { en: 'Complete the Aurora Crown finale contract with a runway landing.', zh: '以跑道着陆完成终章合同“极光之冠”。' } },
    { id: 'coast_legend', name: { en: 'Coast Legend', zh: '海岸传奇' }, desc: { en: 'Complete all thirteen contracts of the Aurora Post career.', zh: '完成极光邮政的全部十三份合同。' } },
    { id: 'good_samaritan', name: { en: 'Good Samaritan', zh: '雪中送炭' }, desc: { en: 'Answer a distress beacon and drop emergency supplies mid-contract.', zh: '在合同途中响应遇险信标并空投应急物资。' } },
    { id: 'named_plane', name: { en: 'Naming Ceremony', zh: '命名仪式' }, desc: { en: 'Name your aircraft and paint its registration on the tail.', zh: '为你的飞机命名，并在机尾漆上注册号。' } }
  ];
  D.RANKS = [
    { xp: 0, name: { en: 'Cadet', zh: '见习飞行员' } },
    { xp: 650, name: { en: 'Mail Courier', zh: '邮政快递员' } },
    { xp: 1700, name: { en: 'Night Pilot', zh: '夜航飞行员' } },
    { xp: 3400, name: { en: 'Aurora Captain', zh: '极光机长' } },
    { xp: 6500, name: { en: 'Coast Legend', zh: '海岸传奇' } }
  ];

  // ---- Liveries: 6 pilot-selected paint schemes (free / credits / feat unlocks) ----
  D.LIVERIES = [
    { id: 'classic_red', name: { en: 'Classic Red', zh: '经典红' }, desc: { en: 'The original airmail crimson.', zh: '最初的航空邮递绯红涂装。' }, tint: [1.18, 0.46, 0.40], accent: '#ff7a66', swatch: [0.86, 0.30, 0.26], unlock: { free: true } },
    { id: 'aurora_teal', name: { en: 'Aurora Teal', zh: '极光青' }, desc: { en: 'Polished teal that catches the northern lights.', zh: '映着北极光的抛光青绿机身。' }, tint: [0.42, 1.12, 1.02], accent: '#4df0cf', swatch: [0.16, 0.72, 0.64], unlock: { cost: 220 } },
    { id: 'midnight_violet', name: { en: 'Midnight Violet', zh: '午夜紫' }, desc: { en: 'Deep violet for the quiet hours.', zh: '属于寂静深夜的深紫涂装。' }, tint: [0.58, 0.52, 1.30], accent: '#b79cff', swatch: [0.38, 0.30, 0.78], unlock: { feat: 'vesper' } },
    { id: 'rescue_orange', name: { en: 'Rescue Orange', zh: '救援橙' }, desc: { en: 'High-visibility orange for night rescue runs.', zh: '夜航救援任务的高可视橙色。' }, tint: [1.28, 0.76, 0.36], accent: '#ff9a3c', swatch: [0.92, 0.46, 0.14], unlock: { cost: 260 } },
    { id: 'polar_white', name: { en: 'Polar White', zh: '极地白' }, desc: { en: 'Ice-white skin for the frozen coast.', zh: '冰雪海岸的极地白涂装。' }, tint: [0.94, 1.04, 1.18], accent: '#cfe8ff', swatch: [0.80, 0.88, 0.96], unlock: { feat: 'school_grad' } },
    { id: 'festival_gold', name: { en: 'Festival Gold', zh: '庆典金' }, desc: { en: 'Golden anniversary livery of the harbour festival.', zh: '海港庆典的金色纪念涂装。' }, tint: [1.22, 0.98, 0.44], accent: '#ffd15c', swatch: [0.96, 0.72, 0.20], unlock: { feat: 'festival_ring' } }
  ];

  // ---- Difficulty scaling (Settings): wind multiplier, icing multiplier, seeded emergency count, pay multiplier ----
  D.DIFFICULTY = {
    calm: { wind: 0.70, ice: 0.60, events: 2, pay: 0.85, list: [0.34, 0.68] },
    standard: { wind: 1.00, ice: 1.00, events: 3, pay: 1.00, list: [0.30, 0.52, 0.74] },
    storm: { wind: 1.28, ice: 1.35, events: 4, pay: 1.25, list: [0.24, 0.42, 0.60, 0.78] }
  };
  D.SETTINGS_DEFAULT = { difficulty: 'standard', hudScale: 1.0, reduceFlash: false, colorblind: false, largeText: false, volume: 0.8, invertPitch: false };
  D.MAX_TIER = 3;
  D.HUD_SCALES = [0.85, 1.0, 1.1];

  // ---- Rival League: VESPER + five named pilots, each with a livery, personality and seeded pace factor ----
  D.RIVALS = [
    { id: 'vesper', name: { en: 'VESPER', zh: '暮星号' }, persona: { en: 'The Midnight Ace — ice-cold, flawless lines.', zh: '午夜王牌——冷静、航线无懈可击。' }, livery: 'midnight_violet', col: [0.67, 0.45, 1.0], pace: 0.97 },
    { id: 'kate', name: { en: 'Kestrel Kate', zh: '红隼凯特' }, persona: { en: 'Cay courier — fearless in crosswinds.', zh: '礁岛快递员——横风中毫无惧色。' }, livery: 'aurora_teal', col: [0.30, 0.90, 0.82], pace: 1.02 },
    { id: 'moor', name: { en: 'Barnaby Moor', zh: '巴纳比·摩尔' }, persona: { en: 'Lowmoor veteran — steady as the tide.', zh: '低沼老将——稳如潮汐。' }, livery: 'rescue_orange', col: [1.0, 0.62, 0.30], pace: 1.06 },
    { id: 'juno', name: { en: 'Frost Juno', zh: '霜谷朱诺' }, persona: { en: 'Ice-runner — never lifts early.', zh: '冰原飞手——从不提前离地。' }, livery: 'polar_white', col: [0.82, 0.90, 1.0], pace: 1.01 },
    { id: 'rook', name: { en: 'Gull Rock Rook', zh: '鸥岩罗克' }, persona: { en: 'Lighthouse pilot — loves a low pass.', zh: '灯塔飞行员——钟爱低空通场。' }, livery: 'classic_red', col: [1.0, 0.44, 0.38], pace: 1.04 },
    { id: 'skye', name: { en: 'Skarn Skye', zh: '斯卡恩斯凯' }, persona: { en: 'Ridge glider — lives on thermals.', zh: '山脊滑翔手——靠热气流飞行。' }, livery: 'festival_gold', col: [1.0, 0.82, 0.38], pace: 0.99 }
  ];
  D.LEAGUE_PTS = [10, 8, 6, 5, 4, 3, 2];

  // ---- Emergency ice-strip landing fields (rough graded, rescue bonus when low on fuel or storm-hit) ----
  D.ICE_STRIPS = [
    { id: 'ice-west', ice: true, name: { en: 'West Skerry Ice', zh: '西礁冰原' }, x: -4750, z: 1250, hdg: 78, len: 420, wid: 28 },
    { id: 'ice-south', ice: true, name: { en: 'South Cape Ice', zh: '南岬冰道' }, x: 5250, z: 2350, hdg: 52, len: 400, wid: 26 },
    { id: 'ice-north', ice: true, name: { en: 'North Bay Ice', zh: '北湾冰道' }, x: 260, z: -980, hdg: 168, len: 420, wid: 28 },
    { id: 'ice-east', ice: true, name: { en: 'East Shoal Ice', zh: '东浅滩冰道' }, x: 3260, z: 2680, hdg: 304, len: 400, wid: 26 }
  ];

  // ---- Altitude wind layers: multiplier and directional shear by AGL (metres) ----
  D.WIND_LAYERS = [
    { id: 'surface', top: 90, mul: 1.0, dirOff: 0 },
    { id: 'ridge', top: 260, mul: 1.18, dirOff: 12 },
    { id: 'jet', top: 99999, mul: 1.35, dirOff: -18 }
  ];

  // ---- Thermal columns over the islands: up to ~+2.4 m/s lift, visible shimmer + circling birds, soaring bonus ----
  D.THERMALS = [
    { id: 'gull', x: 2150, z: 320, r: 210, top: 240, name: { en: 'Gull Rock thermal', zh: '鸥岩热气流' } },
    { id: 'kestrel', x: 2050, z: -2700, r: 190, top: 220, name: { en: 'Kestrel ridge thermal', zh: '红隼山脊热气流' } },
    { id: 'lowmoor', x: -3420, z: 2920, r: 190, top: 230, name: { en: 'Lowmoor ridge thermal', zh: '低沼山脊热气流' } },
    { id: 'frost', x: -2450, z: -3620, r: 190, top: 230, name: { en: 'Frosthollow spring thermal', zh: '霜谷温泉热气流' } },
    { id: 'skarn', x: -2350, z: -300, r: 190, top: 220, name: { en: 'Skarn shelf thermal', zh: '斯卡恩台地热气流' } },
    { id: 'haven', x: 560, z: 3540, r: 190, top: 210, name: { en: 'Havenport heath thermal', zh: '港湾荒原热气流' } }
  ];

  // ---- Seasons & festival calendar (date-driven: deep winter / midwinter thaw / spring light) ----
  D.SEASONS = [
    { id: 'winter', name: { en: 'Deep Winter', zh: '深冬' }, sub: { en: 'Long nights, crisp aurora, festive lanterns', zh: '长夜、清冽极光与节日灯火' }, months: [12, 1, 2], snow: 1.0, ice: 1.0, aurora: 1.08, decor: 1.0, decorCol: [1.0, 0.60, 0.72], fog: [0.060, 0.170, 0.280], warm: [0.46, 0.24, 0.10] },
    { id: 'thaw', name: { en: 'Midwinter Thaw', zh: '融雪时节' }, sub: { en: 'Melting floes, teal mist, soft lantern glow', zh: '浮冰消融、青色薄雾与柔和灯火' }, months: [3, 4], snow: 0.72, ice: 0.62, aurora: 1.0, decor: 0.55, decorCol: [0.55, 0.92, 0.95], fog: [0.080, 0.190, 0.270], warm: [0.42, 0.27, 0.15] },
    { id: 'spring', name: { en: 'Spring Light', zh: '春光时节' }, sub: { en: 'Pale warm horizon, thinner snow, rose lanterns', zh: '暖色地平线、薄雪与玫瑰灯火' }, months: [5, 6, 7, 8, 9, 10, 11], snow: 0.45, ice: 0.32, aurora: 0.90, decor: 0.38, decorCol: [1.0, 0.78, 0.62], fog: [0.100, 0.180, 0.250], warm: [0.50, 0.32, 0.18] }
  ];
  D.FESTIVALS = [
    { id: 'winter_lights', name: { en: 'Winter Lights Festival', zh: '冬灯节' }, start: [12, 15], end: [1, 6], contractIdx: 0, bonusPct: 15, tag: { en: 'Lanterns over Havenport; +15% on First Light Run', zh: '港湾镇灯火通明；破晓首航 +15%' } },
    { id: 'thaw_fair', name: { en: 'Midwinter Thaw Fair', zh: '融雪集市' }, start: [3, 18], end: [4, 2], contractIdx: 2, bonusPct: 15, tag: { en: 'Kestrel couriers race the melt; +15% on Keeper\'s Relief', zh: '红隼信使逐融雪而飞；灯塔守望 +15%' } },
    { id: 'spring_cup', name: { en: 'Spring Mail Cup', zh: '春季邮航杯' }, start: [4, 20], end: [5, 10], contractIdx: 3, bonusPct: 15, tag: { en: 'Six-gate sprint across the heart; +15% on Aurora Circuit', zh: '六环横贯心腹；极光环线 +15%' } },
    { id: 'aurora_week', name: { en: 'Aurora Festival Week', zh: '极光庆典周' }, start: [9, 18], end: [10, 8], contractIdx: 11, bonusPct: 15, tag: { en: 'Sky locked at surge peak; +15% on Aurora Cascade', zh: '极光锁定峰值；极光奔涌 +15%' } }
  ];
  // ---- Distress beacon side-objective sites (outer island villages) ----
  D.DISTRESS_SITES = [
    { id: 'north_cape', x: 300, z: -700, name: { en: 'North Cape', zh: '北角村' } },
    { id: 'west_village', x: -800, z: 1500, name: { en: 'West Village', zh: '西岸村' } },
    { id: 'east_islet', x: 3300, z: 2600, name: { en: 'East Islet', zh: '东屿村' } },
    { id: 'skarn_foothills', x: -700, z: -2500, name: { en: 'Skarn Foothills', zh: '斯卡恩山脚' } }
  ];

  // ---- Harbour town reputation tiers: deliveries & landings build standing -> pay bonuses + maintenance discounts ----
  D.TOWN_REP_TIERS = [
    { at: 0, id: 'stranger', name: { en: 'Stranger', zh: '陌生人' }, bonusPct: 0, maintDisc: 0 },
    { at: 4, id: 'friend', name: { en: 'Friend', zh: '朋友' }, bonusPct: 1, maintDisc: 5 },
    { at: 10, id: 'regular', name: { en: 'Regular', zh: '常客' }, bonusPct: 2, maintDisc: 10 },
    { at: 20, id: 'patron', name: { en: 'Patron', zh: '资助人' }, bonusPct: 3, maintDisc: 15 },
    { at: 35, id: 'hero', name: { en: 'Harbour Hero', zh: '港口英雄' }, bonusPct: 5, maintDisc: 25 }
  ];

  // ---- Night sky events: timed windows each sortie (corona -> moonbow -> meteor shower -> satellite train) ----
  D.SKY_EVENTS = [
    { id: 'corona', frac: 0.14, bonusPct: 2, name: { en: 'Aurora Corona', zh: '极光日冕' }, radio: 'radio.skyCorona' },
    { id: 'moonbow', frac: 0.32, bonusPct: 2, name: { en: 'Moonbow', zh: '月虹' }, radio: 'radio.skyMoonbow' },
    { id: 'meteor', frac: 0.50, bonusPct: 2, name: { en: 'Meteor Shower', zh: '流星雨' }, radio: 'radio.skyMeteor' },
    { id: 'sats', frac: 0.74, bonusPct: 2, name: { en: 'Satellite Train', zh: '卫星列车' }, radio: 'radio.skySats' }
  ];

  // ---- Wildlife & sea life: animated creatures with spotting ranges + altitude bands, sightings logged in logbook checklist ----
  D.WILDLIFE = [
    { id: 'whale', name: { en: 'Breaching Whale', zh: '跃身鲸鱼' }, r: 190, maxAgl: 200, sites: [{ x: 1746, z: -21 }, { x: 3420, z: 3720 }, { x: -700, z: 2300 }] },
    { id: 'seals', name: { en: 'Seal Colony', zh: '海豹群' }, r: 170, maxAgl: 150, sites: [{ x: 2036, z: 890 }, { x: 660, z: 3310 }, { x: -2360, z: 3400 }] },
    { id: 'puffins', name: { en: 'Puffin Flock', zh: '海鹦群' }, r: 165, maxAgl: 260, sites: [{ x: 1650, z: 270 }, { x: 2700, z: 160 }, { x: 4380, z: 960 }] },
    { id: 'reindeer', name: { en: 'Reindeer on Ice', zh: '冰上驯鹿' }, r: 170, maxAgl: 190, sites: [{ x: -2860, z: 2960 }, { x: 3260, z: 2680 }, { x: 250, z: -820 }] }
  ];

  // ---- 5-chapter story arc tying the 13 contracts & letters together (non-blocking: chapters never gate routes) ----
  D.CHAPTERS = [
    { id: 'night-mail', short: { en: 'The Night Mail', zh: '夜航邮路' }, name: { en: 'The Night Mail', zh: '夜航邮路' }, contracts: [0, 1, 2],
      intro: { en: 'Havenport swears in a new night postman. Three first errands over the bay — a mail run to Kestrel, a medicine pouch for Lowmoor and a fish crate for Drift Atoll — show you the coast after dark.', zh: '港湾镇迎来一位新的夜航邮差。海湾上的三趟初任——送往红隼礁的邮件、低沼的药品包与浮冰环礁的鲜鱼——带你认识入夜后的海岸。' },
      outro: { en: 'Three routes flown and the harbour lamps already know your engine note. Word of the new night postman is spreading along the quays.', zh: '三趟航线飞完，港口的灯火已经熟悉了你的引擎声。夜航邮差的名号正在码头间传开。' } },
    { id: 'coast-lines', short: { en: 'Coast Lines', zh: '海岸航线' }, name: { en: 'Coast Lines', zh: '海岸航线' }, contracts: [3, 4, 5],
      intro: { en: 'The islands depend on a steady circuit. Thread the aurora gates, push a storm-front express through to Frosthollow and set the twin-prop down on the snowbound Skarn shelf.', zh: '群岛仰赖一条稳定的航线。穿过极光之门，把风暴快件送进霜谷，并将双发邮机稳稳降落在积雪的斯卡恩台地。' },
      outro: { en: 'Storm or shelf, the circuit holds. The lighthouse keepers have started leaving a lamp burning for your return leg.', zh: '无论风暴还是雪台，环线始终畅通。灯塔看守人开始为你的归航留一盏灯。' } },
    { id: 'long-watch', short: { en: 'The Long Watch', zh: '漫长守望' }, name: { en: 'The Long Watch', zh: '漫长守望' }, contracts: [6, 7, 8],
      intro: { en: 'Fuel gauges get honest on the long legs. Watch the bingo needle over open water, carry the night-owl charter across a live front and land two pouches on the mark at Havenport.', zh: '长航段最考验油表。盯着开阔水域上的油量告警，顶着活风暴完成夜枭包机，并在港湾镇把两个邮包精准投下。' },
      outro: { en: 'You flew the watch to the last drop of fuel and the last lit window. The coast sleeps easier when your engines hum overhead.', zh: '你守着漫漫长夜，直到最后一滴燃油与最后一扇亮窗。当你的引擎在头顶低鸣，海岸睡得更安稳。' } },
    { id: 'racing-dawn', short: { en: 'Racing Dawn', zh: '追逐黎明' }, name: { en: 'Racing Dawn', zh: '追逐黎明' }, contracts: [9, 10, 11],
      intro: { en: 'The season turns toward first light. Sweep the grand circuit, outrun the dawn deadline to Havenport and keep the sky locked at surge peak through the Aurora Cascade.', zh: '季节转向破晓。飞越大环线，赶在黎明截止前冲回港湾镇，并在极光奔涌中让天空始终停留在峰值。' },
      outro: { en: 'You beat the sun home and the aurora answered. Only one appointment remains — the one they name after the crown of the sky.', zh: '你抢在太阳前回家，极光也为你回应。只剩最后一个约定——那个以天空之冠命名的任务。' } },
    { id: 'aurora-crown', short: { en: 'Aurora Crown', zh: '极光之冠' }, name: { en: 'Aurora Crown', zh: '极光之冠' }, contracts: [12],
      intro: { en: 'The finale: a locked surge, a storm front and drifting cells, two mail drops and a graded landing at Havenport with VESPER on your wing. Carry the crown home.', zh: '终章：锁定涌动的极光、风暴锋面与漂移单体、两次空投，以及在港湾镇与暮星号并肩的评级着陆。把王冠带回家。' },
      outro: { en: 'The Aurora Crown is delivered. Havenport hangs its lanterns high and the whole coast signs the flight recorder.', zh: '极光之冠已送达。港湾镇高挂灯火，整条海岸在飞行记录仪上签下名字。' } }
  ];
  D.EPILOGUE = { en: 'EPILOGUE · The night mail flies on. Thirteen letters are home, five chapters are stamped in the logbook, and somewhere beyond the breakwater a new postman is learning the harbour lights. Your plane rests under the aurora with fresh chocks and a ribbon on the nose — until the next clear night.', zh: '尾声 · 夜航邮路仍在继续。十三封信已送达，五枚章节印章盖进日志，防波堤外的某个地方，新的邮差正学着辨认港口灯火。你的飞机停在极光下，轮挡崭新、机头系着红绸——直到下一个晴朗的夜晚。' };

  // ---- Passengers: occasional named travellers on live routes (comfort meter, tips, dialogue) ----
  D.PASSENGERS = [
    { id: 'mara', name: { en: 'Mara Voss', zh: '玛拉·沃斯' }, role: { en: 'Schoolteacher', zh: '乡村教师' }, quote: { en: 'I have never seen the islands from above — is that Kestrel Cay already?', zh: '我从没从空中看过群岛——那就是红隼礁了吗？' } },
    { id: 'ines', name: { en: 'Ines Calloway', zh: '伊内丝·卡洛薇' }, role: { en: 'Harbour violinist', zh: '港口小提琴手' }, quote: { en: 'I am playing at the Drift festival tonight. Smooth skies, please!', zh: '今晚我要在浮冰庆典上演出，请飞得平稳些！' } },
    { id: 'ansel', name: { en: 'Ansel Reed', zh: '安塞尔·里德' }, role: { en: 'Retired ferry captain', zh: '退休渡轮船长' }, quote: { en: 'Forty years on the water and now I get to cross the coast by air. Not bad.', zh: '在水上跑了四十年，如今能坐飞机越过海岸，不错。' } },
    { id: 'tobias', name: { en: 'Tobias Penn', zh: '托拜厄斯·佩恩' }, role: { en: 'Lighthouse inspector', zh: '灯塔督察' }, quote: { en: 'I inspect the lights along the north coast. Try to keep the wings level for my notes.', zh: '我要巡查北岸的灯塔，请尽量保持机身平稳，方便我记笔记。' } },
    { id: 'priya', name: { en: 'Dr Priya Nair', zh: '普里娅·奈尔博士' }, role: { en: 'Aurora scientist', zh: '极光科学家' }, quote: { en: 'The Kp index is climbing tonight. If the aurora blooms, press K and take a photograph!', zh: '今晚 Kp 指数在升。极光绽放时按 K 拍张照片吧！' } },
    { id: 'luca', name: { en: 'Luca Moretti', zh: '卢卡·莫雷蒂' }, role: { en: 'Festival pyrotechnician', zh: '庆典焰火师' }, quote: { en: 'The festival shells are already loaded at the harbour. Let us get there before the surge peaks!', zh: '港口的庆典烟花已经装好，我们赶在极光峰值前到吧！' } }
  ];
  D.PASSENGER_ROUTES = { 0: 'mara', 2: 'ines', 3: 'ansel', 5: 'tobias', 7: 'priya', 10: 'luca' };

  // ---- Fuel management: three grades (price vs burn), tankering & reputation-based town fuel prices ----
  D.FUEL_GRADES = [
    { id: 'avgas', name: { en: 'Avgas 100LL', zh: '100LL 航空汽油' }, priceMul: 1.0, burnMul: 1.0, desc: { en: 'Standard mix. Baseline price and burn.', zh: '标准燃油，价格与油耗均为基准。' } },
    { id: 'winter', name: { en: 'Winter Blend', zh: '冬季混合油' }, priceMul: 1.20, burnMul: 0.93, desc: { en: '+20% price, burns 7% leaner in cold air.', zh: '价格 +20%，冷空气中油耗降低 7%。' } },
    { id: 'eco', name: { en: 'Coastal Eco-Fuel', zh: '海岸环保油' }, priceMul: 0.85, burnMul: 1.07, desc: { en: '15% cheaper, burns 7% richer.', zh: '便宜 15%，油耗高 7%。' } }
  ];

  // ---- Plane naming ceremony presets: name + registration tail number ----
  D.PLANE_NAMES = [
    { name: { en: 'Aurora Wren', zh: '极光鹪鹩' }, reg: 'AP-041' },
    { name: { en: 'Night Heron', zh: '夜鹭' }, reg: 'AP-207' },
    { name: { en: 'Old Lantern', zh: '老灯笼' }, reg: 'AP-113' },
    { name: { en: 'Polar Kestrel', zh: '极地红隼' }, reg: 'AP-352' },
    { name: { en: 'Star Ferry', zh: '星渡' }, reg: 'AP-888' },
    { name: { en: 'Mistral', zh: '密史脱拉' }, reg: 'AP-619' }
  ];

  // ---- Staged screenshot moments (used with ?shot=flight / ?shot=landing) ----
  D.STAGE = {
    flight: { x: 1520, z: 680, y: 140, hdg: 36, speed: 64, throttle: 0.6, fuel: 72, temp: 84, time: 168, roll: -0.06, pitch: 0.025 },
    landing: { dist: 165, lat: -4, hdgOff: 0, agl: 54, speed: 37, throttle: 0.34, time: 252 }
  };

  AP.DATA = D;
})(window.AP);
