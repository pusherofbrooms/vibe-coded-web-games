function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const n = SnakeGame.size;
  const unit = canvas.width / n;
  const tau = 2 * Math.PI;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const particles = [];
  const point = cell => [cell % n + .5, Math.floor(cell / n) + .5];
  const track = [];
  for (let i = 2; i < n - 3; i++) track.push(2 * n + i);
  for (let i = 2; i < n - 3; i++) track.push(i * n + n - 3);
  for (let i = n - 3; i > 2; i--) track.push((n - 3) * n + i);
  for (let i = n - 3; i > 2; i--) track.push(i * n + 2);

  const grid = document.createElement('canvas');
  grid.width = grid.height = canvas.width;
  const bg = grid.getContext('2d');
  const shade = bg.createRadialGradient(450, 450, 0, 450, 450, 640);
  shade.addColorStop(0, '#112837');
  shade.addColorStop(1, '#040d1b');
  bg.fillStyle = shade;
  bg.fillRect(0, 0, grid.width, grid.height);
  bg.strokeStyle = '#56ffde16';
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) bg.strokeRect(x * unit, y * unit, unit, unit);
  }
  ctx.scale(unit, unit);

  function dot(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }

  function fruit(cell, time, remaining) {
    const [x, y] = point(cell);
    const gold = remaining !== undefined;
    const color = gold ? '#ffcd35' : '#ff386f';
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    dot(0, .04, .33 + .035 * Math.sin(time / 130), color);
    ctx.shadowBlur = 0;
    dot(-.1, -.07, .08, '#fff4de');
    ctx.rotate(-.6);
    ctx.fillStyle = '#97ff70';
    ctx.beginPath();
    ctx.ellipse(.22, -.24, .17, .085, 0, 0, tau);
    ctx.fill();
    if (gold) {
      ctx.strokeStyle = '#fff08a';
      ctx.lineWidth = .07;
      ctx.beginPath();
      ctx.arc(0, 0, .48, 0, tau * remaining);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Interpolate through the nearest edge, drawing the other half across the seam.
  function interpolate(from, to, t) {
    const end = point(to);
    return point(from).map((a, i) => {
      const delta = end[i] - a;
      const pos = a + t * (Math.abs(delta) > 1 ? delta - Math.sign(delta) * n : delta);
      return (pos + n) % n;
    });
  }

  function drawSnake(body, previous, progress, direction, time, dead) {
    const points = body.map((cell, i) => interpolate(previous[i] ?? cell, cell, progress));
    ctx.lineCap = 'round';
    for (let i = points.length - 1; i >= 0; i--) {
      const [x, y] = points[i];
      const [a, b] = points[i + 1] ?? points[i];
      const ratio = i / points.length;
      const color = dead ? '#ff617e' : `hsl(${83 + ratio * 92} 92% ${65 - ratio * 17}%)`;
      const dx = Math.abs(a - x) > 2 ? Math.sign(a - x) * n : 0;
      const dy = Math.abs(b - y) > 2 ? Math.sign(b - y) * n : 0;
      function segment(px, py) {
        ctx.strokeStyle = color;
        ctx.lineWidth = .81 - .26 * ratio;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + a - x - dx, py + b - y - dy);
        ctx.stroke();
        dot(px, py, .33 - .14 * ratio, '#ffffff22');
      }
      segment(x, y);
      if (dx || dy) segment(x + dx, y + dy);
      if (i === 0) {
        function head(px, py) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.atan2(Math.trunc(direction / n), Math.abs(direction) === 1 ? direction : 0));
          if (!dead && time % 1800 < 320) {
            ctx.fillStyle = '#ff5579';
            ctx.fillRect(.35, -.045, .25 + .2 * Math.sin(time / 100), .09);
          }
          dot(0, 0, .48, color);
          for (const side of [-.23, .23]) {
            dot(.13, side, .135, 'white');
            dot(.18, side, .085, '#041828');
          }
          ctx.restore();
        }
        head(x, y);
        if (x < .5 || x > n - .5) head(x < .5 ? x + n : x - n, y);
        if (y < .5 || y > n - .5) head(x, y < .5 ? y + n : y - n);
      }
    }
  }

  function burst(cell, color, time) {
    if (reduced.matches) return;
    const [x, y] = point(cell);
    for (let i = 0; i < 14; i++) {
      const angle = i * tau / 14;
      const speed = 1 + Math.random() * 1.6;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, time });
    }
  }

  function render(game, previous, progress, time, intro) {
    ctx.drawImage(grid, 0, 0, n, n);
    if (reduced.matches) time = 0;
    if (intro) {
      const pos = 1 + time / 165;
      const demo = Array.from({ length: 21 }, (_, i) => track[(Math.floor(pos) + track.length - i) % track.length]);
      fruit(track[(Math.floor(pos / 13) * 13 + 13) % track.length], time);
      drawSnake(demo.slice(0, -1), demo.slice(1), pos % 1, demo[0] - demo[1], time, false);
      return;
    }
    for (const cell of game.blocks) {
      const [x, y] = point(cell);
      ctx.fillStyle = '#582f72';
      ctx.strokeStyle = '#ef84ff';
      ctx.lineWidth = .06;
      ctx.fillRect(x - .44, y - .44, .88, .88);
      ctx.strokeRect(x - .44, y - .44, .88, .88);
    }
    if (game.food !== null) fruit(game.food, time);
    if (game.bonus !== null) fruit(game.bonus, time, (game.expires - game.elapsed) / 5000);
    drawSnake(game.body, previous, reduced.matches ? 1 : progress, game.direction, time, game.result === 'Game over');
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const age = (time - p.time) / 430;
      if (age >= 1 || reduced.matches) particles.splice(i, 1);
      else dot(p.x + age * p.vx, p.y + age * p.vy, .13 * (1 - age), p.color);
    }
  }
  return { render, burst };
}
