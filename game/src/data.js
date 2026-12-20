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

  // ---- Contracts (sorties). Wind direction is where the wind comes FROM (aviation convention). ----
  D.CONTRACTS = [
    {
      id: 'first-light', type: 'gates', from: 'haven', to: 'kestrel', gates: 5, drops: [],
      pay: 480, par: 320, cargo: 180, wind: { dir: 250, kt: 6 }, bend: 420,
      storm: { x: -2300, z: 520, r: 1400, intensity: 0.55, drift: [0, 0] },
      name: { en: 'First Light Run', zh: '破晓首航' },
      desc: { en: 'Carry the evening mail north through five aurora gates to Kestrel Cay. Mind the storm front off the port wing.',
        zh: '载着傍晚的第一袋邮件向北穿过五道极光闸门，抵达红隼礁。留意左舷外的风暴锋面。' }
    },
    {
      id: 'lowmoor-drop', type: 'drop', from: 'haven', to: 'lowmoor', gates: 3, drops: [{ t: 0.68, x: -2330, z: 3330 }],
      pay: 560, par: 300, cargo: 220, wind: { dir: 300, kt: 9 }, bend: -360, storm: null,
      name: { en: 'Lowmoor Drop', zh: '低沼空投' },
      desc: { en: 'Bank west along the coast and drop the medical pouch inside the lit zone at Lowmoor. Low, slow and on target.',
        zh: '沿西海岸转向，在低沼镇灯光区内投下医疗邮包。又低又稳，正中目标。' }
    },
    {
      id: 'keepers-relief', type: 'lighthouse', from: 'kestrel', to: 'drift', gates: 3, drops: [],
      pay: 640, par: 310, cargo: 160, wind: { dir: 40, kt: 11 }, bend: -380, storm: null,
      name: { en: "Keeper's Relief", zh: '灯塔补给' },
      desc: { en: 'Night relief for the Drift Atoll light: lamps, letters and a hot meal. Land on the short 440-metre strip beside the beam.',
        zh: '为浮冰灯塔送去灯油、信件与热饭。降落在光束旁仅 440 米的短跑道上。' }
    },
    {
      id: 'aurora-circuit', type: 'gates', from: 'kestrel', to: 'lowmoor', gates: 6, drops: [],
      pay: 720, par: 360, cargo: 200, wind: { dir: 320, kt: 10 }, bend: 480, storm: null,
      name: { en: 'Aurora Circuit', zh: '极光环线' },
      desc: { en: 'A sweeping six-gate circuit across the heart of the archipelago, from Kestrel Cay to the Lowmoor coast.',
        zh: '六道极光闸门横贯群岛腹地，从红隼礁一路飞到低沼海岸。' }
    },
    {
      id: 'storm-front', type: 'storm', from: 'lowmoor', to: 'frost', gates: 4, drops: [],
      pay: 880, par: 330, cargo: 240, wind: { dir: 20, kt: 14 }, bend: -420,
      storm: { x: -1500, z: 200, r: 1700, intensity: 1.0, drift: [-2.2, 0.8] },
      name: { en: 'Storm Front Express', zh: '风暴快线' },
      desc: { en: 'The front is moving. Ice will build on the wings: descend low to shed it, or fit de-ice boots before you go.',
        zh: '锋面正在移动，机翼会不断结冰：下降高度除冰，或者先到机库装上除冰套。' }
    },
    {
      id: 'skarn-precision', type: 'precision', from: 'frost', to: 'skarn', gates: 3, drops: [],
      pay: 840, par: 300, cargo: 140, wind: { dir: 150, kt: 8 }, bend: 350, storm: null,
      name: { en: 'Skarn Shelf Precision', zh: '雪岭精准降落' },
      desc: { en: 'A 500-metre shelf cut into a snowbound ridge. Keep it centred and make the touchdown whisper-soft.',
        zh: '海拔极高的雪山台地，跑道仅 500 米。保持中线，让接地轻如落雪。' }
    },
    {
      id: 'bingo-drift', type: 'gates', from: 'skarn', to: 'drift', gates: 4, drops: [],
      pay: 760, par: 290, cargo: 150, wind: { dir: 220, kt: 13 }, bend: -480,
      storm: { x: -500, z: 300, r: 1300, intensity: 0.5, drift: [0, 0] },
      name: { en: 'Bingo over Drift', zh: '浮冰环礁告急' },
      desc: { en: 'A long overwater leg into a headwind. Watch the gauge: if it reads BINGO, press V and divert to the nearest lit strip.',
        zh: '逆风长距离跨海。盯紧油表：一旦燃油告急，按 V 备降到最近的灯光跑道。' }
    },
    {
      id: 'night-owl', type: 'storm', from: 'haven', to: 'frost', gates: 5, drops: [],
      pay: 940, par: 340, cargo: 210, wind: { dir: 350, kt: 12 }, bend: 440,
      storm: { x: -700, z: -300, r: 1600, intensity: 0.85, drift: [1.4, -0.8] },
      name: { en: 'Night Owl Charter', zh: '夜枭包机' },
      desc: { en: 'A charter across the whole coast with a live front crossing your track. De-ice boots or a cool head both work.',
        zh: '横跨整条海岸线的包机航线，活动锋面正切过航路。除冰套或冷静的头脑都管用。' }
    },
    {
      id: 'twin-drops', type: 'drop', from: 'kestrel', to: 'haven', gates: 3, drops: [{ t: 0.34, x: 1780, z: 940 }, { t: 0.72, x: 1050, z: 3520 }],
      pay: 700, par: 290, cargo: 260, wind: { dir: 280, kt: 8 }, bend: -340, storm: null,
      name: { en: 'Twin Drops', zh: '双点空投' },
      desc: { en: 'Two pouches, two drops and one sweeping return leg to Havenport. Line up each lit zone before you slow down.',
        zh: '两袋邮件、两次空投，再沿大弧线返回港湾镇。减速前先把每个灯光区对准。' }
    },
    {
      id: 'grand-circuit', type: 'gates', from: 'lowmoor', to: 'kestrel', gates: 7, drops: [],
      pay: 1100, par: 400, cargo: 230, wind: { dir: 310, kt: 11 }, bend: 420,
      storm: { x: -1300, z: 500, r: 1800, intensity: 0.9, drift: [0.8, -1.2] },
      name: { en: 'The Grand Circuit', zh: '环岛大环线' },
      desc: { en: 'Every light on the coast is watching. Seven gates, one storm front and the long run home to Kestrel Cay.',
        zh: '海岸上的每一盏灯都在看着你：七道闸门、一片风暴锋面，以及飞回红隼礁的漫长归途。' }
    },
    {
      id: 'polar-dawn', type: 'dawn', from: 'frost', to: 'haven', gates: 5, drops: [],
      pay: 1250, par: 235, cargo: 240, wind: { dir: 70, kt: 9 }, bend: -460, storm: null, dawn: true,
      name: { en: 'Polar Dawn', zh: '极地破晓' },
      desc: { en: 'The first mail flight of the dawn: a tight deadline race from Frosthollow to Havenport under a warming pink-and-amber horizon. Fast, smooth, early.',
        zh: '破晓时分的第一班邮机：在粉橙渐亮的天际线下，从霜谷限时飞抵港湾镇。又快、又稳、赶在时限之前。' }
    },
    {
      id: 'aurora-cascade', type: 'surge', from: 'drift', to: 'kestrel', gates: 5, drops: [],
      pay: 1050, par: 420, cargo: 190, wind: { dir: 200, kt: 10 }, bend: 240, storm: null, surgeLock: 0.92,
      name: { en: 'Aurora Cascade', zh: '极光涌动链' },
      desc: { en: 'The sky is locked at surge peak: five gates that only count while the aurora is blazing. Ride the cascade — every gate pays a surge bonus.',
        zh: '天空锁定在涌动峰值：五道闸门仅在极光炽烈时才算数。乘上涌动链——每一道闸门都附带涌动奖励。' }
    }
  ];

  // ---- Hangar refits (single-purchase upgrades) ----
  D.UPGRADES = [
    { id: 'tanks', cost: 420, name: { en: 'Long-Range Tanks', zh: '远程油箱' },
      desc: { en: 'Twin belly tanks add 30% fuel capacity and stretch your range on long overwater legs.', zh: '机腹加装副油箱，燃油容量提升 30%，跨海航段更从容。' } },
    { id: 'deice', cost: 480, name: { en: 'De-Ice Boots', zh: '机翼除冰套' },
      desc: { en: 'Heated leading-edge boots slow ice build-up in storm fronts and shed it fast when you descend.', zh: '机翼前缘电热除冰套：风暴中结冰更慢，下降时除冰更快。' } },
    { id: 'engine', cost: 560, name: { en: 'Tuned Engines', zh: '调校引擎' },
      desc: { en: 'Blueprinted cylinders and fine-pitch props: +15% thrust and a cooler cruise.', zh: '精调气缸与细距桨叶：推力提升 15%，巡航温度更低。' } },
    { id: 'gear', cost: 440, name: { en: 'Tundra Gear', zh: '苔原起落架' },
      desc: { en: 'Wide low-pressure tyres and stronger brakes: +22% braking and gentler rough-ground landings.', zh: '宽胎低压轮胎与强化刹车：制动力提升 22%，崎岖地面迫降更安全。' } },
    { id: 'lamps', cost: 380, name: { en: 'Night Lamps', zh: '夜航灯组' },
      desc: { en: 'LED landing lamps and brighter field lighting: the runway and approach lights read clearly from twice as far.', zh: 'LED 着陆灯与增强场灯：跑道与进近灯从两倍距离外清晰可见。' } }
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
    { id: 'coast_legend', name: { en: 'Coast Legend', zh: '海岸传奇' }, desc: { en: 'Complete all twelve contracts of the Aurora Post career.', zh: '完成极光邮政的全部十二份合同。' } }
  ];
  D.RANKS = [
    { xp: 0, name: { en: 'Cadet', zh: '见习飞行员' } },
    { xp: 650, name: { en: 'Mail Courier', zh: '邮政快递员' } },
    { xp: 1700, name: { en: 'Night Pilot', zh: '夜航飞行员' } },
    { xp: 3400, name: { en: 'Aurora Captain', zh: '极光机长' } },
    { xp: 6500, name: { en: 'Coast Legend', zh: '海岸传奇' } }
  ];

  // ---- Staged screenshot moments (used with ?shot=flight / ?shot=landing) ----
  D.STAGE = {
    flight: { x: 1520, z: 680, y: 140, hdg: 36, speed: 64, throttle: 0.6, fuel: 72, temp: 84, time: 168, roll: -0.06, pitch: 0.025 },
    landing: { dist: 165, lat: -4, hdgOff: 0, agl: 54, speed: 37, throttle: 0.34, time: 252 }
  };

  AP.DATA = D;
})(window.AP);
