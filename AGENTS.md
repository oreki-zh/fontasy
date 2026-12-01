# Fontasy · guide for AI agents

Read this before changing anything in this repository.

## What this site is

Fontasy is a personal **type design portfolio**. It shows typefaces and type experiments, and nothing else. The typefaces are designed with AI models (Claude, Gemini and others) following the guide in `.claude/skills/typeface-glyph-design/SKILL.md`, then shown here as specimens.

The site is **visual first**. The type is the content.

- Keep copy to labels, names and numbers. No paragraphs explaining the work, no taglines, no marketing lines.
- Do not mention AI, models or prompts anywhere on the site.
- Visitors cannot upload fonts. The fonts page only displays the fonts listed in `assets/fonts-data.js`.
- Only Latin (English) typefaces. No Chinese fonts are designed or shown.
- Every piece of interface text exists in English and Chinese. The language switch shows one language at a time, never both mixed.

## Typefaces

- **Oculi** (`fonts/oculi.json`, source `tools/build_oculi.py`): a round monoline display face where glyphs carry a pair of side-by-side cartoon eyes. Closed lids with lashes are cut into the outlines, so the font works anywhere. The site draws the open eyes on top: they open when the pointer comes near, follow it, and blink.
- **Wesen** (`fonts/wesen.json`, source `tools/build_wesen.py`): a crisp Swiss technical neo-grotesque with flat horizontal apertures, optical stroke contrast, thinned shoulder joins, and tabular figures.
- Glyph JSON may carry eyes: a top-level `"eye": { "w", "h", "pupil" }` (font units) and per glyph `"eyes": [[x, y], …]` (eye centres). Any font with these fields gets eyes on the site.

## Pages

| File | Content |
| --- | --- |
| `index.html` | Home. WebGL "ink-lens" hero: a word in Oculi and its metric lines are drawn into a texture, a fluid trail from the cursor refracts it with an R/G/B split, and the eyes near the cursor open in the shader. Below it, links to the two other pages. |
| `fonts.html` | Font list, specimen with metadata, type tester (size, eyes: hover / open / closed), waterfall, glyph grid with a metrics inspector. |
| `playground.html` | A full-screen room of type experiments, one at a time, switched with ← →, the numbered list or `#id` in the URL: Watchers, Block Type, Glyph Dust, Gravity, Contours, Trail, Weight Field, Kaleidoscope, Cylinder, Elastic, Slit Wave. One text field feeds the current effect. |

## Files

```
index.html  fonts.html  playground.html
assets/site.css        all styles, design tokens at the top
assets/i18n.js         every UI string, { en, zh }
assets/common.js       helpers, language switch, render-loop and font-loading utilities
assets/glyphfont.js    GF: loads glyph JSON, draws it on canvas (Path2D), compiles it into a CSS font, eye layers over DOM text
assets/home.js         hero shader + home card art
assets/fonts-data.js   the list of fonts shown on fonts.html
assets/fonts.js        fonts page
assets/playground.js   the full-screen effects; each is { id, theme, words, init() → { resize, frame, setText, down, up, destroy } }
fonts/                 glyph JSON files (and their proof sheets)
tools/build_oculi.py   source of Oculi
tools/check_font.py    validates a glyph JSON file and writes a proof sheet
.claude/skills/typeface-glyph-design/SKILL.md   how to design a font for this site
```

No build step and no package manager. Libraries load from cdnjs, pinned: Three.js r128, GSAP 3.12.5 (+ ScrollTrigger), opentype.js 1.3.4, Matter.js 0.19.0 (playground Gravity). Interface fonts load from Google Fonts.

## Adding a typeface

1. Design it with the skill above. The output is `fonts/<id>.json` (format `fontasy-glyphs/1`: SVG path data in font units, y up, baseline 0).
2. Run `python3 tools/check_font.py fonts/<id>.json` and fix every error.
3. Add an entry to `FONTS` in `assets/fonts-data.js` with `glyphs: "fonts/<id>.json"`, a unique `family` name, `name: { en, zh }` and `category: { en, zh }`.
4. Finished font files (`.woff2`, `.otf`) work too: use `src: "fonts/<file>"` instead of `glyphs`.

## Design rules

- Palette: cool proof-paper grey `--paper`, ink `--ink`, one ultramarine accent `--ultra`. Dark ink panels for live stages. No other accent colours.
- Interface type: Bricolage Grotesque (display), Geist (body), Geist Mono (labels), Noto Serif SC (Chinese interface text only).
- No dither effects.
- Animations only run while visible and respect `prefers-reduced-motion`.
- Must work at phone width (390 px) with no horizontal scroll.

## Working on it

- Serve locally with `python3 -m http.server` and open `http://localhost:8000`. `fetch` of glyph JSON does not work from `file://`.
- When adding UI text, add both `en` and `zh` keys in `assets/i18n.js` and reference them with `data-i18n` or `t("key")`.
- Hosting: GitHub Pages from `main`, repository root (`.nojekyll` is present).
