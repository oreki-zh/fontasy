/* ═══════════════════════════════════════════════════════════════════
   FONT LIST · 字体列表
   ───────────────────────────────────────────────────────────────────
   Each entry is one family on fonts.html. Three ways to supply a font:

   1. glyphs: "fonts/<id>.json"   ← AI-designed fonts (recommended)
      A glyph file in the Fontasy JSON format. The page compiles it into a
      real font in the browser. Format and design rules:
      .claude/skills/typeface-glyph-design/SKILL.md
   2. src: "fonts/<file>.woff2"   ← a finished font file
   3. neither                      ← uses `family` from Google Fonts
                                     (the current placeholders)

   Text fields take { en, zh } for the language switch.
   ═══════════════════════════════════════════════════════════════════ */
const FONTS = [
  {
    id: "halde",
    name: { en: "Halde Grotesk", zh: "哈尔德黑体" },
    family: "Bricolage Grotesque", placeholder: true,
    year: "2026", script: "latin", sample: "Ag", hero: "Ag",
    category: { en: "Display sans", zh: "标题无衬线" },
    styles: { en: "Variable", zh: "可变" },
    axes: [
      { tag: "wght", min: 200, max: 800, value: 640 },
      { tag: "wdth", min: 75, max: 100, value: 86 },
      { tag: "opsz", min: 12, max: 96, value: 96 }
    ],
    tester: "Glyphs dream in vectors"
  },
  {
    id: "morrow",
    name: { en: "Morrow Text", zh: "晨读衬线" },
    family: "Newsreader", placeholder: true,
    year: "2025", script: "latin", sample: "Rg", hero: "Rg", italic: true,
    category: { en: "Text serif", zh: "正文衬线" },
    styles: { en: "Roman, Italic", zh: "正体、斜体" },
    axes: [
      { tag: "wght", min: 200, max: 800, value: 420 },
      { tag: "opsz", min: 6, max: 72, value: 72 }
    ],
    tester: "The quiet weight of a well-set paragraph"
  },
  {
    id: "lumen",
    name: { en: "Lumen Mono", zh: "流明等宽" },
    family: "Martian Mono", placeholder: true,
    year: "2025", script: "latin", sample: "{}", hero: "{0}",
    category: { en: "Monospace", zh: "等宽" },
    styles: { en: "Variable", zh: "可变" },
    axes: [
      { tag: "wght", min: 100, max: 800, value: 380 },
      { tag: "wdth", min: 75, max: 112.5, value: 100 }
    ],
    tester: "const glyph = draw(0x1F);"
  },
  {
    id: "moxian",
    name: { en: "Moxian Song", zh: "墨线宋" },
    family: "Noto Serif SC", placeholder: true,
    year: "2026", script: "cjk", sample: "永", hero: "永",
    category: { en: "Chinese Song", zh: "中文宋体" },
    styles: { en: "Variable", zh: "可变" },
    axes: [{ tag: "wght", min: 200, max: 900, value: 700 }],
    tester: "字里行间，自有天地"
  }
  /* Example of an AI-designed font from a glyph file:
  ,{
    id: "claude-01",
    name: { en: "Untitled 01", zh: "无题 01" },
    family: "Fontasy Untitled 01", glyphs: "fonts/claude-01.json",
    year: "2026", script: "latin", sample: "Ag", hero: "Ag",
    category: { en: "Display sans", zh: "标题无衬线" },
    axes: [], tester: "Sphinx of black quartz, judge my vow"
  }
  */
];

const GLYPHS = {
  latin: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@?!#%(){}*+=/".split(""),
  cjk: "永字体墨线宋天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏东国酬鹰袋山水风云书画".split("")
};
const PRESETS = {
  latin: [["Aa", "Sphinx of black quartz, judge my vow"], ["Ag", "Glyphs dream in vectors"], ["123", "0123456789 3.14 1:1"], ["ABC", "HAMBURGEFONSTIV"], ["&?!", "& @ # % * + = ( ) [ ] { } ? !"]],
  cjk: [["永", "永永永永永"], ["字", "字里行间，自有天地"], ["山", "山高月小，水落石出"], ["Aa", "Fontasy 字体幻想 2026"]]
};
const WATERFALL = {
  latin: "Every curve is a decision. 0123456789",
  cjk: "永和九年，岁在癸丑，暮春之初"
};
