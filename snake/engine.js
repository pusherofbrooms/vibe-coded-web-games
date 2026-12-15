const SnakeGame = (() => {
  const size = 18;
  const area = size * size;
  const barriers = [[4, 4], [4, 13], [8, 5], [8, 12], [2, 8], [6, 8]];

  function freeCell(game) {
    const taken = new Set([...game.body, ...game.blocks, game.food, game.bonus]);
    const free = [];
    for (let i = 0; i < area; i++) if (!taken.has(i)) free.push(i);
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function addWalls(game) {
    // Mirror each short wall through the center. Never spawn on or beside the head.
    const [x, y] = barriers[game.stage++];
    const head = game.body[0];
    for (let i = y * size + x; i < y * size + x + 3; i++) {
      for (const cell of [i, area - 1 - i]) {
        if (Math.abs(cell % size - head % size) + Math.abs(Math.floor(cell / size) - Math.floor(head / size)) <= 2) continue;
        if (!game.body.includes(cell) && cell !== game.food && cell !== game.bonus) game.blocks.add(cell);
      }
    }
  }

  function create(mode, direction = 1) {
    const head = 9 * size + 9;
    const game = {
      mode, body: [head, head - direction, head - 2 * direction], direction, turns: [],
      blocks: new Set(), stage: 0, food: null, bonus: null, expires: 0,
      score: 0, eaten: 0, speed: 6, elapsed: 0, result: null,
    };
    if (mode === 'challenge') addWalls(game);
    game.food = freeCell(game);
    return game;
  }

  function turn(game, direction) {
    const last = game.turns.at(-1) ?? game.direction;
    if (game.turns.length < 2 && Math.abs(last) !== Math.abs(direction)) game.turns.push(direction);
  }

  function advanceTime(game, ms) {
    game.elapsed += ms;
    if (game.elapsed >= game.expires) game.bonus = null;
  }

  function step(game) {
    if (game.result) return;
    const { body, blocks } = game;
    const d = game.direction = game.turns.shift() ?? game.direction;
    const x = body[0] % size + (Math.abs(d) === 1 ? d : 0);
    const y = Math.floor(body[0] / size) + Math.trunc(d / size);
    const head = ((y + size) % size) * size + (x + size) % size;
    const outside = x < 0 || x >= size || y < 0 || y >= size;
    const grows = head === game.food || head === game.bonus;
    const hit = body.indexOf(head);
    if ((outside && game.mode !== 'wrap') || blocks.has(head) || (hit >= 0 && (grows || hit !== body.length - 1))) {
      game.result = 'Game over';
      return;
    }
    body.unshift(head);
    if (!grows) {
      body.pop();
      return;
    }
    if (head === game.bonus) {
      game.score += 50;
      game.bonus = null;
    } else {
      game.score += 10;
      game.eaten++;
      game.food = null;
      if (game.mode === 'challenge') {
        if (game.eaten % 4 === 0 && game.stage < barriers.length) addWalls(game);
        if (game.eaten % 3 === 0 && area - blocks.size - body.length > 1) {
          game.bonus = freeCell(game);
          game.expires = game.elapsed + 5000;
        }
      }
      game.food = freeCell(game);
      // The last free cell must always hold permanent food.
      if (game.food === null) {
        game.food = game.bonus;
        game.bonus = null;
      }
    }
    game.speed = Math.min(15, 6 + Math.floor(game.eaten / 5));
    if (body.length + blocks.size === area) game.result = 'Board cleared';
  }

  return { size, create, turn, step, advanceTime };
})();

if (typeof module !== 'undefined') module.exports = SnakeGame;
