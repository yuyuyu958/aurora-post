// AURORA POST — util.js
// Math, matrices, deterministic random/noise, formatting and small shared helpers.
// Exports: AP.U (clamp/lerp/smooth, fmtTime, comma, seeded rng/ihash/noise2/fbm, vec helpers, xform)
// and AP.M (mat4: ident, mul, perspective, lookAt, trans, rotX/Y/Z, scale, transRotY, basis, orientation).
'use strict';
window.AP = window.AP || {};

(function (AP) {
  const U = {};
  const PI = Math.PI, TAU = PI * 2;
  U.PI = PI; U.TAU = TAU;
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  U.smooth = (a, b, x) => { const t = U.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  U.rad = (d) => d * PI / 180;
  U.deg = (r) => r * 180 / PI;
  U.wrap360 = (d) => { d %= 360; return d < 0 ? d + 360 : d; };
  U.wrapPi = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  U.lerpAngle = (a, b, t) => a + U.wrapPi(b - a) * t;
  U.deltaAngle = (from, to) => U.wrapPi(to - from);
  U.expK = (rate, dt) => 1 - Math.exp(-rate * dt);
  U.dist2D = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
  U.bearingTo = (dx, dz) => { // compass bearing (deg, 0=N=-Z, 90=E=+X) from a delta
    return U.wrap360(Math.atan2(dx, -dz) * 180 / PI);
  };
  U.dirFromBearing = (deg) => { const r = deg * PI / 180; return [Math.sin(r), -Math.cos(r)]; };
  U.fs = (n, d) => n.toFixed(d === undefined ? 0 : d);
  U.comma = (n) => Math.round(n).toLocaleString('en-US');
  U.fmtTime = (sec) => {
    sec = Math.max(0, sec);
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };
  U.fmtTimeT = (sec) => { // m:ss for par times
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  };
  U.pick = (langObj) => (langObj && langObj[AP.lang]) || (langObj && langObj.en) || '';

  // ---- deterministic RNG (mulberry32) + integer hash noise ----
  U.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.ihash = function (x, y) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  };
  U.noise2 = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = U.ihash(xi, yi), b = U.ihash(xi + 1, yi), c = U.ihash(xi, yi + 1), d = U.ihash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  U.fbm = function (x, y, oct) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < (oct || 3); i++) { s += a * U.noise2(x * f, y * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  };

  // ---- vec3 as plain arrays ----
  U.vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  U.vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  U.vscale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  U.vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  U.vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  U.vlen = (a) => Math.hypot(a[0], a[1], a[2]);
  U.vnorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---- 4x4 column-major matrices (Float32Array) ----
  const M = {};
  M.ident = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  M.mul = function (a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  };
  M.perspective = function (fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  };
  M.lookAt = function (eye, target, up) {
    const z = U.vnorm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const x = U.vnorm(U.vcross(up, z));
    const y = U.vcross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
      -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
      -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1]);
  };
  M.trans = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  M.rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
  M.rotY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
  M.rotZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  M.scale = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  M.transRotY = (x, y, z, a) => { // translate * rotY
    const m = M.rotY(a); m[12] = x; m[13] = y; m[14] = z; return m;
  };
  // Basis vectors of an aircraft: model forward = -Z, right = +X, up = +Y.
  // yaw: compass heading in radians (0 = north = -Z, +PI/2 = east = +X).
  // pitch: nose up positive. roll: right wing down positive.
  M.basis = function (yaw, pitch, roll) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const sr = Math.sin(roll), cr = Math.cos(roll);
    const f0 = [sy, 0, -cy], r0 = [cy, 0, sy];
    const F = [f0[0] * cp, sp, f0[2] * cp];
    const U1 = [-f0[0] * sp, cp, -f0[2] * sp];
    const R = [r0[0] * cr - U1[0] * sr, -U1[1] * sr, r0[2] * cr - U1[2] * sr];
    const Up = [U1[0] * cr + r0[0] * sr, U1[1] * cr, U1[2] * cr + r0[2] * sr];
    return { F, R, U: Up };
  };
  M.orientation = function (pos, yaw, pitch, roll) {
    const b = M.basis(yaw, pitch, roll);
    return new Float32Array([
      b.R[0], b.R[1], b.R[2], 0, b.U[0], b.U[1], b.U[2], 0, -b.F[0], -b.F[1], -b.F[2], 0,
      pos[0], pos[1], pos[2], 1]);
  };
  // Direction ray for NDC (x,y in -1..1) through a camera {invVP} — used by HUD markers.
  U.xform = function (m, p) {
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]];
  };
  U.distribute = function (total, buckets) { // spread `total` gates across route segments
    const out = [];
    for (let i = 0; i < buckets; i++) out.push(Math.floor(total / buckets) + (i < total % buckets ? 1 : 0));
    return out;
  };

  AP.U = U; AP.M = M;
})(window.AP);
