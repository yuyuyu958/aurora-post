[![make.fun 路 best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/yuyuyu958/aurora-post/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/yuyuyu958/aurora-post/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# AURORA POST — Night Mail over the Shattered Coast

**AURORA POST** is a complete, original 3D night-flight game about flying a twin-prop mail plane between the island airstrips of a shattered archipelago, under aurora skies. The whole world is procedural: a real WebGL heightfield terrain with snow-dusted ridges and glowing coastal towns, an animated sea with foam rings and moon glitter, wavy teal-violet aurora curtains, sweeping lighthouse beams, wind turbines, radio masts, lit runways with approach lights and PAPI — rendered by a hand-written WebGL 1 renderer with a crisp 2D-canvas instrument HUD, and a fully synthesised WebAudio cockpit and night-radio pad. No libraries, no network, no external assets. Open `game/index.html` and fly.

The career is a **route board of thirteen contracts** across six island strips — closing with the **Aurora Crown** finale (locked until six contracts are completed; locked surge, storm cells + drifting front, VESPER, two drops and a graded Havenport landing) (including a tight Polar Dawn deadline race under a warming sky and the Aurora Cascade surge chain where gates only count at surge peak), each delivering a named story letter, and is backed by a five-lesson **Flight School** (`F`), a free-flight sandbox, the **Campaign Map**, and the **Letters album**: climb through glowing aurora gates, skim boats and turbines to drop mail inside lit zones, thread a 440 m atoll runway, push a storm front where ice builds on the wings until you descend to shed it, grease a 500 m shelf carved into a snowbound ridge, and beat a fuel bingo by diverting to the nearest lit strip. Between sorties you spend credits in the **hangar** on long-range tanks, de-ice boots, tuned engines, tundra gear and night lamps, plan how much fuel to carry, and repair your airframe. Every landing is graded from sink rate, centreline, touchdown zone, speed and bank; every flight ends with a **flight-recorder debrief** — route trace, altitude/speed graph, events timeline, pay ledger and feats.

| Title / Route Board | Flight — chase view |
|---|---|
| ![Title screen](screenshots/1-title.jpg) | ![Flight](screenshots/2-flight.jpg) |
| **Final approach — Kestrel Cay RWY 35** | **Flight recorder debrief** |
| ![Landing](screenshots/3-landing.jpg) | ![Debrief](screenshots/4-debrief.jpg) |

*(Screenshots are rendered by the game itself via `?shot=title`, `?shot=flight`, `?shot=landing`, `?shot=debrief`.)*

## Run it

- **Just play:** open `game/index.html` in a desktop browser (Edge or Chrome). It runs from `file://` — no server, no build step, no install, no network requests.
- **Or serve locally:** `node serve.ts` (Node 22/24, standard library only) → <http://localhost:8080>.
- **Package the entry:** `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- **URL parameters:** `?shot=title|flight|landing|debrief` jumps straight to a staged, deterministic scene for screenshots, and `?shot=cockpit` renders the bonus pilot's-seat view of the flight scene; `?lang=zh` starts in Chinese (default English).

## How to play

1. On the title screen pick a contract with **↑ / ↓** (or click a card) and press **Enter** (or click **ENTER — FLY**). The first three contracts are open at the start; each completed runway landing unlocks the next.
2. Your aircraft starts at the departure threshold. **Hold Shift** to open the throttle. At about **60 kt** pull up with **↑** — the nose lifts and you climb away.
3. Follow the cyan diamond on the heading ribbon and the ring gate marker. Fly through each glowing gate. For a **drop zone**, descend below about 300 ft and press **Space** when the glowing zone is close. For a **landing**, follow the on-screen localizer/glideslope, PAPI lights (2 white / 2 red is on glide), lower gear with **G** and set flaps with **F** while slowing to ~70 kt.
4. Touch down on the runway, then **hold B** to brake to a stop (auto-brake also brings you in once you are down). The flight recorder opens with your grade, pay and next contracts.
5. Keep an eye on fuel: at **BINGO** (15%) the nearest strip is highlighted — press **V** to divert. In a storm front, wing icing builds; **descend below 330 ft AGL** to shed it quickly, or fit de-ice boots in the hangar. Engine heat, hard landings and collisions cause real damage.

A first sortie takes about 2–4 minutes; the timer's par is generous, and the flight model is tuned for keyboard play rather than study-sim patience.

## Controls

| Key / input | Action |
|---|---|
| **↑ / ↓** or **W / S** | Pitch — pull nose up / push nose down (also select contracts on the title and cards in debrief) |
| **← / →** or **A / D** | Roll (bank right / left) |
| **Q / E** | Rudder — yaw left / right; useful for crosswind landings |
| **Shift / Ctrl** | Throttle up / down (hold) |
| **F** | Flaps: cycle 0 → 1 → 2 → 3 (more lift and drag, slower stall speed) |
| **G** | Landing gear up / down (1.5 s travel; needed for every runway landing) |
| **B** | Wheel brakes on the ground |
| **Space** | Release the mail pouch while inside a lit drop zone |
| **V** | Divert — retarget the nearest lit strip and skip remaining gates |
| **C** | Camera: chase → cockpit (instrument panel overlay) → photo orbit |
| **M** | Expanded tactical map |
| **P / Esc** | Pause (pause overlay lists controls; **R** restarts, **X** aborts to the route board) |
| **L** | Switch language English ⇄ 中文 (all UI strings) |
| **N** | Sound on / off |
| **Enter** | Confirm: fly selected contract, activate selected next contract in debrief |
| **Mouse** | Drag in flight to look around the aircraft; click cards/buttons in menus |
| **1 / 2 / 3**, **B / Esc** (debrief) | Jump to next contract / back to route board |

## Feature matrix

| Area | What is implemented | Entry / controls |
|---|---|---|
| **Career & contracts** | 13 contracts across 6 island strips — gate runs, mail drops (single/twin), lighthouse relief, storm front, precision shelf, bingo, grand circuit, **Polar Dawn** dawn deadline race (dawn sky palette), **Aurora Cascade** surge chain and the **Aurora Crown** finale (locked until 6 contracts are completed; long drop run under locked surge with a drifting front + storm cells, VESPER and a graded landing) — each carrying a named **story letter** (EN/ZH) | Title route board · Enter fly · ↑↓ select |
| **Flight model** | Thrust/drag energy model, stall & buffet, ground effect, flaps/gear/brakes, fuel burn, engine heat, icing & shedding, structural damage, crashes, landing grade A+–F, crosswind gusts, seedable emergencies | Hold **↑ / W** (throttle + pitch), **↓ / S** slow + descend, **←→ / A D** steer/roll, **Q E** rudder, **Space** drop/assist, **F** flaps, **G** gear, **B** brake, **Shift/Ctrl** throttle |
| **Weather radar & storm cells** | Tactical radar minimap (range rings centred on the aircraft, rotating sweep wedge, SCAN / IN CELL status chip) showing the drifting storm front, two seeded drifting **storm cells** per contract with icing rings + ❄ tags, gates/drops, violet VESPER diamond and destination ring. Entering any cell or the front drives real turbulence and wing icing, fires `radio.cellIn` / `radio.cellOut` + events, and threading a cell for ≥ 1.2 s banks a 3% `pay.stormThread` ledger bonus (`ev.stormThread`). Large map (`M`) shows the same fronts/zones over the full route. | Always-on radar in the minimap · `M` big map |
| **Pilot logbook & daily contract** | `B` key or `B — LOGBOOK` title button opens lifetime stats persisted in `profile.stats`: flights, landings with an A+/A/B/C/D/F grading breakdown bars, gates cleared, drops, VESPER wins, festival rings, whiteout survivals, credits earned, best score/grade, records with PB times per contract, and the **Daily Contract** — date-seeded (`MS.dailyFor`) so every pilot gets the same route that day, marked ★ DAILY on its contract card, in the logbook and with a ★ DAILY CONTRACT ★ stamp on the debrief. | **B** on title / Logbook button · Esc/B close · SELECT DAILY |
| **Aurora Surge & Festival** | 96 s surge cycle (locked on Aurora Cascade) brightening curtains/sky/sea, HUD AURORA meter, surge-gate +2% bonus; during peaks harbour towns launch coloured **fireworks** (rocket ascent, 22-spark radial shells, core flash, water reflection streaks), a festival radio line and festival burst-ring bonuses — framed in the flight poster and staged title cover | Radio log · HUD AURORA panel · auto during surge |
| **Mail drops & route replay** | Airborne Space releases a **parachuting mail pod** — canopy dome, parcel glow, warm beacon and blinking strobe while falling; on landing an expanding flare ring, beacon strobe and soft splash remain ~5 s — plus `radio.dropAway`, accuracy/bullseye pay & radio, and a debrief **animated route replay** (bright re-traced line, moving plane dot, ticked gate rings) over the altitude-coloured trace | **Space** airborne inside the lit zone · debrief route panel |
| **Harbour life** | Slow-moving boat lamps in four harbours, sparkling ice floes around the shallows, subtle window/lamp flicker on ~1/17 town lights, crane beacons, rotating lighthouse beams and sweeping harbour searchlights — all reusing the capped sprite/light batches | Ambient in flight/landing/title |
| **Rival & ghosts** | Violet **VESPER** ghost racer with deterministic pace, race strip (+/− s gap, twin-marker bar), taunts, beat bonus & feats; teal **personal-best** ghost replaying your fastest clean path (≤ 64 samples), debrief PB delta and map PB time | RACE strip · free flight **R** toggles VESPER |
| **Flight School** | 5 guided in-flight lessons (Takeoff, Gates, Icing & Storm, Crosswind Landing, Emergency Drill) with live checklist, instructor radio, pass stamp and saved credit rewards | **F** on title or School screen · ↑↓ + Enter |
| **Hangar shop** | 5 upgrade lines × 3 tiers — **Engine** (+6% thrust/climb, cooler cruise per tier), **Skis & Brakes** (+10% braking, +5% touchdown-zone window, lighter rough drag, coloured skis), **De-ice Coils** (−26% ice build, faster shedding), **Long-Range Tank** (+12% capacity), **Radio & Lights** (+2.5 m gate capture, +1% gate pay, antenna & brighter lamps) — with live airframe preview, stat bars, cannot overspend, persisted | **H** or Hangar button · click BUY |
| **Campaign Map** | Heightfield-raster archipelago chart, 12 nodes with stars/locks, route curves, storm rings, aurora-forecast meter + risk hint, VESPER/par/PB times, letter brief | **M** on title / Map button · arrows + Enter |
| **Letters album** | 13 story letters with wax seals, senders→recipients, story & thank-you lines; debrief delivered-letter strip; sealed placeholders for undelivered routes | Feats screen **LETTERS** button or Map bottom bar |
| **Free Flight** | Sandbox with no timer, fuel burn, bingo or overheat damage; surge cycles; optional VESPER toggle; auto-relaunch after stop/crash | Title **FREE FLIGHT** · **R** toggles rival · Esc pause |
| **Settings & Accessibility** | Difficulty Calm/Standard/Storm (wind/icing/event count/pay ×0.85–1.25), HUD scale 85–110%, reduce flashing & whiteout, colourblind-safe gates, master volume + mute, invert pitch (airborne) — all persisted | **O** key or title `O — SETTINGS` |
| **Feats & logbook** | 20 feats (incl. Festival Flyer, New Horizon, Storm Landfall, Flight School Grad, Postmaster, Refit Owner, Whiteout Survivor, Master Mechanic, Vesper Demolition, **Aurora Crown**) with per-feat progress bars, rank card and routes-completed bar | **T** or Feats button |
| **Co-pilot Wren & morale** | Named co-pilot **Wren** with a portrait-medallion radio card (headset portrait, `WREN · CO-PILOT RADIO` header, newest three messages) and a **WREN MORALE** meter that fills with clean flying (liftoff, clean gates, dead-centre, drops, storm threading, ice shedding, touchdown grade vs misses, bingo, icing, rival gap) and pays up to a 3% `Wren morale bonus` ledger line at debrief; 18 new contextual Wren lines EN/ZH (lift, gate, thread, gate miss, drop, drop miss, storm cell, icing, iced, low fuel, cleared to land, ahead/behind VESPER, grade A/B/C, surge, cell threaded, festival) | Flight HUD · radio log · debrief ledger |
| **Liveries** | Six pilot-selected paint schemes in the hangar picker — **Classic Red** (free), **Festival Gold** (unlock: Festival Flyer feat), **Aurora Teal** (220 c), **Midnight Violet** (unlock: Vesper Slayer), **Rescue Orange** (260 c), **Polar White** (unlock: Flight School Grad) — applied as per-livery tints on the aircraft in title/flight/landing/cockpit views, accent colours on cockpit prop arcs/spinner/glareshield, tinted hangar preview, persisted in `profile.livery`; credit liveries buy once and cannot overspend, feat-locked ones refuse until earned | Hangar livery strip · `livery:<id>` |
| **HUD & views** | ALT/SPD tapes, heading ribbon, attitude ball, tactical radar minimap, landing panel (PAPI/localizer/glideslope), Wren co-pilot radio card + morale, race strip, active emergencies; chase / **cockpit** (drawn canopy frame, prop arcs, 5-dial panel) / orbit cameras. **P** enters Photo Mode: pauses with the HUD hidden for clean shots (tiny hint pill only), `C` keeps cycling chase → cockpit → orbit, `P` / Esc resumes with the HUD back. | **C** cycles camera (also in photo pause) · **M** big map in flight · **P** photo pause |

## Features

**World & art direction (one cohesive indigo/teal/amber night identity)**
- Real 3D archipelago: fused rounded island lobes with ridge noise, flattened airstrip pads and cut approach corridors, vertex-coloured pine lowlands, rocky high ground, snow-dusted crowns and warm town-light spill.
- Animated sea shader: fresnel sky reflection, drifting wave normals, moon glitter, aurora sheen, shallow-water tint and foam rings around islands, storm chop.
- Gradient dusk sky dome: procedural stars with twinkle, crisp moon with maria, soft halo and a cool lunar ice ring, warm afterglow band toward the west, storm-azimuth darkening and lightning flashes.
- Weather depth: occasional shooting stars on slow deterministic cycles, distant storm cells that flicker on the horizon, a low cloud/wisp layer that drifts across the flight corridor at cruise altitude (the plane briefly fogs over flying through it), storm-front cloud mass, snow and rain.
- Six animated aurora curtains (hot green hem → teal/cyan body → violet-pink crown) with wavy folds, curtain gaps and layered vertical rays; additive blending over the live sky, with matching green/teal/violet columns shimmering on the sea below.
- **Aurora surge** (live geomagnetic swell): a 96 s cycle with a smooth peak window, phase-shifted per contract, that brightens the curtains, sky glow and sea reflections, is announced on the co-pilot radio, and is shown in an **AURORA** meter on the HUD (CALM / ACTIVE / SURGE). Gates threaded while the surge is peaking count as surge gates and earn an extra +2% base pay each in the ledger and debrief.
- Six airstrips (Havenport, Kestrel Cay, Skarn Shelf, Lowmoor, Drift Atoll, Frosthollow) with markings, edge lights, threshold lights, rotating aerodrome beacons, approach light string with chasing "rabbit" lights, PAPI rows and hangars.
- 16 lit towns/villages made from houses with glowing windows, street and window-light clusters and bloom glows; three lighthouses with banded towers, lantern rooms, sweeping two-sided beams and tall cool **searchlight shafts** sweeping the sky; harbour industry silhouettes (lit warehouses with warm window strips and gantry cranes with booms, hoist cables and red beacons) on four quays; frozen ponds with pale sky-reflecting ice sheets on the lowlands; three wind turbines with spinning rotors and red beacons; radio masts with obstruction lights.
- Clouds you can fly through (near-camera-safe billboard puffs), a moving storm-front cloud mass, snow and rain particle systems around the camera.
- Detailed procedural twin-prop mail plane: lathe fuselage with ivory/amber/indigo livery warm-lit by the apron glow, lit cockpit and cabin windows with stacked mail-sack silhouettes showing through the glass and soft bloom, wing panel seams with rivet rows and fuselage frame/door lines, tapered dihedral wings with de-ice leading edges and amber tips, engine nacelles, spinning 3-blade props + translucent blur discs, subtle warm-grey engine exhaust puffs, animated flaps, ailerons, elevators and rudder, retracting main/tail gear, nav lights (red/green) with halos, white tail strobe, red beacons, landing lamps + volumetric light cone, contrail ribbons and snow spray kicked up by the wheels during takeoff and landing roll.
- Dense lit island life: clustered town and village lamp sprites (warm amber with occasional cool-white posts), lit harbor waters with moored boat lamps, dark conifer cone clusters on the lower slopes, wind-scoured rock patches and snow ripple shading, lit hangar buildings with glowing doors and apron floodlights, orange windsocks and clear 2-white/2-red PAPI rows beside every approach threshold.

**Flight model (`flight.js`)**
- Thrust/drag/gravity energy model with speed-dependent control authority, coordinated banked turns, stall speed affected by flaps and ice, stall warning + buffet/nose drop, ground effect cushion, crosswind drift and turbulence inside the storm.
- **Crosswind gusts:** a layered slow/fast gust envelope (up to ±30%) pushes the aircraft and strengthens above the surface layer; the HUD wind chip reports peak gusts (`250° / 06G13 KT`), the co-pilot radio warns on strong gust fronts (`radio.gust`) and a one-time `ev.gust` event is logged. A clean touchdown in a gusty crosswind earns up to +5 handling points (`CROSSWIND GUSTS` bar in the landing grade) and a crosswind landing bonus in the pay ledger (`pay.gust`).
- Flaps (4 settings), gear travel with drag, wheel brakes (stronger with tundra gear), fuel burn by throttle, engine temperature with overheat power loss and damage, wing icing build-up in fronts and shedding below 110 m AGL (faster with de-ice boots), structural damage from hard landings, rough fields, overspeed and collisions.
- Landing grading (A+ to F) from five weighted parts: sink rate, centreline offset, touchdown zone, touchdown speed, wings level; hard/bank/gear-up/water/terrain/rough landings produce explicit **WHAT HAPPENED** crash reasons.
- Fuel **BINGO** at 15% with nearest-strip calculation and one-key divert; flameout when dry.

**Career, progression & persistence (`mission.js`, `data.js`)**
- Twelve contracts with distinct personalities: gate runs, mail drops (one and twin), short-strip lighthouse relief, a storm-front express, precision snow-ridge shelf, a long overwater bingo run, a grand circuit, the **Polar Dawn** deadline race (dawn sky palette, tight par, early bonus) and the **Aurora Cascade** surge chain (surge level locked at peak; gates only arm while the surge is above threshold and every gate pays the surge bonus) — each with pay, par time, cargo, wind, storm front, gates and drops.
- Quadratic-Bezier route generator bending away from storm centres, gates aligned to the final approach, drop zones on lit island towns, generated rings clamped above terrain.
- Route board with selected contract details, scroll window, lock/ready/done states and Fly / Hangar / Feats / Map buttons; 5 hangar refits with an **airframe preview** (side-elevation plane ink whose tanks, de-ice boots, tuned engines, tundra gear and night lamps light up when fitted) plus five capability bars (power, range, ice protection, braking, lighting); fuel planner (40–100%, capacity bonus and range/burn/margin estimates); damage repairs; rank progression (Cadet → Coast Legend); 10 feats with per-feat progress bars and a routes-completed bar; localStorage save of credits, unlocks, refits, fuel load, damage, feats and language. H, T and M open and close the hangar, logbook and campaign map cleanly (button or key).
- Pay ledger: base, time bonus/overrun, landing grade bonus, clean-gate bonus, aurora surge bonus (+2% base per surge gate), crosswind landing bonus (up to +3% base for gusty crosswind touchdowns), drop accuracy bonus, divert penalty, damage penalty, fuel & handling; crash voids the contract.
- Co-pilot radio log: a small live panel on the flight HUD showing the newest three short messages (EN/ZH) from a six-entry queue fed by real events — ground clearance, gate pass / miss, dead-centre gate, surge rise and ease, surge-gate bonus, all gates cleared, tower landing clearance, parcel delivered / bullseye / missed, bingo fuel, divert, gust fronts, emergency events, VESPER taunts and the Gull Rock icing warning.
- **Rival ghost race — VESPER:** a violet/ruby spectral rival mail plane flies the same route on its own deterministic pace per contract (par × 0.97–1.11). The HUD carries a `RACE · VESPER` strip with a signed live gap (`+2.6s` / `−1.4s`) and twin-marker course bar plus a world-space VESPER tag; the ghost renders with spectral-livery airframe tints, a violet ribbon trail and aura. Radio taunts/encouragement fire at the start, halfway and touchdown; beating VESPER to touchdown pays an 8% `Beat VESPER` ledger bonus, logs a `ev.rivalWin` event and unlocks the **Vesper Slayer** feat.
- **Seeded emergency events** (live sorties, seeded per contract and scheduled at ~30/52/74% of par; disabled in the scripted sim/unit harness and staged shots): **engine sputter** (thrust cut to ~52–68% with pulsing power; ease the throttle below 55% to restore power, otherwise +4 damage, with grey smoke puffs), **bird flock** (11 dark V-silhouettes crossing ahead; collide and lose 14% speed + 6 damage or dodge cleanly) and **aurora whiteout** (thick teal fog + HUD scanline vignette and glowing instrument rims for ~6.5 s, cleared twice as fast below 110 m AGL). Each has a warning banner, radio line, event record and debrief timeline entry.
- **Flight School** (`F` key or `F — SCHOOL` title button): five guided in-flight lessons — First Takeoff (throttle → liftoff → climb 140 m), Aurora Gates (thread two rings), Icing & Storm (build 25% ice in the front, descend below 110 m to shed under 10%), Crosswind Landing (glide inside 175 m then clean touchdown), Emergency Drill (ease throttle through a forced engine sputter, stay airborne) — each a live HUD checklist card with ticking steps, instructor radio briefs/confirmations, a pop-in **PASSED** stamp overlay, a small credit reward and saved progress in `profile.lessons`.
- **Free Flight sandbox** (title `FREE FLIGHT` button): open sandbox over the whole archipelago with no timer, no fuel burn, no bingo and no overheat damage (HUD shows FREE / NO TIMER), aurora surge cycles, and an optional VESPER ghost toggled with `R` (`Esc` pauses / returns to the board).
- **Settings & Accessibility** (`O` key or the `O — SETTINGS` button beside the title pilot pill; `?shot=settings` preview): **Difficulty** Calm / Standard / Storm scales real systems — wind multiplier 0.70 / 1.00 / 1.28, wing-icing build 0.60 / 1.00 / 1.35, seeded emergency count 2 / 3 / 4 and pay multiplier 0.85 / 1.00 / 1.25 (shown as a `Difficulty … pay factor` ledger line); **HUD scale** 85% / 100% / 110%; **Reduce flashing & whiteout** (dims storm lightning to 30%, whiteout haze/fog to 45% and removes scanlines); **Colourblind-safe gates** (active gates shift teal → blue, amber rings brighten to yellow across the torus, bead sprites and beacons); **Master volume** 0–100% wired to the WebAudio master gain plus mute (also `N`); **Invert pitch (airborne)** flips the pitch axis only once airborne so Up/W takeoff is unchanged. All settings live in `profile.settings`, save automatically and persist.
- **Personal-best ghost**: the fastest clean runway run for each contract is stored in `profile.pb[id]` as `{ time, grade, samples }` with the recorded path downsampled to at most **64 points** (rounded, no per-frame cost). During later runs the PB replay flies alongside as a **teal ghost** with a teal ribbon trail; the debrief route header shows the rolling `PB −x.xs / +x.xs` delta, and the campaign map brief lists the **PERSONAL BEST** time per node. Sim/staged runs keep the PB logic isolated.
- **Letters story arc**: every contract carries a named letter in the `D.LETTERS` data table (title, sender → recipient, one-line story, thank-you, EN/ZH). The debrief shows the delivered letter strip with a red **wax seal**, title, sender → recipient and thank-you line (or “lost with the aircraft” on a crash); the campaign map brief carries a letter line with seal; and the **Letters album** (from the Feats button or the Map bottom bar) displays collected letters in full with sealed-letter placeholders for undelivered routes.
- **Aurora Festival:** while the surge peaks (surge > 0.55), six harbour launch sites fire golden, aqua, rose, violet, amber and blue shells — rising rockets, 22-spark radial shells with white core flashes and shimmering colour streaks reflected on the bay — plus a `radio.festival` line, `ev.festivalRing` events and a 1.5% `pay.festival` burst-ring bonus per gate threaded during the festival. Staged flight sits on the surge crest so the poster shows VESPER, the gate, searchlights, shooting star, aurora curtains/reflections and festival fireworks together.
- **Upgrade shop (5 lines × 3 tiers):** Engine (+6% thrust/climb & cooler cruise per tier), Skis & Brakes (+10% braking, +5% touchdown-zone window, lighter rough-ground drag, coloured skis), De-ice Coils (−26% ice build & faster shedding per tier), Long-Range Tank (+12% capacity per tier), Radio & Lights (+2.5 m gate capture radius & +1% gate pay per tier, antenna mast + brighter lamp arcs). The hangar shows tier pips, next-tier price, a MAX TIER badge, live airframe preview details (belly tank pods, skis, de-ice coil lines, prop glow, radio mast & antenna arcs, light cone) and five capability bars; purchases cannot overspend or exceed Tier III and legacy boolean saves migrate to Tier I.
- **Contract board hints:** each contract card now shows difficulty stars (★1–5), a weather glyph (storm / surge / dawn / clear), your PB time (or `PB —`) and its signature feat hint, alongside pay and status.
- **Campaign map** (`M` key from the title or the `M — MAP` route-board button): an in-canvas archipelago chart rasterised from the live heightfield, with 12 contract nodes (teal ★ for cleared routes, numbered amber rings for unlocked routes, dark × for locked), sampled route curves, storm-cell dashed rings, airport labels, a pulsing selection ring and a right-hand brief with pay / par / VESPER rival time and an **aurora forecast** meter with risk/reward hint (storm high risk, surge locked all-gates bonus, dawn tight window, strong/active/calm). Arrow keys select nodes, Enter flies the node, `M`/Esc returns; fully EN/ZH.
- Flight recorder: route samples at 2.5 Hz, event timeline, per-landing metrics and grade, profile updates, curated **next contract** choices.

**HUD (`hud.js`) — readable amber-on-indigo glass, no tiny grey text**
- Top bar: contract number/name, objective, live distance to objective, flight timer and par.
- Top-centre heading ribbon with 5°/10°/30° ticks, cardinal letters, objective bearing diamond and boxed 3-digit heading.
- Left ALT tape (ft, boxed rolling readout, AGL) and vertical-speed panel with trend arrow; right SPD tape (kt, stall band, ground speed), throttle/fuel/engine-temperature bars and the live AURORA surge meter (CALM / ACTIVE / SURGE with surge-gate bonus hint).
- Artificial horizon ball with bank arc, pointer, pitch ladder and fixed aircraft symbol.
- Bottom strip: GEAR / FLAP / ICE / DMG / BRK lamp chips and a wind compass with from-direction, speed, head/tail and crosswind components.
- Tactical minimap: cached chart, route (flown amber, remaining dashed cyan), gate and drop markers, destination runway, storm-front shading, bingo nearest-strip highlight, aircraft icon.
- World-space objective diamond with distance chip that clamps to the screen edge; warnings (stall, pull up, overspeed, flameout, bingo, divert, icing, overheat, drop-now, gear, low fuel); contextual takeoff/cockpit hints.
- Landing mode panel: PAPI row (4 lamps, 2 white / 2 red on glide), localizer bar, glideslope bar, threshold distance, altitude, crosswind, config check line.
- **Cockpit view** (press C to cycle chase → cockpit → orbit): pilot's-eye camera over the nose deck looking through a drawn canopy frame (windshield bow, A-pillars, side consoles, glareshield lip, prop-blur arcs), with a five-dial instrument panel (airspeed, attitude, altimeter, heading, engine — localized EN/ZH), annunciator chips, the aurora/gate/town view ahead and the contextual `C — CHASE / COCKPIT / ORBIT` hint; photo-orbit camera and an expanded map overlay round out the camera set.

**Screens (`screens.js`)**
- **Title / route board:** cover composition over the live 3D plane-on-runway scene — emblem, large gradient wordmark, taglines, pilot status pill, pulsing "Press Enter to Fly", full controls strip, and the route board with type/weather chips, description, pay/par/distance/wind/cargo cells, five visible contract cards with states, and Fly / Hangar / Feats buttons.
- **Hangar & refits:** upgrade list with costs/owned states, fuel planner with −/+ controls and route estimates, airframe repair, aircraft & career stats.
- **Pilot logbook & feats:** rank card with progress bar and logbook rows, plus a 3×3 feat grid with unlocked descriptions.
- **Pause overlay:** full controls grid and Resume / Restart / Abort buttons.
- **Flight recorder debrief:** designed report over a live aurora backdrop with cropped route-trace map (altitude-coloured trace, gates, storm, start/destination), altitude + speed graph, big landing grade that stamps in with a pop-and-settle animation inside a rotated double-line stamp, touchdown metrics and score bars (plus a crosswind-gusts handling bar on gusty landings), event timeline (including surge gates and gust fronts), pay ledger with total and bank, feats earned, next-contract cards and a Route Board button. Crashes show a prominent **WHAT HAPPENED** panel instead of the grade.

**Audio (`audio.js`)**
- Fully synthesised: twin-engine drone driven by throttle, wind noise driven by airspeed and turbulence, slow minor-chord night pad, stall horn beep, alert pulse and one-shot chimes (ring, ok, warn, click, drop, crash). Gate chimes are an ascending pentatonic **arpeggio whose length follows the gate streak**; touchdown triggers a low **thump** (sine drop + low-passed noise) with a matching visual **snow-spray burst** behind the wheels; every new co-pilot radio line lands with a short **static blip**. Starts on first input and never during headless screenshots.

## Contracts at a glance

| # | Contract | Type | Route | Gates | Pay | Par | Signature idea |
|---|---|---|---|---|---|---|
| 01 | First Light Run | Aurora gates | Havenport → Kestrel Cay | 5 | 480 | 5:20 | Learn the coast; storm front off the port wing |
| 02 | Lowmoor Drop | Mail drop | Havenport → Lowmoor | 3 + drop | 560 | 5:00 | Drop inside the lit town zone |
| 03 | Keeper's Relief | Lighthouse relief | Kestrel Cay → Drift Atoll | 3 | 640 | 5:10 | 440 m atoll strip beside the beam |
| 04 | Aurora Circuit | Aurora gates | Kestrel Cay → Lowmoor | 6 | 720 | 6:00 | Six-gate sweep across the heart |
| 05 | Storm Front Express | Storm front | Lowmoor → Frosthollow | 4 | 880 | 5:30 | Moving front, icing, descend to shed |
| 06 | Skarn Shelf Precision | Precision landing | Frosthollow → Skarn Shelf | 3 | 840 | 5:00 | 500 m snowbound shelf |
| 07 | Bingo over Drift | Aurora gates | Skarn Shelf → Drift Atoll | 4 | 760 | 4:50 | Headwind overwater leg; watch the gauge |
| 08 | Night Owl Charter | Storm front | Havenport → Frosthollow | 5 | 940 | 5:40 | Live front across the whole coast |
| 09 | Twin Drops | Mail drop | Kestrel Cay → Havenport | 3 + 2 drops | 700 | 4:50 | Two pouches, two lit zones |
| 10 | The Grand Circuit | Aurora gates | Lowmoor → Kestrel Cay | 7 | 1100 | 6:40 | Seven gates, storm and the long run home |
| 11 | Polar Dawn | Dawn deadline race | Frosthollow → Havenport | 5 | 1250 | 3:55 | Tight dawn deadline under an amber-pink sky |
| 12 | Aurora Cascade | Aurora surge chain | Drift Atoll → Kestrel Cay | 5 | 1050 | 7:00 | Sky locked at surge peak; gates only arm during surge and all pay surge bonuses |
| 13 | Aurora Crown | Aurora Crown finale | Kestrel Cay → Havenport | 4 + 2 drops | 1500 | 6:20 | Locked until 6 contracts done: locked surge, storm cells + front, VESPER, two drops, graded landing |

**Hangar refits (five lines × three tiers):** Engine 320/560/860 c · Skis & Brakes 280/480/760 c · De-ice Coils 300/520/820 c · Long-Range Tank 260/460/740 c · Radio & Lights 240/420/680 c. Legacy note: Long-Range Tanks (420 c, +30% fuel capacity) · De-Ice Boots (480 c, slower icing, faster shedding) · Tuned Engines (560 c, +15% thrust, cooler cruise) · Tundra Gear (440 c, +22% braking, gentler rough-ground landings) · Night Lamps (380 c, enhanced landing/field lighting).
**Feats:** First Light · Greased · Gate Runner · Storm Rider · Ice Pilot · Bingo Fuel · Night Owl · Coast Courier · Coast Legend.
**Ranks:** Cadet → Mail Courier → Night Pilot → Aurora Captain → Coast Legend.

## Project layout

```
game/
  index.html            page shell, styles, classic <script> load order (no modules, no network)
  src/
    i18n.js             bilingual EN/ZH dictionary; exports AP.L(key,args), AP.D(obj), AP.I18N
    data.js             world & career data: island lobes, airstrips, towns, lighthouses, contracts, refits, feats, ranks
    util.js             math, formatting, seeded RNG/hash/fbm, vec3 helpers, mat4 builders (AP.U, AP.M)
    terrain.js          heightfield generator, pad/corridor flattening, ground & runway queries, terrain mesh, minimap chart
    flight.js           flight model, wind/turbulence, fuel/heat/icing/damage, landing grading, crash causes
    mission.js          profile & saves, route builder, in-flight objectives, divert, pay ledger, feats, staged scenes
    meshes.js           MeshBuilder (MB) + procedural plane, runways, towns, lighthouses, turbines, masts, rings, beams
    gl.js               WebGL helpers: programs, buffers, procedural sprite textures
    renderer.js         WebGL renderer: sky/sea/aurora/lit/additive/sprite shaders, clouds, weather, plane, sprites, trails
    audio.js            WebAudio synth: engines, wind, pad, horn, chimes
    hud.js              UI toolkit (AP.UI) + flight HUD (AP.HUD) incl. tapes, horizon, minimap, landing panel, cockpit, big map
    screens.js          title/route board, hangar, feats, pause, flight-recorder debrief (AP.Screens)
    main.js             bootstrap, input, cameras, game loop, staging (?shot=), action routing (AP.GAME)
screenshots/            1-title.jpg, 2-flight.jpg, 3-landing.jpg, 4-debrief.jpg (1280×720 JPEG, rendered in-engine)
shots.json              screenshot capture queries (the four ?shot= modes)
main.ts, serve.ts       make.fun entry packager and local static server (Node standard library only)
vendor/                 vendored make.fun dossier builder (unmodified)
LICENSE                 MIT license (kept from starter)
```

## Verification & tests

- **Syntax:** `node --check` passes on every `game/src/*.js`.
- **Offline:** no `http://` or `https://` references anywhere under `game/`; no external assets, fonts, or requests. Everything (meshes, textures, shaders, sounds, UIs) is generated at runtime.
- **Gameplay autopilot (Node harness against the real modules):** all twelve contracts complete end-to-end with a scripted autopilot — takeoff, all gates, both drop types, tower clearance, touchdown, debrief, pay ledger and progression (including Polar Dawn and Aurora Cascade). Clean runway touchdowns were verified at Kestrel Cay (First Light Run, The Grand Circuit), Drift Atoll (Keeper's Relief, Bingo over Drift), Lowmoor (Aurora Circuit), Skarn Shelf (Skarn Shelf Precision) and Frosthollow (Night Owl Charter); the three drop-run sorties (Lowmoor Drop, Storm Front Express, Twin Drops) finish their objectives and debrief with off-runway rough-landing grades under the test autopilot's simple approach controller. A typical run: First Light Run — 5/5 gates, touchdown 6.7 m right of centreline, sink 0.1 m/s, grade B, pay ledger and save profile updated.
- **Unit tests (27 passing):** storm icing build-up and low-altitude shedding (plain and de-ice boots), stall + recovery, flameout, bingo/divert, PAPI logic (2 white / 2 red on glide, all red low, all white high), landing grade thresholds, runway touchdown grading, gear-up and excessive-sink crashes, sea ditching and crash debrief (zero pay, no unlock), sustained-throttle overheat, flap cycling and gear travel.
- **Screenshots:** four staged scenes rendered by headless Edge at exactly 1280×720 and exported as JPEG at 172,794 / 176,509 / 173,659 / 195,994 bytes (limit 262,144).
- **Localization:** full English and Simplified Chinese dictionaries; Chinese title and HUD were rendered and checked for layout fit.
- **v13 systems:** 13 contracts (Aurora Crown finale locked until 6 completions: unlock check false at 0 done, true at 6), 13 letters, 20 feats, 6 liveries. Livery logic checks: feat-locked `polar_white` refused, `festival_gold` applied free after earning `festival_ring`, credit livery `aurora_teal` bought for 220 c, `rescue_orange` refused at 50 c (no overspend). Wren morale hooks cover liftoff/gates/threads/drops/cells/icing/bingo/rival/landing grades with a `pay.morale` ledger line; sim now passes **13/13 contracts** (Aurora Crown: 4/4 rings, 2/2 drops, debrief reached, VESPER beaten, surge + storm-thread + Wren morale + festival lines in ledger). Staged title/flight/landing use the Festival Gold livery; debrief stays readable.
- **v12 systems:** radar minimap renders range rings, rotating sweep, SCAN/IN CELL chip, drifting storm cells with icing rings, VESPER diamond and destination ring; the effective storm (front or strongest drifting cell) feeds flight turbulence/icing. Logic checks: `MS.dailyFor('2026-12-20')` deterministic (idx 2, seed stable, differs on 2026-12-21); cell entry raises `inStorm`, sets `radio.cellIn`/`ev.cellIn`, ≥1.2 s inside then exiting banks `radio.cellThread`/`ev.stormThread` and a `pay.stormThread` ledger line; finalize accumulates logbook `gates`, `grades`, `rivalWins`, `bestScore`. Photo Mode verified via headless keys (P pauses+photo, C cycles camera, P resumes HUD); staged `?shot=logbook` preview available.
- **v11 systems:** staged cover composes festival bursts, the VESPER ghost and a harbour searchlight in the open sky beside the route board (camera-ray placement, no layout change); title tagline lists rival race, festival, 15 upgrades, flight school and 12 letters (EN/ZH). Mail-drop spectacle adds parachute canopy/beacon/landing flare visuals, `radio.dropAway` and a ticked debrief replay line; harbour life adds capped boat lamps, ice-floe sparkle and window flicker. Staged 4-screenshot set re-verified: title 171,063 / flight 170,898 / landing 167,804 / debrief 192,985 bytes.
- **v9 systems:** difficulty scaling verified in a Node harness (events 2/3/4, wind 4.24/4.58/4.93 kt-equivalent, ice 9.5/12.5/15.1%, totals 576/678/848 c with diff ledger −102/0/+170 c), PB ghost logic (slower run keeps best + +60 s delta; faster run replaces it with −30 s and 64 capped samples), settings save/load round-trip and audio-volume clamping; colourblind gate colours, reduced flashing, HUD scaling and inverted pitch are wired in the renderer/HUD/input paths. Per-frame allocation fixes: the 24-float sea shallow uniform buffer is now preallocated once (`SHALLOW_BUF`) instead of per frame, and the cloud-cluster depth sort reuses preallocated scratch records (`CC_SCRATCH`) instead of allocating objects + arrays every frame; PB ghost interpolation is O(64) array reads.
- **v7 systems:** headless checks confirm `H`/`T`/`M` screens open and close cleanly from the title, Enter reaches flight with the VESPER ghost armed and zero console errors, holding ArrowUp lifts off, and `C` cycles chase → cockpit → orbit. Scripted event-logic checks verify sputter throttling/power loss and eased recovery, bird-strike damage/speed loss, whiteout ramp, and the VESPER beat bonus + feat path; staged `?shot=cockpit` and `?shot=map` previews are available.

## License

MIT — see [LICENSE](LICENSE).
