(function () {
  'use strict';

  const W = 320, H = 240, FIELD = 200, PLANE_Y = 170, SECTION = 1200;
  const VALUES = { tanker: 30, helicopter: 60, jet: 100, fuel: 80, bridge: 500 };
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  // Distance increases upstream. Everything (drawing AND collisions) uses this transform.
  const screenY = (world, distance) => PLANE_Y + distance - world;
  const worldY = (screen, distance) => distance + PLANE_Y - screen;
  function terrain(world) {
    const d = Math.max(0, world);
    const section = Math.floor(d / SECTION);
    const p = d % SECTION;
    const bridgeDistance = Math.min(p, SECTION - p);
    let bank = d < 280 ? 40 : [40, 48, 56, 48, 36, 44, 52, 40][Math.floor(d / 80) % 8];
    if (d > 900 && bridgeDistance < 150) bank = 104 - Math.floor(bridgeDistance / 30) * 12;
    const island = section % 2 === 1 && p >= 380 && p < 680
      ? (p < 420 || p >= 640 ? 12 : 24) : 0;
    return { left: bank, right: W - bank, island };
  }
  function water(x, world, margin = 0) {
    const t = terrain(world);
    return x - margin >= t.left && x + margin <= t.right &&
      (!t.island || x + margin < W / 2 - t.island || x - margin > W / 2 + t.island);
  }
  function course(section) {
    const base = section * SECTION;
    const entries = [
      ['tanker', 310, 124], ['fuel', 470, section % 2 ? 108 : 160],
      ['helicopter', 730, 204], ['jet', 870, 110], ['fuel', 990, 160],
      ['bridge', 1200, 160],
    ];
    return entries.map(([type, offset, x], i) => ({
      id: `${section}:${i}`, type, world: base + offset, x,
      width: type === 'bridge' ? 112 : type === 'fuel' ? 24 : 22,
      height: type === 'fuel' ? 52 : type === 'bridge' ? 10 : 10,
    }));
  }
  class Raid {
    constructor() { this.reset(); this.mode = 'ready'; }
    reset() {
      this.score = 0; this.lives = 3; this.checkpoint = 0;
      this.destroyed = new Set(); this.events = []; this.restart();
    }
    restart() {
      this.distance = this.checkpoint; this.x = 160; this.speed = 64;
      this.fuel = 100; this.bullets = []; this.cooldown = 0;
      this.mode = 'playing'; this.message = 'Mission active.';
      this.refueling = false;
    }
    pause() {
      if (this.mode === 'playing') this.mode = 'paused';
      else if (this.mode === 'paused') this.mode = 'playing';
    }
    die(reason) {
      if (this.mode !== 'playing') return;
      this.lives--; this.mode = this.lives ? 'dead' : 'gameover';
      this.message = reason; this.refueling = false; this.events.push('crash');
    }
    targets() {
      const s = Math.floor(this.distance / SECTION);
      return [s - 1, s, s + 1].filter(n => n >= 0).flatMap(course)
        .filter(t => !this.destroyed.has(t.id) && Math.abs(t.world - this.distance) < 260)
        .map(t => {
          if (t.type === 'helicopter' || t.type === 'jet') {
            const range = t.type === 'jet' ? 65 : 24;
            t.x = 160 + Math.sin((this.distance - t.world) / (t.type === 'jet' ? 45 : 80)) * range;
          }
          return t;
        });
    }
    hit(t) {
      if (this.destroyed.has(t.id)) return;
      this.destroyed.add(t.id); this.score += VALUES[t.type]; this.events.push('hit');
    }
    step(dt, input = {}) {
      if (this.mode !== 'playing') return;
      // Small fixed steps keep bank and bullet collisions from tunneling.
      const desired = input.up === input.down ? 64 : input.up ? 104 : 36;
      this.speed += clamp(desired - this.speed, -90 * dt, 90 * dt);
      this.x += ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 100 * dt;
      this.distance += this.speed * dt;
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (input.fire && this.cooldown === 0) {
        this.bullets.push({ x: this.x, world: this.distance + 9 });
        this.cooldown = 0.22; this.events.push('shot');
      }
      const targets = this.targets();
      for (const b of this.bullets) {
        b.world += 240 * dt;
        const hit = targets.filter(t => !this.destroyed.has(t.id)).find(t =>
          Math.abs(t.x - b.x) < t.width / 2 + 1 && Math.abs(t.world - b.world) < t.height / 2 + 3);
        if (hit) { this.hit(hit); b.dead = true; }
        else if (!water(b.x, b.world)) b.dead = true;
      }
      this.bullets = this.bullets.filter(b => !b.dead && screenY(b.world, this.distance) > -8);
      if ([-6, 0, 6].some(offset => !water(this.x, this.distance + offset, 5))) {
        this.die('Riverbank impact.'); return;
      }
      this.refueling = false;
      for (const t of targets) {
        if (this.destroyed.has(t.id)) continue;
        if (Math.abs(t.x - this.x) < t.width / 2 + 5 && Math.abs(t.world - this.distance) < t.height / 2 + 6) {
          if (t.type === 'fuel') this.refueling = true;
          else { this.die(`${t.type} impact.`); return; }
        }
      }
      this.fuel = clamp(this.fuel + (this.refueling ? 38 : -3.4) * dt, 0, 100);
      if (this.fuel === 0) { this.die('Fuel exhausted.'); return; }
      // A destroyed bridge becomes a checkpoint only after safely crossing it.
      const crossed = Math.floor((this.distance - 18) / SECTION);
      if (crossed > 0 && this.destroyed.has(`${crossed - 1}:5`)) {
        this.checkpoint = Math.max(this.checkpoint, crossed * SECTION + 22);
      }
    }
  }

  globalThis.RiverRaidEngine = { W, H, FIELD, PLANE_Y, SECTION, VALUES, clamp, screenY, worldY, terrain, water, course, Raid };
})();
