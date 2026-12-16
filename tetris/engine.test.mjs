import test from 'node:test';
import assert from 'node:assert/strict';
import './engine.js';

test('seven-bag, three previews, hold once per placement and swap without drawing', () => {
  const g = new FallingBlocks('classic',true);
  const first = g.piece.type;
  assert.equal(new Set([first,...g.queue]).size,7);
  const next = g.queue[0];
  g.act('hold');
  g.act('hold');
  assert.equal(g.held,first);
  assert.equal(g.piece.type,next);
  g.act('drop');
  const queue = [...g.queue];
  g.act('hold');
  assert.equal(g.piece.type,first);
  assert.deepEqual(g.queue,queue);
  assert.ok(queue.length >= 3);
});

test('inverse rotations and wall kicks stay legal', () => {
  const g = new FallingBlocks();
  g.spawn('I');
  const original = g.piece.shape;
  g.act('ccw');
  while (g.act('right')) {}
  g.act('cw');
  assert.deepEqual(g.piece.shape,original);
  assert.equal(g.blocked(),false);
});

test('ghost landing matches hard drop and lock delay is 500ms', () => {
  const g = new FallingBlocks();
  const n = g.distance();
  g.act('drop');
  assert.equal(g.score,2*n);
  assert.equal(g.effect.piece.row,n);
  const piece = g.piece;
  g.tick(g.distance()*800+499);
  assert.equal(g.piece,piece);
  g.tick(1);
  assert.notEqual(g.piece,piece);
});

function clearPair(g) {
  g.spawn('O');
  for (const row of g.board.slice(-2)) row.fill('blue').fill(null,4,6);
  g.act('drop');
}

test('consecutive doubles earn a combo, level up and reset on a miss', () => {
  const g = new FallingBlocks();
  g.lines = 6;
  clearPair(g);
  clearPair(g);
  assert.equal(g.effect.points,350);
  assert.equal(g.combo,2);
  assert.equal(g.level,2);
  assert.ok(g.effect.levelUp);
  assert.ok(g.board.flat().every(v => !v));
  g.act('drop');
  assert.equal(g.combo,0);
});

test('Sprint stops when crossing 40, Rush stops at exactly 90 seconds', () => {
  const sprint = new FallingBlocks('sprint');
  sprint.lines = 39;
  sprint.tick(1234);
  clearPair(sprint);
  sprint.tick(1000);
  assert.equal(sprint.result,'Sprint complete');
  assert.equal(sprint.elapsed,1234);
  const rush = new FallingBlocks('rush');
  rush.elapsed = 89995;
  rush.tick(16);
  rush.act('drop');
  assert.equal(rush.elapsed,90000);
  assert.equal(rush.result,'Time up');
  assert.equal(rush.score,0);
});

test('hold is unavailable without assist', () => {
  const g = new FallingBlocks();
  const piece = g.piece;
  g.act('hold');
  assert.equal(g.held,null);
  assert.equal(g.piece,piece);
});

test('blocked spawn ends the run', () => {
  const g = new FallingBlocks('classic',true);
  g.board[0].fill('blue');
  g.act('hold');
  assert.equal(g.result,'Game over');
});
