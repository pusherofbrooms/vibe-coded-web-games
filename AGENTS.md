# Agent Guidance

## Project Overview
- A browser-based collection of simple games and puzzles.
- Provide a clear menu to launch games and a consistent way to return to the menu.
- Aim for accessible controls and responsive layouts.

## Development Principles
- Keep the project framework-light (vanilla HTML/CSS/JS unless we decide otherwise).
- All games must work both through a static HTTP server and when opening `index.html` directly via `file://`. Avoid runtime ES module imports, `fetch()` for local assets, and other features requiring HTTP. Verify both access methods after changes.
- Prefer modular game implementations with shared UI utilities.
- Keep UI states explicit (menu vs. game) to simplify navigation.
- Give each game its own subdirectory under the project root.
- Separate HTML, CSS, and JS files where practical.
- Add a short description for each game in this file.
- Do not ask follow-up questions after completing a task unless explicitly requested.

## Isometric Rendering & Tooling
- Keep deployment static. Nix is for development only; players and hosts must not need Nix, npm, a build step, or a CDN.
- On Linux use `nix develop` for the web tools or `nix develop .#art` for the same tools plus Blender, Tiled, gltfpack, KTX tools, and FFmpeg. See README.md for commands. Do not update `flake.lock` incidentally.
- Three.js is optional for 3D views. Keep simulation rules independent of rendering; use an orthographic camera for isometric projection and verify picking at different screen sizes.
- Import `three` and `three/addons/...` in the game’s source entry. Bundle with `nix develop -c arcade-bundle <entry.js> --minify --outfile=<game.bundle.js>`. Commit the source, generated bundle, and runtime assets together. Use relative URLs, including for any decoder or worker files.
- Preview via `nix develop -c arcade-serve` (localhost:8080). Check keyboard, touch, and menu navigation. Mute automated browser sessions and close them after testing.
- Run `nix flake check` after tooling changes. This checks bundling, not GPU rendering.

## UI Style
- Keep the UI in a dark mode arcade theme.
- Load `../shell.css` after each game’s styles for muted slate panels, mint primary actions, clear focus states, and a top-left Menu control. Keep brighter arcade effects inside the playfield.
- Maintain generous spacing for readability and accessibility.

## Menu Ordering
- Keep the main menu list in alphabetical order by game title. Use direct links in `index.html` with an icon, a short description, and `data-category` for filtering.

## Game Descriptions
- Asteroids: Pilot a drifting ship through Classic waves, collect upgrades in Survival, or chase combos in a 90-second Time Attack. Run `nix develop -c node --test asteroids/engine.test.mjs` for rule checks.
- Conway's Game of Life: A simulation sandbox with step/run controls, randomize (about 1/3 filled), speed slider, and classic presets (glider, pulsar, lightweight ship).
- Defender: Patrol a wraparound frontier with thrust controls, shoot down landers, and rescue falling civilians.
- Frogger: Dodge traffic and ride logs and turtles to five homes. Keyboard-aligned 3D, diagonal Iso, and Classic Canvas views share one simulation. Edit `frogger/isometric.js` and rebuild `frogger/isometric.bundle.js` as documented in README.md. When changing Frogger’s CSS, game script, or bundle, refresh its `?v=` tag in `frogger/index.html` with the first eight characters of its SHA-256 hash to avoid stale browser caches.
- Hamurabi: Rule ancient Sumeria for ten years, balancing grain, land, and population through yearly reports and decisions.
- Joust: Ride a flying mount through a wraparound arena, defeat enemy riders by striking from above, and manage egg/hatchling threats over escalating waves.
- Lantern Moth: Guide a moth through moonlit hedge mazes, collecting sparks and picking flowers to chase spiders. `pacman/index.html` redirects old bookmarks. Test with `nix develop -c node --test lantern-moth/engine.test.mjs`.
- Minesweeper: A classic grid with beginner/intermediate/expert sizes, first-click safety, flagging, timer, and a reset face.
- Missile Command: Defend six cities from incoming waves, intercepting missiles with expanding blasts aimed by mouse or touch, with Space-to-start and P-to-pause controls.
- Nightline: Match looping riders to buses across 200 puzzles in ten chapters, with variable bays, mixed fleets, barriers, mystery routes, tunnels, and local progress backups.
- Retro Racer: Chase an endless pseudo-3D highway run inspired by arcade road racers, weaving through traffic, managing speed, and surviving three crashes.
- River Raid: Atari 2600-inspired pixel flight with throttle control, stepped riverbanks and islands, fly-over refueling, destructible targets, and bridge restart checkpoints.
- Tetris: Classic, 40-line Sprint and 90-second Rush with hold, ghost landing, combo scoring, touch controls and per-mode records. Run `node --test tetris/engine.test.mjs` for rule checks.
- Snake: Steer with keys, swipes, or the direction pad through Classic, Wraparound, and Challenge runs with per-mode records, growing walls, and timed gold fruit. Run `nix develop -c node --test snake/engine.test.mjs` for rule checks.
- Breakout: Clear six Arcade stages with combos, armored bricks and falling power-ups, or play endless Classic walls. Supports keyboard, drag, touch buttons and per-mode records. Run `nix develop -c node --test breakout/engine.test.mjs` for rule checks.
- Space Invaders: Defend the polar base in Patrol or spend reactor charge on Boost and Pulse against Aurora’s carrier waves. Run `node --test space-invaders/aurora.test.mjs` for reactor and wave checks.
- Simon Says: Repeat the growing color-and-tone sequence using pads or keyboard cues.
- Slalom: Carve a downhill line through progressively tighter gate combinations, managing steering momentum and trying to avoid five consecutive gate misses.
- Klondike Solitaire: Classic draw-three Klondike with drag, double-click to foundations, and undo support.

## Testing & Validation
- If tests are added later, follow existing patterns.
- Manually verify the menu and return flow after changes.

## Presentation Maintenance
- Keep `project-virtues-deck.html` in sync with the project whenever games are added or notable project capabilities change.
