"""Cut a composite reference sheet (pre-keyed RGBA) into every connected sprite, with position index.
usage: cut_all.py sheet.png outdir prefix [dilate] [min_area]"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, out, pre = sys.argv[1:4]; dil = int(sys.argv[4]) if len(sys.argv) > 4 else 3; amin = int(sys.argv[5]) if len(sys.argv) > 5 else 60
A = np.array(Image.open(src).convert('RGBA')); os.makedirs(out, exist_ok=True)
solid = ndi.binary_opening(A[..., 3] > 60, iterations=1)
lab, n = ndi.label(ndi.binary_dilation(solid, iterations=dil))
items = []
for i, sl in enumerate(ndi.find_objects(lab), 1):
    reg = lab[sl] == i
    if (solid[sl] & reg).sum() < amin: continue
    c = A[sl].copy(); keep = reg & ndi.binary_dilation(solid[sl], iterations=2); c[..., 3] = np.where(keep, c[..., 3], 0)
    ys, xs = np.where(c[..., 3] > 40)
    if not len(ys): continue
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    c = c[y0:y1, x0:x1]; k = len(items); fn = f'{pre}_{k:03d}.png'; Image.fromarray(c).save(f'{out}/{fn}')
    items.append({'i': k, 'file': fn, 'x': int(sl[1].start + x0), 'y': int(sl[0].start + y0), 'w': int(c.shape[1]), 'h': int(c.shape[0])})
json.dump(items, open(f'{out}/index.json', 'w'))
print(len(items))
