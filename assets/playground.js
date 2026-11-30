/* ═════════════ PLAYGROUND page ═════════════ */
/* ═════════════ 03a · BLOCK TYPE — tetromino assembly ═════════════ */
const Tetris = (function () {
  const host = $("#tetrisHost"), cv = $("#tetrisCanvas"), ctx = cv.getContext("2d");
  const nextCv = $("#tNext"), nctx = nextCv.getContext("2d");
  /* colour by tetromino type, a ramp from proof paper to ultramarine */
  const TYPE_COL = { I: "#F5F6F8", O: "#D3D7DE", L: "#A3A9B7", J: "#6A7183", T: "#2B36F5", S: "#7C84FF", Z: "#BFC3FF", "·": "#3A3F4C" };
  const SHAPES = { I: [[0,0],[1,0],[2,0],[3,0]], O: [[0,0],[1,0],[0,1],[1,1]], T: [[0,0],[1,0],[2,0],[1,1]], S: [[1,0],[2,0],[0,1],[1,1]], Z: [[0,0],[1,0],[1,1],[2,1]], L: [[0,0],[0,1],[0,2],[1,2]], J: [[1,0],[1,1],[1,2],[0,2]] };
  const keyOf = cells => { const mc = Math.min(...cells.map(p => p[0])), mr = Math.min(...cells.map(p => p[1])); return cells.map(([c, r]) => [c - mc, r - mr]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(p => p.join(",")).join(";"); };
  const SHAPE_KEY = {};
  for (const [name, cells] of Object.entries(SHAPES)) { let cur = cells; for (let q = 0; q < 4; q++) { SHAPE_KEY[keyOf(cur)] = name; cur = cur.map(([c, r]) => [-r, c]); } }
  const typeOf = cells => cells.length === 4 ? (SHAPE_KEY[keyOf(cells)] || "·") : "·";
  const WORD_SETS = { en: ["FONT", "TYPE", "Aa", "GLYPH"], zh: ["字体", "永", "方块", "像素"] };
  let WORDS = WORD_SETS[LANG];
  let W = 0, H = 0, DPR = 1, cell = 12, cols = 0, rows = 0, ox = 0, oy = 0;
  let pieces = [], target = null, phase = "idle", clock = 0, buildEnd = 0, lines = 0, wordIdx = 0, word = "FONT";
  let speed = 1, stepMode = true, loop = true, holdUntil = 0, clearRows = [], clearStart = 0, gridCv = null;

  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cell = Math.round(clamp(W / 74, 7, 14));
    cols = Math.floor(W / cell); rows = Math.floor((H - 70) / cell);
    ox = Math.floor((W - cols * cell) / 2); oy = Math.floor((H - rows * cell) / 2) + 6;
    gridCv = document.createElement("canvas"); gridCv.width = cv.width; gridCv.height = cv.height;
    const g = gridCv.getContext("2d"); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = "rgba(232,234,237,.045)";
    for (let c = 0; c <= cols; c++) g.fillRect(ox + c * cell, oy, 1, rows * cell);
    for (let r = 0; r <= rows; r++) g.fillRect(ox, oy + r * cell, cols * cell, 1);
  }

  /* rasterise the word onto the well grid (coverage-averaged) */
  function raster(text) {
    const S = 4, c = document.createElement("canvas"); c.width = cols * S; c.height = rows * S;
    const x = c.getContext("2d");
    const cjk = isCJK(text);
    const font = s => cjk ? `900 ${s}px "Noto Serif SC", serif` : `800 ${s}px "Bricolage Grotesque", sans-serif`;
    let size = rows * S * (cjk ? 0.74 : 0.86);
    x.font = font(size);
    let m = x.measureText(text);
    const maxW = cols * S * 0.9;
    if (m.width > maxW) { size *= maxW / m.width; x.font = font(size); m = x.measureText(text); }
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
    x.fillText(text, (c.width - m.width) / 2, (c.height + asc - desc) / 2);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const grid = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      let sum = 0;
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) sum += d[((r * S + yy) * c.width + q * S + xx) * 4 + 3];
      grid[r * cols + q] = sum / (S * S * 255) > (cjk ? 0.3 : 0.5) ? 1 : 0;
    }
    return grid;
  }

  /* split filled cells into connected 4-cell pieces, bottom-up. Any connected
     group of four cells is one of the seven tetrominoes. */
  function decompose(grid) {
    const own = new Int32Array(cols * rows).fill(-1);
    const out = [];
    for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
      const id = r * cols + c;
      if (!grid[id] || own[id] >= 0) continue;
      const pc = [[c, r]]; own[id] = out.length;
      while (pc.length < 4) {
        const cand = [];
        for (const [cc, rr] of pc) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = cc + dc, nr = rr + dr;
          if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
          const nid = nr * cols + nc;
          if (grid[nid] && own[nid] < 0) cand.push([nc, nr]);
        }
        if (!cand.length) break;
        cand.sort((a, b) => (b[1] - a[1]) + (Math.random() - 0.5) * 1.6);
        const [nc, nr] = cand[0]; own[nr * cols + nc] = out.length; pc.push([nc, nr]);
      }
      out.push(pc);
    }
    return out;
  }

  function build(text) {
    word = (text || "FONT").trim().slice(0, 10) || "FONT";
    if (!cols) resize();
    target = raster(word);
    const groups = decompose(target);
    groups.sort((a, b) => Math.max(...b.map(p => p[1])) - Math.max(...a.map(p => p[1])) || Math.min(...a.map(p => p[0])) - Math.min(...b.map(p => p[0])));
    const n = groups.length;
    const interval = Math.min(0.03, 2.1 / Math.max(1, n));
    pieces = groups.map((cells, i) => {
      const maxR = Math.max(...cells.map(p => p[1]));
      const fall = maxR + 3 + Math.floor(Math.random() * 4);
      const roll = Math.random();
      return {
        cells, pivot: cells[Math.min(1, cells.length - 1)],
        type: typeOf(cells), color: TYPE_COL[typeOf(cells)],
        t0: i * interval, dur: 0.22 + fall * 0.0105, fall,
        rot: cells.length === 4 ? (roll < 0.35 ? 0 : roll < 0.7 ? 1 : roll < 0.9 ? 3 : 2) : 0,
        sx: Math.random() < 0.5 ? 0 : Math.round((Math.random() - 0.5) * 6)
      };
    });
    buildEnd = pieces.length ? pieces[pieces.length - 1].t0 + pieces[pieces.length - 1].dur : 0;
    clock = 0; phase = "build";
    $("#tCells").textContent = target.reduce((a, b) => a + b, 0);
    const counts = {}; pieces.forEach(p => counts[p.type] = (counts[p.type] || 0) + 1);
    $("#tLegend").innerHTML = ["I", "O", "T", "S", "Z", "L", "J", "·"].filter(k => counts[k]).map(k => `<span><i style="background:${TYPE_COL[k]}"></i>${k === "·" ? t("hud.frag") : k} ${counts[k]}</span>`).join("");
  }

  const rotate = (dc, dr, q) => { for (let i = 0; i < q; i++) [dc, dr] = [-dr, dc]; return [dc, dr]; };

  function drawCell(c, r, color, flash, alpha = 1) {
    const x = ox + c * cell, y = oy + r * cell, s = cell - 1;
    if (y + s < 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color; ctx.fillRect(x, y, s, s);
    ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(x, y, s, 1); ctx.fillRect(x, y, 1, s);
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect(x, y + s - 1, s, 1); ctx.fillRect(x + s - 1, y, 1, s);
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(x, y, s, s); }
    ctx.globalAlpha = 1;
  }

  function drawNext(idx) {
    const w = nextCv.width, h = nextCv.height;
    nctx.clearRect(0, 0, w, h);
    const up = pieces.slice(idx, idx + 3); const cs = 12; let x = 4;
    for (const p of up) {
      const minC = Math.min(...p.cells.map(q => q[0])), minR = Math.min(...p.cells.map(q => q[1]));
      const maxC = Math.max(...p.cells.map(q => q[0])), maxR = Math.max(...p.cells.map(q => q[1]));
      const yy = (h - (maxR - minR + 1) * cs) / 2;
      nctx.fillStyle = p.color;
      for (const [c, r] of p.cells) nctx.fillRect(x + (c - minC) * cs, yy + (r - minR) * cs, cs - 2, cs - 2);
      x += (maxC - minC + 1) * cs + 14;
    }
  }

  let lastNext = -1;
  function frame(dt) {
    const sdt = dt * speed;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (gridCv) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(gridCv, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    if (!target) return;
    if (phase === "build" || phase === "hold") clock += sdt;

    // ghost of the final shape
    if (phase === "build") {
      ctx.fillStyle = "rgba(124,132,255,.07)";
      for (let i = 0; i < target.length; i++) if (target[i]) ctx.fillRect(ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell, cell - 1, cell - 1);
    }

    let landed = 0, nextIdx = pieces.length;
    const clearing = phase === "clear";
    const ct = clearing ? (performance.now() / 1000 - clearStart) : 0;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      const lt = clock - p.t0;
      if (lt < 0) { if (i < nextIdx) nextIdx = i; continue; }
      const prog = Math.min(1, lt / p.dur);
      if (prog >= 1) landed++;
      const g = prog * prog;
      let dy = (1 - g) * p.fall;
      if (stepMode) dy = Math.ceil(dy);
      const q = p.rot - Math.floor(Math.min(1, prog / 0.62) * p.rot);
      const rq = q % 4;
      let sx = p.sx * (1 - Math.min(1, prog / 0.7));
      sx = stepMode ? Math.round(sx) : sx;
      const flash = prog >= 1 ? Math.max(0, 0.85 - (lt - p.dur) * 5) : 0;
      for (const [c, r] of p.cells) {
        let cc = c, rr = r;
        if (rq) { const [dc, dr] = rotate(c - p.pivot[0], r - p.pivot[1], rq); cc = p.pivot[0] + dc; rr = p.pivot[1] + dr; }
        cc += sx; rr -= dy;
        if (clearing) {
          const k = clearRows.indexOf(r);
          const at = k * 0.022;
          if (ct > at + 0.09) continue;
          drawCell(cc, rr, p.color, ct > at ? 0.95 : 0);
        } else drawCell(cc, rr, p.color, flash);
      }
    }
    if (nextIdx !== lastNext) { lastNext = nextIdx; drawNext(nextIdx); }
    $("#tPieces").textContent = `${landed} / ${pieces.length}`;
    if (phase === "build") $("#tTime").textContent = Math.min(clock, buildEnd).toFixed(2) + "s";

    if (phase === "build" && landed === pieces.length) { phase = "hold"; holdUntil = clock + 1.9; }
    if (phase === "hold" && loop && !reduceMotion && clock > holdUntil) {
      phase = "clear"; clearStart = performance.now() / 1000;
      const set = new Set(); pieces.forEach(p => p.cells.forEach(c => set.add(c[1])));
      clearRows = [...set].sort((a, b) => b - a);
    }
    if (clearing && ct > clearRows.length * 0.022 + 0.12) {
      lines += clearRows.length; $("#tLines").textContent = lines;
      wordIdx = (wordIdx + 1) % WORDS.length;
      const custom = $("#tInput").value.trim();
      build(wordIdx === 0 && custom ? custom : WORDS[wordIdx]);
    }
  }

  const loopCtl = visibleLoop(host, frame);
  addEventListener("resize", () => { clearTimeout(resize._h); resize._h = setTimeout(() => { resize(); build(word); }, 180); });

  // controls
  const go = () => { wordIdx = 0; build($("#tInput").value); };
  $("#tBuild").addEventListener("click", go);
  $("#tInput").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  const chips = $("#tChips");
  const buildChips = () => { chips.innerHTML = ""; WORDS.forEach(w => { const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = w; c.addEventListener("click", () => { $("#tInput").value = w; go(); }); chips.appendChild(c); }); };
  buildChips(); $("#tInput").value = WORDS[0];
  document.addEventListener("langchange", () => { WORDS = WORD_SETS[LANG]; buildChips(); $("#tInput").value = WORDS[0]; wordIdx = 0; if (cols) build(WORDS[0]); });
  $("#tSpeed").addEventListener("input", e => { speed = +e.target.value; $("#tSpeedOut").textContent = speed.toFixed(1) + "×"; });
  $("#tStep").addEventListener("change", e => stepMode = e.target.checked);
  $("#tLoop").addEventListener("change", e => { loop = e.target.checked; });

  fontsReady.then(() => { resize(); build(WORDS[0]); });
  return { setEnabled: v => loopCtl.setEnabled(v), rebuild: () => { resize(); build(word); } };
})();


/* ═════════════ 03b · GLYPH DUST — Three.js point cloud ═════════════ */
const Dust = (function () {
  const host = $("#dustHost"), cv = $("#dustCanvas");
  if (!window.THREE) return { setEnabled() {}, rebuild() {} };
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true }); } catch (e) { return { setEnabled() {}, rebuild() {} }; }
  const DPR = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR); renderer.setClearColor(0x000000, 0);
  const N = innerWidth < 700 ? 4200 : 7000;
  $("#dCount").textContent = N.toLocaleString("en-US");
  const scene = new THREE.Scene();
  let cam = new THREE.OrthographicCamera(0, 1, 0, 1, -10, 10);
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 2), tgt = new Float32Array(N * 2), spd = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3); aPos.setUsage(THREE.DynamicDrawUsage);
  const aSpd = new THREE.BufferAttribute(spd, 1); aSpd.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos); geo.setAttribute("aSpeed", aSpd); geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false,
    uniforms: { uSize: { value: 2.3 }, uDpr: { value: DPR }, uA: { value: new THREE.Color("#E8EAED") }, uB: { value: new THREE.Color("#7C84FF") } },
    vertexShader: `attribute float aSpeed; attribute float aSeed; uniform float uSize; uniform float uDpr; varying float vS; varying float vSeed;
      void main(){ vS = aSpeed; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uSize * uDpr * (0.65 + aSeed * 0.7) * (1.0 + min(aSpeed * 0.05, 0.6)); }`,
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; varying float vS; varying float vSeed;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.15, d); vec3 col = mix(uA, uB, clamp(vS * 0.09 + step(0.93, vSeed) * 0.8, 0.0, 1.0));
        gl_FragColor = vec4(col, a * (0.55 + vSeed * 0.45)); }`
  });
  scene.add(new THREE.Points(geo, mat));

  let W = 1, H = 1, flow = 0.35, chaos = 0, mx = -1e4, my = -1e4, lastMove = -1e9, word = "永", wordI = 0, cycle = true, cycleT = 0;
  const WORD_SETS = { en: ["Aa", "&", "Type", "g", "Fontasy"], zh: ["永", "字体", "墨", "山水", "幻"] };
  let WORDS = WORD_SETS[LANG];

  function sample(text) {
    const c = document.createElement("canvas"); c.width = Math.round(W); c.height = Math.round(H);
    const x = c.getContext("2d");
    const cjk = isCJK(text);
    const font = s => cjk ? `900 ${s}px "Noto Serif SC", serif` : `800 ${s}px "Bricolage Grotesque", sans-serif`;
    let size = H * (cjk ? 0.72 : 0.78);
    x.font = font(size); let m = x.measureText(text);
    if (m.width > W * 0.86) { size *= W * 0.86 / m.width; x.font = font(size); m = x.measureText(text); }
    x.fillStyle = "#fff";
    x.fillText(text, (W - m.width) / 2, (H + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const d = x.getImageData(0, 0, c.width, c.height).data, pts = [];
    for (let y = 0; y < c.height; y += 2) for (let xx = 0; xx < c.width; xx += 2) if (d[(y * c.width + xx) * 4 + 3] > 140) pts.push(xx, y);
    // shuffle pairs
    for (let i = pts.length / 2 - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i * 2], pts[j * 2]] = [pts[j * 2], pts[i * 2]]; [pts[i * 2 + 1], pts[j * 2 + 1]] = [pts[j * 2 + 1], pts[i * 2 + 1]]; }
    return pts;
  }
  function form(text) {
    word = (text || "永").trim().slice(0, 10) || "永";
    $("#dWord").textContent = word;
    const pts = sample(word), n = pts.length / 2;
    if (!n) return;
    for (let i = 0; i < N; i++) { const k = i % n; tgt[i * 2] = pts[k * 2] + (Math.random() - 0.5) * 1.6; tgt[i * 2 + 1] = pts[k * 2 + 1] + (Math.random() - 0.5) * 1.6; }
    chaos = 1;
  }
  function scatter(px, py) {
    for (let i = 0; i < N; i++) {
      const dx = pos[i * 3] - px, dy = pos[i * 3 + 1] - py, d = Math.hypot(dx, dy) + 1;
      const f = 2600 / (d + 40);
      vel[i * 2] += dx / d * f * (0.5 + Math.random()); vel[i * 2 + 1] += dy / d * f * (0.5 + Math.random());
    }
    chaos = 0.8;
  }
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H, false);
    cam = new THREE.OrthographicCamera(0, W, 0, H, -10, 10);
    const first = !pos[0] && !pos[1];
    if (first) for (let i = 0; i < N; i++) { pos[i * 3] = Math.random() * W; pos[i * 3 + 1] = Math.random() * H; }
  }

  function frame(dt, t) {
    const k = 30 * (1 - chaos * 0.85);  // spring
    const damp = Math.exp(-8.5 * dt);
    const fl = flow * (80 + chaos * 900);
    const R = 110, R2 = R * R, hasM = performance.now() - lastMove < 1200;
    for (let i = 0; i < N; i++) {
      const ix = i * 3, iv = i * 2;
      let x = pos[ix], y = pos[ix + 1];
      let ax = (tgt[iv] - x) * k, ay = (tgt[iv + 1] - y) * k;
      // cheap curl-like flow
      const a = Math.sin(y * 0.011 + t * 0.9 + seed[i] * 6.28) + Math.cos(x * 0.008 - t * 0.7);
      const b = Math.cos(x * 0.012 - t * 0.8 + seed[i] * 3.1) - Math.sin(y * 0.009 + t * 0.6);
      ax += a * fl; ay += b * fl;
      if (hasM) {
        const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const d = Math.sqrt(d2) + 0.01, f = (1 - d / R) * 9000; ax += dx / d * f; ay += dy / d * f; }
      }
      let vx = (vel[iv] + ax * dt) * damp, vy = (vel[iv + 1] + ay * dt) * damp;
      vel[iv] = vx; vel[iv + 1] = vy;
      pos[ix] = x + vx * dt; pos[ix + 1] = y + vy * dt;
      spd[i] = Math.hypot(vx, vy) * 0.05;
    }
    chaos = Math.max(0, chaos - dt * 0.9);
    aPos.needsUpdate = true; aSpd.needsUpdate = true;
    renderer.render(scene, cam);
    if (cycle && !reduceMotion) {
      cycleT += dt;
      if (cycleT > 4.2) { cycleT = 0; wordI = (wordI + 1) % WORDS.length; form(WORDS[wordI]); }
    }
  }

  host.addEventListener("pointermove", e => { const r = host.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; lastMove = performance.now(); });
  host.addEventListener("pointerdown", e => { const r = host.getBoundingClientRect(); scatter(e.clientX - r.left, e.clientY - r.top); cycleT = 0; });
  const loopCtl = visibleLoop(host, frame);
  const go = () => { cycleT = -4; form($("#dInput").value); };
  $("#dForm").addEventListener("click", go);
  $("#dInput").addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  const buildChips = () => { $("#dChips").innerHTML = ""; WORDS.forEach(w => { const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = w; c.addEventListener("click", () => { $("#dInput").value = w; go(); }); $("#dChips").appendChild(c); }); };
  buildChips(); $("#dInput").value = WORDS[0];
  document.addEventListener("langchange", () => { WORDS = WORD_SETS[LANG]; buildChips(); $("#dInput").value = WORDS[0]; wordI = 0; cycleT = 0; if (ready) form(WORDS[0]); });
  $("#dFlow").addEventListener("input", e => { flow = +e.target.value; $("#dFlowOut").textContent = flow.toFixed(2); });
  $("#dLoop").addEventListener("change", e => cycle = e.target.checked);
  addEventListener("resize", () => { clearTimeout(resize._h); resize._h = setTimeout(() => { if (host.clientWidth) { resize(); form(word); } }, 180); });

  let ready = false;
  const init = () => { if (ready || !host.clientWidth) return; ready = true; resize(); form(WORDS[0]); };
  fontsReady.then(init);
  return { setEnabled(v) { if (v) init(); loopCtl.setEnabled(v); }, rebuild() { ready = false; init(); } };
})();


/* ═════════════ 03c · WEIGHT FIELD — variable font axes ═════════════ */
const Field = (function () {
  const host = $("#vfHost"), box = $("#vfText"), read = $("#vfRead");
  let spans = [], R = 260, invert = false, mx = -1e4, my = -1e4, last = -1e9, gt = 0;
  function set(text) {
    box.innerHTML = ""; spans = [];
    for (const ch of text) {
      const s = document.createElement("span");
      s.textContent = ch === " " ? " " : ch;
      s._cjk = isCJK(ch); if (s._cjk) s.style.fontFamily = "var(--f-cjk)";
      box.appendChild(s); spans.push(s);
    }
  }
  function frame(dt) {
    const r = host.getBoundingClientRect();
    let x = mx, y = my;
    if (performance.now() - last > 2400 && !reduceMotion) {
      gt += dt; const tb = box.getBoundingClientRect(); x = tb.left - r.left + tb.width * (0.5 + 0.5 * Math.sin(gt * 0.8)); y = tb.top - r.top + tb.height * (0.5 + 0.45 * Math.sin(gt * 1.6));
    }
    let maxT = 0, rec = null;
    for (const s of spans) {
      const b = s.getBoundingClientRect();
      const cx = b.left - r.left + b.width / 2, cy = b.top - r.top + b.height / 2;
      const d = Math.hypot(cx - x, (cy - y) * 1.3);
      let tt = clamp(1 - d / R, 0, 1); tt = tt * tt * (3 - 2 * tt);
      if (invert) tt = 1 - tt;
      const prev = s._t || 0; const v = lerp(prev, tt, Math.min(1, dt * 10)); s._t = v;
      const cjk = s._cjk, w = Math.round(200 + (cjk ? 700 : 600) * v), wd = (75 + 25 * v).toFixed(1), op = Math.round(96 - 60 * v);
      s.style.fontVariationSettings = `"wght" ${w}, "wdth" ${wd}, "opsz" ${op}`;
      s.style.setProperty("--t", v.toFixed(3));
      if (v >= maxT) { maxT = v; rec = [w, wd]; }
    }
    if (rec) read.textContent = t("field.read", { w: rec[0], d: rec[1] });
  }
  host.addEventListener("pointermove", e => { const r = host.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; last = performance.now(); });
  host.addEventListener("pointerleave", () => { last = performance.now() - 2000; });
  const loopCtl = visibleLoop(host, frame);
  $("#vfInput").addEventListener("input", e => set(e.target.value || " "));
  const SETS = { en: ["Pull the weight", "Variable", "Hamburgefonstiv", "Fontasy"], zh: ["字重随心", "可变字体", "轻重缓急", "山高水长"] };
  const buildChips = () => { $("#vfChips").innerHTML = ""; SETS[LANG].forEach(w => { const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = w; c.addEventListener("click", () => { $("#vfInput").value = w; set(w); }); $("#vfChips").appendChild(c); }); };
  buildChips();
  document.addEventListener("langchange", () => { buildChips(); $("#vfInput").value = SETS[LANG][0]; set(SETS[LANG][0]); });
  $("#vfRadius").addEventListener("input", e => { R = +e.target.value; $("#vfRadiusOut").textContent = R + "px"; });
  $("#vfInvert").addEventListener("change", e => invert = e.target.checked);
  $("#vfInput").value = SETS[LANG][0]; set(SETS[LANG][0]);
  return { setEnabled: v => loopCtl.setEnabled(v) };
})();

/* ═════════════ effect tabs ═════════════ */
(function tabs() {
  const fx = { tetris: Tetris, particles: Dust, field: Field };
  function show(name) {
    $$(".fx-tab").forEach(tb => tb.setAttribute("aria-selected", tb.dataset.fx === name));
    $$("[data-fxstage]").forEach(s => s.hidden = s.dataset.fxstage !== name);
    Object.entries(fx).forEach(([k, v]) => v.setEnabled(k === name));
  }
  $$(".fx-tab").forEach(tb => tb.addEventListener("click", () => show(tb.dataset.fx)));
  show("tetris");
})();
