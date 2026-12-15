import test from 'node:test';
import assert from 'node:assert/strict';
import SnakeGame from './engine.js';
const { create, turn, step, advanceTime, size: n } = SnakeGame;

test('the first swipe can start the run in any direction', () => {
  for (const direction of [1, -1, n, -n]) {
    const game = create('classic', direction);
    const head = game.body[0];
    step(game);
    assert.equal(game.body[0], head + direction);
  }
});

test('buffers two corners and rejects reversals against the queued heading', () => {
  const game = create('classic');
  game.food = 0;
  const start = game.body[0];
  for (const d of [-1, -n, n, -1, n]) turn(game, d);
  assert.deepEqual(game.turns, [-n, -1]);
  step(game);
  step(game);
  assert.equal(game.body[0], start - n - 1);
});

test('a vacating tail is safe but the rest of the body is solid', () => {
  const game = create('classic');
  game.food = 0;
  game.body = [20, 38, 39, 21];
  step(game);
  assert.deepEqual(game.body, [21, 20, 38, 39]);
  game.body = [20, 38, 39, 21, 22];
  step(game);
  assert.equal(game.result, 'Game over');
});

test('only wraparound crosses all four edges', () => {
  for (const [head, direction, destination] of [[0, -1, n - 1], [n - 1, 1, 0], [0, -n, n*n - n], [n*n - n, n, 0]]) {
    for (const mode of ['classic', 'challenge', 'wrap']) {
      const game = create(mode);
      game.body = [head];
      game.direction = direction;
      step(game);
      if (mode === 'wrap') assert.equal(game.body[0], destination);
      else assert.equal(game.result, 'Game over');
    }
  }
});

function eat(game) {
  game.bonus = null;
  game.food = game.body[0] + 1;
  step(game);
  assert.ok(!game.body.includes(game.food));
  assert.ok(!game.blocks.has(game.food));
}

test('five fruit grow the snake and increase speed', () => {
  const game = create('classic');
  for (let i = 0; i < 5; i++) eat(game);
  assert.equal(game.body.length, 8);
  assert.equal(game.score, 50);
  assert.equal(game.speed, 7);
  assert.equal(game.bonus, null);
});

test('challenge gold is temporary, optional and worth 50', () => {
  const game = create('challenge');
  for (let i = 0; i < 3; i++) eat(game);
  advanceTime(game, 4999);
  assert.notEqual(game.bonus, null);
  assert.notEqual(game.food, game.bonus);
  assert.ok(!game.blocks.has(game.bonus));
  const expired = structuredClone(game);
  advanceTime(expired, 1);
  assert.equal(expired.bonus, null);
  game.food = 0;
  game.bonus = game.body[0] + 1;
  step(game);
  assert.equal(game.food, 0);
  assert.equal(game.score, 80);
  assert.equal(game.bonus, null);
});

test('challenge adds solid obstacles after four fruit', () => {
  const game = create('challenge');
  const initial = game.blocks.size;
  for (let i = 0; i < 4; i++) eat(game);
  assert.ok(game.blocks.size > initial);
  game.body = [[...game.blocks][0] - 1];
  step(game);
  assert.equal(game.result, 'Game over');
});

test('filling the last free cell wins and stops movement', () => {
  const game = create('classic');
  game.body = Array.from({length: n*n - 1}, (_, i) => i + 1);
  game.direction = -1;
  game.food = 0;
  step(game);
  step(game);
  assert.equal(game.result, 'Board cleared');
  assert.equal(game.food, null);
  assert.equal(game.score, 10);
});
