// Simulation rules shared by the game and the headless tests. Times are seconds.
class Aurora {
  constructor() {
    this.charge = 0;
    this.boost = 0;
    this.pulse = 0;
  }

  begin(wave) {
    this.pulse = 0;
    this.boss = wave % 3 === 0 ? {
      x: 264, y: 76, width: 112, height: 40,
      hp: 10 + wave, max: 10 + wave, vx: 86 + wave * 3, timer: 1.7
    } : null;
  }

  pattern(wave, row, col) {
    const distance = Math.abs(col - 5);
    if (this.boss) return row === 3 && distance !== 0;
    if (wave % 3 === 1) return distance + row < 8 && !(row === 4 && distance < 2);
    return Math.abs(distance - row) < 3;
  }

  collect(amount = 1) {
    this.charge = Math.min(8, this.charge + amount);
  }

  spend(action, blocks, shots) {
    if (this.charge < 8 || this.boost > 0) return false;
    if (action === 'pulse') {
      shots.length = 0;
      for (const block of blocks) block.health = Math.min(2, block.health + 1);
      this.pulse = .55;
    } else if (action === 'boost') {
      this.boost = 5;
    } else return false;
    this.charge = 0;
    return true;
  }

  tick(dt, fire) {
    this.boost = Math.max(0, this.boost - dt);
    this.pulse = Math.max(0, this.pulse - dt);
    const boss = this.boss;
    if (!boss) return;
    boss.x += boss.vx * dt;
    if (boss.x <= 16 || boss.x + boss.width >= 624) boss.vx *= -1;
    boss.timer -= dt;
    if (boss.timer <= 0) {
      for (const offset of [-42, 0, 42]) fire({...boss, x: boss.x + offset});
      boss.timer = boss.hp <= boss.max / 2 ? 1.05 : 1.65;
    }
  }
}
if (typeof module !== 'undefined') module.exports = Aurora;
