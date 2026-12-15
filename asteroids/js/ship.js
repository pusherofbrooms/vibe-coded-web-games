'use strict';

class Ship {
  constructor() {
    this.radius = 15;
    this.respawn();
    this.shield = 0;
  }

  respawn() {
    this.x = Field.width / 2;
    this.y = Field.height / 2;
    this.velocityX = this.velocityY = this.rotation = 0;
    this.cooldown = this.spread = 0;
    this.shield = 3;
    this.thrusting = false;
  }

  update(dt, input, game) {
    this.shield = Math.max(0, this.shield - dt);
    this.spread = Math.max(0, this.spread - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.rotation += (Number(input.right) - Number(input.left)) * 3 * dt;
    this.thrusting = input.thrust;
    if (this.thrusting) {
      this.velocityX += 200 * Math.cos(this.rotation) * dt;
      this.velocityY += 200 * Math.sin(this.rotation) * dt;
      const scale = Math.max(1, Math.hypot(this.velocityX, this.velocityY) / 360);
      this.velocityX /= scale;
      this.velocityY /= scale;
    }
    Field.move(this, dt);
    if (input.fire && !this.cooldown) {
      for (const offset of this.spread ? [-.24, 0, .24] : [0]) {
        const angle = this.rotation + offset;
        game.bullets.push(new Bullet(this.x + Math.cos(angle) * this.radius,
          this.y + Math.sin(angle) * this.radius, angle, this.velocityX, this.velocityY));
      }
      this.cooldown = .2;
      game.emit('fire', this);
    }
  }

  draw(ctx) {
    if (this.shield) {
      ctx.fillStyle = '#5aeaff28';
      ctx.strokeStyle = '#84fffc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.rotate(this.rotation);
    ctx.shadowColor = '#13eaff';
    ctx.shadowBlur = 13;
    ctx.fillStyle = '#6cffff';
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(this.thrusting ? -32 : -16, 0);
    ctx.lineTo(-7, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.lineTo(-13, 13);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-13, -13);
    ctx.closePath();
    ctx.fillStyle = '#167697';
    ctx.fill();
    ctx.strokeStyle = '#baffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#edffff';
    ctx.fillRect(-4, -2, 11, 4);
  }
}
