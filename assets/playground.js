/* ═════════════ PLAYGROUND · a full-screen room of type experiments ═════════════
   Each effect: { id, theme, words, init(stage) → { resize, frame(dt, t), setText(s), down(x, y), up(), destroy } }
   Most are set in Oculi, drawn straight from its outlines. */
(function playground() {
  const stage = $("#stage"); if (!stage) return;
  const PAPER = "#E8EAED", PAPER3 = "#F5F6F8", INK = "#0E1015", INK2 = "#575D6B", ULTRA = "#2B36F5", ULTRA_SOFT = "#7C84FF";
  const P = { x: -1e4, y: -1e4, on: false, down: false, last: -1e9, vx: 0, vy: 0 };   // pointer in stage px
  let F = null, W = 0, H = 0, DPR = 1;

  /* ── helpers ── */
  const bboxCache = new Map();
  function bbox(g) {          // glyph outline bounds in font units
    if (bboxCache.has(g)) return bboxCache.get(g);
    const n = (g.d.match(/-?\d+(\.\d+)?/g) || []).map(Number);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    const b = n.length ? [x0, y0, x1, y1] : [0, 0, g.adv, F.xh];
    bboxCache.set(g, b); return b;
  }
  const polyCache = new Map();
  function contoursOf(g, step = 26) {   // subdivided closed polygon rings in font units
    const key = g.ch + ":" + step;
    if (polyCache.has(key)) return polyCache.get(key);
    const tok = (g.d || "").match(/[MLHVCSQTZmlhvcsqtz]|-?\d*\.?\d+/g) || [];
    const raw = [];
    let cur = null, i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0;
    const num = () => parseFloat(tok[i++]);
    while (i < tok.length) {
      if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
      const C = cmd.toUpperCase(), rel = cmd !== C;
      if (C === "Z") { if (cur && cur.length > 2) raw.push(cur); cur = null; x = sx; y = sy; continue; }
      if (C === "M") { x = (rel ? x : 0) + num(); y = (rel ? y : 0) + num(); sx = x; sy = y; if (cur && cur.length > 2) raw.push(cur); cur = [[x, y]]; cmd = rel ? "l" : "L"; }
      else if (C === "L") { x = (rel ? x : 0) + num(); y = (rel ? y : 0) + num(); if (cur) cur.push([x, y]); }
      else if (C === "H") { x = (rel ? x : 0) + num(); if (cur) cur.push([x, y]); }
      else if (C === "V") { y = (rel ? y : 0) + num(); if (cur) cur.push([x, y]); }
      else if (C === "Q") { const ax = (rel ? x : 0) + num(), ay = (rel ? y : 0) + num(), ex = (rel ? x : 0) + num(), ey = (rel ? y : 0) + num(); for (let t = 0.25; t <= 1.001; t += 0.25) { const u = 1 - t; cur.push([u * u * x + 2 * u * t * ax + t * t * ex, u * u * y + 2 * u * t * ay + t * t * ey]); } x = ex; y = ey; }
      else if (C === "C") { const ax = (rel ? x : 0) + num(), ay = (rel ? y : 0) + num(), bx = (rel ? x : 0) + num(), by = (rel ? y : 0) + num(), ex = (rel ? x : 0) + num(), ey = (rel ? y : 0) + num(); for (let t = 0.2; t <= 1.001; t += 0.2) { const u = 1 - t; cur.push([u * u * u * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * ex, u * u * u * y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * ey]); } x = ex; y = ey; }
      else i++;
    }
    if (cur && cur.length > 2) raw.push(cur);
    const out = raw.map(ring => {
      const pts = [];
      for (let k = 0; k < ring.length; k++) {
        const [x0, y0] = ring[k], [x1, y1] = ring[(k + 1) % ring.length];
        const segs = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
        for (let s = 0; s < segs; s++) { const f = s / segs; pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]); }
      }
      return pts;
    });
    polyCache.set(key, out);
    return out;
  }
  const glyphs = text => [...text].map(ch => F.glyph(ch)).filter(Boolean);
  function canvas2d() {
    const c = document.createElement("canvas"); stage.appendChild(c);
    const ctx = c.getContext("2d");
    return { c, ctx, size() { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); } };
  }
  /* eye state for one glyph: spring squash-and-stretch pop with cartoon blinks */
  function eyeState() { return { open: 0, v: 0, hold: 0, blink: 1.2 + Math.random() * 4.5 }; }
  function stepEye(s, want, dt) {
    let target = want ? 1 : 0;
    if (want) s.hold = 0.5; else if (s.hold > 0) { s.hold -= dt; target = 1; }
    if (target && !reduceMotion) {
      s.blink -= dt;
      if (s.blink < 0) {
        if (s.blink < -0.13) s.blink = Math.random() < 0.18 ? 0.18 : 1.6 + Math.random() * 4.5;
        else target = 0.04;
      }
    }
    if (reduceMotion) { s.open = target; s.v = 0; }
    else if (target > 0.5) { s.v += ((target - s.open) * 260 - s.v * 18) * dt; s.open = Math.max(0, s.open + s.v * dt); }
    else { s.v = 0; s.open += (target - s.open) * Math.min(1, dt * 18); }
    return s.open;
  }
  function look(fromX, fromY, toX, toY, reach) {
    const vx = toX - fromX, vy = toY - fromY, d = Math.hypot(vx, vy) || 1, f = Math.min(1, d / reach);
    return [vx / d * f, vy / d * f];
  }
  /* draw glyph g with its baseline-left at (x, y) and its side-by-side cartoon eyes */
  function glyphAt(ctx, g, x, y, k, color, open, lookAt, white = PAPER3, ink = INK) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, -k); ctx.fillStyle = color; ctx.fill(g._p); ctx.restore();
    if (open > 0.02 && g.eyes.length) {
      const pts = g.eyes.map(([ex, ey]) => [x + ex * k, y - ey * k]);
      GF.drawEyes(ctx, F, pts, k, open, lookAt ? (sx, sy) => look(sx, sy, lookAt[0], lookAt[1], k * 850) : null, white, ink);
    }
  }

  /* ═════════ 01 · WATCHERS — a wall of letters that wake up and watch ═════════ */
  const watchers = {
    id: "watchers", theme: "light", words: "OCULI",
    init() {
      const { ctx, size } = canvas2d();
      let cells = [], text = "OCULI", startle = null;
      function layout() {
        size();
        const fs = clamp(Math.min(W, H) / 5.2, 64, 150), k = fs / F.upm, lh = fs * 0.98;
        const seq = glyphs(text.replace(/\s+/g, "")); if (!seq.length) seq.push(F.glyph("O"));
        const rows = Math.ceil(H / lh) + 1, gap = fs * 0.06;
        cells = [];
        let n = 0;
        for (let r = 0; r < rows; r++) {
          let x = -((r * 0.37) % 1) * fs * 1.4;
          const base = r * lh + F.cap * k * 0.62;
          while (x < W) {
            const g = seq[n++ % seq.length], w = g.adv * k;
            cells.push({ g, x, y: base, cx: x + w / 2, cy: base - F.cap * k / 2, k, e: eyeState() });
            x += w + gap;
          }
        }
      }
      return {
        resize: layout,
        setText(s) { text = s || this.words; layout(); },
        words: "OCULI",
        down(x, y) { startle = { x, y, t: performance.now() }; },
        frame(dt) {
          ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
          const now = performance.now(), R = Math.min(W, H) * 0.32;
          for (const c of cells) {
            let want = P.on && Math.hypot(c.cx - P.x, c.cy - P.y) < R;
            if (startle) { const dl = Math.hypot(c.cx - startle.x, c.cy - startle.y) / 1400, el = (now - startle.t) / 1000; if (el > dl && el < dl + 1.4) want = true; }
            const o = stepEye(c.e, want, dt);
            glyphAt(ctx, c.g, c.x, c.y, c.k, INK, o, P.on ? [P.x, P.y] : startle ? [startle.x, startle.y] : null);
          }
          if (startle && now - startle.t > 4000) startle = null;
        }
      };
    }
  };

  /* ═════════ 02 · BLOCK TYPE — letters assembled from falling tetrominoes ═════════ */
  const blocks = {
    id: "blocks", theme: "dark", words: "EYES",
    init() {
      const { ctx, size } = canvas2d();
      const TYPE_COL = { I: "#F5F6F8", O: "#D3D7DE", L: "#A3A9B7", J: "#6A7183", T: "#2B36F5", S: "#7C84FF", Z: "#BFC3FF", "·": "#3A3F4C" };
      const SHAPES = { I: [[0,0],[1,0],[2,0],[3,0]], O: [[0,0],[1,0],[0,1],[1,1]], T: [[0,0],[1,0],[2,0],[1,1]], S: [[1,0],[2,0],[0,1],[1,1]], Z: [[0,0],[1,0],[1,1],[2,1]], L: [[0,0],[0,1],[0,2],[1,2]], J: [[1,0],[1,1],[1,2],[0,2]] };
      const keyOf = cs => { const mc = Math.min(...cs.map(p => p[0])), mr = Math.min(...cs.map(p => p[1])); return cs.map(([c, r]) => [c - mc, r - mr]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(p => p.join(",")).join(";"); };
      const SHAPE_KEY = {};
      for (const [name, cs] of Object.entries(SHAPES)) { let cur = cs; for (let q = 0; q < 4; q++) { SHAPE_KEY[keyOf(cur)] = name; cur = cur.map(([c, r]) => [-r, c]); } }
      const typeOf = cs => cs.length === 4 ? (SHAPE_KEY[keyOf(cs)] || "·") : "·";
      let cell = 12, cols = 0, rows = 0, ox = 0, oy = 0, pieces = [], target = null, eyes = [], phase = "build", clock = 0, holdUntil = 0, word = "EYES", eyeS = eyeState();
      let clearRows = [], clearT = 0;
      function grid() {
        size();
        cell = Math.round(clamp(Math.min(W / 64, H / 40), 8, 20));
        cols = Math.floor(W / cell); rows = Math.floor(H / cell);
        ox = Math.floor((W - cols * cell) / 2); oy = Math.floor((H - rows * cell) / 2);
      }
      function raster(text) {
        const S = 4, c = document.createElement("canvas"); c.width = cols * S; c.height = rows * S;
        const x = c.getContext("2d");
        let fs = rows * S * 0.62;
        const tw = F.measure(text) * fs / F.upm, maxW = cols * S * 0.86;
        if (tw > maxW) fs *= maxW / tw;
        const k = fs / F.upm, w = F.measure(text) * k, x0 = (c.width - w) / 2, base = (c.height + F.cap * k) / 2;
        x.fillStyle = "#fff"; eyes = [];
        GF.drawText(x, F, text, x0, base, fs, { onGlyph(g, gx) { for (const [ex, ey] of g.eyes) eyes.push([(gx + ex * k) / S, (base - ey * k) / S]); } });
        eyes.k = k / S;
        const d = x.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(cols * rows);
        for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
          let sum = 0;
          for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) sum += d[((r * S + yy) * c.width + q * S + xx) * 4 + 3];
          out[r * cols + q] = sum / (S * S * 255) > 0.5 ? 1 : 0;
        }
        return out;
      }
      function decompose(gr) {
        const own = new Int32Array(cols * rows).fill(-1), out = [];
        for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
          const id = r * cols + c;
          if (!gr[id] || own[id] >= 0) continue;
          const pc = [[c, r]]; own[id] = out.length;
          while (pc.length < 4) {
            const cand = [];
            for (const [cc, rr] of pc) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nc = cc + dc, nr = rr + dr;
              if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
              if (gr[nr * cols + nc] && own[nr * cols + nc] < 0) cand.push([nc, nr]);
            }
            if (!cand.length) break;
            cand.sort((a, b) => (b[1] - a[1]) + (Math.random() - 0.5) * 1.6);
            own[cand[0][1] * cols + cand[0][0]] = out.length; pc.push(cand[0]);
          }
          out.push(pc);
        }
        return out;
      }
      function build(text) {
        word = (text || blocks.words).slice(0, 10);
        target = raster(word);
        const gs = decompose(target);
        gs.sort((a, b) => Math.max(...b.map(p => p[1])) - Math.max(...a.map(p => p[1])) || Math.min(...a.map(p => p[0])) - Math.min(...b.map(p => p[0])));
        const interval = Math.min(0.03, 2.4 / Math.max(1, gs.length));
        pieces = gs.map((cs, i) => {
          const fall = Math.max(...cs.map(p => p[1])) + 3 + Math.floor(Math.random() * 4), roll = Math.random();
          return { cs, pivot: cs[Math.min(1, cs.length - 1)], color: TYPE_COL[typeOf(cs)], t0: i * interval, dur: 0.22 + fall * 0.0105, fall,
            rot: cs.length === 4 ? (roll < 0.35 ? 0 : roll < 0.7 ? 1 : roll < 0.9 ? 3 : 2) : 0, sx: Math.random() < 0.5 ? 0 : Math.round((Math.random() - 0.5) * 6) };
        });
        clock = 0; phase = "build"; eyeS = eyeState();
      }
      const rot = (dc, dr, q) => { for (let i = 0; i < q; i++) [dc, dr] = [-dr, dc]; return [dc, dr]; };
      function cellAt(c, r, color, flash) {
        const x = ox + c * cell, y = oy + r * cell, s = cell - 1;
        if (y + s < 0) return;
        ctx.fillStyle = color; ctx.fillRect(x, y, s, s);
        ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(x, y, s, 1); ctx.fillRect(x, y, 1, s);
        ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(x, y + s - 1, s, 1); ctx.fillRect(x + s - 1, y, 1, s);
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(x, y, s, s); }
      }
      /* pixel cartoon eyes once the word is built (pass 1: dark rims, pass 2: scleras & pupils) */
      function pixelEyes(open) {
        if (open < 0.05) return;
        const k = eyes.k, sx = open > 1 ? 1 / Math.sqrt(open) : 1;
        const ew = F.eye.w / 2 * k * sx, eh = F.eye.h / 2 * k * open;
        const prx = F.eye.pupil * k, pry = (F.eye.pupilY || F.eye.pupil * 1.2) * k;
        ctx.fillStyle = "#0E1015";
        for (const [ex, ey] of eyes) {
          const rh = Math.max(F.eye.h / 2 * k * 0.68, eh) + 1;
          for (let r = Math.floor(ey - rh) - 1; r <= Math.ceil(ey + rh) + 1; r++) for (let c = Math.floor(ex - ew) - 2; c <= Math.ceil(ex + ew) + 2; c++) {
            const qx = (c + 0.5 - ex) / (ew + 1), qy = (r + 0.5 - ey) / rh;
            if (qx * qx + qy * qy <= 1) ctx.fillRect(ox + c * cell, oy + r * cell, cell - 1, cell - 1);
          }
        }
        for (const [ex, ey] of eyes) {
          const [lx, ly] = P.on ? look(ox + ex * cell, oy + ey * cell, P.x, P.y, 400) : [0, 0];
          const px = ex + lx * Math.max(0, ew - prx) * 0.85, py = ey + ly * Math.max(0, eh - pry) * 0.82;
          const hc = Math.floor(px - prx * 0.28), hr = Math.floor(py - pry * 0.30);
          for (let r = Math.floor(ey - eh) - 1; r <= Math.ceil(ey + eh) + 1; r++) for (let c = Math.floor(ex - ew) - 1; c <= Math.ceil(ex + ew) + 1; c++) {
            const ix = (c + 0.5 - ex) / Math.max(0.01, ew), iy = (r + 0.5 - ey) / Math.max(0.01, eh);
            if (ix * ix + iy * iy > 1) continue;
            const dxp = (c + 0.5 - px) / Math.max(0.01, prx), dyp = (r + 0.5 - py) / Math.max(0.01, pry);
            const inPupil = dxp * dxp + dyp * dyp < 1;
            const isHi = inPupil && c === hc && r === hr && prx >= 1.1;
            ctx.fillStyle = inPupil && !isHi ? "#0E1015" : "#FFFFFF";
            ctx.fillRect(ox + c * cell, oy + r * cell, cell - 1, cell - 1);
          }
        }
      }
      const api = {
        resize() { grid(); build(word); },
        setText(s) { build(s || blocks.words); },
        down() { build(word); },
        frame(dt) {
          ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "rgba(232,234,237,.045)";
          for (let c = 0; c <= cols; c++) ctx.fillRect(ox + c * cell, oy, 1, rows * cell);
          for (let r = 0; r <= rows; r++) ctx.fillRect(ox, oy + r * cell, cols * cell, 1);
          if (!target) return;
          if (phase !== "clear") clock += dt;
          if (phase === "build") {
            ctx.fillStyle = "rgba(124,132,255,.07)";
            for (let i = 0; i < target.length; i++) if (target[i]) ctx.fillRect(ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell, cell - 1, cell - 1);
          }
          let landed = 0;
          const ct = phase === "clear" ? (clearT += dt) : 0;
          for (const p of pieces) {
            const lt = clock - p.t0; if (lt < 0) continue;
            const prog = Math.min(1, lt / p.dur); if (prog >= 1) landed++;
            const dy = Math.ceil((1 - prog * prog) * p.fall);
            const rq = (p.rot - Math.floor(Math.min(1, prog / 0.62) * p.rot)) % 4;
            const sx = Math.round(p.sx * (1 - Math.min(1, prog / 0.7)));
            const flash = prog >= 1 ? Math.max(0, 0.85 - (lt - p.dur) * 5) : 0;
            for (const [c, r] of p.cs) {
              let cc = c, rr = r;
              if (rq) { const [dc, dr] = rot(c - p.pivot[0], r - p.pivot[1], rq); cc = p.pivot[0] + dc; rr = p.pivot[1] + dr; }
              cc += sx; rr -= dy;
              if (phase === "clear") { const at = clearRows.indexOf(r) * 0.02; if (ct > at + 0.09) continue; cellAt(cc, rr, p.color, ct > at ? 0.95 : 0); }
              else cellAt(cc, rr, p.color, flash);
            }
          }
          if (phase === "build" && landed === pieces.length) { phase = "hold"; holdUntil = clock + 5; }
          if (phase === "hold") pixelEyes(stepEye(eyeS, clock < holdUntil - 0.6, dt));
          if (phase === "hold" && clock > holdUntil && !reduceMotion) {
            phase = "clear"; clearT = 0;
            clearRows = [...new Set(pieces.flatMap(p => p.cs.map(c => c[1])))].sort((a, b) => b - a);
          }
          if (phase === "clear" && ct > clearRows.length * 0.02 + 0.12) build(word);
        }
      };
      return api;
    }
  };

  /* ═════════ 03 · GLYPH DUST — a point cloud that holds the letters ═════════ */
  const dust = {
    id: "dust", theme: "dark", words: "Oculi",
    init() {
      if (!window.THREE) return fallbackNote();
      const cv = document.createElement("canvas"); stage.appendChild(cv);
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false }); } catch (e) { cv.remove(); return fallbackNote(); }
      renderer.setPixelRatio(DPR); renderer.setClearColor(0x0E1015, 1);
      const N = innerWidth < 700 ? 6000 : 12000;
      const scene = new THREE.Scene();
      let cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
      const pos = new Float32Array(N * 3), vel = new Float32Array(N * 2), tgt = new Float32Array(N * 2), spd = new Float32Array(N), seed = new Float32Array(N);
      for (let i = 0; i < N; i++) seed[i] = Math.random();
      const geo = new THREE.BufferGeometry();
      const aPos = new THREE.BufferAttribute(pos, 3); aPos.setUsage(THREE.DynamicDrawUsage);
      const aSpd = new THREE.BufferAttribute(spd, 1); aSpd.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("position", aPos); geo.setAttribute("aSpeed", aSpd); geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthTest: false, blending: THREE.AdditiveBlending,
        uniforms: { uSize: { value: 2.4 }, uDpr: { value: DPR }, uA: { value: new THREE.Color(PAPER) }, uB: { value: new THREE.Color(ULTRA_SOFT) } },
        vertexShader: `attribute float aSpeed; attribute float aSeed; uniform float uSize; uniform float uDpr; varying float vS; varying float vSeed;
          void main(){ vS = aSpeed; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uSize * uDpr * (0.6 + aSeed * 0.8) * (1.0 + min(aSpeed * 0.05, 0.8)); }`,
        fragmentShader: `uniform vec3 uA; uniform vec3 uB; varying float vS; varying float vSeed;
          void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;
            float a = smoothstep(0.5, 0.1, d); vec3 col = mix(uA, uB, clamp(vS * 0.08 + step(0.92, vSeed) * 0.9, 0.0, 1.0));
            gl_FragColor = vec4(col, a * (0.45 + vSeed * 0.4)); }`
      });
      scene.add(new THREE.Points(geo, mat));
      let chaos = 0, word = "Oculi", cycleT = 0, cycleI = 0, custom = "";
      const CYCLE = ["Oculi", "Aa", "eye", "@&?", "Look"];
      function sample(text) {
        const c = document.createElement("canvas"); c.width = Math.round(W); c.height = Math.round(H);
        const x = c.getContext("2d");
        let fs = H * 0.6;
        const tw = F.measure(text) * fs / F.upm; if (tw > W * 0.86) fs *= W * 0.86 / tw;
        const k = fs / F.upm, w = F.measure(text) * k;
        x.fillStyle = "#fff"; GF.drawText(x, F, text, (W - w) / 2, (H + F.cap * k) / 2, fs);
        const d = x.getImageData(0, 0, c.width, c.height).data, pts = [];
        const step = W * H > 1.4e6 ? 3 : 2;
        for (let y = 0; y < c.height; y += step) for (let xx = 0; xx < c.width; xx += step) if (d[(y * c.width + xx) * 4 + 3] > 140) pts.push(xx, y);
        for (let i = pts.length / 2 - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i * 2], pts[j * 2]] = [pts[j * 2], pts[i * 2]]; [pts[i * 2 + 1], pts[j * 2 + 1]] = [pts[j * 2 + 1], pts[i * 2 + 1]]; }
        return pts;
      }
      function form(text) {
        word = text || "Oculi";
        const pts = sample(word), n = pts.length / 2; if (!n) return;
        for (let i = 0; i < N; i++) { const q = i % n; tgt[i * 2] = pts[q * 2] + (Math.random() - 0.5) * 1.6; tgt[i * 2 + 1] = pts[q * 2 + 1] + (Math.random() - 0.5) * 1.6; }
        chaos = 1;
      }
      return {
        resize() {
          renderer.setSize(W, H, false); cam = new THREE.OrthographicCamera(0, W, 0, H, -10, 10);
          if (!pos[0] && !pos[1]) for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * W; pos[i * 3 + 1] = Math.random() * H; }
          form(word);
        },
        setText(s) { custom = s; cycleT = 0; form(s || CYCLE[cycleI]); },
        down(px, py) {
          for (let i = 0; i < N; i++) {
            const dx = pos[i * 3] - px, dy = pos[i * 3 + 1] - py, d = Math.hypot(dx, dy) + 1, f = 3000 / (d + 40);
            vel[i * 2] += dx / d * f * (0.5 + Math.random()); vel[i * 2 + 1] += dy / d * f * (0.5 + Math.random());
          }
          chaos = 0.8; cycleT = 0;
        },
        frame(dt, t) {
          const k = 30 * (1 - chaos * 0.85), damp = Math.exp(-8.5 * dt), fl = 0.35 * (80 + chaos * 900);
          const R = Math.min(W, H) * 0.16, R2 = R * R, hasM = P.on;
          for (let i = 0; i < N; i++) {
            const ix = i * 3, iv = i * 2; const x = pos[ix], y = pos[ix + 1];
            let ax = (tgt[iv] - x) * k, ay = (tgt[iv + 1] - y) * k;
            ax += (Math.sin(y * 0.011 + t * 0.9 + seed[i] * 6.28) + Math.cos(x * 0.008 - t * 0.7)) * fl;
            ay += (Math.cos(x * 0.012 - t * 0.8 + seed[i] * 3.1) - Math.sin(y * 0.009 + t * 0.6)) * fl;
            if (hasM) { const dx = x - P.x, dy = y - P.y, d2 = dx * dx + dy * dy; if (d2 < R2) { const d = Math.sqrt(d2) + 0.01, f = (1 - d / R) * 9000; ax += dx / d * f; ay += dy / d * f; } }
            const vx = (vel[iv] + ax * dt) * damp, vy = (vel[iv + 1] + ay * dt) * damp;
            vel[iv] = vx; vel[iv + 1] = vy; pos[ix] = x + vx * dt; pos[ix + 1] = y + vy * dt; spd[i] = Math.hypot(vx, vy) * 0.05;
          }
          chaos = Math.max(0, chaos - dt * 0.9);
          aPos.needsUpdate = true; aSpd.needsUpdate = true;
          renderer.render(scene, cam);
          if (!custom && !reduceMotion && (cycleT += dt) > 4.5) { cycleT = 0; cycleI = (cycleI + 1) % CYCLE.length; form(CYCLE[cycleI]); }
        },
        destroy() { renderer.dispose(); geo.dispose(); mat.dispose(); }
      };
    }
  };

  /* ═════════ 04 · GRAVITY — letters with weight; they open their eyes when they fly ═════════ */
  const gravity = {
    id: "gravity", theme: "light", words: "OCULI",
    init() {
      const { ctx, size } = canvas2d();
      if (!window.Matter) return fallbackNote();
      const { Engine, Bodies, Composite, Body, Query, Constraint } = Matter;
      const engine = Engine.create({ gravity: { y: 1.1 } });
      let walls = [], items = [], drag = null, text = "OCULI", fs = 120;
      function makeWalls() {
        Composite.remove(engine.world, walls);
        const t = 400, floor = H - (W < 640 ? 150 : 96);
        walls = [Bodies.rectangle(W / 2, floor + t / 2, W * 3, t, { isStatic: true }), Bodies.rectangle(-t / 2, H / 2, t, H * 4, { isStatic: true }), Bodies.rectangle(W + t / 2, H / 2, t, H * 4, { isStatic: true })];
        Composite.add(engine.world, walls);
      }
      function spawn(ch, x, y) {
        const g = F.glyph(ch); if (!g || !g.d) return;
        const k = fs / F.upm, [x0, y0, x1, y1] = bbox(g);
        const w = (x1 - x0) * k, h = (y1 - y0) * k;
        const body = Bodies.rectangle(x, y, Math.max(w, 10), Math.max(h, 10), { chamfer: { radius: Math.min(w, h) * 0.3 }, restitution: 0.25, friction: 0.5, frictionAir: 0.01, density: 0.0015 });
        Body.setAngle(body, (Math.random() - 0.5) * 0.8);
        Body.setVelocity(body, { x: (Math.random() - 0.5) * 4, y: 0 });
        Composite.add(engine.world, body);
        items.push({ g, body, k, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, e: eyeState() });
        while (items.length > 80) { Composite.remove(engine.world, items[0].body); items.shift(); }
      }
      function dropAll(s) {
        items.forEach(it => Composite.remove(engine.world, it.body)); items = [];
        const seq = [...s].filter(c => c.trim());
        seq.forEach((ch, i) => setTimeout(() => spawn(ch, W * (0.2 + 0.6 * ((i + 0.5) / seq.length)) + (Math.random() - 0.5) * 30, -fs * (0.6 + Math.random())), i * 110));
      }
      return {
        resize() { size(); fs = clamp(Math.min(W, H) / 4.6, 70, 190); makeWalls(); if (!items.length) dropAll(text); },
        setText(s) {
          const next = s || gravity.words;
          if (s && next.startsWith(text) && next.length === text.length + 1) spawn(next.slice(-1), W * (0.25 + Math.random() * 0.5), -fs);
          else dropAll(next);
          text = next;
        },
        down(x, y) {
          const hit = Query.point(items.map(i => i.body), { x, y })[0];
          if (hit) {
            drag = Constraint.create({ pointA: { x, y }, bodyB: hit, pointB: { x: x - hit.position.x, y: y - hit.position.y }, stiffness: 0.18, damping: 0.1 });
            Composite.add(engine.world, drag);
          } else {
            const pool = text.replace(/\s/g, "") || "O";
            spawn(pool[Math.floor(Math.random() * pool.length)], x, Math.min(y, H * 0.4));
          }
        },
        up() { if (drag) { Composite.remove(engine.world, drag); drag = null; } },
        frame(dt) {
          if (drag) { drag.pointA.x = P.x; drag.pointA.y = P.y; }
          Engine.update(engine, Math.min(dt, 1 / 30) * 1000);
          ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
          for (const it of items) {
            const b = it.body, fast = b.speed > 2.2 || (drag && drag.bodyB === b) || b.position.y < 0;
            const o = stepEye(it.e, fast, dt);
            ctx.save(); ctx.translate(b.position.x, b.position.y); ctx.rotate(b.angle);
            const lp = P.on ? (() => { const dx = P.x - b.position.x, dy = P.y - b.position.y, c = Math.cos(-b.angle), s = Math.sin(-b.angle); return [dx * c - dy * s, dx * s + dy * c]; })() : null;
            glyphAt(ctx, it.g, -it.cx * it.k, it.cy * it.k, it.k, INK, o, lp);
            ctx.restore();
            if (b.position.y > H + 400) { Composite.remove(engine.world, b); it.dead = true; }
          }
          items = items.filter(i => !i.dead);
        },
        destroy() { Engine.clear(engine); }
      };
    }
  };

  /* ═════════ 05 · CONTOURS — rings of outline, like a map of the letters ═════════ */
  const contours = {
    id: "contours", theme: "dark", words: "Oo",
    init() {
      const { ctx, size } = canvas2d();
      let text = "Oo", inv = false, e = eyeState(), lay = null;
      function layout() {
        size();
        let fs = Math.min(H * 0.62, W * 0.9);
        const tw = F.measure(text) * fs / F.upm; if (tw > W * 0.72) fs *= W * 0.72 / tw;
        const k = fs / F.upm, w = F.measure(text) * k;
        lay = { k, x: (W - w) / 2, y: (H + F.cap * k) / 2, fs };
      }
      const ringCol = (i, n, j) => {
        const c1 = inv ? [232, 234, 237] : [14, 16, 21];
        const t = i / n, a = [43, 54, 245], b = [232, 234, 237];
        const m = inv ? [a[0] + (14 - a[0]) * t, a[1] + (16 - a[1]) * t, a[2] + (21 - a[2]) * t] : [a[0] + (b[0] - a[0]) * (1 - t), a[1] + (b[1] - a[1]) * (1 - t), a[2] + (b[2] - a[2]) * (1 - t)];
        return Math.abs(j) % 2 ? `rgb(${c1.join(",")})` : `rgb(${m.map(Math.round).join(",")})`;
      };
      return {
        resize: layout,
        setText(s) { text = (s || contours.words).slice(0, 8); layout(); },
        down() { inv = !inv; },
        frame(dt, t) {
          const bg = inv ? PAPER : INK;
          ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
          const { k, x, y, fs } = lay;
          const gap = fs * (P.on ? lerp(0.012, 0.05, clamp(P.x / W, 0, 1)) : 0.026);
          const n = Math.ceil(Math.hypot(W, H) / gap / 2) + 2, tt = reduceMotion ? 0 : t * 0.6, ph = tt % 1, cyc = Math.floor(tt);
          ctx.lineJoin = "round";
          const gs = []; let pen = x;
          for (const ch of text) { const g = F.glyph(ch); if (!g) continue; gs.push([g, pen]); pen += g.adv * k; }
          for (let i = n; i >= 1; i--) {
            const wdt = (i - 1 + ph) * gap * 2; if (wdt <= 0) continue;
            ctx.strokeStyle = ringCol(i, n, i - cyc); ctx.lineWidth = wdt / k;
            for (const [g, gx] of gs) { ctx.save(); ctx.translate(gx, y); ctx.scale(k, -k); ctx.stroke(g._p); ctx.restore(); }
          }
          const near = P.on && P.x > x - fs * 0.3 && P.x < pen + fs * 0.3 && Math.abs(P.y - (y - F.cap * k / 2)) < fs * 0.7;
          const o = stepEye(e, near, dt);
          for (const [g, gx] of gs) glyphAt(ctx, g, gx, y, k, inv ? INK : PAPER, o, P.on ? [P.x, P.y] : null, inv ? PAPER3 : "#FFFFFF", inv ? INK : INK);
        }
      };
    }
  };

  /* ═════════ 06 · TRAIL — a line of letters that follows the pointer ═════════ */
  const trail = {
    id: "trail", theme: "light", words: "abcdefghijklmnopqrstuvwxyz",
    init() {
      const { ctx, size } = canvas2d();
      let text = trail.words, path = [], fs = 64, idleT = 0, e = [], moving = 0;
      function push(x, y) {
        const lp = path[path.length - 1];
        if (lp && Math.hypot(x - lp.x, y - lp.y) < 2) return;
        path.push({ x, y });
        if (path.length > 4000) path.splice(0, path.length - 4000);
      }
      function at(dist) {            // point and angle at a distance back from the head
        let acc = 0;
        for (let i = path.length - 1; i > 0; i--) {
          const a = path[i], b = path[i - 1], seg = Math.hypot(a.x - b.x, a.y - b.y);
          if (acc + seg >= dist) { const f = (dist - acc) / (seg || 1); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ang: Math.atan2(a.y - b.y, a.x - b.x) }; }
          acc += seg;
        }
        const p0 = path[0] || { x: W / 2, y: H / 2 }, p1 = path[1] || { x: p0.x - 1, y: p0.y };
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        return { x: p0.x - Math.cos(ang) * (dist - acc), y: p0.y - Math.sin(ang) * (dist - acc), ang };
      }
      return {
        resize() { size(); fs = clamp(Math.min(W, H) / 8, 40, 92); if (!path.length) for (let i = 0; i < 200; i++) push(W * 0.1 + i * W * 0.004, H / 2 + Math.sin(i / 20) * 40); },
        setText(s) { text = s || trail.words; },
        frame(dt, t) {
          if (P.on && performance.now() - P.last < 1500) { push(P.x, P.y); idleT = 0; }
          else if (!reduceMotion) { idleT += dt; push(W / 2 + Math.sin(idleT * 0.7) * W * 0.34, H / 2 + Math.sin(idleT * 1.3 + 1) * H * 0.26); }
          const spd = Math.hypot(P.vx, P.vy);
          moving = P.on && performance.now() - P.last < 1500 ? Math.max(moving - dt, spd > 0.2 ? 1.2 : 0) : 1;
          ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
          const k = fs / F.upm, gs = glyphs(text);
          const head = path[path.length - 1] || { x: W / 2, y: H / 2 };
          const seq = gs.slice().reverse();          // the last letter leads, so the line reads along the motion
          for (let echo = 2; echo >= 0; echo--) {
            ctx.globalAlpha = echo ? 0.14 / echo : 1;
            let d = 6 + echo * fs * 0.42;
            seq.forEach((g, i) => {
              const p = at(d + g.adv * k / 2);
              if (!e[i]) e[i] = eyeState();
              const o = echo ? 0 : stepEye(e[i], moving > 0, dt);
              const a = p.ang, c = Math.cos(-a), sn = Math.sin(-a), dx = head.x - p.x, dy = head.y - p.y;
              ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
              glyphAt(ctx, g, -g.adv * k / 2, F.xh * k / 2, k, echo ? ULTRA : INK, o, i === 0 ? [fs * 3, 0] : [dx * c - dy * sn, dx * sn + dy * c]);
              ctx.restore();
              d += g.adv * k;
            });
          }
          ctx.globalAlpha = 1;
        }
      };
    }
  };

  /* ═════════ 07 · WEIGHT FIELD — variable axes pulled by the pointer ═════════ */
  const field = {
    id: "field", theme: "light", words: "Hamburgefonstiv",
    init() {
      const box = document.createElement("div"); box.className = "pg-field"; stage.appendChild(box);
      let spans = [], gt = 0;
      function set(s) {
        box.innerHTML = ""; spans = [];
        for (const ch of s) { const sp = document.createElement("span"); sp.textContent = ch; box.appendChild(sp); spans.push(sp); }
      }
      set(field.words);
      return {
        resize() {},
        setText(s) { set(s || field.words); },
        frame(dt) {
          let x = P.x, y = P.y;
          if (!(P.on && performance.now() - P.last < 2400) && !reduceMotion) { gt += dt; const b = box.getBoundingClientRect(); x = b.left + b.width * (0.5 + 0.5 * Math.sin(gt * 0.8)); y = b.top + b.height * (0.5 + 0.45 * Math.sin(gt * 1.6)); }
          const R = Math.min(W, H) * 0.42;
          for (const s of spans) {
            const b = s.getBoundingClientRect();
            const d = Math.hypot(b.left + b.width / 2 - x, (b.top + b.height / 2 - y) * 1.3);
            let v = clamp(1 - d / R, 0, 1); v = v * v * (3 - 2 * v);
            s._t = lerp(s._t || 0, v, Math.min(1, dt * 10));
            s.style.fontVariationSettings = `"wght" ${Math.round(200 + 600 * s._t)}, "wdth" ${(75 + 25 * s._t).toFixed(1)}, "opsz" ${Math.round(96 - 60 * s._t)}`;
            s.style.color = s._t > 0.85 ? ULTRA : "";
          }
        },
        destroy() { box.remove(); }
      };
    }
  };

  /* ═════════ 08 · KALEIDOSCOPE — letters folded into a turning mirror ═════════ */
  const kaleido = {
    id: "kaleido", theme: "dark", words: "eye",
    init() {
      const { ctx, size } = canvas2d();
      let text = kaleido.words, fold = 8, rot = 0, e = eyeState();
      return {
        resize: size,
        setText(s) { text = (s || kaleido.words).slice(0, 10); },
        down() { fold = fold >= 14 ? 4 : fold + 2; },
        frame(dt, t) {
          ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
          const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) / 2;
          const px = P.on ? P.x - cx : Math.cos(t * 0.3) * R * 0.3, py = P.on ? P.y - cy : Math.sin(t * 0.4) * R * 0.25;
          const dist = Math.hypot(px, py), ang = Math.atan2(py, px);
          if (!reduceMotion) rot += dt * 0.12;
          const fs = clamp(dist * 0.55, Math.min(W, H) * 0.08, Math.min(W, H) * 0.3), k = fs / F.upm;
          const gs = glyphs(text), tw = F.measure(text) * k;
          const o = stepEye(e, true, dt);
          for (let i = 0; i < fold; i++) {
            ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot + i * Math.PI * 2 / fold);
            if (i % 2) ctx.scale(1, -1);
            ctx.translate(dist * 0.6, 0); ctx.rotate(ang - rot);
            let pen = -tw / 2;
            for (const g of gs) {
              glyphAt(ctx, g, pen, F.cap * k / 2, k, i % 2 ? ULTRA_SOFT : PAPER, o, [Math.sin(t * 0.9) * 600, Math.cos(t * 0.7) * 300], "#FFFFFF", INK);
              pen += g.adv * k;
            }
            ctx.restore();
          }
        }
      };
    }
  };

  /* ═════════ 09 · CYLINDER — counter-rotating 3D drums of curved vector type ═════════ */
  const cylinder = {
    id: "cylinder", theme: "dark", words: "FONTASY",
    init() {
      const { ctx, size } = canvas2d();
      let text = cylinder.words, R = 200, k = 0.1, radPerU = 0.001, bandStep = 120;
      let bands = [], angles = [0, 2.1, 4.2], spinVel = 0, pol = 1, pulse = 0, pitch = 0.2, tilt = 0;
      const TRACK = 24;

      function rebuild() {
        size();
        R = clamp(Math.min(W * 0.36, H * 0.27), 90, 330);
        const raw = (text || cylinder.words).trim() || "Oculi";
        const unit = raw + " · ";
        const seq = [...unit].map(ch => F.glyph(ch)).filter(Boolean);
        let unitU = 0;
        seq.forEach(g => { unitU += g.adv + TRACK; });
        unitU = Math.max(500, unitU);
        const targetU = (2 * Math.PI * F.cap) / 0.42;
        const reps = clamp(Math.round(targetU / unitU), 1, 12);
        const totalU = reps * unitU;
        radPerU = (Math.PI * 2) / totalU;
        k = (2 * Math.PI * R) / totalU;
        bandStep = F.cap * k * 1.52;
        bands = [0, 1, 2].map(b => {
          const items = [];
          let u = 0;
          for (let r = 0; r < reps; r++) {
            for (const g of seq) {
              if (g.d) items.push({ g, u, band: b, e: eyeState() });
              u += g.adv + TRACK;
            }
          }
          return items;
        });
      }

      return {
        resize: rebuild,
        setText(s) { text = (s || cylinder.words).slice(0, 18); rebuild(); },
        down() { pol = -pol; pulse = 1; spinVel += pol * 1.1; },
        frame(dt, t) {
          ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
          const active = P.on && performance.now() - P.last < 1800;
          const wantPitch = active ? (P.y / Math.max(1, H) - 0.5) * 0.76 : (reduceMotion ? 0.18 : Math.sin(t * 0.38) * 0.24 + 0.10);
          const wantTilt = active ? (P.x / Math.max(1, W) - 0.5) * -0.15 : (reduceMotion ? -0.04 : Math.cos(t * 0.29) * 0.07);
          pitch = lerp(pitch, wantPitch, Math.min(1, dt * 6));
          tilt = lerp(tilt, wantTilt, Math.min(1, dt * 6));
          if (active && Math.abs(P.vx) > 0.02) spinVel += P.vx * dt * 2.2;
          spinVel *= Math.exp(-3.4 * dt);
          pulse = Math.max(0, pulse - dt * 1.8);
          const baseSpd = reduceMotion ? 0 : 0.34 * pol * (1 + pulse * 1.4);
          for (let b = 0; b < 3; b++) {
            const dir = b === 1 ? -1 : 1;
            angles[b] += (baseSpd * dir + spinVel * dir * 0.9) * dt;
          }

          const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
          const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
          const fov = Math.max(W, H) * 1.35, cx = W / 2, cy = H / 2;
          const proj = (th, y0) => {
            const x0 = R * Math.sin(th), z0 = R * Math.cos(th);
            const y1 = y0 * cosP + z0 * sinP, z1 = -y0 * sinP + z0 * cosP;
            const s = fov / (fov - z1);
            return [cx + (x0 * cosT - y1 * sinT) * s, cy + (x0 * sinT + y1 * cosT) * s, z1, s];
          };

          /* subtle architectural cylinder rings */
          for (let b = 0; b < 3; b++) {
            const yb = (b - 1) * bandStep;
            for (const dy of [-F.cap * k * 0.56, F.cap * k * 0.56]) {
              ctx.beginPath();
              for (let s = 0; s <= 64; s++) {
                const [px, py] = proj(s / 64 * Math.PI * 2, yb + dy);
                if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.strokeStyle = b === 1 ? "rgba(124,132,255,.16)" : "rgba(232,234,237,.06)";
              ctx.lineWidth = 1; ctx.stroke();
            }
          }

          const drawList = [];
          for (let b = 0; b < 3; b++) {
            const ang = angles[b], yb = (b - 1) * bandStep;
            for (const it of bands[b]) {
              const thC = (it.u + it.g.adv * 0.5) * radPerU + ang;
              const [sx, sy, zc, sc] = proj(thC, yb);
              const facing = Math.cos(thC) * cosP - R / fov;
              drawList.push({ it, ang, yb, thC, sx, sy, zc, sc, facing });
            }
          }
          drawList.sort((a, b) => a.zc - b.zc);

          for (const d of drawList) {
            const { it, ang, yb, thC, facing } = d;
            const rings = contoursOf(it.g, 28);
            ctx.beginPath();
            for (const ring of rings) {
              for (let i = 0; i < ring.length; i++) {
                const [gx, gy] = ring[i];
                const [px, py] = proj((it.u + gx) * radPerU + ang, yb - (gy - F.cap * 0.46) * k);
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.closePath();
            }
            if (facing <= 0) {
              ctx.fillStyle = it.band === 1 ? "rgba(43,54,245,.20)" : "rgba(232,234,237,.085)";
              ctx.fill("evenodd");
            } else {
              const lit = clamp((Math.cos(thC) + 0.12) / 1.12, 0.22, 1);
              const hi = pulse * 0.45 * (it.band === 1 ? 1 : 0.4);
              const r = Math.round(lerp(92, 245, lit) * (1 - hi) + 124 * hi);
              const gCol = Math.round(lerp(99, 246, lit) * (1 - hi) + 132 * hi);
              const bCol = Math.round(lerp(116, 248, lit) * (1 - hi) + 255 * hi);
              ctx.fillStyle = `rgb(${r},${gCol},${bCol})`;
              ctx.fill("evenodd");

              if (it.g.eyes.length && Math.cos(thC) > 0.22) {
                const nearPtr = P.on && Math.hypot(d.sx - P.x, d.sy - P.y) < R * 0.72;
                const want = Math.cos(thC) > 0.68 || nearPtr;
                const o = stepEye(it.e, want, dt);
                if (o > 0.02) {
                  const mx = (it.g.eyes[0][0] + it.g.eyes[1][0]) / 2, my = (it.g.eyes[0][1] + it.g.eyes[1][1]) / 2;
                  const thE = (it.u + mx) * radPerU + ang;
                  const cosE = Math.cos(thE);
                  if (cosE > 0.14) {
                    const [ex, ey, , es] = proj(thE, yb - (my - F.cap * 0.46) * k);
                    const [ex2, ey2] = proj(thE + 0.04, yb - (my - F.cap * 0.46) * k);
                    const tang = Math.atan2(ey2 - ey, ex2 - ex);
                    const localPts = it.g.eyes.map(([gx, gy]) => [(gx - mx) * k, -(gy - my) * k]);
                    ctx.save();
                    ctx.translate(ex, ey);
                    ctx.rotate(tang);
                    ctx.scale(Math.max(0.15, cosE) * es, Math.max(0.4, cosP) * es);
                    const lookTarget = P.on ? [P.x, P.y] : [cx + Math.sin(t * 0.8) * R * 0.6, cy + Math.cos(t * 0.6) * R * 0.4];
                    GF.drawEyes(ctx, F, localPts, k, o, (lx, ly) => {
                      const wx = ex + lx * cosE * es, wy = ey + ly * es;
                      const [gxL, gyL] = look(wx, wy, lookTarget[0], lookTarget[1], R * 1.1);
                      const ct = Math.cos(-tang), st = Math.sin(-tang);
                      return [gxL * ct - gyL * st, gxL * st + gyL * ct];
                    }, "#FFFFFF", INK);
                    ctx.restore();
                  }
                }
              }
            }
          }
        }
      };
    }
  };

  /* ═════════ 10 · ELASTIC — letters bound to a spring-damper proof membrane ═════════ */
  const elastic = {
    id: "elastic", theme: "light", words: "Bounce",
    init() {
      const { ctx, size } = canvas2d();
      const GX = 28, GY = 18, N = (GX + 1) * (GY + 1);
      const dx = new Float32Array(N), dy = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
      let text = elastic.words, lay = null;

      function layout() {
        size();
        const s = (text || elastic.words).trim() || "Bounce";
        let fs = Math.min(H * 0.56, W * 0.82);
        const tw = F.measure(s) * fs / F.upm;
        if (tw > W * 0.84) fs *= W * 0.84 / tw;
        const k = fs / F.upm, w = F.measure(s) * k, x0 = (W - w) / 2, base = (H + F.cap * k * 0.78) / 2;
        const items = [];
        let pen = x0;
        for (const ch of s) {
          const g = F.glyph(ch); if (!g) continue;
          if (g.d) items.push({ g, x: pen, y: base, cx: pen + g.adv * k / 2, cy: base - F.cap * k / 2, e: eyeState() });
          pen += g.adv * k;
        }
        lay = { fs, k, x0, w, base, items };
      }

      function fieldAt(px, py) {
        const gx = clamp(px / Math.max(1, W) * GX, 0, GX - 0.001);
        const gy = clamp(py / Math.max(1, H) * GY, 0, GY - 0.001);
        const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
        const i00 = j * (GX + 1) + i, i10 = i00 + 1, i01 = i00 + GX + 1, i11 = i01 + 1;
        const ox = (dx[i00] * (1 - fx) + dx[i10] * fx) * (1 - fy) + (dx[i01] * (1 - fx) + dx[i11] * fx) * fy;
        const oy = (dy[i00] * (1 - fx) + dy[i10] * fx) * (1 - fy) + (dy[i01] * (1 - fx) + dy[i11] * fx) * fy;
        return [px + ox, py + oy, Math.hypot(ox, oy)];
      }

      function pluck(px, py, strength = 1) {
        const rad = Math.min(W, H) * 0.34;
        for (let j = 1; j < GY; j++) for (let i = 1; i < GX; i++) {
          const idx = j * (GX + 1) + i;
          const nx = i / GX * W - px, ny = j / GY * H - py, d = Math.hypot(nx, ny) + 1;
          if (d < rad) {
            const w = Math.sin((1 - d / rad) * Math.PI) * 780 * strength;
            vx[idx] += nx / d * w; vy[idx] += ny / d * w;
          }
        }
      }

      return {
        resize: layout,
        setText(s) { text = (s || elastic.words).slice(0, 16); layout(); },
        down(x, y) { pluck(x, y, 1.15); },
        frame(dt, t) {
          const cellW = W / GX, cellH = H / GY, maxD = Math.min(cellW, cellH) * 2.2;
          const active = P.on && performance.now() - P.last < 1600;
          const rad = Math.min(W, H) * 0.22, rad2 = rad * rad;
          const damp = Math.exp(-5.0 * dt);

          for (let j = 1; j < GY; j++) for (let i = 1; i < GX; i++) {
            const q = j * (GX + 1) + i;
            const avgX = (dx[q - 1] + dx[q + 1] + dx[q - GX - 1] + dx[q + GX + 1]) * 0.25;
            const avgY = (dy[q - 1] + dy[q + 1] + dy[q - GX - 1] + dy[q + GX + 1]) * 0.25;
            let ax = -92 * dx[q] + 165 * (avgX - dx[q]);
            let ay = -92 * dy[q] + 165 * (avgY - dy[q]);
            const wx = i * cellW, wy = j * cellH;
            if (active) {
              const rx = wx - P.x, ry = wy - P.y, d2 = rx * rx + ry * ry;
              if (d2 < rad2) {
                const fall = (1 - Math.sqrt(d2) / rad);
                const w = fall * fall;
                if (P.down) { ax -= rx * 28 * w; ay -= ry * 28 * w; }
                ax += clamp(P.vx * 1100, -2600, 2600) * w;
                ay += clamp(P.vy * 1100, -2600, 2600) * w;
              }
            } else if (!reduceMotion) {
              ax += Math.sin(i * 0.45 + t * 1.9) * Math.cos(j * 0.35 - t * 1.3) * 140;
              ay += Math.cos(i * 0.38 - t * 1.6) * Math.sin(j * 0.48 + t * 1.4) * 140;
            }
            vx[q] = (vx[q] + ax * dt) * damp;
            vy[q] = (vy[q] + ay * dt) * damp;
          }
          for (let j = 1; j < GY; j++) for (let i = 1; i < GX; i++) {
            const q = j * (GX + 1) + i;
            dx[q] += vx[q] * dt; dy[q] += vy[q] * dt;
            const m = Math.hypot(dx[q], dy[q]);
            if (m > maxD) { dx[q] *= maxD / m; dy[q] *= maxD / m; }
          }

          ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);

          /* proof membrane grid: subtly highlights high-tension cells in ultramarine */
          ctx.lineWidth = 1;
          ctx.strokeStyle = "rgba(14,16,21,.075)";
          ctx.beginPath();
          for (let j = 1; j < GY; j++) {
            for (let i = 0; i <= GX; i++) {
              const q = j * (GX + 1) + i, px = i * cellW + dx[q], py = j * cellH + dy[q];
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
          }
          for (let i = 1; i < GX; i++) {
            for (let j = 0; j <= GY; j++) {
              const q = j * (GX + 1) + i, px = i * cellW + dx[q], py = j * cellH + dy[q];
              if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
          }
          ctx.stroke();

          /* metric baseline & cap-height elastic hairlines */
          const { k, base } = lay;
          for (const [yv, col] of [[base, "rgba(43,54,245,.38)"], [base - F.cap * k, "rgba(14,16,21,.16)"], [base - F.xh * k, "rgba(14,16,21,.12)"]]) {
            ctx.beginPath();
            for (let s = 0; s <= 56; s++) {
              const [px, py] = fieldAt(s / 56 * W, yv);
              if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.strokeStyle = col; ctx.stroke();
          }

          for (const it of lay.items) {
            const rings = contoursOf(it.g, 20);
            let strainSum = 0, cnt = 0;
            ctx.beginPath();
            for (const ring of rings) {
              for (let i = 0; i < ring.length; i++) {
                const [gx, gy] = ring[i];
                const [px, py, st] = fieldAt(it.x + gx * k, it.y - gy * k);
                strainSum += st; cnt++;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
              }
              ctx.closePath();
            }
            const avgStrain = cnt ? strainSum / cnt : 0;
            const uMix = clamp((avgStrain - 6) / 38, 0, 0.72);
            ctx.fillStyle = uMix > 0.02 ? `rgb(${Math.round(14 + 29 * uMix)},${Math.round(16 + 38 * uMix)},${Math.round(21 + 224 * uMix)})` : INK;
            ctx.fill("evenodd");

            if (it.g.eyes.length) {
              const [ecx, ecy] = fieldAt(it.cx, it.cy);
              const near = P.on && Math.hypot(ecx - P.x, ecy - P.y) < lay.fs * 0.75;
              const stretched = avgStrain > 4.5;
              let o = stepEye(it.e, near || stretched, dt);
              if (stretched) o = Math.min(1.18, o * (1 + clamp(avgStrain / 90, 0, 0.16)));
              if (o > 0.02) {
                const pts = it.g.eyes.map(([ex, ey]) => fieldAt(it.x + ex * k, it.y - ey * k));
                const mx = (pts[0][0] + pts[1][0]) / 2, my = (pts[0][1] + pts[1][1]) / 2;
                const ang = pts.length === 2 ? Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) : 0;
                const restDist = pts.length === 2 ? Math.max(1, (it.g.eyes[1][0] - it.g.eyes[0][0]) * k) : 1;
                const curDist = pts.length === 2 ? Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) : 1;
                const stretchX = clamp(curDist / restDist, 0.72, 1.38);
                const [topX, topY] = fieldAt(mx, my - 20), [botX, botY] = fieldAt(mx, my + 20);
                const stretchY = clamp(Math.hypot(botX - topX, botY - topY) / 40, 0.72, 1.38);

                ctx.save();
                ctx.translate(mx, my);
                ctx.rotate(ang);
                ctx.scale(stretchX, stretchY);
                const localPts = pts.length === 2 ? [[-restDist / 2, 0], [restDist / 2, 0]] : [[0, 0]];
                const lookTarget = P.on ? [P.x, P.y] : null;
                GF.drawEyes(ctx, F, localPts, k, o, lookTarget ? (lx, ly) => {
                  const [gxL, gyL] = look(mx + lx, my + ly, lookTarget[0], lookTarget[1], lay.fs * 1.1);
                  const ca = Math.cos(-ang), sa = Math.sin(-ang);
                  return [gxL * ca - gyL * sa, gxL * sa + gyL * ca];
                } : null, "#FFFFFF", INK);
                ctx.restore();
              }
            }
          }
        }
      };
    }
  };

  /* ═════════ 11 · SLIT WAVE — precision optical louvers with ultramarine refraction ═════════ */
  const louvers = {
    id: "louvers", theme: "dark", words: "OPTIC",
    init() {
      const { ctx, size } = canvas2d();
      const N = 56;
      const strips = Array.from({ length: N }, () => ({ off: 0, v: 0 }));
      let text = louvers.words, vertical = false, lay = null, kick = 0;

      function layout() {
        size();
        const s = (text || louvers.words).trim() || "OPTIC";
        let fs = Math.min(H * 0.62, W * 0.84);
        const tw = F.measure(s) * fs / F.upm;
        if (tw > W * 0.84) fs *= W * 0.84 / tw;
        const k = fs / F.upm, w = F.measure(s) * k, x0 = (W - w) / 2, base = (H + F.cap * k * 0.82) / 2;
        const items = [];
        let pen = x0;
        for (const ch of s) {
          const g = F.glyph(ch); if (!g) continue;
          if (g.d) {
            const eyePts = g.eyes.map(([ex, ey]) => [pen + ex * k, base - ey * k]);
            const eyeY = eyePts.length ? eyePts.reduce((a, p) => a + p[1], 0) / eyePts.length : base - F.cap * k / 2;
            const eyeX = eyePts.length ? eyePts.reduce((a, p) => a + p[0], 0) / eyePts.length : pen + g.adv * k / 2;
            items.push({ g, x: pen, y: base, cx: pen + g.adv * k / 2, cy: base - F.cap * k / 2, eyePts, eyeX, eyeY, e: eyeState(), o: 0 });
          }
          pen += g.adv * k;
        }
        lay = { fs, k, x0, w, base, items, eyeMargin: F.eye.h * 0.85 * k };
      }

      return {
        resize: layout,
        setText(s) { text = (s || louvers.words).slice(0, 14); layout(); },
        down() {
          vertical = !vertical;
          kick = 1;
          strips.forEach((st, i) => { st.v += Math.sin(i / N * Math.PI * 3) * 620 * (i % 2 ? 1 : -1); });
        },
        frame(dt, t) {
          ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
          const span = vertical ? W : H, step = span / N;
          const active = P.on && performance.now() - P.last < 1800;
          const pPos = vertical ? P.x : P.y;
          const pVel = vertical ? P.vy : P.vx;
          const lensR = span * 0.19;
          kick = Math.max(0, kick - dt * 2.2);

          for (let i = 0; i < N; i++) {
            const st = strips[i], u = (i + 0.5) / N, cPos = (i + 0.5) * step;
            let tgt = 0;
            if (!reduceMotion) {
              const idleAmp = (active ? 0.32 : 1) * lay.fs * 0.085;
              tgt += Math.sin(u * Math.PI * 3.5 - t * 2.3) * idleAmp + Math.sin(u * Math.PI * 7 + t * 1.5) * idleAmp * 0.28;
            }
            if (active) {
              const d = (cPos - pPos) / lensR;
              if (Math.abs(d) < 2.2) {
                const env = Math.exp(-d * d * 1.65);
                tgt += d * env * lay.fs * 0.34 + clamp(pVel * 65, -lay.fs * 0.25, lay.fs * 0.25) * env;
              }
            }
            if (reduceMotion) { st.off = lerp(st.off, tgt, Math.min(1, dt * 14)); st.v = 0; }
            else {
              st.v += ((tgt - st.off) * 195 - st.v * 15.5) * dt;
              st.off += st.v * dt;
            }
          }

          /* update each glyph's eye state once per frame */
          const { k, items, eyeMargin } = lay;
          for (const it of items) {
            const idx = clamp(Math.floor((vertical ? it.eyeX : it.eyeY) / step), 0, N - 1);
            const sheared = Math.abs(strips[idx].off) > lay.fs * 0.045;
            const near = P.on && Math.hypot(it.cx - P.x, it.cy - P.y) < lay.fs * 0.85;
            it.o = stepEye(it.e, near || sheared || kick > 0.2, dt);
          }

          /* subtle architectural louver lines */
          for (let i = 0; i < N; i++) {
            const pos = Math.round(i * step), disp = Math.abs(strips[i].off);
            const hi = clamp(disp / (lay.fs * 0.18), 0, 1);
            ctx.fillStyle = hi > 0.15 ? `rgba(124,132,255,${(0.04 + hi * 0.18).toFixed(3)})` : "rgba(232,234,237,.04)";
            if (vertical) ctx.fillRect(pos, 0, 1, H); else ctx.fillRect(0, pos, W, 1);
          }

          const lookAt = P.on ? [P.x, P.y] : [W / 2 + Math.sin(t * 0.9) * W * 0.3, H / 2 + Math.cos(t * 0.7) * H * 0.25];

          for (let i = 0; i < N; i++) {
            const s0 = Math.round(i * step), s1 = Math.round((i + 1) * step), off = strips[i].off;
            if (s1 <= s0) continue;
            const cPos = (s0 + s1) * 0.5;
            ctx.save();
            ctx.beginPath();
            if (vertical) ctx.rect(s0, 0, s1 - s0, H); else ctx.rect(0, s0, W, s1 - s0);
            ctx.clip();

            const ox = vertical ? 0 : off, oy = vertical ? off : 0;

            /* ultramarine registration prism echo behind actively sheared strips */
            if (Math.abs(off) > 1.4) {
              ctx.fillStyle = ULTRA;
              const ex = ox * 1.34, ey = oy * 1.34;
              for (const it of items) {
                ctx.save(); ctx.translate(it.x + ex, it.y + ey); ctx.scale(k, -k); ctx.fill(it.g._p); ctx.restore();
              }
            }

            ctx.fillStyle = PAPER;
            for (const it of items) {
              ctx.save(); ctx.translate(it.x + ox, it.y + oy); ctx.scale(k, -k); ctx.fill(it.g._p); ctx.restore();
            }

            for (const it of items) {
              if (it.o <= 0.02 || !it.eyePts.length) continue;
              const eCoord = (vertical ? it.eyeX : it.eyeY) + (vertical ? ox : oy);
              if (Math.abs(cPos - eCoord) > step + eyeMargin) continue;
              const pts = it.eyePts.map(([px, py]) => [px + ox, py + oy]);
              GF.drawEyes(ctx, F, pts, k, it.o, (sx, sy) => look(sx, sy, lookAt[0], lookAt[1], lay.fs * 1.2), "#FFFFFF", INK);
            }
            ctx.restore();
          }
        }
      };
    }
  };

  function fallbackNote() {
    const d = document.createElement("div"); d.className = "pg-fallback mono"; d.textContent = "—"; stage.appendChild(d);
    return { resize() {}, setText() {}, frame() {}, destroy() { d.remove(); } };
  }

  /* ═════════ room: switching, input, pointer ═════════ */
  const FX = [watchers, blocks, dust, gravity, contours, trail, field, kaleido, cylinder, elastic, louvers];
  const input = $("#pgText"), list = $("#pgList");
  let cur = -1, inst = null;

  function renderList() {
    list.innerHTML = "";
    FX.forEach((fx, i) => {
      const b = document.createElement("button"); b.type = "button";
      b.innerHTML = `<i>${String(i + 1).padStart(2, "0")}</i><span></span>`;
      $("span", b).textContent = t("fx." + fx.id);
      b.setAttribute("aria-current", i === cur);
      b.addEventListener("click", () => go(i));
      list.appendChild(b);
    });
  }
  function labels() {
    const fx = FX[cur];
    $("#pgIdx").textContent = `${String(cur + 1).padStart(2, "0")} / ${String(FX.length).padStart(2, "0")}`;
    $("#pgName").textContent = t("fx." + fx.id);
    $("#pgHint").textContent = t("hint." + fx.id);
    input.placeholder = fx.words;
    $$("button", list).forEach((b, i) => b.setAttribute("aria-current", i === cur));
  }
  function go(i, push = true) {
    i = (i + FX.length) % FX.length;
    if (i === cur) return;
    if (inst && inst.destroy) inst.destroy();
    stage.querySelectorAll("canvas, .pg-field, .pg-fallback").forEach(n => n.remove());
    cur = i;
    const fx = FX[i];
    document.body.dataset.theme = fx.theme;
    inst = fx.init();
    inst.resize();
    if (input.value.trim()) inst.setText(input.value.trim());
    labels();
    if (push) history.replaceState(null, "", "#" + fx.id);
  }

  input.addEventListener("input", () => inst && inst.setText(input.value.trim()));
  input.addEventListener("keydown", e => { if (e.key === "Enter") input.blur(); });
  $("#pgPrev").addEventListener("click", () => go(cur - 1));
  $("#pgNext").addEventListener("click", () => go(cur + 1));
  addEventListener("keydown", e => {
    if (e.target === input || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight") go(cur + 1);
    else if (e.key === "ArrowLeft") go(cur - 1);
  });
  addEventListener("hashchange", () => { const i = FX.findIndex(f => "#" + f.id === location.hash); if (i >= 0) go(i, false); });

  const toLocal = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener("pointermove", e => {
    const [x, y] = toLocal(e), now = performance.now();
    if (P.on) { const dtm = Math.max(1, now - P.last); P.vx = (x - P.x) / dtm; P.vy = (y - P.y) / dtm; }
    P.x = x; P.y = y; P.on = true; P.last = now;
  });
  stage.addEventListener("pointerdown", e => {
    const [x, y] = toLocal(e); P.x = x; P.y = y; P.on = true; P.down = true; P.last = performance.now();
    stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
    if (inst && inst.down) inst.down(x, y);
  });
  const up = e => { P.down = false; if (inst && inst.up) inst.up(); if (e && e.pointerType === "touch") setTimeout(() => { if (!P.down) P.on = false; }, 1200); };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") P.on = false; });

  function resize() { W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(devicePixelRatio || 1, 2); if (inst) inst.resize(); }
  addEventListener("resize", () => { clearTimeout(resize._h); resize._h = setTimeout(resize, 120); });
  document.addEventListener("langchange", () => { renderList(); if (cur >= 0) labels(); });

  let last = performance.now(), time = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    if (inst && !document.hidden) inst.frame(dt, time);
    requestAnimationFrame(loop);
  }

  Promise.all([GF.load("fonts/oculi.json"), fontsReady]).then(([f]) => {
    F = f;
    W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(devicePixelRatio || 1, 2);
    renderList();
    const start = Math.max(0, FX.findIndex(fx => "#" + fx.id === location.hash));
    go(start, false);
    requestAnimationFrame(loop);
  });
})();
