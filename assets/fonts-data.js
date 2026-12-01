/* ═══════════════════════════════════════════════════════════════════
   FONT LIST
   ───────────────────────────────────────────────────────────────────
   Each entry is one family on fonts.html.

   glyphs: "fonts/<id>.json"   a glyph file in the Fontasy JSON format,
                               compiled into a real font in the browser.
                               Format and design rules:
                               .claude/skills/typeface-glyph-design/SKILL.md
   src: "fonts/<file>.woff2"   a finished font file instead

   Text fields take { en, zh } for the language switch.
   Latin only: there are no Chinese fonts on this site.
   ═══════════════════════════════════════════════════════════════════ */
const FONTS = [
  {
    id: "oculi",
    name: { en: "Oculi", zh: "Oculi" },
    family: "Oculi", glyphs: "fonts/oculi.json",
    year: "2026", sample: "Oo", hero: "Aa",
    category: { en: "Display · Rounded", zh: "展示 · 圆体" },
    styles: { en: "Regular", zh: "常规" },
    axes: [],
    tester: "Sphinx of black quartz, judge my vow"
  },
  {
    id: "wesen",
    name: { en: "Wesen", zh: "Wesen" },
    family: "Wesen", glyphs: "fonts/wesen.json",
    year: "2026", sample: "Ag", hero: "Ag",
    category: { en: "Sans · Neo-Grotesque", zh: "无衬线 · 新哥特体" },
    styles: { en: "Regular", zh: "常规" },
    axes: [],
    tester: "Sphinx of black quartz, judge my vow"
  }
];

const PRESETS = [
  ["Aa", "Sphinx of black quartz, judge my vow"],
  ["ABC", "HAMBURGEFONSTIV"],
  ["abc", "the quick brown fox jumps over the lazy dog"],
  ["123", "0123456789"],
  ["&?!", "& @ # % * + = ( ) [ ] { } ? !"]
];
const WATERFALL = "Hamburgefonstiv 0123456789";
