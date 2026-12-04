# Samurai Shadow

2D samurai action game for Android with a 3D look: layered parallax backgrounds, depth fog, light rays, a perspective floor and foreground silhouettes. Everything (graphics, music, sound effects) is generated in code, so there are no asset files.

- 4 stages with a boss each: Ronin Master, Oni Warlord, Shadow Ninja, Crimson Shogun
- 3-hit combo, air attack, dash with invulnerability, block and perfect parry, Crescent Wave special
- Red glow on an enemy means an unblockable attack. Dash or jump.
- Touch controls (floating stick on the left, buttons on the right) and keyboard (A/D move, W/Space jump, J attack, K dash, L block, U special, Esc pause)
- English and Persian UI, difficulty levels, saved progress

## Download

Latest APK: https://github.com/abolfazlansari1/samurai-mode/releases/latest/download/SamuraiShadow.apk

Allow installing from unknown sources on the phone, then open the file.

## Play in a browser

```
npm run serve
```

## Build

The `Build APK` workflow builds a debug-signed APK on every push to the `samurai-shadow` branch and publishes it as a GitHub Release. Locally: `npm ci && npx cap add android && python3 scripts/patch-android.py && cd android && ./gradlew assembleDebug` (needs JDK 21 and the Android SDK).


## World (v2)
The game is one connected world (20 rooms, 4 regions) instead of separate stages:
bonfires (checkpoint, heal, refill gourd, upgrades with spirit, fast travel), a healing gourd, spirit currency that is dropped on death and can be recovered,
bosses that unlock abilities (double jump, mid-air dash), secret rooms behind high ledges, chests, lore tablets, a map and auto-save.
Keyboard: A/D move, Space jump, J attack, K dash, L block, U special, Q heal, E interact, Esc pause.

## Updating
Builds are signed with the key in `keystore/` and `versionCode` equals the CI run number, so each new APK installs over the previous one without uninstalling (from build 3 on; older builds used a random key and must be uninstalled once).

## Painted protagonist (character art pack)
- Source crops: `art/character_pack_src/` (unchanged pack candidates). Atlas builder: `python3 tools/build_char_atlas.py` -> `www/assets/char/samurai_atlas.png` + `www/js/sprite_manifest.js`.
- Runtime: `www/js/sprite.js` only changes how the player is drawn. Physics, hitboxes, attack phases, AI, controls, saves are untouched. The procedural `Rig` is still the fallback (Settings > "Painted character art", or automatic if the atlas fails to load).
- Debug overlay (frame bounds, pivot, blade tip, state/frame name): Settings > "Character debug overlay" or `?debug=1`.

## Painted world props (art sheet)
`tools/cut_sheet.py` cuts the concept sheet (VFX, props, bosses, UI, items, hero) into `art/sheet_cut/`. `tools/build_props_atlas.py` packs the props into `www/assets/world/props_atlas.png` + `www/js/props_manifest.js`; `www/js/props.js` draws them (torii, lanterns, trees, bamboo, rocks, banners) behind all fighters, per theme, tinted to match the night palette. Decoration only, no collision.

## Bosses and HUD icons (reference sheets 3 and 4)
`tools/cut_all.py` cuts a composite sheet into every connected sprite (`art/ref3/A`, `art/ref3/B`). `tools/build_boss_atlas.py` builds `www/assets/boss/bosses.png`; `www/js/bosses.js` animates the four painted bosses as puppets (lean, squash/stretch, lunge) from the existing boss state machine. Hitboxes and attack timing are unchanged. If the atlas fails or "Painted character art" is off, the procedural rig is used. Action buttons use painted icons from `www/assets/ui/`.
Not used: the sheets contain no animation frames for regular enemies (about 45 px tall, too small), so those stay procedural.

## Dark-coat protagonist (pack 4)
`tools/extract_char4.py` isolates the poses of the transparent character atlas (body mask from dark pixels, so baked slash arcs are dropped; merged cells are split at column gaps). `tools/build_char4_atlas.py` packs the chosen frames (`n_<row>_<k>`) into `www/assets/char/samurai_atlas4.png` + `www/js/sprite4_manifest.js`. `sprite.js` uses `choose4()` for it (full idle/walk/run/dash/jump/fall/land/hurt/death/block/attack/special sets); slash and special FX are hue-shifted to crimson/purple to match. Settings -> "Dark-coat character" switches back to the first character set. Attack poses are fewer than the other states because the sheet bakes arcs into many attack frames; the arcs come from the painted FX system instead.

## Painted regular enemies (enemy candidate crops)
`tools/build_enemy_atlas.py` cleans the crops in `art/enemies_src/` (main body kept, neighbour fragments dropped), upscales 2x and packs `www/assets/enemy/enemies.png` + `www/js/enemy_manifest.js`. `www/js/enemies.js` plays idle/walk/wind-up/strike/recover/hurt pose sets per enemy type (ashigaru, ronin, archer, oni, ninja) with puppet motion; death is a fall about the feet. Hitboxes and AI are untouched; the procedural rig is the fallback. The sheet has no true animation frames (about 75 px tall, order unverified), so motion is pose-swapping, not fluid.
