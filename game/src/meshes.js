// AURORA POST — meshes.js
// Procedural geometry builders: MeshBuilder, the twin-prop mail plane (with moving control surfaces,
// retractable gear and spinning props), and all static world structures (runways, towns, lighthouses,
// wind turbines, radio masts, torus gates, lighthouse beams, landing-light cone).
// Exports: AP.MB / AP.getMB (MeshBuilder: tri, quad, box, tube, latheZ, build), AP.PLANE_H and AP.World
// (build(): plane parts + hinges/props/nav lights, staticMesh, lights, beacons, ring tori, beams, rotor, dropRing).
'use strict';
(function (AP) {
  const U = AP.U, M = AP.M, D = AP.DATA;
  AP.PLANE_H = 2.30;          // wheel-to-origin clearance in metres

  // ---------------- MeshBuilder: non-indexed triangles with explicit outward hints ----------------
  function MB() { this.p = []; this.n = []; this.c = []; }
  const c4 = (col, e) => (col.length >= 4 ? col : [col[0], col[1], col[2], e || 0]);
  MB.prototype.tri = function (a, b, c, col, na, nb, nc) {
    let n = na || U.vnorm(U.vcross(U.vsub(b, a), U.vsub(c, a)));
    const A = na || n, B = nb || n, C = nc || n, o = this;
    o.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    o.n.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
    const k = c4(col);
    for (let i = 0; i < 3; i++) o.c.push(k[0], k[1], k[2], k[3]);
  };
  // Quad with an outward hint; winding is irrelevant because normals come from the hint.
  MB.prototype.quad = function (a, b, c, d, col, hint) {
    let n = U.vnorm(U.vcross(U.vsub(b, a), U.vsub(c, a)));
    if (U.vlen(n) < 0.5) n = U.vnorm(U.vcross(U.vsub(c, a), U.vsub(d, a)));
    if (hint && U.vdot(n, hint) < 0) n = U.vscale(n, -1);
    this.tri(a, b, c, col, n, n, n); this.tri(a, c, d, col, n, n, n);
  };
  const r2 = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
  // Axis-aligned box centred at (cx,cy,cz), optional rotation about Y and separate top colour.
  MB.prototype.box = function (cx, cy, cz, sx, sy, sz, col, rot, topCol) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2, a = rot || 0, c = [];
    const P = (x, y, z) => { const q = r2(x, z, a); return [cx + q[0], cy + y, cz + q[1]]; };
    for (let i = 0; i < 8; i++) c.push(P((i & 1 ? hx : -hx), (i & 2 ? hy : -hy), (i & 4 ? hz : -hz)));
    const q = (i, j, k, l, cc, h) => { const t = r2(h[0], h[2], a); this.quad(c[i], c[j], c[k], c[l], cc, [t[0], h[1], t[1]]); };
    q(1, 3, 7, 5, topCol || col, [0, 1, 0]);     q(0, 2, 6, 4, col, [0, -1, 0]);
    q(1, 5, 4, 0, col, [1, 0, 0]);               q(3, 7, 6, 2, col, [-1, 0, 0]);
    q(5, 7, 6, 4, col, [0, 0, 1]);               q(1, 3, 2, 0, col, [0, 0, -1]);
  };
  // Cylinder / cone / wheel. axis: 'y' (vertical towers, struts) or 'x' (wheels).
  MB.prototype.tube = function (cx, cy, cz, r0, r1, len, axis, col, segs, e) {
    const s = segs || 10, col4 = c4(col, e), h = len / 2;
    for (let i = 0; i < s; i++) {
      const a0 = i / s * 6.283185, a1 = (i + 1) / s * 6.283185;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      let A, B, C, E, n0, n1, capN;
      if (axis === 'y') {
        A = [cx + c0 * r0, cy - h, cz + s0 * r0]; B = [cx + c1 * r0, cy - h, cz + s1 * r0];
        C = [cx + c1 * r1, cy + h, cz + s1 * r1]; E = [cx + c0 * r1, cy + h, cz + s0 * r1];
        n0 = [c0, 0, s0]; n1 = [c1, 0, s1];
        this.tri(A, B, C, col4, n0, n1, n1); this.tri(A, C, E, col4, n0, n1, n0);
        if (r1 > 0.02) this.tri([cx, cy + h, cz], C, E, col4, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
        this.tri([cx, cy - h, cz], A, B, col4, [0, -1, 0], [0, -1, 0], [0, -1, 0]);
      } else {
        A = [cx - h, cy + c0 * r0, cz + s0 * r0]; B = [cx - h, cy + c1 * r0, cz + s1 * r0];
        C = [cx + h, cy + c1 * r1, cz + s1 * r1]; E = [cx + h, cy + c0 * r1, cz + s0 * r1];
        n0 = [0, c0, s0]; n1 = [0, c1, s1];
        this.tri(A, B, C, col4, n0, n1, n1); this.tri(A, C, E, col4, n0, n1, n0);
        capN = [1, 0, 0];
        this.tri([cx + h, cy, cz], C, E, col4, capN, capN, capN);
        this.tri([cx - h, cy, cz], A, B, col4, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
      }
    }
  };
  // Lathe around the Z axis: profile = [[z, r], ...], colour fn(angle, t) -> [r,g,b,e]
  MB.prototype.latheZ = function (cx, cy, cz, profile, colFn, sides, e) {
    const s = sides || 14;
    for (let j = 0; j < profile.length - 1; j++) {
      const z0 = profile[j][0], r0 = profile[j][1], z1 = profile[j + 1][0], r1 = profile[j + 1][1];
      for (let i = 0; i < s; i++) {
        const a0 = i / s * 6.283185, a1 = (i + 1) / s * 6.283185, am = (a0 + a1) / 2;
        const n0 = [Math.cos(a0), Math.sin(a0), 0], n1 = [Math.cos(a1), Math.sin(a1), 0];
        const A = [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, cz + z0], B = [cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0, cz + z0];
        const C = [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, cz + z1], E = [cx + Math.cos(a0) * r1, cy + Math.sin(a0) * r1, cz + z1];
        const col = colFn(am, j / (profile.length - 1));
        const cc = col.length >= 4 ? col : [col[0], col[1], col[2], e || 0];
        this.tri(A, B, C, cc, n0, n1, n1); this.tri(A, C, E, cc, n0, n1, n0);
      }
    }
  };
  MB.prototype.count = function () { return this.p.length / 3; };
  MB.prototype.build = function () {
    return { pos: new Float32Array(this.p), nrm: new Float32Array(this.n), col: new Float32Array(this.c), count: this.p.length / 3 };
  };

  // ---------------- Plane geometry ----------------
  const COL = {
    IV: [0.93, 0.90, 0.82], IVD: [0.62, 0.66, 0.74], IND: [0.12, 0.17, 0.36], AMB: [1.0, 0.56, 0.14],
    TEA: [0.05, 0.46, 0.50], BOOT: [0.06, 0.07, 0.10], METAL: [0.42, 0.45, 0.52], DARK: [0.05, 0.06, 0.09],
    GLASS: [0.05, 0.09, 0.16, 0.32], WIN: [1.0, 0.80, 0.45, 1.0], CAB: [1.0, 0.64, 0.30, 1.0], RUB: [0.045, 0.05, 0.065],
    SACK: [0.30, 0.17, 0.07], SACK2: [0.22, 0.12, 0.05], SEAM: [0.58, 0.62, 0.72], RIVET: [0.50, 0.53, 0.62]
  };
  // Generic spanwise box between two wing stations (x, y, zF, zB, th), optionally relative to a hinge origin.
  function spanBox(mb, s0, s1, cols, rel) {
    const R = rel || { x: 0, y: 0, z: 0 };
    const pt = (s, y, z) => [s.x - R.x, s.y + y - R.y, z - R.z];
    const a = { FT: pt(s0, s0.th / 2, s0.zF), FB: pt(s0, -s0.th / 2, s0.zF), BT: pt(s0, s0.th / 2, s0.zB), BB: pt(s0, -s0.th / 2, s0.zB) };
    const b = { FT: pt(s1, s1.th / 2, s1.zF), FB: pt(s1, -s1.th / 2, s1.zF), BT: pt(s1, s1.th / 2, s1.zB), BB: pt(s1, -s1.th / 2, s1.zB) };
    mb.quad(a.FT, a.BT, b.BT, b.FT, cols.top, [0, 1, 0]);
    mb.quad(a.FB, a.BB, b.BB, b.FB, cols.bot, [0, -1, 0]);
    mb.quad(a.FT, a.FB, b.FB, b.FT, cols.le || cols.top, [0, 0, -1]);
    mb.quad(a.BT, a.BB, b.BB, b.BT, cols.te || cols.top, [0, 0, 1]);
    const c0 = s1.x > s0.x ? [-1, 0, 0] : [1, 0, 0], c1 = [-c0[0], 0, 0];
    mb.quad(a.FT, a.FB, a.BB, a.BT, cols.c0 || cols.bot, c0);
    mb.quad(b.FT, b.FB, b.BB, b.BT, cols.c1 || cols.bot, c1);
  }
  // Fin box between two height stations (y, zF, zB, th along X).
  function finBox(mb, s0, s1, cols, rel) {
    const R = rel || { y: 0, z: 0 }, x = s => s.th / 2;
    const pt = (s, sx, z) => [sx, s.y - R.y, z - R.z];
    const a = { L: pt(s0, -x(s0), s0.zF), R: pt(s0, x(s0), s0.zF), BL: pt(s0, -x(s0), s0.zB), BR: pt(s0, x(s0), s0.zB) };
    const b = { L: pt(s1, -x(s1), s1.zF), R: pt(s1, x(s1), s1.zF), BL: pt(s1, -x(s1), s1.zB), BR: pt(s1, x(s1), s1.zB) };
    mb.quad(a.R, a.BR, b.BR, b.R, cols.side, [1, 0, 0]);
    mb.quad(a.L, a.BL, b.BL, b.L, cols.side, [-1, 0, 0]);
    mb.quad(a.R, a.L, b.L, b.R, cols.le || cols.side, [0, 0, -1]);
    mb.quad(a.BR, a.BL, b.BL, b.BR, cols.te || cols.side, [0, 0, 1]);
    mb.quad(a.R, a.L, a.BL, a.BR, cols.c0 || cols.side, [0, s0.y > s1.y ? 1 : -1, 0]);
    mb.quad(b.R, b.L, b.BL, b.BR, cols.c1 || cols.side, [0, s0.y > s1.y ? -1 : 1, 0]);
  }
  AP.getMB = function () { return new MB(); };
  AP.MB = MB;

  function buildPlane() {
    const P = {};
    // Fuselage: lathe with ivory crown, amber cheatline and deep indigo belly
    const fu = new MB();
    fu.latheZ(0, 0.05, 0, [[-6.05, 0.04], [-5.7, 0.42], [-5.0, 0.84], [-4.1, 1.10], [-3.3, 1.14], [-2.8, 1.24], [-1.0, 1.30], [0.8, 1.30], [2.4, 1.16], [3.8, 0.86], [5.0, 0.56], [6.0, 0.28], [6.5, 0.05]], (a) => {
      const s = Math.sin(a);
      return s > 0.3 ? COL.IV : s > 0.02 ? COL.AMB : COL.IND;
    }, 14, 0.07);
    P.fuselage = fu.build();

    // Cockpit canopy + lit side windows & windshield, cabin windows, roof spine
    const cp = new MB();
    cp.box(0, 1.24, -2.7, 1.0, 0.46, 2.0, COL.GLASS, 0, COL.IV);
    cp.box(0.52, 1.28, -2.86, 0.07, 0.24, 1.25, COL.WIN);
    cp.box(-0.52, 1.28, -2.86, 0.07, 0.24, 1.25, COL.WIN);
    cp.box(0, 1.27, -3.72, 0.82, 0.23, 0.08, COL.WIN);
    cp.box(0, 1.5, -2.62, 0.86, 0.06, 1.9, COL.IV);
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 5; i++) {
      const z = -0.85 + i * 0.7, y = 0.4, r = 1.24;
      cp.box(s * r, y, z, 0.07, 0.19, 0.36, COL.CAB);
      // stacked mail sacks silhouetted against the warm cabin glass (proud of the window pane)
      const sx = s * (r + 0.05);
      cp.box(sx, y - 0.035, z - 0.065, 0.03, 0.105, 0.13, COL.SACK);
      cp.box(sx, y - 0.05, z + 0.075, 0.03, 0.08, 0.12, COL.SACK2);
      if (i % 2 === 0) cp.box(sx, y + 0.05, z + 0.03, 0.03, 0.05, 0.09, COL.SACK);
    }
    P.canopy = cp.build();

    // Wings: dihedral, tapered chord, dark de-ice leading edges, amber tips
    const wy = x => -0.18 + 0.1 * (x - 1.15), wt = x => 0.36 - 0.028 * (x - 1.15);
    const zle = x => -1.35 + 0.1074 * (x - 1.15), zc = x => 2.3 - 0.1745 * (x - 1.15), zte = x => zle(x) + zc(x), zhi = x => zte(x) - 42 / 100;
    const wSt = (s, xr) => ({ x: s * xr, y: wy(xr), zF: zle(xr), zB: zhi(xr), th: wt(xr) });
    const wc = { top: COL.IV, bot: COL.IND, le: COL.BOOT, te: COL.IVD, c0: COL.IVD, c1: COL.IVD };
    const wg = new MB(), xs = [1.12, 2.2, 3.6, 5.2, 6.8, 8.6];
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < xs.length - 1; i++) {
      const cl = Object.assign({}, wc); if (i === xs.length - 2) cl.c1 = COL.AMB;
      spanBox(wg, wSt(s, xs[i]), wSt(s, xs[i + 1]), cl);
    }
    P.wings = wg.build();

    // Panel seams, rivet rows and fuselage door lines: thin darker strips proud of the skin give the airframe
    // readable structure and scale at chase-camera distance without any textures.
    const dt = new MB();
    [2.2, 3.6, 5.2, 6.8].forEach(x => {
      const yTop = wy(x) + wt(x) / 2 + 0.014, zA = zle(x) + 0.04, zB = zhi(x) - 0.02;
      for (let s = -1; s <= 1; s += 2) {
        dt.box(s * x, yTop, (zA + zB) / 2, 0.055, 0.024, zB - zA, COL.SEAM, 0, COL.SEAM);
        // rivet rows flanking each seam
        for (let k = 0; k < 6; k++) {
          const z = zA + (zB - zA) * (0.08 + k * 0.165);
          dt.box(s * (x - 0.13), yTop - 0.002, z, 0.05, 0.024, 0.05, COL.RIVET, 0, COL.RIVET);
          dt.box(s * (x + 0.13), yTop - 0.002, z + 0.12, 0.05, 0.024, 0.05, COL.RIVET, 0, COL.RIVET);
        }
      }
    });
    // fuselage skin seams (vertical frame lines) and a cabin door outline on the left flank
    for (let s = -1; s <= 1; s += 2) {
      [-1.55, 0.05, 2.05].forEach(z => dt.box(s * 1.315, 0.62, z, 0.03, 1.05, 0.045, COL.SEAM));
      dt.box(s * 1.325, 0.05, -0.3, 0.03, 0.04, 3.6, COL.SEAM);
    }
    // cabin door outline on the left flank
    [-1.28, -0.36].forEach(z => dt.box(-1.328, 0.62, z, 0.03, 0.8, 0.04, COL.SEAM));
    [0.24, 1.0].forEach(y => dt.box(-1.328, y, -0.82, 0.03, 0.04, 0.92, COL.SEAM));
    P.detail = dt.build();

    // Flaps & ailerons as separate hinge-local meshes; flaps span 1.22..3.98, ailerons 4.0..8.6
    function surface(s, xa, xb, xm) {
      const mb = new MB(), rel = { x: s * xm, y: wy(xm), z: zhi(xm) };
      const st = xr => ({ x: s * (xr - xm), y: wy(xr) - wy(xm), zF: 0, zB: 0.42, th: wt(xr) * 0.44 });
      const c = { top: COL.IV, bot: COL.IND, le: COL.IVD, te: COL.AMB, c0: COL.IVD, c1: COL.IVD };
      spanBox(mb, st(xa), st((xa + xb) / 2), c); spanBox(mb, st((xa + xb) / 2), st(xb), c);
      return { mesh: mb.build(), hinge: { x: s * xm, y: wy(xm), z: zhi(xm) } };
    }
    const flR = surface(1, 1.22, 3.98, 2.6), flL = surface(-1, 1.22, 3.98, 2.6);
    const alR = surface(1, 4.0, 8.6, 6.3), alL = surface(-1, 4.0, 8.6, 6.3);
    P.flapR = flR.mesh; P.flapL = flL.mesh; P.aileronR = alR.mesh; P.aileronL = alL.mesh;

    // Tailplane + elevators
    const ty = x => 0.40 + 0.06 * x, tzle = x => 4.92 + 0.09 * x, tzc = x => 1.15 - 0.11 * x, tzhi = x => tzle(x) + tzc(x) - 36 / 100, tth = x => 0.16 - 0.025 * x;
    const tSt = (s, xr) => ({ x: s * xr, y: ty(xr), zF: tzle(xr), zB: tzhi(xr), th: tth(xr) });
    const tail = new MB();
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 2; i++) {
      const cl = { top: COL.IV, bot: COL.IND, le: COL.IVD, te: COL.IVD, c0: COL.IVD, c1: i ? COL.AMB : COL.IVD };
      spanBox(tail, tSt(s, i ? 1.5 : 0.25), tSt(s, i ? 2.7 : 1.5), cl);
    }
    P.tail = tail.build();
    function elevator(s) {
      const xm = 1.5, mb = new MB(), rel = { x: s * xm, y: ty(xm), z: tzhi(xm) };
      const st = xr => ({ x: s * (xr - xm), y: ty(xr) - ty(xm), zF: 0, zB: 0.36, th: tth(xr) * 0.48 });
      const c = { top: COL.IV, bot: COL.IND, le: COL.IVD, te: COL.AMB, c0: COL.IVD, c1: COL.IVD };
      spanBox(mb, st(0.3), st(1.5), c); spanBox(mb, st(1.5), st(2.7), c);
      return { mesh: mb.build(), hinge: { x: s * xm, y: ty(xm), z: tzhi(xm) } };
    }
    const er = elevator(1), el = elevator(-1);
    P.elevR = er.mesh; P.elevL = el.mesh;

    // Vertical fin (ivory base, amber band, teal crown) + rudder with matching bands
    const fzle = y => 4.70 + 0.218 * (y - 0.5), fzhi = () => 5.80, ft = y => 0.24 - 0.036 * (y - 0.5);
    const fSt = y => ({ y, zF: fzle(y), zB: fzhi(y), th: ft(y) });
    const fin = new MB();
    const bands = [[0.5, 1.45, COL.IV], [1.45, 1.75, COL.AMB], [1.75, 3.25, COL.TEA]];
    bands.forEach((b, i) => finBox(fin, fSt(b[0]), fSt(b[1]), { side: b[2], le: COL.BOOT, te: COL.IVD, c0: i === 0 ? COL.IND : COL.IVD, c1: i === 2 ? COL.TEA : COL.IVD }));
    P.fin = fin.build();
    const rud = new MB();
    [[0.64, 1.45, COL.IV], [1.45, 1.75, COL.AMB], [1.75, 3.25, COL.TEA]].forEach(b => {
      const st = yy => ({ y: yy - 1.9, zF: 0, zB: 0.42, th: Math.max(0.05, ft(yy) * 0.72) });
      finBox(rud, st(b[0]), st(b[1]), { side: b[2], le: COL.IVD, te: COL.IVD, c0: COL.IVD, c1: COL.IVD });
    });
    P.rudder = rud.build();

    // Engine nacelles (cowl ring amber, indigo belly, ivory crown)
    function nacelle(s) {
      const mb = new MB(), x = s * 2.75;
      mb.latheZ(x, 0.05, 0, [[-2.0, 0.38], [-1.75, 0.58], [-1.0, 0.64], [0.3, 0.64], [1.2, 0.52], [2.0, 0.30], [2.5, 0.06]], (a, t) => {
        if (t < 0.14) return COL.AMB;
        const sn = Math.sin(a);
        return sn < -0.15 && t > 0.12 ? COL.IND : COL.IV;
      }, 12, 0.05);
      return mb.build();
    }
    P.nacelleR = nacelle(1); P.nacelleL = nacelle(-1);

    // Propeller assembly (spinner + 3 blades) local to the prop hub, rotating about Z
    const pr = new MB();
    pr.latheZ(0, 0, 0, [[-0.46, 0.03], [-0.28, 0.2], [-0.04, 0.33], [0.06, 0.3]], () => COL.AMB, 10, 0.05);
    for (let b = 0; b < 3; b++) {
      const a = b * 2.0944 + 0.3, d = [Math.cos(a), Math.sin(a), 0], p = [-Math.sin(a), Math.cos(a), 0];
      const seg = (ra, rb, wa, wb, col) => {
        const V = (r, w, z) => [d[0] * r + p[0] * w, d[1] * r + p[1] * w, z];
        const F = [V(ra, wa, 0.05), V(rb, wb, 0.05), V(rb, -wb, 0.05), V(ra, -wa, 0.05)];
        const B = F.map(v => [v[0], v[1], -0.05]);
        pr.quad(F[0], F[1], F[2], F[3], col, [0, 0, 1]); pr.quad(B[0], B[1], B[2], B[3], col, [0, 0, -1]);
        pr.quad(F[0], F[1], B[1], B[0], col, p); pr.quad(F[3], F[2], B[2], B[3], col, [-p[0], -p[1], 0]);
        pr.quad(F[0], F[3], B[3], B[0], col, [-d[0], -d[1], 0]); pr.quad(F[1], F[2], B[2], B[1], col, d);
      };
      seg(0.2, 1.2, 0.13, 0.085, COL.DARK); seg(1.2, 1.44, 0.085, 0.06, COL.AMB);
    }
    P.prop = pr.build();

    // Landing gear (strut + fat low-pressure tyres)
    function gear(s) {
      const mb = new MB(), x = s * 2.75;
      mb.tube(x, -1.12, 0.18, 0.1, 0.085, 1.6, 'y', COL.METAL, 8, 0.05);
      mb.tube(x, -1.92, 0.18, 0.38, 0.38, 0.27, 'x', COL.RUB, 14, 0);
      mb.tube(x, -1.92, 0.18, 0.17, 0.17, 0.31, 'x', COL.METAL, 10, 0.05);
      mb.box(x, -1.52, 0.16, 0.2, 0.44, 0.5, COL.IV, 0);
      return mb.build();
    }
    P.gearR = gear(1); P.gearL = gear(-1);
    const tw = new MB();
    tw.tube(0, -0.42, 5.3, 0.06, 0.055, 0.62, 'y', COL.METAL, 7, 0.05);
    tw.tube(0, -0.84, 5.3, 0.2, 0.2, 0.17, 'x', COL.RUB, 10, 0);
    tw.box(0, -0.3, 5.26, 0.14, 0.1, 0.34, COL.IV);
    P.tailwheel = tw.build();

    // Hinges, props and light positions (plane-local coordinates)
    P.hinge = {
      flapL: flL.hinge, flapR: flR.hinge, aileronL: alL.hinge, aileronR: alR.hinge, elevL: el.hinge, elevR: er.hinge,
      rudder: { x: 0, y: 1.9, z: 5.80 }
    };
    P.props = [{ x: 2.75, y: 0.05, z: -2.05 }, { x: -2.75, y: 0.05, z: -2.05 }];
    P.lamps = [{ x: 1.0, y: -0.72, z: -3.35 }, { x: -1.0, y: -0.72, z: -3.35 }];
    P.nav = {
      tipL: [-8.62, 0.62, -0.05], tipR: [8.62, 0.62, -0.05], tail: [0, 0.5, 6.55], top: [0, 1.56, 0.75], belly: [0, -1.24, 0.6]
    };
    P.trailPts = [[-8.55, 0.62, 0.1], [8.55, 0.62, 0.1], [2.75, 0.1, 1.2], [-2.75, 0.1, 1.2]];
    return P;
  }

  // ---------------- Torus gate, additive beams & landing cone ----------------
  function makeTorus(R, r, segU, segV) {
    const pos = [], nrm = [], col = [];
    const pt = (u, v) => { const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v); return [((R + r * cv) * cu), (R + r * cv) * su, r * sv]; };
    const nr = (u, v) => { const cv = Math.cos(v), sv = Math.sin(v); return [cv * Math.cos(u), cv * Math.sin(u), sv]; };
    for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) {
      const u0 = i / segU * 6.283185, u1 = (i + 1) / segU * 6.283185, v0 = j / segV * 6.283185, v1 = (j + 1) / segV * 6.283185;
      const P00 = pt(u0, v0), P10 = pt(u1, v0), P01 = pt(u0, v1), P11 = pt(u1, v1);
      const N00 = nr(u0, v0), N10 = nr(u1, v0), N01 = nr(u0, v1), N11 = nr(u1, v1);
      const shade = (v) => { const s = 0.72 + 0.28 * Math.cos(v * 2 + 0.6); return [s, s, s, 1]; };
      const c0 = shade(v0), c1 = shade(v1);
      [[P00, P10, P11, N00, N10, N11, c1], [P00, P11, P01, N00, N11, N01, c0]].forEach(t => {
        [t[0], t[1], t[2]].forEach(p => pos.push(p[0], p[1], p[2]));
        [t[3], t[4], t[5]].forEach(n => nrm.push(n[0], n[1], n[2]));
        for (let k = 0; k < 3; k++) col.push(t[6][0], t[6][1], t[6][2], t[6][3]);
      });
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), count: pos.length / 3 };
  }
  // Additive cone/beam: extends along -Z from apex, radius grows to rEnd, alpha a0*(1-t)^power.
  function makeBeam(length, rEnd, segs, rings, col, a0, power, rApex) {
    const pos = [], colr = [], ra = rApex || 0.25;
    for (let k = 0; k < rings; k++) {
      const t0 = k / rings, t1 = (k + 1) / rings;
      const z0 = -length * t0, z1 = -length * t1, r0 = ra + (rEnd - ra) * t0, r1 = ra + (rEnd - ra) * t1;
      const A0 = a0 * Math.pow(1 - t0, power), A1 = a0 * Math.pow(1 - t1, power);
      for (let i = 0; i < segs; i++) {
        const u0 = i / segs * 6.283185, u1 = (i + 1) / segs * 6.283185;
        const q = (u, z, r) => [Math.cos(u) * r, Math.sin(u) * r, z];
        const P00 = q(u0, z0, r0), P10 = q(u1, z0, r0), P01 = q(u0, z1, r1), P11 = q(u1, z1, r1);
        [[P00, A0], [P10, A0], [P11, A1], [P00, A0], [P11, A1], [P01, A1]].forEach(v => { pos.push(v[0][0], v[0][1], v[0][2]); colr.push(col[0], col[1], col[2], v[1]); });
      }
    }
    return { pos: new Float32Array(pos), col: new Float32Array(colr), count: pos.length / 3 };
  }
  // Wind-turbine rotor: hub + three tapered blades in the local XY plane, turning about Z
  function makeRotor() {
    const mb = new MB();
    for (let b = 0; b < 3; b++) {
      const a = b * 2.0944, d = [Math.cos(a), Math.sin(a)], p = [-Math.sin(a), Math.cos(a)];
      [[1.1, 15.5, 0.75, 0.28, [0.78, 0.8, 0.84]], [15.5, 16.2, 0.28, 0.12, [0.95, 0.35, 0.2]]].forEach(seg => {
        const V = (r, w, z) => [d[0] * r + p[0] * w, d[1] * r + p[1] * w, z];
        const F = [V(seg[0], seg[2], 0.22), V(seg[1], seg[3], 0.22), V(seg[1], -seg[3], 0.22), V(seg[0], -seg[2], 0.22)];
        const B = F.map(v => [v[0], v[1], -0.22]);
        mb.quad(F[0], F[1], F[2], F[3], seg[4], [0, 0, 1]); mb.quad(B[0], B[1], B[2], B[3], seg[4], [0, 0, -1]);
        mb.quad(F[0], F[1], B[1], B[0], seg[4], [p[0], p[1], 0]); mb.quad(F[3], F[2], B[2], B[3], seg[4], [-p[0], -p[1], 0]);
        mb.quad(F[0], F[3], B[3], B[0], seg[4], [-d[0], -d[1], 0]); mb.quad(F[1], F[2], B[2], B[1], seg[4], [d[0], d[1], 0]);
      });
    }
    return mb.build();
  }

  // ---------------- Static world structures & lights ----------------
  function buildWorld() {
    const wb = new MB(), lights = [], beacons = [];
    const addLight = (x, y, z, size, col, a, blink, phase) => { const o = { x, y, z, size, r: col[0], g: col[1], b: col[2], a: a === undefined ? 1 : a, blink: blink || 0, phase: phase || 0 }; lights.push(o); return o; };
    const WARM = [[1.0, 0.62, 0.26], [1.0, 0.74, 0.38], [1.0, 0.86, 0.62], [1.0, 0.52, 0.2]];
    const local = (ap, u, v) => [ap.x + ap.dirx * u + ap.rx * v, ap.z + ap.dirz * u + ap.rz * v];

    D.AIRPORTS.forEach((ap, api) => {
      const y0 = ap.elev + 0.14, L = ap.len, W = ap.wid;
      // helper: flat quad given (u,v) corners at absolute offset y
      const fq = (u0, u1, v0, v1, off, col) => {
        const P = (u, v) => { const q = local(ap, u, v); return [q[0], ap.elev + off, q[1]]; };
        wb.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), col, [0, 1, 0]);
      };
      // cleared shoulder skirt + near-black asphalt so the strip contrasts hard against snow and pale rock
      fq(-L / 2 - 20, L / 2 + 20, -W / 2 - 9, W / 2 + 9, 0.1, [0.055, 0.065, 0.09, 0.08]);
      fq(-L / 2, L / 2, -W / 2, W / 2, 0.16, [0.03, 0.034, 0.05, 0.07]);
      // centreline dashes (wider, self-lit), edge lines
      for (let u = -L / 2 + 32; u < L / 2 - 30; u += 32) fq(u, u + 18, -0.62, 0.62, 0.2, [1.0, 1.0, 1.0, 0.86]);
      fq(-L / 2 + 5, L / 2 - 5, -W / 2 + 0.8, -W / 2 + 1.35, 0.2, [0.96, 0.97, 1.0, 0.74]);
      fq(-L / 2 + 5, L / 2 - 5, W / 2 - 1.35, W / 2 - 0.8, 0.2, [0.96, 0.97, 1.0, 0.74]);
      // threshold piano keys (8 bars per end, scaled to runway width), aiming blocks & touchdown-zone bars
      for (let end = -1; end <= 1; end += 2) for (let k = 0; k < 8; k++) {
        const v = (k < 4 ? -1 : 1) * (W * 0.07 + (k % 4) * W * 0.085);
        const u0 = end * (L / 2 - 2.0), u1 = end * (L / 2 - 21);
        fq(Math.min(u0, u1), Math.max(u0, u1), v - 0.76, v + 0.76, 0.2, [1.0, 1.0, 1.0, 0.94]);
      }
      for (let end = -1; end <= 1; end += 2) {
        for (let s = -1; s <= 1; s += 2) {
          const u0 = end * (L / 2 - 88), u1 = end * (L / 2 - 120);
          fq(Math.min(u0, u1), Math.max(u0, u1), s * W * 0.16 - 1.9, s * W * 0.16 + 1.9, 0.2, [1.0, 1.0, 1.0, 0.9]);
        }
        // touchdown-zone bar pairs at 60 m, 160 m and 260 m past each threshold (when the strip is long enough)
        for (let k = 0; k < 3; k++) {
          const dt = 60 + k * 100; if (dt > L / 2 - 34) break;
          for (let s = -1; s <= 1; s += 2) for (let b = 0; b < 2; b++) {
            const v = s * (W * 0.115 + b * W * 0.075), u = end * (L / 2 - dt);
            fq(u - 4.5, u + 4.5, v - 0.72, v + 0.72, 0.2, [1.0, 1.0, 1.0, 0.84]);
          }
        }
      }
      // runway edge lights in two clear amber-white rows (30 m spacing), threshold lights (green approach / red far end)
      for (let u = -L / 2; u <= L / 2 + 1; u += 30) for (let s = -1; s <= 1; s += 2) {
        const q = local(ap, u, s * (W / 2 + 2.2));
        const le = addLight(q[0], ap.elev + 0.95, q[1], 8.5, [1.0, 0.84, 0.56], 1.0, 0, 0);
        le.kind = 'edge'; le.u = u; le.apP = api; // tagged for the runway edge-light chase pulse
      }
      const nThr = Math.max(5, Math.round(W / 4.2));
      for (let k = 0; k < nThr; k++) {
        const v = -W / 2 + 1.2 + k * (W - 2.4) / (nThr - 1);
        const qa = local(ap, -L / 2 - 1.5, v), qb = local(ap, L / 2 + 1.5, v);
        addLight(qa[0], ap.elev + 0.9, qa[1], 8.5, [0.28, 1.0, 0.55], 1.0, 0, 0);
        addLight(qb[0], ap.elev + 0.9, qb[1], 8.5, [1.0, 0.24, 0.18], 1.0, 0, 0);
      }
      // rotating aerodrome beacon mast on the left side near midfield
      const bq = local(ap, -L * 0.08, -(W / 2 + 30));
      const bground = AP.Terrain.groundAt(bq[0], bq[1]);
      wb.tube(bq[0], bground + 8, bq[1], 0.35, 0.22, 16, 'y', [0.3, 0.33, 0.4], 6, 0.04);
      beacons.push({ x: bq[0], y: bground + 16.4, z: bq[1], phase: ap.x * 0.001 + ap.z * 0.002 });
      // hangar + apron office on the right near the approach threshold, warm lit windows facing runway and approach
      const hu = -L / 2 + 95;
      const hq = local(ap, hu, W / 2 + 60), rot = -U.rad(ap.hdg);
      const hy = AP.Terrain.groundAt(hq[0], hq[1]);
      wb.box(hq[0], hy + 4.2, hq[1], 28, 8.4, 17, [0.075, 0.085, 0.14], rot, [0.09, 0.11, 0.19]);
      const lw = r2(-14.08, 0, rot); // lit hangar door facing the runway side
      wb.box(hq[0] + lw[0], hy + 3.5, hq[1] + lw[1], 0.12, 5.2, 11, [1.0, 0.68, 0.32, 1.0], rot);
      const oq = local(ap, hu + 27, W / 2 + 58), oy = AP.Terrain.groundAt(oq[0], oq[1]);
      wb.box(oq[0], oy + 2.6, oq[1], 9, 5.2, 8, [0.07, 0.08, 0.13], rot, [0.1, 0.11, 0.18]);
      const ow = r2(-4.56, 0, rot);
      wb.box(oq[0] + ow[0], oy + 2.8, oq[1] + ow[1], 0.1, 1.3, 5.6, [1.0, 0.78, 0.42, 1.0], rot);
      // strip of warm office windows along the hangar front
      for (let k = 0; k < 6; k++) {
        const wp = r2(-14.1, -6.5 + k * 2.6, rot);
        wb.box(hq[0] + wp[0], hy + 5.9, hq[1] + wp[1], 0.12, 1.15, 1.5, [1.0, 0.74, 0.4, 1.0], rot);
      }
      // approach-facing hangar doors glow warm so the building reads clearly on a landing approach
      const hd = r2(0, -8.58, rot);
      wb.box(hq[0] + hd[0], hy + 3.5, hq[1] + hd[1], 15, 4.8, 0.12, [1.0, 0.7, 0.34, 1.0], rot);
      wb.box(hq[0] + hd[0], hy + 6.55, hq[1] + hd[1], 20, 0.55, 0.22, [0.2, 0.24, 0.36], rot);
      addLight(hq[0] + hd[0] * 1.7, hy + 5.0, hq[1] + hd[1] * 1.7, 20, [1.0, 0.72, 0.38], 0.5, 0, 0);
      // apron floodlight masts washing the hangar front in warm light
      [[-17, -24], [18, -26]].forEach(fl => {
        const fp = local(ap, hu + fl[0], W / 2 + 60 + fl[1]), fy = AP.Terrain.groundAt(fp[0], fp[1]);
        wb.tube(fp[0], fy + 4.5, fp[1], 0.16, 0.11, 9, 'y', [0.5, 0.54, 0.6], 6, 0.08);
        addLight(fp[0], fy + 9.3, fp[1], 13, [1.0, 0.84, 0.6], 0.95, 0, 0);
        lights.push({ x: fp[0], y: fy + 4.5, z: fp[1], size: 34, r: 1.0, g: 0.6, b: 0.3, a: 0.1, blink: 0, phase: 0 });
      });
      // lit orange windsock on the right of the approach threshold (breeze blowing toward the south-east)
      const wq = local(ap, -L / 2 + 34, W / 2 + 15), wy = AP.Terrain.groundAt(wq[0], wq[1]), rotS = -0.175;
      wb.tube(wq[0], wy + 3.6, wq[1], 0.16, 0.1, 7.2, 'y', [0.62, 0.66, 0.72], 6, 0.1);
      [[1.25, 6.75, 2.3, 1.0, 0.95, [1.0, 0.42, 0.1, 0.55]], [3.15, 6.5, 2.1, 0.82, 0.78, [0.95, 0.95, 0.92, 0.5]], [4.85, 6.2, 1.9, 0.64, 0.62, [1.0, 0.42, 0.1, 0.55]]].forEach(sg => {
        const sp2 = r2(sg[0], 0, rotS);
        wb.box(wq[0] + sp2[0], wy + sg[1], wq[1] + sp2[1], sg[2], sg[3], sg[4], sg[5], rotS);
      });
    });

    // ---- Towns: lit houses (boxes with glowing windows) + street & window light sprites ----
    D.TOWNS.forEach((t, ti) => {
      const rnd = U.rng(1000 + ti * 77);
      const nb = Math.max(4, Math.min(11, Math.round(t.n / 9) + 2));
      for (let b = 0; b < nb; b++) {
        const a = rnd() * 6.283, rr = Math.pow(rnd(), 0.7) * t.r * 0.55;
        const x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr, gh = AP.Terrain.groundAt(x, z);
        if (gh < 2.2) continue;
        const sx = 5 + rnd() * 6, sz = 5 + rnd() * 6, sy = 3.8 + rnd() * 4.8, rot = rnd() * 1.5;
        const lit = rnd() < 0.78;
        wb.box(x, gh + sy / 2, z, sx, sy, sz, [0.055, 0.068, 0.115], rot, lit ? [0.16, 0.13, 0.15] : [0.08, 0.09, 0.14]);
        if (lit) {
          const w = r2(sx / 2 + 0.07, 0, rot);
          wb.box(x + w[0], gh + sy * 0.42, z + w[1], 0.1, sy * 0.34, sz * 0.6, [1.0, 0.66, 0.32, 1.0], rot);
        }
      }
      for (let i = 0; i < t.n; i++) {
        let lx, lz;
        if (i % 2 === 0) { // street along a diagonal with a few lanes
          const lane = (i % 6) - 2.5, tt = (rnd() * 2 - 1) * t.r * 1.08, a = 0.6;
          const q = r2(lane * t.r * 0.3, tt, a); lx = t.x + q[0]; lz = t.z + q[1];
        } else { const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * t.r; lx = t.x + Math.cos(a) * rr; lz = t.z + Math.sin(a) * rr; }
        const gh = AP.Terrain.groundAt(lx, lz);
        if (gh < 1.6) { lx = t.x + (lx - t.x) * 0.4; lz = t.z + (lz - t.z) * 0.4; }
        const ly = AP.Terrain.groundAt(lx, lz) + 4 + rnd() * 11;
        const col = WARM[Math.floor(rnd() * (rnd() < 0.7 ? 2 : 4))];
        addLight(lx, ly, lz, 6.0 + rnd() * 5.0, col, 0.82 + rnd() * 0.18, 0, 0).kind = 'town'; // tagged for the warm town window-glow halo
      }
      const c = [t.x, AP.Terrain.groundAt(t.x, t.z) + 18, t.z];
      lights.push({ x: c[0], y: c[1], z: c[2], size: t.r * 3.0, r: 1.0, g: 0.5, b: 0.2, a: 0.085 * (t.glow || 0.5), blink: 0, phase: 0 });
    });

    // ---- Harbours: moored boat lamps on open water that still lies within ~150 m of shore ----
    D.HARBORS.forEach((hb, hi) => {
      const rnd = U.rng(5100 + hi * 131); let placed = 0;
      for (let i = 0; i < hb.n * 4 && placed < hb.n; i++) {
        const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * hb.r, x = hb.x + Math.cos(a) * rr, z = hb.z + Math.sin(a) * rr;
        if (AP.Terrain.groundAt(x, z) > 0.3) continue;
        let nearLand = false;
        for (let k = 0; k < 8 && !nearLand; k++) { const b = k * 0.785; if (AP.Terrain.groundAt(x + Math.cos(b) * 150, z + Math.sin(b) * 150) > 0.8) nearLand = true; }
        if (!nearLand) continue;
        const cool = rnd() < 0.34, col = cool ? [0.72, 0.9, 1.0] : (rnd() < 0.45 ? [1.0, 0.82, 0.48] : [1.0, 0.62, 0.26]);
        addLight(x, 2.6, z, 4.6 + rnd() * 3.2, col, 0.86 + rnd() * 0.14, 0, 0);
        placed++;
      }
    });

    // ---- Pine clusters: dark conifer cones break up the snowfields on the lower slopes ----
    {
      const tr = U.rng(20261220), treeCol = [0.022, 0.056, 0.06], treeCol2 = [0.035, 0.075, 0.075];
      const nearStrip = (x, z) => {
        for (let i = 0; i < D.AIRPORTS.length; i++) {
          const a = D.AIRPORTS[i], dx = x - a.x, dz = z - a.z, u = dx * a.dirx + dz * a.dirz, v = dx * a.rx + dz * a.rz;
          if (Math.abs(u) < a.len * 0.5 + 190 && Math.abs(v) < 95) return true;
        }
        return false;
      };
      const plant = (cx, cz, spread, count) => {
        for (let k = 0; k < count; k++) {
          const x = cx + (tr() - 0.5) * spread * 2, z = cz + (tr() - 0.5) * spread * 2, h = AP.Terrain.heightAt(x, z);
          if (h < 7 || h > 105 || nearStrip(x, z)) continue;
          const a2 = tr() * 6.283, off = 26 + tr() * 60;
          if (Math.abs(AP.Terrain.heightAt(x + Math.cos(a2) * off, z + Math.sin(a2) * off) - h) > 30) continue; // skip cliff edges
          const th = 6.5 + tr() * 6.5;
          wb.tube(x, h + th * 0.5 + 0.4, z, th * 0.27, 0.12, th, 'y', tr() < 0.4 ? treeCol2 : treeCol, 5, 0.05);
        }
      };
      // hand-placed clusters on the islands in the flight and landing views, then a seeded coastal scatter
      [[2000, -2230, 70, 9], [2170, -2110, 75, 9], [2290, -2020, 60, 7], [2860, -2250, 80, 10], [2990, -2260, 70, 8], [2820, -1860, 58, 6],
       [2075, 435, 60, 8], [2235, 395, 55, 8], [2010, 290, 50, 6], [2350, 230, 55, 7], [1760, 830, 55, 6], [1875, 985, 55, 7], [1730, 950, 50, 6],
       [770, 3655, 85, 9], [1090, 3620, 80, 8], [540, 3730, 70, 7], [1330, 3860, 70, 7]].forEach(c => plant(c[0], c[1], c[2], c[3]));
      for (let c = 0; c < 70; c++) {
        const x = (tr() * 2 - 1) * 6200, z = (tr() * 2 - 1) * 6200, h = AP.Terrain.heightAt(x, z);
        if (h < 8 || h > 100 || nearStrip(x, z)) continue;
        let townNear = false;
        for (let i = 0; i < D.TOWNS.length && !townNear; i++) if (Math.hypot(x - D.TOWNS[i].x, z - D.TOWNS[i].z) < D.TOWNS[i].r * 0.7) townNear = true;
        if (!townNear) plant(x, z, 55, 4 + Math.floor(tr() * 3));
      }
    }

    // ---- Lighthouses: banded towers, lantern rooms, gallery, roof ----
    D.LIGHTHOUSES.forEach(l => {
      const x = l.x, y = l.y, z = l.z, IVORY = [0.86, 0.84, 0.78], RED = [0.72, 0.2, 0.16], DARK = [0.07, 0.09, 0.16];
      wb.tube(x, y + 3.5, z, 4.1, 3.7, 7, 'y', [0.14, 0.15, 0.2], 12, 0.05);
      wb.tube(x, y + 12, z, 3.3, 3.05, 10, 'y', IVORY, 12, 0.04);
      wb.tube(x, y + 19.5, z, 3.05, 2.85, 5, 'y', RED, 12, 0.08);
      wb.tube(x, y + 25.5, z, 2.85, 2.35, 7.5, 'y', IVORY, 12, 0.04);
      wb.tube(x, y + 30.2, z, 3.0, 3.0, 1.6, 'y', DARK, 12, 0.06);       // gallery deck
      wb.tube(x, y + 33.2, z, 2.1, 2.1, 3.9, 'y', [1.0, 0.86, 0.55, 1.0], 10, 1.0); // glowing lantern room
      wb.tube(x, y + 34.2, z, 2.3, 2.5, 0.5, 'y', DARK, 12, 0.06);
      wb.tube(x, y + 37.2, z, 2.5, 0.12, 5.6, 'y', [0.05, 0.2, 0.26], 12, 0.08); // teal dome roof
      wb.tube(x, y + 40.4, z, 0.1, 0.05, 1.4, 'y', DARK, 6, 0.1);
      l.lanternY = y + 33.2;
      lights.push({ x, y: l.lanternY, z, size: 64, r: 1.0, g: 0.84, b: 0.55, a: 0.8, blink: 0, phase: 0 });
    });

    // ---- Wind turbines: tapered tower + nacelle; rotors are dynamic (World.rotor) ----
    D.TURBINES.forEach((t, i) => {
      wb.tube(t.x, t.y + 22, t.z, 1.3, 0.75, 44, 'y', [0.6, 0.64, 0.72], 10, 0.06);
      const top = t.y + 44.2;
      wb.box(t.x, top, t.z, 1.7, 1.5, 4.2, [0.58, 0.62, 0.7], 0.6);
      t.hub = { x: t.x, y: top, z: t.z };
      lights.push({ x: t.x, y: top + 1.6, z: t.z, size: 7, r: 1.0, g: 0.2, b: 0.12, a: 1, blink: 2, phase: i * 1.7 });
    });

    // ---- Radio masts: three tapering legs, cross braces, red obstruction beacons ----
    D.MASTS.forEach((m, mi) => {
      const col = [0.5, 0.22, 0.16];
      for (let k = 0; k < 3; k++) {
        const a = k * 2.0944 + 0.4, bx = Math.cos(a), bz = Math.sin(a);
        const p0 = [m.x + bx * 2.0, m.y, m.z + bz * 2.0], p1 = [m.x + bx * 0.25, m.y + m.h, m.z + bz * 0.25];
        const mid = U.vscale(U.vadd(p0, p1), 0.5);
        // draw slant leg as a chain of small boxes
        for (let seg = 0; seg < 4; seg++) {
          const t0 = seg / 4, t1 = (seg + 1) / 4;
          const q0 = [U.lerp(p0[0], p1[0], t0), U.lerp(p0[1], p1[1], t0), U.lerp(p0[2], p1[2], t0)];
          const q1 = [U.lerp(p0[0], p1[0], t1), U.lerp(p0[1], p1[1], t1), U.lerp(p0[2], p1[2], t1)];
          wb.box((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, (q0[2] + q1[2]) / 2, 0.3, m.h / 4 + 0.2, 0.3, col, 0);
        }
      }
      for (let h = 0.25; h < 1.0; h += 0.25) {
        const r = 2.0 - 1.75 * h, y = m.y + m.h * h;
        wb.box(m.x, y, m.z, r * 2, 0.22, 0.22, col, 0.5); wb.box(m.x, y, m.z, r * 2, 0.22, 0.22, col, -0.6);
      }
      addLight(m.x, m.y + m.h + 0.6, m.z, 9, [1.0, 0.2, 0.12], 1, 2, mi * 0.9);
      addLight(m.x, m.y + m.h * 0.55, m.z, 6, [1.0, 0.2, 0.12], 1, 2, mi * 0.9 + 0.8);
    });

    // ---- Harbour industry: lit warehouses and gantry cranes silhouetted on the quays of four harbours ----
    {
      const hr = U.rng(77123);
      [0, 1, 2, 4].forEach((hi, pi) => {
        const hb = D.HARBORS[hi]; if (!hb) return;
        let plot = null;
        for (let tries = 0; tries < 70 && !plot; tries++) {
          const a = hr() * 6.2832, rr = hb.r * (1.0 + hr() * 0.8), x = hb.x + Math.cos(a) * rr, z = hb.z + Math.sin(a) * rr;
          const gh = AP.Terrain.groundAt(x, z); if (gh < 2.2 || gh > 26) continue;
          const g2 = AP.Terrain.groundAt(x + 9, z + 9); if (Math.abs(g2 - gh) > 2.6) continue;
          plot = { x, z, gh };
        }
        if (!plot) return;
        const x = plot.x, z = plot.z, dx = hb.x - x, dz = hb.z - z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
        const rot = Math.atan2(-fz, fx); // local +x points at the water
        // two sheds with warm harbour-side window strips
        [[0, 0, 11, 7.4, 20, 15], [-fz * 19, fx * 19, 8.5, 5.6, 13, 9.5]].forEach((sd, wi) => {
          const sx = x + sd[0], sz = z + sd[1], gh = AP.Terrain.groundAt(sx, sz);
          wb.box(sx, gh + sd[3] / 2, sz, sd[2], sd[3], sd[4], [0.055, 0.068, 0.12], rot, [0.09, 0.11, 0.19]);
          const wx2 = sx + fx * (sd[2] / 2 + 0.1), wz2 = sz + fz * (sd[2] / 2 + 0.1);
          wb.box(wx2, gh + sd[3] * 0.56, wz2, 0.14, 1.35, sd[5], [1.0, 0.68, 0.34, 1.0], rot);
          addLight(sx + fx * (sd[2] * 0.5 + 2.5), gh + sd[3] * 0.8, sz + fz * (sd[2] * 0.5 + 2.5), wi ? 9 : 13, [1.0, 0.72, 0.4], 0.5, 0, 0);
        });
        // gantry crane beside the sheds: twin legs, long boom over the water, hoist cable + hook block, red beacon
        const cx = x - fz * 13 - fx * 4, cz = z + fx * 13 - fz * 4, cg = Math.max(0.4, AP.Terrain.groundAt(cx, cz));
        wb.tube(cx, cg + 14, cz, 1.05, 0.62, 28, 'y', [0.09, 0.11, 0.18], 8, 0.08);
        wb.tube(cx + fx * 2.4, cg + 14, cz + fz * 2.4, 0.85, 0.5, 28, 'y', [0.08, 0.10, 0.16], 8, 0.08);
        wb.box(cx + fx * 10, cg + 27.2, cz + fz * 10, 27, 1.15, 1.5, [0.11, 0.13, 0.21], rot, [0.17, 0.19, 0.28]);
        wb.box(cx - fx * 3.6, cg + 27.4, cz - fz * 3.6, 5.2, 1.9, 2.3, [0.07, 0.09, 0.15], rot);
        const hx2 = cx + fx * 19.5, hz2 = cz + fz * 19.5;
        wb.box(hx2, cg + 19, hz2, 0.2, 15.5, 0.2, [0.3, 0.33, 0.42], 0);
        wb.box(hx2, cg + 10.6, hz2, 1.7, 1.4, 1.7, [0.62, 0.34, 0.12], rot);
        addLight(cx + fx * 16, cg + 26.5, cz + fz * 16, 9, [1.0, 0.86, 0.62], 0.95, 0, 0);
        addLight(cx, cg + 28.9, cz, 7, [1.0, 0.2, 0.12], 1, 2, pi * 1.3);
      });
    }

    // ---- Frozen ponds: pale sky-reflecting ice sheets on the flatter lowlands ----
    [[4300, 1050, 36, 22, 0.4], [-2400, 3300, 42, 26, -0.3], [760, 3550, 30, 19, 0.9]].forEach(pd => {
      const cx = pd[0], cz = pd[1], rx = pd[2], rz = pd[3], rot = pd[4], N = 14, cy = AP.Terrain.groundAt(cx, cz), rim = [];
      for (let k = 0; k < N; k++) {
        const a = k / N * 6.2832, rr = 0.84 + 0.16 * Math.sin(a * 3 + rot * 5), lx = Math.cos(a) * rx * rr, lz = Math.sin(a) * rz * rr;
        const px = cx + lx * Math.cos(rot) - lz * Math.sin(rot), pz = cz + lx * Math.sin(rot) + lz * Math.cos(rot);
        rim.push([px, AP.Terrain.groundAt(px, pz) + 0.17, pz]);
      }
      const cen = [cx, cy + 0.2, cz];
      for (let k = 0; k < N; k++) wb.tri(cen, rim[k], rim[(k + 1) % N], [0.36, 0.62, 0.86, 0.24], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      lights.push({ x: cx, y: cy + 0.9, z: cz, size: 30, r: 0.42, g: 0.68, b: 0.92, a: 0.09, blink: 0, phase: 0 });
    });

    return { staticMesh: wb.build(), lights, beacons };
  }

  // ---------------- Public World assembly ----------------
  AP.World = {
    build() {
      const W = AP.World;
      W.plane = buildPlane();
      const w = buildWorld();
      W.staticMesh = w.staticMesh; W.lights = w.lights; W.beacons = w.beacons;
      W.ringTeal = makeTorus(40, 4.0, 48, 10);       // thick fly-through gate torus
      W.ringAmber = makeTorus(40, 2.4, 36, 8);
      W.ringR = 40;
      // soft warm lighthouse sweep: narrow enough to stay below the eye line on approach, fast-fading so it never saturates
      W.beam = makeBeam(760, 28, 14, 6, [1.0, 0.84, 0.58], 0.55, 1.45, 0.45);
      // tall cool searchlight shaft swept skyward from the lighthouses (additive, slow elevation wobble)
      W.searchBeam = makeBeam(1500, 52, 16, 9, [0.66, 0.84, 1.0], 0.34, 1.15, 0.5);
      W.landingCone = makeBeam(125, 13, 12, 5, [1.0, 0.93, 0.76], 0.085, 1.7, 0.15);
      W.rotor = makeRotor();
      W.dropRing = makeTorus(1, 0.035, 40, 5);
      return W;
    }
  };
})(window.AP);
