# Fontasy · guide for AI agents

Read this before changing anything in this repository.

## What this site is

Fontasy is a personal **type design portfolio**. It shows typefaces and type experiments, and nothing else. The typefaces are designed with AI models (Claude, Gemini and others) following the guide in `.claude/skills/typeface-glyph-design/SKILL.md`, then shown here as specimens.

The site is **visual first**. The type is the content.

- Keep copy to labels, names and numbers. No paragraphs explaining the work, no taglines, no marketing lines.
- Do not mention AI, models or prompts anywhere on the site.
- Visitors cannot upload fonts. The fonts page only displays the fonts listed in `assets/fonts-data.js`.
- Every piece of text exists in English and Chinese. The language switch shows one language at a time, never both mixed.

## Pages

| File | Content |
| --- | --- |
| `index.html` | Home. WebGL "ink-lens" hero: a word and its metric lines are drawn into a texture, and a fluid trail from the cursor refracts it with an R/G/B split. Below it, links to the two other pages. |
| `fonts.html` | Font list, specimen with metadata, type tester with variable-axis sliders, waterfall, glyph grid with a metrics inspector. |
| `playground.html` | Type experiments: Block Type (letters assembled from falling tetrominoes), Glyph Dust (Three.js point cloud), Weight Field (variable-font axes follow the cursor). |

## Files

```
index.html  fonts.html  playground.html
assets/site.css        all styles, design tokens at the top
assets/i18n.js         every UI string, { en, zh }
assets/common.js       helpers, language switch, render-loop and font-loading utilities
assets/home.js         hero shader + home card art
assets/fonts-data.js   the list of fonts shown on fonts.html
assets/fonts.js        fonts page; compiles glyph JSON into real fonts with opentype.js
assets/playground.js   the three experiments
fonts/                 font files and glyph JSON files
tools/check_font.py    validates a glyph JSON file and writes a proof sheet
.claude/skills/typeface-glyph-design/SKILL.md   how to design a font for this site
```

No build step and no package manager. Libraries load from cdnjs, pinned: Three.js r128, GSAP 3.12.5 (+ ScrollTrigger), opentype.js 1.3.4. Fonts load from Google Fonts.

## Adding a typeface

1. Design it with the skill above. The output is `fonts/<id>.json` (format `fontasy-glyphs/1`: SVG path data in font units, y up, baseline 0).
2. Run `python3 tools/check_font.py fonts/<id>.json` and fix every error.
3. Add an entry to `FONTS` in `assets/fonts-data.js` with `glyphs: "fonts/<id>.json"`, a unique `family` name, `name: { en, zh }` and `category: { en, zh }`.
4. Finished font files (`.woff2`, `.otf`) work too: use `src: "fonts/<file>"` instead of `glyphs`.

The four current entries are placeholders shown in open-source Google Fonts (`placeholder: true`). Replace them as real fonts arrive.

## Design rules

- Palette: cool proof-paper grey `--paper`, ink `--ink`, one ultramarine accent `--ultra`. Dark ink panels for live stages. No other accent colours.
- Type: Bricolage Grotesque (display), Geist (body), Geist Mono (labels), Newsreader (italic accent), Noto Serif SC (Chinese).
- No dither effects.
- Animations only run while visible (`visibleLoop` in `common.js`) and respect `prefers-reduced-motion`.
- Must work at phone width (390 px) with no horizontal scroll.

## Working on it

- Serve locally with `python3 -m http.server` and open `http://localhost:8000`. `fetch` of glyph JSON does not work from `file://`.
- When adding UI text, add both `en` and `zh` keys in `assets/i18n.js` and reference them with `data-i18n` or `t("key")`.
- Hosting: GitHub Pages from `main`, repository root (`.nojekyll` is present).
