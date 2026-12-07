import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

const source = readFileSync(new URL('./course.js', import.meta.url), 'utf8');
const { createCourse, carve, judgeGate, nextMissStreak, MISS_LIMIT, WIDTH } = runInThisContext(
  `(() => {\n${source}\nreturn SlalomCourse;\n})()`, { filename: 'slalom/course.js' },
);

test('first gate is centered; later gates tighten without blocking the approach', () => {
  for (const random of [() => 0, () => 0.5, () => 0.999]) {
    const next = createCourse(random);
    let previous = next().gate;
    assert.equal(previous.center, WIDTH / 2);
    for (let i = 1; i < 100; i++) {
      const { gate, trees } = next();
      const spacing = gate.at - previous.at;
      assert.ok(spacing >= 216 && spacing <= 300);
      assert.ok(gate.half <= previous.half);
      // A turn at top speed can comfortably reach the next gate center from rest.
      const direction = Math.sign(gate.center - previous.center);
      let x = previous.center;
      let velocity = 0;
      const duration = spacing / 300;
      ({ x } = carve(x, velocity, direction, duration));
      assert.ok(Math.abs(x - previous.center) >= Math.abs(gate.center - previous.center));
      for (const tree of trees) {
        assert.ok(tree.x <= Math.min(previous.center - previous.half, gate.center - gate.half) - tree.radius ||
          tree.x >= Math.max(previous.center + previous.half, gate.center + gate.half) + tree.radius);
      }
      previous = gate;
    }
  }
});

test('gate uses interpolated position at the crossing, not the end of the frame', () => {
  const gate = { at: 100, center: 260, half: 55 };
  assert.equal(judgeGate(gate, 90, 110, 200, 300), 'clear');
  assert.equal(judgeGate(gate, 95, 115, 325, 245), 'clip');
  assert.equal(judgeGate(gate, 90, 100, 340, 340), 'miss');
  assert.equal(judgeGate(gate, 99, 100, 260, 260), 'clear');
  assert.equal(judgeGate(gate, 100, 101, 260, 260), null);
});

test('carving builds momentum, drifts on release, and stops at the edge', () => {
  const turn = carve(260, 0, 1, 0.1);
  assert.ok(turn.x > 260 && turn.x < 293.5);
  const release = carve(turn.x, turn.velocity, 0, 0.1);
  assert.ok(release.x > turn.x && release.velocity < turn.velocity);
  assert.deepEqual(carve(WIDTH - 16, 200, 1, 0.05), { x: WIDTH - 16, velocity: 0 });
});

test('five consecutive misses or clips end the run; a clear resets the streak', () => {
  assert.equal(MISS_LIMIT, 5);
  let count = 0;
  for (const result of ['miss', 'clip', 'miss', 'miss']) {
    const streak = nextMissStreak(count, result);
    assert.equal(streak.ended, false);
    count = streak.count;
  }
  assert.deepEqual(nextMissStreak(count, 'clear'), { count: 0, ended: false });
  assert.deepEqual(nextMissStreak(count, 'clip'), { count: 5, ended: true });
});
