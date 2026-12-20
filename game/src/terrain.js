// AURORA POST — terrain.js
// Procedural heightfield: island lobes + fbm ridges, flattened airstrip pads, ground queries,
// vertex-coloured terrain mesh (pine slopes, rock, snow, warm town glow) and the cached minimap.
// Exports: AP.Terrain — init(), baseHeight(x,z), heightAt(x,z), groundAt(x,z), runwayAt(x,z),
// buildMesh(), buildMap(), mapCanvas, mesh.
'use strict';
(function (AP) {
  const U = AP.U, D = AP.DATA;
  const T = { grid: 200, mesh: null };
  const PAD_BLEND = 150;   // metres over which terrain eases into a runway pad
  const PAD_HALF_W = 46;   // half-width of the flattened pad (runway width + shoulders)

  // Base island height before runway flattening. Returns below zero offshore.
  T.baseHeight = function (x, z) {
    let h = 0;
    const L = D.LOBES;
    for (let i = 0; i < L.length; i++) {
      const l = L[i], dx = x - l[0], dz = z - l[1];
      const d2 = dx * dx + dz * dz, r2 = l[2] * l[2];
      if (d2 >= r2) continue;
      const a = 1 - d2 / r2;
      const c = l[3] * a * a;               // smooth dome per lobe
      h = c > h ? c + 0.26 * h : h + 0.26 * c; // soft union carves saddles between lobes
    }
    if (h <= 0) return -2.5;
    // Large-scale ridge noise + fine crags
    const n1 = U.fbm(x * 0.0014 + 11.3, z * 0.0014 - 7.1, 3);
    const n2 = U.fbm(x * 0.0065 - 2.2, z * 0.0065 + 5.4, 2);
    h *= 0.72 + 0.5 * n1;
    h += (n2 - 0.5) * 14 * U.sat(h / 120);
    return h - 2.5;
  };

  // Flatten terrain inside airstrip pads so runways sit on level shelves.
  T.heightAt = function (x, z) {
    let h = T.baseHeight(x, z);
    const A = D.AIRPORTS;
    for (let i = 0; i < A.length; i++) {
      const ap = A[i];
      const dx = x - ap.x, dz = z - ap.z;
      const u = dx * ap.dirx + dz * ap.dirz, v = dx * ap.rx + dz * ap.rz;
      const du = Math.abs(u) - ap.len * 0.5, dv = Math.abs(v) - PAD_HALF_W;
      if (du < PAD_BLEND && dv < PAD_BLEND) {
        const qx = du > 0 ? du : 0, qz = dv > 0 ? dv : 0;
        const d = Math.hypot(qx, qz);
        const w = 1 - U.smooth(0, PAD_BLEND, d);
        h = h + (ap.elev - h) * w;
      }
      // approach / departure clear corridor: cut (never fill) hills along the extended centreline
      if (h > ap.elev) {
        const cu = Math.abs(u) - ap.len * 0.5 - 340, cv = Math.abs(v) - 54;
        if (cu < 140 && cv < 140) {
          const cd = Math.hypot(cu > 0 ? cu : 0, cv > 0 ? cv : 0);
          h += (Math.min(h, ap.elev - 1) - h) * (1 - U.smooth(0, 140, cd));
        }
      }
    }
    const IS = D.ICE_STRIPS || [];
    for (let i = 0; i < IS.length; i++) {
      const ap = IS[i];
      const dx = x - ap.x, dz = z - ap.z;
      const u = dx * ap.dirx + dz * ap.dirz, v = dx * ap.rx + dz * ap.rz;
      const du = Math.abs(u) - ap.len * 0.5, dv = Math.abs(v) - PAD_HALF_W;
      if (du < PAD_BLEND && dv < PAD_BLEND) {
        const d = Math.hypot(du > 0 ? du : 0, dv > 0 ? dv : 0);
        h = h + (ap.elev - h) * (1 - U.smooth(0, PAD_BLEND, d));
      }
      if (h > ap.elev) {
        const cu = Math.abs(u) - ap.len * 0.5 - 300, cv = Math.abs(v) - 54;
        if (cu < 130 && cv < 130) {
          const cd = Math.hypot(cu > 0 ? cu : 0, cv > 0 ? cv : 0);
          h += (Math.min(h, ap.elev - 1) - h) * (1 - U.smooth(0, 130, cd));
        }
      }
    }
    return h;
  };
  T.groundAt = function (x, z) { const h = T.heightAt(x, z); return h > 0 ? h : 0; }
  T.rawGround = function (x, z) { const h = T.baseHeight(x, z); return h > 0 ? h : 0; };

  // Which runway (if any) covers this point? Returns {ap, u, v} with u along the runway, v across (+ = right of landing dir).
  T.runwayAt = function (x, z) {
    const A = D.AIRPORTS;
    for (let i = 0; i < A.length; i++) {
      const ap = A[i];
      const dx = x - ap.x, dz = z - ap.z;
      const u = dx * ap.dirx + dz * ap.dirz, v = dx * ap.rx + dz * ap.rz;
      if (Math.abs(u) <= ap.len * 0.5 + 14 && Math.abs(v) <= ap.wid * 0.5 + 6) return { ap, u, v };
    }
    const IS = D.ICE_STRIPS || [];
    for (let i = 0; i < IS.length; i++) {
      const ap = IS[i];
      const dx = x - ap.x, dz = z - ap.z;
      const u = dx * ap.dirx + dz * ap.dirz, v = dx * ap.rx + dz * ap.rz;
      if (Math.abs(u) <= ap.len * 0.5 + 12 && Math.abs(v) <= ap.wid * 0.5 + 6) return { ap, u, v, ice: true };
    }
    return null;
  };

  // Compute airport elevations and derived geometry, lighthouse/turbine/mast ground heights.
  T.init = function () {
    const A = D.AIRPORTS;
    for (let i = 0; i < A.length; i++) {
      const ap = A[i];
      ap.dirx = Math.sin(U.rad(ap.hdg)); ap.dirz = -Math.cos(U.rad(ap.hdg));
      ap.rx = Math.cos(U.rad(ap.hdg)); ap.rz = Math.sin(U.rad(ap.hdg));
      ap.elev = Math.max(9, T.baseHeight(ap.x, ap.z));
      ap.thrX = ap.x - ap.dirx * ap.len * 0.5;
      ap.thrZ = ap.z - ap.dirz * ap.len * 0.5;
      ap.papiX = ap.thrX + ap.dirx * 118 - ap.rx * 31;
      ap.papiZ = ap.thrZ + ap.dirz * 118 - ap.rz * 31;
      ap.papiY = ap.elev + 1.2;
      const n = Math.round(U.wrap360(ap.hdg) / 10);
      ap.rwyNum = String(n === 0 ? 36 : n).padStart(2, '0');
    }
    const IS = D.ICE_STRIPS || [];
    for (let i = 0; i < IS.length; i++) {
      const ap = IS[i];
      ap.dirx = Math.sin(U.rad(ap.hdg)); ap.dirz = -Math.cos(U.rad(ap.hdg));
      ap.rx = Math.cos(U.rad(ap.hdg)); ap.rz = Math.sin(U.rad(ap.hdg));
      ap.elev = Math.max(7, T.baseHeight(ap.x, ap.z));
      ap.thrX = ap.x - ap.dirx * ap.len * 0.5; ap.thrZ = ap.z - ap.dirz * ap.len * 0.5;
      ap.papiX = ap.thrX + ap.dirx * 100 - ap.rx * 26; ap.papiZ = ap.thrZ + ap.dirz * 100 - ap.rz * 26; ap.papiY = ap.elev + 1.2;
      ap.rwyNum = 'ICE';
    }
    (D.THERMALS || []).forEach(th => { th.gy = T.groundAt(th.x, th.z); });
    D.LIGHTHOUSES.forEach(l => { l.y = Math.max(5, T.heightAt(l.x, l.z)); });
    D.TURBINES.forEach(t => { t.y = Math.max(4, T.heightAt(t.x, t.z)); });
    D.MASTS.forEach(m => { m.y = Math.max(3, T.heightAt(m.x, m.z)); });
  };

  // Vertex colour for terrain: coastal rock → dark pine → heather rock → moonlit snow, warmed near towns.
  T._color = function (h, x, z) {
    if (h < 0.5) return [0.045, 0.075, 0.115];
    const n = U.fbm(x * 0.006 + 3.1, z * 0.006 - 1.7, 2);
    const n2 = U.noise2(x * 0.02 - 9, z * 0.02 + 4);
    // lowland pines with mossier clearings: deep blue-green so they read against both sea and snow
    let r = U.lerp(0.06, 0.11, n), g = U.lerp(0.125, 0.175, n), b = U.lerp(0.14, 0.13, n2);
    // shore rock band
    const shore = 1 - U.smooth(1.5, 9, h + n * 4);
    r = U.lerp(r, 0.28, shore); g = U.lerp(g, 0.29, shore); b = U.lerp(b, 0.35, shore);
    // rocky high ground
    const rock = U.smooth(36 + n * 30, 100 + n * 34, h);
    r = U.lerp(r, 0.25 + 0.05 * n2, rock); g = U.lerp(g, 0.255 + 0.05 * n2, rock); b = U.lerp(b, 0.33 + 0.05 * n2, rock);
    // snow-dusted ridges: lower snowline so island crowns show a clear pale cap above the pine slopes
    const snow = U.smooth(22 + n * 26, 52 + n * 30, h + (n2 - 0.5) * 18);
    r = U.lerp(r, 0.60, snow); g = U.lerp(g, 0.70, snow); b = U.lerp(b, 0.88, snow);
    // wind-scoured rock patches and ripple shading keep snowfields from reading as flat white at close range
    const patch = U.smooth(0.52, 0.72, U.fbm(x * 0.013 + 7.3, z * 0.013 - 2.9, 2)) * U.smooth(0.25, 0.7, snow) * 0.5;
    r = U.lerp(r, 0.24 + 0.05 * n2, patch); g = U.lerp(g, 0.27 + 0.05 * n2, patch); b = U.lerp(b, 0.37 + 0.05 * n2, patch);
    const rip = (n - 0.5) * 0.1 + (n2 - 0.5) * 0.05;
    r = U.clamp(r + rip * 0.6, 0, 1); g = U.clamp(g + rip * 0.6, 0, 1); b = U.clamp(b + rip * 0.7, 0, 1);
    // warm glow spilling onto the ground around towns
    for (let i = 0; i < D.TOWNS.length; i++) {
      const t = D.TOWNS[i], d = Math.hypot(x - t.x, z - t.z);
      if (d < t.r * 1.5) {
        const w = (1 - d / (t.r * 1.5)); const k = w * w * 0.34 * (t.glow || 0.5);
        r += 0.55 * k; g += 0.30 * k; b += 0.10 * k;
      }
    }
    return [r, g, b];
  };

  // Build the static terrain mesh (positions, normals, colours, indices) for the renderer.
  T.buildMesh = function () {
    const N = T.grid, half = D.MAP_HALF, step = (half * 2) / N, W = N + 1;
    const count = W * W;
    const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), col = new Float32Array(count * 4);
    const hs = new Float32Array(count);
    for (let j = 0; j < W; j++) {
      const z = -half + j * step;
      for (let i = 0; i < W; i++) {
        const x = -half + i * step;
        hs[j * W + i] = T.heightAt(x, z);
      }
    }
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i, h = hs[k];
        const hl = hs[j * W + Math.max(0, i - 1)], hr = hs[j * W + Math.min(N, i + 1)];
        const hu = hs[Math.max(0, j - 1) * W + i], hd = hs[Math.min(N, j + 1) * W + i];
        const nx = hl - hr, nz = hu - hd, ny = 2 * step;
        const il = 1 / Math.hypot(nx, ny, nz);
        pos[k * 3] = -half + i * step; pos[k * 3 + 1] = h; pos[k * 3 + 2] = -half + j * step;
        nrm[k * 3] = nx * il; nrm[k * 3 + 1] = ny * il; nrm[k * 3 + 2] = nz * il;
        const c = T._color(h, pos[k * 3], pos[k * 3 + 2]);
        col[k * 4] = c[0]; col[k * 4 + 1] = c[1]; col[k * 4 + 2] = c[2]; col[k * 4 + 3] = 0;
      }
    }
    const idx = new Uint16Array(N * N * 6);
    let p = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
    T.mesh = { pos, nrm, col, idx, count: count, triCount: idx.length };
    return T.mesh;
  };

  // Pre-render a top-down chart of the archipelago for the HUD minimap and debrief route map.
  T.buildMap = function () {
    const S = 384, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d'), img = ctx.createImageData(S, S), half = D.MAP_HALF;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = -half + (i + 0.5) / S * half * 2, z = -half + (j + 0.5) / S * half * 2;
      const h = T.heightAt(x, z);
      const o = (j * S + i) * 4;
      let r, g, b;
      if (h < 0) {
        const d = Math.min(1, -h / 12);
        r = 9 + 6 * (1 - d); g = 20 + 14 * (1 - d); b = 48 + 22 * (1 - d);
        // shallow shelf halo
        if (h > -6) { r = 20; g = 58; b = 82; }
      } else {
        const snow = U.smooth(130, 185, h);
        const rock = U.smooth(60, 140, h);
        r = U.lerp(20, 52, rock); g = U.lerp(58, 62, rock); b = U.lerp(62, 92, rock);
        r = U.lerp(r, 150, snow); g = U.lerp(g, 182, snow); b = U.lerp(b, 220, snow);
        if (h < 4) { r = 26; g = 46; b = 66; }
      }
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    T.mapCanvas = c;
    return c;
  };

  AP.Terrain = T;
})(window.AP);
