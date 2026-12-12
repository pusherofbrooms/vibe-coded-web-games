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
- Minesweeper
- Missile Command
- Nightline
- Pac-Man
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

For an isometric view, import Three.js from `three` and loaders from `three/addons/...` in a game-specific entry file. `arcade-bundle` resolves the pinned package without `npm install` and includes its license. For example, after creating `my-game/scene.js`:

```sh
nix develop -c arcade-bundle my-game/scene.js --minify --outfile=my-game/scene.bundle.js
```

Load the result with `<script defer src="scene.bundle.js"></script>` in the game's HTML. Commit the bundle and local assets alongside the source. Preview over HTTP rather than `file://` when loading models or textures. No existing game requires rebundling.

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
