class Bullet {
  constructor(x, y, rotation, velocityX, velocityY) {
    this.x = x;
    this.y = y;
    this.radius = 2;
    this.age = 0;
    this.velocityX = velocityX + Math.cos(rotation) * 400;
    this.velocityY = velocityY + Math.sin(rotation) * 400;
  }

  update(dt) {
    Field.move(this, dt);
    this.age += dt;
  }

  draw(ctx) {
    ctx.shadowColor = '#2efcff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#77faffbb';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-this.velocityX * .032, -this.velocityY * .032);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-2, -2, 4, 4);
  }
}
