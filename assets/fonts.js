/* ═════════════ FONTS page ═════════════ */
(function fontsPage() {
  const list = $("#familyList");
  if (!list) return;
  const state = { i: 0, axes: {}, italic: false, size: 72, glyph: null };
  let uploadCount = 0;
  const cssFamily = f => `"${f.family}", ${f.script === "cjk" ? "var(--f-cjk)" : "var(--f-body)"}`;
  const canvasFamily = f => `"${f.family}", ${f.script === "cjk" ? '"Noto Serif SC", serif' : "sans-serif"}`;
  const axisLabel = a => (I18N.en["axis." + a.tag] ? t("axis." + a.tag) : a.tag);

  // register self-hosted fonts declared with `src`
  FONTS.forEach(f => {
    if (!f.src) return;
    const ff = new FontFace(f.family, `url(${f.src})`, { weight: "1 1000", stretch: "50% 200%" });
    ff.load().then(x => { document.fonts.add(x); if (FONTS[state.i] === f) render(true); }).catch(() => toast(`Could not load ${f.src}`));
  });

  function renderList() {
    list.innerHTML = "";
    FONTS.forEach((f, i) => {
      const b = document.createElement("button");
      b.className = "fam"; b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", i === state.i);
      b.innerHTML = `<span class="fam-name"></span><span class="fam-sample"></span><span class="fam-sub mono"></span>`;
      const nm = $(".fam-name", b); nm.textContent = L(f.name); nm.style.fontFamily = cssFamily(f);
      const smp = $(".fam-sample", b); smp.textContent = f.sample; smp.style.fontFamily = cssFamily(f); smp.style.fontWeight = 600;
      $(".fam-sub", b).textContent = `${L(f.category)} · ${f.placeholder ? t("fonts.placeholder") : f.uploaded ? t("fonts.local") : f.year}`;
      b.addEventListener("click", () => select(i));
      list.appendChild(b);
    });
    const drop = document.createElement("button");
    drop.className = "drop"; drop.type = "button";
    drop.innerHTML = `<strong></strong><small class="mono">.ttf · .otf · .woff2 · .woff</small><small></small>`;
    $("strong", drop).textContent = t("fonts.drop");
    $("small:last-child", drop).textContent = t("fonts.dropSmall");
    const input = document.createElement("input");
    input.type = "file"; input.accept = ".ttf,.otf,.woff,.woff2"; input.hidden = true; input.id = "fontFile";
    drop.addEventListener("click", () => input.click());
    input.addEventListener("change", () => input.files[0] && addFile(input.files[0]));
    ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", e => e.dataTransfer.files[0] && addFile(e.dataTransfer.files[0]));
    list.appendChild(drop); list.appendChild(input);
  }
  // dropping a font anywhere on the page works too
  document.addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
  document.addEventListener("drop", e => {
    if (e.target.closest && e.target.closest(".drop")) return;
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f && /\.(ttf|otf|woff2?)$/i.test(f.name)) { e.preventDefault(); addFile(f); }
  });

  /* read variable axes from the fvar table (TTF/OTF only) */
  function readAxes(buf) {
    try {
      const v = new DataView(buf);
      const sig = v.getUint32(0);
      if (sig !== 0x00010000 && sig !== 0x4F54544F && sig !== 0x74727565) return [];
      const n = v.getUint16(4);
      for (let i = 0; i < n; i++) {
        const rec = 12 + i * 16;
        const tag = String.fromCharCode(v.getUint8(rec), v.getUint8(rec + 1), v.getUint8(rec + 2), v.getUint8(rec + 3));
        if (tag !== "fvar") continue;
        const off = v.getUint32(rec + 8);
        const axesOff = v.getUint16(off + 4), count = v.getUint16(off + 8), size = v.getUint16(off + 10);
        const fx = o => +(v.getInt32(o) / 65536).toFixed(2);
        const out = [];
        for (let a = 0; a < count; a++) {
          const o = off + axesOff + a * size;
          const tg = String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
          out.push({ tag: tg, min: fx(o + 4), value: fx(o + 8), max: fx(o + 12) });
        }
        return out;
      }
    } catch (e) {}
    return [];
  }

  async function addFile(file) {
    try {
      const buf = await file.arrayBuffer();
      const family = `Local Upload ${++uploadCount}`;
      const ff = new FontFace(family, buf);
      await ff.load(); document.fonts.add(ff);
      const base = file.name.replace(/\.(ttf|otf|woff2?)$/i, "");
      const axes = readAxes(buf);
      const kb = (file.size / 1024).toFixed(0);
      const both = (key, vars) => ({ en: tIn("en", key, vars), zh: tIn("zh", key, vars) });
      FONTS.push({
        id: "up" + uploadCount, name: base, family, uploaded: true, year: "2026",
        category: both("fonts.yourFont"), styles: axes.length ? both("fonts.axesN", { n: axes.length }) : both("fonts.static"),
        script: "latin", sample: "Aa", hero: "Ag", axes,
        note: both("fonts.upNote", { f: file.name, kb }),
        tester: "Glyphs dream in vectors",
        prompt: both("fonts.upPrompt"),
        process: [[{ en: "Add to the site", zh: "加入网站" }, both("fonts.upStep")]]
      });
      select(FONTS.length - 1);
      toast(t("fonts.loaded", { f: file.name }));
    } catch (e) { toast(t("fonts.badFile")); }
  }
  function tIn(lang, key, vars) { let s = I18N[lang][key] || key; if (vars) for (const k in vars) s = s.replace("{" + k + "}", vars[k]); return s; }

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
    const pill = (txt, cls) => { const s = document.createElement("span"); s.className = "pill " + (cls || ""); s.textContent = txt; badge.appendChild(s); };
    if (f.placeholder) { pill(t("fonts.placeholder"), "warn"); pill(`${t("fonts.standIn")}: ${f.standIn}`); }
    else if (f.uploaded) pill(t("fonts.local"), "warn");
    else pill(f.year);
    const name = $("#specName"); name.innerHTML = ""; name.append(L(f.name));
    const sm = document.createElement("small"); sm.textContent = L(f.category); name.append(sm);
    name.style.fontFamily = cssFamily(f); name.style.fontVariationSettings = vs(f);
    $("#specNote").textContent = L(f.note);
    const axesTxt = f.axes.length ? f.axes.map(a => `${a.tag} ${a.min}–${a.max}`).join(" · ") : t("fonts.none");
    const nGlyph = (GLYPHS[f.script] || GLYPHS.latin).length;
    const meta = $("#specMeta"); meta.innerHTML = "";
    [[t("fonts.k.category"), L(f.category)], [t("fonts.k.styles"), L(f.styles)], [t("fonts.k.axes"), axesTxt], [t("fonts.k.year"), f.year],
     [t("fonts.k.script"), f.script === "cjk" ? t("fonts.cjkLatin") : t("fonts.latin")], [t("fonts.k.shown"), t("fonts.glyphs", { n: nGlyph })]]
      .forEach(([k, v]) => { const d = document.createElement("div"); const dt = document.createElement("dt"); const dd = document.createElement("dd"); dt.textContent = k; dd.textContent = v; d.append(dt, dd); meta.appendChild(d); });

    if (full) buildControls(f);
    applyFont($("#tester"), f); $("#tester").style.fontSize = state.size + "px";
    if (full) buildWaterfall(f); else $$("#waterfall span:last-child").forEach(s => applyFont(s, f));
    if (full) buildGlyphs(f); else $$("#glyphGrid button").forEach(b => applyFont(b, f));
    drawInspector();
    if (full) {
      const p = L(f.prompt);
      if (f.uploaded) $("#promptText").textContent = p; else $("#promptText").innerHTML = p;
      $("#processList").innerHTML = "";
      f.process.forEach(([a, b]) => { const li = document.createElement("li"); li.innerHTML = "<div><b></b><span></span></div>"; $("b", li).textContent = L(a); $("span", li).textContent = L(b); $("#processList").appendChild(li); });
    }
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
    L((PRESETS[f.script] || PRESETS.latin)).forEach(([n, txt]) => {
      const c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = n;
      c.addEventListener("click", () => { $("#tester").textContent = txt; });
      chips.appendChild(c);
    });
  }
  function buildWaterfall(f) {
    const wf = $("#waterfall"); wf.innerHTML = "";
    const txt = L(WATERFALL[f.script] || WATERFALL.latin);
    [12, 16, 24, 36, 56].forEach(sz => {
      const d = document.createElement("div");
      d.innerHTML = `<span class="mono">${sz}px</span><span></span>`;
      const s = d.lastChild; s.textContent = txt; s.style.fontSize = sz + "px"; applyFont(s, f);
      wf.appendChild(d);
    });
  }
  function buildGlyphs(f) {
    const g = $("#glyphGrid"); g.innerHTML = "";
    const set = GLYPHS[f.script] || GLYPHS.latin;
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
    const ch = state.glyph || (GLYPHS[f.script] || GLYPHS.latin)[0];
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
  $("#copyPrompt").addEventListener("click", () => copyText($("#promptText").textContent, $("#promptText")));
  addEventListener("resize", () => drawInspector());
  document.addEventListener("langchange", () => { renderList(); render(true); });

  select(0);
  fontsReady.then(() => render(false));
  if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => drawInspector());
})();
