# Samurai Mode

A mobile 2.5D samurai action-adventure built with Godot 4 and GDScript.

## Project goals
- Side-scrolling 2D combat with layered, depth-rich environments.
- Katana attacks, dodge, guard, counterattacks, enemies, and boss encounters.
- Feudal Japan-inspired locations: bamboo forests, temples, villages, and castles.
- Mobile touch controls, settings, and local progress saving.
- Android APK builds through GitHub Actions.

## Development
The project targets Godot 4. Android export and release signing will be configured in CI. A persistent release keystore must be stored as GitHub Actions secrets; never commit private signing keys or passwords to this repository.

Android builds are generated as installable debug APKs through GitHub Actions.
