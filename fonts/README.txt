Font files for fonts.html.

- AI-designed fonts: <id>.json in the fontasy-glyphs/1 format
  (see .claude/skills/typeface-glyph-design/SKILL.md), checked with
  python3 tools/check_font.py fonts/<id>.json
- Finished fonts: .woff2 / .otf files

Register each one in assets/fonts-data.js (glyphs: "fonts/<id>.json" or src: "fonts/<file>").
Proof sheets (*.proof.svg) written by the checker are for review and can be committed or ignored.
