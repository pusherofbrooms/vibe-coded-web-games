'use strict';

const W = 660, H = 520, R = 7, PADDLE_Y = 478;
const stages = ['Skyline', 'Double helix', 'Prism', 'Crossfire', 'Fortress', 'Supernova'];
const patterns = [
  (x, y) => y >= [3, 1, 2, 0, 2, 1][x] && y <= 6,
  (x, y) => Math.abs(x - Math.abs(y - 4)) <= 1,
  (x, y) => x + Math.abs(y - 4) <= 5 && x + Math.abs(y - 4) >= 2,
  (x, y) => x === 0 || y === 4 || x === Math.abs(y - 4) + 1,
  (x, y) => x === 5 || y === 1 || y === 7 || (y === 0 && x % 2) || (x <= 2 && y >= 3 && y <= 5),
  (x, y) => x + Math.abs(y - 4) <= 3 || x === Math.abs(y - 4) || (x >= 4 && Math.abs(y - 4) <= 1),
];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function wall(game) {
  const bricks = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 11; col++) {
      const distance = Math.abs(col - 5);
      if (game.classic ? row >= 5 : !patterns[game.level - 1](distance, row)) continue;
      const armored = !game.classic && game.level > 1 && (distance + row) % 4 === 0;
      bricks.push({x: 14 + col * 58, y: 32 + row * 26, row, hp: armored ? 2 : 1});
    }
  }
  if (!game.classic) {
    ['W', 'S', 'M', 'W', 'S', 'M'].forEach((type, i) => {
      bricks[Math.floor((i + 0.5) * bricks.length / 6)].drop = type;
    });
  }
  game.bricks = bricks;
}

function serve(g) {
  g.state = 'ready';
  g.x = W / 2;
  g.width = 110;
  g.balls = [{x: g.x, y: PADDLE_Y - R - 1, vx: 0, vy: 0}];
  g.drops = [];
  g.combo = g.wide = 0;
  g.shield = false;
}

function newGame(mode = 'arcade') {
  const g = {classic: mode === 'classic', score: 0, level: 1, lives: 3};
  wall(g);
  serve(g);
  return g;
}

function launch(g) {
  if (g.state !== 'ready') return;
  g.state = 'playing';
  const speed = Math.min(510, 330 + 27 * (g.level - 1));
  g.balls[0].vx = speed * (g.x > W / 2 ? -0.48 : 0.48);
  g.balls[0].vy = -speed * Math.sqrt(1 - 0.48 ** 2);
}

function hitBrick(g, b, emit) {
  for (const brick of g.bricks) {
    if (!brick.hp) continue;
    const dx = b.x - (brick.x + 26), dy = b.y - (brick.y + 10);
    const px = 26 + R - Math.abs(dx), py = 10 + R - Math.abs(dy);
    if (px <= 0 || py <= 0) continue;
    // Only reflect into free space, once per substep even across a seam.
    if (px < py && dx * b.vx < 0) {
      b.x += Math.sign(dx) * px;
      b.vx *= -1;
    } else if (dy * b.vy < 0) {
      b.y += Math.sign(dy) * py;
      b.vy *= -1;
    } else continue;
    brick.hp--;
    if (!brick.hp) {
      g.combo = g.classic ? 1 : Math.min(5, g.combo + 1);
      g.score += 10 * g.combo;
      if (brick.drop) g.drops.push({x: brick.x + 26, y: brick.y + 10, type: brick.drop});
    }
    emit('brick', brick);
    break;
  }
}

function moveBall(g, b, dt, emit) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < R || b.x > W - R) {
    b.x = clamp(b.x, R, W - R);
    b.vx *= -1;
  }
  if (b.y < R) {
    b.y = R;
    b.vy *= -1;
  }
  const offset = (b.x - g.x) / (g.width / 2);
  if (b.vy > 0 && b.y + R >= PADDLE_Y && b.y + R - b.vy * dt < PADDLE_Y && Math.abs(b.x - g.x) <= g.width / 2 + R) {
    const speed = Math.hypot(b.vx, b.vy);
    const angle = clamp(offset, -1, 1) * 1.12;
    b.vx = speed * Math.sin(angle);
    if (Math.abs(b.vx) < speed * 0.09) b.vx = (offset < 0 ? -1 : 1) * speed * 0.09;
    b.vy = -Math.sqrt(speed ** 2 - b.vx ** 2);
    b.y = PADDLE_Y - R;
    g.combo = 0;
    emit('bounce', b);
  } else if (b.vy > 0 && b.y + R >= H - 8 && g.shield) {
    b.vy *= -1;
    g.shield = false;
    emit('bounce', b);
  }
  hitBrick(g, b, emit);
}

function catchDrops(g, dt, emit) {
  g.drops = g.drops.filter(d => {
    d.y += dt * 160;
    if (Math.abs(d.y - PADDLE_Y) > 12 || Math.abs(d.x - g.x) > g.width / 2 + 10) return d.y < H + 12;
    if (d.type === 'S') g.shield = true;
    if (d.type === 'W') g.wide = 12;
    if (d.type === 'M') {
      const b = g.balls[0], speed = Math.hypot(b.vx, b.vy);
      for (const sign of [-1, 1]) {
        if (g.balls.length < 5) g.balls.push({x: g.x, y: PADDLE_Y - R, vx: sign * speed * 0.6, vy: -speed * 0.8});
      }
    }
    emit('catch', d);
    return false;
  });
}

function step(g, dt, target, emit = () => {}) {
  if (!['ready', 'playing'].includes(g.state)) return;
  // Keep travel under five pixels per collision check.
  while (dt > 0) {
    const tick = Math.min(dt, 1 / 120);
    dt -= tick;
    g.wide = Math.max(0, g.wide - tick);
    g.width = g.wide ? 166 : 110;
    g.x = clamp(g.x + clamp(target - g.x, -700 * tick, 700 * tick), g.width / 2, W - g.width / 2);
    if (g.state === 'ready') {
      g.balls[0].x = g.x;
      continue;
    }
    catchDrops(g, tick, emit);
    for (const ball of g.balls) moveBall(g, ball, tick, emit);
    g.balls = g.balls.filter(b => b.y < H + R);
    if (!g.bricks.some(brick => brick.hp)) {
      if (!g.classic && g.level === stages.length) g.state = 'won';
      else {
        g.level++;
        wall(g);
        serve(g);
      }
      emit('clear');
      return;
    }
    if (!g.balls.length) {
      if (--g.lives) serve(g);
      else g.state = 'lost';
      emit('miss');
      return;
    }
  }
}

if (typeof module !== 'undefined') {
  module.exports = { newGame, launch, step, stages, R, W, H, PADDLE_Y };
}
