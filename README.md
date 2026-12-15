# Games & Puzzles

A browser-based collection of simple games and puzzles with a dark, neon arcade-inspired theme.

## Included Games
- Asteroids
- Breakout
- Conway's Game of Life
- Defender
- Frogger
- Hamurabi
- Joust
- Klondike Solitaire
- Lantern Moth
- Minesweeper
- Missile Command
- Nightline
- Retro Racer
- River Raid
- Simon Says
- Slalom
- Snake
- Space Invaders
- Tetris

## Run Locally
Open `index.html` in your browser (or serve the folder with a simple static server).

## Optional isometric development tools
The pinned Nix flake supports x86-64 and ARM64 Linux. No tooling is required to play or deploy the collection.

```sh
nix develop -c arcade-serve  # http://127.0.0.1:8080 (override PORT if needed)
nix develop                 # Node.js, esbuild, Chromium, ImageMagick, and helpers
nix develop .#art           # also Blender, Tiled, gltfpack, KTX tools, FFmpeg
nix flake check             # bundle and run a Three.js camera and glTF loader smoke test
```

Frogger starts in keyboard-aligned **3D** on WebGL 2 devices. Up/W hops straight toward the flowers (↑). Switch to **Iso** for the diagonal view (↗) or **Classic** for the flat board without restarting. Touch arrows follow the board orientation.

Frogger's models are generated in JavaScript. To rebuild after editing the renderer, use the command below. `arcade-bundle` resolves `three` and `three/addons/...` without `npm install` and includes the license.

```sh
nix develop -c arcade-bundle frogger/isometric.js --minify --outfile=frogger/isometric.bundle.js
```

Commit the generated bundle alongside the source. For future games loading external model or texture files, preview over HTTP rather than `file://`.

## Nightline
Clear 200 levels across ten chapters. Progress and boarding speed are stored in this browser. Use Export/Import progress on the Nightline home screen to back up a save or move it to another device.

- [Practice mode](nightline/index.html?practice=1) unlocks all levels for testing without reading or changing your campaign save.
- `node nightline/campaign.cjs --check` checks the layouts and replays a solution for every level. Running without `--check` regenerates `nightline/seeds.js` and can change the puzzles. Neither command is needed to play.

## Hosting Suggestions
Any static hosting works because this is plain HTML/CSS/JS.

- **GitHub Pages**: push the repo and enable Pages for the `main` branch.
- **Netlify**: drag-and-drop the project folder or connect a Git repo.
- **Vercel**: import the Git repo and deploy as a static site.
- **Cloudflare Pages**: connect the repo and deploy with no build step.

## Credits
This project was vibecoded with Opencode and GPT-5.2-codex.
