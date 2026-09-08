// Static backdrop is rendered once; transient bursts have bounded cost.
class SpaceEffects {
  constructor(width, height) {
    this.background = document.createElement('canvas');
    this.background.width = width;
    this.background.height = height;
    const ctx = this.background.getContext('2d');
    const gradient = ctx.createRadialGradient(width * 0.3, 0, 0, width / 2, height / 2, width);
    gradient.addColorStop(0, '#172443');
    gradient.addColorStop(0.5, '#0b1026');
    gradient.addColorStop(1, '#040812');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 170; i++) {
      ctx.fillStyle = `rgba(185, 213, 255, ${0.15 + Math.random() * 0.4})`;
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 0.4 + Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    this.particles = [];
  }

  explode(x, y, color = '#c6b8ff') {
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 120;
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.2, color });
    }
    this.particles = this.particles.slice(-140);
  }

  update(deltaTime) {
    this.particles = this.particles.filter(p => {
      p.life -= deltaTime;
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      return p.life > 0;
    });
  }

  draw(ctx) {
    ctx.drawImage(this.background, 0, 0);
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(1, p.life / 0.3);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 2.5, 2.5);
    }
    ctx.restore();
  }
}
