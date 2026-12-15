'use strict';

const colors = ['#ff6387', '#ff9064', '#ffcb5d', '#81eb9a', '#45e4da', '#57bbff', '#9485fa', '#d074fb', '#ff7db3'];
const powers = {W: '#72f6dc', M: '#ffb961', S: '#b7a0ff'};

function backdrop() {
  const sky = document.createElement('canvas');
  sky.width = W;
  sky.height = H;
  const c = sky.getContext('2d');
  const gradient = c.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#070e25');
  gradient.addColorStop(.55, '#23164f');
  gradient.addColorStop(.74, '#9e3d7b');
  gradient.addColorStop(.75, '#211640');
  gradient.addColorStop(1, '#090e25');
  c.fillStyle = gradient;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 175; i++) {
    c.fillStyle = i % 6 ? '#999aff66' : '#edeaffaa';
    c.fillRect(Math.random() * W, Math.random() * 345, 1.5, 1.5);
  }
  c.save();
  c.beginPath();
  c.arc(330, 355, 64, 0, Math.PI * 2);
  c.clip();
  const sun = c.createLinearGradient(0, 291, 0, 390);
  sun.addColorStop(0, '#ffb265');
  sun.addColorStop(1, '#ee367c');
  c.fillStyle = sun;
  c.fillRect(260, 290, 140, 29);
  for (let i = 0; i < 7; i++) c.fillRect(260, 321 + i * 11, 140, 9 - i);
  c.restore();
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = ['#542369', '#321959', '#151335'][layer];
    for (let x = 0; x < W; x += 4) {
      const ridge = Math.sin(x / 36 + layer * 12) * 18 + Math.cos(x / 13 + layer) * 6 + Math.sin(x * .3) * 3;
      const height = 14 + Math.abs(x - 330) * .25 + ridge - layer * 17;
      c.fillRect(x, 390, 4, -Math.max(2, Math.round(height / 4) * 4));
    }
  }
  c.strokeStyle = '#774da277';
  c.beginPath();
  for (let i = -15; i <= 15; i++) {
    c.moveTo(330 + i * 22, 390);
    c.lineTo(330 + i * 115, H);
  }
  for (let i = 0; i < 9; i++) {
    c.moveTo(0, 390 + 2 * i ** 2);
    c.lineTo(W, 390 + 2 * i ** 2);
  }
  c.stroke();
  return sky;
}

function renderer(canvas) {
  const c = canvas.getContext('2d');
  c.scale(canvas.width / W, canvas.height / H);
  c.font = 'bold 14px system-ui';
  c.textAlign = 'center';
  const sky = backdrop();
  const particles = [];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function box(x, y, w, h, color, r = 4) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }

  function badge(x, y, type) {
    box(x - 13, y - 10, 26, 20, powers[type], 8);
    c.fillStyle = '#151630';
    c.fillText(type, x, y + 5);
  }

  function burst(brick) {
    if (reduced.matches) return;
    for (let i = 0; i < 10; i++) {
      particles.push({x: brick.x + Math.random() * 52, y: brick.y + 10, color: colors[brick.row],
        vx: Math.random() * 180 - 90, vy: Math.random() * 180 - 120, life: .38});
    }
  }

  function draw(g, dt) {
    c.drawImage(sky, 0, 0);
    for (const {x, y, row, hp, drop} of g.bricks) {
      if (!hp) continue;
      box(x, y + 3, 52, 20, '#080b26');
      box(x, y, 52, 20, colors[row]);
      box(x + 2, y + 1, 48, 3, '#ffffff75');
      box(x + 1, y + 15, 50, 5, '#16093044');
      if (hp === 2) {
        for (const edge of [x + 4, x + 42]) box(edge, y, 6, 20, '#232443cc', 1);
      }
      if (drop) {
        c.fillStyle = '#201938';
        c.fillText(drop, x + 26, y + 15);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.vy += 380 * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
      else box(p.x, p.y, 12 * p.life, 12 * p.life, p.color, 0);
    }
    for (const d of g.drops) badge(d.x, d.y, d.type);
    if (g.shield) box(0, H - 8, W, 4, powers.S);
    const left = g.x - g.width / 2;
    c.shadowColor = '#56f5ef';
    c.shadowBlur = 18;
    box(left, PADDLE_Y, g.width, 14, powers.W, 7);
    c.shadowBlur = 0;
    box(left + 12, PADDLE_Y, g.width - 24, 11, '#ecffff');
    if (g.wide) box(left, PADDLE_Y + 18, g.width * g.wide / 12, 3, powers.W);
    for (const b of g.balls) {
      if (!reduced.matches) {
        for (let i = 6; i > 0; i--) {
          const r = R - i;
          box(b.x - b.vx * .014 * i - r, b.y - b.vy * .014 * i - r, 2 * r, 2 * r, '#acfaff66', r);
        }
      }
      c.shadowColor = 'white';
      c.shadowBlur = 16;
      box(b.x - R, b.y - R, R * 2, R * 2, 'white', R);
      c.shadowBlur = 0;
    }
  }
  return {draw, burst};
}
