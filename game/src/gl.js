// AURORA POST — gl.js
// Thin WebGL 1 helpers: shader programs with reflected uniforms, static buffers, procedural textures.
// Exports: AP.GL — init(canvas), program(name, vsSrc, fsSrc, attribs), buffer(gl, data, usage),
// texture(gl, size, drawFn), makeSprites(gl) -> { glow, cloud, disc, streak } textures.
'use strict';
(function (AP) {
  const G = {};

  G.init = function (canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL is not available in this browser.');
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    return gl;
  };

  // Compile + link a program, binding attrib names to fixed slots 0..n-1.
  G.program = function (gl, name, vsSrc, fsSrc, attribs) {
    function sh(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        console.error('Shader compile failed [' + name + ']: ' + log);
        throw new Error('Shader compile failed [' + name + ']: ' + log);
      }
      return s;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fsSrc));
    for (let i = 0; i < attribs.length; i++) gl.bindAttribLocation(prog, i, attribs[i]);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error('Program link failed [' + name + ']: ' + log);
    }
    const p = { prog, u: {}, a: {} };
    const nu = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) {
      const info = gl.getActiveUniform(prog, i);
      const nm = info.name.replace(/\[0\]$/, '');
      p.u[nm] = gl.getUniformLocation(prog, info.name);
    }
    for (let i = 0; i < attribs.length; i++) p.a[attribs[i]] = gl.getAttribLocation(prog, attribs[i]);
    return p;
  };

  // Create a static ARRAY_BUFFER from a typed array.
  G.buffer = function (gl, data, usage) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    return b;
  };

  // Build a power-of-two RGBA texture from a 2D canvas drawing callback.
  G.texture = function (gl, size, drawFn) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };

  // Procedural sprite textures (white on transparent so vertex color tints them).
  G.makeSprites = function (gl) {
    const tex = {};
    // Soft radial glow with a hot core.
    tex.glow = G.texture(gl, 64, (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.32, 'rgba(255,255,255,0.42)'); g.addColorStop(0.62, 'rgba(255,255,255,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, s, s);
    });
    // Puffy cloud: many soft overlapping lobes clipped to a fading disc.
    tex.cloud = G.texture(gl, 128, (c, s) => {
      const rnd = AP.U.rng(1337);
      c.clearRect(0, 0, s, s);
      for (let i = 0; i < 22; i++) {
        const a = rnd() * Math.PI * 2, rr = Math.pow(rnd(), 0.7) * s * 0.24;
        const x = s / 2 + Math.cos(a) * rr, y = s / 2 + Math.sin(a) * rr * 0.72;
        const rad = s * (0.13 + rnd() * 0.13);
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.34)'); g.addColorStop(0.55, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 6.3); c.fill();
      }
      // Circular vignette so sprite edges never show a square.
      c.globalCompositeOperation = 'destination-in';
      const v = c.createRadialGradient(s / 2, s / 2, s * 0.18, s / 2, s / 2, s * 0.5);
      v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.75, 'rgba(0,0,0,0.75)'); v.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = v; c.fillRect(0, 0, s, s);
    });
    // Propeller blur disc: translucent disc with three smeared blades.
    tex.disc = G.texture(gl, 128, (c, s) => {
      c.clearRect(0, 0, s, s);
      const g = c.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.48);
      g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.55, 'rgba(255,255,255,0.26)'); g.addColorStop(0.86, 'rgba(255,255,255,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s * 0.48, 0, 6.3); c.fill();
      c.save(); c.translate(s / 2, s / 2);
      for (let i = 0; i < 3; i++) {
        c.rotate(Math.PI * 2 / 3 + 0.3);
        const bg = c.createLinearGradient(0, -6, 0, -s * 0.46);
        bg.addColorStop(0, 'rgba(255,255,255,0.15)'); bg.addColorStop(0.5, 'rgba(255,255,255,0.5)'); bg.addColorStop(1, 'rgba(255,255,255,0.1)');
        c.fillStyle = bg; c.filter = 'blur(2px)';
        c.beginPath(); c.ellipse(0, -s * 0.29, s * 0.05, s * 0.17, 0, 0, 6.3); c.fill();
      }
      c.restore();
    });
    // Rain streak: thin vertical soft line.
    tex.streak = G.texture(gl, 32, (c, s) => {
      c.clearRect(0, 0, s, s);
      const g = c.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(s * 0.42, 0, s * 0.16, s);
    });
    return tex;
  };

  AP.GL = G;
})(window.AP);
