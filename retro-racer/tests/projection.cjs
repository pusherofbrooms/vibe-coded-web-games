// Deterministic checks without a browser or dependencies: node retro-racer/tests/projection.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const ctx = new Proxy({}, { get: (_, key) => key === 'createLinearGradient'
  ? () => ({ addColorStop: noop }) : noop, set: () => true });
const elements = new Map();
const document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, { width: 640, height: 440, getContext: () => ctx, addEventListener: noop });
    return elements.get(id);
  },
  querySelectorAll: () => [],
};
const sandbox = vm.createContext({ document, window: { addEventListener: noop, requestAnimationFrame: noop }, assert, console });
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '../retro-racer.js'), 'utf8'), sandbox);
vm.runInContext(`
startGame();
buildRoad();
const near = projectDepth(320), far = projectDepth(640);
assert.equal(near.width / far.width, 2);
assert.equal((near.y - horizonY) / (far.y - horizonY), 2);
assert.equal(near.center, 320);
assert.equal(far.center, 320);
for (const position of [0, 7000, 9500, 21000, 23500, 49000]) {
  road.position = position;
  buildRoad();
  let previousY = Infinity;
  for (let z = nearZ; z <= farZ; z += 40) {
    const p = projectDepth(z);
    assert.ok(Number.isFinite(p.center));
    assert.ok(p.y < previousY);
    previousY = p.y;
  }
}
road.position = 9500; buildRoad();
assert.ok(projectDepth(3000).center > 420, 'right bend clearly visible');
assert.equal(projectDepth(playerZ).center, 320, 'bend does not slide foreground');
road.position = 23500; buildRoad();
assert.ok(projectDepth(3000).center < 220, 'left bend clearly visible');
player.x = 0.6; buildRoad();
assert.equal(screenPoint(player.x, playerZ).x, 320, 'camera follows driver');
assert.ok(projectDepth(playerZ).center < 320, 'road moves opposite steering');
player.x = 0; player.speed = 318; road.curve = 1; updatePlayer(0.01);
assert.ok(player.x < 0, 'right curve pushes outward left');
const fastDrift = Math.abs(player.x);
player.x = 0; player.speed = 100; updatePlayer(0.01);
assert.ok(Math.abs(player.x) < fastDrift / 5, 'braking reduces outward force');
player.x = 0; player.speed = 0; updatePlayer(1);
assert.equal(player.x, 0);
const oldPosition = road.position; updateRoad(1); assert.equal(road.position, oldPosition);
trafficCars.length = 0; spawnTimer = 10000;
player.speed = 100; trafficCars.push({ lane: 0, speed: 150, z: 2000 });
updateTraffic(0.1); assert.equal(trafficCars[0].z, 2045, 'faster traffic recedes');
trafficCars.length = 0; player.speed = 318; player.x = 0; player.invulnerableTimer = 0;
trafficCars.push({ lane: 0, speed: 90, z: 330 });
const oldLives = player.lives; updateTraffic(0.048);
assert.equal(player.lives, oldLives - 1, 'swept collision before near-plane removal');
startGame(); togglePause(); const pos = road.position; step(48);
assert.equal(road.position, pos); assert.ok(paused);
startGame(); assert.equal(player.lives, 3); assert.equal(road.position, 0);
assert.equal(trafficCars.length, 0); drawFrame();
console.log('Projection, bend direction, handling, traffic, collision, pause/reset checks passed.');
`, sandbox);
