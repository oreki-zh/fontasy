/* Shared helpers, language switching, nav state. Loaded on every page. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isCJK = s => /[　-鿿＀-￯]/.test(s);
const hex = s => "U+" + s.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");

/* ── language ── */
const LANG_KEY = "fontasy-lang";
let LANG = (() => {
  try { const v = localStorage.getItem(LANG_KEY); if (v === "en" || v === "zh") return v; } catch (e) {}
  return /^zh/i.test(navigator.language || "") ? "zh" : "en";
})();
/* t("key", {n: 3}) → string for the current language */
function t(key, vars) {
  let s = (I18N[LANG] && I18N[LANG][key]) ?? I18N.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
  return s;
}
/* pick from a {en, zh} object, or return a plain value as is */
const L = v => (v && typeof v === "object" && !Array.isArray(v) && ("en" in v || "zh" in v)) ? (v[LANG] ?? v.en) : v;

function applyLang() {
  document.documentElement.lang = LANG === "zh" ? "zh-CN" : "en";
  $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  $$(".lang button").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === LANG));
  const title = document.body.dataset["title" + (LANG === "zh" ? "Zh" : "En")];
  if (title) document.title = title;
}
function setLang(l) {
  if (l === LANG) return;
  LANG = l;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  applyLang();
  document.dispatchEvent(new CustomEvent("langchange", { detail: l }));
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".lang button");
  if (b) setLang(b.dataset.lang);
});
applyLang();

/* ── small UI helpers ── */
function toast(msg) {
  const el = $("#toast"); if (!el) return;
  el.textContent = msg; el.classList.add("show");
  clearTimeout(el._h); el._h = setTimeout(() => el.classList.remove("show"), 1800);
}
function selectFallback(el) {
  if (!el) return;
  const r = document.createRange(); r.selectNodeContents(el);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  toast(t("toast.select"));
}
function copyText(text, el) {
  try { navigator.clipboard.writeText(text).then(() => toast(t("toast.copied")), () => selectFallback(el)); }
  catch (e) { selectFallback(el); }
}

/* run a loop only while its element is on screen and the tab is visible */
function visibleLoop(el, tick) {
  let on = false, raf = 0, last = performance.now(), inView = false, enabled = true;
  const frame = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; tick(dt, now / 1000); raf = requestAnimationFrame(frame); };
  const start = () => { if (on) return; on = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { on = false; cancelAnimationFrame(raf); };
  const sync = () => (inView && enabled && !document.hidden) ? start() : stop();
  new IntersectionObserver(es => { inView = es[0].isIntersecting; sync(); }, { rootMargin: "80px" }).observe(el);
  document.addEventListener("visibilitychange", sync);
  return { setEnabled(v) { enabled = v; sync(); } };
}

/* wait for the web fonts canvases draw with (with a timeout so nothing hangs) */
const fontsReady = (async () => {
  const loads = [
    '800 100px "Bricolage Grotesque"', '400 100px "Bricolage Grotesque"',
    'italic 400 100px "Newsreader"', '400 100px "Newsreader"',
    '400 100px "Martian Mono"', '400 14px "Geist Mono"'
  ].map(f => document.fonts.load(f));
  loads.push(document.fonts.load('900 100px "Noto Serif SC"', "字体幻想永方块拼字天地墨山水像素八法"));
  await Promise.race([Promise.allSettled(loads), new Promise(r => setTimeout(r, 3500))]);
})();

/* ── section titles gain weight as they scroll in (variable font tied to scroll) ── */
window.addEventListener("load", () => {
  const titles = $$("[data-scrub]");
  if (window.gsap && window.ScrollTrigger && !reduceMotion) {
    gsap.registerPlugin(ScrollTrigger);
    titles.forEach(el => gsap.fromTo(el, { "--w": 220 }, { "--w": 780, ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "top 35%", scrub: 0.6 } }));
  } else titles.forEach(el => el.style.setProperty("--w", 700));
  const mail = $("#copyMail");
  if (mail) mail.addEventListener("click", () => copyText($("#mailAddr").textContent, $("#mailAddr")));
});
