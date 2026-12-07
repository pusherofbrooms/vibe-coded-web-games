// A classic script so the game also works when opened directly from disk.
const SlalomCourse = (() => {
const WIDTH = 520;
const SKIER_Y = 204;
const SKIER_RADIUS = 11;
const POLE_RADIUS = 4;
const MISS_LIMIT = 5;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const turns = [1, -1, 1, 1, -1, -1, 1, -1];

function createCourse(random = Math.random) {
  let previous = { at: 285, center: WIDTH / 2, half: 66 };
  let index = 0;
  return function nextSection() {
    const difficulty = Math.min(1, index / 24);
    const direction = turns[(index - 1 + turns.length) % turns.length];
    const gate = {
      index,
      at: index === 0 ? previous.at : previous.at + 300 - difficulty * 84,
      center: index === 0 ? previous.center : clamp(
        previous.center + direction * (76 + 64 * difficulty + random() * 28), 106, WIDTH - 106,
      ),
      half: 66 - difficulty * 19,
      color: index % 2 ? '#1676dc' : '#d92e55',
    };
    const trees = [];
    // Protect the whole approach between gates, plus room to recover beyond the poles.
    const left = Math.min(previous.center - previous.half, gate.center - gate.half) - 42;
    const right = Math.max(previous.center + previous.half, gate.center + gate.half) + 42;
    for (const [min, max] of [[22, left], [right, WIDTH - 22]]) {
      if (max - min < 8) continue;
      trees.push({
        x: min + random() * (max - min),
        at: index === 0 ? 220 : previous.at + (gate.at - previous.at) * (0.36 + random() * 0.40),
        radius: 12 + random() * 5,
      });
    }
    previous = gate;
    index += 1;
    return { gate, trees };
  };
}

function carve(x, velocity, direction, dt) {
  const target = direction * 335;
  const rate = direction ? 9 : 6;
  const blend = 1 - Math.exp(-rate * dt);
  const nextVelocity = velocity + (target - velocity) * blend;
  const nextX = x + target * dt + (velocity - target) * blend / rate;
  const boundedX = clamp(nextX, 16, WIDTH - 16);
  return { x: boundedX, velocity: boundedX === nextX ? nextVelocity : 0 };
}

function judgeGate(gate, from, to, fromX, toX) {
  if (from >= gate.at || to < gate.at) return null;
  const x = fromX + (toX - fromX) * (gate.at - from) / (to - from);
  const offset = Math.abs(x - gate.center);
  const clearance = SKIER_RADIUS + POLE_RADIUS;
  if (Math.abs(offset - gate.half) <= clearance) return 'clip';
  return offset < gate.half ? 'clear' : 'miss';
}

function nextMissStreak(streak, result) {
  const count = result === 'clear' ? 0 : streak + 1;
  return { count, ended: count >= MISS_LIMIT };
}

return { WIDTH, SKIER_Y, MISS_LIMIT, createCourse, carve, judgeGate, nextMissStreak };
})();
