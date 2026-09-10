import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';

const context = createContext({});
runInContext(await readFile(new URL('./engine.js', import.meta.url), 'utf8'), context, { filename: 'engine.js' });
const { Raid, terrain, water, course, screenY, worldY, VALUES, PLANE_Y } = context.RiverRaidEngine;
const tick = (g, seconds, input = {}) => { for (let i = 0; i < Math.round(seconds * 120); i++) g.step(1 / 120, input); };
const playing = () => { const g = new Raid(); g.reset(); return g; };

test('world terrain moves DOWN with travel and sampling is its inverse', () => {
  for (let distance = 0; distance < 4000; distance += 13.25) {
    for (const y of [0, 80, PLANE_Y, 199]) {
      const world = worldY(y, distance);
      assert.equal(screenY(world, distance), y);
      assert.equal(screenY(world, distance + 10), y + 10);
      assert.deepEqual(terrain(worldY(y + 10, distance + 10)), terrain(world));
    }
  }
});
test('course is deterministic, mirrored, stepped with islands and bridge necks', () => {
  assert.deepEqual(course(7), course(7));
  for (let d = 0; d < 10000; d += 10) {
    const t = terrain(d); assert.equal(t.left + t.right, 320);
    assert.ok(t.right - t.left >= 112);
  }
  assert.equal(terrain(1200).left, 104);
  assert.equal(water(160, 1700, 5), false);
  assert.equal(water(108, 1700, 5), true);
  for (let s = 0; s < 8; s++) for (const t of course(s)) assert.ok(water(t.x, t.world, t.type === 'bridge' ? 0 : 12));
});
test('intro is playable, no passive score, throttle springs to cruise', () => {
  const g = playing(); tick(g, 3);
  assert.equal(g.mode, 'playing'); assert.equal(g.score, 0); assert.equal(g.speed, 64);
  tick(g, 0.3, { up: true }); assert.ok(g.speed > 64);
  tick(g, 0.4); assert.equal(g.speed, 64);
  tick(g, 0.2, { down: true }); assert.ok(g.speed < 64);
  tick(g, 0.3); assert.equal(g.speed, 64);
});
test('every target awards exact points only once; bridge needs one bullet', () => {
  for (const type of Object.keys(VALUES)) {
    const g = playing(); const target = course(0).find(t => t.type === type);
    g.distance = target.world - 80; g.x = target.x;
    g.bullets = [{ x: target.x, world: target.world - 2 }];
    // Moving enemies use their current deterministic position.
    g.bullets[0].x = g.targets().find(t => t.id === target.id).x;
    g.step(1 / 120);
    assert.equal(g.score, VALUES[type], type);
    assert.ok(g.destroyed.has(target.id));
    g.hit(target); assert.equal(g.score, VALUES[type]);
  }
});
test('fly-over refills continuously without consuming depot or awarding score', () => {
  const g = playing(); g.distance = 455; g.fuel = 20;
  tick(g, 0.2, { down: true }); const fuel = g.fuel;
  assert.ok(fuel > 20); assert.ok(g.refueling); assert.equal(g.score, 0);
  tick(g, 0.2, { down: true }); assert.ok(g.fuel > fuel);
  assert.ok(!g.destroyed.has('0:1'));
  g.hit(course(0)[1]); const before = g.fuel;
  tick(g, 0.1); assert.ok(g.fuel < before); assert.equal(g.score, 80);
});
test('fuel exhaustion costs exactly one life; explicit continue restores fuel', () => {
  const g = playing(); g.fuel = 0.001; tick(g, 1);
  assert.equal(g.mode, 'dead'); assert.equal(g.lives, 2);
  tick(g, 5); assert.equal(g.lives, 2);
  g.restart(); assert.equal(g.fuel, 100); assert.equal(g.mode, 'playing');
  g.die('test'); g.restart(); g.die('test'); assert.equal(g.mode, 'gameover');
  g.reset(); assert.equal(g.lives, 3); assert.equal(g.score, 0);
});
test('bank, island, craft and intact bridge collisions stop the simulation', () => {
  for (const [x, distance] of [[20, 0], [160, 1700], [124, 310], [160, 1200]]) {
    const g = playing(); g.x = x; g.distance = distance; tick(g, 0.1);
    assert.equal(g.mode, 'dead'); assert.equal(g.lives, 2);
  }
});
test('checkpoint requires crossing a destroyed bridge; replay cannot farm points', () => {
  const g = playing(); g.distance = 1160; g.hit(course(0)[5]);
  g.step(1 / 120); assert.equal(g.checkpoint, 0);
  tick(g, 1); assert.equal(g.checkpoint, 1222);
  g.die('test'); g.restart(); assert.equal(g.distance, 1222);
  assert.equal(g.x, 160); assert.equal(g.fuel, 100); assert.equal(g.score, 500);
  g.hit(course(0)[5]); assert.equal(g.score, 500);
  tick(g, 0.5); assert.equal(g.mode, 'playing');
});
test('pause freezes simulation, resumes explicitly, and ignores terminal states', () => {
  const g = playing(); g.pause(); const before = JSON.stringify(g);
  tick(g, 1, { fire: true, left: true }); assert.equal(JSON.stringify(g), before);
  g.pause(); tick(g, 0.1); assert.ok(g.distance > 0);
  g.die('test'); g.pause(); assert.equal(g.mode, 'dead');
});
test('identical fixed-step inputs produce identical runs', () => {
  const a = playing(), b = playing();
  for (let i = 0; i < 3000; i++) {
    const input = { fire: true, up: i % 300 < 100, down: i % 300 > 200 };
    a.step(1 / 120, input); b.step(1 / 120, input);
  }
  assert.deepEqual(a, b);
});
