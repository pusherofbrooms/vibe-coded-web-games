# Asteroids development guide

Use the project root guidance. Open `asteroids/index.html` directly and via `nix develop -c arcade-serve` from the repository root. Keep the scripts classic and dependency-ordered for `file://` compatibility.

## Files

- `index.html`, `asteroids.css`, `../shell.css`: responsive game shell and single stats bar.
- `js/collision.js`: `Field` geometry, motion and wraparound distance.
- `js/bullet.js`, `js/asteroid.js`, `js/ship.js`: entities, motion, splitting and local-space drawing.
- `js/game.js`: `Flight` simulation, modes, scoring, collisions and timers. No DOM access.
- `js/effects.js`, `js/ui.js`: cached sky, particles, seam copies, stats and overlays.
- `js/input.js`: keyboard and independent captured pointers. Preserve simultaneous turn, thrust and fire.
- `js/main.js`: game states, animation loop, sound and optional best-score storage.

Run `nix develop -c node --test asteroids/engine.test.mjs` from the repository root. Check mode selection, launch, pause/resume, restart, held controls, and Menu in the browser. See `SPEC.md` for rules.
