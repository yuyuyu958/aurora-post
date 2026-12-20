// AURORA POST — flight.js
// Semi-physical flight model for the twin-prop mail plane: thrust/drag/lift energy, coordinated banked
// turns, stall + buffet, ground effect, crosswind & gusts, flaps/gear/brakes, fuel burn, engine heat,
// wing icing (build in storm fronts, shed by descending), damage, landing grading and crash causes.
// Exports: AP.Flight — create(ap, contract, upgrades, fuelLoad, damage), update(state, input, dt, env),
// resetEvents, toggleGear, toggleFlaps, gradeLanding(metrics, rwyLen), gradeMult, windRel(state), crash.
'use strict';
(function (AP) {
  const U = AP.U, M = AP.M, D = AP.DATA, T = AP.Terrain;
  const F = {};
  const G_ACC = 9.81, KT = 0.5144, M2KT = 1.94384;

  function ev() { return { lift: false, bingo: false, overheat: false, cold: false, oilLow: false, flameout: false, landed: false, crash: false, shed: false, shedAmt: 0 }; }

  // Create the aircraft ready for take-off at the departure airstrip threshold.
  F.create = function (ap, contract, upgrades, fuelLoad, damage, wear) {
    const up = upgrades || {};
    const tier = v => typeof v === 'number' ? Math.max(0, Math.min(3, Math.floor(v))) : (v ? 1 : 0);
    const tTanks = tier(up.tanks), tDeice = tier(up.deice), tEngine = tier(up.engine), tGear = tier(up.gear), tLamps = tier(up.lamps);
    const u0 = -ap.len * 0.5 + 44;
    const s = {
      x: ap.x + ap.dirx * u0, z: ap.z + ap.dirz * u0, y: ap.elev + AP.PLANE_H,
      yaw: U.rad(ap.hdg), pitch: 0, roll: 0, speed: 0, vy: 0, yawRate: 0,
      throttle: 0, fuel: fuelLoad, fuelLoad: fuelLoad, capacity: 1 + 0.12 * tTanks, fuelUsed: 0,
      engineTemp: 46, carbHeat: false, oilPress: 62, peakEngineTemp: 46, cold: false, ice: 0, peakIce: 0, damage: damage || 0, wear: Math.max(0, Math.min(100, wear || 0)),
      tanks: tTanks > 0, deice: tDeice > 0, engineUp: tEngine > 0, tundra: tGear > 0, lamps: tLamps > 0,
      tankTier: tTanks, deiceTier: tDeice, engineTier: tEngine, gearTier: tGear, lampsTier: tLamps,
      gearDown: true, gear: 1, flaps: 0, brake: false,
      onGround: true, groundSpeed: 0, airTime: 0, agl: 0,
      stall: false, overheat: false, bingo: false, overspeed: false,
      landed: false, crashed: false, crash: null, touchdown: null, rough: false, burstT: 0,
      shake: 0, turb: 0, inStorm: 0, gust: 0, gustKt: contract.wind.kt,
      wind: { x: 0, z: 0, kt: contract.wind.kt, dir: contract.wind.dir },
      trails: [[], [], [], []], trailAcc: 0, autoBrake: false,
      ev: ev(), time: 0
    };
    return s;
  };
  F.resetEvents = function (s) { s.ev = ev(); };

  F.toggleGear = function (s) { if (!s.crashed) s.gearDown = !s.gearDown; };
  F.toggleFlaps = function (s) { if (!s.crashed) s.flaps = (s.flaps + 1) % 4; };
  F.toggleCarbHeat = function (s) { if (s && !s.crashed) s.carbHeat = !s.carbHeat; return !!(s && s.carbHeat); };

  // Landing grade from sink rate, lateral offset, touchdown zone, speed and bank.
  // Optional third argument `gust` = { bonus: 0..1 } rewards handling a gusty crosswind at touchdown with up to
  // +5 handling points (the crosswind bar only appears on gusty landings; calm landings keep the classic 100 scale).
  F.gradeLanding = function (m, rwyLen, gust, zoneMul) {
    const pts = {};
    const sink = Math.max(0, m.sink);
    pts.sink = sink <= 0.6 ? 30 : sink <= 1.2 ? 27 : sink <= 2.0 ? 23 : sink <= 3.0 ? 16 : sink <= 4.2 ? 9 : 2;
    const al = Math.abs(m.lateral);
    pts.center = al <= 2.5 ? 25 : al <= 6 ? 22 : al <= 10 ? 18 : al <= 16 ? 12 : al <= 24 ? 6 : 1;
    const hi = Math.min(265, Math.max(120, (rwyLen || 560) * 0.42 * (zoneMul || 1))); // Skis & Brakes tiers widen the ideal touchdown zone
    let zp = m.zone >= 45 && m.zone <= hi ? 25 : (m.zone > hi ? 25 - (m.zone - hi) * 0.11 : 25 - (45 - m.zone) * 0.45);
    pts.zone = U.clamp(Math.round(zp), 0, 25);
    const dv = Math.abs(m.speed - 34);
    pts.speed = dv <= 3 ? 15 : dv <= 6 ? 12 : dv <= 10 ? 8 : dv <= 16 ? 4 : 1;
    pts.bank = m.bank <= 2 ? 5 : m.bank <= 5 ? 3 : m.bank <= 9 ? 1 : 0;
    const max = { sink: 30, center: 25, zone: 25, speed: 15, bank: 5 };
    const gb = gust && gust.bonus > 0 ? U.clamp(gust.bonus, 0, 1) : 0;
    let score = pts.sink + pts.center + pts.zone + pts.speed + pts.bank;
    if (gb > 0) { pts.xwind = Math.round(5 * gb); max.xwind = 5; score += pts.xwind; }
    const grade = score >= 93 ? 'A+' : score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 62 ? 'C' : score >= 48 ? 'D' : 'F';
    return { score, grade, pts, max };
  };
  F.gradeMult = { 'A+': 0.25, 'A': 0.18, 'B': 0.10, 'C': 0, 'D': -0.15, 'F': -0.4 };

  function crash(state, key, params) {
    state.crashed = true; state.crash = { key, params: params || {} };
    state.speed = 0; state.groundSpeed = 0; state.vy = 0; state.throttle = 0;
    state.ev.crash = true;
  }
  F.crash = crash;

  function contact(state, gy) {
    const rw = T.runwayAt(state.x, state.z), rawH = T.heightAt(state.x, state.z);
    const fwdHx = Math.sin(state.yaw), fwdHz = -Math.cos(state.yaw);
    const sink = Math.max(0, -state.vy), bankDeg = Math.abs(state.roll) * 57.2958;
    let side = 'left', lat = 0, zone = 0, dirSign = 1;
    if (rw) {
      const d = fwdHx * rw.ap.dirx + fwdHz * rw.ap.dirz; dirSign = d >= 0 ? 1 : -1;
      lat = dirSign > 0 ? rw.v : -rw.v;
      zone = dirSign > 0 ? rw.u + rw.ap.len * 0.5 : rw.ap.len * 0.5 - rw.u;
      const gearOk = state.gearDown && state.gear > 0.9;
      if (!gearOk) { crash(state, 'crash.gear'); return; }
      if (bankDeg > 20) { crash(state, 'crash.bank', { v: bankDeg.toFixed(0) }); return; }
      if (sink > 6.2) { crash(state, 'crash.runway', { v: sink.toFixed(1) }); return; }
      if (Math.abs(d) < 0.76) { crash(state, 'crash.rough'); return; }
      if (state.speed > 96) { crash(state, 'crash.structure'); return; }
      // regular runway touchdown: a gusty crosswind handled cleanly earns up to +5 handling points
      const wr = F.windRel(state), xwindKt = Math.abs(wr.cross), gustKt = state.gustKt || state.wind.kt || 0;
      const baseKt = state.wind.kt || gustKt, gustExcess = Math.max(0, gustKt - baseKt);
      const gustBonus = sink <= 2.6 && bankDeg <= 9 && xwindKt >= 4 && gustExcess >= 2 ? U.clamp((xwindKt * 0.5 + gustExcess * 0.5) / 11, 0, 1) : 0;
      const iceStrip = !!rw.ap.ice;
      const g = F.gradeLanding({ sink, lateral: lat, zone, speed: state.speed, bank: bankDeg }, rw.ap.len, { bonus: gustBonus }, 1 + 0.05 * (state.gearTier || 0));
      let dmg = 0;
      if (sink > 2.2) dmg += Math.round((sink - 2.2) * 6);
      if (Math.abs(lat) > 22) dmg += 6;
      if (iceStrip) { g.grade = 'D'; g.score = Math.min(g.score, 62); g.pts = g.pts || {}; dmg += sink > 1.6 ? 9 : 5; } // emergency ice strip: rough graded, capped at D
      state.damage = Math.min(100, state.damage + dmg);
      if (state.damage >= 100) { crash(state, 'crash.structure'); return; }
      state.landed = true; state.rough = iceStrip; state.onGround = true; state.groundSpeed = state.speed;
      state.y = rw.ap.elev + AP.PLANE_H; state.vy = 0; state.roll = 0; state.pitch = 0;
      state.yaw = U.rad(rw.ap.hdg + (dirSign < 0 ? 180 : 0));
      state.burstT = 0.95; // snow-spray burst timer (visual only)
      state.touchdown = {
        grade: g.grade, score: g.score, pts: g.pts, max: g.max, sink, lateral: lat, zone,
        speed: state.speed, speedKt: state.speed * M2KT, bankDeg, apId: rw.ap.id, rough: iceStrip, iceStrip, damage: dmg, dirSign,
        xwindKt, gustKt, gustBonus
      };
      state.ev.landed = true;
      return;
    }
    // not on a runway
    const gearOk = state.gearDown && state.gear > 0.9;
    if (rawH < 0.35) { crash(state, 'crash.water'); return; }
    const gentle = gearOk && sink <= 2.6 && bankDeg < 12 && state.pitch > -0.2 && state.pitch < 0.32 && state.speed < 50;
    if (gentle) {
      const dmg = state.tundra ? 22 : 36;
      state.damage = Math.min(100, state.damage + dmg);
      if (state.damage >= 100) { crash(state, 'crash.structure'); return; }
      state.landed = true; state.rough = true; state.onGround = true; state.groundSpeed = state.speed;
      state.y = gy + AP.PLANE_H; state.vy = 0; state.roll = 0;
      state.burstT = 0.8;
      state.touchdown = {
        grade: 'F', score: 18, pts: { sink: 0, center: 0, zone: 0, speed: 0, bank: 0 }, max: { sink: 30, center: 25, zone: 25, speed: 15, bank: 5 },
        sink, lateral: 60, zone: 0, speed: state.speed, speedKt: state.speed * M2KT, bankDeg, apId: null, rough: true, damage: dmg
      };
      state.ev.landed = true;
      return;
    }
    if (!gearOk) { crash(state, 'crash.gear'); return; }
    if (bankDeg >= 12) { crash(state, 'crash.bank', { v: bankDeg.toFixed(0) }); return; }
    if (state.vy > -0.6 && sink < 0.6) { crash(state, 'crash.terrain'); return; }
    crash(state, 'crash.sink', { v: sink.toFixed(1) });
  }

  // Main integration step. input = {pitch, roll, yaw, throttle, brake}; env = {wind, storm|null, time, cargo}.
  F.update = function (state, input, dt, env) {
    if (state.crashed) return;
    state.time += dt; state.brake = !!input.brake;
    if (state.burstT > 0) state.burstT = Math.max(0, state.burstT - dt);
    const t = env.time, rwNow = T.runwayAt(state.x, state.z);
    const gyNow = rwNow ? rwNow.ap.elev : Math.max(0, T.heightAt(state.x, state.z));
    const agl = Math.max(0, state.y - AP.PLANE_H - gyNow);
    state.agl = agl;
    const fwdHx = Math.sin(state.yaw), fwdHz = -Math.cos(state.yaw);

    // ---- wind: base wind (reduced near the ground) + gusts + storm turbulence ----
    const toward = U.rad(env.wind.dir + 180), wScale = env.wind.kt * KT * 0.72;
    let wx = Math.sin(toward) * wScale, wz = -Math.cos(toward) * wScale;
    let inside = 0;
    if (env.storm) {
      const d = Math.hypot(state.x - env.storm.x, state.z - env.storm.z);
      if (d < env.storm.r * 1.04) inside = (1 - U.smooth(env.storm.r * 0.52, env.storm.r * 1.04, d)) * env.storm.intensity;
    }
    const tf = 0.56 + 0.44 * U.sat(agl / 75);
    // gust envelope: a slow swell plus a faster ripple (range about -1..1); gusts push harder above the surface layer
    const gw = Math.sin(t * 0.83 + 1.1) * 0.62 + Math.sin(t * 2.1 + 0.4) * 0.38;
    const gust = 1 + 0.30 * gw;
    wx = wx * gust * tf + inside * 5.0 * (Math.sin(t * 1.9) + 0.55 * Math.sin(t * 4.3 + 1.2));
    wz = wz * gust * tf + inside * 5.0 * (Math.cos(t * 1.57 + 0.6) + 0.55 * Math.sin(t * 3.7 + 0.3));
    const headwind = -(wx * fwdHx + wz * fwdHz);
    state.wind.x = wx; state.wind.z = wz; state.wind.kt = env.wind.kt; state.wind.dir = env.wind.dir;
    state.gust = gw; state.gustKt = Math.round(env.wind.kt * (1 + 0.30 * Math.max(0, gw))); // reported peak gust (kt)
    state.inStorm = inside; state.turb = U.clamp(inside + Math.abs(gust - 1) * 0.22, 0, 1.2);

    // ---- engine: throttle, fuel burn, temperature ----
    state.throttle = U.clamp(state.throttle + (input.throttle || 0) * 0.62 * dt, 0, 1);
    if (state.fuel <= 0) {
      state.fuel = 0; state.throttle = 0;
      if (!state.ev.flameout) { state.ev.flameout = true; state.bingo = true; }
    }
    const burning = state.fuel > 0 && !env.free; // free-flight sandbox: no fuel burn, bingo or overheat damage
    if (burning) {
      const burn = (0.024 + 0.17 * Math.pow(state.throttle, 1.4)) / state.capacity * dt * (1 + 0.10 * (env.heavy || 0)) * (env.burnMul || 1); // heavy freight +10%, fuel grade burn factor
      const used = Math.min(state.fuel, burn);
      state.fuel -= used; state.fuelUsed += used;
    }
    if (!env.free && !state.bingo && state.fuel <= D.BINGO_PCT) { state.bingo = true; state.ev.bingo = true; }
    const carbOn = !!state.carbHeat;
    const tempTarget = 46 + 62 * state.throttle * (1 - 0.02 * (state.engineTier || 0)) + (carbOn ? 12 : 0); // carb heat warms intake air and prevents cold running
    state.engineTemp += (tempTarget - state.engineTemp) * (1 - Math.exp(-dt * (carbOn ? 0.16 : 0.075)));
    if (state.engineTemp < 15) state.engineTemp = 15; if (state.engineTemp > 118) state.engineTemp = 118; // capped thermal range
    state.peakEngineTemp = Math.max(state.peakEngineTemp || 46, state.engineTemp);
    const over = !env.free && state.engineTemp > 104;
    if (over && !state.overheat) { state.ev.overheat = true; }
    state.overheat = over;
    state.cold = state.engineTemp < 52 && !carbOn;
    if (state.cold && !state.ev.cold) state.ev.cold = true;
    if (over && !env.free) state.damage = Math.min(100, state.damage + 0.35 * dt);
    // oil pressure gauge send: rises with throttle, sags when cold or overheated, drops with damage & wear (capped 22..96 psi)
    let oilT = 64 + 9 * state.throttle + (state.engineTemp - 85) * 0.32 - state.damage * 0.26 - (state.wear || 0) * 0.08;
    if (state.engineTemp < 52) oilT -= 9; if (state.engineTemp > 100) oilT -= (state.engineTemp - 100) * 1.35;
    oilT = U.clamp(oilT, 22, 96);
    state.oilPress += (oilT - (state.oilPress === undefined ? 62 : state.oilPress)) * (1 - Math.exp(-dt * 0.9));
    if (!env.free && state.oilPress < 42 && !state.ev.oilLow) state.ev.oilLow = true;

    // ---- wing icing: builds inside the storm front, sheds below 110 m AGL (faster with de-ice boots) ----
    const prevIce = state.ice, iceMul = env.iceMul === undefined ? 1 : env.iceMul; // difficulty scales ice build-up
    const dTier = state.deiceTier || 0;
    if (agl < 110) {
      // warm air below the cloud deck: ice always sheds here, faster with each De-ice Coils tier
      state.ice -= (0.075 + (state.deice ? 0.09 + 0.03 * dTier : 0)) * dt;
    } else {
      if (inside > 0.06) state.ice += inside * (state.deice ? 0.014 : 0.034) * (1 - 0.26 * dTier) * iceMul * dt;
      else state.ice -= (state.deice ? 0.012 + 0.004 * dTier : 0.003) * dt;
      if (state.deice && agl < 260) state.ice -= (0.03 + 0.01 * dTier) * dt;
    }
    state.ice = U.clamp(state.ice, 0, 1);
    if (state.ice > state.peakIce) state.peakIce = state.ice;
    if (state.peakIce > 0.3 && prevIce >= 0.08 && state.ice < 0.08 && !state.ev.shed) { state.ev.shed = true; state.ev.shedAmt = state.peakIce; }

    // ---- gear travel ----
    const gt = state.gearDown ? 1 : 0;
    if (state.gear !== gt) state.gear = U.clamp(state.gear + (gt > state.gear ? 1 : -1) * dt / 1.5, 0, 1);

    state.airspeedKt = 0;
    if (state.onGround) {
      // ================= GROUND ROLL: take-off, taxi, landing rollout =================
      let gs = state.groundSpeed;
      // nose-wheel steering: Q/E rudder, and left/right (incl. A/D) also steer the aircraft along the ground
      if (gs > 1.2) state.yaw += ((input.yaw || 0) + (input.roll || 0) * 0.8) * 0.5 * U.clamp(gs / 12, 0.2, 1) * dt;
      const rotTarget = (!state.landed && gs > 22 && input.pitch > 0.15) ? 0.10 : 0;
      state.pitch += (rotTarget - state.pitch) * (1 - Math.exp(-dt * 3));
      state.roll *= Math.exp(-dt * 6);
      const airspeed = Math.max(0, gs + headwind * 0.85);
      const mass = 1.18 + 0.1 * (state.fuelLoad / 100) * state.capacity - 0.04 * ((env.cargo || 180) / 250) + 0.16 * (env.heavy || 0); // heavy freight = sluggish climb
      const epowG = env.power === undefined ? 1 : env.power; // emergency engine-sputter power multiplier
      const wornT = 1 - 0.12 * (state.wear || 0) / 100, wornB = 1 - 0.10 * (state.wear || 0) / 100; // capped wear penalty (max -12% thrust, -10% brakes)
      const thrust = 6.32 * state.throttle * (1 + 0.06 * (state.engineTier || 0)) * (1 - 0.25 * state.damage / 100) * (state.engineTemp > 104 ? 0.8 : state.cold ? 0.94 : 1) * epowG * wornT / mass;
      const braking = (input.brake || state.autoBrake) ? 4.0 * (state.tundra ? 1.12 : 1) * (1 + 0.10 * (state.gearTier || 0)) * wornB : 0;
      const rw = rwNow;
      let decel = 0.55 + 0.0022 * gs * gs + braking;
      if (!rw) decel += Math.max(1.4, (state.tundra ? 2.4 : 3.4) - 0.25 * (state.gearTier || 0)); // rough-ground friction eases with Skis & Brakes tiers
      gs = Math.max(0, gs + (thrust - decel) * dt);
      state.groundSpeed = gs; state.speed = airspeed; state.vy = 0;
      state.x += Math.sin(state.yaw) * gs * dt; state.z += -Math.cos(state.yaw) * gs * dt;
      const newRw = T.runwayAt(state.x, state.z);
      const th = T.heightAt(state.x, state.z);
      state.y = (newRw ? newRw.ap.elev : Math.max(0, th)) + AP.PLANE_H;
      // roll off into the sea? (pads keep runways safe)
      if (!newRw && th < 0.3) { crash(state, 'crash.water'); return; }
      // lift-off: rotate at speed, nose comes up, plane leaves the ground
      const rotateV = (state.flaps > 0 ? 27.2 : 30.2) * (1 + 0.1 * state.ice);
      if (state.pitch > 0.055 && airspeed >= rotateV && gs > 22) {
        state.onGround = false; state.pitch = Math.max(state.pitch, 0.125); state.airTime = 0;
        state.vy = Math.max(0.4, airspeed * Math.sin(state.pitch)); state.ev.lift = true;
      }
      if (state.rough && !newRw && gs > 14) state.damage = Math.min(100, state.damage + 0.6 * dt);
    } else {
      // ================= AIRBORNE =================
      state.airTime += dt;
      const speed = state.speed;
      const mass = 1.18 + 0.1 * (state.fuelLoad / 100) * state.capacity - 0.04 * ((env.cargo || 180) / 250) + 0.16 * (env.heavy || 0);
      const epowA = env.power === undefined ? 1 : env.power; // emergency engine-sputter power multiplier
      const thrust = 6.32 * state.throttle * (1 + 0.06 * (state.engineTier || 0)) * (1 - 0.25 * state.damage / 100) * (state.engineTemp > 104 ? 0.8 : state.cold ? 0.94 : 1) * epowA * (1 - 0.12 * (state.wear || 0) / 100) / mass;
      const dragK = 0.00076 * (1 + 0.145 * state.flaps + 0.2 * state.gear + 0.58 * state.ice + 0.12 * state.damage / 100);
      const wingSpan = 17.2;
      const ge = agl < wingSpan ? (1 - agl / wingSpan) * (0.45 + 0.35 * state.flaps / 3) : 0; // ground-effect cushion
      const stallV = 27.5 * (1 - 0.035 * state.flaps) * (1 + 0.24 * state.ice) - 1.6 * ge;
      state.stall = speed < stallV + 0.4;
      state.overspeed = speed > 97;
      if (state.overspeed) state.damage = Math.min(100, state.damage + 2.5 * dt);
      const eff = U.clamp(speed / 38, 0.25, 1.12) * (state.stall ? 0.4 : 1);
      // pilot controls: positive pitch-up authority eases toward a speed-dependent climb ceiling, so holding Up/W
      // from the runway (which also feeds throttle) settles into a safe arcade climb instead of a stall loop
      let pRate = (input.pitch || 0) * 0.82 * eff;
      if (pRate > 0) {
        const pitchCeil = 0.28 + U.clamp((speed - 35) / 50, 0, 1) * 0.26; // ~16° just after liftoff, ~31° at high speed
        pRate *= U.clamp((pitchCeil - state.pitch) / 0.10, 0, 1);
      }
      state.pitch += pRate * dt;
      state.roll += (input.roll || 0) * 1.95 * eff * dt;
      if (Math.abs(input.roll || 0) < 0.05) state.roll *= Math.exp(-dt * 0.32);
      if (state.turb > 0.02) {
        state.roll += Math.sin(t * 6.3 + 0.7) * 0.17 * state.turb * dt;
        state.pitch += Math.sin(t * 5.1 + 1.9) * 0.07 * state.turb * dt;
      }
      // coordinated turn from bank + rudder yaw
      state.yawRate = Math.tan(state.roll) * G_ACC / Math.max(speed, 22) * 0.95 + (input.yaw || 0) * 0.34 * eff;
      state.yaw += state.yawRate * dt;
      if (state.stall) { state.pitch -= 0.42 * dt; state.roll += Math.sin(t * 3.1) * 0.22 * dt; }
      state.pitch = U.clamp(state.pitch, -1.05, 1.05); state.roll = U.clamp(state.roll, -1.18, 1.18);
      // energy: thrust - drag - gravity along flight path
      const dv = thrust - dragK * speed * speed - G_ACC * Math.sin(state.pitch) * 0.55;
      state.speed = Math.max(4, speed + dv * dt);
      const sinkExtra = state.stall ? (stallV - speed) * 0.55 + 2.2 : 0;
      state.vy = state.speed * Math.sin(state.pitch) - sinkExtra * (1 - 0.55 * ge);
      state.x += (state.speed * Math.cos(state.pitch) * fwdHx + wx) * dt;
      state.z += (state.speed * Math.cos(state.pitch) * fwdHz + wz) * dt;
      state.y += state.vy * dt;
      const gy = Math.max(0, T.heightAt(state.x, state.z));
      state.agl = Math.max(0, state.y - AP.PLANE_H - gy);
      if (state.y - AP.PLANE_H <= gy + 0.04) { contact(state, gy); }
      // contrail / wake ribbons: wingtip vortices + engine exhaust tracers
      if (!state.crashed) {
        state.trailAcc += dt;
        if (state.trailAcc >= 0.055) {
          state.trailAcc = 0;
          const b = M.basis(state.yaw, state.pitch, state.roll);
          for (let k = 0; k < 4; k++) {
            const lp = AP.World.plane.trailPts[k];
            const w = [lp[0] * b.R[0] + lp[1] * b.U[0] - lp[2] * b.F[0], lp[0] * b.R[1] + lp[1] * b.U[1] - lp[2] * b.F[1], lp[0] * b.R[2] + lp[1] * b.U[2] - lp[2] * b.F[2]];
            const arr = state.trails[k]; arr.push({ x: state.x + w[0], y: state.y + w[1], z: state.z + w[2] });
            if (arr.length > 56) arr.shift();
          }
        }
      }
    }
    if (state.damage >= 100 && !state.crashed) crash(state, 'crash.structure');
    state.shake = U.clamp(state.turb * 0.9 + (state.stall && !state.onGround ? 0.6 : 0) + (state.onGround ? state.groundSpeed / 75 * 0.16 : 0) + (over ? 0.12 : 0), 0, 1.5);
  };

  // Wind readout relative to the nose: returns arrow angle (rad, clockwise from nose) and components in knots.
  F.windRel = function (s) {
    const dx = s.wind.x, dz = s.wind.z, mag = Math.hypot(dx, dz);
    const fx = Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = Math.sin(s.yaw);
    const head = -(dx * fx + dz * fz), cross = dx * rx + dz * rz; // head: headwind +, cross: from right +
    // angle of the "wind blows toward" vector relative to the nose (0 = from ahead, +PI/2 = from right)
    return { mag: mag / KT, head: head / KT, cross: cross / KT, relAngle: Math.atan2(cross, -head), fromDir: s.wind.dir, kt: s.wind.kt, gust: s.gustKt || s.wind.kt };
  };

  AP.Flight = F;
})(window.AP);
