/* ═══════════════════════════════════════════════════════════════════
   Glyph fonts (fonts/<id>.json, format fontasy-glyphs/1) and their eyes.

   GF.load(url)          → font object (paths as Path2D, metrics, eyes)
   GF.drawText(ctx, …)   → draw a string on a canvas from the outlines
   GF.drawEye(ctx, …)    → draw one open cartoon eye on a canvas
   GF.drawEyes(ctx, …)   → draw a glyph's side-by-side cartoon eyes (rims first)
   GF.compile(font, fam) → register the font as a CSS font (needs opentype.js)
   GF.eyes(el, font)     → open-eye SVG layer over DOM text set in that CSS font

   Paths are SVG path data in font units, y up, baseline 0.
   ═══════════════════════════════════════════════════════════════════ */
const GF = (() => {
  const cache = {};

  function load(url) {
    if (cache[url]) return cache[url];
    return (cache[url] = fetch(url).then(r => r.json()).then(data => {
      const upm = data.unitsPerEm || 1000;
      const glyphs = {};
      for (const [ch, g] of Object.entries(data.glyphs || {})) {
        glyphs[ch] = { ch, adv: g.advanceWidth || upm / 2, d: g.d || "", eyes: g.eyes || [], _p: null };
      }
      if (!glyphs[" "]) glyphs[" "] = { ch: " ", adv: upm / 4, d: "", eyes: [] };
      const rank = c => /[A-Z]/.test(c) ? 0 : /[a-z]/.test(c) ? 1 : /[0-9]/.test(c) ? 2 : 3;
      const font = {
        url, data, upm, glyphs,
        name: data.name || url,
        asc: data.ascender ?? upm * 0.8, desc: data.descender ?? -upm * 0.2,
        cap: data.capHeight ?? upm * 0.7, xh: data.xHeight ?? upm * 0.5,
        eye: data.eye || null,
        chars: Object.keys(glyphs).filter(c => c.trim()).sort((a, b) => rank(a) - rank(b) || a.codePointAt(0) - b.codePointAt(0)),
        glyph(ch) {
          const g = glyphs[ch] || glyphs[ch.toUpperCase()] || glyphs[ch.toLowerCase()] || null;
          if (g && !g._p) g._p = new Path2D(g.d);
          return g;
        },
        /* advance of a string in font units (unknown characters are skipped) */
        measure(text, track = 0) {
          let w = 0, n = 0;
          for (const ch of text) { const g = this.glyph(ch); if (g) { w += g.adv; n++; } }
          return w + Math.max(0, n - 1) * track;
        }
      };
      return font;
    }));
  }

  /* draw text with the left end of its baseline at (x, y); size in px.
     onGlyph(g, x, k) is called for each glyph (x = left of its advance box, k = px per unit) */
  function drawText(ctx, font, text, x, y, size, opts = {}) {
    const k = size / font.upm, track = opts.track || 0;
    let pen = x;
    for (const ch of text) {
      const g = font.glyph(ch); if (!g) continue;
      ctx.save(); ctx.translate(pen, y); ctx.scale(k, -k); ctx.fill(g._p); ctx.restore();
      if (opts.onGlyph) opts.onGlyph(g, pen, k);
      pen += (g.adv + track) * k;
    }
    return pen - x;
  }

  function eyeGeom(font, k, open) {
    const e = font.eye;
    const rx = e.w / 2 * k, ry = e.h / 2 * k;
    const sx = open > 1 ? 1 / Math.sqrt(open) : 1 + (1 - open) * 0.06;
    const w = rx * sx, h = Math.max(0.2, ry * open);
    const prx = e.pupil * k, pry = (e.pupilY || e.pupil * 1.2) * k;
    const rim = (e.rim || 13) * k;
    return { rx, ry, w, h, prx, pry, rim, rw: w + rim, rh: Math.max(ry * 0.68, ry * open) + rim };
  }

  function drawEyeBody(ctx, x, y, m, lx, ly, white, ink) {
    ctx.beginPath(); ctx.ellipse(x, y, m.w, m.h, 0, 0, Math.PI * 2);
    ctx.fillStyle = white; ctx.fill();
    ctx.save(); ctx.clip();
    const px = x + lx * Math.max(0, m.w - m.prx) * 0.85;
    const py = y + ly * Math.max(0, m.h - m.pry) * 0.82;
    ctx.beginPath(); ctx.ellipse(px, py, m.prx, m.pry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ink; ctx.fill();
    ctx.beginPath(); ctx.arc(px - m.prx * 0.30, py - m.pry * 0.32, m.prx * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.beginPath(); ctx.arc(px + m.prx * 0.30, py + m.pry * 0.30, m.prx * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.restore();
  }

  /* one open cartoon eye centred at (x, y) px; k = px per font unit; open 0..1.15 */
  function drawEye(ctx, font, x, y, k, open, lx = 0, ly = 0, white = "#F5F6F8", ink = "#0E1015") {
    if (open <= 0.02 || !font.eye) return;
    const m = eyeGeom(font, k, open);
    ctx.beginPath(); ctx.ellipse(x, y - 2 * k, m.rw, m.rh, 0, 0, Math.PI * 2);
    ctx.fillStyle = ink; ctx.fill();
    drawEyeBody(ctx, x, y, m, lx, ly, white, ink);
  }

  /* draw a pair/set of eyes in two passes (all dark cartoon rims first, then scleras & pupils)
     so side-by-side touching eyes never have one eye's rim overlap the other's white */
  function drawEyes(ctx, font, pts, k, open, gazeFn, white = "#F5F6F8", ink = "#0E1015") {
    if (open <= 0.02 || !font.eye || !pts.length) return;
    const m = eyeGeom(font, k, open);
    ctx.fillStyle = ink;
    for (const [sx, sy] of pts) {
      ctx.beginPath(); ctx.ellipse(sx, sy - 2 * k, m.rw, m.rh, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < pts.length; i++) {
      const [sx, sy] = pts[i];
      const [lx, ly] = gazeFn ? gazeFn(sx, sy, i) : [0, 0];
      drawEyeBody(ctx, sx, sy, m, lx, ly, white, ink);
    }
  }

  /* compile into a real font so DOM text can use it (opentype.js) */
  async function compile(font, family) {
    if (!window.opentype) throw new Error("opentype.js not loaded");
    const glyphs = [new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: Math.round(font.upm / 2), path: new opentype.Path() })];
    for (const g of Object.values(font.glyphs)) {
      const cp = g.ch.codePointAt(0);
      glyphs.push(new opentype.Glyph({ name: "uni" + cp.toString(16).toUpperCase().padStart(4, "0"), unicode: cp, advanceWidth: Math.round(g.adv), path: toOtPath(g.d) }));
    }
    const ot = new opentype.Font({ familyName: family, styleName: "Regular", unitsPerEm: font.upm, ascender: Math.round(font.asc), descender: Math.round(font.desc), glyphs });
    const face = new FontFace(family, ot.toArrayBuffer());
    await face.load(); document.fonts.add(face);
    font.family = family;
    return font;
  }
  /* SVG path data → opentype.Path. Commands M L H V C S Q T Z, absolute and relative. */
  function toOtPath(d) {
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
      else if (C === "S") { const sm = /[CS]/.test(prev), a = sm ? 2 * x - lcx : x, b = sm ? 2 * y - lcy : y; const c = ox + num(), e = oy + num(); x = ox + num(); y = oy + num(); p.curveTo(a, b, c, e, x, y); lcx = c; lcy = e; }
      else if (C === "Q") { const a = ox + num(), b = oy + num(); x = ox + num(); y = oy + num(); p.quadTo(a, b, x, y); lqx = a; lqy = b; }
      else if (C === "T") { const sm = /[QT]/.test(prev), a = sm ? 2 * x - lqx : x, b = sm ? 2 * y - lqy : y; x = ox + num(); y = oy + num(); p.quadTo(a, b, x, y); lqx = a; lqy = b; }
      else { i++; }
      prev = C;
    }
    return p;
  }

  /* ── pointer, shared by every eye layer ── */
  const P = { x: -1e5, y: -1e5, on: false };
  let offTimer = 0;
  const seen = e => { P.x = e.clientX; P.y = e.clientY; P.on = true; clearTimeout(offTimer); if (e.pointerType === "touch") offTimer = setTimeout(() => (P.on = false), 1600); };
  addEventListener("pointermove", seen, { passive: true });
  addEventListener("pointerdown", seen, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => (P.on = false));

  /* ── open-eye layer over DOM text ──
     The closed lids are cut into the outlines. This layer draws the open cartoon
     eyes (dark socket rim, plump vertical sclera, pupil, dual highlights) on top,
     per character, with spring squash-and-stretch and blinks. */
  const NS = "http://www.w3.org/2000/svg";
  const layers = new Set();
  const ascRatio = {};
  let uidSeq = 0;

  function baselineRatio(family) {
    if (ascRatio[family] != null) return ascRatio[family];
    const box = document.createElement("div");
    box.style.cssText = `position:absolute;left:-9999px;top:0;font:100px/1 "${family}";white-space:nowrap`;
    box.innerHTML = `<span>H</span><i style="display:inline-block;width:1px;height:0"></i>`;
    document.body.appendChild(box);
    const top = box.firstChild.getBoundingClientRect().top, base = box.lastChild.getBoundingClientRect().bottom;
    box.remove();
    return (ascRatio[family] = (base - top) / 100);
  }

  function eyes(el, font, opts = {}) {
    const host = opts.inside ? el : el.parentNode;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "eye-layer"); svg.setAttribute("aria-hidden", "true");
    host.appendChild(svg);
    const clipId = "eye-clip-" + (++uidSeq);
    const L = { el, host, svg, font, mode: opts.mode || "hover", reach: opts.reach ?? 0.3, chars: [], inView: true, dirty: true };
    const range = document.createRange();

    L.layout = () => {
      svg.textContent = ""; L.chars = [];
      if (!font.eye || !font.family) return;
      const E = font.eye, rx = E.w / 2, ry = E.h / 2, prx = E.pupil, pry = E.pupilY || E.pupil * 1.2, rim = E.rim || 13;
      const defs = document.createElementNS(NS, "defs");
      defs.innerHTML = `<clipPath id="${clipId}"><ellipse rx="${rx}" ry="${ry}"/></clipPath>`;
      svg.appendChild(defs);

      const hr = host.getBoundingClientRect();
      const ratio = baselineRatio(font.family);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const size = parseFloat(getComputedStyle(node.parentElement).fontSize) || 16;
        const k = size / font.upm, text = node.data;
        for (let i = 0; i < text.length; i++) {
          const g = font.glyphs[text[i]];
          if (!g || !g.eyes.length) continue;
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getClientRects()[0];
          if (!r || !r.width) continue;
          const left = r.left - hr.left, top = r.top - hr.top, base = top + ratio * size;
          const c = {
            box: [left, base - font.cap * k, left + g.adv * k, base],
            k, eyes: [],
            open: L.mode === "open" ? 1 : 0, v: 0,
            hold: 0, blink: 1.2 + Math.random() * 4.5
          };
          const rimBack = document.createElementNS(NS, "g");
          const eyeFront = document.createElementNS(NS, "g");
          svg.appendChild(rimBack);
          svg.appendChild(eyeFront);

          for (const [ex, ey] of g.eyes) {
            const rimEl = document.createElementNS(NS, "ellipse");
            rimEl.setAttribute("rx", String(rx + rim));
            rimEl.setAttribute("ry", String(ry + rim));
            rimEl.setAttribute("class", "eye-ink");
            rimEl.setAttribute("transform", "scale(0)");
            rimBack.appendChild(rimEl);

            const gEl = document.createElementNS(NS, "g");
            gEl.setAttribute("clip-path", `url(#${clipId})`);
            gEl.innerHTML = `<ellipse rx="${rx}" ry="${ry}" class="eye-white"/><g><ellipse rx="${prx}" ry="${pry}" class="eye-ink"/><circle cx="${(-prx * 0.30).toFixed(1)}" cy="${(-pry * 0.32).toFixed(1)}" r="${(prx * 0.34).toFixed(1)}" fill="#FFFFFF"/><circle cx="${(prx * 0.30).toFixed(1)}" cy="${(pry * 0.30).toFixed(1)}" r="${(prx * 0.15).toFixed(1)}" fill="#FFFFFF"/></g>`;
            gEl.setAttribute("transform", "scale(0)");
            eyeFront.appendChild(gEl);

            c.eyes.push({ x: left + ex * k, y: base - ey * k, rimEl, el: gEl, pupil: gEl.lastChild, last: "", lastR: "", lastP: "" });
          }
          L.chars.push(c);
        }
      }
      L.dirty = true;
    };

    L.tick = dt => {
      const hr = host.getBoundingClientRect();
      const px = P.x - hr.left, py = P.y - hr.top;
      const E = font.eye, rx = E.w / 2, ry = E.h / 2, prx = E.pupil, pry = E.pupilY || E.pupil * 1.2;
      for (const c of L.chars) {
        const [x0, y0, x1, y1] = c.box, size = c.k * font.upm;
        const dx = Math.max(x0 - px, 0, px - x1), dy = Math.max(y0 - py, 0, py - y1);
        const near = P.on && Math.hypot(dx, dy) < size * L.reach;
        let target = L.mode === "open" ? 1 : L.mode === "closed" ? 0 : near ? 1 : 0;
        if (target) c.hold = 0.5; else if (c.hold > 0) { c.hold -= dt; target = 1; }
        if (target && !reduceMotion) {
          c.blink -= dt;
          if (c.blink < 0) {
            if (c.blink < -0.13) c.blink = Math.random() < 0.18 ? 0.18 : 1.8 + Math.random() * 4.5;
            else target = 0.04;
          }
        }
        if (reduceMotion) {
          c.open = target; c.v = 0;
        } else if (target > 0.5) {
          const a = (target - c.open) * 260 - c.v * 18;
          c.v += a * dt;
          c.open = Math.max(0, c.open + c.v * dt);
        } else {
          c.v = 0;
          c.open += (target - c.open) * Math.min(1, dt * 18);
        }

        const open = c.open;
        const sx = open > 1 ? 1 / Math.sqrt(open) : 1 + (1 - open) * 0.06;
        const sy = Math.max(0.004, open);
        const rsy = Math.max(0.72, open);

        for (const e of c.eyes) {
          let lx = 0, ly = 0;
          if (P.on) {
            const vx = px - e.x, vy = py - e.y, d = Math.hypot(vx, vy) || 1, f = Math.min(1, d / (size * 0.85));
            lx = vx / d * f; ly = vy / d * f;
          }
          const tr = open < 0.02 ? "scale(0)" : `translate(${e.x.toFixed(1)} ${e.y.toFixed(1)}) scale(${(c.k * sx).toFixed(4)} ${(c.k * sy).toFixed(4)})`;
          const trR = open < 0.02 ? "scale(0)" : `translate(${e.x.toFixed(1)} ${(e.y - 2 * c.k).toFixed(1)}) scale(${(c.k * sx).toFixed(4)} ${(c.k * rsy).toFixed(4)})`;
          const invY = sy < 1 ? 1 / Math.max(0.28, sy) : 1 / sy;
          const pt = `translate(${(lx * (rx - prx) * 0.85).toFixed(1)} ${(ly * (ry - pry) * 0.82).toFixed(1)}) scale(${(1 / sx).toFixed(3)} ${invY.toFixed(3)})`;
          if (trR !== e.lastR) { e.rimEl.setAttribute("transform", trR); e.lastR = trR; }
          if (tr !== e.last) { e.el.setAttribute("transform", tr); e.last = tr; }
          if (pt !== e.lastP) { e.pupil.setAttribute("transform", pt); e.lastP = pt; }
        }
      }
    };

    new IntersectionObserver(es => { L.inView = es[0].isIntersecting; }, { rootMargin: "60px" }).observe(host);
    const ro = new ResizeObserver(() => L.layout());
    ro.observe(el);
    if (el.isContentEditable || el.tagName === "TEXTAREA") el.addEventListener("input", () => L.layout());
    L.setMode = m => { L.mode = m; };
    L.destroy = () => { ro.disconnect(); svg.remove(); layers.delete(L); };
    layers.add(L);
    L.layout();
    start();
    return L;
  }

  let running = false, last = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const L of layers) if (L.inView && L.chars.length) L.tick(dt, now);
    if (layers.size && !document.hidden) requestAnimationFrame(loop); else running = false;
  }
  function start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  addEventListener("resize", () => { clearTimeout(start._r); start._r = setTimeout(() => layers.forEach(L => L.layout()), 120); });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", () => layers.forEach(L => L.layout()));

  return { load, drawText, drawEye, drawEyes, compile, eyes, pointer: P, layers };
})();
