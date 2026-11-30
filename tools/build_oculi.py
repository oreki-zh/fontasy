#!/usr/bin/env python3
"""Source of the Oculi typeface.

Every glyph is a centre-line skeleton (polylines, arcs, ellipses, dots)
inflated to a round monoline stroke, plus the positions of its eyes.
The eyes are cut into the outline as closed lids with lashes; the site
draws the open eye on top and animates it.

    pip install shapely
    python3 tools/build_oculi.py      # writes fonts/oculi.json
"""
import json
import math
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

# ── metrics (font units, y up, baseline 0) ─────────────────────────────
UPM, CAP, XH, ASC, DESC = 1000, 700, 530, 740, -200
W = 150                      # stroke weight
R = W / 2
SB = 46                      # sidebearing
B, T, X, A, D = R, CAP - R, XH - R, ASC - R, DESC + R   # skeleton lines
MC = (B + T) / 2             # cap middle
CR = (T - B) / 2             # cap round radius (vertical)
UB, LB, BR = (T + MC) / 2, (MC + B) / 2, (T - MC) / 2   # upper/lower cap bowls
XC, XR = (X + B) / 2, (X - B) / 2                     # x-height round centre / radius
EYE = {"w": 128, "h": 84, "pupil": 27}   # open eye (ellipse) drawn by the site
LID = 100                    # width of the closed lid cut into the outline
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


def mirror(g):
    s, strokes, eyes = g
    out = []
    for st in strokes:
        pts = [(s - x, y) for x, y in st[1]]
        out.append((st[0], pts) + tuple(st[2:]))
    return (s, out, [(s - x, y) for x, y in eyes])


def pair(cx, cy, rx, ry, a=120, b=60):
    return [on_ellipse(cx, cy, rx, ry, a), on_ellipse(cx, cy, rx, ry, b)]


# ── glyphs: (skeleton width, strokes, eye centres) ─────────────────────
G = {}

# Uppercase
G["A"] = (460, [L((0, B), (230, T), (460, B)), L((90, 280), (370, 280))], [(160, 280), (300, 280)])
G["B"] = (360, [L((210, B), (0, B), (0, T), (190, T)), arc(190, UB, 150, BR, 90, -90), L((190, MC), (0, MC)),
                L((0, MC), (210, MC)), arc(210, LB, 150, BR, 90, -90)], [(340, UB), (360, LB)])
G["C"] = (440, [arc(220, MC, 220, CR, 40, 320)], pair(220, MC, 220, CR, 124, 78))
G["D"] = (390, [L((190, B), (0, B), (0, T), (190, T)), arc(190, MC, 200, CR, 90, -90)], [(100, T), on_ellipse(190, MC, 200, CR, 45)])
G["E"] = (340, [L((340, T), (0, T), (0, B), (340, B)), L((0, MC), (290, MC))], [(130, MC), (265, MC)])
G["F"] = (340, [L((340, T), (0, T), (0, B)), L((0, MC), (280, MC))], [(130, T), (270, T)])
G["G"] = (450, [arc(225, MC, 225, CR, 40, 360), L((450, MC), (270, MC))], pair(225, MC, 225, CR, 124, 78))
G["H"] = (400, [L((0, B), (0, T)), L((400, B), (400, T)), L((0, MC), (400, MC))], [(130, MC), (270, MC)])
G["I"] = (0, [L((0, B), (0, T))], [(0, 480)])
G["J"] = (330, [L((330, T), (330, B + 165)), arc(165, B + 165, 165, 165, 0, -180)], [(330, 480), (165, B)])
G["K"] = (380, [L((0, B), (0, T)), L((380, T), (0, 300)), L((140, 410), (380, B))], [(0, 480), (255, 510)])
G["L"] = (320, [L((0, T), (0, B), (320, B))], [(130, B), (270, B)])
G["M"] = (520, [L((0, B), (0, T), (260, 280), (520, T), (520, B))], [(0, 440), (520, 440)])
G["N"] = (420, [L((0, B), (0, T), (420, B), (420, T))], [(0, 440), (420, 260)])
G["O"] = (460, [ring(230, MC, 230, CR)], pair(230, MC, 230, CR))
G["P"] = (360, [L((0, B), (0, T), (190, T)), arc(190, (T + 300) / 2, 170, (T - 300) / 2, 90, -90), L((190, 300), (0, 300))],
          [(100, T), (360, (T + 300) / 2)])
G["Q"] = (480, [ring(230, MC, 230, CR), L((310, 170), (480, 10))], pair(230, MC, 230, CR))
G["R"] = (380, [L((0, B), (0, T), (190, T)), arc(190, (T + 300) / 2, 170, (T - 300) / 2, 90, -90), L((190, 300), (0, 300)),
                L((170, 300), (380, B))], [(100, T), (360, (T + 300) / 2)])
G["S"] = (400, [arc(200, UB, 200, BR, 20, 270), arc(200, LB, 200, BR, 90, -160)], [on_ellipse(200, UB, 200, BR, 125), on_ellipse(200, LB, 200, BR, -55)])
G["T"] = (420, [L((0, T), (420, T)), L((210, T), (210, B))], [(80, T), (340, T)])
G["U"] = (400, [L((0, T), (0, B + 175)), arc(200, B + 175, 200, 175, 180, 360), L((400, B + 175), (400, T))], [(0, 480), (400, 480)])
G["V"] = (460, [L((0, T), (230, B), (460, T))], [(50, 505), (410, 505)])
G["W"] = (640, [L((0, T), (150, B), (320, 450), (490, B), (640, T))], [(40, 515), (600, 515)])
G["X"] = (420, [L((0, T), (420, B)), L((420, T), (0, B))], [(70, 533), (350, 533)])
G["Y"] = (440, [L((0, T), (220, 330), (440, T)), L((220, 330), (220, B))], [(60, 543), (380, 543)])
G["Z"] = (380, [L((0, T), (380, T), (0, B), (380, B))], [(90, T), (240, T)])

# Lowercase
G["a"] = (340, [ring(170, XC, 170, XR), L((340, X), (340, B))], pair(170, XC, 170, XR, 125, 58))
G["b"] = (380, [L((0, B), (0, A)), ring(190, XC, 190, XR)], pair(190, XC, 190, XR, 118, 62))
G["c"] = (360, [arc(180, XC, 180, XR, 40, 320)], pair(180, XC, 180, XR, 125, 70))
G["d"] = mirror(G["b"])
G["e"] = (360, [L((0, XC + 12), (360, XC + 12)), arc(180, XC, 180, XR, 4, 322)], pair(180, XC, 180, XR, 125, 58))
G["f"] = (250, [L((90, B), (90, A - 110)), arc(210, A - 110, 120, 110, 180, 55), L((0, X), (240, X))], [(-5, X), (195, X)])
G["g"] = (340, [ring(170, XC, 170, XR), L((340, X), (340, 0)), arc(170, 0, 170, -D, 0, -150)], pair(170, XC, 170, XR, 125, 58))
G["h"] = (340, [L((0, B), (0, A)), arc(170, X - 170, 170, 170, 180, 0), L((340, X - 170), (340, B))], [(0, 570), on_ellipse(170, X - 170, 170, 170, 55)])
G["i"] = (0, [L((0, B), (0, X)), dot(0, A)], [(0, A), (0, 255)])
G["j"] = (150, [L((150, X), (150, 0)), arc(30, 0, 120, -D, 0, -160), dot(150, A)], [(150, A), (150, 255)])
G["k"] = (330, [L((0, B), (0, A)), L((310, X), (0, 200)), L((120, 285), (330, B))], [(0, 570), (232, 380)])
G["l"] = (0, [L((0, B), (0, A))], [(0, 545)])
G["m"] = (560, [L((0, B), (0, X)), arc(140, X - 140, 140, 140, 180, 0), L((280, X - 140), (280, B)),
                arc(420, X - 140, 140, 140, 180, 0), L((560, X - 140), (560, B))], [(140, X), (420, X)])
G["n"] = (340, [L((0, B), (0, X)), arc(170, X - 170, 170, 170, 180, 0), L((340, X - 170), (340, B))], pair(170, X - 170, 170, 170, 125, 55))
G["o"] = (360, [ring(180, XC, 180, XR)], pair(180, XC, 180, XR))
G["p"] = (380, [L((0, X), (0, D)), ring(190, XC, 190, XR)], pair(190, XC, 190, XR, 118, 62))
G["q"] = mirror(G["p"])
G["r"] = (270, [L((0, B), (0, X)), arc(200, X - 155, 200, 155, 180, 70)], [(0, 200), on_ellipse(200, X - 155, 200, 155, 105)])
G["s"] = (330, [arc(165, X + 10 - 105, 165, 105, 20, 270), arc(165, B - 10 + 105, 165, 105, 90, -160)],
          [on_ellipse(165, X + 10 - 105, 165, 105, 128), on_ellipse(165, B - 10 + 105, 165, 105, -52)])
G["t"] = (240, [L((80, 620), (80, B + 85)), arc(170, B + 85, 90, 85, 180, 300), L((0, X), (230, X))], [(-10, X), (180, X)])
G["u"] = (340, [L((0, X), (0, B + 170)), arc(170, B + 170, 170, 170, 180, 360), L((340, X), (340, B))], [(0, 355), (340, 355)])
G["v"] = (380, [L((0, X), (190, B), (380, X))], [(35, 377), (345, 377)])
G["w"] = (560, [L((0, X), (120, B), (280, 365), (440, B), (560, X))], [(25, 368), (535, 368)])
G["x"] = (360, [L((0, X), (360, B)), L((360, X), (0, B))], [(55, 386), (305, 386)])
G["y"] = (380, [L((0, X), (202, B)), L((380, X), (100, D))], [(35, 381), (349, 381)])
G["z"] = (320, [L((0, X), (320, X), (0, B), (320, B))], [(85, X), (235, X)])

# Figures (tabular: same advance for all)
FIG = 400
G["0"] = (FIG, [ring(200, MC, 200, CR)], pair(200, MC, 200, CR))
G["1"] = (FIG, [L((90, 520), (240, T), (240, B))], [(240, 430), (240, 230)])
G["2"] = (FIG, [arc(200, T - 165, 200, 165, 160, -30), L(on_ellipse(200, T - 165, 200, 165, -30), (0, B), (400, B))], pair(200, T - 165, 200, 165))
G["3"] = (FIG, [arc(195, UB, 185, BR, 150, -90), arc(195, LB, 205, BR, 90, -150)], pair(195, UB, 185, BR, 115, 62))
G["4"] = (FIG, [L((300, B), (300, T), (0, 230), (400, 230))], [(300, 485), (95, 230)])
G["5"] = (FIG, [L((370, T), (45, T), (30, 385)), arc(200, 240, 200, 165, 140, -150)], [(140, T), (280, T)])
G["6"] = (FIG, [ring(200, B + 150, 200, 150), arc(250, B + 150, 250, T - B - 150, 180, 82)], pair(200, B + 150, 200, 150))
G["7"] = (FIG, [L((0, T), (400, T), (130, B))], [(90, T), (235, T)])
G["8"] = (FIG, [ring(200, T - 130, 165, 130), ring(200, B + 140, 200, 140)], pair(200, T - 130, 165, 130, 125, 55))
G["9"] = (FIG, [ring(200, T - 150, 200, 150), arc(150, T - 150, 250, T - B - 150, 0, -98)], pair(200, T - 150, 200, 150))

# Punctuation and symbols
G["!"] = (0, [L((0, 260), (0, T)), dot(0, B)], [(0, 480), (0, B)])
G['"'] = (160, [L((0, T), (0, 500)), L((160, T), (160, 500))], [(0, 565), (160, 565)])
G["#"] = (600, [L((180, 640), (180, 60)), L((420, 640), (420, 60)), L((0, 470), (600, 470)), L((0, 230), (600, 230))], [(40, 470), (560, 230)])
G["$"] = (400, G["S"][1] + [L((200, T), (200, 700)), L((200, B), (200, 0))], G["S"][2])
G["%"] = (520, [ring(110, 500, 110, 115), ring(410, 200, 110, 115), L((470, T), (50, B))], [(110, 615), (410, 315)])
G["&"] = (470, [ring(170, 515, 115, 100), L((115, 425), (440, B)), arc(195, 215, 195, 140, 120, 340), L((378, 167), (470, 285))],
          pair(170, 515, 115, 100, 125, 55))
G["'"] = (0, [L((0, T), (0, 500))], [(0, 565)])
G["("] = (170, [arc(320, MC, 320, 470, 140, 220)], [(0, MC)])
G[")"] = mirror(G["("])
G["*"] = (300, [L((150, 500), (150, 640)), L((150, 500), (36, 434)), L((150, 500), (264, 434))], [(150, 500)])
G["+"] = (380, [L((0, 280), (380, 280)), L((190, 90), (190, 470))], [(60, 280), (320, 280)])
G[","] = (60, [L((60, 115), (0, -70))], [(50, 100)])
G["-"] = (260, [L((0, 280), (260, 280))], [(60, 280), (200, 280)])
G["."] = (0, [dot(0, B)], [(0, B)])
G["/"] = (340, [L((330, 660), (10, 40))], [(170, MC)])
G[":"] = (0, [dot(0, B), dot(0, X)], [(0, B), (0, X)])
G[";"] = (60, [dot(60, X), L((60, 115), (0, -70))], [(60, X), (50, 100)])
G["<"] = (360, [L((360, 500), (0, 290), (360, 80))], [(290, 460), (290, 120)])
G["="] = (380, [L((0, 380), (380, 380)), L((0, 170), (380, 170))], [(115, 380), (265, 380)])
G[">"] = mirror(G["<"])
G["?"] = (340, [arc(170, 470, 170, 155, 160, -70), L(on_ellipse(170, 470, 170, 155, -70), (170, 270)), dot(170, B)], pair(170, 470, 170, 155))
G["@"] = (700, [arc(350, 300, 350, 345, 0, 320), ring(350, 300, 125, 140), L((475, 440), (475, 300)), arc(587, 300, 113, 95, 180, 360)],
          [(350, 645), (350, 440)])
G["["] = (180, [L((180, 680), (0, 680), (0, -40), (180, -40))], [(0, 320), (110, 680)])
G["\\"] = mirror(G["/"])
G["]"] = mirror(G["["])
G["^"] = (360, [L((0, 400), (180, T), (360, 400))], [(60, 472), (300, 472)])
G["_"] = (420, [L((0, -60), (420, -60))], [(140, -60), (280, -60)])
G["`"] = (120, [L((0, 680), (120, 580))], [(60, 630)])
G["{"] = (230, [L((230, 690), (120, 660), (120, 420), (0, 330), (120, 240), (120, 0), (230, -30))], [(120, 540), (120, 120)])
G["|"] = (0, [L((0, 720), (0, -110))], [(0, 300)])
G["}"] = mirror(G["{"])
G["~"] = (400, [("line", [(x, 280 + 60 * math.sin(x / 400 * 2 * math.pi)) for x in range(0, 401, 10)])], [(100, 340), (300, 220)])

# Extras
G["‘"] = (60, [L((0, 520), (60, 690))], [(10, 540)])
G["’"] = (60, [L((60, 690), (0, 520))], [(50, 670)])
G["“"] = (240, [L((0, 520), (60, 690)), L((180, 520), (240, 690))], [(10, 540), (190, 540)])
G["”"] = (240, [L((60, 690), (0, 520)), L((240, 690), (180, 520))], [(50, 670), (230, 670)])
G["–"] = (380, [L((0, 280), (380, 280))], [(120, 280), (260, 280)])
G["—"] = (720, [L((0, 280), (720, 280))], [(290, 280), (430, 280)])
G["•"] = (0, [dot(0, 300, 120)], [(0, 300)])
G["·"] = (0, [dot(0, 300)], [(0, 300)])
G["×"] = (300, [L((0, 430), (300, 130)), L((300, 430), (0, 130))], [(40, 390), (260, 390)])


# ── closed eyelid with lashes (cut into the outline) ───────────────────
def lid(cx, cy):
    w = LID
    pts = [(cx - w / 2 + w * k / 20, cy + 8 - 20 * math.sin(math.pi * k / 20)) for k in range(21)]
    shapes = [LineString(pts).buffer(8.5, resolution=8)]
    for k, dx in [(5, -1), (10, 0), (15, 1)]:
        x0, y0 = pts[k]
        shapes.append(LineString([(x0, y0), (x0 + dx * 10, y0 - 18)]).buffer(6.5, resolution=6))
    return unary_union(shapes)


def build(ch):
    s, strokes, eyes = G[ch]
    ox = SB + R
    parts = []
    for st in strokes:
        kind, pts = st[0], [(x + ox, y) for x, y in st[1]]
        if kind == "dot":
            parts.append(Point(pts[0]).buffer(st[2], resolution=RES))
        elif kind == "ring":
            outer = Polygon(pts).buffer(R, resolution=RES)
            inner = Polygon(pts).buffer(-R, resolution=RES)
            parts.append(outer.difference(inner) if not inner.is_empty else outer)
        else:
            parts.append(LineString(pts).buffer(R, resolution=RES, cap_style=1, join_style=1))
    body = unary_union(parts)
    eyes = [(round(x + ox), round(y)) for x, y in eyes]
    for ex, ey in eyes:
        body = body.difference(lid(ex, ey))
    body = body.simplify(0.8, preserve_topology=True)
    adv = round(s + W + 2 * SB)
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
        "designer": "Claude",
        "brief": "A round monoline display face where every glyph has eyes. Closed in the font; the site opens them.",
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
