import test from 'node:test';
import assert from 'node:assert/strict';
import engine from './engine.js';
const { newGame, launch, step, stages, R, W, H, PADDLE_Y } = engine;

function strike(g, brick) {
  g.balls = [{x: brick.x + 26, y: brick.y + 20 + R, vx: 0, vy: -330}];
  step(g, 1 / 120, g.x);
}

function catchPower(g, type) {
  g.drops.push({type, x: g.x, y: PADDLE_Y});
  step(g, 1 / 60, g.x);
}

test('ready ball follows a bounded paddle and edge returns preserve speed', () => {
  const g = newGame();
  step(g, 1, W * 2);
  assert.equal(g.x, W - g.width / 2);
  assert.equal(g.balls[0].x, g.x);
  launch(g);
  const b = g.balls[0];
  Object.assign(b, {x: g.x - 50, vy: -b.vy});
  step(g, 1 / 120, g.x);
  assert.ok(b.vy < 0 && b.vx < -250);
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - 330) < .01);
});

test('a seam hits one brick, armor needs two hits and paddle resets combo', () => {
  const g = newGame();
  launch(g);
  const last = g.bricks.at(-1);
  last.hp = 2;
  strike(g, last);
  assert.equal(last.hp, 1);
  assert.equal(g.score, 0);
  strike(g, {...last, x: last.x - 29});
  assert.equal(g.score, 10);
  assert.ok(g.balls[0].vy > 0);
  strike(g, g.bricks.at(-3));
  assert.equal(g.score, 30);
  g.balls[0].x = g.x;
  step(g, .9, g.x);
  assert.equal(g.combo, 0);
});

test('multiball costs a life only when the last ball falls; shield saves once', () => {
  const g = newGame();
  launch(g);
  catchPower(g, 'M');
  assert.equal(g.balls.length, 3);
  catchPower(g, 'S');
  for (const b of g.balls) Object.assign(b, {y: H - 15, vy: 330});
  step(g, .1, g.x);
  assert.equal(g.shield, false);
  assert.equal(g.balls.length, 1);
  assert.equal(g.lives, 3);
  for (let lives = 2; lives >= 0; lives--) {
    launch(g);
    Object.assign(g.balls[0], {y: H, vy: 330});
    step(g, .1, g.x);
    assert.equal(g.lives, lives);
    assert.equal(g.state, lives ? 'ready' : 'lost');
  }
});

test('wide paddle expires in play', () => {
  const g = newGame();
  launch(g);
  catchPower(g, 'W');
  assert.ok(g.width > 110);
  g.wide = .01;
  step(g, .02, g.x);
  assert.equal(g.width, 110);
});

test('arcade has distinct stages and ends; classic keeps going without drops', () => {
  for (const mode of ['arcade', 'classic']) {
    const g = newGame(mode);
    const layouts = new Set();
    for (let i = 0; i < stages.length; i++) {
      layouts.add(JSON.stringify(g.bricks.map(b => [b.x, b.y])));
      assert.equal(g.bricks.some(b => b.drop), !g.classic);
      launch(g);
      g.bricks = [g.bricks.at(-1)];
      g.bricks[0].hp = 1;
      strike(g, g.bricks[0]);
    }
    assert.equal(layouts.size, g.classic ? 1 : stages.length);
    assert.equal(g.state, g.classic ? 'ready' : 'won');
  }
});
