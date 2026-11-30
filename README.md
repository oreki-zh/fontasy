# Fontasy

A type design portfolio. Typefaces and type experiments, shown as specimens.

**Pages:** [Home](index.html) · [Fonts](fonts.html) · [Playground](playground.html) — English and 中文, switchable in the top bar.

- **Home:** a WebGL hero where the cursor refracts the letters like a liquid lens.
- **Fonts:** specimens, a type tester with variable-axis sliders, a waterfall and a glyph inspector.
- **Playground:** letters assembled from falling tetrominoes, letters made of 7,000 particles, and a weight field that follows the cursor.

The typefaces are designed with AI models from a shared guide ([`.claude/skills/typeface-glyph-design`](.claude/skills/typeface-glyph-design/SKILL.md)) and saved as glyph JSON files that the site compiles into fonts in the browser. The current four families are placeholders.

Static HTML, CSS and JS; no build step. Run locally with `python3 -m http.server`.

For contributors and AI agents: see [AGENTS.md](AGENTS.md).
