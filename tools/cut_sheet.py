"""Cut the concept sheet (1536x1024, pre-keyed RGBA) into individual sprites.
Per region: alpha threshold -> dilate to merge glow -> connected components -> crop; low-alpha fringe speckle is removed."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

REGIONS = {  # name: (x0,y0,x1,y1, min_area, dilate)
    'vfx': (1035, 30, 1536, 495, 400, 5),
    'bosses': (480, 515, 1090, 790, 4000, 6),
    'props': (1070, 520, 1536, 800, 120, 1),
    'hero': (0, 0, 205, 480, 8000, 6),
    'ui': (0, 810, 810, 1024, 150, 2),
    'items': (545, 800, 810, 1024, 100, 2),
    'bg': (815, 820, 1285, 1010, 20000, 2),
}

def cut(src, out):
    im = Image.open(src).convert('RGBA'); A = np.array(im)
    res = {}
    for name, (x0, y0, x1, y1, amin, dil) in REGIONS.items():
        sub = A[y0:y1, x0:x1].copy()
        al = sub[..., 3]
        solid = al > 60
        solid = ndi.binary_opening(solid, iterations=1)
        grow = ndi.binary_dilation(solid, iterations=dil)
        lab, n = ndi.label(grow)
        objs = ndi.find_objects(lab); k = 0
        os.makedirs(f'{out}/{name}', exist_ok=True)
        items = []
        for i, sl in enumerate(objs, 1):
            m = (lab[sl] == i) & ndi.binary_dilation(solid[sl], iterations=2)
            if solid[sl][lab[sl] == i].sum() < amin: continue
            c = sub[sl].copy()
            c[..., 3] = np.where(m, c[..., 3], 0)
            # drop stray fully dark/transparent junk, premultiply-safe bleed
            ys, xs = np.where(c[..., 3] > 40)
            if len(ys) == 0: continue
            c = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            fn = f'{name}_{k:02d}.png'; Image.fromarray(c).save(f'{out}/{name}/{fn}')
            items.append({'file': fn, 'w': c.shape[1], 'h': c.shape[0], 'x': int(sl[1].start + x0), 'y': int(sl[0].start + y0)}); k += 1
        res[name] = items
    json.dump(res, open(f'{out}/index.json', 'w'), indent=1)
    return res

if __name__ == '__main__':
    r = cut(sys.argv[1], sys.argv[2]); print({k: len(v) for k, v in r.items()})
