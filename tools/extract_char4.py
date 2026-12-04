"""Extract per-pose body frames from the transparent main-character atlas (pack 4).
Baked slash arcs / auras are bright, the body is dark: build a body mask from dark+dull-red pixels, keep pixels near it, label, split merged cells by
column gaps. Output: art/ref3/C4/<row>_<k>.png + index.json (row, order by x)."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC = sys.argv[1]; OUT = 'art/ref3/C4'; os.makedirs(OUT, exist_ok=True)
A = np.array(Image.open(SRC).convert('RGBA')); H, W = A.shape[:2]
rgb = A[..., :3].astype(int); al = A[..., 3] > 70
mx = rgb.max(-1)
dark = al & (mx < 150)                                   # dark clothes, hair, boots
scarf = al & (rgb[..., 0] > 80) & (rgb[..., 0] < 200) & (rgb[..., 0] > 1.6 * rgb[..., 1]) & (rgb[..., 0] > 1.6 * rgb[..., 2])  # dull red scarf
body = dark | scarf
body = ndi.binary_opening(body, iterations=1)
# rows: (name, ymin, ymax, xmin, xmax)
ROWS = [('idle', 0, 135, 225, 860), ('walk', 0, 135, 860, 1536), ('run', 140, 235, 215, 850), ('dash', 140, 235, 860, 1536), ('jump', 235, 350, 225, 850), ('fall', 235, 350, 860, 1536),
        ('land', 350, 445, 215, 660), ('hurt', 345, 445, 665, 1030), ('death', 395, 445, 1030, 1536),
        ('atk1', 445, 560, 70, 780), ('atk2', 445, 560, 780, 1536), ('atk3', 570, 690, 70, 780), ('atk4', 570, 690, 780, 1536),
        ('special', 690, 790, 70, 850), ('defend', 690, 790, 900, 1536), ('parry', 790, 890, 40, 600), ('block', 790, 890, 600, 1040), ('counter', 790, 890, 1040, 1536),
        ('shadow', 890, 1024, 40, 590), ('ultimate', 890, 1024, 590, 1536)]
idx = []
for name, y0, y1, x0, x1 in ROWS:
    sub = body[y0:y1, x0:x1].copy()
    lab, n = ndi.label(ndi.binary_dilation(sub, iterations=3))
    cells = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        m = sub[sl] & (lab[sl] == i)
        if m.sum() < 150: continue
        h = sl[0].stop - sl[0].start; w = sl[1].stop - sl[1].start
        if h < (26 if name == 'death' else 60): continue          # label pills / specks
        cells.append((sl, i))
    # split overly wide cells at column gaps of the body mask
    med = np.median([c[0][1].stop - c[0][1].start for c in cells]) if cells else 0
    out = []
    for sl, i in cells:
        w = sl[1].stop - sl[1].start
        m = sub[sl] & (lab[sl] == i)
        if w > 1.55 * med and med > 0:
            col = m.sum(0); cuts = [0]; run = 0
            for x in range(m.shape[1]):
                if col[x] <= 1: run += 1
                else:
                    if run >= 3 and x - cuts[-1] > 25: cuts.append(x - run // 2)
                    run = 0
            cuts.append(m.shape[1])
            for a, b in zip(cuts[:-1], cuts[1:]):
                if b - a > 25: out.append((sl[0], slice(sl[1].start + a, sl[1].start + b), i))
        else: out.append((sl[0], sl[1], i))
    out.sort(key=lambda t: t[1].start)
    for k, (ys, xs, i) in enumerate(out):
        reg = (lab[ys, xs] == i) if False else None
        m = sub[ys, xs]
        keep = ndi.binary_dilation(m, iterations=3)
        px = A[y0:y1, x0:x1][ys, xs].copy()
        # remove isolated bright arc pixels: keep only pixels within 3 px of the body mask; fill alpha
        px[..., 3] = np.where(keep, px[..., 3], 0)
        yy, xx = np.where(px[..., 3] > 40)
        if len(yy) < 100: continue
        px = px[yy.min():yy.max() + 1, xx.min():xx.max() + 1]
        fn = f'{name}_{k:02d}.png'; Image.fromarray(px).save(f'{OUT}/{fn}')
        idx.append({'row': name, 'k': k, 'file': fn, 'w': px.shape[1], 'h': px.shape[0], 'x': int(x0 + xs.start + xx.min()), 'y': int(y0 + ys.start + yy.min())})
json.dump(idx, open(f'{OUT}/index.json', 'w'))
from collections import Counter
print(Counter(d['row'] for d in idx))
