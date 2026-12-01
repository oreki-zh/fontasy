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

  /* the hero is set in Oculi, drawn from its outlines */
  const WORDS = ["Fontasy", "Oculi", "Glyphs"];
  const TRACK = -10;   // font units
  let FONT = null;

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
    uniform vec2 uRes; uniform vec2 uMousePx; uniform vec4 uEyeA; uniform vec4 uEyeB; uniform float uReach;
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

      /* cartoon binocular eyes: G and B hold each pixel's position inside the pair box */
      vec2 uvs = vUv + off * 1.22;
      vec3 sA = texture2D(uA, uvs).rgb, sB = texture2D(uB, uvs).rgb;
      vec3 s = k < 0.5 ? sA : sB;
      vec4 eb = k < 0.5 ? uEyeA : uEyeB;      // pair box half size (xy), single sclera half size (zw), px
      if (s.g > 0.004 && s.b > 0.004 && eb.x > 0.0) {
        vec2 l = (vec2(s.g, s.b) * 255.0 - 1.0) / 254.0 * 2.0 - 1.0;
        vec2 px = vec2(uvs.x * uRes.x, (1.0 - uvs.y) * uRes.y);
        vec2 c = px - l * eb.xy;
        vec2 cuv = vec2(c.x / uRes.x, 1.0 - c.y / uRes.y);
        float prox = 1.0 - smoothstep(uReach * 0.45, uReach, distance(c, uMousePx));
        float warm = smoothstep(0.04, 0.22, texture2D(uTrail, cuv).b);
        float rawOpen = max(prox, warm) * (1.0 - edge);
        float open = rawOpen > 0.0 ? smoothstep(0.0, 0.78, rawOpen) + 0.08 * sin(smoothstep(0.45, 1.0, rawOpen) * 3.14159) : 0.0;
        if (open > 0.03) {
          float dx = eb.z * 1.0577;
          float rim = eb.z * 0.25;
          float sx = open > 1.0 ? inversesqrt(open) : 1.0 + (1.0 - open) * 0.06;
          vec2 scR = vec2(eb.z * sx, max(0.5, eb.w * open));
          vec2 rmR = vec2(eb.z * sx + rim, max(eb.w * 0.68, eb.w * open) + rim);
          vec2 cL = c + vec2(-dx, 0.0), cR = c + vec2(dx, 0.0);
          vec2 qrL = (px - (cL + vec2(0.0, -eb.z * 0.04))) / rmR;
          vec2 qrR = (px - (cR + vec2(0.0, -eb.z * 0.04))) / rmR;
          float dRim = min(length(qrL) - 1.0, length(qrR) - 1.0) * min(rmR.x, rmR.y);
          col = mix(col, uInk, clamp(0.5 - dRim, 0.0, 1.0));

          vec2 ec = px.x < c.x ? cL : cR;
          vec2 qs = (px - ec) / scR;
          float aScl = clamp(0.5 - (length(qs) - 1.0) * min(scR.x, scR.y), 0.0, 1.0);
          if (aScl > 0.0) {
            vec2 to = uMousePx - ec; float dl = length(to);
            vec2 look = dl > 0.0 ? to / dl * min(1.0, dl / (uReach * 1.1)) : vec2(0.0);
            vec2 pr = vec2(eb.z * 0.558, eb.w * 0.50);
            vec2 pc = ec + look * max(vec2(0.0), scR - pr) * 0.84;
            vec2 qp = (px - pc) / pr;
            float ap = clamp(0.5 - (length(qp) - 1.0) * min(pr.x, pr.y), 0.0, 1.0);
            float ah1 = clamp(pr.x * 0.34 - distance(px, pc + vec2(-0.30 * pr.x, -0.32 * pr.y)) + 0.5, 0.0, 1.0);
            float ah2 = clamp(pr.x * 0.15 - distance(px, pc + vec2(0.30 * pr.x, 0.30 * pr.y)) + 0.5, 0.0, 1.0);
            vec3 white = vec3(0.97, 0.975, 0.985);
            vec3 eyeCol = mix(mix(white, uInk, ap), vec3(1.0), max(ah1, ah2));
            col = mix(col, eyeCol, aScl);
          }
        }
      }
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
      uPaper: { value: col("#E8EAED") }, uInk: { value: col("#0E1015") }, uAccent: { value: col("#2B36F5") },
      uRes: { value: new THREE.Vector2(1, 1) }, uMousePx: { value: new THREE.Vector2(-1e4, -1e4) },
      uEyeA: { value: new THREE.Vector4() }, uEyeB: { value: new THREE.Vector4() }, uReach: { value: 200 }
    }
  });

  let W = 1, H = 1, cur = 0, wordB = 1;
  const boxes = {}, metrics = {};

  /* draw a word with its metric guides into the R channel; eye boxes go into G and B.
     Records glyph boxes for the readout. */
  function drawWord(c, wi) {
    const word = WORDS[wi];
    const ctx = c.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const w = W, h = H, narrow = w < 700, F = FONT;
    let size = Math.min(h * (narrow ? 0.34 : 0.46), w * 0.4);
    const maxW = w * (narrow ? 0.92 : 0.84);
    let tw = F.measure(word, TRACK) * size / F.upm;
    if (tw > maxW) { size *= maxW / tw; tw = maxW; }
    const k = size / F.upm;
    const base = h * (narrow ? 0.54 : 0.6);
    const x0 = (w - tw) / 2;
    const guides = [["metric.ascender", F.asc], ["metric.cap", F.cap], ["metric.x", F.xh], ["metric.baseline", 0], ["metric.descender", F.desc]];
    ctx.font = LANG === "zh" ? `500 11px "Noto Serif SC", serif` : `500 10px "Geist Mono", monospace`;
    ctx.textBaseline = "bottom";
    for (const [key, v] of guides) {
      const y = Math.round(base - v * k);
      ctx.fillStyle = "rgb(36,0,0)"; ctx.fillRect(0, y, w, 1);
      if (!narrow) {
        ctx.fillStyle = "rgb(96,0,0)";
        const name = `${t(key)} ${v < 0 ? "−" + Math.abs(Math.round(v)) : Math.round(v)}`;
        ctx.fillText(LANG === "zh" ? name : name.toUpperCase(), Math.max(16, x0 - 150), y - 3);
      }
    }
    const bx = [], pairs = [];
    ctx.fillStyle = "#f00";
    GF.drawText(ctx, F, word, x0, base, size, {
      track: TRACK,
      onGlyph(g, x) {
        ctx.fillStyle = "rgb(30,0,0)"; ctx.fillRect(Math.round(x), base + 8, 1, 10); ctx.fillStyle = "#f00";
        bx.push({ ch: g.ch, x, w: g.adv * k, top: base - F.cap * k, bot: base + 4 });
        if (g.eyes.length === 2) {
          const cx = (g.eyes[0][0] + g.eyes[1][0]) / 2, cy = (g.eyes[0][1] + g.eyes[1][1]) / 2;
          pairs.push([x + cx * k, base - cy * k]);
        } else if (g.eyes.length === 1) {
          pairs.push([x + g.eyes[0][0] * k, base - g.eyes[0][1] * k]);
        }
      }
    });
    /* binocular pair boxes: G = x in box, B = y in box (1..255), drawn without cross-box addition */
    const ew = F.eye.w / 2 * k, eh = F.eye.h / 2 * k, hx = ew * 2.45, hy = eh * 1.48;
    const gbCv = drawWord._gb || (drawWord._gb = document.createElement("canvas"));
    gbCv.width = c.width; gbCv.height = c.height;
    const gb = gbCv.getContext("2d");
    gb.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const [ex, ey] of pairs) {
      gb.globalCompositeOperation = "source-over";
      gb.fillStyle = "#000"; gb.fillRect(ex - hx, ey - hy, hx * 2, hy * 2);
      gb.globalCompositeOperation = "lighter";
      let gr = gb.createLinearGradient(ex - hx, 0, ex + hx, 0);
      gr.addColorStop(0, "rgb(0,1,0)"); gr.addColorStop(1, "rgb(0,255,0)");
      gb.fillStyle = gr; gb.fillRect(ex - hx, ey - hy, hx * 2, hy * 2);
      gr = gb.createLinearGradient(0, ey - hy, 0, ey + hy);
      gr.addColorStop(0, "rgb(0,0,1)"); gr.addColorStop(1, "rgb(0,0,255)");
      gb.fillStyle = gr; gb.fillRect(ex - hx, ey - hy, hx * 2, hy * 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(gbCv, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    boxes[wi] = bx; metrics[wi] = { base, size, eye: [hx, hy, ew, eh] };
  }
  function eyeUniform(u, wi) { const e = metrics[wi] && metrics[wi].eye; if (e) u.set(e[0], e[1], e[2], e[3]); }

  function redrawBoth() {
    drawWord(texA.image, cur); drawWord(texB.image, wordB);
    texA.needsUpdate = true; texB.needsUpdate = true;
    eyeUniform(outMat.uniforms.uEyeA.value, cur); eyeUniform(outMat.uniforms.uEyeB.value, wordB);
    outMat.uniforms.uReach.value = metrics[cur].size * 0.62;
  }
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H, false);
    const sw = Math.max(2, Math.round(W * DPR / 2.5)), sh = Math.max(2, Math.round(H * DPR / 2.5));
    rtA.dispose(); rtB.dispose(); rtA = mkRT(sw, sh); rtB = mkRT(sw, sh);
    simMat.uniforms.uAspect.value = W / H; outMat.uniforms.uAspect.value = W / H;
    simMat.uniforms.uRadius.value = W < 700 ? 0.0011 : 0.0022;
    outMat.uniforms.uPx.value.set(2 / sw, 2 / sh);
    outMat.uniforms.uRes.value.set(W, H);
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

  const roGlyph = $("#roGlyph"), roPos = $("#roPos"), roSrc = $("#roSrc");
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
    const b = document.createElement("b"); b.textContent = hit ? hit.ch : "·"; roGlyph.append(b, hit ? hex(hit.ch) : "—");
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
    outMat.uniforms.uMousePx.value.set(mx > -5 ? cssX : -1e4, mx > -5 ? cssY : -1e4);
    if (mx > -5) readout(cssX, cssY, idle);
  }

  let cycleTimer = 0, tween = null;
  function nextWord() {
    if (reduceMotion) return;
    tween = gsap.to(outMat.uniforms.uMix, {
      value: 1, duration: 2.0, ease: "power2.inOut",
      onComplete() {
        cur = wordB; wordB = (wordB + 1) % WORDS.length;
        [texA, texB] = [texB, texA];
        outMat.uniforms.uA.value = texA; outMat.uniforms.uB.value = texB;
        outMat.uniforms.uMix.value = 0;
        drawWord(texB.image, wordB); texB.needsUpdate = true;
        eyeUniform(outMat.uniforms.uEyeA.value, cur); eyeUniform(outMat.uniforms.uEyeB.value, wordB);
        outMat.uniforms.uReach.value = metrics[cur].size * 0.62;
        cycleTimer = setTimeout(nextWord, 4200);
      }
    });
  }

  document.addEventListener("langchange", () => {
    if (!FONT) return;
    if (tween) tween.kill(); clearTimeout(cycleTimer);
    cur = 0; wordB = 1;
    outMat.uniforms.uMix.value = 0; lastRead = "";
    redrawBoth();
    cycleTimer = setTimeout(nextWord, 4200);
  });

  Promise.all([fontsReady, GF.load("fonts/oculi.json")]).then(([, f]) => {
    FONT = f;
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
    const F = FONT, word = "Aa";
    const cell = Math.max(5, Math.round(r.width / 46));
    const cols = Math.floor(r.width / cell), rows = Math.floor(r.height / cell);
    const S = 4, off = document.createElement("canvas"); off.width = cols * S; off.height = rows * S;
    const x = off.getContext("2d");
    let size = rows * S * 0.95;
    const tw = F.measure(word) * size / F.upm;
    if (tw > cols * S * 0.82) size *= cols * S * 0.82 / tw;
    const k = size / F.upm, w2 = F.measure(word) * k;
    x.fillStyle = "#fff";
    GF.drawText(x, F, word, (off.width - w2) / 2, (off.height + F.cap * k) / 2, size);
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
      if (sum / (S * S * 255) <= 0.5) continue;
      ctx.fillStyle = TONES[Math.floor(rnd() * TONES.length)];
      ctx.fillRect(ox + c * cell, oy + q * cell, cell - 1, cell - 1);
    }
  }
  let FONT = null;
  GF.load("fonts/oculi.json").then(f => { FONT = f; draw(); addEventListener("resize", () => { clearTimeout(draw._h); draw._h = setTimeout(draw, 150); }); });
})();

/* ═════════════ HOME · glyph fonts compiled as CSS fonts for hero index & strip ═════════════ */
(function homeEyes() {
  if (!window.opentype) return;
  GF.load("fonts/oculi.json").then(f => GF.compile(f, "Oculi")).then(f => {
    document.documentElement.classList.add("oculi-ready");
    $$("[data-eyes]").forEach(el => GF.eyes(el, f, { reach: +(el.dataset.eyes || 0.3), inside: el.hasAttribute("data-eyes-inside") }));
  }).catch(e => console.warn(e));
  GF.load("fonts/wesen.json").then(f => GF.compile(f, "Wesen")).then(() => {
    document.documentElement.classList.add("wesen-ready");
  }).catch(e => console.warn(e));
})();
