# Samurai Shadow: art generation brief

Goal: replace the placeholder art with consistent painted assets in the style of the concept sheet (dark fantasy Japan, hand-painted, crimson scarf, ink outlines, night palette). The engine already loads atlases, so any set that follows the specs below can be dropped in and wired by me.

## 0. How to generate (read first)
- Use the concept sheet as the **style reference image** (img2img / "style reference" / IP-Adapter) in every request. Keep seed, model, and reference identical across a whole character, otherwise frames drift.
- Generate **one animation per request** as a horizontal strip, all frames on the same canvas, same camera, same scale, character facing **right**.
- Background: **flat pure magenta #FF00FF** (not transparent, not gradient). I key it out. If the tool gives real transparent PNG, that is fine too.
- Feet baseline on the same pixel row in every frame. Character height: player 256 px, enemies 256 px, bosses 480 px. Canvas per frame: 384x384 (bosses 640x640).
- No text, no frame borders, no ground shadow, no effects baked into character frames (slash arcs, dust, glow are separate assets).
- Check each strip: same costume in every frame, one character only, nothing cropped. Re-roll bad frames, do not fix by hand.

## 1. Style prefix (paste before every prompt)
> Hand-painted 2D game sprite, dark fantasy feudal Japan, painterly brush texture with crisp dark ink outline, limited night palette (indigo, charcoal, black) with crimson accent, soft rim light from the moon, 2D side view, full body, orthographic, no perspective, consistent proportions, high detail, clean silhouette, magenta #FF00FF flat background.

## 2. Player (the red-scarf samurai)
Character sheet prompt: "Young ronin samurai, black topknot, dark indigo kimono jacket and wide hakama, torn crimson scarf flowing behind, leather bracers and boots, katana in black saya at the left hip, tired calm eyes."

Animations (frames, fps, notes):
| name | frames | fps | note |
|---|---|---|---|
| idle | 8 | 8 | slow breathing, scarf sways |
| walk | 8 | 10 | relaxed, hand near sword |
| run | 8 | 14 | forward lean, scarf streams back |
| jump | 6 | 12 | crouch, takeoff, rise, apex |
| fall | 4 | 10 | legs tucked, scarf up |
| land | 4 | 14 | deep crouch, recover |
| dash | 6 | 16 | low forward slide, sword drawn behind |
| attack1 (quick slash) | 6 | 18 | windup, strike frame (arm fully extended), recovery |
| attack2 (heavy overhead) | 8 | 16 | big windup above head, hard downstroke |
| attack3 (spin) | 8 | 18 | full 360 turn, blade horizontal |
| attack4 (air slash) | 6 | 16 | diagonal downward cut in mid air |
| special | 8 | 14 | stance, blade drawn back, forward thrust |
| defend / block | 4 | 10 | blade across body |
| parry | 5 | 16 | quick deflect |
| hurt | 4 | 12 | flinch back |
| death | 8 | 10 | kneel, fall, lie still |
Each strip prompt: "<style prefix> <character sheet prompt> <animation description>. Sprite strip of N frames, equal spacing, same scale, feet on same baseline, sword drawn without motion-blur effects."

## 3. Enemies (6 types, each: idle 6, walk 8, attack 8, hurt 3, death 6)
1. Ashigaru footsoldier, straw hat, dark grey armor, spear
2. Bandit swordsman, ragged cloth, wakizashi
3. Archer, kasa hat, yumi bow (attack = draw and release)
4. Heavy brute, kabuto helmet, kanabo club
5. Shadow assassin, hood, twin daggers, fast
6. Onmyoji / priest, tall hat, paper talismans (ranged)
Same palette family: desaturated grey-blue, one small red accent.

## 4. Bosses (4, canvas 640x640; idle 6, walk 8, attack A 10, attack B 10, hurt 3, death 8)
1. Crimson demon general: red war armor, horned kabuto, odachi
2. Void samurai: purple lightning, black armor, spectral katana
3. Ghost empress: white-grey flowing robe, long black hair, purple wisps
4. Oni warlord: huge dark red skin, spiked kanabo, ember cracks

## 5. Effects (each as separate transparent or magenta-background strip)
- Slash arcs: crimson, white-core, purple, black-ink variants, 6 frames each, crescent sweeping left to right (256x256)
- Hit sparks and blood-crimson bursts, 6 frames (192x192)
- Dash dust and landing dust, 6 frames (grey smoke)
- Energy wave projectile (crimson crescent) loop 4 frames, plus impact 6 frames
- Shuriken spin loop 4 frames
- Ground flame pillar, 8 frames, tall (192x384)
- Void aura / rage aura loop, 8 frames
- Heal / bonfire flame loop, 8 frames, warm orange

## 6. HUD and UI (icons 128x128, transparent)
Health bar frame + fill, spirit bar frame + fill, healing gourd (full/empty), 12 skill/ability icons, pause icon, joystick base + knob, attack/jump/dash/special buttons (idle + pressed), bonfire icon, soul currency icon, chest, key, 12 item icons, ornate panel frame (9-slice friendly, 512x512), banner header ribbon.

## 7. Environment (night, 4 themes: bamboo forest, burning village, snow shrine, castle)
Per theme, seamlessly tiling horizontally, 2048x540 each, transparent where noted:
1. sky + moon (opaque)
2. far mountains (transparent top)
3. mid silhouettes (transparent)
4. props layer: temples, torii, trees (transparent)
5. foreground foliage (transparent, dark, blurry)
6. ground texture tile 512x128 + edge strip
Plus individual props (torii, lantern, banner, rocks, trees, bridge, gate, house) as separate transparent PNGs, 256-512 px tall.

## 8. Delivery to me
Zip with folders player/, enemies/<name>/, bosses/<name>/, fx/, ui/, env/<theme>/, one PNG per animation strip named `<anim>_<frames>f.png`. I handle keying, alignment, atlas packing and wiring into the engine.
