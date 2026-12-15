'use strict';

// Paint the expensive clouds and ringed planet once, behind two moving star layers.
function spaceBackdrop() {
  const sky = document.createElement('canvas');
  sky.width = Field.width;
  sky.height = Field.height;
  const c = sky.getContext('2d');
  c.fillStyle = '#050919';
  c.fillRect(0, 0, sky.width, sky.height);
  for (let i = 0; i < 700; i++) {
    const x = Math.random() * sky.width;
    const y = 540 - x * .64 + 58 * Math.sin(x / 90) + (Math.random() - Math.random()) * 200;
    const r = 5 + Math.random() ** 2 * 150;
    const cloud = c.createRadialGradient(x, y, 0, x, y, r);
    const color = x < 330 ? '#2759ac' : x > 580 ? '#145783' : '#773ba0';
    cloud.addColorStop(0, color + '15');
    cloud.addColorStop(1, color + '00');
    c.fillStyle = cloud;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 650; i++) {
    c.fillStyle = i % 4 ? '#adbcf34d' : '#c7eafa99';
    c.fillRect(Math.random() * sky.width, Math.random() * sky.height, 1.2, 1.2);
  }
  c.translate(647, 118);
  c.rotate(-.35);
  function rings(start) {
    for (const r of [93, 97, 99, 105, 114]) {
      c.beginPath();
      c.ellipse(0, 0, r, r * .19, 0, start, start + Math.PI);
      c.strokeStyle = '#96baff55';
      c.lineWidth = r === 99 ? 6 : 1;
      c.stroke();
    }
  }
  rings(Math.PI);
  const planet = c.createRadialGradient(18, 23, 25, 15, 22, 89);
  planet.addColorStop(0, '#080f26');
  planet.addColorStop(.73, '#192858');
  planet.addColorStop(.94, '#2965a1');
  planet.addColorStop(1, '#90e4ff');
  c.fillStyle = planet;
  c.beginPath();
  c.arc(0, 0, 63, 0, 2 * Math.PI);
  c.fill();
  rings(0);
  return sky;
}

class SpaceEffects {
  constructor() {
    this.background = spaceBackdrop();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.stars = Array.from({length: 90}, (_, i) => ({
      x: Math.random() * Field.width, y: Math.random() * Field.height, size: i % 4 ? 1 : 2
    }));
    this.particles = [];
  }

  burst(body, color, count = 20) {
    if (this.reduced.matches) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 45 + Math.random() * 140;
      this.particles.push({x: body.x, y: body.y, vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed, life: .25 + Math.random() * .35, color});
    }
    this.particles = this.particles.slice(-220);
  }

  draw(c, dt, ship) {
    c.drawImage(this.background, 0, 0);
    for (const star of this.stars) {
      if (!this.reduced.matches) star.x = (star.x + Field.width - dt * star.size ** 2 * 3) % Field.width;
      c.fillStyle = star.size === 1 ? '#9dafff' : '#cfffff';
      c.fillRect(star.x, star.y, star.size, star.size);
    }
    if (ship.thrusting && dt && !this.reduced.matches) {
      const a = ship.rotation, jitter = Math.random() * 24 - 12;
      this.particles.push({x: ship.x - Math.cos(a) * 17, y: ship.y - Math.sin(a) * 17,
        vx: -Math.cos(a) * 90 + jitter, vy: -Math.sin(a) * 90 + jitter, life: .28, color: '#54efff'});
    }
    this.particles = this.particles.filter(p => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.max(0, Math.min(1, p.life / .25));
      c.strokeStyle = p.color;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - p.vx * .043, p.y - p.vy * .043);
      c.stroke();
      return p.life > 0;
    });
    c.globalAlpha = 1;
  }
}
