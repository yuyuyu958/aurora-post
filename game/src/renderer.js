// AURORA POST — renderer.js
// Custom WebGL 1 renderer: gradient sky dome with stars/moon, animated sea with shallows, foam and
// moon glitter, vertex-coloured terrain, lit meshes, additive aurora curtains, billboard sprite
// batches (town & runway lights, clouds, precipitation, prop blur, glows), lighthouse beams, gates, plane.
// Exports: AP.Camera (make(pos, target, up, fov, aspect, roll, near, far), project(cam, x, y, z))
// and AP.Renderer (init(gfx), render(scene), sprite(kind,...), drawPlane, collectSprites).
'use strict';
(function (AP) {
  const U = AP.U, M = AP.M, D = AP.DATA;
  const R = {};
  let gl, lit, addP, skyP, seaP, aurP, sprP, I4;
  const MOON = U.vnorm([-0.067, 0.242, -0.968]);              // moon toward azimuth 356°, elevation 14° (framed in all hero shots)
  const SUNSET = [-0.9397, 0.342];                             // horizon azimuth of the last warm light (west-southwest)
  const WARM = U.vnorm([-0.72, 0.3, 0.45]);                    // low afterglow key light (warms left/rear surfaces at dusk)
  const FILL = U.vnorm([-0.25, 0.35, 0.9]);                    // soft viewer-side fill/rim for south-facing island slopes
  const FOG_BASE = [0.055, 0.145, 0.23], FOG_STORM = [0.04, 0.055, 0.10];
  // Aurora Festival launch sites: [x, z, groundOffsetY, phase, r, g, b, reflectionX, reflectionZ]
  const FEST_SITES = [
    [2090, 420, 56, 1.08, 1.0, 0.78, 0.35, 1990, 640, 0.40], [1825, 935, 50, 0.0, 0.35, 1.0, 0.86, 1720, 1180, 0.85],
    [2710, -2090, 58, 1.42, 1.0, 0.46, 0.62, 2640, -1770, 1.55], [2260, -2080, 46, 1.26, 0.78, 0.52, 1.0, 2200, -1820, 1.55],
    [860, 3330, 56, 0.99, 1.0, 0.62, 0.28, 1090, 3140, 1.05], [2985, -2170, 48, 1.70, 0.48, 0.82, 1.0, 3040, -1900, 1.55]
  ];
  const Q = { solid: [], add: [] };
  const LIVERY_TINTS = { classic_red: [1.18, 0.46, 0.40], aurora_teal: [0.42, 1.12, 1.02], midnight_violet: [0.58, 0.52, 1.30], rescue_orange: [1.28, 0.76, 0.36], polar_white: [0.94, 1.04, 1.18], festival_gold: [1.22, 0.98, 0.44] };
  const SHALLOW_BUF = new Float32Array(24); // reused every frame for the sea uniform (no per-frame allocation)
  const CC_SCRATCH = [];                    // reused cloud sort records for collectSprites
  let ICE_FLOES = [];                       // sparse ice-floe sparkle points around the shallows (built once in buildWeatherData)

  // ---------------- Camera ----------------
  AP.Camera = {
    make(pos, target, up, fovDeg, aspect, roll, near, far) {
      let upv = up || [0, 1, 0];
      if (roll) { // roll the up vector around the view axis (camera shake / cockpit lean)
        const f = U.vnorm(U.vsub(target, pos)), c = Math.cos(roll), s = Math.sin(roll);
        const side = U.vcross(f, upv);
        upv = [upv[0] * c + side[0] * s, upv[1] * c + side[1] * s, upv[2] * c + side[2] * s];
      }
      const nearV = near || 0.6, farV = far || 46000;
      const view = M.lookAt(pos, target, upv), proj = M.perspective(U.rad(fovDeg), aspect, nearV, farV);
      const vp = M.mul(proj, view);
      return { eye: pos, target, fov: fovDeg, aspect, near: nearV, far: farV, view, proj, vp,
        right: [view[0], view[4], view[8]], up: [view[1], view[5], view[9]], fwd: [-view[2], -view[6], -view[10]] };
    },
    // Project a world point into logical 1280x720 HUD space.
    project(cam, x, y, z) {
      const v = U.xform(cam.vp, [x, y, z]);
      if (v[3] <= 0.05) return { ok: false, front: false, x: 0, y: 0 };
      const nx = v[0] / v[3], ny = v[1] / v[3];
      return { ok: true, front: true, x: (nx * 0.5 + 0.5) * 1280, y: (1 - (ny * 0.5 + 0.5)) * 720, nx, ny };
    }
  };

  // ---------------- Shaders ----------------
  const VS_LIT = `
precision highp float;
attribute vec3 aPos; attribute vec3 aNormal; attribute vec4 aColor;
uniform mat4 uVP, uModel; varying vec4 vCol; varying vec3 vN, vW; varying float vEm;
void main(){ vec4 w = uModel * vec4(aPos, 1.0); vW = w.xyz; vN = mat3(uModel) * aNormal; vCol = aColor; vEm = aColor.a; gl_Position = uVP * w; }`;
  const FS_LIT = `
precision highp float;
varying vec4 vCol; varying vec3 vN, vW; varying float vEm;
uniform vec3 uCam, uMoonDir, uAmb, uMoonCol, uFogCol, uWarmDir, uWarmCol, uFillDir, uFillCol; uniform float uFog; uniform vec4 uTint;
void main(){
  vec3 n = normalize(vN); float d = max(dot(n, uMoonDir), 0.0); float wd = max(dot(n, uWarmDir), 0.0); float hemi = 0.55 + 0.45 * n.y;
  float fd = max(dot(n, uFillDir), 0.0);
  float em = clamp(vEm, 0.0, 1.0); vec3 base = vCol.rgb * uTint.rgb;
  // ambient hemisphere + moon + low western afterglow + soft viewer-side fill/rim so shaded island faces stay readable at night
  vec3 litc = base * (uAmb * hemi + uMoonCol * d * 1.12 + uWarmCol * wd + uFillCol * (0.40 + 0.60 * fd));
  vec3 col = mix(litc, base * 1.22, em);
  float f = 1.0 - exp(-distance(vW, uCam) * uFog);
  col = mix(col, uFogCol, f * (1.0 - 0.62 * em));
  gl_FragColor = vec4(col, 1.0);
}`;
  const VS_ADD = `
precision highp float;
attribute vec3 aPos; attribute vec4 aColor; uniform mat4 uVP, uModel; varying vec4 vC;
void main(){ gl_Position = uVP * uModel * vec4(aPos, 1.0); vC = aColor; }`;
  const FS_ADD = `
precision highp float;
varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb, vC.a); }`;
  const VS_SKY = `
precision highp float;
attribute vec2 aPos; varying vec2 vP; void main(){ vP = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }`;
  const FS_SKY = `
precision highp float;
varying vec2 vP;
uniform vec3 uFwd, uRight, uUp, uMoonDir, uMoonCol, uFogCol; uniform vec2 uSunDir, uStormDir;
uniform float uTanHalf, uAspect, uTime, uStorm, uStormAmt, uFlash, uAur, uDawn, uTodDusk, uTodPre;
float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main(){
  vec3 dir = normalize(uFwd + uRight * (vP.x * uAspect * uTanHalf) + uUp * (vP.y * uTanHalf));
  float h = dir.y, hh = max(h, 0.0);
  vec3 zen = vec3(0.008, 0.015, 0.068), mid = vec3(0.026, 0.060, 0.180), hor = uFogCol;
  vec3 col = mix(hor, mid, smoothstep(0.0, 0.26, hh));
  col = mix(col, zen, smoothstep(0.20, 0.82, hh));
  vec2 dh = normalize(dir.xz + vec2(1e-4, 1e-4));
  float sunAz = pow(max(dot(dh, uSunDir), 0.0), 3.0);
  float band = exp(-hh * 9.5);
  col += vec3(0.95, 0.42, 0.16) * band * (0.13 + 0.42 * sunAz);
  col += vec3(0.55, 0.22, 0.35) * exp(-hh * 5.0) * 0.10;   // lingering violet dusk
  // storm mass darkens the sky toward the front's azimuth
  float sAz = pow(max(dot(dh, uStormDir), 0.0), 2.0) * smoothstep(0.62, 0.0, hh);
  col = mix(col, vec3(0.03, 0.038, 0.07), clamp(sAz * uStormAmt, 0.0, 0.85));
  col += vec3(0.55, 0.65, 0.92) * uFlash * (0.25 + 0.75 * sAz);
  // aurora haze to the north: broad green-teal airglow plus a violet crown that swells with each geomagnetic surge
  float north = max(dot(dh, vec2(0.0, -1.0)), 0.0);
  float ag = pow(north, 2.0) * exp(-abs(hh - 0.27) * 7.0);
  float aBoost = 0.55 + 1.0 * uAur;
  float raySky = 0.5 + 0.5 * sin(dir.x * 46.0 + uTime * 0.35 + sin(dir.x * 13.0 + uTime * 0.2) * 2.2);
  float raySky2 = 0.5 + 0.5 * sin(dir.x * 118.0 - uTime * 0.55 + sin(dir.x * 31.0 + uTime * 0.3) * 1.7);
  col += vec3(0.04, 0.40, 0.30) * ag * aBoost * (0.5 + 0.35 * sin(dir.x * 7.0 + uTime * 0.25)) * (1.0 - uStorm * 0.6);
  col += vec3(0.07, 0.36, 0.34) * ag * aBoost * (0.30 + 0.70 * raySky * (0.6 + 0.4 * raySky2)) * 0.62 * (1.0 - uStorm * 0.6);
  col += vec3(0.30, 0.11, 0.46) * ag * uAur * 0.74 * smoothstep(0.22, 0.62, hh) * (0.55 + 0.45 * sin(dir.x * 3.1 + uTime * 0.18 + 1.3)) * (1.0 - uStorm * 0.6);
  col += vec3(0.46, 0.18, 0.38) * ag * uAur * 0.34 * smoothstep(0.38, 0.74, hh) * (0.5 + 0.5 * raySky) * (1.0 - uStorm * 0.6);
  col += vec3(0.05, 0.26, 0.22) * pow(north, 1.4) * exp(-hh * 5.0) * uAur * 0.35 * (1.0 - uStorm * 0.6);
  col = mix(col, uFogCol, smoothstep(0.0, -0.035, h));
  // stars
  vec3 sd = dir * 190.0; vec3 cell = floor(sd); vec3 f = fract(sd) - 0.5;
  float hsh = hash(cell);
  vec3 sp = (vec3(fract(hsh * 91.7), fract(hsh * 17.3), fract(hsh * 57.1)) - 0.5) * 0.55;
  float star = smoothstep(0.13, 0.0, length(f - sp)) * step(0.67, hsh);
  float tw = 0.6 + 0.4 * sin(uTime * (1.5 + fract(hsh * 7.0) * 3.0) + hsh * 30.0);
  col += vec3(0.78, 0.88, 1.0) * star * tw * smoothstep(0.03, 0.3, h) * (1.0 - clamp(uStorm, 0.0, 1.0) * 0.7) * 1.7 * (1.0 - 0.38 * uTodPre - 0.25 * uTodDusk);
  // moon: crisp disc with soft maria, halo and wide veil
  float md = dot(dir, uMoonDir);
  float disc = smoothstep(0.99930, 0.99956, md);
  float maria = 0.84 + 0.16 * sin((dir.x - uMoonDir.x) * 900.0 + 0.6) * sin((dir.y - uMoonDir.y) * 760.0 + 1.3);
  float halo = pow(max(md, 0.0), 1100.0) * 0.5 + pow(max(md, 0.0), 70.0) * 0.14 + pow(max(md, 0.0), 9.0) * 0.035;
  vec3 mcol = uMoonCol * (disc * 1.55 * maria + halo);
  col += mcol * (1.0 - clamp(uStorm, 0.0, 1.0) * 0.45);
  // lunar ice halo: soft cool ring around the moon with a faint warm inner rim, brightening with the surge
  float mang = acos(clamp(md, -1.0, 1.0));
  float haloRing = exp(-pow((mang - 0.155) / 0.020, 2.0)) * (0.20 + 0.12 * uAur);
  float haloWarm = exp(-pow((mang - 0.158) / 0.048, 2.0)) * 0.055;
  col += (vec3(0.58, 0.72, 0.94) * haloRing + vec3(0.94, 0.64, 0.46) * haloWarm) * smoothstep(0.02, 0.18, h) * (1.0 - clamp(uStorm, 0.0, 1.0) * 0.6);
  // occasional shooting stars: two deterministic meteor tracks on slow cycles
  for (int si = 0; si < 2; si++) {
    float cyc = fract((uTime + (si == 0 ? 0.34 : 3.27)) / 6.4);
    if (cyc < 0.10) {
      float ph = cyc / 0.10;
      vec3 C = normalize(si == 0 ? vec3(0.88, 0.20, -0.42) : vec3(-0.42, 0.55, -0.72));
      vec3 txv = normalize(cross(C, vec3(0.0, 1.0, 0.0))); vec3 tyv = cross(txv, C);
      float dc = dot(dir, C);
      if (dc > 0.25) {
        vec2 q = vec2(dot(dir, txv), dot(dir, tyv)) / dc;
        vec2 hd = vec2(-0.085 + 0.17 * ph, 0.075 - 0.09 * ph);
        vec2 dd = normalize(vec2(0.17, -0.09)); float L = 0.075;
        float along = dot(hd - q, dd);
        float perp = length(q - (hd - dd * clamp(along, 0.0, L)));
        float line = smoothstep(0.0075, 0.0, perp) * clamp(1.0 - along / L, 0.0, 1.0) * smoothstep(0.0, 0.012, along + 0.006);
        float head = smoothstep(0.011, 0.0, length(q - hd));
        col += vec3(0.85, 0.94, 1.0) * (line * 0.95 + head * 1.5) * smoothstep(0.08, 0.25, h) * (1.0 - clamp(uStorm, 0.0, 1.0) * 0.6);
      }
    }
  }
  // distant storm cells flicker on the horizon (fixed azimuths, separate from the flyable storm front)
  float lf1 = pow(max(sin(uTime * 2.7 + 1.54), 0.0), 120.0);
  float lf2 = pow(max(sin(uTime * 3.4 + 1.42), 0.0), 150.0) * 0.7 + pow(max(sin(uTime * 3.4 + 1.78), 0.0), 200.0) * 0.5;
  float lf3 = pow(max(sin(uTime * 2.2 + 1.52), 0.0), 110.0);
  float cell1 = pow(max(dot(dh, normalize(vec2(0.96, 0.12))), 0.0), 9.0);
  float cell2 = pow(max(dot(dh, normalize(vec2(-0.82, 0.57))), 0.0), 11.0);
  float cell3 = pow(max(dot(dh, normalize(vec2(0.25, -0.97))), 0.0), 12.0);
  float lb = exp(-hh * 10.0);
  col += vec3(0.58, 0.66, 1.0) * lb * (cell1 * lf1 * 0.8 + cell2 * lf2 * 0.55 + cell3 * lf3 * 0.5) * (1.0 - clamp(uStorm, 0.0, 1.0) * 0.4);
  // dynamic time-of-night: warm dusk lift at departure, then a cool violet/rose pre-dawn rim in the east late in a sortie
  if (uTodDusk > 0.001) { col += vec3(0.92, 0.44, 0.20) * exp(-hh * 9.0) * uTodDusk * 0.34; col = mix(col, vec3(0.045, 0.075, 0.19), uTodDusk * 0.16 * smoothstep(0.0, 0.45, hh)); }
  if (uTodPre > 0.001) {
    float ed = pow(max(dot(dh, normalize(vec2(0.86, -0.50))), 0.0), 1.8);
    col += mix(vec3(0.30, 0.24, 0.64), vec3(0.98, 0.48, 0.42), ed) * exp(-hh * 5.2) * uTodPre * (0.42 + 0.58 * ed);
    col += vec3(0.34, 0.36, 0.78) * exp(-hh * 2.3) * uTodPre * 0.20;
  }
  // dawn palette (Polar Dawn contract): amber-pink horizon glow ahead of the southbound leg under a lilac sky
  if (uDawn > 0.001) {
    float east = pow(max(dot(dh, normalize(vec2(0.62, 0.78))), 0.0), 2.2);
    vec3 dHor = mix(vec3(0.44, 0.30, 0.54), vec3(1.0, 0.56, 0.30), east);
    vec3 dMid = vec3(0.34, 0.24, 0.54), dZen = vec3(0.09, 0.10, 0.30);
    vec3 dcol = mix(dHor, dMid, smoothstep(0.0, 0.22, hh));
    dcol = mix(dcol, dZen, smoothstep(0.20, 0.78, hh));
    dcol += vec3(1.0, 0.52, 0.22) * exp(-hh * 9.0) * (0.35 + 0.85 * east);
    dcol += vec3(0.92, 0.42, 0.55) * exp(-hh * 4.0) * 0.16;
    col = mix(col, dcol, clamp(uDawn * 0.90, 0.0, 0.94));
  }
  gl_FragColor = vec4(col, 1.0);
}`;
  const VS_SEA = `
precision highp float;
attribute vec3 aPos; uniform mat4 uVP; varying vec3 vW;
void main(){ vW = aPos; gl_Position = uVP * vec4(aPos, 1.0); }`;
  const FS_SEA = `
precision highp float;
varying vec3 vW;
uniform float uTime, uFog, uStorm, uAur; uniform vec3 uCam, uMoonDir, uMoonCol, uFogCol; uniform vec3 uShallow[8];
void main(){
  vec2 w = vW.xz; float t = uTime; float chop = 1.0 + uStorm * 0.9;
  vec2 g = vec2(0.0);
  // calm, long-wavelength swell so the moon path stays a soft ribbon instead of aliasing into moire sparkle
  float f1 = w.x * 0.042 + w.y * 0.011 + t * 0.75; g += vec2(0.042, 0.011) * cos(f1) * 0.80;
  float f2 = w.y * 0.058 - w.x * 0.018 - t * 0.55; g += vec2(-0.018, 0.058) * cos(f2) * 0.50;
  float f3 = (w.x + w.y) * 0.105 + t * 1.2; g += vec2(0.105, 0.105) * cos(f3) * 0.15;
  float f4 = w.x * 0.23 - w.y * 0.19 + t * 1.7; g += vec2(0.23, -0.19) * cos(f4) * (0.05 * chop);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - max(dot(V, n), 0.0), 4.0);
  vec3 R = reflect(-V, n);
  vec3 skyRef = mix(vec3(0.048, 0.135, 0.225), vec3(0.012, 0.028, 0.095), clamp(R.y * 2.2, 0.0, 1.0));
  float skyN = max(dot(normalize(R.xz + vec2(1e-4, 1e-4)), vec2(0.0, -1.0)), 0.0);
  vec3 col = mix(vec3(0.012, 0.038, 0.09), skyRef + vec3(0.03, 0.20, 0.19) * pow(skyN, 3.0) * exp(-max(R.y, 0.0) * 4.0) * 0.75, clamp(fres * 0.82, 0.0, 1.0));
  // aurora reflected in the water: soft teal/violet vertical shimmer columns under the northern lights
  float cols = 0.50 + 0.50 * sin(w.x * 0.030 + t * 0.30 + sin(w.x * 0.011 + t * 0.08) * 1.3);
  float cols2 = 0.5 + 0.5 * sin(w.y * 0.085 - w.x * 0.021 + t * 0.75);
  vec3 aurTint = mix(vec3(0.04, 0.74, 0.58), vec3(0.42, 0.28, 0.86), smoothstep(-0.2, 0.9, 0.5 + 0.5 * sin(w.x * 0.009 - t * 0.10 + w.y * 0.004)));
  // fade out right at the horizon so the reflection reads as shimmering columns instead of a hard bright band
  float aurBand = pow(skyN, 2.2) * exp(-max(R.y, 0.0) * 4.2) * smoothstep(0.015, 0.095, R.y) * (0.35 + 0.65 * fres) * (0.30 + 0.70 * cols) * (0.72 + 0.28 * cols2);
  col += aurTint * aurBand * (0.40 + 0.36 * uAur) * (1.0 - uStorm * 0.6);
  // wide green veil across the whole northern water surface when the surge peaks
  col += vec3(0.06, 0.48, 0.40) * pow(skyN, 1.5) * exp(-max(R.y, 0.0) * 3.4) * smoothstep(0.01, 0.09, R.y) * 0.16 * uAur * (1.0 - uStorm * 0.6);
  // moon path: calm wide streak, slow breathing, restrained hot core (no high-frequency sparkle)
  float md = max(dot(R, uMoonDir), 0.0);
  float streak = pow(md, 52.0) * 0.58 + pow(md, 14.0) * 0.075;
  float core = pow(md, 520.0) * 1.0;
  float glit = 0.74 + 0.2 * sin(w.x * 0.14 + w.y * 0.09 + t * 0.8) * sin(w.x * 0.05 - w.y * 0.12 - t * 0.45);
  col += uMoonCol * (streak * glit * 0.85 + core * (0.55 + 0.45 * glit)) * (1.0 - uStorm * 0.45);
  float sh = 0.0, foam = 0.0;
  for (int i = 0; i < 8; i++) {
    float r = uShallow[i].z; vec2 c = uShallow[i].xy; float d = distance(w, c) / r;
    sh = max(sh, smoothstep(1.16, 0.72, d));
    float e = smoothstep(0.86 + 0.05 * sin(w.x * 0.05 + t), 1.0, d) * (1.0 - smoothstep(1.0, 1.07, d));
    foam = max(foam, e);
  }
  col = mix(col, vec3(0.028, 0.19, 0.21), sh * 0.42 * (0.6 + 0.4 * fres));
  foam *= 0.5 + 0.5 * sin(w.x * 0.27 + w.y * 0.21 + t * 1.4);
  col += vec3(0.42, 0.62, 0.68) * max(foam, 0.0) * 0.5;
  float f = 1.0 - exp(-distance(vW, uCam) * uFog * 0.78);
  col = mix(col, uFogCol, f);
  gl_FragColor = vec4(col, 1.0);
}`;
  const VS_AUR = `
precision highp float;
attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uVP; varying vec2 vUV;
void main(){ vUV = aUV; gl_Position = uVP * vec4(aPos, 1.0); }`;
  const FS_AUR = `
precision highp float;
varying vec2 vUV; uniform float uTime, uFade, uSurge;
void main(){
  float u = vUV.x, v = vUV.y;
  // slow, broad ribbons folded over each other with finer ripples riding on top
  float fold = 0.5 + 0.5 * sin(u * 9.0 + uTime * 0.22 + sin(u * 3.1 + uTime * 0.10) * 1.9 + v * 1.6);
  float fold2 = 0.5 + 0.5 * sin(u * 4.4 - uTime * 0.15 + 1.7 + sin(u * 1.9 + uTime * 0.07) * 1.2 + v * 0.5);
  float fold3 = 0.5 + 0.5 * sin(u * 17.0 + uTime * 0.31 + 0.8 + v * 2.4 + sin(u * 6.3 - uTime * 0.12) * 1.4);
  float waves = 0.14 + 0.86 * smoothstep(0.26, 0.80, fold * (0.42 + 0.80 * fold2) * 1.62);
  float bands = smoothstep(0.54, 1.0, fold3);
  // vertical rays: several beating frequencies, strongest near the lower hem so they read as curtain folds from below
  float rays = 0.55 + 0.25 * sin(u * 86.0 + v * 3.2 + uTime * 0.75) * sin(u * 29.0 - uTime * 0.42 + v * 2.1)
             + 0.16 * sin(u * 37.0 + v * 1.5 - uTime * 0.55) + 0.10 * sin(u * 131.0 + uTime * 0.9);
  float fine = 0.5 + 0.5 * sin(u * 214.0 + v * 7.0 + uTime * 1.6 + sin(u * 54.0 - uTime * 0.8) * 1.3);
  rays = clamp(rays * (1.16 - 0.30 * v) + fine * 0.17 * bands, 0.0, 1.45);
  float edge = smoothstep(0.0, 0.03, v) * pow(1.0 - v, 1.02);
  float alpha = clamp((waves * 0.86 + bands * 0.24) * rays, 0.0, 1.0) * edge * uFade;
  // hot green hem, teal body, violet crown with a pink upper rim
  vec3 cLow = vec3(0.16, 1.06, 0.56), cMid = vec3(0.08, 0.86, 1.04), cTop = vec3(0.66, 0.30, 1.06), cPink = vec3(1.0, 0.38, 0.80);
  vec3 col = mix(cLow, cMid, smoothstep(0.02, 0.28, v)); col = mix(col, cTop, smoothstep(0.32, 0.76, v));
  col = mix(col, cPink, smoothstep(0.66, 1.0, v) * (0.42 + 0.24 * bands));
  float hem = exp(-v * 19.0) * (0.40 + 0.60 * waves);
  col += vec3(0.20, 0.72, 0.36) * hem;
  col += vec3(0.10, 0.30, 0.28) * bands * (1.0 - v) * 0.5;
  float gain = 0.92 + 0.34 * rays + 0.32 * uSurge + 0.12 * bands;
  gl_FragColor = vec4(col * gain, clamp(alpha * (1.08 + 0.36 * uSurge), 0.0, 1.0));
}`;
  const VS_SPR = `
precision highp float;
attribute vec3 aC; attribute vec2 aCorner; attribute vec4 aCol; attribute vec2 aTS;
uniform mat4 uVP; uniform vec3 uRight, uUp, uCam; uniform float uFogS;
varying vec2 vUV; varying vec4 vCol; varying float vFade;
void main(){
  float s = sin(aTS.y), c = cos(aTS.y);
  vec2 r = vec2(aCorner.x * c - aCorner.y * s, aCorner.x * s + aCorner.y * c);
  vec3 p = aC + (uRight * r.x + uUp * r.y) * aTS.x;
  gl_Position = uVP * vec4(p, 1.0);
  vUV = aCorner * 0.5 + 0.5; vCol = aCol; vFade = exp(-distance(aC, uCam) * uFogS);
}`;
  const FS_SPR = `
precision highp float;
uniform sampler2D uTex; uniform float uFogMix; varying vec2 vUV; varying vec4 vCol; varying float vFade;
void main(){ vec4 t = texture2D(uTex, vUV); float f = mix(1.0, vFade, uFogMix); gl_FragColor = vec4(vCol.rgb * t.rgb, vCol.a * t.a * f); }`;

  // ---------------- GL resources ----------------
  const CORN = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const BATCH = { glow: 14000, soft: 7000, disc: 80, streak: 3000, mark: 3000 }; // sprite capacities
  const batch = {};
  function makeBatch(name, tex, additive) {
    const b = { data: new Float32Array(BATCH[name] * 66), n: 0, buf: gl.createBuffer(), tex, additive };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, b.data.byteLength, gl.DYNAMIC_DRAW);
    batch[name] = b;
  }
  R.sprite = function (kind, x, y, z, size, r, g, b, a, rot) {
    const bt = batch[kind]; if (bt.n >= BATCH[kind]) return;
    const o = bt.n * 66, d = bt.data, ro = rot || 0;
    for (let k = 0; k < 6; k++) {
      const c = CORN[k], q = o + k * 11;
      d[q] = x; d[q + 1] = y; d[q + 2] = z; d[q + 3] = c[0]; d[q + 4] = c[1]; d[q + 5] = r; d[q + 6] = g; d[q + 7] = b; d[q + 8] = a; d[q + 9] = size; d[q + 10] = ro;
    }
    bt.n++;
  };
  function flushBatch(name, cam, env) {
    const bt = batch[name];
    if (AP.DBG && ((name === 'soft' && AP.DBG.indexOf('c') >= 0) || (name === 'glow' && AP.DBG.indexOf('g') >= 0) || (name === 'disc' && AP.DBG.indexOf('p') >= 0))) { bt.n = 0; return; }
    if (bt.n === 0) return;
    gl.useProgram(sprP.prog); setAttribs(4);
    gl.bindBuffer(gl.ARRAY_BUFFER, bt.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bt.data.subarray(0, bt.n * 66));
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 44, 12);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 44, 20); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 44, 36);
    gl.uniformMatrix4fv(sprP.u.uVP, false, cam.vp);
    gl.uniform3f(sprP.u.uRight, cam.right[0], cam.right[1], cam.right[2]);
    gl.uniform3f(sprP.u.uUp, cam.up[0], cam.up[1], cam.up[2]);
    gl.uniform3f(sprP.u.uCam, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform1f(sprP.u.uFogS, 0.00009); gl.uniform1f(sprP.u.uFogMix, name === 'glow' ? 0.55 : 0.8);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bt.tex); gl.uniform1i(sprP.u.uTex, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, bt.additive ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, bt.n * 6); gl.depthMask(true); gl.disable(gl.BLEND);
    bt.n = 0;
  }

  // ---------------- Procedural geometry for renderer-owned things ----------------
  function buildAurora() {
    Q.aurTri = [];
    const curtains = [
      { z: -9200, a: 1050, y: 1900, h: 2700, seed: 0.0 }, { z: -8300, a: 1500, y: 2100, h: 2200, seed: 1.3 },
      { z: -7500, a: 950, y: 1850, h: 1900, seed: 2.1 }, { z: -10200, a: 1200, y: 2500, h: 2900, seed: 3.4 },
      { z: -6900, a: 1350, y: 1700, h: 2300, seed: 4.2 }, { z: -11600, a: 1500, y: 2650, h: 3600, seed: 5.1 },
      { z: -6500, a: 1250, y: 1620, h: 1750, seed: 6.3 }, { z: -10600, a: 1750, y: 2780, h: 3950, seed: 7.7 }
    ];
    const pos = [], uv = [], N = 72, X0 = -13500, X1 = 13500;
    curtains.forEach(c => {
      const idx = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const x = X0 + (X1 - X0) * i / N;
        const z = c.z + c.a * Math.sin(x * 0.00062 + c.seed) + c.a * 0.35 * Math.sin(x * 0.0019 + c.seed * 2.1);
        const yb = c.y + 430 * Math.sin(x * 0.00086 + c.seed * 1.7) + 130 * Math.sin(x * 0.0023 + c.seed * 2.9), hh = c.h * (0.8 + 0.25 * Math.sin(x * 0.0011 + c.seed * 2.3));
        pos.push(x, yb, z, x, yb + hh, z);
        const u = x * 0.00042 + c.seed * 2.7; uv.push(u, 0, u, 1);
      }
      // non-indexed expansion (strip → triangles)
      for (let i = 0; i < N; i++) {
        const b0 = idx + i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
        (Q.aurTri = Q.aurTri || []).push(b0, t0, b1, b1, t0, t1);
      }
    });
    const order = Q.aurTri, sp = new Float32Array(order.length * 3), su = new Float32Array(order.length * 2);
    order.forEach((vi, k) => { sp[k * 3] = pos[vi * 3]; sp[k * 3 + 1] = pos[vi * 3 + 1]; sp[k * 3 + 2] = pos[vi * 3 + 2]; su[k * 2] = uv[vi * 2]; su[k * 2 + 1] = uv[vi * 2 + 1]; });
    return { pos: glBuf(sp), uv: glBuf(su), count: order.length };
  }
  function glBuf(arr, usage) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, usage || gl.STATIC_DRAW); return b; }
  function upMesh(built) { return { pos: glBuf(built.pos), nrm: glBuf(built.nrm), col: glBuf(built.col), count: built.count }; }
  function upAdd(built) { return { pos: glBuf(built.pos), col: glBuf(built.col), count: built.count }; }
  function setAttribs(n) { for (let i = 0; i < 4; i++) { if (i < n) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i); } }
  function bindLit(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nrm); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, 0);
  }
  function drawLit(mesh, model, tint) {
    bindLit(mesh); gl.uniformMatrix4fv(lit.u.uModel, false, model || I4);
    if (tint) gl.uniform4f(lit.u.uTint, tint[0], tint[1], tint[2], 1); else gl.uniform4f(lit.u.uTint, 1, 1, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }
  function bindAdd(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0);
  }
  function useLit() { gl.useProgram(lit.prog); setAttribs(3); }
  function useAdd() {
    gl.useProgram(addP.prog); setAttribs(2); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
  }
  function endAdd() { gl.depthMask(true); gl.disable(gl.BLEND); }

  // ---------------- Clouds & precipitation descriptors ----------------
  let cloudClusters = [], stormPuffs = [], snowSeeds = [], rainSeeds = [];
  function buildWeatherData() {
    const r = U.rng(4242);
    cloudClusters = [];
    const nearAp = (x, z, d) => D.AIRPORTS.some(ap => Math.hypot(ap.x - x, ap.z - z) < d);
    for (let i = 253; i < 268; i++) {
      let x, z, tries = 0;
      do { const a = r() * 6.283, rad = 1600 + Math.sqrt(r()) * 5200; x = Math.cos(a) * rad; z = Math.sin(a) * rad; tries++; } while (tries < 12 && nearAp(x, z, 1250));
      if (nearAp(x, z, 1100)) continue;
      cloudClusters.push({ x, z, y: 760 + r() * 420, r: 130 + r() * 130, seed: Math.floor(r() * 1e9), low: false });
    }
    // hand-placed horizon clouds so title, flight and landing always have depth in the northern sky
    [[-1500, -5200, 760, 300], [1300, -5600, 840, 260], [2600, -3800, 720, 220], [-3400, -4200, 800, 320], [-2900, -2400, 860, 230],
      [-5600, 2600, 900, 300], [-500, -6900, 980, 340], [3900, -2600, 760, 240], [-5200, -3600, 820, 250]].forEach(c => cloudClusters.push({ x: c[0], z: c[1], y: c[2], r: c[3], seed: Math.floor(r() * 1e9), low: c[1] > -2500 }));
    // low sea-mist wisps drifting between the islands (softens mid-distance water and adds depth)
    [[1880, 40, 96, 185], [1300, 240, 104, 195], [2320, 1120, 92, 205], [1860, -430, 126, 225], [900, 1750, 108, 200]].forEach(m => cloudClusters.push({ x: m[0], z: m[1], y: m[2], r: m[3], seed: Math.floor(r() * 1e9), low: true, mist: true }));
    // low cloud wisps drifting across the flight corridor at cruise altitude: the plane brushes through them (brief in-cloud fog)
    [[1700, 420, 134, 105], [2050, 140, 142, 128], [1320, 430, 130, 96], [2420, -320, 138, 118], [860, 1180, 150, 140]].forEach(m => cloudClusters.push({ x: m[0], z: m[1], y: m[2], r: m[3], seed: Math.floor(r() * 1e9), low: true, mist: true }));
    cloudClusters.forEach(c => {
      const cr = U.rng(c.seed), n = 5 + Math.floor(cr() * 2); c.puffs = [];
      for (let k = 0; k < n; k++) {
        const a = cr() * 6.283, rad = Math.pow(cr(), 0.75) * c.r * 0.8;
        c.puffs.push({ dx: Math.cos(a) * rad * 1.35, dy: (cr() - 0.45) * c.r * 0.32, dz: Math.sin(a) * rad * 0.7, s: c.r * (0.62 + cr() * 0.5), sh: 0.72 + cr() * 0.34 });
      }
    });
    ICE_FLOES = [];
    { const ir = U.rng(6161); for (let k = 0; k < 22; k++) { const sh = D.SHALLOW[k % D.SHALLOW.length], an = ir() * 6.283, rr = sh[2] * (1.02 + ir() * 0.3); ICE_FLOES.push({ x: sh[0] + Math.cos(an) * rr, z: sh[1] + Math.sin(an) * rr, ph: ir() * 6.28, s: 2.2 + ir() * 3.4 }); } }
    stormPuffs = [];
    const sr = U.rng(9001);
    for (let i = 0; i < 13; i++) {
      const a = sr() * 6.283, rad = Math.pow(sr(), 0.6) * 0.92, n = 5 + Math.floor(sr() * 2);
      const c = { fx: Math.cos(a) * rad, fz: Math.sin(a) * rad, y: 560 + sr() * 460, r: 250 + sr() * 220, puffs: [] };
      for (let k = 0; k < n; k++) {
        const pa = sr() * 6.283, pr = Math.pow(sr(), 0.75) * c.r * 0.8;
        c.puffs.push({ dx: Math.cos(pa) * pr * 1.35, dy: (sr() - 0.45) * c.r * 0.32, dz: Math.sin(pa) * pr * 0.7, s: c.r * (0.62 + sr() * 0.5), sh: 0.72 + sr() * 0.34 });
      }
      stormPuffs.push(c);
    }
    const pr = U.rng(777);
    for (let i = 0; i < 260; i++) snowSeeds.push({ x: pr() * 100, y: pr() * 64, z: pr() * 100, s: 0.1 + pr() * 0.2, ph: pr() * 6.28 });
    for (let i = 0; i < 300; i++) rainSeeds.push({ x: pr() * 80, y: pr() * 60, z: pr() * 80, s: 0.45 + pr() * 0.45, ph: pr() * 6.28 });
  }

  // ---------------- Init ----------------
  R.init = function (gfx) {
    gl = gfx;
    I4 = M.ident();
    lit = AP.GL.program(gl, 'lit', VS_LIT, FS_LIT, ['aPos', 'aNormal', 'aColor']);
    addP = AP.GL.program(gl, 'add', VS_ADD, FS_ADD, ['aPos', 'aColor']);
    skyP = AP.GL.program(gl, 'sky', VS_SKY, FS_SKY, ['aPos']);
    seaP = AP.GL.program(gl, 'sea', VS_SEA, FS_SEA, ['aPos']);
    aurP = AP.GL.program(gl, 'aurora', VS_AUR, FS_AUR, ['aPos', 'aUV']);
    sprP = AP.GL.program(gl, 'sprite', VS_SPR, FS_SPR, ['aC', 'aCorner', 'aCol', 'aTS']);
    const tex = AP.GL.makeSprites(gl);
    makeBatch('glow', tex.glow, true); makeBatch('soft', tex.cloud, false); makeBatch('disc', tex.disc, false); makeBatch('streak', tex.streak, false); makeBatch('mark', tex.glow, false);
    // buffers
    Q.sky = glBuf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
    Q.sea = glBuf(new Float32Array([-26000, 0, -26000, 26000, 0, -26000, 26000, 0, 26000, -26000, 0, -26000, 26000, 0, 26000, -26000, 0, 26000]));
    // Indexed terrain drawn in modest index chunks (some software GL backends mis-draw single 200k+ index calls).
    const tm = AP.Terrain.mesh, tib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tm.idx, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    Q.terrain = { pos: glBuf(tm.pos), nrm: glBuf(tm.nrm), col: glBuf(tm.col), idx: tib, count: tm.triCount };
    const W = AP.World;
    Q.staticMesh = upMesh(W.staticMesh);
    Q.rings = { teal: upMesh(W.ringTeal), amber: upMesh(W.ringAmber), drop: upMesh(W.dropRing) };
    Q.beam = upAdd(W.beam); Q.cone = upAdd(W.landingCone); Q.rotor = upMesh(W.rotor); Q.search = upAdd(W.searchBeam);
    Q.plane = {}; Object.keys(W.plane).forEach(k => {
      const v = W.plane[k];
      if (v && v.pos && v.nrm && v.col) Q.plane[k] = upMesh(v);
    });
    Q.aurora = buildAurora();
    Q.trailBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, Q.trailBuf); gl.bufferData(gl.ARRAY_BUFFER, 4 * 2 * 56 * 6 * 7 * 4, gl.DYNAMIC_DRAW);
    Q.trailData = new Float32Array(4 * 2 * 56 * 6 * 7);
    buildWeatherData();
    return R;
  };

  // ---------------- Frame ----------------
  R.render = function (scene) {
    const cam = scene.cam, t = scene.time, pl = scene.plane, W = scene.weather || {};
    const cw = gl.canvas.width, ch = gl.canvas.height;
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.02, 0.03, 0.07, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // ---- environment (fog, storm proximity, lightning, lighting) ----
    const storm = W.storm || null;
    let inside = 0, stormAz = [0, -1], stormAmt = 0;
    const refX = pl ? pl.x : cam.eye[0], refZ = pl ? pl.z : cam.eye[2];
    if (storm) {
      const d = Math.hypot(refX - storm.x, refZ - storm.z);
      inside = (1 - U.smooth(storm.r * 0.5, storm.r * 1.15, d)) * storm.intensity;
      const cdx = storm.x - cam.eye[0], cdz = storm.z - cam.eye[2], cl = Math.hypot(cdx, cdz) || 1;
      stormAz = [cdx / cl, cdz / cl]; stormAmt = U.clamp(storm.intensity * 0.95, 0, 1);
    }
    if (W.precip === 'rain' && W.amount) inside = Math.max(inside, 0.45 * W.amount);
    let flash = storm ? storm.intensity * (Math.pow(Math.max(0, Math.sin(t * 0.8 + 2.1)), 60) * 0.75 + Math.pow(Math.max(0, Math.sin(t * 1.9 + 0.6)), 130)) : 0;
    if (scene.flashScale !== undefined) flash *= scene.flashScale; // accessibility: reduced flashing
    let inCloud = 0;
    if (pl) for (let i = 0; i < cloudClusters.length; i++) {
      const c = cloudClusters[i]; if (Math.hypot(c.x - pl.x, c.z - pl.z) < c.r * 0.7 && Math.abs(pl.y - c.y) < 85) inCloud = Math.max(inCloud, 0.75);
    }
    const fogMix = U.sat(inside * 0.75 + inCloud * 0.5);
    let fogD = 0.000102 + inside * 0.00014 + inCloud * 0.0032;
    const dawn = U.sat(scene.dawn === undefined ? 0 : scene.dawn); // 0..1 dawn tint (Polar Dawn contract)
    let fogCol = [U.lerp(U.lerp(FOG_BASE[0], FOG_STORM[0], fogMix), 0.42, dawn * 0.85), U.lerp(U.lerp(FOG_BASE[1], FOG_STORM[1], fogMix), 0.28, dawn * 0.85), U.lerp(U.lerp(FOG_BASE[2], FOG_STORM[2], fogMix), 0.40, dawn * 0.8)];
    // aurora whiteout: thick luminous teal haze closes the visibility down for a few seconds
    const whiteout = U.sat(scene.whiteout === undefined ? 0 : scene.whiteout);
    if (whiteout > 0) { fogD += 0.00095 * whiteout; fogCol = [U.lerp(fogCol[0], 0.28, whiteout * 0.72), U.lerp(fogCol[1], 0.62, whiteout * 0.72), U.lerp(fogCol[2], 0.64, whiteout * 0.72)]; }
    const ambDark = 1 - inside * 0.28 - inCloud * 0.12;
    const amb = [(U.lerp(0.29, 0.52, dawn) + flash * 0.5) * ambDark, (U.lerp(0.34, 0.43, dawn) + flash * 0.55) * ambDark, (U.lerp(0.51, 0.56, dawn) + flash * 0.65) * ambDark];
    const moonCol = [(0.66 + 0.2 * dawn) * (1 - fogMix * 0.35), (0.75 * (1 - dawn * 0.45)) * (1 - fogMix * 0.35), 0.95 * (1 - fogMix * 0.35)];
    const warmCol = [(0.46 * (1 - fogMix * 0.6) + flash * 0.3 + dawn * 0.62), (0.24 * (1 - fogMix * 0.6) + flash * 0.32 + dawn * 0.32), (0.10 * (1 - fogMix * 0.6) + flash * 0.4 + dawn * 0.16)];
    const fillDim = (1 - fogMix * 0.35) * (1 - inside * 0.45);
    const todP = scene.todP === undefined ? 0.5 : scene.todP, todDusk = U.sat(scene.todDusk || 0), todPre = U.sat(scene.todPre || 0);
    const moonDir = U.vnorm([MOON[0] + (0.5 - todP) * 0.22, MOON[1] + (0.5 - todP) * 0.07, MOON[2]]); // moon drifts slowly across the sortie
    if (todPre > 0) { amb[0] += todPre * 0.05; amb[1] += todPre * 0.03; amb[2] += todPre * 0.06; warmCol[0] += todPre * 0.22; warmCol[1] += todPre * 0.10; warmCol[2] += todPre * 0.16; }
    if (todDusk > 0) { amb[0] += todDusk * 0.04; amb[1] += todDusk * 0.02; warmCol[0] += todDusk * 0.06; }
    // date-driven season: subtle fog / ambient / warm-lantern / aurora shifts (deep winter, thaw, spring light)
    const sCfg = scene.seasonCfg || null, sK = sCfg ? 0.26 : 0;
    if (sCfg) {
      fogCol = [U.lerp(fogCol[0], sCfg.fog[0], sK), U.lerp(fogCol[1], sCfg.fog[1], sK), U.lerp(fogCol[2], sCfg.fog[2], sK)];
      warmCol[0] = U.lerp(warmCol[0], sCfg.warm[0], sK * 0.6); warmCol[1] = U.lerp(warmCol[1], sCfg.warm[1], sK * 0.6); warmCol[2] = U.lerp(warmCol[2], sCfg.warm[2], sK * 0.6);
      amb[0] *= sCfg.id === 'spring' ? 1.06 : sCfg.id === 'thaw' ? 1.03 : 0.98;
      amb[1] *= sCfg.id === 'spring' ? 1.05 : sCfg.id === 'thaw' ? 1.04 : 1.0;
      amb[2] *= sCfg.id === 'thaw' ? 1.04 : sCfg.id === 'winter' ? 1.03 : 1.02;
    }
    const surge = U.sat(scene.surge === undefined ? 0 : scene.surge); // 0..1 aurora surge level (from mission)
    const aurVis = surge * (1 - 0.6 * dawn) * (1 - 0.42 * todPre + 0.10 * todDusk) * (sCfg ? sCfg.aurora : 1); // aurora fades toward pre-dawn, peaks with surge, season-scaled
    const fillCol = [(0.23 - 0.02 * surge + dawn * 0.09) * fillDim + flash * 0.25, (0.39 + 0.06 * surge + dawn * 0.04) * fillDim + flash * 0.28, (0.49 + 0.06 * surge - dawn * 0.04) * fillDim + flash * 0.34];
    const env = { fogCol, fogD, amb, moonCol, warmCol, fillCol, inside, inCloud, flash, stormAmt, surge, dawn };
    scene._env = env;

    // ---- 1. sky ----
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.useProgram(skyP.prog); setAttribs(1);
    gl.bindBuffer(gl.ARRAY_BUFFER, Q.sky); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3fv(skyP.u.uFwd, cam.fwd); gl.uniform3fv(skyP.u.uRight, cam.right); gl.uniform3fv(skyP.u.uUp, cam.up);
    gl.uniform3fv(skyP.u.uMoonDir, moonDir); gl.uniform3fv(skyP.u.uMoonCol, [0.86, 0.9, 1.0]);
    gl.uniform3fv(skyP.u.uFogCol, fogCol); gl.uniform2fv(skyP.u.uSunDir, SUNSET); gl.uniform2fv(skyP.u.uStormDir, stormAz);
    gl.uniform1f(skyP.u.uTanHalf, Math.tan(U.rad(cam.fov) * 0.5)); gl.uniform1f(skyP.u.uAspect, cam.aspect);
    gl.uniform1f(skyP.u.uTime, t); gl.uniform1f(skyP.u.uStorm, U.sat(inside + inCloud * 0.4));
    gl.uniform1f(skyP.u.uStormAmt, stormAmt); gl.uniform1f(skyP.u.uFlash, flash); gl.uniform1f(skyP.u.uAur, aurVis); gl.uniform1f(skyP.u.uDawn, dawn); gl.uniform1f(skyP.u.uTodDusk, todDusk); gl.uniform1f(skyP.u.uTodPre, todPre);
    if (!AP.DBG || AP.DBG.indexOf('k') < 0) gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);

    // ---- 2. sea ----
    gl.useProgram(seaP.prog); setAttribs(1);
    if (AP.DBG && AP.DBG.indexOf('w') >= 0) { gl.clear(gl.DEPTH_BUFFER_BIT); } else {
    gl.bindBuffer(gl.ARRAY_BUFFER, Q.sea); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(seaP.u.uVP, false, cam.vp); gl.uniform3fv(seaP.u.uCam, cam.eye);
    gl.uniform3fv(seaP.u.uMoonDir, moonDir); gl.uniform3fv(seaP.u.uMoonCol, moonCol); gl.uniform3fv(seaP.u.uFogCol, fogCol);
    gl.uniform1f(seaP.u.uFog, fogD); gl.uniform1f(seaP.u.uTime, t); gl.uniform1f(seaP.u.uStorm, U.sat(inside * 0.8 + inCloud * 0.4)); gl.uniform1f(seaP.u.uAur, aurVis);
    const shFlat = SHALLOW_BUF; for (let i = 0; i < D.SHALLOW.length; i++) { const s = D.SHALLOW[i]; shFlat[i * 3] = s[0]; shFlat[i * 3 + 1] = s[1]; shFlat[i * 3 + 2] = s[2]; }
    gl.uniform3fv(seaP.u.uShallow, shFlat);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    // ---- 3. lit opaque world: terrain, static structures, turbine rotors, plane, gates, drop ring ----
    gl.useProgram(lit.prog); setAttribs(3);
    const P = {};
    if (!AP.DBG || AP.DBG.indexOf('t') < 0) {
    gl.uniformMatrix4fv(lit.u.uVP, false, cam.vp); gl.uniform3fv(lit.u.uCam, cam.eye); gl.uniform3fv(lit.u.uMoonDir, moonDir);
    gl.uniform3fv(lit.u.uAmb, amb); gl.uniform3fv(lit.u.uMoonCol, moonCol); gl.uniform3fv(lit.u.uFogCol, fogCol); gl.uniform1f(lit.u.uFog, fogD);
    gl.uniform3fv(lit.u.uWarmDir, WARM); gl.uniform3fv(lit.u.uWarmCol, warmCol);
    gl.uniform3fv(lit.u.uFillDir, FILL); gl.uniform3fv(lit.u.uFillCol, fillCol);
    if (!AP.DBG || AP.DBG.indexOf('t') < 0) {
      bindLit(Q.terrain); gl.uniformMatrix4fv(lit.u.uModel, false, I4); gl.uniform4f(lit.u.uTint, 1, 1, 1, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, Q.terrain.idx);
      for (let o = 0; o < Q.terrain.count; o += 60000) gl.drawElements(gl.TRIANGLES, Math.min(60000, Q.terrain.count - o), gl.UNSIGNED_SHORT, o * 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    }
    drawLit(Q.staticMesh, I4, null);
    // wind turbine rotors
    D.TURBINES.forEach((tb, i) => {
      const m = M.mul(M.transRotY(tb.hub.x, tb.hub.y, tb.hub.z, -0.7), M.rotZ(t * 1.25 + i * 0.9));
      drawLit(Q.rotor, m, null);
    });
    // gates
    const rings = scene.rings || [];
    let amberDone = false, tealDone = false;
    rings.forEach(r => {
      // rotY(yaw) maps the torus +Z axis (ring normal) to (sin yaw, cos yaw), so aim it along (nx, nz):
      // the gate then faces the flight path as a true circle instead of a foreshortened ellipse.
      const yaw = Math.atan2(r.nx, r.nz), base = M.transRotY(r.x, r.y, r.z, yaw);
      if (r.active) {
        const pulse = 1 + 0.02 * Math.sin(t * 3.2);
        drawLit(Q.rings.teal, M.mul(base, M.scale(pulse, pulse, pulse)), scene.cb ? [0.42, 0.68, 1.0] : [0.34, 1.0, 0.88]);
        tealDone = true;
      } else if (!amberDone) {
        drawLit(Q.rings.amber, M.mul(base, M.scale(0.72, 0.72, 0.72)), scene.cb ? [1.0, 0.86, 0.22] : [1.0, 0.62, 0.26]);
        amberDone = true;
      }
    });
    // drop zone marker (flat pulsing rings on the ground)
    if (scene.dropZone) {
      const dz = scene.dropZone, sc = dz.r * (1 + 0.035 * Math.sin(t * 3.0)), m = M.mul(M.mul(M.trans(dz.x, dz.gy + 1.6, dz.z), M.rotX(Math.PI / 2)), M.scale(sc, sc, sc * 10));
      drawLit(Q.rings.drop, m, [1.0, 0.65, 0.22]);
      const m2 = M.mul(M.mul(M.trans(dz.x, dz.gy + 1.8, dz.z), M.rotX(Math.PI / 2)), M.scale(sc * 0.42, sc * 0.42, sc * 4.2));
      drawLit(Q.rings.drop, m2, [1.0, 0.85, 0.45]);
    }
    // aircraft, with a stronger amber apron-light rim so the airframe reads warmly at dusk
    if (pl) {
      const wb = pl.title ? 2.65 : 2.05; // title-screen hero gets an extra warm rim so the airframe pops off the dark sky
      gl.uniform3f(lit.u.uWarmCol, Math.min(1.0, warmCol[0] * wb + 0.2), Math.min(0.66, warmCol[1] * wb + 0.10), Math.min(0.30, warmCol[2] * wb + 0.04));
      R.drawPlane(scene, pl, P, env);
      gl.uniform3fv(lit.u.uWarmCol, warmCol);
    }
    // rival ghost racer VESPER (violet) and the personal-best ghost (teal): never drawn from inside the cockpit
    if (scene.rival && scene.viewMode !== 'cockpit') {
      const gh = scene.rival;
      const gpl = { x: gh.x, y: gh.y, z: gh.z, yaw: gh.yaw, pitch: gh.pitch || 0.02, roll: 0, throttle: 0.62, rpm: 0.72, propAngle: t * 24,
        gear: 0, flaps: 0, gearDown: false, rollIn: 0, pitchIn: 0, yawIn: 0, landingLight: false, crashed: false, trails: null };
      gl.uniform3f(lit.u.uWarmCol, 0.44, 0.24, 0.88);
      R.drawPlane(scene, gpl, P, env, [0.66, 0.42, 1.24]);
      gl.uniform3fv(lit.u.uWarmCol, warmCol);
    }
    if (scene.pbGhost && scene.viewMode !== 'cockpit') {
      const gh = scene.pbGhost;
      const gpl = { x: gh.x, y: gh.y, z: gh.z, yaw: gh.yaw, pitch: 0.02, roll: 0, throttle: 0.62, rpm: 0.72, propAngle: t * 24,
        gear: 0, flaps: 0, gearDown: false, rollIn: 0, pitchIn: 0, yawIn: 0, landingLight: false, crashed: false, trails: null };
      gl.uniform3f(lit.u.uWarmCol, 0.18, 0.58, 0.56);
      R.drawPlane(scene, gpl, P, env, [0.42, 1.06, 0.98]);
      gl.uniform3fv(lit.u.uWarmCol, warmCol);
    }
    }

    // ---- 4. additive: lighthouse beams, landing cone, trails ----
    useAdd();
    gl.uniformMatrix4fv(addP.u.uVP, false, cam.vp); // shared view-projection for every additive mesh
    if (!AP.DBG || AP.DBG.indexOf('b') < 0) D.LIGHTHOUSES.forEach(l => {
      const ang = t * 0.52 + l.phase;
      bindAdd(Q.beam);
      gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(M.transRotY(l.x, l.lanternY, l.z, ang), I4)); gl.drawArrays(gl.TRIANGLES, 0, Q.beam.count);
      gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(M.transRotY(l.x, l.lanternY, l.z, ang + Math.PI), I4)); gl.drawArrays(gl.TRIANGLES, 0, Q.beam.count);
    });
    // tall cool searchlight shafts sweeping slowly skyward from every lighthouse lantern room
    if (!AP.DBG || AP.DBG.indexOf('b') < 0) D.LIGHTHOUSES.forEach((l, li) => {
      const ang = t * 0.42 + l.phase * 1.9 + 0.6, tilt = 0.94 + 0.2 * Math.sin(t * 0.27 + li * 1.3);
      bindAdd(Q.search);
      gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(M.mul(M.transRotY(l.x, l.lanternY, l.z, ang), M.rotX(tilt)), I4));
      gl.drawArrays(gl.TRIANGLES, 0, Q.search.count);
    });
    if (scene.harbourBeams) scene.harbourBeams.forEach(hb => {
      bindAdd(Q.search);
      gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(M.mul(M.transRotY(hb.x, hb.y, hb.z, hb.ang), M.rotX(hb.tilt)), I4));
      gl.drawArrays(gl.TRIANGLES, 0, Q.search.count);
    });
    // harbour searchlight mast at Kestrel town: sweeps the skyline above the approach for the landing view
    if (!AP.DBG || AP.DBG.indexOf('b') < 0) {
      const hy = AP.Terrain.groundAt(2710, -2090) + 34, hang = t * 0.42 + 1.14, htilt = 0.86 + 0.08 * Math.sin(t * 0.27 + 2);
      bindAdd(Q.search);
      gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(M.mul(M.transRotY(2710, hy, -2090, hang), M.rotX(htilt)), I4));
      gl.drawArrays(gl.TRIANGLES, 0, Q.search.count);
    }
    if (pl && pl.landingLight && scene.viewMode !== 'orbit' && !scene.noCone) {
      bindAdd(Q.cone); gl.uniformMatrix4fv(addP.u.uModel, false, M.mul(pl._M, M.trans(0, -0.82, -3.7))); gl.drawArrays(gl.TRIANGLES, 0, Q.cone.count);
    }
    if (pl && pl.trails && scene.trails !== false && !(AP.DBG && AP.DBG.indexOf('r') >= 0)) drawTrails(scene, cam, env);
    endAdd();

    // ---- 5. aurora curtains (additive, depth tested against world) ----
    gl.useProgram(aurP.prog); setAttribs(2); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, Q.aurora.pos); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, Q.aurora.uv); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(aurP.u.uVP, false, cam.vp); gl.uniform1f(aurP.u.uTime, t);
    gl.uniform1f(aurP.u.uFade, U.clamp(1 - inside * 0.75 - inCloud * 0.4 + flash * 0.3 - dawn * 0.55, 0.12, 1.15));
    gl.uniform1f(aurP.u.uSurge, aurVis);
    if (!AP.DBG || AP.DBG.indexOf('a') < 0) gl.drawArrays(gl.TRIANGLES, 0, Q.aurora.count);
    gl.depthMask(true); gl.disable(gl.BLEND);

    // ---- 6. sprites: clouds (alpha), then glows/discs/streaks/rain/snow (blended) ----
    R.collectSprites(scene, cam, env, P);
    flushBatch('soft', cam, env);
    flushBatch('disc', cam, env);
    flushBatch('streak', cam, env);
    flushBatch('mark', cam, env);
    flushBatch('glow', cam, env);
  };

  // ---------------- Trails: camera-facing translucent ribbons behind wingtips and engines ----------------
  function drawTrails(scene, cam, env) {
    const f = scene.plane, trails = f.trails; let n = 0; const D_ = Q.trailData;
    for (let k = 0; k < 4; k++) {
      const arr = trails[k]; if (!arr || arr.length < 2) continue;
      const wing = k < 2, cr = wing ? 0.62 : 0.97, cg = wing ? 0.95 : 0.90, cb = wing ? 1.0 : 0.84;
      let prevL = null, prevR = null, prevA = 0;
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i], t = i / (arr.length - 1);
        const dir = i === 0 ? U.vsub(p, arr[1]) : U.vsub(p, arr[i - 1]);
        const side = U.vnorm(U.vcross(dir, U.vsub(cam.eye, [p.x, p.y, p.z])));
        const w = (wing ? 0.30 + 0.72 * t : 0.22 + 1.0 * t) * (wing ? 1 : 1.2);
        const L = [p.x - side[0] * w, p.y - side[1] * w, p.z - side[2] * w], Rr = [p.x + side[0] * w, p.y + side[1] * w, p.z + side[2] * w];
        const a = (wing ? 0.36 : 0.28) * Math.pow(1 - t, 1.15) * Math.min(1, t * 9 + 0.25) * (0.88 + 0.12 * Math.sin(t * 11.0 + k * 1.7));
        if (prevL && n < 4 * 2 * 56 * 6 - 6) {
          const quad = [[prevL, prevA], [prevR, prevA], [Rr, a], [prevL, prevA], [Rr, a], [L, a]];
          for (let q = 0; q < 6; q++) { const o = n * 7, v = quad[q][0]; D_[o] = v[0]; D_[o + 1] = v[1]; D_[o + 2] = v[2]; D_[o + 3] = cr; D_[o + 4] = cg; D_[o + 5] = cb; D_[o + 6] = quad[q][1]; n++; }
        }
        prevL = L; prevR = Rr; prevA = a;
      }
    }
    if (n === 0) return;
    gl.useProgram(addP.prog); setAttribs(2);
    gl.uniformMatrix4fv(addP.u.uVP, false, cam.vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, Q.trailBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D_.subarray(0, n * 7));
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.uniformMatrix4fv(addP.u.uModel, false, I4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.depthMask(true);
  }

  // ---------------- Plane model: body, deflected control surfaces, spinning props, retracting gear ----------------
  R.drawPlane = function (scene, pl, P, env, tint) {
    const Wp = AP.World.plane;
    const M0 = M.orientation([pl.x, pl.y, pl.z], pl.yaw, pl.pitch, pl.roll);
    pl._M = M0;
    const livTint = !tint && scene && scene.livery ? LIVERY_TINTS[scene.livery] : null; // player livery (ghosts pass their own tint)
    const part = (name, model) => { if (Q.plane[name]) drawLit(Q.plane[name], model || M0, tint || livTint || null); };
    if (scene.viewMode === 'cockpit') {
      // pilot's-seat view: only the nose deck is drawn outside the windshield (the HUD paints canopy pillars and
      // prop-blur arcs; the rest of the airframe would sit inside the camera and render as huge lit slabs)
      part('fuselage');
      return;
    }
    part('fuselage'); part('canopy'); part('wings'); part('tail'); part('fin'); part('nacelleL'); part('nacelleR'); part('detail');
    const hinge = (key, rot) => M.mul(M.mul(M0, M.trans(Wp.hinge[key].x, Wp.hinge[key].y, Wp.hinge[key].z)), rot);
    const flapA = [0, 0.17, 0.36, 0.55][pl.flaps || 0];
    part('flapL', hinge('flapL', M.rotX(flapA))); part('flapR', hinge('flapR', M.rotX(flapA)));
    const ri = pl.rollIn || 0, pi = pl.pitchIn || 0, yi = pl.yawIn || 0;
    part('aileronR', hinge('aileronR', M.rotX(-ri * 0.34))); part('aileronL', hinge('aileronL', M.rotX(ri * 0.34)));
    part('elevR', hinge('elevR', M.rotX(-pi * 0.34))); part('elevL', hinge('elevL', M.rotX(-pi * 0.34)));
    part('rudder', hinge('rudder', M.rotY(yi * 0.42)));
    // spinning propellers (blades + spinner); blur discs are sprites added below
    for (let i = 0; i < 2; i++) {
      const pc = Wp.props[i], m = M.mul(M.mul(M0, M.trans(pc.x, pc.y, pc.z)), M.rotZ(pl.propAngle * (i ? -1 : 1)));
      part('prop', m);
    }
    // landing gear retracts up into nacelles / tail cone
    const gp = pl.gear === undefined ? 1 : pl.gear;
    if (gp > 0.03) {
      part('gearR', M.mul(M0, M.trans(0, (1 - gp) * 1.15, 0))); part('gearL', M.mul(M0, M.trans(0, (1 - gp) * 1.15, 0)));
      part('tailwheel', M.mul(M0, M.trans(0, (1 - gp) * 0.55, 0)));
    }
  };

  // ---------------- Sprite collection ----------------
  R.collectSprites = function (scene, cam, env, P) {
    const t = scene.time, pl = scene.plane, W = scene.weather || {}, storm = W.storm || null;
    const sp = (k, x, y, z, s, r, g, b, a, rot) => R.sprite(k, x, y, z, s, r, g, b, a, rot);
    const eye = cam.eye, envCam = cam;
    // ---- fair-weather clouds (far → near for clean alpha layering) ----
    if (CC_SCRATCH.length !== cloudClusters.length) { CC_SCRATCH.length = 0; for (let i = 0; i < cloudClusters.length; i++) CC_SCRATCH.push({ c: null, d: 0 }); }
    for (let i = 0; i < cloudClusters.length; i++) { const c = cloudClusters[i], o = CC_SCRATCH[i]; o.c = c; o.d = (c.x - eye[0]) * (c.x - eye[0]) + (c.z - eye[2]) * (c.z - eye[2]) + (c.y - eye[1]) * (c.y - eye[1]); }
    const cc = CC_SCRATCH.sort((a, b) => b.d - a.d);
    cc.forEach(o => {
      const c = o.c, drift = t * 1.6;
      if (Math.sqrt(o.d) < c.r * 1.85 + 60) return; // never let a near-camera puff fill the lens or clip the near plane
      for (let k = 0; k < c.puffs.length; k++) {
        const p = c.puffs[k], px = c.x + p.dx + drift, py = c.y + p.dy, pz = c.z + p.dz;
        if (Math.hypot(px - eye[0], py - eye[1], pz - eye[2]) < p.s * 0.9 + 30) continue; // never let a single puff swallow the lens
        const lum = (c.low ? (c.mist ? 0.8 : 0.72) : 1.0) * p.sh;
        const r = (c.mist ? 0.33 : 0.36) * lum + env.flash * 0.6, g = (c.mist ? 0.43 : 0.45) * lum + env.flash * 0.65, b = (c.mist ? 0.64 : 0.74) * lum + env.flash * 0.8;
        sp('soft', px, py, pz, p.s, r, g, b, c.mist ? 0.21 : (c.low ? 0.27 : 0.31), 0);
      }
    });
    // ---- storm-front cloud mass ----
    if (storm) {
      const drift = t * 1.6;
      stormPuffs.forEach(c => {
        for (let k = 0; k < c.puffs.length; k++) {
          const p = c.puffs[k], lum = p.sh, px = storm.x + c.fx * storm.r + p.dx + drift, py = c.y + p.dy, pz = storm.z + c.fz * storm.r + p.dz, ps = p.s * (0.75 + 0.3 * storm.intensity);
          if (Math.hypot(px - eye[0], py - eye[1], pz - eye[2]) < ps * 0.62) continue;
          sp('soft', px, py, pz, ps, 0.075 * lum + env.flash * 0.55, 0.09 * lum + env.flash * 0.62, 0.16 * lum + env.flash * 0.8, 0.68, 0);
        }
      });
    }
    // ---- thermals: translucent rising heat-shimmer columns with circling birds over the islands ----
    if (scene.thermals && scene.thermals.length) {
      for (let ti = 0; ti < scene.thermals.length; ti++) {
        const th = scene.thermals[ti], ddx = th.x - eye[0], ddz = th.z - eye[2];
        if (ddx * ddx + ddz * ddz > 5200 * 5200) continue;
        const gy = th.gy !== undefined ? th.gy : AP.Terrain.groundAt(th.x, th.z), top = Math.max(90, th.top || 220);
        // broad glassy updraft cone + rising bright shimmer wisps (reads from afar against the aurora)
        sp('soft', th.x, gy + top * 0.46, th.z, th.r * 2.3, 0.30, 0.88, 0.78, 0.075, 0);
        for (let k = 0; k < 16; k++) {
          const ph = (((t * 0.16 + k / 16 + ti * 0.13) % 1) + 1) % 1, yy = gy + 16 + ph * (top - 26), shrink = 0.38 + 0.62 * Math.sin(ph * Math.PI);
          const wob = Math.sin(t * 0.9 + k * 1.7 + ti) * (7 + ph * 12) * shrink, wz2 = Math.cos(t * 0.7 + k * 1.3 + ti * 2) * (6 + ph * 9) * shrink;
          sp('soft', th.x + wob, yy, th.z + wz2, 60 + 42 * shrink, 0.34, 0.92, 0.80, 0.12 * shrink + 0.025, 0);
          sp('glow', th.x + wob * 1.1, yy, th.z + wz2 * 1.1, 15 + 13 * shrink, 0.78, 1.0, 0.82, 0.36 * shrink, 0);
          if (k % 4 === 1) sp('glow', th.x + wob * 0.5, gy + 4, th.z + wz2 * 0.5, 24, 1.0, 0.88, 0.5, 0.28 * shrink, 0); // warm ground-heat base
        }
        for (let b = 0; b < 7; b++) {
          const ba = t * (0.44 + b * 0.035) + b * 1.257 + ti * 0.6, br = th.r * (0.38 + 0.16 * (b % 3));
          const bx = th.x + Math.cos(ba) * br, bz = th.z + Math.sin(ba) * br, by = gy + top * (0.56 + 0.11 * (b % 2)) + Math.sin(t * 1.7 + b * 1.1) * 5;
          const fx2 = -Math.sin(ba), fz2 = Math.cos(ba), sx2 = fz2, sz2 = -fx2, bs = 4.0 + (b % 2) * 0.8;
          sp('mark', bx, by, bz, bs, 0.015, 0.02, 0.05, 0.96, 0);
          sp('mark', bx + sx2 * 2.3, by + 0.85, bz + sz2 * 2.3, bs * 0.8, 0.015, 0.02, 0.05, 0.94, 0);
          sp('mark', bx - sx2 * 2.3, by + 0.85, bz - sz2 * 2.3, bs * 0.8, 0.015, 0.02, 0.05, 0.94, 0);
        }
      }
    }
    // ---- emergency ice strips: dim cyan edge lamps and a pale ice glow so diverted fields read in the world ----
    (D.ICE_STRIPS || []).forEach((st, si) => {
      for (let u = -st.len * 0.5; u <= st.len * 0.5; u += 46) for (let sgn = -1; sgn <= 1; sgn += 2) {
        const ex = st.x + st.dirx * u + st.rx * sgn * (st.wid * 0.5 + 1.5), ez = st.z + st.dirz * u + st.rz * sgn * (st.wid * 0.5 + 1.5);
        const bl = 0.5 + 0.5 * Math.sin(t * 2.2 + si * 1.3 + u * 0.03);
        sp('glow', ex, st.elev + 1.4, ez, 4.6 + bl * 1.4, 0.42, 0.78, 1.0, 0.55 + 0.35 * bl, 0);
      }
      sp('soft', st.x, st.elev + 4, st.z, st.len * 0.42, 0.34, 0.62, 0.9, 0.09, 0);
    });
    // ---- static world lights: towns, runway edges, thresholds, obstacles ----
    const L = AP.World.lights;
    for (let i = 0; i < L.length; i++) {
      const l = L[i]; let a = l.a, sz = l.size, r = l.r, g = l.g, b = l.b;
      if (l.blink === 2) { const p = 0.5 + 0.5 * Math.sin(t * 2.6 + l.phase * 3.0); a *= 0.22 + 0.78 * p * p; }
      else if (l.blink === 3) { const p = (t * 0.95 + l.phase) % 1; const on = p < 0.045 || (p > 0.13 && p < 0.17); a *= on ? 1 : 0.08; }
      if (l.blink === 0 && i % 17 === 5) a *= 0.80 + 0.20 * Math.sin(t * 2.3 + i * 1.7); // subtle window/lamp flicker
      if (scene.todPre > 0.01) a *= 1 - 0.40 * scene.todPre * (0.75 + 0.25 * ((i * 7) % 3) / 2); // town lights dim as the pre-dawn glow rises
      if (l.kind === 'town') {
        // richer town window glow: flickering warm halo + amber bloom + bright lamp core around each lit window / street lamp
        const tw = 0.78 + 0.22 * Math.sin(t * 2.6 + l.phase + i * 1.31);
        sp('soft', l.x, l.y, l.z, sz * 2.6, 1.0, 0.62, 0.28, a * 0.30 * tw, 0);
        sp('glow', l.x, l.y, l.z, sz * 1.85, 1.0, 0.70, 0.36, a * 0.30 * tw, 0);
        sp('glow', l.x, l.y, l.z, sz * 0.72, 1.0, 0.90, 0.66, Math.min(1, a * 0.95), 0);
      } else if (l.kind === 'edge') {
        // runway edge lights: travelling chase pulse along both rows (each lamp flares warm-white as the wave passes)
        const ci = Math.round((l.u || 0) / 30), ph = Math.max(0, Math.sin(t * 4.6 - ci * 0.58 - (l.apP || 0) * 1.4));
        const ch = Math.pow(ph, 7);
        if (ch > 0.015) {
          sp('glow', l.x, l.y + 0.05, l.z, sz + ch * 7.5, 1.0, 0.86 + 0.10 * ch, 0.60 + 0.34 * ch, 0.30 + 0.55 * ch, 0);
          sp('glow', l.x, l.y + 0.05, l.z, sz + 15 * ch, 1.0, 0.80, 0.48, 0.26 * ch, 0);
        }
        sz += ch * 2.4; g = Math.min(1, g + ch * 0.10); b = Math.min(1, b + ch * 0.22);
      }
      if (scene.celebration) {
        // Aurora Crown finale: a luminous wave of celebration sweeps across every town light
        const wv = Math.pow(0.5 + 0.5 * Math.sin(t * 1.5 - (l.x * 0.0016 + l.z * 0.0009)), 4);
        if (l.kind === 'town' || l.blink === 0) {
          sp('glow', l.x, l.y, l.z, sz * (1.3 + wv * 2.4), 1.0, 0.84 + 0.12 * wv, 0.46 + 0.34 * wv, Math.min(1, a * (0.35 + 0.75 * wv)), 0);
          if (wv > 0.35) sp('soft', l.x, l.y + 2, l.z, sz * (3.8 + 3.4 * wv), 1.0, 0.78, 0.36, 0.16 * wv, 0);
        }
        a = Math.min(1, a * (1 + 0.35 * wv)); g = Math.min(1, g + 0.10 * wv); b = Math.min(1, b + 0.04 * wv);
      }
      sp('glow', l.x, l.y, l.z, sz, r, g, b, a, 0);
    }
    if (scene.celebration) {
      // rolling golden town-wave domes: each harbour blooms in turn (celebration_finale)
      const townsC = D.TOWNS || [];
      for (let ti = 0; ti < townsC.length; ti++) {
        const tw = townsC[ti], wv = 0.5 + 0.5 * Math.sin(t * 1.25 - ti * 0.95), gy = Math.max(0, AP.Terrain.groundAt(tw.x, tw.z));
        sp('soft', tw.x, gy + 30 + wv * 10, tw.z, tw.r * (5.2 + 2.2 * wv), 1.0, 0.78, 0.40, 0.08 + 0.20 * wv, 0);
        sp('glow', tw.x, gy + 16 + wv * 6, tw.z, tw.r * (1.6 + 1.4 * wv), 1.0, 0.86, 0.52, 0.10 + 0.24 * wv, 0);
      }
    }
    // ---- seasonal town decorations: winter lantern strings, thaw teal melt-lights, spring rose garlands ----
    if (scene.seasonCfg) {
      const sf = scene.seasonCfg, dc = sf.decorCol, dn = Math.round(10 * sf.decor + 2);
      for (let i = 0; i < Math.min(14, D.TOWNS.length); i++) {
        const tw = D.TOWNS[i];
        for (let k = 0; k < dn; k++) {
          const a = k * 0.8976 + i * 0.7, rr = tw.r * (0.76 + 0.14 * (k % 3)), tx = tw.x + Math.cos(a) * rr, tz = tw.z + Math.sin(a) * rr;
          const flk = 0.62 + 0.38 * Math.sin(t * 1.7 + k * 1.9 + i * 1.3), sz = 3.8 + (k % 2) * 1.4;
          sp('glow', tx, 5.2 + (k % 4) * 1.5, tz, sz, dc[0], dc[1], dc[2], (0.34 + 0.26 * sf.decor) * flk * (0.65 + 0.35 * sf.decor), 0);
        }
      }
    }
    // ---- harbour life: slow-moving boat lamps and sparkling ice floes (capped tiny counts) ----
    for (let hi = 0; hi < Math.min(4, D.HARBORS.length); hi++) {
      const hb = D.HARBORS[hi];
      for (let b = 0; b < 2; b++) {
        const an = t * 0.045 * (b ? 1 : -1) + hi * 1.7 + b * 2.4, rr = hb.r * (0.45 + b * 0.25);
        sp('glow', hb.x + Math.cos(an) * rr, 4.2, hb.z + Math.sin(an) * rr, 3.6, b ? 0.72 : 1.0, b ? 0.9 : 0.78, b ? 1.0 : 0.42, 0.85, 0);
      }
    }
    for (let i = 0; i < ICE_FLOES.length; i++) {
      const fl = ICE_FLOES[i], tw = Math.max(0, Math.sin(t * 1.9 + fl.ph)), gl = Math.pow(tw, 6) * (scene.seasonCfg ? 0.25 + 0.75 * scene.seasonCfg.ice : 1);
      if (gl > 0.03) sp('glow', fl.x, 1.2, fl.z, 3.6 + fl.s, 0.62, 0.86, 1.0, 0.55 * gl, 0);
      if (gl > 0.25) sp('glow', fl.x + 1.5, 1.6, fl.z + 1.2, 2.4 + fl.s * 0.5, 1.0, 1.0, 1.0, 0.5 * (gl - 0.25), 0);
    }
    // aerodrome rotating beacons (white / green)
    AP.World.beacons.forEach(bc => {
      const p = (t * 0.75 + bc.phase) % 1, white = p < 0.5, k = Math.sin(p * 6.283185) * 0.5 + 0.5;
      if (white) sp('glow', bc.x, bc.y, bc.z, 9, 0.92, 0.97, 1.0, 0.55 + 0.4 * k, 0);
      else sp('glow', bc.x, bc.y, bc.z, 9, 0.25, 1.0, 0.55, 0.55 + 0.4 * k, 0);
    });
    // ---- Aurora Festival fireworks: rocket ascent, radial burst shells, core flash and harbour water reflections ----
    if (scene.festival) {
      const sites = scene.festSites || FEST_SITES;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i], bx = s[0], bz = s[1], by = s[10] !== undefined ? s[10] : AP.Terrain.groundAt(bx, bz) + s[2];
        const cyc = 2.5 + (i % 3) * 0.32, p = ((((t * 1.0 + s[3]) % cyc) + cyc) % cyc) / cyc;
        const sc = s[9] || 1, rsc = s[11] === undefined ? 1 : s[11];
        if (p < 0.2) {
          const k = p / 0.2;
          sp('glow', bx, by + k * 74, bz, 26 * sc, 1.0, 0.88, 0.6, 0.85, 0);
          sp('soft', bx, by + k * 74, bz, 46 * sc, 0.9, 0.62, 0.38, 0.18, 0);
        } else if (p < 0.94) {
          const bp = (p - 0.2) / 0.74, a = Math.pow(1 - bp, 0.75), cyy = by + 96 - bp * bp * 14 * rsc, rad = (42 + bp * 150) * rsc, col = [s[4], s[5], s[6]];
          if (bp < 0.28) sp('glow', bx, cyy, bz, 140 * sc * (1 - bp * 2.8), col[0], col[1], col[2], 0.30 * (1 - bp * 2.2), 0);
          for (let k = 0; k < 22; k++) {
            const an = k * 0.2856 + i * 0.7, el = Math.sin(an * 2 + i) * 0.36 + 0.18;
            const dx = Math.cos(an) * rad, dz = Math.sin(an) * rad * 0.42, dyy = el * rad - bp * bp * 36;
            sp('glow', bx + dx, cyy + dyy, bz + dz, (22 + 16 * (1 - bp)) * sc, col[0], col[1], col[2], 0.9 * a, 0);
            if (k % 4 === 0) sp('glow', bx + dx * 0.42, cyy + dyy * 0.42, bz + dz * 0.42, 10 * sc, 1.0, 1.0, 1.0, 0.3 * a, 0);
            if (k % 3 === 1) sp('glow', bx + dx * 1.22, cyy + dyy * 1.22 + bp * bp * 12, bz + dz * 1.22, 13 * sc * (1 - bp * 0.5), col[0], col[1], col[2], 0.5 * a * a, 0);
          }
          // water reflection: vertical shimmering streaks on the bay below the harbour
          if (s[7] !== undefined) for (let k = 0; k < 6; k++) sp('glow', s[7] + Math.sin(i + k * 1.3) * 3.2, 1.4, s[8] + k * 3.6, 52 - k * 6.5, col[0], col[1], col[2], 0.26 * a * (1 - k / 7), 0);
        }
      }
    }
    // ---- personal-best ghost: compact teal ribbon trail ----
    if (scene.pbGhost) {
      const gh = scene.pbGhost, fx = Math.sin(gh.yaw), fz = -Math.cos(gh.yaw), rx3 = Math.cos(gh.yaw), rz3 = Math.sin(gh.yaw);
      for (let k = 0; k < 14; k++) {
        const d = 4 + k * 2.5, wob = Math.sin(t * 1.7 + k * 0.5) * (0.35 + k * 0.1);
        const gx = gh.x - fx * d + rx3 * wob, gz = gh.z - fz * d + rz3 * wob, gy = gh.y + 0.15 - k * 0.05 + Math.sin(t * 1.3 + k * 0.4) * 0.2;
        sp('glow', gx, gy, gz, 2.2 + k * 0.12, 0.22, 0.92, 0.84, 0.34 * (1 - k / 16), 0);
      }
      sp('soft', gh.x, gh.y + 0.2, gh.z, 7.0, 0.25, 0.75, 0.7, 0.07, 0);
    }
    // ---- rival ghost VESPER: violet spectral ribbon trail + soft aura ----
    if (scene.rival) {
      const gh = scene.rival, fx = Math.sin(gh.yaw), fz = -Math.cos(gh.yaw), rx2 = Math.cos(gh.yaw), rz2 = Math.sin(gh.yaw);
      for (let k = 0; k < 20; k++) {
        const d = 4 + k * 2.4, wob = Math.sin(t * 2.1 + k * 0.55) * (0.5 + k * 0.14);
        const gx = gh.x - fx * d + rx2 * wob, gz = gh.z - fz * d + rz2 * wob, gy = gh.y + 0.2 - k * 0.06 + Math.sin(t * 1.6 + k * 0.4) * 0.25;
        sp('glow', gx, gy, gz, 2.6 + k * 0.16, 0.66, 0.42, 1.0, 0.44 * (1 - k / 22), 0);
        if (k % 3 === 0) sp('soft', gx, gy, gz, 4.2 + k * 0.22, 0.55, 0.36, 0.95, 0.11 * (1 - k / 26), 0);
      }
      sp('soft', gh.x, gh.y + 0.2, gh.z, 8.5, 0.55, 0.38, 1.0, 0.10, 0);
    }
    // ---- emergency visuals: engine-sputter smoke puffs and a crossing bird flock ----
    if (scene.emg && scene.emg.type === 'sputter' && pl && pl._M) {
      const fx = Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = Math.cos(pl.yaw), rz = Math.sin(pl.yaw);
      for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 7; k++) {
        const ph = (t * 1.9 + k * 0.17 + s * 0.31) % 1, back = 2.5 + k * 1.3 + ph * 4.5;
        sp('soft', pl.x - fx * back + rx * s * 2.7 + Math.sin(t * 3 + k) * 0.5, pl.y + 0.1 + ph * 1.4 + k * 0.08, pl.z - fz * back + rz * s * 2.7,
          1.1 + ph * 2.6 + k * 0.2, 0.34, 0.35, 0.4, 0.34 * (1 - ph) * (1 - k / 9), 0);
      }
    }
    if (scene.flock) {
      const fl = scene.flock, vlen = Math.hypot(fl.dx, fl.dz) || 1, ux = fl.dx / vlen, uz = fl.dz / vlen;
      for (let i = 0; i < 11; i++) {
        const row = (i % 5) - 2, col = Math.floor(i / 5);
        const bx = fl.x - ux * col * 5 + (-uz) * row * 4.2 + Math.sin(t * 2.2 + i * 1.3) * 1.6, bz = fl.z - uz * col * 5 + ux * row * 4.2;
        const by = fl.y + Math.sin(t * 2.6 + i * 0.9) * 1.5 + (i % 2) * 0.9;
        sp('mark', bx, by, bz, 2.6, 0.02, 0.025, 0.06, 0.92, 0);
        sp('mark', bx - uz * 1.3, by + 0.5, bz + ux * 1.3, 1.9, 0.02, 0.025, 0.06, 0.9, 0);
        sp('mark', bx + uz * 1.3, by + 0.5, bz - ux * 1.3, 1.9, 0.02, 0.025, 0.06, 0.9, 0);
      }
    }
    // ---- active destination: approach lighting system, rabbit chase, PAPI ----
    const destAp = scene.destApId ? AP.Mission.apById(scene.destApId) : null;
    if (destAp) {
      // approach lights: compact lamps with small dark housings so each lamp resolves individually (no white blob)
      for (let i = 0; i < 13; i++) {
        const d = 30 + i * 30, x = destAp.thrX - destAp.dirx * d, z = destAp.thrZ - destAp.dirz * d;
        const p = (t * 1.5 - i * 0.095 + destAp.x * 0.001) % 1, rab = p < 0 ? p + 1 : p;
        const hot = rab < 0.18 ? 1 : 0;
        sp('mark', x, destAp.elev + 1.6, z, 4.2, 0.02, 0.04, 0.09, 0.55, 0);
        sp('glow', x, destAp.elev + 1.6, z, 4.4 + hot * 1.9, 0.92, 0.96, 1.0, 0.82 + hot * 0.18, 0);
      }
      for (let k = -2; k <= 2; k++) {
        const d = 300, x = destAp.thrX - destAp.dirx * d + destAp.rx * k * 13, z = destAp.thrZ - destAp.dirz * d + destAp.rz * k * 13;
        sp('mark', x, destAp.elev + 1.6, z, 4.4, 0.02, 0.04, 0.09, 0.55, 0);
        sp('glow', x, destAp.elev + 1.6, z, 4.8, 0.92, 0.96, 1.0, 0.9, 0);
        sp('glow', x, destAp.elev + 1.6, z, 15, 0.82, 0.9, 1.0, 0.16, 0); // soft halo so the approach lead-in reads from afar
      }
      // warm halo bloom around both rows of runway edge lights (soft halo, the crisp lamp sprites stay on top)
      for (let u = -destAp.len / 2; u <= destAp.len / 2 + 1; u += 30) for (let s = -1; s <= 1; s += 2) {
        const ex = destAp.x + destAp.dirx * u + destAp.rx * s * (destAp.wid / 2 + 2.2), ez = destAp.z + destAp.dirz * u + destAp.rz * s * (destAp.wid / 2 + 2.2);
        sp('glow', ex, destAp.elev + 0.95, ez, 16, 1.0, 0.78, 0.46, 0.17, 0);
      }
      // PAPI: four units left of the runway, white when above their transition angle, red when below
      if (pl) {
        const dx = pl.x - destAp.thrX, dz = pl.z - destAp.thrZ;
        const distThr = -(dx * destAp.dirx + dz * destAp.dirz);
        if (distThr > 25) {
          const alt = Math.max(0, pl.y - AP.PLANE_H - destAp.elev);
          const ang = Math.atan2(alt, Math.max(40, distThr)) * 57.2958;
          const ths = [3.2 - 0.9, 3.2 - 0.3, 3.2 + 0.3, 3.2 + 0.9];
          const pcx = destAp.x + destAp.dirx * 30 - destAp.rx * (destAp.wid * 0.5 + 50);
          const pcz = destAp.z + destAp.dirz * 30 - destAp.rz * (destAp.wid * 0.5 + 50);
          for (let i = 0; i < 4; i++) {
            const off = (i - 1.5) * 18;
            const x = pcx + destAp.rx * off, z = pcz + destAp.rz * off, py = destAp.elev + 2.6, white = ang > ths[i];
            sp('mark', x, py, z, 6.6, 0.02, 0.035, 0.08, 0.85, 0); // dark housing so white or red lamps pop over snow
            sp('glow', x, py, z, 7.8, 1.0, white ? 0.97 : 0.10, white ? 0.86 : 0.06, 1.0, 0);
            sp('glow', x, py, z, 3.6, 1.0, white ? 0.99 : 0.22, white ? 0.9 : 0.1, 1.0, 0);
          }
        }
      }
    }
    // ---- plane lights, prop blur, landing lamps ----
    if (pl && pl._M) {
      const lp = (v) => [pl._M[0] * v[0] + pl._M[4] * v[1] + pl._M[8] * v[2] + pl._M[12], pl._M[1] * v[0] + pl._M[5] * v[1] + pl._M[9] * v[2] + pl._M[13], pl._M[2] * v[0] + pl._M[6] * v[1] + pl._M[10] * v[2] + pl._M[14]];
      if (!pl.crashed) {
        const nav = AP.World.plane.nav, rpm = pl.rpm === undefined ? pl.throttle : pl.rpm;
        let w = lp(nav.tipL); sp('glow', w[0], w[1], w[2], 0.85, 1.0, 0.16, 0.12, 0.95, 0); sp('glow', w[0], w[1], w[2], 2.3, 1.0, 0.18, 0.12, 0.26, 0);
        w = lp(nav.tipR); sp('glow', w[0], w[1], w[2], 0.85, 0.2, 1.0, 0.45, 0.95, 0); sp('glow', w[0], w[1], w[2], 2.3, 0.2, 1.0, 0.5, 0.26, 0);
        // warm bloom from the lit cabin, cockpit and roof windows
        [[-1.25, 0.42, -0.55], [-1.25, 0.42, 0.85], [-1.25, 0.42, 1.75], [1.25, 0.42, -0.55], [1.25, 0.42, 0.85], [1.25, 0.42, 1.75], [-0.5, 1.28, -2.86], [0.5, 1.28, -2.86]].forEach(ww => {
          const q = lp(ww); sp('glow', q[0], q[1], q[2], 0.62, 1.0, 0.66, 0.32, 0.5, 0);
        });
        // tail white strobe: double flash
        const ph = (t * 1.05 + 0.2) % 1, on = ph < 0.05 || (ph > 0.13 && ph < 0.17);
        w = lp(nav.tail); sp('glow', w[0], w[1], w[2], on ? 1.35 : 0.45, 1.0, 0.97, 0.9, on ? 1 : 0.3, 0);
        const bp = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.4 + 0.5), 2);
        w = lp(nav.top); sp('glow', w[0], w[1], w[2], 0.55, 1.0, 0.2, 0.12, bp, 0);
        w = lp(nav.belly); sp('glow', w[0], w[1], w[2], 0.5, 1.0, 0.2, 0.12, bp * 0.8, 0);
        // snow spray kicked up by the main wheels during takeoff and landing roll (denser with ground speed)
        if (pl.onGround && pl.groundSpeed > 4) {
          const fx = Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = Math.cos(pl.yaw), rz = Math.sin(pl.yaw), sc = U.sat(pl.groundSpeed / 38);
          const brst = pl.burst || 0, nK = brst > 0.02 ? 12 : 6; // touchdown snow-spray burst throws a bigger plume
          for (let s = -1; s <= 1; s += 2) for (let k = 0; k < nK; k++) {
            const ph = t * 9 + k * 1.7 + s * 3.1, back = 1.4 + k * (brst > 0.02 ? 1.35 : 1.05) + ((t * 11) % 1.05), side = s * (2.5 + Math.sin(ph) * (0.4 + brst * 0.5));
            sp('soft', pl.x + rx * side - fx * back, pl.y - AP.PLANE_H + 0.25 + k * 0.17 + Math.abs(Math.sin(ph * 1.3)) * 0.26, pl.z + rz * side - fz * back,
              0.9 + k * 0.42 + brst * 0.6, 0.86, 0.92, 1.0, (0.21 + 0.5 * brst) * sc * (1 - k / (nK + 1.5)), 0);
          }
        }
        // subtle engine exhaust plume: warm-grey puffs thinning out behind each nacelle (lit by the afterglow/nav lamps)
        if (rpm > 0.3) for (let s = -1; s <= 1; s += 2) for (let k = 0; k < 5; k++) {
          const q = lp([s * 2.72, 0.12, 1.55 + k * 1.15]);
          sp('soft', q[0], q[1] + k * 0.06, q[2], 0.85 + k * 0.55, 0.74, 0.66, 0.58, (0.20 - k * 0.032) * (0.45 + 0.55 * rpm), 0);
        }
        // prop blur discs: layered translucent spinner discs + warm hub glint (sized to the prop radius)
        const blurA = (0.28 + 0.48 * U.sat(rpm * 1.15)) * (scene.viewMode === 'cockpit' ? 0.58 : 1), blurR = 0.92 + 0.55 * U.sat(rpm);
        AP.World.plane.props.forEach(pc => {
          w = lp([pc.x, pc.y, pc.z - 0.12]);
          sp('disc', w[0], w[1], w[2], 1.80 * blurR, 0.86, 0.92, 1.0, blurA, 0);
          sp('disc', w[0], w[1], w[2], 1.34 * blurR, 1.0, 0.96, 0.86, blurA * 0.55, 0);
          sp('glow', w[0], w[1], w[2], 0.70, 1.0, 0.90, 0.74, 0.30 * U.sat(rpm * 1.4), 0);
        });
        if (pl.landingLight && scene.viewMode !== 'orbit') {
          AP.World.plane.lamps.forEach(lm => {
            w = lp([lm.x, lm.y, lm.z - 0.1]);
            sp('glow', w[0], w[1], w[2], 0.95, 1.0, 0.93, 0.78, 0.95, 0);
            sp('glow', w[0], w[1], w[2], 2.6, 1.0, 0.9, 0.72, 0.22, 0);
          });
        }
      }
    }
    // ---- active aurora gate: faint inner aperture tint + soft rim halo sprouting around the thick torus ----
    (scene.rings || []).forEach(r => {
      if (r.active) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 3.4), yaw = Math.atan2(r.nx, r.nz);
        const ax = Math.cos(yaw), az = -Math.sin(yaw); // world direction of the torus local X axis (ring plane)
        // faint inner disc tint: reads as an energy field you can fly through
        sp('glow', r.x, r.y, r.z, r.r * 0.88, scene.cb ? 0.40 : 0.22, scene.cb ? 0.68 : 0.95, scene.cb ? 1.0 : 0.82, 0.055 + 0.03 * pulse, 0);
        sp('glow', r.x, r.y, r.z, r.r * 0.40, scene.cb ? 0.55 : 0.34, scene.cb ? 0.80 : 1.0, scene.cb ? 1.0 : 0.88, 0.05 + 0.025 * pulse, 0);
        // soft outer glow beads along the rim (overlapping halos merge into a continuous aura)
        for (let i = 0; i < 24; i++) {
          const a = i / 24 * 6.283 + t * 0.18, cx = Math.cos(a) * r.r, cy = Math.sin(a) * r.r;
          sp('glow', r.x + ax * cx, r.y + cy, r.z + az * cx, 9.0 + 1.8 * pulse, scene.cb ? 0.45 : 0.28, scene.cb ? 0.72 : 1.0, scene.cb ? 1.0 : 0.84, 0.20 + 0.10 * pulse, 0);
        }
        // brighter beads orbiting the tube so the core line sparkles and feels alive
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.283 - t * 0.4, cx = Math.cos(a) * r.r, cy = Math.sin(a) * r.r;
          sp('glow', r.x + ax * cx, r.y + cy, r.z + az * cx, 3.0 + 0.8 * pulse, scene.cb ? 0.74 : 0.66, scene.cb ? 0.86 : 1.0, 1.0, 0.5 + 0.28 * pulse, 0);
        }
        // floating mail-route beacons leading from the aircraft up to the gate mouth
        if (pl && Math.hypot(r.x - pl.x, r.z - pl.z) < 650) {
          for (let i = 0; i < 6; i++) {
            const k = (i + 1) / 7, bx = U.lerp(pl.x, r.x, k), by = U.lerp(pl.y + 1.0, r.y, k) + Math.sin(k * 3.1416) * 1.6, bz = U.lerp(pl.z, r.z, k);
            sp('glow', bx, by, bz, 1.35 + 0.35 * Math.sin(t * 3.2 - i * 0.9), scene.cb ? 0.55 : 0.45, scene.cb ? 0.80 : 1.0, 1.0, 0.5 + 0.3 * Math.sin(t * 3.4 - i * 0.8), 0);
          }
        }
      }
    });
    const dz = scene.dropZone;
    if (dz) {
      sp('glow', dz.x, dz.gy + 2.2, dz.z, dz.r * 0.9, 1.0, 0.62, 0.24, 0.22, 0);
      for (let k = 0; k < 7; k++) sp('glow', dz.x, dz.gy + 8 + k * 11, dz.z, 5 + k * 1.2, 1.0, 0.68, 0.3, 0.32 - k * 0.035, 0);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * 6.283 + t * 0.5, w = [dz.x + Math.cos(a) * dz.r, dz.gy + 4, dz.z + Math.sin(a) * dz.r];
        sp('glow', w[0], w[1], w[2], 4.2, 1.0, 0.72, 0.34, 0.85, 0);
      }
    }
    if (scene.dropPod) {
      const p = scene.dropPod, bl = Math.sin(t * 11) > 0 ? 1 : 0.18;
      if (!p.landed) {
        // parachute canopy dome above the parcel, shroud glow, warm beacon and blinking strobe
        for (let k = -2; k <= 2; k++) sp('soft', p.x + k * 1.15, p.y + 4.4 - Math.abs(k) * 0.35, p.z, 3.4 - Math.abs(k) * 0.3, 0.94, 0.90, 0.80, 0.62, 0);
        sp('glow', p.x, p.y + 4.6, p.z, 4.6, 1.0, 0.86, 0.56, 0.34, 0);
        sp('glow', p.x, p.y, p.z, 2.6, 1.0, 0.72, 0.32, 0.95, 0);
        sp('glow', p.x, p.y, p.z, 1.5, 1.0, 0.95, 0.82, 0.9, 0);
        sp('glow', p.x, p.y + 1.6, p.z, 2.0, 1.0, 0.25, 0.15, bl, 0);
      } else {
        // landed marker: expanding teal/amber flare ring, beacon strobe and soft snow splash
        const k = U.sat((p.landT || 0) / 4.8), rr = 4 + k * 20, gy = p.y - 0.2;
        for (let j = 0; j < 12; j++) { const an = j * 0.5236; sp('glow', p.x + Math.cos(an) * rr, gy + 0.9, p.z + Math.sin(an) * rr * 0.8, 3.0, j % 2 ? 1.0 : 0.35, j % 2 ? 0.78 : 1.0, j % 2 ? 0.36 : 0.86, (1 - k) * 0.9, 0); }
        sp('glow', p.x, gy + 2.0, p.z, 3.0, 1.0, 0.74, 0.34, 0.95, 0);
        sp('glow', p.x, gy + 2.8, p.z, 2.2, 1.0, 0.25, 0.15, bl, 0);
        for (let j = 0; j < 4; j++) sp('soft', p.x + (j - 1.5) * 1.6, gy + 1.6 + k * 3.2, p.z + ((j % 2) ? 1 : -1) * 1.2, 3.2 + k * 5.5, 0.92, 0.94, 1.0, (1 - k) * 0.42, 0);
      }
    }
    // ---- ground crew & taxi operations: marshallers with wands, follow-me truck lights, chase arrows, A+ chocks/ribbon ----
    if (scene.groundOps) {
      const ops = scene.groundOps;
      ops.crews.forEach(cr => {
        const x = cr.x, z = cr.z, gy = cr.y !== undefined ? cr.y : AP.Terrain.groundAt(x, z), cyc = t * 2.9 + (cr.phase || 0) * 2.1;
        sp('soft', x, gy + 2.4, z, 8 * (cr.sc || 1), 0.98, 0.62, 0.14, 0.96, 0);
        sp('glow', x, gy + 5.0, z, 3.8 * (cr.sc || 1), 1.0, 0.94, 0.84, 0.96, 0);
        sp('mark', x - 0.95, gy + 0.7, z, 3.0 * (cr.sc || 1), 0.05, 0.06, 0.09, 0.95, 0); sp('mark', x + 0.95, gy + 0.7, z, 3.0 * (cr.sc || 1), 0.05, 0.06, 0.09, 0.95, 0);
        for (let sgn = -1; sgn <= 1; sgn += 2) {
          const sw = Math.sin(cyc + (sgn > 0 ? Math.PI : 0)) * 1.9, lift = 1.7 + Math.abs(Math.sin(cyc * 0.5 + sgn)) * 2.2;
          const wx = x + sgn * (2.5 + Math.cos(cyc) * 0.9), wz = z + sgn * 0.4, wy = gy + 3.2 + lift + sw * 0.7;
          sp('glow', wx, wy, wz, 6.8 * (cr.sc || 1), 1.0, 0.55, 0.10, 0.97, 0);
          sp('glow', wx - sgn * 0.6, wy - 0.5, wz, 4.4 * (cr.sc || 1), 1.0, 0.86, 0.42, 0.86, 0);
          sp('soft', wx, wy, wz, 12 * (cr.sc || 1), 1.0, 0.5, 0.12, 0.30, 0);
        }
      });
      ops.trucks.forEach((tr, ti) => {
        const bob = Math.sin(t * 1.7 + ti) * 0.6, gy = tr.y !== undefined ? tr.y : AP.Terrain.groundAt(tr.x, tr.z);
        sp('soft', tr.x, gy + 2.3, tr.z, 8.8 * (tr.sc || 1), 0.96, 0.80, 0.22, 0.96, 0);
        sp('mark', tr.x, gy + 4.5, tr.z, 4.0 * (tr.sc || 1), 0.06, 0.07, 0.12, 0.92, 0);
        sp('glow', tr.x, gy + 5.1 + bob, tr.z, 5.4 * (tr.sc || 1), 1.0, 0.72, 0.14, 0.65 + 0.34 * Math.sin(t * 9 + ti), 0);
        for (let sgn = -1; sgn <= 1; sgn += 2) sp('glow', tr.x + tr.dirx * 5.2 + tr.dirz * sgn * 2.3, gy + 2.1, tr.z + tr.dirz * 5.2 - tr.dirx * sgn * 2.3, 4.8 * (tr.sc || 1), 1.0, 0.98, 0.86, 0.92, 0);
        sp('glow', tr.x - tr.dirx * 4.6 + tr.dirz * 2.1, gy + 2.1, tr.z - tr.dirz * 4.6 - tr.dirx * 2.1, 3.8 * (tr.sc || 1), 1.0, 0.18, 0.12, 0.85, 0);
      });
      ops.arrows.forEach(ar => {
        const gy = AP.Terrain.groundAt(ar.x, ar.z) + 0.9, ch = Math.sin(t * 3.6 - ar.ph * 0.9) * 0.5 + 0.5;
        const dxf = Math.sin(ar.ang), dzf = -Math.cos(ar.ang), dxr = Math.cos(ar.ang), dzr = Math.sin(ar.ang);
        for (let k = -1; k <= 1; k++) {
          const ax = ar.x + dxf * k * 2.5 + dxr * Math.abs(k) * 2.0, az = ar.z + dzf * k * 2.5 + dzr * Math.abs(k) * 2.0;
          sp('glow', ax, gy, az, (4.8 + ch * 2.2) * (ar.sc || 1), 1.0, 0.72, 0.16, 0.35 + 0.6 * ch, 0);
        }
      });
      if (ops.ceremony) {
        const ce = ops.ceremony, csc = ce.sc || 1, gy = ce.y !== undefined ? ce.y : AP.Terrain.groundAt(ce.x, ce.z), ang = ce.ang || 0, fx = Math.sin(ang), fz = -Math.cos(ang), rx = Math.cos(ang), rz = Math.sin(ang);
        for (let k = -3; k <= 3; k++) {
          const kk = k / 3, px = ce.x + rx * kk * 11 + fx * 2.2, pz = ce.z + rz * kk * 11 + fz * 2.2, droop = (1 - kk * kk) * 0.7;
          sp('glow', px, gy + 2.8 - droop, pz, 4.8 * csc, 1.0, 0.20 + 0.45 * (1 - Math.abs(kk)), 0.24, 0.94, 0); sp('soft', px, gy + 2.8 - droop, pz, 9.0 * csc, 1.0, 0.24, 0.28, 0.34, 0);
        }
        for (let sgn = -1; sgn <= 1; sgn += 2) {
          const cx = ce.x + rx * sgn * 5.5 + fx * 2.2, cz = ce.z + rz * sgn * 5.5 + fz * 2.2;
          sp('soft', cx, gy + 2.5, cz, 6.5 * csc, 1.0, 0.44, 0.08, 0.97, 0); sp('glow', cx, gy + 4.8, cz, 4.2 * csc, 1.0, 0.72, 0.24, 0.88, 0);
          sp('soft', cx + fx * 4.8 + rx * 1.4, gy + 1.2, cz + fz * 4.8 + rz * 1.4, 5.8 * csc, 0.92, 0.74, 0.18, 0.96, 0);
        }
        for (let k = 0; k < 5; k++) { const ph = (t * 1.7 + k * 1.9) % 5; if (ph < 2) sp('glow', ce.x + rx * (k - 2) * 2.6, gy + 4.2 + ph * 2.2, ce.z + rz * (k - 2) * 2.6, 3.6 * csc, 1.0, 0.9, 0.5, (1 - ph / 2) * 0.9, 0); }
        // enhanced A+ confetti storm + golden banner arch around the ribbon and chocks
        const ccList = [[1.0, 0.80, 0.32], [0.30, 0.94, 0.82], [1.0, 0.48, 0.70], [0.72, 0.80, 1.0], [1.0, 0.95, 0.86]];
        for (let k = 0; k < 30; k++) {
          const an = k * 0.837 + 0.4, rr = (6.5 + (k % 5) * 4.2) * csc * 2.0, ph = (((t * (0.45 + (k % 4) * 0.11) + k * 0.37) % 1) + 1) % 1, cc = ccList[k % 5];
          sp('glow', ce.x + Math.cos(an) * rr + Math.sin(ph * 6.28 + k) * 2.4, gy + 3.2 + ((1 - ph) * 13.5 + (k % 3) * 1.2), ce.z + Math.sin(an) * rr * 0.75, (2.6 + (k % 3) * 0.9) * csc * 1.5, cc[0], cc[1], cc[2], (0.55 + 0.4 * Math.sin(ph * 3.14)) * 0.95, 0);
          if (k % 5 === 0) sp('soft', ce.x + Math.cos(an) * rr, gy + 4 + (1 - ph) * 12, ce.z + Math.sin(an) * rr * 0.75, 6.5 * csc, cc[0], cc[1], cc[2], 0.26, 0);
        }
        for (let k = 0; k < 9; k++) { const kk = (k - 4) / 4, px = ce.x + rx * kk * 17 + fx * 2.2, pz = ce.z + rz * kk * 17 + fz * 2.2; sp('glow', px, gy + 4.2 + (1 - kk * kk) * 3.4, pz, 4.2 * csc, 1.0, 0.86, 0.42, 0.85, 0); }
      }
    }
    // ---- wildlife & sea life: breaching whales, seal colonies, puffin flocks, reindeer on ice (cheap animated sprites) ----
    (D.WILDLIFE || []).forEach((w, wi) => {
      w.sites.forEach((site, si) => {
        const ddx = site.x - eye[0], ddz = site.z - eye[2];
        if (ddx * ddx + ddz * ddz > 4600 * 4600) return;
        const gy = Math.max(0, AP.Terrain.groundAt(site.x, site.z));
        if (w.id === 'whale') {
          const cyc = 5.8 + si * 0.9, p = (((t / cyc + si * 0.31 + wi * 0.17) % 1) + 1) % 1;
          const br = 0.42 + 0.58 * Math.pow(Math.sin(p * Math.PI), 2), spoutH = 10 + br * 26;
          // dark back rolling out of the sea + twin white spout plume + foam ring & spray
          sp('disc', site.x, gy + 1.6 + br * 12, site.z, 18 + br * 10, 0.045, 0.075, 0.13, 0.92, 0);
          sp('soft', site.x, gy + 6 + spoutH * 0.55, site.z, 20 + spoutH * 0.55, 0.84, 0.94, 1.0, 0.38 + 0.25 * br, 0);
          sp('glow', site.x, gy + 4 + spoutH * 0.35, site.z, 13 + 8 * br, 0.88, 0.96, 1.0, 0.7, 0);
          sp('soft', site.x - 5, gy + 5 + spoutH * 0.8, site.z + 2, 12 + spoutH * 0.28, 0.9, 0.96, 1.0, 0.3 + 0.25 * br, 0);
          sp('soft', site.x + 5, gy + 5 + spoutH * 0.74, site.z - 2, 11 + spoutH * 0.24, 0.9, 0.96, 1.0, 0.28 + 0.24 * br, 0);
          for (let k = 0; k < 8; k++) { const a = k * 0.785 + p * 1.4; sp('glow', site.x + Math.cos(a) * (13 + br * 8), gy + 1.2, site.z + Math.sin(a) * (10 + br * 6), 8 + 4 * br, 0.78, 0.92, 1.0, 0.55, 0); }
        } else if (w.id === 'seals') {
          for (let k = 0; k < 8; k++) {
            const a = k * 0.785 + si, rr = 7 + (k % 4) * 5.5, sx = site.x + Math.cos(a) * rr, sz = site.z + Math.sin(a) * rr * 0.8, bob = Math.sin(t * 1.6 + k * 1.3) * 0.5;
            const gl2 = Math.max(0, AP.Terrain.groundAt(sx, sz));
            sp('disc', sx, gl2 + 1.0 + bob, sz, 5.6 + (k % 2), 0.07, 0.09, 0.11, 0.92, 0);
            sp('glow', sx + 1.2, gl2 + 2.0 + bob, sz, 2.6, 0.5, 0.62, 0.68, 0.42 + 0.2 * Math.sin(t * 2.2 + k), 0);
          }
        } else if (w.id === 'puffins') {
          for (let k = 0; k < 9; k++) {
            const an = t * 0.75 + k * 0.698 + si * 1.3 + wi, rr = 18 + (k % 3) * 7;
            const bx = site.x + Math.cos(an) * rr, bz = site.z + Math.sin(an) * rr * 0.82, by = gy + 36 + (k % 3) * 7 + Math.sin(t * 1.9 + k * 1.1) * 2.4;
            const fx2 = -Math.sin(an), fz2 = Math.cos(an) * 0.82, fl = Math.sin(t * 7 + k) * 0.6;
            sp('disc', bx, by, bz, 3.4, 0.035, 0.045, 0.075, 0.95, 0);
            sp('glow', bx + fx2 * 1.6, by + 0.2 + fl, bz + fz2 * 1.6, 2.7, 0.95, 0.92, 0.82, 0.85, 0);
            sp('glow', bx + fx2 * 2.4, by - 0.1, bz + fz2 * 2.4, 1.9, 1.0, 0.62, 0.22, 0.9, 0);
            sp('glow', bx - fx2 * 1.1, by + 0.7, bz - fz2 * 1.1, 2.2, 0.86, 0.92, 1.0, 0.6, 0);
          }
        } else if (w.id === 'reindeer') {
          for (let k = 0; k < 6; k++) {
            const a = k * 1.047 + si * 0.7, rr = 8 + (k % 3) * 6, rx2 = site.x + Math.cos(a) * rr, rz2 = site.z + Math.sin(a) * rr * 0.8, rgl = Math.max(0, AP.Terrain.groundAt(rx2, rz2));
            const graze = Math.sin(t * 1.2 + k * 1.4) * 0.4, hx = rx2 + Math.cos(a) * 3.2, hz = rz2 + Math.sin(a) * 3.2;
            sp('soft', rx2, rgl + 3.4, rz2, 10.5, 0.46, 0.32, 0.21, 0.94, 0);
            sp('mark', rx2 - 2, rgl + 1.2, rz2, 3.2, 0.24, 0.16, 0.11, 0.9, 0); sp('mark', rx2 + 2, rgl + 1.2, rz2, 3.2, 0.24, 0.16, 0.11, 0.9, 0);
            sp('glow', hx, rgl + 5.4 - graze, hz, 4.2, 0.82, 0.74, 0.62, 0.88, 0);
            sp('glow', hx, rgl + 8.4 - graze, hz, 1.8, 1.0, 0.86, 0.56, 0.72, 0);
          }
        }
      });
    });
    // ---- night sky events: meteor shower, aurora corona overhead, moonbow, satellite train ----
    if (scene.skyEvent && cam.fwd && cam.right && cam.up) {
      const Dd = 430, c0 = [eye[0] + cam.fwd[0] * Dd, eye[1] + cam.fwd[1] * Dd, eye[2] + cam.fwd[2] * Dd];
      const pt = (sx, sy) => [c0[0] + cam.right[0] * sx + cam.up[0] * sy, c0[1] + cam.right[1] * sx + cam.up[1] * sy, c0[2] + cam.right[2] * sx + cam.up[2] * sy];
      if (scene.skyEvent === 'meteor') {
        for (let i = 0; i < 12; i++) {
          const cyc = 2.8 + (i % 3) * 0.65, p = (((t * 0.62 + i * 0.39) % cyc) + cyc) % cyc / cyc;
          if (p > 0.72) continue; const q = p / 0.72, sx0 = -180 + ((i * 53) % 360), sy0 = 22 + ((i * 31) % 104) - q * 42, len = 48 + (i % 4) * 16;
          for (let k = 0; k < 5; k++) {
            const kq = k / 4, pos = pt(sx0 - len * kq * 0.85 - q * 58, sy0 + len * kq * 0.32 - q * 18), a = (1 - kq) * (1 - q * 0.5);
            sp('soft', pos[0], pos[1], pos[2], 10 + (1 - kq) * 18, 0.86, 0.94, 1.0, 0.55 * a, 0);
            sp('glow', pos[0], pos[1], pos[2], 6 + (1 - kq) * 9, 1.0, 0.94, 0.8, 0.86 * a, 0);
          }
        }
      } else if (scene.skyEvent === 'corona') {
        const cz = pt(0, 175);
        sp('soft', cz[0], cz[1], cz[2], 240, 0.34, 0.92, 0.82, 0.20 + 0.06 * Math.sin(t * 1.3), 0);
        sp('glow', cz[0], cz[1], cz[2], 46, 0.72, 1.0, 0.86, 0.55, 0);
        for (let k = 0; k < 16; k++) {
          const an = k / 16 * 6.2832 + t * 0.06, rr = 66 + 44 * ((k % 3) / 2) + 14 * Math.sin(t * 0.9 + k), pos = pt(Math.cos(an) * rr * 1.55, 175 + Math.sin(an) * rr * 0.62);
          sp('soft', pos[0], pos[1], pos[2], 70 + 30 * (k % 2), k % 3 ? 0.32 : 0.62, 0.92, k % 3 ? 0.82 : 0.74, 0.115 + 0.04 * Math.sin(t * 1.2 + k), 0);
          sp('glow', pos[0], pos[1], pos[2], 26, 0.86, 1.0, 0.84, 0.28, 0);
        }
      } else if (scene.skyEvent === 'moonbow') {
        for (let k = 0; k < 22; k++) {
          const an = Math.PI * (0.14 + 0.72 * k / 21), rr = 205, sx = Math.cos(an + Math.PI) * rr * 1.5, sy = 150 - Math.sin(an) * rr * 0.9 + 40;
          const col = k % 3 === 0 ? [0.62, 0.72, 1.0] : k % 3 === 1 ? [0.55, 0.95, 0.86] : [0.88, 0.72, 1.0], pos = pt(sx, sy);
          sp('soft', pos[0], pos[1], pos[2], 64, col[0], col[1], col[2], 0.10 + 0.035 * Math.sin(t * 1.1 + k), 0);
          sp('glow', pos[0], pos[1], pos[2], 20, col[0], col[1], col[2], 0.24, 0);
        }
      } else if (scene.skyEvent === 'sats') {
        const head = ((t * 0.16) % 1.6) - 0.3;
        for (let k = 0; k < 14; k++) {
          const pos = pt(-150 + (head - k * 0.045) * 330, 150 + Math.sin(k * 0.7) * 4), bl = 0.7 + 0.3 * Math.sin(t * 5 + k);
          sp('glow', pos[0], pos[1], pos[2], 12, 0.86, 0.94, 1.0, 0.95 * bl, 0); sp('soft', pos[0], pos[1], pos[2], 30, 0.7, 0.86, 1.0, 0.22 * bl, 0);
        }
      }
    }
    // ---- precipitation around the camera: snow flakes or rain streaks ----
    const precip = W.precip || 'none', amt = W.amount === undefined ? 0 : W.amount, ctr = pl || { x: eye[0], y: eye[1], z: eye[2] };
    const seasonSnow = scene.seasonCfg ? scene.seasonCfg.snow : 1;
    if (precip === 'snow' && amt > 0.01) {
      const n = Math.floor(snowSeeds.length * U.sat(amt * 1.6 * (0.5 + 0.5 * seasonSnow))), B = 100, H = 64, cx = ctr.x, cy = ctr.y, cz = ctr.z;
      for (let i = 0; i < n; i++) {
        const s = snowSeeds[i];
        const x = cx - B / 2 + ((s.x + t * 2.2 + Math.sin(t * 0.8 + s.ph) * 1.5) % B + B) % B;
        const y = cy - H * 0.35 + ((s.y - t * 2.4 + 40) % H + H) % H;
        const z = cz - B / 2 + ((s.z + t * 0.9) % B + B) % B;
        // flakes right next to the lens would render as giant pale blobs: drop those within ~9 m of the camera
        const dc = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (dc < 9) continue;
        sp('glow', x, y, z, s.s, 0.86, 0.92, 1.0, 0.78 * U.sat((dc - 9) / 14), 0);
      }
    }
    if (precip === 'rain' && amt > 0.01) {
      const n = Math.floor(rainSeeds.length * U.sat(amt * 1.3)), B = 80, H = 60, cx = ctr.x, cy = ctr.y, cz = ctr.z;
      for (let i = 0; i < n; i++) {
        const s = rainSeeds[i];
        const x = cx - B / 2 + ((s.x + t * 5.0) % B + B) % B;
        const y = cy - H * 0.3 + ((s.y - t * 27 + 300) % H + H) % H;
        const z = cz - B / 2 + ((s.z + t * 2.0) % B + B) % B;
        const dc = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (dc < 6) continue;
        sp('streak', x, y, z, s.s, 0.62, 0.76, 0.96, 0.30 * U.sat(amt + 0.35) * Math.min(1, (dc - 6) / 10), 0.16);
      }
    }
  };

  AP.Renderer = R;
})(window.AP);
