# River Raid

Vanilla classic scripts, no dependencies or copied sprite assets. Open the project's `index.html` directly in your browser (`file://`) and choose River Raid, or open `river-raid/index.html` directly. No server is required. Optionally, run `python3 -m http.server 8000` from the project root and visit `http://localhost:8000/river-raid/`.

## Play

- Start / Continue or Space launches a flight. Left/Right or A/D steer a fixed-height yellow aircraft.
- Up/W accelerates; Down/S brakes. Release throttle to return to cruise. Hold Space to shoot.
- Fly over red FUEL depots to refill continuously; braking increases contact time. Shooting a depot removes it for 80 points.
- Tanker: 30; helicopter: 60; jet: 100; bridge: 500 (one shot). Distance never awards score.
- Destroy **and cross** a bridge to establish a checkpoint. A collision or empty fuel costs one of three lives and waits for Continue. Continue restores fuel at the latest checkpoint. Score and destroyed targets persist, preventing checkpoint score farming. Restart starts a completely new mission.
- P / Pause toggles pause. Blur or hiding the page pauses automatically and releases held inputs. Resume is explicit.
- On-screen buttons support simultaneous captured pointers. Optional square-wave sound is off initially; Sound toggles it on supported browsers.

## Implementation

`engine.js` exposes the `RiverRaidEngine` namespace through an IIFE and owns the deterministic distance-based course and explicit ready / playing / paused / dead / gameover states. The browser adapter `river-raid.js` is a classic IIFE consuming that namespace and owns input, rendering, HUD, and optional audio. HTML loads the engine before the adapter. Simulation runs at 120 fixed steps per second, with bounded frame catch-up.

World distance grows upstream: `screenY = 170 + distance - worldY`. Rendering and collision sampling share inverse transforms, so terrain, islands, depots, and bridges scroll together down the screen. Banks are mirrored and stepped; alternating sections contain central islands. Bridge necks mark 1,200-unit sections. Aircraft remain at screen y=170; cruise is 64 units/sec, throttle range 36–104. Intro has a broad safe approach. Enemy horizontal movement is a deterministic function of distance.

The 320×240 logical frame includes a gray lower HUD and flat-color original pixel silhouettes; CSS scales it at 4:3 within the existing neon shell.

## Regression tests

From the project root, using a recent Node.js with built-in test runner:

```sh
node --test river-raid/*.test.mjs
node --check river-raid/engine.js
node --check river-raid/river-raid.js
```

Tests exercise coordinate inversion and scroll direction; deterministic mirrored terrain and target placement; throttle/cruise; no passive score; exact one-hit awards; continuous refueling versus depot destruction; bank/island/enemy/bridge impacts; fuel exhaustion and game over; crossed-bridge checkpoint restoration and anti-farming; pause freeze; deterministic replay. Node tests load the actual engine in a VM. A minimal browser contract harness executes the unchanged classic scripts in HTML order and checks event wiring, repeat-safe pause/start, blur/visibility, pointer capture cleanup, Continue, unavailable audio, menu destination, and rendering calls. It is not a real browser or screenshot test.

Manual browser checklist (still required):

- Open the root `index.html` via `file://`, launch from the main menu, and return using Back to Menu. Also open `river-raid/index.html` directly; verify Start, steering, firing, and pause work without module/CORS errors. Repeat over HTTP; verify narrow/mobile layouts and crisp 4:3 rendering.
- Fly both island channels, shoot and cross a bridge, crash, then Continue at the checkpoint.
- Brake over a depot without firing, then compare with destroying one.
- Hold multiple touch controls, slide outside a button, release/cancel; switch tabs while holding keys or touches and explicitly resume.
- Toggle sound on/off, verify effects and keyboard focus on buttons; check fuel/score/lives agree between shell and lower HUD.
