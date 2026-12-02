#!/usr/bin/env python3
"""Patch the generated Capacitor Android project: landscape, fullscreen, vibration, icons, splash."""
import glob, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, 'android', 'app', 'src', 'main')
if not os.path.isdir(APP):
    sys.exit('android project not found; run "npx cap add android" first')

# --- manifest: landscape + vibrate
mp = os.path.join(APP, 'AndroidManifest.xml')
m = open(mp, encoding='utf-8').read()
if 'screenOrientation' not in m:
    m = m.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"', 1)
if 'android.permission.VIBRATE' not in m:
    m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>')
open(mp, 'w', encoding='utf-8').write(m)

# --- MainActivity (fullscreen immersive + cutout)
java_dirs = glob.glob(os.path.join(APP, 'java', '**', 'MainActivity.java'), recursive=True)
if not java_dirs:
    sys.exit('MainActivity.java not found')
shutil.copyfile(os.path.join(ROOT, 'scripts', 'MainActivity.java'), java_dirs[0])

# --- launcher icons (legacy PNGs; drop adaptive xml so these are used everywhere)
res = os.path.join(APP, 'res')
for d in glob.glob(os.path.join(res, 'mipmap-anydpi*')):
    shutil.rmtree(d)
for dens in ('mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'):
    dst = os.path.join(res, 'mipmap-' + dens)
    os.makedirs(dst, exist_ok=True)
    for name in ('ic_launcher.png', 'ic_launcher_round.png'):
        src = os.path.join(ROOT, 'icons', dens, name)
        if os.path.exists(src):
            shutil.copyfile(src, os.path.join(dst, name))
    fg = os.path.join(dst, 'ic_launcher_foreground.png')
    if os.path.exists(fg):
        os.remove(fg)

# --- splash: solid dark background instead of the white default
for f in glob.glob(os.path.join(res, 'drawable*', 'splash.png')):
    os.remove(f)
os.makedirs(os.path.join(res, 'drawable'), exist_ok=True)
open(os.path.join(res, 'drawable', 'splash.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '    <solid android:color="#090b13" />\n</shape>\n')
print('android project patched')

# --- versionCode must grow on every build so a new APK installs over the old one
gp = os.path.join(ROOT, 'android', 'app', 'build.gradle')
gs = open(gp, encoding='utf-8').read()
code = os.environ.get('VERSION_CODE', '1')
gs = re.sub(r'versionCode\s+\d+', 'versionCode ' + code, gs)
gs = re.sub(r'versionName\s+"[^"]*"', 'versionName "2.' + code + '"', gs)
open(gp, 'w', encoding='utf-8').write(gs)
print('versionCode', code)
