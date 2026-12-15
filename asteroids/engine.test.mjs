import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Load the same classic scripts as index.html, without a browser or canvas.
const source = ['collision', 'bullet', 'asteroid', 'ship', 'game']
  .map(name => readFileSync(new URL(`js/${name}.js`, import.meta.url), 'utf8')).join('\n');
const { Flight, Asteroid, Field } = runInNewContext(`${source}\n({ Flight, Asteroid, Field })`);
const idle = {left: false, right: false, thrust: false, fire: false};

function crash(g) {
  g.ship.shield = 0;
  g.rocks = [new Asteroid(g.ship.x, g.ship.y, 40)];
  g.update(.005, idle);
}

test('inertia and wrapping preserve speed and detect hits across seams', () => {
  const g = new Flight('classic');
  g.ship.x = 799;
  g.update(.1, {...idle, thrust: true});
  assert.ok(g.ship.x < 1);
  g.update(.1, idle);
  assert.ok(Math.abs(g.ship.velocityX - 20) < .001);
  assert.ok(Field.touches(g.ship, new Asteroid(795, 300, 15)));
});

test('a shot splits a rock, scores once and disappears', () => {
  const g = new Flight('classic');
  g.rocks = [new Asteroid(460, 300, 40)];
  g.update(.06, {...idle, fire: true});
  assert.equal(g.score, 20);
  assert.equal(g.bullets.length, 0);
  assert.equal(g.rocks.length, 2);
  assert.ok(g.rocks.every(r => r.radius === 25));
  while (g.rocks.length) g.breakRock(0);
  assert.equal(g.score, 520);
  g.update(.01, idle);
  assert.equal(g.wave, 2);
  assert.equal(g.rocks.length, 7);
});

test('respawn protection prevents repeated hits and the third crash ends Classic', () => {
  const g = new Flight('classic');
  crash(g);
  assert.equal(g.ship.shield, 3);
  g.update(.1, idle);
  assert.equal(g.lives, 2);
  crash(g);
  crash(g);
  assert.equal(g.over, true);
});

test('Survival awards both pickups on contact, not on break, and caps the chain', () => {
  const g = new Flight('survival');
  assert.ok(g.rocks.some(r => r.kind === 'rush'));
  for (const type of ['spread', 'shield']) {
    g.breakRock(g.rocks.findIndex(r => r.reward === type));
    assert.equal(g.ship[type] < 8, true);
    Object.assign(g.pickups[0], {x: g.ship.x, y: g.ship.y});
    g.update(.005, idle);
    assert.equal(g.ship[type], 8);
  }
  assert.equal(g.score, 60);
  g.update(.01, {...idle, fire: true});
  assert.equal(g.bullets.length, 3);
  for (let i = 0; i < 5; i++) g.breakRock(0);
  assert.equal(g.combo, 5);
  g.chainTime = g.ship.spread = .01;
  g.update(.02, idle);
  assert.equal(g.combo, 0);
  assert.equal(g.ship.spread, 0);
});

test('Time Attack resets combos on crashes and ends on time, not lives', () => {
  const g = new Flight('time');
  g.breakRock(0);
  for (let i = 0; i < 4; i++) crash(g);
  assert.equal(g.combo, 0);
  assert.equal(g.over, false);
  assert.ok(Math.abs(g.time - 89.98) < .001);
  g.update(89.99, idle);
  assert.equal(g.over, true);
  assert.equal(g.time, 0);
});
