/* ═══════════════════════════════════════════════════════════════════
   把你的字体加到这里 · ADD YOUR FONTS HERE
   ───────────────────────────────────────────────────────────────────
   1. Put the font file in fonts/  (woff2 is smallest)
   2. Add an entry below with  src: "fonts/YourFont.woff2"  and a unique
      `family` name. The page registers the file for you.
   3. List the variable axes you want as sliders (or leave axes: []).
   Text fields take { en, zh } so the language switch can pick one.
   Entries without `src` use a Google Fonts stand-in (the placeholders).
   ═══════════════════════════════════════════════════════════════════ */
const FONTS = [
  {
    id: "halde",
    name: { en: "Halde Grotesk", zh: "哈尔德黑体" },
    family: "Bricolage Grotesque", standIn: "Bricolage Grotesque",
    placeholder: true, year: "2026", script: "latin", sample: "Ag", hero: "Ag",
    category: { en: "Display sans", zh: "标题无衬线" },
    styles: { en: "Variable, 1 file", zh: "可变字体，1 个文件" },
    axes: [
      { tag: "wght", min: 200, max: 800, value: 640 },
      { tag: "wdth", min: 75, max: 100, value: 86 },
      { tag: "opsz", min: 12, max: 96, value: 96 }
    ],
    note: {
      en: "A display grotesque with a tall x-height and squared shoulders. The width axis narrows the counters before the stems, so condensed settings stay open at small sizes.",
      zh: "一款标题用的无衬线体，x 字高偏高，肩部方正。宽度轴先收窄字怀、再动主干，所以窄体在小字号下依然通透。"
    },
    tester: { en: "Glyphs dream in vectors", zh: "Glyphs dream in vectors" },
    prompt: {
      en: `<span class="k">ROLE</span>  You are a senior type designer at a print studio.
<span class="k">BRIEF</span> Draw a display grotesque for posters and covers.
- x-height 0.54 em, cap height 0.72 em, 1000 UPM
- squared shoulders on n m h u; terminals cut horizontal
- ink traps on interior joins, visible only above 120 px
- width axis 75 to 100: narrow the counters, keep stems
<span class="k">OUTPUT</span> One SVG per glyph, baseline at y=0, no strokes,
closed contours only. Start with H O n o a g, then stop.
<span class="k">REVIEW</span> I will reject curves with more than 4 points
per quadrant. Ask before changing proportions.`,
      zh: `<span class="k">角色</span>  你是印刷工作室的资深字体设计师。
<span class="k">需求</span>  设计一款用于海报和封面的标题无衬线体。
- x 字高 0.54 em，大写高 0.72 em，1000 UPM
- n m h u 的肩部做方；笔画末端水平切
- 内部转角加墨阱，只在 120 px 以上可见
- 宽度轴 75 到 100：收窄字怀，主干不变
<span class="k">输出</span>  每个字形一个 SVG，基线 y=0，只用闭合路径，
不用描边。先画 H O n o a g，画完停下。
<span class="k">审核</span>  每个象限超过 4 个点的曲线我会退回。
改比例之前先问我。`
    },
    process: [
      [{ en: "Brief", zh: "写需求" }, { en: "A written spec with metrics and six control glyphs.", zh: "写清楚度量数值，定下六个控制字形。" }],
      [{ en: "Generate and pick", zh: "生成与挑选" }, { en: "About 40 rounds of variations, three directions kept.", zh: "大约 40 轮变体，留下三个方向。" }],
      [{ en: "Redraw", zh: "重绘" }, { en: "Outlines rebuilt in Glyphs with a clean point structure.", zh: "在 Glyphs 里重画轮廓，整理节点。" }],
      [{ en: "Space and kern", zh: "间距与字偶" }, { en: "Sidebearings set from n and o, then class kerning.", zh: "以 n 和 o 定字距，再做分组字偶。" }]
    ]
  },
  {
    id: "morrow",
    name: { en: "Morrow Text", zh: "晨读衬线" },
    family: "Newsreader", standIn: "Newsreader",
    placeholder: true, year: "2025", script: "latin", sample: "Rg", hero: "Rg", italic: true,
    category: { en: "Text serif", zh: "正文衬线" },
    styles: { en: "Roman and italic", zh: "正体与斜体" },
    axes: [
      { tag: "wght", min: 200, max: 800, value: 420 },
      { tag: "opsz", min: 6, max: 72, value: 72 }
    ],
    note: {
      en: "A serif for long reading on screens. Moderate contrast, open apertures, and an italic that keeps the roman's rhythm instead of turning into a script.",
      zh: "一款适合在屏幕上长时间阅读的衬线体。粗细对比适中，开口放得很开；斜体沿用正体的节奏，不往手写体的方向走。"
    },
    tester: { en: "The quiet weight of a well-set paragraph", zh: "The quiet weight of a well-set paragraph" },
    prompt: {
      en: `<span class="k">ROLE</span>  Type designer who specialises in text faces.
<span class="k">BRIEF</span> A screen-first reading serif.
- contrast thick:thin about 2.2 at 12 px
- wedge serifs, bracketed, 18 units deep
- italic: same skeleton, 9 degree slant, single-storey a
<span class="k">OUTPUT</span> Proof sheet: "Hamburgefonstiv" at 12, 16, 24 px.
<span class="k">CONSTRAINT</span> Nothing decorative. If a choice hurts
legibility at 12 px, drop it and tell me why.`,
      zh: `<span class="k">角色</span>  专做正文字体的设计师。
<span class="k">需求</span>  一款以屏幕阅读为主的衬线体。
- 12 px 下粗细对比约 2.2:1
- 楔形衬线，带弧形过渡，深 18 个单位
- 斜体：同一骨架，倾斜 9 度，单层 a
<span class="k">输出</span>  样张："Hamburgefonstiv"，12、16、24 px 各一行。
<span class="k">约束</span>  不要装饰。如果某个处理会影响 12 px 的
可读性，就去掉，并告诉我原因。`
    },
    process: [
      [{ en: "Brief", zh: "写需求" }, { en: "Reading situations first: phones, e-readers, long articles.", zh: "先列阅读场景：手机、电子书、长文章。" }],
      [{ en: "Proof loop", zh: "打样循环" }, { en: "Every round checked at real pixel sizes.", zh: "每一轮都在真实像素尺寸下检查。" }],
      [{ en: "Italic", zh: "斜体" }, { en: "Built from the roman skeleton, then corrected by hand.", zh: "从正体骨架推出，再手工修正。" }],
      [{ en: "Rendering check", zh: "渲染测试" }, { en: "Tested on Windows and Android renderers.", zh: "在 Windows 和 Android 上测试显示效果。" }]
    ]
  },
  {
    id: "lumen",
    name: { en: "Lumen Mono", zh: "流明等宽" },
    family: "Martian Mono", standIn: "Martian Mono",
    placeholder: true, year: "2025", script: "latin", sample: "{}", hero: "{0}",
    category: { en: "Monospace", zh: "等宽" },
    styles: { en: "Variable, 2 axes", zh: "可变字体，2 个轴" },
    axes: [
      { tag: "wght", min: 100, max: 800, value: 380 },
      { tag: "wdth", min: 75, max: 112.5, value: 100 }
    ],
    note: {
      en: "A monospace for code and data tables. Slashed zero, a clear difference between 1, l and I, and a width axis so dense dashboards can tighten columns without shrinking the type.",
      zh: "一款写代码、排数据表用的等宽字体。零带斜线，1、l、I 一眼能分清；宽度轴可以让密集的表格收紧列宽，而不用缩小字号。"
    },
    tester: { en: "const glyph = draw(prompt, 0x1F);", zh: "const glyph = draw(prompt, 0x1F);" },
    prompt: {
      en: `<span class="k">ROLE</span>  You design programming fonts.
<span class="k">BRIEF</span> Monospace, advance width 600 units.
- tell apart: 0 O o, 1 l I |, 5 S, 2 Z
- rectangular dots on i j : ; for crisp rendering
- width axis 75 to 112.5 on the same cell logic
<span class="k">TEST</span> Render a 40-line TypeScript file and a CSV
with 12 numeric columns. Flag any glyph that collides.`,
      zh: `<span class="k">角色</span>  你专门设计编程字体。
<span class="k">需求</span>  等宽，步进宽度 600 个单位。
- 必须区分：0 O o、1 l I |、5 S、2 Z
- i j : ; 的点用方形，显示更锐利
- 宽度轴 75 到 112.5，沿用同一套格子逻辑
<span class="k">测试</span>  渲染一个 40 行的 TypeScript 文件和一个
12 列数字的 CSV，标出所有会撞在一起的字形。`
    },
    process: [
      [{ en: "Brief", zh: "写需求" }, { en: "A table of easily confused characters, written before any drawing.", zh: "动笔之前先列出容易混淆的字符表。" }],
      [{ en: "Generate", zh: "生成" }, { en: "Glyphs generated by group: digits, brackets, operators.", zh: "按类别生成：数字、括号、运算符。" }],
      [{ en: "Cell grid", zh: "网格" }, { en: "Everything rebuilt on a 600-unit grid.", zh: "全部在 600 单位的网格上重建。" }],
      [{ en: "Real text", zh: "真实文本" }, { en: "Tested in editors, terminals and spreadsheets.", zh: "在编辑器、终端和表格里实测。" }]
    ]
  },
  {
    id: "moxian",
    name: { en: "Moxian Song", zh: "墨线宋" },
    family: "Noto Serif SC", standIn: "Noto Serif SC",
    placeholder: true, year: "2026", script: "cjk", sample: "永", hero: "永",
    category: { en: "Chinese display", zh: "中文标题" },
    styles: { en: "Variable, 200 to 900", zh: "可变字体，200 至 900" },
    axes: [{ tag: "wght", min: 200, max: 900, value: 700 }],
    note: {
      en: "A Song-style display face whose horizontal strokes thin out like a dry brush line. Drawn around the eight strokes of 永 first, then extended to 3,500 common characters.",
      zh: "一款标题用的宋体，横画像干笔一样逐渐变细。先围绕「永」字八法画出基本笔画，再扩展到 3500 个常用字。"
    },
    tester: { en: "字里行间，自有天地", zh: "字里行间，自有天地" },
    prompt: {
      zh: `<span class="k">角色</span>  资深中文字体设计师，擅长宋体。
<span class="k">需求</span>  设计一款展示用宋体。
- 横画极细，起笔有干笔飞白感；竖画粗壮
- 字面率 92%，中宫略收
- 以「永」字八法为基准：点 横 竖 钩 提 撇 短撇 捺
<span class="k">输出</span>  先出「永 东 国 酬 鹰 袋」六字，
1000×1000 em 框，SVG 闭合路径。
<span class="k">审核</span>  笔画交叉处必须留墨阱，否则重画。`,
      en: `<span class="k">ROLE</span>  Senior Chinese type designer, Song style.
<span class="k">BRIEF</span> A display Song typeface.
- hairline horizontals with a dry-brush start; heavy verticals
- face ratio 92%, centre slightly tightened
- built on the eight strokes of 永
<span class="k">OUTPUT</span> Six characters first: 永 东 国 酬 鹰 袋,
1000×1000 em box, closed SVG paths.
<span class="k">REVIEW</span> Every stroke crossing needs an ink trap,
otherwise redraw it.`
    },
    process: [
      [{ en: "Brief", zh: "写需求" }, { en: "Six control characters that cover the main stroke types.", zh: "选六个控制字，覆盖主要笔画类型。" }],
      [{ en: "Components", zh: "部件" }, { en: "Radicals generated and reviewed as separate parts.", zh: "偏旁部首作为独立部件生成、审核。" }],
      [{ en: "Assembly", zh: "组字" }, { en: "Characters assembled from approved components.", zh: "用审核通过的部件拼出整字。" }],
      [{ en: "Grey value", zh: "灰度" }, { en: "Density evened out across 3,500 characters.", zh: "统一 3500 个字的黑白密度。" }]
    ]
  }
];

const GLYPHS = {
  latin: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@?!#%(){}*+=/".split(""),
  cjk: "永字体墨线宋天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏东国酬鹰袋山水风云书画".split("")
};
const PRESETS = {
  latin: {
    en: [["Pangram", "Sphinx of black quartz, judge my vow"], ["Display", "Glyphs dream in vectors"], ["Numerals", "0123456789 3.14 1:1"], ["Caps", "HAMBURGEFONSTIV"]],
    zh: [["全字母句", "Sphinx of black quartz, judge my vow"], ["标题", "Glyphs dream in vectors"], ["数字", "0123456789 3.14 1:1"], ["大写", "HAMBURGEFONSTIV"]]
  },
  cjk: {
    en: [["Phrase", "字里行间，自有天地"], ["永 ×5", "永永永永永"], ["Poem", "山高月小，水落石出"], ["Mixed", "Fontasy 字体幻想 2026"]],
    zh: [["短句", "字里行间，自有天地"], ["永字", "永永永永永"], ["诗句", "山高月小，水落石出"], ["混排", "Fontasy 字体幻想 2026"]]
  }
};
const WATERFALL = {
  latin: { en: "Every prompt is a sketch, every curve is a decision.", zh: "Every prompt is a sketch, every curve is a decision." },
  cjk: { en: "永和九年，岁在癸丑，暮春之初", zh: "永和九年，岁在癸丑，暮春之初" }
};
