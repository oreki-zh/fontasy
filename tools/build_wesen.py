#!/usr/bin/env python3
"""Source of the Wesen typeface — a crisp Swiss technical neo-grotesque
in the spirit of Geist Sans.

Design system (1000 UPM, y up, baseline 0):
  - Metrics:      cap 700, x-height 520, ascender 760, descender -220, overshoot 12
  - Weight:       uppercase stem 90 (horiz 76), lowercase stem 84 (horiz 70)
  - Contrast:     horizontals ~0.84x verticals; thinned joins (56) at shoulders
  - Stress:       strictly vertical (0 deg), superellipse handle ratio k = 0.568
  - Terminals:    crisp horizontal / vertical cuts, flat diagonal apexes
  - Figures:      tabular (advanceWidth 600 across 0-9)

    pip install shapely
    python3 tools/build_wesen.py      # writes fonts/wesen.json
"""
import json
import math
from pathlib import Path

from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

UPM = 1000
CAP, XH, ASC, DESC = 700, 520, 760, -220
OV = 12
SV, SH = 90, 76       # cap vertical / horizontal stroke
sv, sh = 84, 70       # lowercase vertical / horizontal stroke
FIG_ADV = 600
K = 0.568             # Swiss neo-grotesque superellipse handle factor
KI = 0.582            # slightly squarer inner counter factor


# ── SVG path builder helpers (integers only, M L C Z) ──────────────────
def P(x, y):
    return f"{round(x)} {round(y)}"


def M(x, y):
    return f"M {P(x, y)}"


def L(x, y):
    return f"L {P(x, y)}"


def C(x1, y1, x2, y2, x, y):
    return f"C {P(x1, y1)} {P(x2, y2)} {P(x, y)}"


def rect_ccw(x0, y0, x1, y1):
    return f"{M(x0, y0)} {L(x1, y0)} {L(x1, y1)} {L(x0, y1)} Z"


def rect_cw(x0, y0, x1, y1):
    return f"{M(x0, y0)} {L(x0, y1)} {L(x1, y1)} {L(x1, y0)} Z"


def oval_ccw(cx, cy, rx, ry, k=K):
    kx, ky = rx * k, ry * k
    return " ".join([
        M(cx + rx, cy),
        C(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
        C(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
        C(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
        C(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
        "Z",
    ])


def oval_cw(cx, cy, rx, ry, k=KI):
    kx, ky = rx * k, ry * k
    return " ".join([
        M(cx + rx, cy),
        C(cx + rx, cy - ky, cx + kx, cy - ry, cx, cy - ry),
        C(cx - kx, cy - ry, cx - rx, cy - ky, cx - rx, cy),
        C(cx - rx, cy + ky, cx - kx, cy + ry, cx, cy + ry),
        C(cx + kx, cy + ry, cx + rx, cy + ky, cx + rx, cy),
        "Z",
    ])


def mirror_h(d_str, adv):
    """Mirror an M/L/C/Z path horizontally across adv/2 while preserving contour winding!
    (Wait: x -> adv - x flips winding! So we reverse each contour's segments to restore CCW/CW.)"""
    out = []
    for raw in d_str.strip().split("Z"):
        raw = raw.strip()
        if not raw:
            continue
        toks = raw.split()
        segs = []
        i = 0
        sx = sy = cx = cy = 0.0
        while i < len(toks):
            cmd = toks[i]; i += 1
            if cmd == "M":
                sx, sy = float(toks[i]), float(toks[i + 1]); i += 2
                cx, cy = sx, sy
            elif cmd == "L":
                nx, ny = float(toks[i]), float(toks[i + 1]); i += 2
                segs.append(("L", (cx, cy), (nx, ny)))
                cx, cy = nx, ny
            elif cmd == "C":
                x1, y1 = float(toks[i]), float(toks[i + 1])
                x2, y2 = float(toks[i + 2]), float(toks[i + 3])
                nx, ny = float(toks[i + 4]), float(toks[i + 5]); i += 6
                segs.append(("C", (cx, cy), (x1, y1), (x2, y2), (nx, ny)))
                cx, cy = nx, ny
        if math.hypot(cx - sx, cy - sy) > 0.5:
            segs.append(("L", (cx, cy), (sx, sy)))
        segs.reverse()
        mx = lambda v: adv - v
        p0 = segs[0][-1]
        parts = [M(mx(p0[0]), p0[1])]
        for seg in segs:
            if seg[0] == "L":
                p_end = seg[1]
                parts.append(L(mx(p_end[0]), p_end[1]))
            else:
                _, p_end, c1, c2, _ = seg
                parts.append(C(mx(c2[0]), c2[1], mx(c1[0]), c1[1], mx(p_end[0]), p_end[1]))
        parts.append("Z")
        out.append(" ".join(parts))
    return " ".join(out)


def rotate_180(d_str, adv, top_y):
    """Rotate 180 deg around (adv/2, top_y/2). Winding (CCW/CW) is preserved by 180-deg rotation!"""
    toks = d_str.split()
    out = []
    i = 0
    while i < len(toks):
        t = toks[i]
        if t in ("M", "L", "C", "Z"):
            out.append(t); i += 1
        else:
            x, y = float(toks[i]), float(toks[i + 1]); i += 2
            out.append(P(adv - x, top_y - y))
    return " ".join(out)


def reverse_contour(raw):
    toks = raw.split()
    segs = []
    i = 0
    sx = sy = cx = cy = 0.0
    while i < len(toks):
        cmd = toks[i]; i += 1
        if cmd == "M":
            sx, sy = float(toks[i]), float(toks[i + 1]); i += 2
            cx, cy = sx, sy
        elif cmd == "L":
            nx, ny = float(toks[i]), float(toks[i + 1]); i += 2
            segs.append(("L", (cx, cy), (nx, ny)))
            cx, cy = nx, ny
        elif cmd == "C":
            x1, y1 = float(toks[i]), float(toks[i + 1])
            x2, y2 = float(toks[i + 2]), float(toks[i + 3])
            nx, ny = float(toks[i + 4]), float(toks[i + 5]); i += 6
            segs.append(("C", (cx, cy), (x1, y1), (x2, y2), (nx, ny)))
            cx, cy = nx, ny
    if math.hypot(cx - sx, cy - sy) > 0.5:
        segs.append(("L", (cx, cy), (sx, sy)))
    segs.reverse()
    p0 = segs[0][-1]
    parts = [M(p0[0], p0[1])]
    for seg in segs:
        if seg[0] == "L":
            parts.append(L(*seg[1]))
        else:
            _, p_end, c1, c2, _ = seg
            parts.append(C(c2[0], c2[1], c1[0], c1[1], p_end[0], p_end[1]))
    parts.append("Z")
    return " ".join(parts)


def normalize_winding(d_str):
    """Ensure every outer contour runs CCW (area > 0) and every nested counter runs CW (area < 0)."""
    if not d_str.strip():
        return ""
    raws = [r.strip() for r in d_str.strip().split("Z") if r.strip()]
    polys = []
    for r in raws:
        toks = r.split()
        pts = []
        i = 0
        while i < len(toks):
            if toks[i] in ("M", "L", "C"):
                i += 1
            else:
                pts.append((float(toks[i]), float(toks[i + 1])))
                i += 2
        polys.append(pts)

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

    boxes = [bbox(p) for p in polys]
    out = []
    for idx, (r, pts) in enumerate(zip(raws, polys)):
        area = sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts))) / 2
        depth = sum(1 for j, b in enumerate(boxes) if j != idx and inside(boxes[idx], b) and point_in(pts[0], polys[j]))
        want_ccw = (depth % 2 == 0)
        if (area > 0) != want_ccw:
            out.append(reverse_contour(r))
        else:
            out.append(r + " Z")
    return " ".join(out)


# ── Exact polygon union helper for straight/diagonal Swiss glyphs ──────
def hband(x_bot, y_bot, x_top, y_top, w_perp):
    """A straight diagonal stroke with strictly horizontal flat ends at y_bot and y_top,
    and exact perpendicular stroke thickness w_perp."""
    dx, dy = x_top - x_bot, y_top - y_bot
    length = math.hypot(dx, dy)
    hw = (w_perp * length / abs(dy)) / 2.0
    return Polygon([
        (x_bot - hw, y_bot), (x_bot + hw, y_bot),
        (x_top + hw, y_top), (x_top - hw, y_top),
    ])


def vband(x0, y0, x1, y1, h_perp):
    """A straight diagonal stroke with strictly vertical flat ends at x0 and x1."""
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy)
    hh = (h_perp * length / abs(dx)) / 2.0
    return Polygon([
        (x0, y0 - hh), (x1, y1 - hh),
        (x1, y1 + hh), (x0, y0 + hh),
    ])


def box(x0, y0, x1, y1):
    return Polygon([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def poly_to_d(polys_add, polys_sub=None):
    geom = unary_union(polys_add)
    if polys_sub:
        geom = geom.difference(unary_union(polys_sub))
    geom = geom.simplify(0.35, preserve_topology=True)
    geoms = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
    out = []
    for g in geoms:
        g = orient(g, 1.0)  # exterior CCW, interiors CW
        for ring in [g.exterior, *g.interiors]:
            pts = list(ring.coords)[:-1]
            out.append(M(*pts[0]) + " " + " ".join(L(*p) for p in pts[1:]) + " Z")
    return " ".join(out)


def build_all():
    G = {}
    G[" "] = (260, "")

    # ═══════════════════════════════════════════════════════════════════
    # 1. CONTROLS & STRAIGHT UPPERCASE
    # ═══════════════════════════════════════════════════════════════════
    # H (adv 716, stems 90 at 76..166 and 550..640, bar 74 at 322..396)
    G["H"] = (716, poly_to_d([box(76, 0, 166, CAP), box(550, 0, 640, CAP), box(150, 322, 566, 396)]))
    G["I"] = (242, rect_ccw(76, 0, 166, CAP))
    G["L"] = (556, poly_to_d([box(76, 0, 166, CAP), box(76, 0, 516, SH)]))
    G["E"] = (604, poly_to_d([
        box(76, 0, 166, CAP),
        box(76, CAP - SH, 552, CAP),
        box(76, 322, 508, 396),
        box(76, 0, 558, SH),
    ]))
    G["F"] = (572, poly_to_d([
        box(76, 0, 166, CAP),
        box(76, CAP - SH, 534, CAP),
        box(76, 318, 484, 392),
    ]))
    G["T"] = (596, poly_to_d([box(28, CAP - SH, 568, CAP), box(253, 0, 343, CAP)]))

    # ═══════════════════════════════════════════════════════════════════
    # 2. ROUND UPPERCASE (O C G D Q)
    # ═══════════════════════════════════════════════════════════════════
    # O (adv 736, cx=368, rx_o=322, ry_o=362, rx_i=228, ry_i=286)
    G["O"] = (736, oval_ccw(368, 350, 322, 362) + " " + oval_cw(368, 350, 228, 286))

    # C (adv 684, horizontal Swiss aperture cuts at y=492 and y=208)
    cx = 364
    G["C"] = (684, " ".join([
        M(cx + 286, 492),
        C(cx + 264, 634, cx + 158, 712, cx, 712),
        C(cx - 183, 712, cx - 318, 556, cx - 318, 350),
        C(cx - 318, 144, cx - 183, -12, cx, -12),
        C(cx + 160, -12, cx + 268, 66, cx + 288, 208),
        L(cx + 194, 208),
        C(cx + 174, 114, cx + 104, 64, cx, 64),
        C(cx - 132, 64, cx - 224, 184, cx - 224, 350),
        C(cx - 224, 516, cx - 132, 636, cx, 636),
        C(cx + 102, 636, cx + 172, 586, cx + 192, 492),
        "Z",
    ]))

    # G (adv 716, Swiss neo-grotesque G with crisp spur & horizontal bar)
    cx = 368
    G["G"] = (716, " ".join([
        M(cx + 290, 498),
        C(cx + 268, 636, cx + 160, 712, cx, 712),
        C(cx - 184, 712, cx - 322, 556, cx - 322, 350),
        C(cx - 322, 144, cx - 184, -12, cx - 4, -12),
        C(cx + 104, -12, cx + 184, 28, cx + 226, 94),
        L(cx + 232, 0),
        L(cx + 298, 0),
        L(cx + 298, 358),
        L(cx + 24, 358),
        L(cx + 24, 286),
        L(cx + 210, 286),
        C(cx + 204, 152, cx + 124, 64, cx, 64),
        C(cx - 134, 64, cx - 228, 184, cx - 228, 350),
        C(cx - 228, 516, cx - 134, 636, cx, 636),
        C(cx + 104, 636, cx + 174, 586, cx + 196, 498),
        "Z",
    ]))

    # D (adv 696, stem at 76..166, smooth right curve to 650)
    G["D"] = (696, " ".join([
        M(76, 0), L(338, 0),
        C(532, 0, 650, 138, 650, 350),
        C(650, 562, 532, CAP, 338, CAP),
        L(76, CAP), "Z",
        M(166, CAP - SH), L(328, CAP - SH),
        C(474, CAP - SH, 556, 516, 556, 350),
        C(556, 184, 474, SH, 328, SH),
        L(166, SH), "Z",
    ]))

    # Q (adv 744: O with crisp diagonal Geist tail cutting cleanly at bottom-right)
    q_ring = Polygon([
        (368 + 322 * math.cos(a), 350 + 362 * math.sin(a))
        for a in [2 * math.pi * k / 96 for k in range(96)]
    ]).difference(Polygon([
        (368 + 228 * math.cos(a), 350 + 286 * math.sin(a))
        for a in [2 * math.pi * k / 96 for k in range(96)]
    ]))
    # Actually keep Q in pure crisp Beziers by integrating the tail on the lower-right outer arc!
    G["Q"] = (744, " ".join([
        M(690, 350),
        C(690, 556, 552, 712, 368, 712),
        C(184, 712, 46, 556, 46, 350),
        C(46, 144, 184, -12, 368, -12),
        C(448, -12, 518, 12, 574, 54),
        L(656, -42), L(724, 10), L(634, 114),
        C(670, 178, 690, 258, 690, 350), "Z",
        oval_cw(368, 350, 228, 286),
    ]))

    # ═══════════════════════════════════════════════════════════════════
    # 3. MIXED UPPERCASE (B P R J U S)
    # ═══════════════════════════════════════════════════════════════════
    # B (adv 656)
    G["B"] = (656, " ".join([
        M(76, 0), L(372, 0),
        C(522, 0, 612, 74, 612, 196),
        C(612, 282, 560, 344, 474, 364),
        C(544, 386, 586, 442, 586, 518),
        C(586, 632, 502, CAP, 356, CAP),
        L(76, CAP), "Z",
        # Upper counter (CW)
        M(166, CAP - 72), L(344, CAP - 72),
        C(442, CAP - 72, 496, 584, 496, 510),
        C(496, 436, 442, 394, 344, 394),
        L(166, 394), "Z",
        # Lower counter (CW)
        M(166, 324), L(360, 324),
        C(466, 324, 520, 274, 520, 198),
        C(520, 120, 466, 72, 360, 72),
        L(166, 72), "Z",
    ]))

    # P (adv 624)
    G["P"] = (624, " ".join([
        M(76, 0), L(166, 0), L(166, 268), L(352, 268),
        C(506, 268, 588, 354, 588, 484),
        C(588, 614, 506, CAP, 352, CAP),
        L(76, CAP), "Z",
        M(166, CAP - 74), L(342, CAP - 74),
        C(446, CAP - 74, 496, 570, 496, 484),
        C(496, 398, 446, 342, 342, 342),
        L(166, 342), "Z",
    ]))

    # R (adv 652, Geist neo-grotesque R with crisp diagonal leg)
    G["R"] = (652, " ".join([
        M(76, 0), L(166, 0), L(166, 280), L(326, 280),
        L(498, 0), L(602, 0), L(418, 292),
        C(528, 316, 590, 392, 590, 492),
        C(590, 618, 506, CAP, 352, CAP),
        L(76, CAP), "Z",
        M(166, CAP - 74), L(342, CAP - 74),
        C(446, CAP - 74, 498, 574, 498, 490),
        C(498, 406, 446, 352, 342, 352),
        L(166, 352), "Z",
    ]))

    # J (adv 516, crisp stem + horizontal-cut left hook)
    G["J"] = (516, " ".join([
        M(358, CAP), L(358, 224),
        C(358, 114, 304, 64, 214, 64),
        C(134, 64, 96, 112, 92, 206),
        L(2, 206),
        C(4, 64, 82, -12, 216, -12),
        C(366, -12, 448, 72, 448, 228),
        L(448, CAP), "Z",
    ]))

    # U (adv 696)
    G["U"] = (696, " ".join([
        M(72, CAP), L(72, 262),
        C(72, 86, 184, -12, 348, -12),
        C(512, -12, 624, 86, 624, 262),
        L(624, CAP), L(534, CAP), L(534, 266),
        C(534, 136, 464, 66, 348, 66),
        C(232, 66, 162, 136, 162, 266),
        L(162, CAP), "Z",
    ]))

    # S (adv 616, classic Swiss S with horizontal cuts)
    G["S"] = (616, " ".join([
        M(558, 504),
        C(550, 636, 452, 712, 304, 712),
        C(154, 712, 62, 634, 62, 520),
        C(62, 412, 144, 364, 286, 330),
        C(426, 296, 482, 262, 482, 186),
        C(482, 108, 416, 62, 312, 62),
        C(196, 62, 134, 114, 126, 212),
        L(34, 212),
        C(40, 68, 144, -12, 314, -12),
        C(478, -12, 576, 68, 576, 192),
        C(576, 308, 496, 358, 336, 396),
        C(196, 428, 154, 460, 154, 526),
        C(154, 596, 212, 638, 304, 638),
        C(402, 638, 458, 592, 466, 504),
        "Z",
    ]))

    # ═══════════════════════════════════════════════════════════════════
    # 4. DIAGONAL UPPERCASE (A V W X Y K M N Z)
    # ═══════════════════════════════════════════════════════════════════
    # A (adv 668, flat apex 104 wide, crossbar at 176..250)
    G["A"] = (668, poly_to_d([
        hband(68, 0, 312, CAP, 92),
        hband(600, 0, 356, CAP, 92),
        box(156, 176, 512, 250),
        box(282, CAP - 60, 386, CAP),
    ], [Polygon([(332, 596), (336, 596), (334, 540)])]))

    # V (adv 652, flat bottom vertex, subtle inner ink-trap)
    G["V"] = (652, poly_to_d([
        hband(306, 0, 62, CAP, 92),
        hband(346, 0, 590, CAP, 92),
        box(274, 0, 378, 56),
    ]))

    # W (adv 924)
    G["W"] = (924, poly_to_d([
        hband(218, 0, 58, CAP, 88),
        hband(254, 0, 444, CAP, 84),
        hband(670, 0, 480, CAP, 84),
        hband(706, 0, 866, CAP, 88),
        box(188, 0, 284, 54),
        box(640, 0, 736, 54),
        box(418, CAP - 54, 506, CAP),
    ]))

    # X (adv 648)
    G["X"] = (648, poly_to_d([
        hband(70, 0, 574, CAP, 90),
        hband(578, 0, 74, CAP, 90),
    ]))

    # Y (adv 636)
    G["Y"] = (636, poly_to_d([
        hband(318, 276, 62, CAP, 90),
        hband(318, 276, 574, CAP, 90),
        box(273, 0, 363, 300),
    ]))

    # K (adv 648, Geist K with crisp diagonal arm & leg meeting cleanly without bump)
    G["K"] = (648, poly_to_d([
        box(76, 0, 166, CAP),
        hband(146, 308, 566, CAP, 88),
        Polygon([(228, 384), (304, 444), (602, 0), (496, 0)]),
    ]))

    # M (adv 836, Swiss straight-sided M with thinned corner joins)
    G["M"] = (836, poly_to_d([
        box(76, 0, 162, CAP),
        box(674, 0, 760, CAP),
        hband(402, 0, 134, CAP, 82),
        hband(434, 0, 702, CAP, 82),
        box(76, CAP - 56, 186, CAP),
        box(650, CAP - 56, 760, CAP),
        box(374, 0, 462, 48),
    ]))

    # N (adv 716)
    G["N"] = (716, poly_to_d([
        box(76, 0, 162, CAP),
        box(554, 0, 640, CAP),
        hband(578, 0, 138, CAP, 88),
        box(76, CAP - 56, 184, CAP),
        box(532, 0, 640, 56),
    ]))

    # Z (adv 596)
    G["Z"] = (596, poly_to_d([
        box(44, CAP - SH, 552, CAP),
        box(40, 0, 556, SH),
        hband(90, SH * 0.4, 506, CAP - SH * 0.4, 88),
        box(40, 0, 152, SH + 18),
        box(444, CAP - SH - 18, 552, CAP),
    ]))

    # ═══════════════════════════════════════════════════════════════════
    # 5. LOWERCASE FROM n (n h m u r i l j)
    # ═══════════════════════════════════════════════════════════════════
    # n (adv 574, thinned shoulder + subtle Geist ink-trap)
    G["n"] = (574, " ".join([
        M(68, 0), L(152, 0), L(152, 310),
        C(152, 404, 210, 458, 298, 458),
        C(380, 458, 422, 410, 422, 316),
        L(422, 0), L(506, 0), L(506, 334),
        C(506, 462, 436, 532, 326, 532),
        C(242, 532, 182, 494, 150, 434),
        L(146, 434), L(146, XH), L(68, XH), "Z",
    ]))

    # h (adv 574, n with full ascender)
    G["h"] = (574, " ".join([
        M(68, 0), L(152, 0), L(152, 310),
        C(152, 404, 210, 458, 298, 458),
        C(380, 458, 422, 410, 422, 316),
        L(422, 0), L(506, 0), L(506, 334),
        C(506, 462, 436, 532, 326, 532),
        C(244, 532, 184, 496, 152, 438),
        L(152, ASC), L(68, ASC), "Z",
    ]))

    # u (adv 574, 180-deg rotation of n)
    G["u"] = (574, rotate_180(G["n"][1], 574, XH))

    # m (adv 856)
    G["m"] = (856, " ".join([
        M(68, 0), L(150, 0), L(150, 314),
        C(150, 404, 198, 458, 274, 458),
        C(344, 458, 386, 412, 386, 320),
        L(386, 0), L(468, 0), L(468, 314),
        C(468, 404, 518, 458, 594, 458),
        C(664, 458, 706, 412, 706, 320),
        L(706, 0), L(788, 0), L(788, 338),
        C(788, 462, 724, 532, 620, 532),
        C(540, 532, 484, 492, 454, 428),
        C(430, 494, 376, 532, 298, 532),
        C(222, 532, 172, 494, 146, 434),
        L(142, 434), L(142, XH), L(68, XH), "Z",
    ]))

    # r (adv 376)
    G["r"] = (376, " ".join([
        M(68, 0), L(152, 0), L(152, 296),
        C(152, 398, 204, 448, 294, 448),
        C(318, 448, 338, 446, 356, 442),
        L(356, 526),
        C(338, 530, 318, 532, 298, 532),
        C(224, 532, 174, 490, 148, 420),
        L(144, 420), L(144, XH), L(68, XH), "Z",
    ]))

    # i (adv 236, crisp square-or-clean tittle at 632..736 — Geist uses a crisp square/circle; Geist Sans uses a crisp square/clean dot! Let's use Geist's iconic crisp square dot or subtle rounded dot — Geist Sans uses a crisp square dot on i/j! Wait: SKILL.md says "The dot of i is the same as the period." Let's use a crisp geometric square/circle consistently across i, j, ., :, ;, !, ?!)
    G["i"] = (236, rect_ccw(76, 0, 160, XH) + " " + rect_ccw(74, 636, 162, 728))

    # l (adv 264, tall 760 ascender with subtle crisp technical foot so I/l/1 never confuse)
    G["l"] = (264, " ".join([
        M(74, ASC), L(74, 108),
        C(74, 30, 114, -6, 196, -6),
        C(216, -6, 234, -4, 248, 0),
        L(248, 68),
        C(236, 66, 222, 64, 208, 64),
        C(170, 64, 158, 80, 158, 118),
        L(158, ASC), "Z",
    ]))

    # j (adv 244, descender hook to -220)
    G["j"] = (244, " ".join([
        M(80, XH), L(80, -86),
        C(80, -138, 60, -156, 12, -156),
        L(-16, -156), L(-16, -224), L(18, -224),
        C(116, -224, 164, -178, 164, -82),
        L(164, XH), "Z",
        rect_ccw(78, 636, 166, 728),
    ]))

    # ═══════════════════════════════════════════════════════════════════
    # 6. LOWERCASE FROM o (o c e b d p q)
    # ═══════════════════════════════════════════════════════════════════
    # o (adv 556)
    G["o"] = (556, oval_ccw(278, 260, 236, 272) + " " + oval_cw(278, 260, 150, 202))

    # c (adv 516, horizontal cuts at y=366 and y=154)
    cx = 276
    G["c"] = (516, " ".join([
        M(cx + 214, 366),
        C(cx + 196, 472, cx + 116, 532, cx, 532),
        C(cx - 138, 532, cx - 234, 420, cx - 234, 260),
        C(cx - 234, 100, cx - 138, -12, cx, -12),
        C(cx + 118, -12, cx + 198, 48, cx + 216, 154),
        L(cx + 132, 154),
        C(cx + 116, 88, cx + 68, 56, cx, 56),
        C(cx - 92, 56, cx - 148, 138, cx - 148, 260),
        C(cx - 148, 382, cx - 92, 464, cx, 464),
        C(cx + 68, 464, cx + 114, 432, cx + 130, 366),
        "Z",
    ]))

    # e (adv 548, classic Swiss horizontal crossbar & lower jaw)
    cx = 276
    G["e"] = (548, " ".join([
        M(cx + 232, 234),
        L(cx + 232, 268),
        C(cx + 232, 426, cx + 138, 532, cx, 532),
        C(cx - 138, 532, cx - 234, 420, cx - 234, 260),
        C(cx - 234, 98, cx - 136, -12, cx + 4, -12),
        C(cx + 118, -12, cx + 198, 42, cx + 224, 138),
        L(cx + 138, 138),
        C(cx + 116, 80, cx + 68, 54, cx + 4, 54),
        C(cx - 88, 54, cx - 146, 122, cx - 148, 234),
        "Z",
        # Upper D-counter (CW)
        M(cx + 146, 298),
        L(cx - 146, 298),
        C(cx - 136, 402, cx - 82, 466, cx, 466),
        C(cx + 84, 466, cx + 138, 404, cx + 146, 298),
        "Z",
    ]))

    # b (adv 584)
    G["b"] = (584, " ".join([
        M(68, 0), L(146, 0), L(146, 74), L(150, 74),
        C(182, 16, 244, -12, 326, -12),
        C(458, -12, 544, 98, 544, 260),
        C(544, 422, 458, 532, 326, 532),
        C(246, 532, 186, 502, 152, 444),
        L(152, ASC), L(68, ASC), "Z",
        # Counter (CW)
        M(456, 260),
        C(456, 136, 396, 56, 304, 56),
        C(212, 56, 152, 134, 152, 260),
        C(152, 386, 212, 464, 304, 464),
        C(396, 464, 456, 384, 456, 260),
        "Z",
    ]))

    # d (adv 584, horizontal mirror of b)
    G["d"] = (584, mirror_h(G["b"][1], 584))

    # p (adv 584)
    G["p"] = (584, " ".join([
        M(68, DESC), L(152, DESC), L(152, 76),
        C(186, 18, 246, -12, 326, -12),
        C(458, -12, 544, 98, 544, 260),
        C(544, 422, 458, 532, 326, 532),
        C(244, 532, 182, 504, 150, 446),
        L(146, 446), L(146, XH), L(68, XH), "Z",
        M(456, 260),
        C(456, 136, 396, 56, 304, 56),
        C(212, 56, 152, 134, 152, 260),
        C(152, 386, 212, 464, 304, 464),
        C(396, 464, 456, 384, 456, 260),
        "Z",
    ]))

    # q (adv 584, horizontal mirror of p)
    G["q"] = (584, mirror_h(G["p"][1], 584))

    # ═══════════════════════════════════════════════════════════════════
    # 7. DIAGONAL & SINGULAR LOWERCASE (v w x y k z a g s f t)
    # ═══════════════════════════════════════════════════════════════════
    G["v"] = (516, poly_to_d([
        hband(238, 0, 42, XH, 84),
        hband(278, 0, 474, XH, 84),
        box(212, 0, 304, 48),
    ]))

    G["w"] = (764, poly_to_d([
        hband(176, 0, 40, XH, 80),
        hband(210, 0, 366, XH, 76),
        hband(554, 0, 398, XH, 76),
        hband(588, 0, 724, XH, 80),
        box(150, 0, 236, 46),
        box(528, 0, 614, 46),
        box(344, XH - 46, 420, XH),
    ]))

    G["x"] = (516, poly_to_d([
        hband(52, 0, 460, XH, 82),
        hband(464, 0, 56, XH, 82),
    ]))

    # y (adv 516, crisp diagonal V curving smoothly into a Swiss flat-cut descender tail)
    G["y"] = (516, " ".join([
        M(44, XH), L(134, XH), L(262, 118), L(390, XH), L(478, XH),
        L(274, -82),
        C(232, -184, 188, DESC, 102, DESC),
        C(82, DESC, 62, -218, 46, -214),
        L(46, -144),
        C(62, -148, 78, -150, 94, -150),
        C(142, -150, 168, -128, 194, -58),
        L(216, 2), "Z",
    ]))

    G["k"] = (528, poly_to_d([
        box(68, 0, 152, ASC),
        hband(138, 224, 456, XH, 80),
        Polygon([(196, 276), (264, 332), (492, 0), (396, 0)]),
    ]))

    G["z"] = (488, poly_to_d([
        box(40, XH - sh, 448, XH),
        box(36, 0, 452, sh),
        hband(82, sh * 0.4, 406, XH - sh * 0.4, 80),
        box(36, 0, 134, sh + 16),
        box(354, XH - sh - 16, 448, XH),
    ]))

    # a (adv 544, double-storey Geist neo-grotesque a)
    G["a"] = (544, " ".join([
        M(400, 0), L(480, 0), L(480, 358),
        C(480, 474, 402, 532, 272, 532),
        C(146, 532, 72, 474, 64, 372),
        L(146, 372),
        C(154, 438, 198, 468, 270, 468),
        C(352, 468, 396, 432, 396, 362),
        L(396, 314), L(248, 298),
        C(112, 284, 44, 226, 44, 134),
        C(44, 40, 118, -12, 222, -12),
        C(302, -12, 364, 20, 396, 76),
        L(400, 76), "Z",
        # Belly teardrop counter (CW)
        M(396, 254),
        L(262, 240),
        C(168, 230, 130, 194, 130, 138),
        C(130, 84, 172, 52, 238, 52),
        C(328, 52, 396, 112, 396, 196),
        "Z",
    ]))

    # g (adv 580, single-storey Swiss neo-grotesque g with horizontal-cut descender loop)
    G["g"] = (580, " ".join([
        M(432, XH), L(432, 448), L(428, 448),
        C(396, 504, 336, 532, 256, 532),
        C(126, 532, 42, 428, 42, 274),
        C(42, 120, 126, 18, 256, 18),
        C(334, 18, 394, 48, 428, 102),
        L(428, 12),
        C(428, -108, 370, -162, 272, -162),
        C(196, -162, 150, -132, 138, -80),
        L(54, -80),
        C(66, -174, 146, -228, 274, -228),
        C(428, -228, 512, -148, 512, 16),
        L(512, XH), "Z",
        # Bowl counter (CW)
        M(428, 274),
        C(428, 154, 370, 84, 278, 84),
        C(186, 84, 128, 156, 128, 274),
        C(128, 392, 186, 464, 278, 464),
        C(370, 464, 428, 394, 428, 274),
        "Z",
    ]))

    # s (adv 484, crisp horizontal-cut lowercase s)
    G["s"] = (484, " ".join([
        M(438, 372),
        C(430, 474, 354, 532, 240, 532),
        C(124, 532, 52, 472, 52, 384),
        C(52, 302, 114, 266, 224, 242),
        C(332, 218, 372, 194, 372, 138),
        C(372, 82, 322, 52, 246, 52),
        C(158, 52, 114, 88, 106, 158),
        L(24, 158),
        C(30, 48, 112, -12, 248, -12),
        C(376, -12, 454, 48, 454, 144),
        C(454, 232, 392, 268, 268, 296),
        C(164, 320, 134, 342, 134, 388),
        C(134, 438, 176, 468, 242, 468),
        C(314, 468, 352, 436, 358, 372),
        "Z",
    ]))

    # f (adv 356, flat-cut ascender hook + crossbar)
    G["f"] = (356, " ".join([
        M(108, 0), L(192, 0), L(192, XH - sh), L(324, XH - sh), L(324, XH),
        L(192, XH), L(192, 616),
        C(192, 672, 218, 696, 278, 696),
        C(298, 696, 316, 694, 334, 690),
        L(334, 758),
        C(312, 762, 288, 764, 262, 764),
        C(158, 764, 108, 712, 108, 612),
        L(108, XH), L(24, XH), L(24, XH - sh), L(108, XH - sh), "Z",
    ]))

    # t (adv 372, Geist technical t: stem to 654 + asymmetrical bar + flat-cut foot)
    G["t"] = (372, " ".join([
        M(114, 654), L(114, XH), L(28, XH), L(28, XH - sh), L(114, XH - sh),
        L(114, 134),
        C(114, 34, 166, -8, 276, -8),
        C(304, -8, 330, -6, 352, 0),
        L(352, 68),
        C(332, 64, 310, 62, 288, 62),
        C(218, 62, 198, 86, 198, 142),
        L(198, XH - sh), L(336, XH - sh), L(336, XH), L(198, XH), L(198, 654), "Z",
    ]))

    # ═══════════════════════════════════════════════════════════════════
    # 8. TABULAR FIGURES 0-9 (all exact advanceWidth = 600!)
    # ═══════════════════════════════════════════════════════════════════
    # 0 (narrower than O + subtle Geist technical inner slash/dot? Clean Swiss tabular oval!)
    G["0"] = (FIG_ADV, oval_ccw(300, 350, 248, 362) + " " + oval_cw(300, 350, 158, 286))

    # 1 (Geist 1: crisp vertical stem + flat-cut horizontal/angled nose flag)
    G["1"] = (FIG_ADV, poly_to_d([
        box(286, 0, 376, CAP),
        Polygon([(134, 524), (134, 594), (294, CAP), (376, CAP), (376, 616), (224, 524)]),
    ]))

    # 2 (adv 600)
    G["2"] = (FIG_ADV, " ".join([
        M(66, 0), L(536, 0), L(536, SH), L(186, SH),
        L(366, 254),
        C(474, 358, 526, 426, 526, 518),
        C(526, 636, 434, 712, 298, 712),
        C(156, 712, 68, 630, 62, 492),
        L(152, 492),
        C(158, 588, 214, 638, 298, 638),
        C(382, 638, 436, 590, 436, 514),
        C(436, 446, 398, 392, 304, 304),
        L(66, 68), "Z",
    ]))

    # 3 (adv 600)
    G["3"] = (FIG_ADV, " ".join([
        M(58, 202), L(148, 202),
        C(154, 108, 212, 62, 300, 62),
        C(392, 62, 452, 114, 452, 198),
        C(452, 282, 392, 326, 286, 326),
        L(232, 326), L(232, 396), L(284, 396),
        C(378, 396, 432, 440, 432, 518),
        C(432, 592, 380, 638, 298, 638),
        C(216, 638, 164, 590, 158, 506),
        L(70, 506),
        C(76, 636, 166, 712, 300, 712),
        C(434, 712, 522, 636, 522, 524),
        C(522, 438, 472, 382, 394, 362),
        C(488, 342, 544, 280, 544, 192),
        C(544, 68, 444, -12, 300, -12),
        C(150, -12, 64, 68, 58, 202),
        "Z",
    ]))

    # 4 (adv 600, crisp closed Swiss 4)
    G["4"] = (FIG_ADV, poly_to_d([
        box(366, 0, 452, CAP),
        box(44, 168, 556, 242),
        hband(54, 212, 368, CAP, 86),
        box(340, CAP - 54, 452, CAP),
    ]))

    # 5 (adv 600)
    G["5"] = (FIG_ADV, " ".join([
        M(92, 322), L(128, CAP), L(512, CAP), L(512, CAP - SH), L(204, CAP - SH),
        L(182, 404),
        C(218, 436, 266, 454, 324, 454),
        C(458, 454, 544, 364, 544, 224),
        C(544, 76, 446, -12, 298, -12),
        C(158, -12, 68, 64, 58, 188),
        L(148, 188),
        C(158, 104, 214, 62, 298, 62),
        C(394, 62, 452, 124, 452, 222),
        C(452, 318, 394, 380, 302, 380),
        C(238, 380, 192, 358, 168, 322),
        "Z",
    ]))

    # 6 (adv 600)
    G["6"] = (FIG_ADV, " ".join([
        M(528, 526), L(438, 526),
        C(424, 602, 376, 640, 308, 640),
        C(200, 640, 146, 536, 142, 366),
        C(182, 424, 246, 456, 326, 456),
        C(458, 456, 548, 366, 548, 224),
        C(548, 80, 450, -12, 306, -12),
        C(140, -12, 54, 108, 54, 336),
        C(54, 574, 152, 712, 310, 712),
        C(436, 712, 516, 644, 528, 526),
        "Z",
        M(458, 220),
        C(458, 316, 398, 382, 306, 382),
        C(214, 382, 154, 318, 154, 224),
        C(154, 124, 214, 62, 306, 62),
        C(398, 62, 458, 124, 458, 220),
        "Z",
    ]))

    # 7 (adv 600)
    G["7"] = (FIG_ADV, poly_to_d([
        box(64, CAP - SH, 538, CAP),
        hband(178, 0, 502, CAP - SH * 0.4, 92),
        box(436, CAP - SH - 36, 538, CAP),
    ]))

    # 8 (adv 600)
    G["8"] = (FIG_ADV, " ".join([
        M(416, 366),
        C(502, 342, 550, 278, 550, 188),
        C(550, 64, 450, -12, 300, -12),
        C(150, -12, 50, 64, 50, 188),
        C(50, 278, 98, 342, 184, 366),
        C(112, 392, 72, 450, 72, 528),
        C(72, 640, 164, 712, 300, 712),
        C(436, 712, 528, 640, 528, 528),
        C(528, 450, 488, 392, 416, 366),
        "Z",
        # Upper counter (CW)
        oval_cw(300, 524, 140, 118),
        # Lower counter (CW)
        oval_cw(300, 192, 158, 132),
    ]))

    # 9 (adv 600, 180-deg rotation of 6!)
    G["9"] = (FIG_ADV, rotate_180(G["6"][1], FIG_ADV, CAP))

    # ═══════════════════════════════════════════════════════════════════
    # 9. PUNCTUATION & SYMBOLS
    # ═══════════════════════════════════════════════════════════════════
    G["."] = (228, rect_ccw(68, 0, 160, 92))
    G[","] = (228, poly_to_d([box(68, 0, 160, 96), Polygon([(104, 0), (160, 0), (112, -132), (62, -132)])]))
    G[":"] = (228, rect_ccw(68, 0, 160, 92) + " " + rect_ccw(68, XH - 92, 160, XH))
    G[";"] = (228, G[","][1] + " " + rect_ccw(68, XH - 92, 160, XH))
    G["!"] = (256, rect_ccw(84, 184, 172, CAP) + " " + rect_ccw(82, 0, 174, 92))
    G["?"] = (516, " ".join([
        M(208, 188), L(296, 188), L(296, 254),
        C(296, 318, 326, 352, 392, 404),
        C(454, 452, 482, 496, 482, 558),
        C(482, 654, 400, 712, 266, 712),
        C(132, 712, 52, 644, 44, 522),
        L(134, 522),
        C(142, 602, 190, 640, 266, 640),
        C(344, 640, 392, 604, 392, 550),
        C(392, 506, 368, 476, 312, 432),
        C(234, 372, 208, 326, 208, 246),
        "Z",
        rect_ccw(206, 0, 298, 92),
    ]))
    G["'"] = (204, rect_ccw(64, 468, 140, CAP))
    G['"'] = (348, rect_ccw(62, 468, 138, CAP) + " " + rect_ccw(210, 468, 286, CAP))
    G["`"] = (260, poly_to_d([Polygon([(62, CAP), (146, CAP), (204, 566), (138, 566)])]))
    G["^"] = (516, poly_to_d([hband(68, 400, 248, CAP, 72), hband(448, 400, 268, CAP, 72), box(222, CAP - 48, 294, CAP)]))
    G["~"] = (560, " ".join([
        M(48, 224), L(48, 298),
        C(78, 358, 128, 388, 192, 388),
        C(242, 388, 282, 368, 332, 336),
        C(374, 310, 404, 296, 434, 296),
        C(468, 296, 494, 316, 512, 356),
        L(512, 282),
        C(482, 222, 432, 192, 368, 192),
        C(318, 192, 278, 212, 228, 244),
        C(186, 270, 156, 284, 126, 284),
        C(92, 284, 66, 264, 48, 224),
        "Z",
    ]))
    G["-"] = (384, rect_ccw(56, 236, 328, 308))
    G["–"] = (540, rect_ccw(48, 240, 492, 308))
    G["—"] = (880, rect_ccw(40, 240, 840, 308))
    G["_"] = (540, rect_ccw(20, -120, 520, -52))
    G["+"] = (560, poly_to_d([box(68, 244, 492, 316), box(244, 68, 316, 492)]))
    G["="] = (560, rect_ccw(68, 344, 492, 414) + " " + rect_ccw(68, 152, 492, 222))
    G["<"] = (560, poly_to_d([vband(84, 266, 476, 478, 72), vband(84, 294, 476, 82, 72), box(84, 246, 144, 314)]))
    G[">"] = (560, mirror_h(G["<"][1], 560))
    G["/"] = (396, poly_to_d([hband(48, -40, 348, ASC, 72)]))
    G["\\"] = (396, mirror_h(G["/"][1], 396))
    G["|"] = (256, rect_ccw(92, DESC, 164, ASC))
    G["("] = (348, " ".join([
        M(292, DESC), L(216, DESC),
        C(112, -82, 64, 72, 64, 270),
        C(64, 468, 112, 622, 216, ASC),
        L(292, ASC),
        C(196, 612, 150, 462, 150, 270),
        C(150, 78, 196, -72, 292, DESC),
        "Z",
    ]))
    G[")"] = (348, mirror_h(G["("][1], 348))
    G["["] = (336, poly_to_d([box(76, DESC, 158, ASC), box(76, ASC - 68, 284, ASC), box(76, DESC, 284, DESC + 68)]))
    G["]"] = (336, mirror_h(G["["][1], 336))
    G["{"] = (376, " ".join([
        M(316, DESC), L(254, DESC),
        C(172, DESC, 134, -172, 134, -84),
        L(134, 154),
        C(134, 212, 106, 238, 44, 238),
        L(44, 302),
        C(106, 302, 134, 328, 134, 386),
        L(134, 624),
        C(134, 712, 172, ASC, 254, ASC),
        L(316, ASC), L(316, ASC - 66), L(272, ASC - 66),
        C(228, ASC - 66, 214, 672, 214, 620),
        L(214, 376),
        C(214, 312, 188, 280, 132, 270),
        C(188, 260, 214, 228, 214, 164),
        L(214, -80),
        C(214, -132, 228, DESC + 66, 272, DESC + 66),
        L(316, DESC + 66), "Z",
    ]))
    G["}"] = (376, mirror_h(G["{"][1], 376))

    # # $ % & * @
    G["#"] = (656, poly_to_d([
        hband(154, 0, 238, CAP, 68),
        hband(374, 0, 458, CAP, 68),
        box(52, 428, 604, 496),
        box(36, 198, 588, 266),
    ]))

    # $ (S + vertical dollar ticks cleanly capped at ascender)
    G["$"] = (616, " ".join([
        rect_ccw(276, 686, 344, ASC),
        rect_ccw(276, -84, 344, 14),
        G["S"][1],
    ]))

    G["%"] = (820, " ".join([
        oval_ccw(196, 536, 144, 170) + " " + oval_cw(196, 536, 78, 108),
        oval_ccw(624, 164, 144, 170) + " " + oval_cw(624, 164, 78, 108),
        poly_to_d([hband(166, -10, 654, 710, 66)]),
    ]))

    # & (clean Swiss neo-grotesque ampersand)
    s_amp_top = Polygon([(268 + 148 * math.cos(a), 548 + 158 * math.sin(a)) for a in [2 * math.pi * k / 64 for k in range(64)]]).difference(
        Polygon([(268 + 72 * math.cos(a), 548 + 90 * math.sin(a)) for a in [2 * math.pi * k / 64 for k in range(64)]])
    )
    s_amp_bot = Polygon([(262 + 212 * math.cos(a), 196 + 206 * math.sin(a)) for a in [2 * math.pi * k / 64 for k in range(64)]]).difference(
        Polygon([(262 + 126 * math.cos(a), 196 + 132 * math.sin(a)) for a in [2 * math.pi * k / 64 for k in range(64)]])
    ).difference(box(384, 206, 600, 440))
    s_amp_diag = hband(526, 0, 160, 462, 82)
    s_amp_arm = hband(416, 78, 536, 268, 72)
    G["&"] = (656, poly_to_d([s_amp_top, s_amp_bot, s_amp_diag, s_amp_arm]))

    G["*"] = (420, poly_to_d([
        box(180, 366, 240, 712),
        vband(60, 452, 360, 626, 58),
        vband(60, 626, 360, 452, 58),
    ]))

    # @ (crisp technical @)
    G["@"] = (860, " ".join([
        M(626, 242),
        C(626, 198, 646, 176, 682, 176),
        C(742, 176, 782, 244, 782, 356),
        C(782, 540, 640, 676, 434, 676),
        C(218, 676, 78, 526, 78, 308),
        C(78, 86, 222, -62, 446, -62),
        C(556, -62, 648, -32, 720, 22),
        L(682, 80),
        C(618, 32, 540, 8, 446, 8),
        C(264, 8, 152, 126, 152, 308),
        C(152, 486, 262, 606, 434, 606),
        C(600, 606, 708, 502, 708, 354),
        C(708, 282, 684, 242, 650, 242),
        C(632, 242, 624, 254, 624, 282),
        L(624, 508), L(554, 508), L(554, 454),
        C(526, 496, 480, 520, 422, 520),
        C(318, 520, 244, 430, 244, 310),
        C(244, 190, 318, 102, 420, 102),
        C(482, 102, 530, 128, 558, 176),
        C(570, 132, 606, 108, 664, 108),
        C(762, 108, 848, 200, 848, 356),
        C(848, 580, 678, 744, 434, 744),
        C(176, 744, 12, 566, 12, 308),
        C(12, 46, 182, -132, 446, -132),
        C(574, -132, 680, -98, 760, -34),
        L(720, 22),  # closed cleanlyWait -> fix duplicate close!
    ][:0]) or " ".join([
        M(554, 454), L(554, 508), L(624, 508), L(624, 282),
        C(624, 252, 634, 240, 654, 240),
        C(688, 240, 710, 282, 710, 356),
        C(710, 504, 600, 608, 434, 608),
        C(262, 608, 152, 488, 152, 308),
        C(152, 126, 264, 8, 446, 8),
        C(540, 8, 618, 32, 682, 80),
        L(722, 22),
        C(644, -36, 548, -64, 446, -64),
        C(218, -64, 78, 84, 78, 308),
        C(78, 530, 220, 680, 434, 680),
        C(644, 680, 784, 544, 784, 356),
        C(784, 232, 730, 168, 646, 168),
        C(598, 168, 568, 190, 556, 230),
        C(528, 182, 480, 156, 420, 156),
        C(318, 156, 244, 232, 244, 334),
        C(244, 436, 318, 514, 422, 514),
        C(480, 514, 526, 492, 554, 454),
        "Z",
        oval_cw(400, 334, 88, 112),
    ]))

    # Recommended typographic extras
    G["‘"] = (224, poly_to_d([box(74, 556, 158, 644), Polygon([(74, 644), (124, 644), (168, 744), (116, 744)])]))
    G["’"] = (224, poly_to_d([box(66, 616, 150, 708), Polygon([(102, 616), (150, 616), (108, 504), (60, 504)])]))
    G["“"] = (384, poly_to_d([
        box(58, 556, 142, 644), Polygon([(58, 644), (108, 644), (152, 744), (100, 744)]),
        box(222, 556, 306, 644), Polygon([(222, 644), (272, 644), (316, 744), (264, 744)]),
    ]))
    G["”"] = (384, poly_to_d([
        box(58, 616, 142, 708), Polygon([(94, 616), (142, 616), (100, 504), (52, 504)]),
        box(222, 616, 306, 708), Polygon([(258, 616), (306, 616), (264, 504), (216, 504)]),
    ]))
    G["…"] = (660, rect_ccw(64, 0, 152, 88) + " " + rect_ccw(286, 0, 374, 88) + " " + rect_ccw(508, 0, 596, 88))
    G["•"] = (360, oval_ccw(180, 276, 88, 88))
    G["·"] = (240, oval_ccw(120, 276, 48, 48))
    G["×"] = (560, poly_to_d([vband(102, 102, 458, 458, 68), vband(102, 458, 458, 102, 68)]))
    G["÷"] = (560, " ".join([
        rect_ccw(68, 244, 492, 316),
        oval_ccw(280, 444, 48, 48),
        oval_ccw(280, 116, 48, 48),
    ]))
    G["°"] = (360, oval_ccw(180, 574, 118, 118) + " " + oval_cw(180, 574, 62, 62))

    glyphs = {ch: {"advanceWidth": adv, "d": normalize_winding(d)} for ch, (adv, d) in G.items()}
    return {
        "format": "fontasy-glyphs/1",
        "name": "Wesen",
        "designer": "Fontasy",
        "brief": "A crisp Swiss technical neo-grotesque with flat horizontal apertures and optical join thinning.",
        "unitsPerEm": UPM,
        "ascender": ASC,
        "descender": DESC,
        "capHeight": CAP,
        "xHeight": XH,
        "glyphs": glyphs,
    }


def main():
    data = build_all()
    out = Path(__file__).resolve().parent.parent / "fonts" / "wesen.json"
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {out}  ({len(data['glyphs'])} glyphs, {out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
