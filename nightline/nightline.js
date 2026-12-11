const $ = id => document.getElementById(id);
const colors = ['#57e7ff', '#ff7199', '#ffcf56', '#7df0a1', '#bc94ff', '#ff914c'];
const letters = 'ABCDEF';
const directions = ['right', 'down', 'left', 'up'];
const levelCount = 24;
const capacity = 5;
const slots = 20;
let state, rows, historyStack, speed = 1, phase = 0;

// Only the lead cell needs a straight line to the edge.
function blocker(bus, fleet) {
  const horizontal = bus.dir % 2 === 0;
  const forward = bus.dir < 2;
  return fleet.find(other => {
    if (other === bus) return false;
    const w = other.dir % 2 === 0 ? 2 : 1;
    const h = 3 - w;
    if (horizontal) {
      return bus.y >= other.y && bus.y < other.y + h &&
        (forward ? other.x > bus.x : other.x < bus.x);
    }
    return bus.x >= other.x && bus.x < other.x + w &&
      (forward ? other.y > bus.y : other.y < bus.y);
  });
}

function makeLevel(level) {
  let seed = level * 937;
  function pick(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  }
  rows = level <= 4 ? 4 : 6;
  const fleet = [];
  for (let y = 0; y < rows; y += 2) {
    for (let x = 0; x < 6; x += 2) {
      const vertical = pick(2);
      for (let i = 0; i < 2; i++) {
        fleet.push({ x: x + vertical * i, y: y + (1 - vertical) * i, dir: vertical });
      }
    }
  }

  // Peel from the outside in. Choose only open exits, so replaying this
  // dispatch order is always a solution, even on the densest boards.
  const pool = fleet.slice();
  const queue = [];
  const palette = Math.min(6, 3 + Math.ceil(level / 4));
  const routes = [];
  while (pool.length) {
    const exits = [];
    for (const bus of pool) {
      for (const dir of [bus.dir, bus.dir + 2]) {
        const candidate = { ...bus, dir };
        if (!blocker(candidate, pool)) exits.push({ bus, dir });
      }
    }
    const { bus, dir } = exits[pick(exits.length)];
    pool.splice(pool.indexOf(bus), 1);
    bus.dir = dir;
    if (!routes.length) {
      for (let color = 0; color < palette; color++) routes.push(color);
    }
    bus.color = routes.splice(pick(routes.length), 1)[0];
    queue.push(...Array(capacity).fill(bus.color));
  }
  // Mix riders in small groups without separating a bus from its last seat.
  const group = level <= 2 ? 5 : level <= 8 ? 10 : 15;
  for (let i = 0; i < queue.length; i++) {
    const j = i - pick(i % group + 1);
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return { fleet, bays: Array(4).fill(null), riders: queue.splice(0, slots), queue, gate: 0 };
}

function busArt(bus, parked = false) {
  const angle = parked ? 0 : bus.dir * 90;
  const paint = colors[bus.color];
  return `<svg aria-hidden="true" viewBox="0 0 120 60" style="transform:rotate(${angle}deg)">
    <rect x="18" y="3" width="84" height="54" rx="8" fill="#04091a"/>
    <rect x="4" y="6" width="112" height="48" rx="12" fill="${paint}"/>
    <rect x="6" y="8" width="108" height="44" rx="10" stroke="white" stroke-opacity=".46" stroke-width="2" fill="none"/>
    <path d="M18 13h67 M18 47h67" stroke="#162342" stroke-width="6" stroke-dasharray="14 4"/>
    <path d="M94 12 Q115 30 94 48 L104 47 Q116 30 104 13Z" fill="#162342"/>
    <g transform="rotate(${-angle} 34 30)"><text x="34" y="38" fill="#101834" font-size="23">${letters[bus.color]}</text></g>
    <path d="M56 30H85 M75 21L85 30 75 39" fill="none" stroke="#101834" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function renderLot() {
  $('lot').replaceChildren();
  $('lot').style.setProperty('--rows', rows);
  $('remaining').textContent = `${state.fleet.length} left`;
  for (const bus of state.fleet) {
    const button = document.createElement('button');
    const vertical = bus.dir % 2;
    button.className = vertical ? 'bus vertical' : 'bus';
    Object.assign(button.style, {
      left: `${100 * bus.x / 6}%`, top: `${100 * bus.y / rows}%`,
      width: `${100 * (2 - vertical) / 6}%`, height: `${100 * (1 + vertical) / rows}%`
    });
    button.innerHTML = busArt(bus);
    button.setAttribute('aria-label', `Bus ${letters[bus.color]}, ${directions[bus.dir]}${blocker(bus, state.fleet) ? ', blocked' : ''}`);
    button.onclick = () => dispatch(bus, button);
    $('lot').append(button);
  }
}

function dispatch(bus, button) {
  const bay = state.bays.indexOf(null);
  if (bay < 0) return updateStation();
  const obstacle = blocker(bus, state.fleet);
  if (obstacle) {
    $('status').textContent = `Path blocked by bus ${letters[obstacle.color]}. Clear the arrow’s path first.`;
    $('lot').children[state.fleet.indexOf(obstacle)].animate(
      [{ background: '#ff5577' }, { background: 'transparent' }], 650);
    return;
  }
  historyStack.push(structuredClone(state));
  const keyboard = button.matches(':focus-visible');
  const start = button.getBoundingClientRect();
  state.fleet.splice(state.fleet.indexOf(bus), 1);
  state.bays[bay] = { ...bus, seats: capacity };
  renderLot();
  updateStation();
  const target = $('bays').children[bay];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const end = target.getBoundingClientRect();
    target.animate([{ transform: `translate(${start.x - end.x}px,${start.y - end.y}px)` }, { transform: 'none' }], 260);
  }
  if (keyboard) $('lot').querySelector('button')?.focus();
}

function updateStation() {
  const { bays, riders, queue, fleet } = state;
  const left = queue.length + riders.filter(c => c !== null).length;
  $('count').textContent = left;
  $('undo').disabled = !historyStack.length;
  $('bays').innerHTML = bays.map((bus, i) => bus ?
    `<div class="bay loaded" style="--paint:${colors[bus.color]}" aria-label="Bus ${letters[bus.color]}">${busArt(bus, true)}${bus.seats} free</div>` :
    `<div class="bay">0${i + 1}</div>`).join('');
  const moving = bays.some(bus => bus && riders.includes(bus.color));
  let message = 'Tap a bus with a clear exit. Match the riders on the loop.';
  if (!left) message = 'All aboard! Level cleared.';
  else if (!bays.includes(null) && !moving) message = 'Gridlock! No matching riders. Undo or restart.';
  else if (!bays.includes(null)) message = 'Bays full. Waiting for a bus to depart…';
  else if (!fleet.length) message = 'Last pickups…';
  else if (moving) message = 'Boarding at the gate. Full buses leave automatically.';
  else if (bays.some(Boolean)) message = 'No matches in the bays. Send a bus that matches the loop.';
  $('status').textContent = message;
  $('next').hidden = !!left;
  $('next').textContent = +$('level').value === levelCount ? 'Play again' : 'Next level →';
}

const rail = $('rail');
const length = rail.getTotalLength();
const people = Array.from({ length: slots }, () => {
  const person = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  person.innerHTML = `<path d="M-10 15V7Q-10 -3 0 -3T10 7V15Z" stroke="#0a1029" stroke-width="2"/>
    <circle cy="-9" r="7.5" stroke="#0a1029" stroke-width="2"/><text y="12" font-size="13" fill="#0a1029"></text>`;
  $('riders').append(person);
  return person;
});

function drawRiders() {
  people.forEach((person, i) => {
    const color = state.riders[i];
    person.style.display = color === null ? 'none' : '';
    if (color === null) return;
    const distance = (state.gate - i + slots + phase) % slots;
    const p = rail.getPointAtLength(length * distance / slots);
    person.setAttribute('transform', `translate(${p.x},${p.y})`);
    if (person.getAttribute('fill') !== colors[color]) {
      person.setAttribute('fill', colors[color]);
      person.lastElementChild.textContent = letters[color];
    }
  });
}

function board() {
  state.gate = (state.gate + 1) % slots;
  const index = state.bays.findIndex(bus => bus && bus.color === state.riders[state.gate]);
  if (index === -1) return;
  state.riders[state.gate] = state.queue.shift() ?? null;
  const bus = state.bays[index];
  if (--bus.seats === 0) state.bays[index] = null;
  updateStation();
  $('bays').children[index].animate([
    { backgroundColor: colors[bus.color] + '80' }, { backgroundColor: 'transparent' }
  ], 200);
}

let previous = 0;
function tick(now) {
  if (!$('next').hidden || document.querySelector('dialog').open) {
    previous = now;
  } else {
    phase += Math.min(now - previous, 80) * speed / 210;
    previous = now;
    if (phase >= 1) {
      phase--;
      board();
    }
    drawRiders();
  }
  requestAnimationFrame(tick);
}

function restore(snapshot) {
  state = snapshot;
  phase = 0;
  renderLot();
  updateStation();
  drawRiders();
}
function restart() {
  historyStack = [];
  restore(makeLevel(+$('level').value));
  try { localStorage.setItem('nightline-level', $('level').value); } catch { /* private browsing */ }
}
for (let i = 1; i <= levelCount; i++) $('level').add(new Option(`Level ${i}`, i));
try {
  const saved = Number(localStorage.getItem('nightline-level'));
  if (Number.isInteger(saved) && saved > 0 && saved <= levelCount) $('level').value = saved;
} catch { /* storage unavailable */ }
$('level').onchange = restart;
$('reset').onclick = restart;
$('undo').onclick = () => restore(historyStack.pop());
$('next').onclick = () => {
  $('level').value = +$('level').value % levelCount + 1;
  restart();
};
$('speed').onclick = () => {
  speed = speed === 1 ? 3 : 1;
  $('speed').textContent = `${speed}×`;
  $('speed').setAttribute('aria-pressed', speed === 3);
};
$('help').onclick = () => document.querySelector('dialog').showModal();
restart();
requestAnimationFrame(tick);
