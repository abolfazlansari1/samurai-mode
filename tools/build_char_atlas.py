#!/usr/bin/env python3
"""Builds the runtime protagonist atlas from curated frames of the art pack.
Reads art/character_pack_src/candidate_NNN.png (unchanged pack crops), normalises them
(feet baseline + torso pivot), upsamples 2x, packs them and writes
  www/assets/char/samurai_atlas.png  and  www/js/sprite_manifest.js
Run:  python3 tools/build_char_atlas.py
"""
import json, os
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'character_pack_src')
UP = 2
# curated frames. tip = blade tip in ORIGINAL frame pixels (only where the blade is clearly visible)
FRAMES = {
    'idle2': 2, 'idle3': 3, 'idle4': 4, 'idle5': 5, 'idle6': 6, 'idle7': 7, 'idle8': 8, 'idle9': 9, 'idle10': 10,
    'run12': 12, 'run13': 13, 'run14': 14, 'run15': 15, 'run16': 16, 'run18': 18, 'run30': None, 'run37': 37, 'run38': 38,
    'crouch19': 19, 'guard17': 17, 'step20': 20, 'step21': 21, 'leap22': 22, 'walk25': 25, 'leap28': 28, 'stand29': 29,
    'cut26': 26, 'cut27': 27, 'cut33': 33, 'raise36': 36, 'back43': 43, 'low46': 46, 'thrust31': 31, 'glow34': 34,
    'dash44': 44, 'dash45': 45, 'dash47': 47, 'lean23': 23, 'lean24': 24,
}
FRAMES['run30'] = 30
TIPS = {26: (119, 10), 27: (129, 11), 33: (109, 25), 36: (108, 5), 34: (94, 12)}


def load(n):
    return Image.open(os.path.join(SRC, 'candidate_%03d.png' % n)).convert('RGBA')


def analyse(im):
    px = im.load(); w, h = im.size
    bottom = 0
    for y in range(h - 1, -1, -1):
        if sum(1 for x in range(w) if px[x, y][3] > 60) >= 2:
            bottom = y; break
    sx = n = 0
    top = next((y for y in range(h) if any(px[x, y][3] > 60 for x in range(w))), 0)
    ylim = top + (bottom - top) * 0.62          # head + torso only: stable regardless of leg spread
    for y in range(int(ylim)):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 140: continue
            if r > 105 and r > 1.5 * g and r > 1.5 * b: continue          # scarf
            if min(r, g, b) > 105 and max(r, g, b) - min(r, g, b) < 40: continue  # blade / dust
            sx += x; n += 1
    # head centroid (top 16% of the body): the most visible part, so aligning on it keeps neighbouring frames from "doubling"
    hx = hn = 0
    for y in range(int(top), int(top + (bottom - top) * 0.16) + 1):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 140 or (r > 105 and r > 1.5 * g and r > 1.5 * b) or (min(r, g, b) > 105 and max(r, g, b) - min(r, g, b) < 40): continue
            hx += x; hn += 1
    torso = sx / n if n else w / 2
    return bottom + 1, (0.65 * hx / hn + 0.35 * torso if hn else torso)


FX_FILES = {  # name -> file (relative to art/character_pack_src)
    'dust51': 'fx/candidate_051.png', 'dust60': 'fx/candidate_060.png', 'dust62': 'fx/candidate_062.png', 'dust63': 'fx/candidate_063.png',
    'dust64': 'fx/candidate_064.png', 'dust65': 'fx/candidate_065.png', 'dust66': 'fx/candidate_066.png', 'smoke57': 'fx/candidate_057.png',
    'slash53': 'fx/candidate_053.png', 'slash54': 'fx/candidate_054.png', 'slash56': 'fx/candidate_056.png', 'slash71': 'fx/candidate_071.png',
    'ring74': 'fx/candidate_074.png', 'ring77': 'fx/candidate_077.png', 'streak76': 'fx/candidate_076.png',
    'burst55': 'fx/candidate_055.png', 'burst61': 'fx/candidate_061.png', 'flame58': 'fx/candidate_058.png', 'flame59': 'fx/candidate_059.png',
    'flame67': 'fx/candidate_067.png', 'flame70': 'fx/candidate_070.png', 'orb72': 'fx/candidate_072.png', 'orb75': 'fx/candidate_075.png',
    'shuriken': 'fx/candidate_078.png',
    'crescent35': 'candidate_035.png', 'crescent40': 'candidate_040.png', 'crescent41': 'candidate_041.png', 'crescent42': 'candidate_042.png',
    'face_calm': 'candidate_001.png', 'face_angry': 'candidate_048.png',
}


def build_fx():
    ims = []
    for name, rel in FX_FILES.items():
        im = Image.open(os.path.join(SRC, rel)).convert('RGBA')
        if name == 'face_angry': im = im.crop((0, 0, im.width, 128))      # drop the loose scrap under the chin
        big = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
        ims.append((name, big))
    ims.sort(key=lambda t: -t[1].height)
    AW, PAD = 2048, 4; x = y = rowh = 0; place = {}
    for name, im in ims:
        if x + im.width + PAD > AW: x = 0; y += rowh + PAD; rowh = 0
        place[name] = (x, y); x += im.width + PAD; rowh = max(rowh, im.height)
    AH = 1
    while AH < y + rowh + PAD: AH *= 2
    atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0)); fx = {}
    for name, im in ims:
        atlas.paste(im, place[name]); fx[name] = {'x': place[name][0], 'y': place[name][1], 'w': im.width, 'h': im.height}
    out = os.path.join(ROOT, 'www', 'assets', 'char'); os.makedirs(out, exist_ok=True)
    atlas.save(os.path.join(out, 'fx_atlas.png'), optimize=True)
    return {'atlas': 'assets/char/fx_atlas.png', 'scale': 2, 'items': fx}


def main():
    items = []
    for name, num in FRAMES.items():
        im = load(num); base, cx = analyse(im)
        big = im.resize((im.width * UP, im.height * UP), Image.LANCZOS)
        rgb = big.convert('RGB').filter(ImageFilter.UnsharpMask(1.4, 55, 3)); rgb.putalpha(big.split()[3])
        items.append((name, num, rgb, base * UP, cx * UP))
    items.sort(key=lambda t: -t[2].height)
    AW, PAD = 2048, 4
    x = y = rowh = 0; place = {}
    for name, num, im, base, cx in items:
        if x + im.width + PAD > AW: x = 0; y += rowh + PAD; rowh = 0
        place[name] = (x, y); x += im.width + PAD; rowh = max(rowh, im.height)
    AH = 1
    while AH < y + rowh + PAD: AH *= 2
    atlas = Image.new('RGBA', (AW, AH), (0, 0, 0, 0)); man = {}
    for name, num, im, base, cx in items:
        px, py = place[name]; atlas.paste(im, (px, py))
        top = im.split()[3].point(lambda v: 255 if v > 60 else 0).getbbox()[1]
        e = {'x': px, 'y': py, 'w': im.width, 'h': im.height, 'px': round(cx, 1), 'py': base, 'src': num, 'hh': base - top}
        if num in TIPS: e['tx'] = TIPS[num][0] * UP; e['ty'] = TIPS[num][1] * UP
        man[name] = e
    fx = build_fx()
    out = os.path.join(ROOT, 'www', 'assets', 'char'); os.makedirs(out, exist_ok=True)
    atlas.save(os.path.join(out, 'samurai_atlas.png'), optimize=True)
    with open(os.path.join(ROOT, 'www', 'js', 'sprite_manifest.js'), 'w') as f:
        f.write("'use strict';\n/* GENERATED by tools/build_char_atlas.py - do not edit by hand. */\nconst SpriteManifest = %s;\n" % json.dumps({'up': UP, 'atlas': 'assets/char/samurai_atlas.png', 'size': [AW, AH], 'frames': man, 'fx': fx}, separators=(',', ':')))
    print('atlas', AW, AH, 'frames', len(man))


main()
