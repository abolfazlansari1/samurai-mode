# Samurai Shadow — Main Character Art Pack

This archive contains the generated main-character artwork, transparent RGBA source atlases, region crops, alpha-isolated candidate sprites, and a machine-readable manifest.

## Folder guide
- `source_atlases/`: original generated RGBA atlases. Keep these unchanged.
- `character_candidates/`: alpha-isolated character-region candidates.
- `portraits_and_parts/`: face/portrait and character/equipment reference crops.
- `effects/`: slash, smoke, energy and combat-effect regions plus isolated candidates.
- `environment_and_props/`: scenery and prop reference crops/candidates.
- `ui/`: HUD/control reference crops and candidates.
- `metadata/assets.json`: image dimensions, crop coordinates, candidate files and integration notes.
- `claude_handoff/`: a ready-to-send implementation brief for Claude.

## Important production note
The generated atlases have transparency and have been split into useful regions and alpha-connected candidates. However, the artwork generator does not guarantee exact animation timing, perfectly uniform frame cells, consistent joint pivots, or a complete layered rig. Some nearby objects may be connected into one candidate crop. Therefore, the candidates are a curated starting library, not a fully validated animation runtime.

Claude must inspect the images, curate the real animation frames, normalize their pivots/baselines, and create explicit animation metadata. It must not play all candidate files in alphabetical order or assume they form a continuous sequence.

## Required animation states
Idle, walk, run, jump_start, jump_loop, fall, land, dash, attack_1, attack_2, heavy_attack, special_attack, block, parry, hurt, death.

## Combat compatibility
Existing gameplay code uses pose phases for attack wind-up, active and recovery timing. Preserve those events and hitboxes exactly. Do not change physics, AI, balance, controls, room graph, save format, Capacitor configuration, signing, or GitHub Actions.
