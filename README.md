# Fontasy

A type design portfolio: a home page with an ink-lens shader, a fonts page with specimens, and a playground of type experiments. English and Chinese, switchable from the top bar.

Plain HTML, CSS and JS. No build step. Three.js r128 and GSAP 3.12.5 load from cdnjs; fonts come from Google Fonts.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home. The word and its metric lines are drawn into a WebGL texture; a fluid trail from the cursor refracts it and splits R, G and B. |
| `fonts.html` | Font list, specimen, variable-axis tester, waterfall, glyph grid with a metrics inspector, and a prompt & process tab. Drop any .ttf / .otf / .woff2 onto the page to test it (variable axes are read from the file). |
| `playground.html` | Block Type (letters built from falling tetrominoes), Glyph Dust (Three.js point cloud), Weight Field (variable font axes follow the cursor). |

## Editing

- **Copy, both languages:** `assets/i18n.js`
- **Your fonts:** put files in `fonts/`, then add entries to `assets/fonts-data.js` with `src: "fonts/YourFont.woff2"`. Text fields take `{ en, zh }`.
- **Styles:** `assets/site.css`

## Run locally

Any static server works, for example `python3 -m http.server` in this folder, then open http://localhost:8000.

## Publish on GitHub Pages

Settings → Pages → Deploy from a branch → `main` / root.
