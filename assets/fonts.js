/* ═════════════ FONTS page ═════════════ */
(function fontsPage() {
  const list = $("#familyList");
  if (!list) return;
  const state = { i: 0, axes: {}, size: 96, glyph: null, eyes: "hover" };
  const layers = [];
  const cssFamily = f => `"${f.family}", var(--f-body)`;
  const axisLabel = a => (I18N.en["axis." + a.tag] ? t("axis." + a.tag) : a.tag);
  const glyphSet = f => (f.font ? f.font.chars : "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@?!".split(""));

  /* load every font: glyph files are compiled into CSS fonts, files are loaded as they are */
  const loading = FONTS.map(f => {
    if (f.glyphs) return GF.load(f.glyphs).then(font => GF.compile(font, f.family)).then(font => {
      f.font = font;
      f.metrics = { upm: font.upm, cap: font.cap, x: font.xh };
    }).catch(e => console.warn("Glyph file failed:", f.glyphs, e));
    if (f.src) {
      const ff = new FontFace(f.family, `url(${f.src})`, { weight: "1 1000", stretch: "50% 200%" });
      return ff.load().then(x => document.fonts.add(x)).catch(e => console.warn("Font file failed:", f.src, e));
    }
    return null;
  }).filter(Boolean);

  function watch(el, opts) {
    const f = FONTS[state.i];
    if (!f.font || !f.font.eye) return;
    const L = GF.eyes(el, f.font, { mode: state.eyes, ...opts });
    layers.push(L);
    return L;
  }
  function unwatch() { while (layers.length) layers.pop().destroy(); }

  function renderList() {
    list.innerHTML = "";
    $("#famCount").textContent = (FONTS.length === 1 ? t("fonts.count1") : t("fonts.count", { n: FONTS.length }));
    FONTS.forEach((f, i) => {
      const b = document.createElement("button");
      b.className = "fam"; b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", i === state.i);
      b.innerHTML = `<span class="fam-name"></span><span class="fam-sample"></span><span class="fam-sub mono"></span>`;
      const nm = $(".fam-name", b); nm.textContent = L(f.name); nm.style.fontFamily = cssFamily(f);
      const smp = $(".fam-sample", b); smp.textContent = f.sample; smp.style.fontFamily = cssFamily(f);
      $(".fam-sub", b).textContent = `${L(f.category)} · ${f.year}`;
      b.addEventListener("click", () => select(i));
      list.appendChild(b);
    });
  }

  const vs = f => f.axes.length ? f.axes.map(a => `"${a.tag}" ${state.axes[a.tag]}`).join(", ") : "normal";
  function applyFont(el, f) {
    el.style.fontFamily = cssFamily(f);
    el.style.fontVariationSettings = vs(f);
    el.style.fontWeight = state.axes.wght ? Math.round(state.axes.wght) : 400;
  }

  function select(i, push = true) {
    state.i = i; const f = FONTS[i];
    state.axes = {}; f.axes.forEach(a => state.axes[a.tag] = a.value);
    state.glyph = null;
    $("#tester").textContent = L(f.tester);
    if (push) history.replaceState(null, "", "#" + f.id);
    renderList(); render(true);
  }

  function render(full) {
    const f = FONTS[state.i];
    const big = $("#specBig"); big.textContent = f.hero; applyFont(big, f);
    const name = $("#specName"); name.innerHTML = ""; name.append(L(f.name));
    const sm = document.createElement("small"); sm.textContent = L(f.category); name.append(sm);
    name.style.fontFamily = cssFamily(f);
    const rows = [[t("fonts.k.styles"), L(f.styles) || t("fonts.static")], [t("fonts.k.year"), f.year]];
    if (f.axes.length) rows.push([t("fonts.k.axes"), f.axes.map(a => `${a.tag} ${a.min}–${a.max}`).join(" · ")]);
    rows.push([t("fonts.k.glyphs"), String(glyphSet(f).length)]);
    if (f.font && f.font.eye) rows.push([t("fonts.k.eyes"), String(Object.values(f.font.glyphs).reduce((n, g) => n + g.eyes.length, 0))]);
    if (f.metrics) rows.push([t("fonts.k.metrics"), `UPM ${f.metrics.upm} · cap ${f.metrics.cap} · x ${f.metrics.x}`]);
    const meta = $("#specMeta"); meta.innerHTML = "";
    rows.forEach(([k, v]) => { const d = document.createElement("div"); const dt = document.createElement("dt"); const dd = document.createElement("dd"); dt.textContent = k; dd.textContent = v; d.append(dt, dd); meta.appendChild(d); });

    if (full) {
      unwatch();
      buildControls(f);
      applyFont($("#tester"), f); $("#tester").style.fontSize = state.size + "px";
      buildWaterfall(f);
      buildGlyphs(f);
      watch(big, { reach: 0.2 });
      watch($("#tester"), { reach: 0.12 });
      $$("#waterfall span:last-child").forEach(s => watch(s, { reach: 0.2 }));
      watch($("#glyphGrid"), { reach: 0.02 });
    } else {
      applyFont($("#tester"), f);
      $$("#waterfall span:last-child").forEach(s => applyFont(s, f));
      $$("#glyphGrid button").forEach(b => applyFont(b, f));
    }
    drawInspector();
  }

  function buildControls(f) {
    const box = $("#axisControls"); box.innerHTML = "";
    const mk = (id, labelHtml, min, max, step, val, fmt, onInput) => {
      const d = document.createElement("div"); d.className = "ctl";
      d.innerHTML = `<label for="${id}">${labelHtml} <output>${fmt(val)}</output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">`;
      const inp = $("input", d), out = $("output", d);
      inp.addEventListener("input", () => { out.textContent = fmt(+inp.value); onInput(+inp.value); });
      box.appendChild(d);
    };
    mk("ax-size", t("fonts.size"), 24, 220, 1, state.size, v => v + "px", v => { state.size = v; $("#tester").style.fontSize = v + "px"; });
    f.axes.forEach(a => {
      const step = (a.max - a.min) > 20 ? 1 : 0.1;
      mk("ax-" + a.tag, `${axisLabel(a)} <span style="opacity:.6">${a.tag}</span>`, a.min, a.max, step, state.axes[a.tag], v => (step === 1 ? Math.round(v) : v.toFixed(1)), v => { state.axes[a.tag] = v; render(false); });
    });
    if (f.font && f.font.eye) {
      const seg = document.createElement("div"); seg.className = "seg"; seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", t("fonts.k.eyes"));
      ["hover", "open", "closed"].forEach(m => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = t("eyes." + m);
        b.setAttribute("aria-pressed", state.eyes === m);
        b.addEventListener("click", () => {
          state.eyes = m; layers.forEach(L => L.setMode(m));
          $$("button", seg).forEach(x => x.setAttribute("aria-pressed", x === b));
        });
        seg.appendChild(b);
      });
      box.appendChild(seg);
    }
    const chips = $("#presetChips"); chips.innerHTML = "";
    PRESETS.forEach(([n, txt]) => {
      const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = n;
      c.addEventListener("click", () => { $("#tester").textContent = txt; layers.forEach(L => L.el === $("#tester") && L.layout()); });
      chips.appendChild(c);
    });
  }
  function buildWaterfall(f) {
    const wf = $("#waterfall"); wf.innerHTML = "";
    [16, 24, 36, 56, 88].forEach(sz => {
      const d = document.createElement("div");
      d.innerHTML = `<span class="mono">${sz}px</span><span></span>`;
      const s = d.lastChild; s.textContent = WATERFALL; s.style.fontSize = sz + "px"; applyFont(s, f);
      wf.appendChild(d);
    });
  }
  function buildGlyphs(f) {
    const g = $("#glyphGrid"); g.innerHTML = "";
    const set = glyphSet(f);
    state.glyph = state.glyph || set[0];
    set.forEach(ch => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = ch; b.title = hex(ch);
      b.setAttribute("aria-label", `${ch} ${hex(ch)}`);
      applyFont(b, f);
      if (ch === state.glyph) b.classList.add("on");
      const pick = () => { state.glyph = ch; $$("#glyphGrid button").forEach(x => x.classList.toggle("on", x === b)); drawInspector(); };
      b.addEventListener("mouseenter", pick); b.addEventListener("focus", pick); b.addEventListener("click", pick);
      g.appendChild(b);
    });
  }

  /* ── glyph inspector: outline at large size, metric lines from the font file, eyes awake ── */
  const ins = { look: [0, 0], open: 0, v: 0, raf: 0 };
  function drawInspector() {
    const cv = $("#inspector"); const f = FONTS[state.i];
    const ch = state.glyph || glyphSet(f)[0];
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(r.width * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    const ctx = cv.getContext("2d"); ctx.setTransform(d, 0, 0, d, 0, 0);
    const w = r.width, h = r.height;
    ctx.clearRect(0, 0, w, h);
    $("#insChar").textContent = `${ch}  ·  ${L(f.name)}`;
    $("#insCode").textContent = hex(ch);
    const font = f.font; if (!font) return;
    const g = font.glyph(ch); if (!g) return;
    const k = Math.min(w * 0.62 / 1000 * (1000 / font.upm), h * 0.62 / (font.asc - font.desc));
    const base = h * 0.66;
    const labelFont = LANG === "zh" ? `500 11px "Noto Serif SC", serif` : `500 10px "Geist Mono", monospace`;
    const lines = [["metric.ascender", font.asc], ["metric.cap", font.cap], ["metric.x", font.xh], ["metric.baseline", 0], ["metric.descender", font.desc]];
    ctx.font = labelFont; ctx.textBaseline = "bottom";
    lines.forEach(([key, y], li) => {
      const yy = Math.round(base - y * k) + 0.5, isBase = key === "metric.baseline";
      ctx.strokeStyle = isBase ? "#2B36F5" : "rgba(14,16,21,.22)";
      ctx.setLineDash(isBase ? [] : [3, 3]);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
      ctx.fillStyle = isBase ? "#2B36F5" : "#575D6B";
      const txt = `${LANG === "zh" ? t(key) : t(key).toUpperCase()}  ${Math.round(y)}`;
      ctx.textAlign = li % 2 ? "right" : "left";
      ctx.fillText(txt, li % 2 ? w - 10 : 10, yy - 3);
    });
    ctx.setLineDash([]); ctx.textAlign = "left";
    const aw = g.adv * k, x = (w - aw) / 2;
    ctx.fillStyle = "rgba(43,54,245,.06)"; ctx.fillRect(x, 18, aw, h - 36);
    ctx.strokeStyle = "rgba(43,54,245,.5)"; ctx.beginPath();
    ctx.moveTo(Math.round(x) + .5, 18); ctx.lineTo(Math.round(x) + .5, h - 18);
    ctx.moveTo(Math.round(x + aw) + .5, 18); ctx.lineTo(Math.round(x + aw) + .5, h - 18); ctx.stroke();
    ctx.fillStyle = "#0E1015";
    GF.drawText(ctx, font, ch, x, base, k * font.upm);
    if (g.eyes.length) {
      const pts = g.eyes.map(([ex, ey]) => [x + ex * k, base - ey * k]);
      const openVal = state.eyes === "closed" ? 0 : state.eyes === "open" ? Math.max(1, ins.open) : ins.open;
      GF.drawEyes(ctx, font, pts, k, openVal, () => ins.look);
      if (state.eyes !== "closed" && ins.open < 0.5 && state.eyes !== "open") {
        ctx.strokeStyle = "rgba(43,54,245,.55)";
        ctx.setLineDash([3, 3]);
        for (const [sx, sy] of pts) {
          ctx.beginPath(); ctx.ellipse(sx, sy, font.eye.w * 0.56 * k, font.eye.h * 0.54 * k, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.setLineDash([]);
      }
    }
    ctx.font = labelFont; ctx.fillStyle = "#2B36F5"; ctx.textAlign = "center";
    ctx.fillText(`${LANG === "zh" ? t("fonts.advance") : t("fonts.advance").toUpperCase()} ${Math.round(g.adv)}`, w / 2, h - 6);
    ctx.textAlign = "left";
  }
  /* inspector eyes pop open with spring bounce while the pointer is over it and follow it */
  (function inspectorEyes() {
    const cv = $("#inspector"); let over = false, last = 0;
    cv.addEventListener("pointerenter", () => { over = true; kick(); });
    cv.addEventListener("pointerleave", () => { over = false; kick(); });
    cv.addEventListener("pointermove", e => {
      const r = cv.getBoundingClientRect();
      ins.look = [clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1), clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1)];
      kick();
    });
    function kick() { if (!ins.raf) { last = performance.now(); ins.raf = requestAnimationFrame(step); } }
    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const target = over ? 1 : 0;
      if (reduceMotion) { ins.open = target; ins.v = 0; }
      else if (target > 0.5) { ins.v += ((target - ins.open) * 260 - ins.v * 18) * dt; ins.open = Math.max(0, ins.open + ins.v * dt); }
      else { ins.v = 0; ins.open += (target - ins.open) * Math.min(1, dt * 14); }
      drawInspector();
      ins.raf = (Math.abs(target - ins.open) > 0.008 || Math.abs(ins.v) > 0.02) ? requestAnimationFrame(step) : 0;
    }
  })();

  $$(".tabs .tab").forEach(tb => tb.addEventListener("click", () => {
    $$(".tabs .tab").forEach(x => x.setAttribute("aria-selected", x === tb));
    $$("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== tb.dataset.tab);
    requestAnimationFrame(() => { layers.forEach(L => L.layout()); drawInspector(); });
  }));
  addEventListener("resize", () => drawInspector());
  addEventListener("hashchange", () => { const i = FONTS.findIndex(f => "#" + f.id === location.hash); if (i >= 0 && i !== state.i) select(i, false); });
  document.addEventListener("langchange", () => { renderList(); render(true); });

  select(Math.max(0, FONTS.findIndex(f => "#" + f.id === location.hash)), false);
  Promise.allSettled(loading).then(() => fontsReady).then(() => render(true));
})();
