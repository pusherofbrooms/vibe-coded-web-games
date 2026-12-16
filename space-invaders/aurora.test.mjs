import test from 'node:test';
import assert from 'node:assert/strict';
import Aurora from './aurora.js';

test('waves alternate formations and bring a carrier every third wave', () => {
  const reactor = new Aurora();
  const counts = [];
  for (let wave = 1; wave <= 6; wave++) {
    reactor.begin(wave);
    assert.equal(Boolean(reactor.boss), wave % 3 === 0);
    let count = 0;
    for (let row=0; row<5; row++) {
      for (let col=0; col<11; col++) count += Number(reactor.pattern(wave,row,col));
    }
    counts.push(count);
  }
  assert.deepEqual(counts.slice(0,3),counts.slice(3));
  assert.equal(new Set(counts).size,3);
  assert.ok(Math.min(...counts) > 0);
});

test('pulse removes shots, restores one layer and consumes a full charge', () => {
  const reactor = new Aurora();
  const blocks = [0,1,2].map(health => ({health}));
  const shots = [{},{}];
  reactor.collect(7);
  assert.equal(reactor.spend('pulse',blocks,shots),false);
  assert.equal(shots.length,2);
  reactor.collect(4);
  assert.equal(reactor.charge,8);
  assert.ok(reactor.spend('pulse',blocks,shots));
  assert.deepEqual(shots,[]);
  assert.deepEqual(blocks.map(b => b.health),[1,2,2]);
  assert.equal(reactor.charge,0);
});

test('boost lasts five seconds and cannot be stacked', () => {
  const reactor = new Aurora();
  reactor.collect(8);
  assert.ok(reactor.spend('boost'));
  reactor.collect(8);
  reactor.tick(4.9);
  assert.equal(reactor.spend('boost'),false);
  reactor.tick(.1);
  assert.equal(reactor.boost,0);
  assert.equal(reactor.charge,8);
});

test('carrier emits three spaced shots, then accelerates below half health', () => {
  const reactor = new Aurora();
  reactor.begin(3);
  const shots = [];
  const volley = () => reactor.tick(reactor.boss.timer, source => shots.push(source.x));
  volley();
  assert.equal(new Set(shots).size,3);
  const normal = reactor.boss.timer;
  reactor.boss.hp = 1;
  volley();
  assert.ok(reactor.boss.timer < normal);
  assert.equal(shots.length,6);
});
