#!/usr/bin/env python3
"""Source of the Oculi typeface.

Every glyph is a centre-line skeleton (polylines, arcs, ellipses, dots)
inflated to a round monoline stroke, with a side-by-side pair of plump
vertical cartoon eye sockets fused smoothly into the silhouette.
Closed sleeping lids are cut into the outline so the static font works
anywhere; the site draws the expressive open cartoon eyes on top.

    pip install shapely
    python3 tools/build_oculi.py      # writes fonts/oculi.json
"""
import json
import math
from pathlib import Path

from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

# ── metrics (font units, y up, baseline 0) ─────────────────────────────
UPM, CAP, XH, ASC, DESC = 1000, 700, 530, 740, -200
W = 150                      # stroke weight
R = W / 2
SB = 46                      # default sidebearing
B, T, X, A, D = R, CAP - R, XH - R, ASC - R, DESC + R   # skeleton lines
MC = (B + T) / 2             # cap middle
CR = (T - B) / 2             # cap round radius (vertical)
UB, LB, BR = (T + MC) / 2, (MC + B) / 2, (T - MC) / 2   # upper/lower cap bowls
XC, XR = (X + B) / 2, (X - B) / 2                       # x-height round centre / radius

# Plump Pixar/cartoon vertical binocular eyes (side-by-side touching pair)
EW, EH = 104, 140
RX, RY = EW / 2, EH / 2      # 52 x 70 sclera radii
DX = 55                      # half pair spacing (centres 110 apart -> 6-unit ink bridge)
RIM = 14                     # dark cartoon socket rim fused into glyph outline
EYE = {"w": EW, "h": EH, "pupil": 29, "pupilY": 35, "rim": 13}
RES = 14                     # buffer resolution (segments per quarter circle)


# ── skeleton helpers ───────────────────────────────────────────────────
def L(*pts):
    return ("line", [tuple(p) for p in pts])


def arc(cx, cy, rx, ry, a0, a1, n=None):
    n = n or max(8, int(abs(a1 - a0) / 6))
    pts = [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * k / n)),
            cy + ry * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    return ("line", pts)


def ring(cx, cy, rx, ry):
    return ("ring", arc(cx, cy, rx, ry, 0, 360, 72)[1])


def dot(x, y, r=R):
    return ("dot", [(x, y)], r)


def on_ellipse(cx, cy, rx, ry, a):
    return (round(cx + rx * math.cos(math.radians(a))), round(cy + ry * math.sin(math.radians(a))))


def bino(cx, cy):
    """Side-by-side cartoon binocular eye centres."""
    return [(cx - DX, cy), (cx + DX, cy)]


def mirror(g):
    s, strokes, eyes = g
    out = []
    for st in strokes:
        pts = [(s - x, y) for x, y in st[1]]
        out.append((st[0], pts) + tuple(st[2:]))
    return (s, out, [(s - x, y) for x, y in reversed(eyes)])


def ellipse_poly(cx, cy, rx, ry, n=48):
    return Polygon([(cx + rx * math.cos(2 * math.pi * k / n),
                     cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)])


# ── glyphs: (skeleton width, strokes, eye centres) ─────────────────────
G = {}

# Uppercase (every letter has a side-by-side binocular pair)
G["A"] = (460, [L((0, B), (230, T - 25), (460, B)), L((85, 235), (375, 235))], bino(230, T + 4))
G["B"] = (360, [L((210, B), (0, B), (0, T), (190, T)), arc(190, UB, 150, BR, 90, -90), L((190, MC), (0, MC)),
                L((0, MC), (210, MC)), arc(210, LB, 150, BR, 90, -90)], bino(175, T + 11))
G["C"] = (440, [arc(220, MC, 220, CR, 40, 320)], bino(220, T + 11))
G["D"] = (390, [L((190, B), (0, B), (0, T), (190, T)), arc(190, MC, 200, CR, 90, -90)], bino(185, T + 11))
G["E"] = (340, [L((340, T), (0, T), (0, B), (340, B)), L((0, MC), (290, MC))], bino(175, T + 11))
G["F"] = (340, [L((340, T), (0, T), (0, B)), L((0, MC), (280, MC))], bino(175, T + 11))
G["G"] = (450, [arc(225, MC, 225, CR, 40, 360), L((450, MC), (270, MC))], bino(225, T + 11))
G["H"] = (410, [L((0, B), (0, T)), L((410, B), (410, T)), L((0, MC), (410, MC))], bino(205, MC + 14))
G["I"] = (0, [L((0, B), (0, T - 30))], bino(0, T + 6))
G["J"] = (330, [L((330, T - 30), (330, B + 165)), arc(165, B + 165, 165, 165, 0, -180)], bino(330, T + 6))
G["K"] = (390, [L((0, B), (0, T - 30)), L((390, T), (40, 310)), L((145, 400), (390, B))], bino(5, T + 6))
G["L"] = (330, [L((0, T - 30), (0, B), (330, B))], bino(0, T + 6))
G["M"] = (520, [L((0, B), (0, T), (260, 275), (520, T), (520, B))], bino(260, 370))
G["N"] = (430, [L((0, B), (0, T), (430, B), (430, T))], bino(215, 365))
G["O"] = (460, [ring(230, MC, 230, CR)], bino(230, T + 11))
G["P"] = (360, [L((0, B), (0, T), (190, T)), arc(190, (T + 290) / 2, 170, (T - 290) / 2, 90, -90), L((190, 290), (0, 290))],
          bino(180, T + 11))
G["Q"] = (480, [ring(230, MC, 230, CR), L((310, 170), (480, 10))], bino(230, T + 11))
G["R"] = (385, [L((0, B), (0, T), (190, T)), arc(190, (T + 290) / 2, 170, (T - 290) / 2, 90, -90), L((190, 290), (0, 290)),
                L((175, 290), (385, B))], bino(180, T + 11))
G["S"] = (400, [arc(200, UB, 200, BR, 20, 270), arc(200, LB, 200, BR, 90, -160)], bino(200, T + 11))
G["T"] = (420, [L((0, T), (420, T)), L((210, T), (210, B))], bino(210, T + 11))
G["U"] = (410, [L((0, T), (0, B + 175)), arc(205, B + 175, 205, 175, 180, 360), L((410, B + 175), (410, T))], bino(205, B + 28))
G["V"] = (460, [L((0, T), (230, B), (460, T))], bino(230, B + 145))
G["W"] = (640, [L((0, T), (150, B), (320, 440), (490, B), (640, T))], bino(320, 445))
G["X"] = (420, [L((0, T), (420, B)), L((420, T), (0, B))], bino(210, MC + 12))
G["Y"] = (440, [L((0, T), (220, 320), (440, T)), L((220, 320), (220, B))], bino(220, 335))
G["Z"] = (380, [L((0, T), (380, T), (0, B), (380, B))], bino(190, T + 11))

# Lowercase (every letter has a side-by-side binocular pair)
G["a"] = (340, [ring(170, XC, 170, XR), L((340, X), (340, B))], bino(175, X + 11))
G["b"] = (380, [L((0, B), (0, A)), ring(190, XC, 190, XR)], bino(200, X + 11))
G["c"] = (360, [arc(180, XC, 180, XR, 40, 320)], bino(180, X + 11))
G["d"] = mirror(G["b"])
G["e"] = (360, [L((0, XC + 8), (360, XC + 8)), arc(180, XC, 180, XR, 4, 322)], bino(180, X + 11))
G["f"] = (250, [L((95, B), (95, A - 110)), arc(215, A - 110, 120, 110, 180, 55), L((0, X), (245, X))], bino(115, X + 8))
G["g"] = (340, [ring(170, XC, 170, XR), L((340, X), (340, 0)), arc(170, 0, 170, -D, 0, -150)], bino(175, X + 11))
G["h"] = (350, [L((0, B), (0, A)), arc(175, X - 170, 175, 170, 180, 0), L((350, X - 170), (350, B))], bino(195, X + 11))
G["i"] = (0, [L((0, B), (0, X - 35)), dot(0, 685, 58)], bino(0, X - 6))
G["j"] = (150, [L((150, X - 35), (150, 0)), arc(30, 0, 120, -D, 0, -160), dot(150, 685, 58)], bino(150, X - 6))
G["k"] = (340, [L((0, B), (0, A - 30)), L((325, X), (35, 215)), L((125, 290), (340, B))], bino(5, A + 4))
G["l"] = (55, [L((0, A - 30), (0, B + 55)), arc(55, B + 55, 55, 55, 180, 280)], bino(0, A + 4))
G["m"] = (560, [L((0, B), (0, X)), arc(140, X - 140, 140, 140, 180, 0), L((280, X - 140), (280, B)),
                arc(420, X - 140, 140, 140, 180, 0), L((560, X - 140), (560, B))], bino(280, X + 6))
G["n"] = (340, [L((0, B), (0, X)), arc(170, X - 170, 170, 170, 180, 0), L((340, X - 170), (340, B))], bino(170, X + 11))
G["o"] = (360, [ring(180, XC, 180, XR)], bino(180, X + 11))
G["p"] = (380, [L((0, X), (0, D)), ring(190, XC, 190, XR)], bino(200, X + 11))
G["q"] = mirror(G["p"])
G["r"] = (275, [L((0, B), (0, X)), arc(195, X - 150, 195, 150, 180, 65)], bino(135, X + 11))
G["s"] = (330, [arc(165, X + 10 - 105, 165, 105, 20, 270), arc(165, B - 10 + 105, 165, 105, 90, -160)], bino(165, X + 16))
G["t"] = (240, [L((95, 585), (95, B + 85)), arc(185, B + 85, 90, 85, 180, 300), L((0, X), (240, X))], bino(95, 615))
G["u"] = (350, [L((0, X), (0, B + 170)), arc(175, B + 170, 175, 170, 180, 360), L((350, X), (350, B))], bino(175, B + 26))
G["v"] = (380, [L((0, X), (190, B), (380, X))], bino(190, B + 125))
G["w"] = (560, [L((0, X), (120, B), (280, 355), (440, B), (560, X))], bino(280, 365))
G["x"] = (360, [L((0, X), (360, B)), L((360, X), (0, B))], bino(180, XC + 10))
G["y"] = (380, [L((0, X), (202, B)), L((380, X), (100, D))], bino(195, B + 120))
G["z"] = (320, [L((0, X), (320, X), (0, B), (320, B))], bino(160, X + 11))

# Figures (tabular: same advance width for all 0–9, all with side-by-side eyes)
FIG = 400
G["0"] = (FIG, [ring(200, MC, 185, CR)], bino(200, T + 11))
G["1"] = (FIG, [L((85, 505), (220, T - 20)), L((220, T - 25), (220, B)), L((90, B), (350, B))], bino(220, T + 6))
G["2"] = (FIG, [arc(200, T - 165, 200, 165, 160, -30), L(on_ellipse(200, T - 165, 200, 165, -30), (0, B), (400, B))], bino(200, T + 11))
G["3"] = (FIG, [arc(195, UB, 185, BR, 150, -90), arc(195, LB, 205, BR, 90, -150)], bino(195, T + 11))
G["4"] = (FIG, [L((295, B), (295, T - 25)), L((280, T - 15), (0, 195), (400, 195))], bino(285, T + 6))
G["5"] = (FIG, [L((370, T), (45, T), (30, 385)), arc(200, 240, 200, 165, 140, -150)], bino(210, T + 11))
G["6"] = (FIG, [ring(200, B + 150, 200, 150), arc(250, B + 150, 250, T - B - 150, 180, 82)], bino(230, T + 8))
G["7"] = (FIG, [L((0, T), (400, T), (130, B))], bino(200, T + 11))
G["8"] = (FIG, [ring(200, T - 130, 165, 130), ring(200, B + 140, 200, 140)], bino(200, T + 11))
G["9"] = (FIG, [ring(200, T - 150, 200, 150), arc(150, T - 150, 250, T - B - 150, 0, -98)], bino(200, T + 11))

# Expressive display symbols get a side-by-side pair; small punctuation stays clean
G["!"] = (0, [L((0, 260), (0, T - 30)), dot(0, B)], bino(0, T + 6))
G['"'] = (160, [L((0, T), (0, 500)), L((160, T), (160, 500))], [])
G["#"] = (600, [L((180, 640), (180, 60)), L((420, 640), (420, 60)), L((0, 470), (600, 470)), L((0, 230), (600, 230))], bino(300, 481))
G["$"] = (400, [arc(200, UB, 200, BR, 20, 270), arc(200, LB, 200, BR, 90, -160), L((200, T), (200, 700)), L((200, B), (200, 0))], bino(200, MC + 8))
G["%"] = (520, [ring(115, 495, 115, 115), ring(405, 200, 115, 115), L((470, T), (50, B))], bino(115, 621))
G["&"] = (470, [ring(175, 510, 120, 105), L((115, 420), (440, B)), arc(195, 215, 195, 140, 120, 340), L((378, 167), (470, 285))],
          bino(175, 626))
G["'"] = (0, [L((0, T), (0, 500))], [])
G["("] = (170, [arc(320, MC, 320, 470, 140, 220)], [])
G[")"] = mirror(G["("])
G["*"] = (280, [L((140, 350), (140, 630)), L((19, 420), (261, 560)), L((261, 420), (19, 560))], [])
G["+"] = (380, [L((0, 280), (380, 280)), L((190, 90), (190, 470))], bino(190, 290))
G[","] = (60, [L((60, 115), (0, -70))], [])
G["-"] = (260, [L((0, 280), (260, 280))], [])
G["."] = (0, [dot(0, B)], [])
G["/"] = (340, [L((330, 660), (10, 40))], [])
G[":"] = (0, [dot(0, B), dot(0, X)], [])
G[";"] = (60, [dot(60, X), L((60, 115), (0, -70))], [])
G["<"] = (360, [L((360, 500), (0, 290), (360, 80))], [])
G["="] = (380, [L((0, 380), (380, 380)), L((0, 170), (380, 170))], bino(190, 391))
G[">"] = mirror(G["<"])
G["?"] = (340, [arc(170, 470, 170, 155, 160, -70), L(on_ellipse(170, 470, 170, 155, -70), (170, 270)), dot(170, B)], bino(170, T + 11))
G["@"] = (700, [arc(350, 300, 350, 345, 0, 320), ring(350, 290, 125, 135), L((475, 425), (475, 290)), arc(587, 290, 113, 95, 180, 360)],
          bino(350, 655))
G["["] = (180, [L((180, 680), (0, 680), (0, -40), (180, -40))], [])
G["\\"] = mirror(G["/"])
G["]"] = mirror(G["["])
G["^"] = (360, [L((0, 400), (180, T), (360, 400))], [])
G["_"] = (420, [L((0, -60), (420, -60))], [])
G["`"] = (120, [L((0, 680), (120, 580))], [])
G["{"] = (230, [L((230, 690), (120, 660), (120, 420), (0, 330), (120, 240), (120, 0), (230, -30))], [])
G["|"] = (0, [L((0, 720), (0, -110))], [])
G["}"] = mirror(G["{"])
G["~"] = (400, [("line", [(x, 280 + 60 * math.sin(x / 400 * 2 * math.pi)) for x in range(0, 401, 10)])], [])

# Extras
G["‘"] = (60, [L((0, 520), (60, 690))], [])
G["’"] = (60, [L((60, 690), (0, 520))], [])
G["“"] = (240, [L((0, 520), (60, 690)), L((180, 520), (240, 690))], [])
G["”"] = (240, [L((60, 690), (0, 520)), L((240, 690), (180, 520))], [])
G["–"] = (380, [L((0, 280), (380, 280))], [])
G["—"] = (720, [L((0, 280), (720, 280))], [])
G["•"] = (0, [dot(0, 300, 105)], [])
G["·"] = (0, [dot(0, 300)], [])
G["×"] = (300, [L((0, 430), (300, 130)), L((300, 430), (0, 130))], [])


# ── cartoon binocular sockets & closed sleeping lids ───────────────────
def socket_pair(e1, e2):
    """Fused twin vertical eye sockets so narrow stems hold both eyes cleanly."""
    (x1, y1), (x2, y2) = e1, e2
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    s1 = ellipse_poly(x1, y1 + 2, RX + RIM, RY + RIM)
    s2 = ellipse_poly(x2, y2 + 2, RX + RIM, RY + RIM)
    bridge = ellipse_poly(cx, cy + 2, abs(x2 - x1) / 2, (RY + RIM) * 0.84)
    return unary_union([s1, s2, bridge])


def closed_lid(ex, ey, side):
    """Expressive curved sleeping lid with outer corner lashes."""
    w = EW * 0.78
    pts = [(ex - w / 2 + w * k / 20, ey + 8 - 25 * math.sin(math.pi * k / 20)) for k in range(21)]
    shapes = [LineString(pts).buffer(9.0, resolution=8)]
    lashes = [(2, -13, -12), (7, -5, -17)] if side < 0 else [(18, 13, -12), (13, 5, -17)]
    for k, dx, dy in lashes:
        x0, y0 = pts[k]
        shapes.append(LineString([(x0, y0), (x0 + dx, y0 + dy)]).buffer(6.8, resolution=6))
    return unary_union(shapes)


def build(ch):
    s, strokes, eyes = G[ch]
    parts = []
    for st in strokes:
        kind, pts = st[0], st[1]
        if kind == "dot":
            parts.append(Point(pts[0]).buffer(st[2], resolution=RES))
        elif kind == "ring":
            outer = Polygon(pts).buffer(R, resolution=RES)
            inner = Polygon(pts).buffer(-R, resolution=RES)
            parts.append(outer.difference(inner) if not inner.is_empty else outer)
        else:
            parts.append(LineString(pts).buffer(R, resolution=RES, cap_style=1, join_style=1))

    if len(eyes) == 2:
        parts.append(socket_pair(eyes[0], eyes[1]))
    body = unary_union(parts)

    # Give narrow stems extra sidebearing room when binocular sockets protrude past the stem
    minx, _, maxx, _ = body.bounds
    if ch in "0123456789":
        ox = SB + R
        adv = round(FIG + W + 2 * SB)
    else:
        over_l = max(0.0, -R - minx)
        over_r = max(0.0, maxx - (s + R))
        ox = SB + R + over_l * 0.85
        adv = round(s + W + 2 * SB + (over_l + over_r) * 0.85)

    body = translate(body, xoff=ox)
    eyes = [(round(x + ox), round(y)) for x, y in eyes]
    if len(eyes) == 2:
        body = body.difference(closed_lid(eyes[0][0], eyes[0][1], -1))
        body = body.difference(closed_lid(eyes[1][0], eyes[1][1], 1))

    body = body.simplify(0.8, preserve_topology=True)
    return {"advanceWidth": adv, "d": to_path(body), "eyes": [list(e) for e in eyes]}


def to_path(geom):
    polys = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
    out = []
    for p in polys:
        p = orient(p, 1.0)   # exterior counter-clockwise, holes clockwise
        for ring_ in [p.exterior, *p.interiors]:
            c = list(ring_.coords)[:-1]
            out.append("M " + " L ".join(f"{round(x)} {round(y)}" for x, y in c) + " Z")
    return " ".join(out)


def main():
    glyphs = {" ": {"advanceWidth": 280, "d": "", "eyes": []}}
    for ch in G:
        glyphs[ch] = build(ch)
    data = {
        "format": "fontasy-glyphs/1",
        "name": "Oculi",
        "designer": "Fontasy",
        "brief": "A round monoline display face crowned with side-by-side cartoon eyes that wake, bounce and watch.",
        "unitsPerEm": UPM, "ascender": ASC + 40, "descender": DESC - 40,
        "capHeight": CAP, "xHeight": XH,
        "eye": EYE,
        "glyphs": glyphs,
    }
    out = Path(__file__).resolve().parent.parent / "fonts" / "oculi.json"
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {out}  ({len(glyphs)} glyphs, {out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
