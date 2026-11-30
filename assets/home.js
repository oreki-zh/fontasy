/* ═════════════ HOME · "Ink-lens" refraction shader ═════════════
   The word is drawn, with its real metric lines, into a canvas texture.
   A ping-pong fluid trail follows the cursor; its velocity bends the texture,
   shifting R, G and B by different amounts like light through a lens.
   Words dissolve into each other along a noise front. */
(function hero() {
  const host = $("#home"), canvas = $("#heroCanvas");
  if (!host) return;
  if (!window.THREE) { host.classList.add("no-gl"); return; }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" }); }
  catch (e) { host.classList.add("no-gl"); return; }
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR);

  const W_FONT = {
    bric: { font: s => `800 ${s}px "Bricolage Grotesque", sans-serif`, label: "Bricolage Grotesque 800", track: -0.035 },
    noto: { font: s => `900 ${s}px "Noto Serif SC", serif`, label: "Noto Serif SC 900", track: 0.02 },
    news: { font: s => `italic 400 ${s}px "Newsreader", serif`, label: "Newsreader Italic 400", track: -0.02 }
  };
  const WORD_SETS = {
    en: [{ text: "Fontasy", ...W_FONT.bric }, { text: "Prompted.", ...W_FONT.news }, { text: "Glyphs", ...W_FONT.bric }],
    zh: [{ text: "字体幻想", ...W_FONT.noto }, { text: "Fontasy", ...W_FONT.bric }, { text: "永字八法", ...W_FONT.noto }]
  };
  let WORDS = WORD_SETS[LANG];

  const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const SIM = `precision highp float; varying vec2 vUv;
    uniform sampler2D uPrev; uniform vec2 uMouse; uniform vec2 uVel; uniform float uAspect; uniform float uStrength; uniform float uRadius;
    void main(){
      vec4 p = texture2D(uPrev, vUv);
      vec4 a = texture2D(uPrev, vUv - p.rg * 0.85);
      a.rg *= 0.962; a.b *= 0.968;
      vec2 d = vUv - uMouse; d.x *= uAspect;
      float g = exp(-dot(d, d) / uRadius);
      a.rg += uVel * g;
      a.b = min(a.b + g * uStrength, 1.0);
      gl_FragColor = vec4(a.rgb, 1.0);
    }`;
  const OUT = `precision highp float; varying vec2 vUv;
    uniform sampler2D uTrail; uniform sampler2D uA; uniform sampler2D uB;
    uniform float uMix; uniform float uTime; uniform float uAspect; uniform vec2 uPx;
    uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uAccent;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
    float maskAt(vec2 uv, float k){ return mix(texture2D(uA, uv).r, texture2D(uB, uv).r, k); }
    void main(){
      vec4 t = texture2D(uTrail, vUv);
      float bx = texture2D(uTrail, vUv + vec2(uPx.x, 0.0)).b - texture2D(uTrail, vUv - vec2(uPx.x, 0.0)).b;
      float by = texture2D(uTrail, vUv + vec2(0.0, uPx.y)).b - texture2D(uTrail, vUv - vec2(0.0, uPx.y)).b;
      vec2 grad = vec2(bx, by);
      float n = fbm(vUv * vec2(uAspect, 1.0) * 2.4 + vec2(0.0, uTime * 0.04)) * 0.75 + vUv.x * 0.25;
      float e = uMix * 1.5 - 0.25;
      float k = smoothstep(n - 0.06, n + 0.06, e);
      float edge = k * (1.0 - k) * 4.0;
      vec2 off = t.rg * 2.6 - grad * 0.22 + vec2(0.0, edge * 0.012);
      float mr = maskAt(vUv + off * 1.00, k);
      float mg = maskAt(vUv + off * 1.22, k);
      float mb = maskAt(vUv + off * 1.46, k);
      vec3 col = mix(uPaper, uInk, vec3(mr, mg, mb));
      float heat = clamp(t.b * 1.35, 0.0, 1.0);
      float mm = max(max(mr, mg), mb);
      col = mix(col, uAccent, heat * smoothstep(0.35, 1.0, mm) * 0.9);
      col = mix(col, uAccent, edge * mm);
      col += (1.0 - mm) * heat * 0.01;
      gl_FragColor = vec4(col, 1.0);
    }`;

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  scene.add(quad);

  const rtType = (renderer.capabilities.isWebGL2 || renderer.extensions.get("OES_texture_half_float")) ? THREE.HalfFloatType : THREE.FloatType;
  const mkRT = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: rtType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
  let rtA = mkRT(4, 4), rtB = mkRT(4, 4);

  const mkTex = c => { const tx = new THREE.CanvasTexture(c); tx.minFilter = THREE.LinearFilter; tx.magFilter = THREE.LinearFilter; tx.generateMipmaps = false; return tx; };
  let texA = mkTex(document.createElement("canvas")), texB = mkTex(document.createElement("canvas"));

  const col = h => new THREE.Color(h);
  const simMat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: SIM,
    uniforms: { uPrev: { value: null }, uMouse: { value: new THREE.Vector2(-9, -9) }, uVel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uStrength: { value: 0 }, uRadius: { value: 0.0022 } }
  });
  const outMat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: OUT,
    uniforms: {
      uTrail: { value: null }, uA: { value: texA }, uB: { value: texB }, uMix: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uPx: { value: new THREE.Vector2() },
      uPaper: { value: col("#E8EAED") }, uInk: { value: col("#0E1015") }, uAccent: { value: col("#2B36F5") }
    }
  });

  let W = 1, H = 1, cur = 0, wordB = 1;
  const boxes = {}, metrics = {};

  /* draw a word with its metric guides; record glyph boxes for the readout */
  function drawWord(c, wi) {
    const word = WORDS[wi];
    const ctx = c.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const w = W, h = H, narrow = w < 700;
    let size = Math.min(h * (narrow ? 0.30 : 0.40), w * 0.34);
    ctx.font = word.font(size);
    const measure = () => { let tot = 0; for (const ch of word.text) tot += ctx.measureText(ch).width + size * word.track; return tot - size * word.track; };
    let tw = measure();
    const maxW = w * (narrow ? 0.92 : 0.86);
    if (tw > maxW) { size *= maxW / tw; ctx.font = word.font(size); tw = measure(); }
    const base = h * (narrow ? 0.52 : 0.58);
    const m = ch => ctx.measureText(ch);
    const xh = m("x").actualBoundingBoxAscent, cap = m("H").actualBoundingBoxAscent;
    const asc = m("d").actualBoundingBoxAscent, desc = m("p").actualBoundingBoxDescent;
    const cjkTop = m("字").actualBoundingBoxAscent, cjkBot = m("字").actualBoundingBoxDescent;
    const x0 = (w - tw) / 2;
    const u = v => Math.round(v / size * 1000);
    const guides = isCJK(word.text)
      ? [[t("metric.emTop"), base - cjkTop], [t("metric.baseline"), base], [t("metric.emBottom"), base + cjkBot]]
      : [[`${t("metric.ascender")} ${u(asc)}`, base - asc], [`${t("metric.cap")} ${u(cap)}`, base - cap], [`${t("metric.x")} ${u(xh)}`, base - xh], [`${t("metric.baseline")} 0`, base], [`${t("metric.descender")} −${u(desc)}`, base + desc]];
    ctx.font = LANG === "zh" ? `500 11px "Noto Serif SC", serif` : `500 10px "Geist Mono", monospace`;
    ctx.textBaseline = "bottom";
    for (const [name, y] of guides) {
      ctx.fillStyle = "rgb(36,36,36)";
      ctx.fillRect(0, Math.round(y), w, 1);
      if (!narrow) { ctx.fillStyle = "rgb(96,96,96)"; ctx.fillText(LANG === "zh" ? name : name.toUpperCase(), Math.max(16, x0 - 150), Math.round(y) - 3); }
    }
    ctx.font = word.font(size);
    ctx.textBaseline = "alphabetic";
    let x = x0; const bx = [];
    for (const chr of word.text) {
      const mm = ctx.measureText(chr);
      ctx.fillStyle = "rgb(30,30,30)";
      ctx.fillRect(Math.round(x), base + 8, 1, 10);   // sidebearing tick
      ctx.fillStyle = "#fff";
      ctx.fillText(chr, x, base);
      bx.push({ ch: chr, x, w: mm.width, top: base - Math.max(mm.actualBoundingBoxAscent, cap), bot: base + Math.max(mm.actualBoundingBoxDescent, 4) });
      x += mm.width + size * word.track;
    }
    boxes[wi] = bx; metrics[wi] = { base, size };
  }

  function redrawBoth() {
    drawWord(texA.image, cur); drawWord(texB.image, wordB);
    texA.needsUpdate = true; texB.needsUpdate = true;
  }
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H, false);
    const sw = Math.max(2, Math.round(W * DPR / 2.5)), sh = Math.max(2, Math.round(H * DPR / 2.5));
    rtA.dispose(); rtB.dispose(); rtA = mkRT(sw, sh); rtB = mkRT(sw, sh);
    simMat.uniforms.uAspect.value = W / H; outMat.uniforms.uAspect.value = W / H;
    simMat.uniforms.uRadius.value = W < 700 ? 0.0011 : 0.0022;
    outMat.uniforms.uPx.value.set(2 / sw, 2 / sh);
    for (const c of [texA.image, texB.image]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    redrawBoth();
  }

  const mouse = { x: -9, y: -9, px: -9, py: -9, cssX: 0, cssY: 0, last: -1e9 };
  host.addEventListener("pointermove", e => {
    const r = host.getBoundingClientRect();
    mouse.cssX = e.clientX - r.left; mouse.cssY = e.clientY - r.top;
    mouse.x = mouse.cssX / r.width; mouse.y = 1 - mouse.cssY / r.height;
    mouse.last = performance.now();
  });
  host.addEventListener("pointerleave", () => { mouse.last = performance.now() - 1500; });

  const roGlyph = $("#roGlyph"), roPos = $("#roPos"), roSrc = $("#roSrc"), label = $("#heroFontLabel");
  let lastRead = "";
  function readout(cx, cy, auto) {
    const wi = outMat.uniforms.uMix.value > 0.5 ? wordB : cur;
    const bx = boxes[wi], m = metrics[wi]; if (!bx || !m) return;
    const hit = bx.find(b => cx >= b.x && cx <= b.x + b.w && cy >= b.top - 20 && cy <= b.bot + 20);
    const ref = hit || (cx < bx[0].x ? bx[0] : bx[bx.length - 1]);
    const ex = ((cx - ref.x) / m.size).toFixed(2), ey = ((m.base - cy) / m.size).toFixed(2);
    const s = `${hit ? hit.ch : "·"}|${ex}|${ey}|${auto}|${LANG}`;
    if (s === lastRead) return; lastRead = s;
    roGlyph.innerHTML = "";
    const b = document.createElement("b"); b.textContent = hit ? hit.ch : "·"; roGlyph.append(b, hit ? hex(hit.ch) : t("hero.between"));
    roPos.textContent = `x ${ex} em · y ${ey} em`;
    roSrc.textContent = auto ? t("hero.auto") : t("hero.cursor");
  }

  let time = 0, ghostT = 0;
  function frame(dt) {
    time += dt;
    const idle = performance.now() - mouse.last > 2600;
    let mx = mouse.x, my = mouse.y, cssX = mouse.cssX, cssY = mouse.cssY;
    if (idle && !reduceMotion) {
      ghostT += dt;
      mx = 0.5 + 0.36 * Math.sin(ghostT * 0.62) + 0.06 * Math.sin(ghostT * 1.9);
      my = (W < 700 ? 0.55 : 0.5) + 0.12 * Math.sin(ghostT * 1.27 + 0.6);
      cssX = mx * W; cssY = (1 - my) * H;
    } else if (idle) { mx = -9; my = -9; }
    let vx = 0, vy = 0;
    if (mouse.px > -5 && mx > -5) { vx = mx - mouse.px; vy = my - mouse.py; }
    const sp = Math.hypot(vx, vy), maxV = 0.03;
    if (sp > maxV) { vx *= maxV / sp; vy *= maxV / sp; }
    mouse.px = mx; mouse.py = my;
    simMat.uniforms.uMouse.value.set(mx, my);
    simMat.uniforms.uVel.value.set(vx * 0.55, vy * 0.55);
    simMat.uniforms.uStrength.value = mx > -5 ? clamp(sp * 9, 0.012, 0.28) : 0;

    quad.material = simMat;
    simMat.uniforms.uPrev.value = rtA.texture;
    renderer.setRenderTarget(rtB); renderer.render(scene, cam);
    [rtA, rtB] = [rtB, rtA];

    quad.material = outMat;
    outMat.uniforms.uTrail.value = rtA.texture;
    outMat.uniforms.uTime.value = time;
    renderer.setRenderTarget(null); renderer.render(scene, cam);
    if (mx > -5) readout(cssX, cssY, idle);
  }

  let cycleTimer = 0, tween = null;
  function nextWord() {
    if (reduceMotion) return;
    tween = gsap.to(outMat.uniforms.uMix, {
      value: 1, duration: 2.0, ease: "power2.inOut",
      onUpdate() { if (outMat.uniforms.uMix.value > 0.5) label.textContent = WORDS[wordB].label; },
      onComplete() {
        cur = wordB; wordB = (wordB + 1) % WORDS.length;
        [texA, texB] = [texB, texA];
        outMat.uniforms.uA.value = texA; outMat.uniforms.uB.value = texB;
        outMat.uniforms.uMix.value = 0;
        drawWord(texB.image, wordB); texB.needsUpdate = true;
        cycleTimer = setTimeout(nextWord, 4200);
      }
    });
  }

  document.addEventListener("langchange", () => {
    if (tween) tween.kill(); clearTimeout(cycleTimer);
    WORDS = WORD_SETS[LANG]; cur = 0; wordB = 1;
    outMat.uniforms.uMix.value = 0; label.textContent = WORDS[0].label; lastRead = "";
    redrawBoth();
    cycleTimer = setTimeout(nextWord, 4200);
  });

  fontsReady.then(() => {
    label.textContent = WORDS[0].label;
    resize();
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(resize, 150); });
    visibleLoop(host, frame);
    cycleTimer = setTimeout(nextWord, 4200);
    if (window.gsap) gsap.from(".hero-ui .wrap > *", { y: 14, opacity: 0, duration: 0.9, stagger: 0.08, ease: "power3.out", delay: 0.15 });
  });
})();

/* ═════════════ HOME · playground card: a word set in blocks ═════════════ */
(function roomBlocks() {
  const cv = $("#roomBlocks"); if (!cv) return;
  const TONES = ["#F5F6F8", "#D3D7DE", "#A3A9B7", "#6A7183", "#2B36F5", "#7C84FF", "#BFC3FF"];
  function draw() {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const ctx = cv.getContext("2d"); ctx.setTransform(d, 0, 0, d, 0, 0);
    const word = LANG === "zh" ? "字" : "Aa";
    const cell = Math.max(5, Math.round(r.width / (isCJK(word) ? 64 : 46)));
    const cols = Math.floor(r.width / cell), rows = Math.floor(r.height / cell);
    const S = 4, off = document.createElement("canvas"); off.width = cols * S; off.height = rows * S;
    const x = off.getContext("2d");
    const font = s => isCJK(word) ? `900 ${s}px "Noto Serif SC", serif` : `800 ${s}px "Bricolage Grotesque", sans-serif`;
    let size = rows * S * 0.8; x.font = font(size);
    let m = x.measureText(word);
    if (m.width > cols * S * 0.8) { size *= cols * S * 0.8 / m.width; x.font = font(size); m = x.measureText(word); }
    x.fillStyle = "#fff";
    x.fillText(word, (off.width - m.width) / 2, (off.height + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const px = x.getImageData(0, 0, off.width, off.height).data;
    const ox = (r.width - cols * cell) / 2, oy = (r.height - rows * cell) / 2;
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.fillStyle = "rgba(232,234,237,.045)";
    for (let c = 0; c <= cols; c++) ctx.fillRect(ox + c * cell, oy, 1, rows * cell);
    for (let q = 0; q <= rows; q++) ctx.fillRect(ox, oy + q * cell, cols * cell, 1);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let q = 0; q < rows; q++) for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) sum += px[((q * S + yy) * off.width + c * S + xx) * 4 + 3];
      if (sum / (S * S * 255) <= (isCJK(word) ? 0.32 : 0.5)) continue;
      ctx.fillStyle = TONES[Math.floor(rnd() * TONES.length)];
      ctx.fillRect(ox + c * cell, oy + q * cell, cell - 1, cell - 1);
    }
  }
  fontsReady.then(draw);
  addEventListener("resize", () => { clearTimeout(draw._h); draw._h = setTimeout(draw, 150); });
  document.addEventListener("langchange", draw);
})();
