const Garden = (() => {
  // Opposite directions differ by two. Coordinates refer to tile centers.
  const dx = [1, 0, -1, 0];
  const dy = [0, 1, 0, -1];
  const layouts = [
    [
      '#######################',
      '#*.......#...#.......*#',
      '#.###.##.#.#.#.##.###.#',
      '#.###.##...#...##.###.#',
      '#.....####.#.####.....#',
      '###.#......#......#.###',
      '###.#.##.#####.##.#.###',
      '#...#.##.......##.#...#',
      '#.###.##.#####.##.###.#',
      '.........#####.........',
      '#.###.##.#####.##.###.#',
      '#...#.##.......##.#...#',
      '###.#.##.##.##.##.#.###',
      '#...#....##.##....#...#',
      '#.#.#.##.##.##.##.#.#.#',
      '#.#........P........#.#',
      '#.###.#####.#####.###.#',
      '#*...................*#',
      '#######################',
    ],
    [
      '#######################',
      '#....#...........#....#',
      '#.##.#.####.####.#.##.#',
      '#.##*..#.......#..*##.#',
      '#.##.#.#.#####.#.#.##.#',
      '.....#...#...#...#.....',
      '##.#####.#.#.#.#####.##',
      '#..#.......#.......#..#',
      '#.##.###.#####.###.##.#',
      '#....#...#####...#....#',
      '#.##.#.#.#####.#.#.##.#',
      '#..#...#.......#...#..#',
      '##.###.###.#.###.###.##',
      '.....#.....#.....#.....',
      '#.##.#.###.#.###.#.##.#',
      '#.##*..#...P...#..*##.#',
      '#.##.###.#####.###.##.#',
      '#.....................#',
      '#######################',
    ],
  ];
  const width = layouts[0][0].length;
  const height = layouts[0].length;
  const cell = (x, y) => y * width + (x + width) % width;
  const xOf = i => i % width;
  const yOf = i => Math.floor(i / width);
  const reverse = d => (d + 2) % 4;
  const actor = (at, dir) => ({ at, dir, progress: 0 });

  function resetActors(g) {
    g.moth = actor(g.start, 2);
    g.request = 2;
    g.spiders = [[9, 7], [13, 7], [9, 11], [13, 11]].map(([x, y], id) => ({
      ...actor(cell(x, y), id % 2 ? 0 : 2), id, home: cell(x, y), rest: .5 + id * 1.35,
    }));
    g.power = g.combo = g.time = 0;
    g.phase = 'ready';
  }

  function loadLevel(g) {
    const map = layouts[(g.level - 1) % layouts.length].join('');
    g.start = map.indexOf('P');
    g.tiles = [...map];
    g.remaining = g.tiles.filter(t => t === '.' || t === '*').length;
    g.edges = g.tiles.map((tile, i) => tile === '#' ? [] : dx.map((x, d) => {
      const dest = cell(xOf(i) + x, yOf(i) + dy[d]);
      return map[dest] === '#' ? -1 : dest;
    }));
    g.speed = Math.min(9.5, 6.7 + (g.level - 1) * .32);
    g.duration = Math.max(3, 6 - (g.level - 1) * .35);
    resetActors(g);
  }

  function create() {
    const g = { score: 0, lives: 3, level: 1, events: [] };
    loadLevel(g);
    return g;
  }

  function steer(g, d) {
    if (g.phase === 'ready') g.phase = 'playing';
    if (g.phase !== 'playing') return;
    g.request = d;
    const m = g.moth;
    // Accept a slightly late corner as well as a turn queued in advance.
    if (m.progress < .28 && d % 2 !== m.dir % 2 && g.edges[m.at][d] !== -1) {
      m.progress = 0;
      m.dir = d;
    } else if (m.progress && d === reverse(m.dir)) {
      // Swap endpoints without moving the sprite.
      m.at = g.edges[m.at][m.dir];
      m.dir = d;
      m.progress = 1 - m.progress;
    }
  }

  function position(a) {
    return { x: xOf(a.at) + dx[a.dir] * a.progress, y: yOf(a.at) + dy[a.dir] * a.progress };
  }

  function distance(a, b) {
    const x = Math.abs(a.x - b.x);
    return Math.hypot(Math.min(x, width - x), a.y - b.y);
  }

  function collect(g) {
    const at = g.moth.at;
    const tile = g.tiles[at];
    if (tile !== '.' && tile !== '*') return;
    g.tiles[at] = ' ';
    g.remaining--;
    g.score += tile === '*' ? 50 : 10;
    g.events.push({ kind: tile, at });
    if (tile === '*') {
      g.power = g.duration;
      g.combo = 0;
    }
    if (!g.remaining) {
      g.phase = 'clear';
      g.wait = 1.35;
      g.score += 500;
      g.events.push({ kind: 'clear', at });
    }
  }

  // Hunt, intercept, guard flowers, or wander. Periodic retreats open escape routes.
  function choose(g, s) {
    const edges = g.edges[s.at];
    const options = [0, 1, 2, 3].filter(d => edges[d] !== -1 && d !== reverse(s.dir));
    if (options.length < 2) return options[0] ?? reverse(s.dir);
    const target = position(g.moth);
    const retreat = (g.time + s.id) % 18 > 14;
    if (!g.power) {
      if (retreat) {
        target.x = s.id % 2 ? width - 2 : 1;
        target.y = s.id < 2 ? 1 : height - 2;
      } else if (s.id === 1) {
        target.x += dx[g.moth.dir] * 4;
        target.y += dy[g.moth.dir] * 4;
      } else if (s.id === 2 && distance(position(s), target) > 5) {
        let nearest = Infinity;
        for (let i = 0; i < g.tiles.length; i++) {
          if (g.tiles[i] !== '*') continue;
          const flower = { x: xOf(i), y: yOf(i) };
          const dist = distance(position(g.moth), flower);
          if (dist < nearest) { nearest = dist; Object.assign(target, flower); }
        }
      } else if (s.id === 3) return options[Math.floor(Math.random() * options.length)];
    }
    let best, cost = Infinity;
    for (const d of options) {
      const dest = edges[d];
      const dist = distance({ x: xOf(dest), y: yOf(dest) }, target);
      const crowded = g.spiders.some(other => other !== s && !other.rest && other.at === dest);
      const value = (g.power ? -dist : dist) + (crowded ? 3 : 0) + Math.random() * .55;
      if (value < cost) { cost = value; best = d; }
    }
    return best;
  }

  // Integrate exactly to intersections, carrying residual distance into the next edge.
  function advance(g, a, travel) {
    while (travel > 0) {
      if (!a.progress) {
        if (a === g.moth) {
          if (g.edges[a.at][g.request] !== -1) a.dir = g.request;
          if (g.edges[a.at][a.dir] === -1) return;
        } else a.dir = choose(g, a);
      }
      const left = 1 - a.progress;
      if (travel < left) { a.progress += travel; return; }
      travel -= left;
      a.at = g.edges[a.at][a.dir];
      a.progress = 0;
      if (a === g.moth) {
        collect(g);
        if (g.phase === 'clear') return;
      }
    }
  }

  function tick(g, dt) {
    if (g.phase === 'caught' || g.phase === 'clear') {
      g.wait -= dt;
      if (g.wait > 0) return;
      if (g.phase === 'clear') { g.level++; loadLevel(g); }
      else if (g.lives) resetActors(g);
      else g.phase = 'over';
      return;
    }
    if (g.phase !== 'playing') return;
    g.time += dt;
    g.power = Math.max(0, g.power - dt);
    advance(g, g.moth, dt * g.speed);
    if (g.phase === 'clear') return;
    for (const s of g.spiders) {
      if (s.rest) {
        // Never wake a spider underneath the player.
        s.rest = Math.max(0, s.rest - dt);
        if (!s.rest && distance(position(g.moth), position(s)) < 1.25) s.rest = .3;
        continue;
      }
      advance(g, s, dt * g.speed * (g.power ? .52 : Math.min(.94, .76 + .02 * (g.level - 1))));
      if (distance(position(g.moth), position(s)) >= .68) continue;
      if (g.power) {
        const points = 200 * ++g.combo;
        g.score += points;
        g.events.push({ kind: 'catch', at: s.at, points });
        Object.assign(s, actor(s.home, s.id % 2 ? 0 : 2), { rest: g.power + .8 });
      } else {
        g.lives--;
        g.phase = 'caught';
        g.wait = 1;
        g.events.push({ kind: 'hit', at: g.moth.at });
        return;
      }
    }
  }

  function update(g, seconds) {
    while (seconds > 0) {
      const dt = Math.min(1 / 120, seconds);
      tick(g, dt);
      seconds -= dt;
    }
  }
  return { width, height, layouts, cell, xOf, yOf, create, steer, position, update, loadLevel };
})();
if (typeof module !== 'undefined') module.exports = Garden;
