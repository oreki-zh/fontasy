#!/usr/bin/env python3
"""Check a Fontasy glyph file and write a proof sheet.

Usage:  python3 tools/check_font.py fonts/<id>.json [--no-proof]

Reports missing glyphs, path problems, contour direction and bounds, then
writes fonts/<id>.proof.svg with every glyph on a metrics grid.
No dependencies beyond the Python standard library.
"""
import json
import re
import sys
from pathlib import Path

REQUIRED = [chr(c) for c in range(0x20, 0x7F)]
RECOMMENDED = list("‘’“”–—…•·×÷€£¥©®°¶§†")
TOKEN = re.compile(r"[MLHVCSQTZmlhvcsqtz]|-?\d*\.?\d+(?:[eE][-+]?\d+)?")
ARGS = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4, "T": 2, "Z": 0}


def parse(d):
    """Return (contours, issues). Each contour is a list of (x, y) points (on- and off-curve)."""
    issues, contours, cur = [], [], None
    toks = TOKEN.findall(d or "")
    i, cmd, x, y = 0, None, 0.0, 0.0
    while i < len(toks):
        t = toks[i]
        if t.isalpha():
            cmd = t
            i += 1
            if cmd not in "MLCQZ":
                issues.append(f"uses '{cmd}' (only absolute M L C Q Z are allowed)")
            if cmd.upper() == "Z":
                if cur:
                    contours.append(cur)
                cur = None
                continue
        if cmd is None:
            issues.append("path does not start with a command")
            break
        n = ARGS[cmd.upper()]
        vals = toks[i:i + n]
        if len(vals) < n or any(v.isalpha() for v in vals):
            issues.append(f"'{cmd}' is missing numbers")
            break
        nums = [float(v) for v in vals]
        if any(v != int(v) for v in nums):
            issues.append("non-integer coordinates")
        i += n
        rel = cmd.islower()
        C = cmd.upper()
        if C == "H":
            x = x + nums[0] if rel else nums[0]; pts = [(x, y)]
        elif C == "V":
            y = y + nums[0] if rel else nums[0]; pts = [(x, y)]
        else:
            pts = []
            for k in range(0, n, 2):
                px, py = nums[k], nums[k + 1]
                if rel:
                    px, py = x + px, y + py
                pts.append((px, py))
            x, y = pts[-1]
        if C == "M":
            if cur:
                issues.append("contour not closed with Z")
                contours.append(cur)
            cur = [pts[0]]
            cmd = "l" if rel else "L"
        else:
            if cur is None:
                issues.append("drawing before M")
                cur = []
            cur.extend(pts)
    if cur:
        issues.append("contour not closed with Z")
        contours.append(cur)
    return contours, sorted(set(issues))


def area(pts):
    return sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts))) / 2


def bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def inside(a, b):
    return a[0] >= b[0] and a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3] and a != b


def point_in(pt, poly):
    x, y = pt
    hit = False
    for k in range(len(poly)):
        (x1, y1), (x2, y2) = poly[k], poly[(k + 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


def depth(i, boxes, polys):
    """How many other contours enclose contour i (bbox prefilter, then point-in-polygon)."""
    probe = polys[i][0]
    return sum(1 for j, b in enumerate(boxes)
               if j != i and inside(boxes[i], b) and point_in(probe, polys[j]))


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    path = Path(sys.argv[1])
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        print(f"✗ not valid JSON: {e}")
        sys.exit(1)

    errors, warnings = [], []
    for key in ["unitsPerEm", "ascender", "descender", "capHeight", "xHeight", "glyphs"]:
        if key not in data:
            errors.append(f"missing top-level '{key}'")
    if errors:
        print("\n".join("✗ " + e for e in errors))
        sys.exit(1)
    glyphs = data["glyphs"]
    asc, desc = data["ascender"], data["descender"]

    missing = [c for c in REQUIRED if c not in glyphs]
    extra = [c for c in RECOMMENDED if c in glyphs]

    for ch, g in glyphs.items():
        label = repr(ch)
        adv = g.get("advanceWidth")
        if not isinstance(adv, int) or adv <= 0:
            errors.append(f"{label}: advanceWidth must be a positive integer")
            adv = adv if isinstance(adv, (int, float)) and adv > 0 else 0
        contours, issues = parse(g.get("d", ""))
        for s in issues:
            (errors if "missing" in s or "before M" in s or "not start" in s else warnings).append(f"{label}: {s}")
        if ch.strip() and not contours:
            errors.append(f"{label}: empty outline")
            continue
        polys = [c for c in contours if len(c) > 2]
        boxes = [bbox(c) for c in polys]
        for k, c in enumerate(polys):
            a = area(c)
            nested = depth(k, boxes, polys)
            want_ccw = nested % 2 == 0
            if (a > 0) != want_ccw and abs(a) > 1:
                warnings.append(f"{label}: contour {k + 1} runs {'clockwise' if a < 0 else 'counter-clockwise'}; "
                                f"{'outer shapes' if want_ccw else 'counters'} should run {'counter-clockwise' if want_ccw else 'clockwise'}")
        if boxes:
            x0 = min(b[0] for b in boxes); y0 = min(b[1] for b in boxes)
            x1 = max(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
            if y1 > asc + 60 or y0 < desc - 60:
                warnings.append(f"{label}: outline reaches y {y0:.0f}..{y1:.0f}, outside {desc}..{asc}")
            if adv and (x0 < -60 or x1 > adv + 60):
                warnings.append(f"{label}: outline spans x {x0:.0f}..{x1:.0f}, advance is {adv}")

    figures = {glyphs[c]["advanceWidth"] for c in "0123456789" if c in glyphs}
    if len(figures) > 1:
        warnings.append(f"figures have {len(figures)} different advance widths (tabular figures share one)")

    got = len(REQUIRED) - len(missing)
    print(f"{data.get('name', path.stem)}  ·  {data.get('designer', 'unknown designer')}")
    print(f"required glyphs  {got}/{len(REQUIRED)}" + (f"   missing: {' '.join(repr(c) for c in missing)}" if missing else ""))
    print(f"extra glyphs     {len(extra)}/{len(RECOMMENDED)}")
    print(f"errors {len(errors)}  ·  warnings {len(warnings)}")
    for e in errors[:60]:
        print("✗ " + e)
    for w in warnings[:60]:
        print("· " + w)
    if len(errors) + len(warnings) > 120:
        print(f"… {len(errors) + len(warnings) - 120} more")

    if "--no-proof" not in sys.argv:
        out = path.with_suffix(".proof.svg")
        out.write_text(proof(data), encoding="utf-8")
        print(f"proof sheet      {out}")
    sys.exit(1 if errors or missing else 0)


def proof(data):
    """Every glyph in a grid, with baseline, x-height and cap-height lines."""
    upm, asc, desc = data["unitsPerEm"], data["ascender"], data["descender"]
    cap, xh = data["capHeight"], data["xHeight"]
    chars = [c for c in data["glyphs"] if c.strip()]
    cols, cell_w, cell_h, pad = 12, int(upm * 1.1), int((asc - desc) * 1.25), 40
    rows = (len(chars) + cols - 1) // cols
    W, H = cols * cell_w + pad * 2, rows * cell_h + pad * 2 + 160
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W // 4}" height="{H // 4}">',
           f'<rect width="{W}" height="{H}" fill="#E8EAED"/>',
           f'<text x="{pad}" y="{pad + 90}" font-family="monospace" font-size="80" fill="#0E1015">'
           f'{esc(data.get("name", ""))} · {esc(data.get("designer", ""))}</text>']
    for i, ch in enumerate(chars):
        g = data["glyphs"][ch]
        cx = pad + (i % cols) * cell_w + (cell_w - g.get("advanceWidth", upm // 2)) // 2
        top = pad + 160 + (i // cols) * cell_h
        base = top + asc + (cell_h - (asc - desc)) // 2
        for y, col in [(0, "#2B36F5"), (xh, "#B9BDC6"), (cap, "#B9BDC6")]:
            out.append(f'<line x1="{pad + (i % cols) * cell_w + 20}" x2="{pad + (i % cols + 1) * cell_w - 20}" y1="{base - y}" y2="{base - y}" stroke="{col}" stroke-width="3"/>')
        out.append(f'<path transform="translate({cx} {base}) scale(1 -1)" d="{esc(g.get("d", ""))}" fill="#0E1015"/>')
        out.append(f'<text x="{pad + (i % cols) * cell_w + 24}" y="{top + 60}" font-family="monospace" font-size="44" fill="#8A90A0">{esc(ch)}</text>')
    out.append("</svg>")
    return "\n".join(out)


def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


if __name__ == "__main__":
    main()
