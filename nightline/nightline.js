const $ = id => document.getElementById(id);
const colors = ['#57e7ff', '#ff7199', '#ffcf56', '#7df0a1', '#bc94ff', '#ff914c'];
const letters = 'ABCDEF';
const directions = ['right', 'down', 'left', 'up'];
let state, historyStack, level, phase, railLength;

function route(bus) {
  return bus.mystery && Puzzle.blocker(bus, state.fleet) ? '?' : letters[bus.color];
}

function busArt(bus, parked = false) {
  const angle = parked ? 0 : bus.dir * 90;
  const label = parked ? letters[bus.color] : route(bus);
  const paint = label === '?' ? '#a8b1c9' : colors[bus.color];
  const size = parked ? 2 : bus.size;
  const w = 60 * size;
  const center = size === 1 ? 18 : 34;
  const arrow = size === 1 ? 'M32 30H49 M41 22L49 30 41 38' : `M54 30H${w - 35} m-10 -10 10 10 -10 10`;
  return `<svg aria-hidden="true" viewBox="0 0 ${w} 60" style="transform:rotate(${angle}deg)">
    <rect x="12" y="3" width="${w - 24}" height="54" rx="8" fill="#04091a"/>
    <rect x="4" y="6" width="${w - 8}" height="48" rx="12" fill="${paint}"/>
    <rect x="6" y="8" width="${w - 12}" height="44" rx="10" stroke="white" stroke-opacity=".46" stroke-width="2" fill="none"/>
    <path d="M14 13h${w - 39} M14 47h${w - 39}" stroke="#162342" stroke-width="6" stroke-dasharray="14 4"/>
    ${size === 1 ? '' : `<path transform="translate(${w - 120})" d="M94 12 Q115 30 94 48 L104 47 Q116 30 104 13Z" fill="#162342"/>`}
    <g transform="rotate(${-angle} ${center} 30)"><text x="${center}" y="38" fill="#101834" font-size="23">${label}</text></g>
    <path d="${arrow}" fill="none" stroke="#101834" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function renderLot() {
  const { fleet, cols, rows, barriers } = state;
  const lot = $('lot');
  const focus = document.activeElement;
  lot.replaceChildren();
  lot.style.setProperty('--rows', rows);
  lot.style.setProperty('--cols', cols);
  $('remaining').textContent = `${fleet.length + fleet.filter(b => b.next).length} left`;
  function place(element, item) {
    Object.assign(element.style, {
      left: `${100 * item.x / cols}%`, top: `${100 * item.y / rows}%`,
      width: `${100 * Puzzle.width(item) / cols}%`, height: `${100 * Puzzle.height(item) / rows}%`
    });
    lot.append(element);
  }
  for (const bus of fleet) {
    const button = document.createElement('button');
    button.className = 'bus';
    button.style.setProperty('--span', bus.dir % 2 ? bus.size : 1);
    button.innerHTML = busArt(bus) + (bus.next ? '<span>+1</span>' : '');
    button.setAttribute('aria-label', `Bus ${route(bus)}, ${Puzzle.capacity(bus)} seats, ${directions[bus.dir]}${Puzzle.blocker(bus, fleet) ? ', blocked' : ''}${bus.next ? ', tunnel' : ''}`);
    button.onclick = () => dispatch(bus, button);
    place(button, bus);
  }
  for (const barrier of barriers) {
    const tile = document.createElement('div');
    tile.className = 'barrier';
    place(tile, barrier);
  }
  if (focus.classList.contains('bus')) (lot.querySelector('button') || $('levels')).focus();
}

function dispatch(bus, button) {
  if (!state.bays.includes(null)) return updateStation();
  const obstacle = Puzzle.blocker(bus, state.fleet);
  if (obstacle) {
    $('status').textContent = `Path blocked by bus ${route(obstacle)}. Clear the arrow’s path first.`;
    $('lot').children[state.fleet.indexOf(obstacle)].animate(
      [{ background: '#ff5577' }, { background: 'transparent' }], 650);
    return;
  }
  historyStack.push(structuredClone(state));
  const start = button.getBoundingClientRect();
  const bay = state.bays.indexOf(null);
  Puzzle.dispatch(state, bus);
  renderLot();
  updateStation();
  const target = $('bays').children[bay];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const end = target.getBoundingClientRect();
    target.animate([{ transform: `translate(${start.x - end.x}px,${start.y - end.y}px)` }, { transform: 'none' }], 260);
  }
}

function updateStation() {
  const { bays, riders, queue, fleet } = state;
  const left = queue.length + riders.filter(c => c !== null).length;
  $('count').textContent = left;
  $('undo').disabled = !historyStack.length || !left;
  $('bays').style.gridTemplateColumns = `repeat(${bays.length},1fr)`;
  $('bays').innerHTML = bays.map((bus, i) => bus ?
    `<div class="bay loaded" style="--paint:${colors[bus.color]}" aria-label="Bus ${letters[bus.color]}">${busArt(bus, true)}${bus.seats} free</div>` :
    `<div class="bay">0${i + 1}</div>`).join('');
  const moving = bays.some(bus => bus && riders.includes(bus.color));
  let message = level === 1 ? 'Tap a bus with a clear exit. Match the riders on the loop.' : Puzzle.chapterFor(level).tip;
  if (!left) message = completeLevel();
  else if (!bays.includes(null) && !moving) message = 'Gridlock! No matching riders. Undo or restart.';
  else if (!bays.includes(null)) message = 'Bays full. Waiting for a bus to depart…';
  else if (!fleet.length) message = 'Last pickups…';
  else if (moving) message = 'Boarding at the gate. Full buses leave automatically.';
  else if (bays.some(Boolean)) message = 'No matches in the bays. Send a bus that matches the loop.';
  $('status').textContent = message;
  $('next').hidden = !!left;
  $('next').textContent = level === seeds.length ? 'Home' : 'Next level →';
}

const rail = $('rail');
const oval = rail.getAttribute('d');
const people = Array.from({ length: 20 }, () => {
  const person = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  person.innerHTML = `<path d="M-10 15V7Q-10 -3 0 -3T10 7V15Z" stroke="#0a1029" stroke-width="2"/>
    <circle cy="-9" r="7.5" stroke="#0a1029" stroke-width="2"/><text y="12" font-size="13" fill="#0a1029"></text>`;
  $('riders').append(person);
  return person;
});

function drawRiders() {
  const slots = state.riders.length;
  people.forEach((person, i) => {
    const color = state.riders[i];
    person.style.display = color == null ? 'none' : '';
    if (color == null) return;
    const distance = (state.gate - i + slots + phase) % slots;
    const p = rail.getPointAtLength(railLength * distance / slots);
    person.setAttribute('transform', `translate(${p.x},${p.y})`);
    if (person.getAttribute('fill') !== colors[color]) {
      person.setAttribute('fill', colors[color]);
      person.lastElementChild.textContent = letters[color];
    }
  });
}

let previous = 0;
function tick(now) {
  if (!$('game').hidden && $('next').hidden && !document.querySelector('dialog').open) {
    phase += Math.min(now - previous, 80) * progress.speed / 210;
    if (phase >= 1) {
      phase--;
      const index = Puzzle.board(state);
      if (index >= 0) {
        updateStation();
        $('bays').children[index].animate([
          { backgroundColor: '#ffffff80' }, { backgroundColor: 'transparent' }
        ], 200);
      }
    }
    drawRiders();
  }
  previous = now;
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
  const chapter = Puzzle.chapterFor(level);
  $('chapter').textContent = chapter.name;
  $('levels').textContent = `‹ Level ${level}`;
  rail.setAttribute('d', Puzzle.chapters.indexOf(chapter) % 2 ?
    'M200 178 H70 Q32 178 32 140 V72 Q32 34 70 34 H330 Q368 34 368 72 V140 Q368 178 330 178 Z' : oval);
  railLength = rail.getTotalLength();
  restore(Puzzle.makeLevel(level, seeds[level - 1]));
}
$('reset').onclick = restart;
$('undo').onclick = () => restore(historyStack.pop());
$('help').onclick = () => document.querySelector('dialog').showModal();
requestAnimationFrame(tick);
