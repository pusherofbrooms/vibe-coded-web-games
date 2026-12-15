class Asteroid {
  constructor(x, y, radius, kind = 'rock', speed = 1) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.kind = kind;
    this.speed = speed;
    this.rotation = Math.random() * Math.PI * 2;
    this.rotationSpeed = (Math.random() - .5) * 1.6;
    const velocity = (kind === 'rush' ? 180 : 45 + Math.random() * 90) * speed;
    this.velocityX = Math.cos(this.rotation) * velocity;
    this.velocityY = Math.sin(this.rotation) * velocity;
    this.vertices = Array.from({length: 12}, (_, i) => {
      const angle = i * Math.PI / 6, r = radius * (.82 + Math.random() * .32);
      return [Math.cos(angle) * r, Math.sin(angle) * r];
    });
  }

  update(dt) {
    Field.move(this, dt);
    this.rotation += this.rotationSpeed * dt;
  }

  split() {
    if (this.radius === 15) return [];
    const radius = this.radius === 40 ? 25 : 15;
    return [new Asteroid(this.x, this.y, radius, 'rock', this.speed),
      new Asteroid(this.x, this.y, radius, 'rock', this.speed)];
  }

  getScore() {
    return this.radius === 40 ? 20 : this.radius === 25 ? 50 : 100;
  }

  draw(ctx) {
    const r = this.radius;
    const rim = this.kind === 'cache' ? '#ffd073' : this.kind === 'rush' ? '#ff756f' : '#b6c6e7';
    const light = ctx.createLinearGradient(-r * .6, -r, r * .6, r);
    light.addColorStop(0, rim);
    light.addColorStop(.45, this.kind === 'rush' ? '#993452' : this.kind === 'cache' ? '#a66535' : '#536180');
    light.addColorStop(1, '#14162e');
    ctx.rotate(this.rotation);
    ctx.beginPath();
    for (const point of this.vertices) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = light;
    ctx.fill();
    ctx.lineWidth = this.kind === 'rock' ? 1.5 : 3;
    ctx.strokeStyle = rim;
    ctx.stroke();
    this.vertices.forEach(([x, y], i) => {
      const next = this.vertices[(i + 1) % this.vertices.length];
      ctx.fillStyle = i % 2 ? '#12172e38' : '#ffffff16';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(...next);
      ctx.lineTo(x * .35, y * .35);
      ctx.fill();
    });
    for (const [x, y, size] of [[-.3, -.28, .24], [.35, .16, .16], [-.12, .43, .11]]) {
      ctx.fillStyle = '#10152a77';
      ctx.beginPath();
      ctx.arc(x * r, y * r, size * r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#ffffff42';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x * r, y * r, size * r, .1, 2.2);
      ctx.stroke();
    }
    if (this.kind !== 'rock') {
      ctx.rotate(-this.rotation);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 26px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(this.kind === 'cache' ? '+' : '»', 0, 8);
    }
  }
}
