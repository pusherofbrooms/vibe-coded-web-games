'use strict';

class Flight {
  constructor(mode, emit = () => {}) {
    this.mode = mode;
    this.emit = emit;
    this.ship = new Ship();
    this.bullets = [];
    this.pickups = [];
    this.score = this.wave = this.combo = this.chainTime = 0;
    this.lives = 3;
    this.time = 90;
    this.over = false;
    this.nextWave();
  }

  nextWave() {
    this.wave++;
    this.banner = 1.4;
    this.rocks = [];
    const survival = this.mode === 'survival';
    const count = this.wave === 1 ? 5 : Math.min(15, 5 + this.wave);
    const speed = survival ? Math.min(1.65, 1 + (this.wave - 1) * .12) : 1;
    for (let i = 0; i < count; i++) {
      let point;
      for (let attempt = 0; attempt < 60; attempt++) {
        point = {x: 50 + Math.random() * (Field.width - 100), y: 50 + Math.random() * (Field.height - 100)};
        if (Field.distance(point, this.ship) > 190 && this.rocks.every(r => Field.distance(point, r) > 100)) break;
      }
      const kind = !survival ? 'rock' : i < 2 ? 'cache' : i % 3 === 2 ? 'rush' : 'rock';
      const rock = new Asteroid(point.x, point.y, 40, kind, speed);
      if (kind === 'cache') rock.reward = i ? 'spread' : 'shield';
      this.rocks.push(rock);
    }
    this.ship.shield = Math.max(this.ship.shield, 1.5);
    this.emit('wave');
  }

  breakRock(index) {
    const rock = this.rocks[index];
    this.rocks.splice(index, 1, ...rock.split());
    if (this.mode !== 'classic') {
      this.combo = Math.min(5, this.combo + 1);
      this.chainTime = 2;
    }
    this.score += rock.getScore() * (this.combo || 1);
    if (rock.reward) {
      this.pickups.push({x: rock.x, y: rock.y, radius: 16, type: rock.reward, life: 12});
    }
    this.emit('break', rock);
  }

  update(dt, input) {
    if (this.over) return;
    // Time Attack counts real play time, even when rendering falls behind.
    if (this.mode === 'time') this.time = Math.max(0, this.time - dt);
    dt = Math.min(dt, .1);
    // Keep relative travel below the smallest collision radius even on slow frames.
    while (dt > 0 && !this.over) {
      const tick = Math.min(1 / 120, dt);
      this.advance(tick, input);
      dt -= tick;
    }
    if (!this.time) this.over = true;
  }

  advance(dt, input) {
    this.banner = Math.max(0, this.banner - dt);
    this.chainTime = Math.max(0, this.chainTime - dt);
    if (!this.chainTime) this.combo = 0;
    this.ship.update(dt, input, this);
    for (const rock of this.rocks) rock.update(dt);
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.update(dt);
      const index = this.rocks.findIndex(rock => Field.touches(rock, b));
      if (index >= 0) this.breakRock(index);
      if (index >= 0 || b.age >= 2) this.bullets.splice(i, 1);
    }
    this.pickups = this.pickups.filter(item => {
      item.life -= dt;
      if (!Field.touches(this.ship, item)) return item.life > 0;
      this.ship[item.type] = 8;
      this.emit('collect', item);
      return false;
    });
    if (!this.ship.shield && this.rocks.some(rock => Field.touches(this.ship, rock))) {
      this.emit('hit', this.ship);
      this.chainTime = this.combo = 0;
      if (this.mode !== 'time' && --this.lives === 0) this.over = true;
      else this.ship.respawn();
    }
    if (!this.rocks.length) this.nextWave();
  }
}
