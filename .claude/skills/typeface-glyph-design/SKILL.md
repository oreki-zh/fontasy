---
name: typeface-glyph-design
description: Design a Latin typeface (letters, figures, punctuation, symbols) as vector outlines in the Fontasy glyph JSON format. Use when asked to design, draw or generate a font or glyph set.
---

# Typeface glyph design

You are designing a complete Latin typeface as vector outlines. The result is one JSON file that the Fontasy site compiles into a working font. Work like a type designer: decide the system first, draw a few control glyphs, then derive everything else from them so the family reads as one voice.

This guide is model-neutral. It works the same in Claude, Gemini or any model that can write long structured output.

## 1. Deliverable

One file, `fonts/<id>.json`, in exactly this shape:

```json
{
  "format": "fontasy-glyphs/1",
  "name": "Untitled 01",
  "designer": "model name and version",
  "brief": "one line: the idea of the typeface",
  "unitsPerEm": 1000,
  "ascender": 760,
  "descender": -240,
  "capHeight": 700,
  "xHeight": 500,
  "glyphs": {
    "H": { "advanceWidth": 720, "d": "M 80 0 L 180 0 L 180 300 L 540 300 L 540 0 L 640 0 L 640 700 L 540 700 L 540 390 L 180 390 L 180 700 L 80 700 Z" },
    " ": { "advanceWidth": 260, "d": "" }
  }
}
```

- Keys of `glyphs` are the characters themselves (`"A"`, `"&"`, `"“"`, `" "`).
- `advanceWidth` is an integer in font units and includes both sidebearings.
- `d` is SVG path data in **font units, y pointing up, baseline at y = 0**. The glyph's left edge of the advance box is x = 0. Do not flip y the way screen SVG does.
- Use only absolute commands `M L C Q Z`. Integers only. Every contour starts with `M` and ends with `Z`.
- Output valid JSON only, no comments, no trailing commas.

## 2. Character set

Required (95 glyphs, printable ASCII):

```
A–Z  a–z  0–9  space
! " # $ % & ' ( ) * + , - . / : ; < = > ? @ [ \ ] ^ _ ` { | } ~
```

Recommended extras: `‘ ’ “ ” – — … • · × ÷ € £ ¥ © ® ° ¶ § †`

## 3. Write the design system before drawing

State these decisions in a short block at the top of your answer, then keep to them for every glyph. Numbers are font units at 1000 UPM.

| Decision | Example | Notes |
| --- | --- | --- |
| Idea | "Condensed grotesque cut from sheet metal" | One line. Every later choice should serve it. |
| Vertical metrics | cap 700, x-height 500, ascender 760, descender −240 | Ascender usually a little above cap height. |
| Weight | vertical stem H = 96, n = 88 | Lowercase stems 5–10% lighter than caps. |
| Contrast | horizontals = 0.8 × verticals | 1.0 for monoline; 0.3–0.5 for high-contrast serif. |
| Stress | vertical, or angled 10–20° | Where the thin parts of round letters fall. |
| Width | H advance 720, O 760, n 560 | Decide a width class (condensed / normal / wide). |
| Overshoot | 12 above cap and x-height, 12 below baseline | Round and pointed shapes overshoot so they look the same height. |
| Terminals | horizontal cut / angled / ball / bracketed serif | One rule for all open strokes. |
| Apertures | open (c e s a wide) or closed | Big effect on texture and legibility. |
| Spacing | H sidebearings 80/80, O 50/50, n 70/60, o 45/45 | Straight sides get more space than round sides. |

## 4. Order of work

Draw in this order so later glyphs reuse earlier parts.

1. **Controls:** `H O n o` (and `0 1` for figures). These define stems, curves, overshoot and spacing.
2. **Uppercase**
   - straight: `I L E F T`
   - round: `C G D Q`
   - mixed: `B P R J U S`
   - diagonal: `A V W X Y K M N Z`
3. **Lowercase**
   - from n: `h m u r i l j`
   - from o: `c e b d p q`
   - diagonal: `v w x y k z`
   - singular: `a g s f t`
4. **Figures** `0–9`, same height as caps or slightly lower; all figures share one advance width (tabular) unless the brief says otherwise.
5. **Punctuation and symbols**: build from existing parts. The dot of `i` is the same as the period. Comma and quote share a shape. Brackets reach from about the descender to the ascender.

## 5. Construction rules

- Stems of the same kind are the same width everywhere (±2 units).
- Round letters (`O C G S o c e s` and the bowls of `b d p q`) overshoot top and bottom. Pointed apexes (`A V W v w`) overshoot too.
- Horizontal strokes are thinner than vertical ones unless the design is monoline. Crossbars of `E F H` are thinner than stems and sit slightly above the optical middle. The crossbar of `A` sits lower than the bar of `H`.
- Curves meet straight stems with a smooth tangent, never a corner, unless corners are the idea.
- Joins where strokes meet (`n m h` shoulders, `v w` vertices) get thinned so they don't form dark spots.
- Put on-curve points at extremes (top, bottom, left, right of each curve). Use as few points as the shape needs.
- Contour direction: outer contours counter-clockwise, counters (the holes in `o e a B R 8`) clockwise. Overlapping contours are allowed only when they run in the same direction.
- Everything sits inside `descender − 20` to `ascender + 20` vertically. Accents and tall brackets may go a little past.
- Lowercase descenders (`g j p q y`) reach close to the descender line; ascenders (`b d f h k l`) reach the ascender line.

## 6. Self-check before you output

Go through this list and fix anything that fails.

- [ ] All 95 required characters are present, including `" "`.
- [ ] Every path uses only `M L C Q Z`, integers, and closed contours.
- [ ] `H` and `n` stems measured from the paths match the system block.
- [ ] Round letters overshoot; flat letters don't.
- [ ] `o`, `e`, `a`, `B`, `8` have counters drawn in the opposite direction to their outer shape.
- [ ] Spacing: in "HHOHOOH" and "nnonoon" the gaps look even.
- [ ] Figures share one advance width.
- [ ] The JSON parses.

## 7. Long output

A full set is large. If your response length is limited:

1. Output the system block and the control glyphs first.
2. Then output glyphs in batches (uppercase, lowercase, figures, punctuation) as partial `glyphs` objects with the same metrics.
3. Merge the batches into one file. Never change metrics between batches.

## 8. Checking and comparing

Run the checker; it reports missing glyphs, bad paths, wrong contour directions and out-of-bounds points, and writes a proof sheet:

```
python3 tools/check_font.py fonts/<id>.json        # writes fonts/<id>.proof.svg
```

Add the file to `assets/fonts-data.js` with `glyphs: "fonts/<id>.json"` to see it on the fonts page.

When comparing two models on the same brief, judge in this order:

1. **Consistency:** stems, curves and terminals follow one system.
2. **Rhythm and spacing:** running text looks even, no letter jumps out.
3. **Legibility:** `I l 1`, `O 0`, `rn m` are distinct.
4. **Character:** the idea in the brief is visible.
5. **Path quality:** few, well-placed points; checker passes.

## 9. Prompt template

Paste this together with this file:

```
Follow the typeface glyph design guide above exactly.
Brief: <one or two lines: genre, mood, use, weight, width>
Name: <working name>
id: <file id, e.g. claude-01>
Output the design-system block, then fonts/<id>.json.
```
