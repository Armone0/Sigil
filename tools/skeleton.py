"""
Extract the centre-line skeleton of every glyph in a monoline font.

Usage:  python3 tools/skeleton.py src/assets/fonts/RunikAlfabe.ttf src/assets/fonts/RunikAlfabe.skeleton.json

Output (font units, y up, glyph origin at 0,0):
  { "unitsPerEm": 1000, "stroke": 84,
    "glyphs": { "<glyphName>": { "strokes": [[[x,y],...], ...], "dots": [[x,y,r], ...] } } }
The web app redraws these centre lines with a broad-nib pen for the handwriting mode.
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from scipy import ndimage
from skimage.morphology import skeletonize

src, dst = sys.argv[1], sys.argv[2]
tt = TTFont(src)
upm = tt['head'].unitsPerEm
cmap = tt.getBestCmap()
char_for = {}
for cp, name in sorted(cmap.items()):
    char_for.setdefault(name, chr(cp))
pil = ImageFont.truetype(src, size=upm)  # 1 px == 1 font unit
PAD, BASE = 200, 1200
STROKE = 84

def rdp(pts, eps):
    if len(pts) < 3: return list(pts)
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    ab = b - a; L = np.hypot(*ab) or 1.0
    d = [abs(ab[0] * (p[1] - a[1]) - ab[1] * (p[0] - a[0])) / L for p in pts[1:-1]]
    i = int(np.argmax(d)) + 1
    if d[i - 1] > eps:
        return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]

NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]

def trace(sk):
    on = set(zip(*np.nonzero(sk)))
    deg = {p: sum((p[0] + dy, p[1] + dx) in on for dy, dx in NB) for p in on}
    nodes = {p for p, k in deg.items() if k != 2}
    seen_edges = set(); paths = []
    def walk(start, nxt):
        path = [start, nxt]; prev, cur = start, nxt
        while cur not in nodes:
            cand = [(cur[0] + dy, cur[1] + dx) for dy, dx in NB if (cur[0] + dy, cur[1] + dx) in on and (cur[0] + dy, cur[1] + dx) != prev]
            # prefer 4-neighbours to avoid diagonal shortcuts
            cand.sort(key=lambda q: abs(q[0] - cur[0]) + abs(q[1] - cur[1]))
            if not cand: break
            prev, cur = cur, cand[0]; path.append(cur)
            if len(path) > 20000: break
        return path
    for n in nodes:
        for dy, dx in NB:
            q = (n[0] + dy, n[1] + dx)
            if q in on:
                key = (n, q)
                if key in seen_edges: continue
                p = walk(n, q)
                seen_edges.add((p[0], p[1])); seen_edges.add((p[-1], p[-2]))
                paths.append(p)
    # pure loops (e.g. O) have no nodes: order the ring by angle around its centre
    rest = on - {q for p in paths for q in p}
    if len(rest) > 20:
        cy = sum(p[0] for p in rest) / len(rest); cx = sum(p[1] for p in rest) / len(rest)
        ring = sorted(rest, key=lambda q: math.atan2(q[0] - cy, q[1] - cx))
        paths.append(ring + [ring[0]])
    return paths, deg

out = {}
for name in tt.getGlyphOrder():
    ch = char_for.get(name)
    if not ch or ch.isspace(): continue
    img = Image.new('L', (upm + 2 * PAD, BASE + 400), 0)
    ImageDraw.Draw(img).text((PAD, BASE), ch, font=pil, fill=255, anchor='ls')
    ink = np.array(img) > 127
    lab, n = ndimage.label(ink)
    strokes, dots = [], []
    for k in range(1, n + 1):
        comp = lab == k
        ys, xs = np.nonzero(comp)
        h, w = int(np.ptp(ys)) + 1, int(np.ptp(xs)) + 1
        if max(h, w) < STROKE * 1.6:          # a dot
            dots.append([round(xs.mean() - PAD, 1), round(BASE - ys.mean(), 1), round(max(h, w) / 2, 1)])
            continue
        sk = skeletonize(comp)
        paths, deg = trace(sk)
        for p in paths:
            length = sum(math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) for i in range(1, len(p)))
            free = deg.get(p[0], 0) == 1 or deg.get(p[-1], 0) == 1
            if free and length < STROKE * 0.55:   # prune skeleton spurs at corners
                continue
            if not free and length < 26:          # junction crumbs
                continue
            pts = [(int(c) - PAD, BASE - int(r)) for r, c in p]
            pts = rdp(pts, 3.5) if pts[0] != pts[-1] else rdp(pts[:-1], 3.5) + [pts[0]]
            strokes.append([[int(x), int(y)] for x, y in pts])
    out[name] = {'strokes': strokes, 'dots': dots}

json.dump({'unitsPerEm': upm, 'stroke': STROKE, 'glyphs': out}, open(dst, 'w'), separators=(',', ':'))
print('glyphs', len(out), 'bytes', len(json.dumps(out)))
