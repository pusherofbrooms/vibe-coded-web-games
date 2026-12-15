import test from 'node:test';
import assert from 'node:assert/strict';
import Garden from './engine.js';

const { cell, create, steer, update, position } = Garden;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);

function solo() {
  const g = create();
  g.spiders = [];
  return g;
}

for (const [index, layout] of Garden.layouts.entries()) {
  test(`garden ${index + 1} has a route to every spark and no dead ends`, () => {
    assert.equal(layout.length, Garden.height);
    for (const row of layout) assert.equal(row.length, Garden.width);
    const g = create();
    g.level = index + 1;
    Garden.loadLevel(g);
    assert.equal(g.tiles.filter(t => t === '*').length, 4);
    const seen = new Set([g.start]);
    for (const i of seen) {
      const exits = g.edges[i].filter(n => n !== -1);
      assert.ok(exits.length >= 2, `dead end at ${i}`);
      for (const next of exits) {
        assert.ok(g.edges[next].includes(i));
        seen.add(next);
      }
    }
    assert.equal(seen.size, g.remaining + 1);
    for (const s of g.spiders) assert.ok(seen.has(s.home));
  });
}

test('an early turn waits for the junction, even across uneven frames', () => {
  for (const frames of [1, 30, 144, 240]) {
    const g = solo();
    steer(g, 2);
    update(g, 1.5 / g.speed);
    steer(g, 3);
    for (let i = 0; i < frames; i++) update(g, 2.75 / g.speed / frames);
    const { x, y } = position(g.moth);
    close(x, 8);
    close(y, 13.75);
    assert.equal(g.score, 40);
  }
});

test('a mid-edge reversal preserves position without scoring twice', () => {
  const g = solo();
  steer(g, 0);
  update(g, 1.4 / g.speed);
  const old = position(g.moth);
  steer(g, 2);
  close(position(g.moth).x, old.x);
  update(g, 1.5 / g.speed);
  assert.equal(g.score, 10);
});

test('tunnels wrap, including collisions across the seam', () => {
  const g = create();
  g.moth.at = cell(0, 9);
  steer(g, 2);
  update(g, 1.05 / g.speed);
  assert.equal(g.moth.at, cell(22, 9));
  Object.assign(g.moth, { at: cell(0, 9), progress: .45 });
  Object.assign(g.spiders[0], { at: cell(22, 9), dir: 0, progress: .45, rest: 0 });
  update(g, .01);
  assert.equal(g.lives, 2);
  assert.equal(g.phase, 'caught');
});

test('flowers let you catch multiple spiders; pausing freezes the timer', () => {
  const g = create();
  g.moth.at = cell(2, 1);
  steer(g, 2);
  update(g, 1.1 / g.speed);
  assert.equal(g.score, 50);
  assert.ok(g.power > 5);
  const time = g.power;
  g.phase = 'paused';
  update(g, 10);
  assert.equal(g.power, time);
  g.phase = 'playing';
  for (const s of g.spiders.slice(0, 2)) Object.assign(s, { at: g.moth.at, rest: 0 });
  update(g, .01);
  assert.equal(g.score, 650);
  assert.equal(g.lives, 3);
  update(g, time);
  assert.equal(g.power, 0);
});

test('hits cost one life and preserve cleared paths until game over', () => {
  const g = create();
  for (let lives = 2; lives >= 0; lives--) {
    steer(g, 2);
    update(g, 1.1 / g.speed);
    Object.assign(g.spiders[0], { at: g.moth.at, rest: 0 });
    update(g, 1.2);
    assert.equal(g.lives, lives);
    assert.equal(g.phase, lives ? 'ready' : 'over');
    assert.equal(g.score, 10);
  }
});

test('the final spark awards a clear bonus and loads the next maze', () => {
  const g = solo();
  g.remaining = 1;
  steer(g, 2);
  update(g, .2);
  assert.equal(g.phase, 'clear');
  assert.equal(g.score, 510);
  update(g, 1.5);
  assert.equal(g.level, 2);
  assert.equal(g.phase, 'ready');
  assert.ok(g.remaining > 100);
  assert.equal(g.tiles[cell(0, 5)], '.');
});
