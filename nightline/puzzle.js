// Pure game rules, shared by the browser and the campaign builder.
const Puzzle = (() => {
  const chapters = [
    [1, 'First Shift', 'Follow the arrows and match riders by letter or color.', '#55fff1'],
    [3, 'Rush Hour', 'Four bays. Clear paths for the routes you need.', '#ffb568'],
    [11, 'Downtown', 'Riders travel in mixed groups. Watch for partial loads.', '#97afff'],
    [26, 'Mixed Fleet', 'Short buses seat 3, standard buses 5, and coaches 8.', '#ff97d8'],
    [41, 'Tight Squeeze', 'Only three bays. Save room for a bus that can fill up.', '#f9da74'],
    [61, 'Construction Zone', 'Striped barriers block lanes. Buses always point away from them.', '#ff975e'],
    [81, 'Night Shift', 'Mystery buses reveal their route when the path clears.', '#caabff'],
    [101, 'Grand Central', 'A +1 marks a tunnel. Another bus emerges in the same spot.', '#71edaa'],
    [126, 'Gridlock', 'Check the tunnels and plan several departures ahead.', '#ff849f'],
    [161, 'Master Dispatcher', 'A shorter loop and tight connections. Make every bay count.', '#79dcff']
  ].map(([start, name, tip, accent], i, all) => ({
    start, name, tip, accent, end: (all[i + 1]?.[0] ?? 201) - 1
  }));
  const chapterFor = level => chapters.find(c => level <= c.end);
  const width = bus => bus.dir % 2 ? 1 : bus.size;
  const height = bus => bus.dir % 2 ? bus.size : 1;
  const capacity = bus => [0, 3, 5, 8][bus.size];

  function blocker(bus, fleet) {
    return fleet.find(other => {
      if (bus.dir % 2) {
        return bus.x >= other.x && bus.x < other.x + width(other) &&
          (bus.dir === 1 ? other.y > bus.y : other.y < bus.y);
      }
      return bus.y >= other.y && bus.y < other.y + height(other) &&
        (bus.dir === 0 ? other.x > bus.x : other.x < bus.x);
    });
  }

  function dispatch(state, bus) {
    const bay = state.bays.indexOf(null);
    if (bay < 0 || blocker(bus, state.fleet)) return false;
    const index = state.fleet.indexOf(bus);
    if (index < 0) return false;
    if (bus.next) state.fleet[index] = bus.next;
    else state.fleet.splice(index, 1);
    state.bays[bay] = { color: bus.color, seats: capacity(bus), size: bus.size };
    return true;
  }

  function board(state) {
    state.gate = (state.gate + 1) % state.riders.length;
    const index = state.bays.findIndex(bus => bus && bus.color === state.riders[state.gate]);
    if (index < 0) return -1;
    state.riders[state.gate] = state.queue.shift() ?? null;
    if (--state.bays[index].seats === 0) state.bays[index] = null;
    return index;
  }

  function makeLevel(level, seed) {
    function pick(n) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * n);
    }
    function shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = pick(i + 1);
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    }
    const chapter = chapterFor(level);
    const intro = level === chapter.start;
    const count = level <= 10 ? [0,8,10,12,14,16,18,18,20,20,22][level]
      : (intro ? 17 : 19 + pick(4));
    const cols = count <= 12 ? 6 : count <= 18 && level < 26 ? 7 : 8;
    const rows = Math.ceil((count * 2 + (level >= 61 ? 9 : 4)) / cols);
    const palette = level === 1 ? 3 : level < 5 ? 4 : level < 8 ? 5 : 6;
    const slots = level < 161 ? 20 : 16;
    const bays = Array(level < 3 ? 5 : level < 41 ? 4 : 3).fill(null);
    const barriers = [];
    const fleet = [];
    const cells = Array(cols * rows).fill(false);
    if (level >= 61) {
      const x = 2 + pick(cols - 4);
      const y = 2 + pick(rows - 4);
      for (let i = 0; i < (level >= 126 ? 3 : 2); i++) {
        barriers.push({ x: x + i % 2, y: y + Math.floor(i / 2), size: 1, dir: 0 });
        cells[barriers.at(-1).y * cols + barriers.at(-1).x] = true;
      }
    }
    // Pack the longest vehicles first. Reject layouts with trapped vehicles.
    const coaches = level < 26 ? 0 : 3 + pick(3);
    for (let id = 0; id < count; id++) {
      const size = id < coaches ? 3 : id < count - coaches ? 2 : 1;
      const placements = [];
      for (let i = 0; i < cells.length; i++) {
        if (cells[i]) continue;
        for (const dir of [0, 1]) {
          const step = dir ? cols : 1;
          if (!dir && i % cols + size > cols) continue;
          if (size > 1 && cells[i + step] !== false) continue;
          if (size > 2 && cells[i + 2 * step] !== false) continue;
          placements.push({ i, dir, step });
        }
      }
      if (!placements.length) return null;
      const { i, dir, step } = placements[pick(placements.length)];
      for (let j = 0; j < size; j++) cells[i + j * step] = true;
      fleet.push({ id, size, dir, x: i % cols, y: Math.floor(i / cols) });
    }
    const pool = fleet.slice();
    const order = [];
    while (pool.length) {
      const exits = [];
      for (const bus of pool) {
        for (const dir of [bus.dir, bus.dir + 2]) {
          const test = { ...bus, dir };
          if (!blocker(test, pool) && !blocker(test, barriers)) exits.push({ bus, dir });
        }
      }
      if (!exits.length) return null;
      const { bus, dir } = exits[pick(exits.length)];
      bus.dir = dir;
      pool.splice(pool.indexOf(bus), 1);
      order.push(bus);
    }
    if (level >= 81) {
      const hidden = shuffle(fleet.filter(bus => blocker(bus, fleet)));
      for (const bus of hidden.slice(0, level < 126 ? 3 : 5)) bus.mystery = true;
    }
    if (level >= 101) {
      const tunnels = shuffle(fleet.filter(bus => bus.size === 2 && !bus.mystery));
      tunnels.slice(0, level < 126 ? 2 : 4).forEach((bus, i) => {
        bus.next = { ...bus, id: count + i };
        order.splice(order.indexOf(bus) + 1, 0, bus.next);
      });
    }
    const queue = [];
    const routes = [];
    // Wider batches separate riders from the buses that can reach them.
    const batch = level < 4 ? 1 : level < 6 ? 2 : level < 11 ? 3 : level < 41 ? 5 : level < 126 ? 6 : 8;
    while (order.length) {
      const group = [];
      for (const bus of order.splice(0, batch)) {
        if (!routes.length) routes.push(...shuffle(Array.from({ length: palette }, (_, i) => i)));
        bus.color = routes.pop();
        group.push(...Array(capacity(bus)).fill(bus.color));
      }
      queue.push(...shuffle(group));
    }
    return { cols, rows, barriers, fleet, bays, riders: queue.splice(0, slots), gate: 0, queue };
  }
  return { chapters, chapterFor, width, height, capacity, blocker, dispatch, board, makeLevel };
})();
if (typeof module !== 'undefined') module.exports = Puzzle;
