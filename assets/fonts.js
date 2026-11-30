/* ═════════════ FONTS page ═════════════ */
(function fontsPage() {
  const list = $("#familyList");
  if (!list) return;
  const state = { i: 0, axes: {}, italic: false, size: 72, glyph: null };
  const cssFamily = f => `"${f.family}", ${f.script === "cjk" ? "var(--f-cjk)" : "var(--f-body)"}`;
  const canvasFamily = f => `"${f.family}", ${f.script === "cjk" ? '"Noto Serif SC", serif' : "sans-serif"}`;
  const axisLabel = a => (I18N.en["axis." + a.tag] ? t("axis." + a.tag) : a.tag);
  const glyphSet = f => f.glyphSet || GLYPHS[f.script] || GLYPHS.latin;

  /* ── glyph files (Fontasy JSON) → real fonts via opentype.js ──
     Paths are SVG path data in font units, y up, baseline at 0.
     Supported commands: M L H V C S Q T Z (absolute and relative). */
  function svgToPath(d) {
    const p = new opentype.Path();
    const tok = (d || "").match(/[MLHVCSQTZmlhvcsqtz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
    let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lqx = 0, lqy = 0, prev = "";
    const num = () => parseFloat(tok[i++]);
    const isCmd = s => /[A-Za-z]/.test(s);
    while (i < tok.length) {
      if (isCmd(tok[i])) cmd = tok[i++];
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === "Z") { p.close(); x = sx; y = sy; prev = "Z"; continue; }
      if (i >= tok.length || isCmd(tok[i])) continue;
      if (C === "M") { x = ox + num(); y = oy + num(); sx = x; sy = y; p.moveTo(x, y); cmd = rel ? "l" : "L"; }
      else if (C === "L") { x = ox + num(); y = oy + num(); p.lineTo(x, y); }
      else if (C === "H") { x = ox + num(); p.lineTo(x, y); }
      else if (C === "V") { y = (rel ? y : 0) + num(); p.lineTo(x, y); }
      else if (C === "C") { const a = ox + num(), b = oy + num(), c = ox + num(), e = oy + num(); x = ox + num(); y = oy + num(); p.curveTo(a, b, c, e, x, y); lcx = c; lcy = e; }
      else if (C === "S") { const a = /[CS]/.test(prev) ? 2 * x - lcx : x, b = /[CS]/.test(prev) ? 2 * y - lcy : y; const c = ox + num(), e = oy + num(); x = ox + num(); y = oy + num(); p.curveTo(a, b, c, e, x, y); lcx = c; lcy = e; }
      else if (C === "Q") { const a = ox + num(), b = oy + num(); x = ox + num(); y = oy + num(); p.quadTo(a, b, x, y); lqx = a; lqy = b; }
      else if (C === "T") { const a = /[QT]/.test(prev) ? 2 * x - lqx : x, b = /[QT]/.test(prev) ? 2 * y - lqy : y; x = ox + num(); y = oy + num(); p.quadTo(a, b, x, y); lqx = a; lqy = b; }
      else { i++; }
      prev = C;
    }
    return p;
  }
  async function loadGlyphFile(f) {
    const data = await (await fetch(f.glyphs)).json();
    const upm = data.unitsPerEm || 1000;
    const glyphs = [new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: Math.round(upm / 2), path: new opentype.Path() })];
    const entries = Object.entries(data.glyphs || {});
    if (!data.glyphs[" "]) entries.push([" ", { advanceWidth: Math.round(upm / 4), d: "" }]);
    for (const [ch, g] of entries) {
      const cp = ch.codePointAt(0);
      glyphs.push(new opentype.Glyph({ name: "uni" + cp.toString(16).toUpperCase().padStart(4, "0"), unicode: cp, advanceWidth: Math.round(g.advanceWidth || upm / 2), path: svgToPath(g.d) }));
    }
    const font = new opentype.Font({ familyName: f.family, styleName: "Regular", unitsPerEm: upm, ascender: data.ascender || Math.round(upm * 0.8), descender: data.descender || -Math.round(upm * 0.2), glyphs });
    const face = new FontFace(f.family, font.toArrayBuffer());
    await face.load(); document.fonts.add(face);
    const rank = c => /[A-Z]/.test(c) ? 0 : /[a-z]/.test(c) ? 1 : /[0-9]/.test(c) ? 2 : 3;
    f.glyphSet = entries.map(e => e[0]).filter(c => c.trim()).sort((a, b) => rank(a) - rank(b) || a.codePointAt(0) - b.codePointAt(0));
    f.metrics = { upm, cap: data.capHeight, x: data.xHeight };
    if (!f.styles) f.styles = { en: t("fonts.static"), zh: I18N.zh["fonts.static"] };
  }
  const loading = FONTS.map(f => {
    if (f.glyphs && window.opentype) return loadGlyphFile(f).catch(e => console.warn("Glyph file failed:", f.glyphs, e));
    if (f.src) {
      const ff = new FontFace(f.family, `url(${f.src})`, { weight: "1 1000", stretch: "50% 200%" });
      return ff.load().then(x => document.fonts.add(x)).catch(e => console.warn("Font file failed:", f.src, e));
    }
    return null;
  }).filter(Boolean);

  function renderList() {
    list.innerHTML = "";
    $("#famCount").textContent = t("fonts.count", { n: FONTS.length });
    FONTS.forEach((f, i) => {
      const b = document.createElement("button");
      b.className = "fam"; b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", i === state.i);
      b.innerHTML = `<span class="fam-name"></span><span class="fam-sample"></span><span class="fam-sub mono"></span>`;
      const nm = $(".fam-name", b); nm.textContent = L(f.name); nm.style.fontFamily = cssFamily(f);
      const smp = $(".fam-sample", b); smp.textContent = f.sample; smp.style.fontFamily = cssFamily(f); smp.style.fontWeight = 600;
      $(".fam-sub", b).textContent = `${L(f.category)} · ${f.year}`;
      b.addEventListener("click", () => select(i));
      list.appendChild(b);
    });
  }

  const vs = f => f.axes.length ? f.axes.map(a => `"${a.tag}" ${state.axes[a.tag]}`).join(", ") : "normal";
  function applyFont(el, f) {
    el.style.fontFamily = cssFamily(f);
    el.style.fontVariationSettings = vs(f);
    el.style.fontStyle = state.italic ? "italic" : "normal";
    el.style.fontWeight = state.axes.wght ? Math.round(state.axes.wght) : 400;
  }

  function select(i) {
    state.i = i; const f = FONTS[i];
    state.axes = {}; f.axes.forEach(a => state.axes[a.tag] = a.value);
    state.italic = false; state.glyph = null;
    $("#tester").textContent = L(f.tester);
    renderList(); render(true);
  }

  function render(full) {
    const f = FONTS[state.i];
    const big = $("#specBig"); big.textContent = f.hero; applyFont(big, f);
    const badge = $("#specBadge"); badge.innerHTML = "";
    if (f.placeholder) { const s = document.createElement("span"); s.className = "pill warn"; s.textContent = t("fonts.placeholder"); badge.appendChild(s); }
    const name = $("#specName"); name.innerHTML = ""; name.append(L(f.name));
    const sm = document.createElement("small"); sm.textContent = L(f.category); name.append(sm);
    name.style.fontFamily = cssFamily(f); name.style.fontVariationSettings = vs(f);
    const rows = [[t("fonts.k.styles"), L(f.styles) || t("fonts.static")], [t("fonts.k.year"), f.year]];
    rows.push(f.axes.length ? [t("fonts.k.axes"), f.axes.map(a => `${a.tag} ${a.min}–${a.max}`).join(" · ")] : [t("fonts.k.axes"), t("fonts.none")]);
    rows.push([t("fonts.k.glyphs"), String(glyphSet(f).length)]);
    if (f.metrics) rows.push([t("fonts.k.metrics"), `UPM ${f.metrics.upm} · cap ${f.metrics.cap ?? "–"} · x ${f.metrics.x ?? "–"}`]);
    const meta = $("#specMeta"); meta.innerHTML = "";
    rows.forEach(([k, v]) => { const d = document.createElement("div"); const dt = document.createElement("dt"); const dd = document.createElement("dd"); dt.textContent = k; dd.textContent = v; d.append(dt, dd); meta.appendChild(d); });

    if (full) buildControls(f);
    applyFont($("#tester"), f); $("#tester").style.fontSize = state.size + "px";
    if (full) buildWaterfall(f); else $$("#waterfall span:last-child").forEach(s => applyFont(s, f));
    if (full) buildGlyphs(f); else $$("#glyphGrid button").forEach(b => applyFont(b, f));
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
    mk("ax-size", t("fonts.size"), 16, 160, 1, state.size, v => v + "px", v => { state.size = v; $("#tester").style.fontSize = v + "px"; });
    f.axes.forEach(a => {
      const step = (a.max - a.min) > 20 ? 1 : 0.1;
      mk("ax-" + a.tag, `${axisLabel(a)} <span style="opacity:.6">${a.tag}</span>`, a.min, a.max, step, state.axes[a.tag], v => (step === 1 ? Math.round(v) : v.toFixed(1)), v => { state.axes[a.tag] = v; render(false); });
    });
    if (f.italic) {
      const l = document.createElement("label"); l.className = "toggle"; l.style.color = "var(--ink-2)";
      l.innerHTML = `<input type="checkbox" id="ax-ital"> <span></span>`;
      $("span", l).textContent = t("fonts.italic");
      $("input", l).checked = state.italic;
      $("input", l).addEventListener("change", e => { state.italic = e.target.checked; render(false); });
      box.appendChild(l);
    }
    const chips = $("#presetChips"); chips.innerHTML = "";
    (PRESETS[f.script] || PRESETS.latin).forEach(([n, txt]) => {
      const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = n;
      c.addEventListener("click", () => { $("#tester").textContent = txt; });
      chips.appendChild(c);
    });
  }
  function buildWaterfall(f) {
    const wf = $("#waterfall"); wf.innerHTML = "";
    const txt = WATERFALL[f.script] || WATERFALL.latin;
    [12, 16, 24, 36, 56].forEach(sz => {
      const d = document.createElement("div");
      d.innerHTML = `<span class="mono">${sz}px</span><span></span>`;
      const s = d.lastChild; s.textContent = txt; s.style.fontSize = sz + "px"; applyFont(s, f);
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

  /* glyph inspector: the glyph at large size with measured metric lines */
  function drawInspector() {
    const cv = $("#inspector"); const f = FONTS[state.i];
    const ch = state.glyph || glyphSet(f)[0];
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const ctx = cv.getContext("2d"); ctx.setTransform(d, 0, 0, d, 0, 0);
    const w = r.width, h = r.height;
    ctx.clearRect(0, 0, w, h);
    const size = w * 0.62;
    const wt = Math.round(state.axes.wght || 400);
    const glyphFont = `${state.italic ? "italic " : ""}${wt} ${size}px ${canvasFamily(f)}`;
    const labelFont = LANG === "zh" ? `500 11px "Noto Serif SC", serif` : `500 10px "Geist Mono", monospace`;
    ctx.font = glyphFont;
    const base = h * 0.7;
    const mt = c => ctx.measureText(c);
    const lines = f.script === "cjk"
      ? [["metric.emTop", mt("永").actualBoundingBoxAscent], ["metric.baseline", 0], ["metric.emBottom", -mt("永").actualBoundingBoxDescent]]
      : [["metric.ascender", mt("d").actualBoundingBoxAscent], ["metric.cap", mt("H").actualBoundingBoxAscent], ["metric.x", mt("x").actualBoundingBoxAscent], ["metric.baseline", 0], ["metric.descender", -mt("p").actualBoundingBoxDescent]];
    ctx.font = labelFont; ctx.textBaseline = "bottom";
    lines.forEach(([key, y], li) => {
      const yy = Math.round(base - y) + 0.5, isBase = key === "metric.baseline";
      ctx.strokeStyle = isBase ? "#2B36F5" : "rgba(14,16,21,.22)";
      ctx.setLineDash(isBase ? [] : [3, 3]);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
      ctx.fillStyle = isBase ? "#2B36F5" : "#575D6B";
      const txt = `${LANG === "zh" ? t(key) : t(key).toUpperCase()}  ${Math.round(y / size * 1000)}`;
      ctx.textAlign = li % 2 ? "right" : "left";
      ctx.fillText(txt, li % 2 ? w - 10 : 10, yy - 3);
      ctx.textAlign = "left";
    });
    ctx.setLineDash([]);
    ctx.font = glyphFont; ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(ch);
    const x = (w - m.width) / 2;
    ctx.fillStyle = "rgba(43,54,245,.06)";
    ctx.fillRect(x, 18, m.width, h - 36);
    ctx.strokeStyle = "rgba(43,54,245,.5)"; ctx.beginPath();
    ctx.moveTo(Math.round(x) + .5, 18); ctx.lineTo(Math.round(x) + .5, h - 18);
    ctx.moveTo(Math.round(x + m.width) + .5, 18); ctx.lineTo(Math.round(x + m.width) + .5, h - 18); ctx.stroke();
    ctx.fillStyle = "#0E1015";
    ctx.fillText(ch, x, base);
    ctx.font = labelFont; ctx.fillStyle = "#2B36F5"; ctx.textAlign = "center";
    ctx.fillText(`${LANG === "zh" ? t("fonts.advance") : t("fonts.advance").toUpperCase()} ${Math.round(m.width / size * 1000)}`, w / 2, h - 6);
    ctx.textAlign = "left";
    $("#insChar").textContent = `${ch}  ·  ${L(f.name)}`;
    $("#insCode").textContent = hex(ch);
  }

  $$(".tabs .tab").forEach(tb => tb.addEventListener("click", () => {
    $$(".tabs .tab").forEach(x => x.setAttribute("aria-selected", x === tb));
    $$("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== tb.dataset.tab);
    if (tb.dataset.tab === "glyphs") requestAnimationFrame(drawInspector);
  }));
  addEventListener("resize", () => drawInspector());
  document.addEventListener("langchange", () => { renderList(); render(true); });

  select(0);
  Promise.allSettled(loading).then(() => fontsReady).then(() => render(true));
  if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => drawInspector());
})();
