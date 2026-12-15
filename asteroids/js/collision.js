'use strict';

const Field = {
  width: 800, height: 600,
  move(body, dt) {
    body.x = (body.x + body.velocityX * dt + this.width) % this.width;
    body.y = (body.y + body.velocityY * dt + this.height) % this.height;
  },
  // The nearest copy might be across a seam of the wrapping field.
  distance(a, b) {
    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    return Math.hypot(Math.min(dx, this.width - dx), Math.min(dy, this.height - dy));
  },
  touches(a, b) {
    return this.distance(a, b) < a.radius + b.radius;
  }
};
