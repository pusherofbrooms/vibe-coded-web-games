const { WIDTH, SKIER_Y, MISS_LIMIT, createCourse, carve, judgeGate, nextMissStreak } = SlalomCourse;

const $ = (id) => document.getElementById(id);
const canvas = $('slalom-canvas');
const ctx = canvas.getContext('2d');
const height = canvas.height;
const reset = $('reset-game');
const pause = $('toggle-pause');
const keys = new Set();
const pointers = new Map();
const steering = new Map([['ArrowLeft', -1], ['KeyA', -1], ['ArrowRight', 1], ['KeyD', 1]]);
const mod = (value, period) => ((value % period) + period) % period;
const initialSpeed = 164;

let mode = 'ready';
let nextSection, gates, trees, x, velocity, distance, bonus, cleared, missed, missStreak, tracks, feedback;
let lastFrame = 0;
let speed = initialSpeed;
const hud = { score: $('score'), speed: $('speed'), gates: $('gates'), misses: $('miss-streak') };
const status = $('status');

function fillCourse() {
  while (!gates.length || gates.at(-1).at < distance + height - SKIER_Y + 80) {
    const section = nextSection();
    gates.push(section.gate);
    trees.push(...section.trees);
  }
}

function prepare() {
  nextSection = createCourse();
  gates = [];
  trees = [];
  tracks = [];
  x = WIDTH / 2;
  velocity = distance = bonus = cleared = missed = missStreak = 0;
  speed = initialSpeed;
  feedback = null;
  fillCourse();
  updateHud();
}

function updateHud() {
  const values = {
    score: String(Math.max(0, Math.floor(distance * 0.08 + bonus))),
    speed: String(Math.round(speed)),
    gates: `${cleared}/${cleared + missed}`,
    misses: `${missStreak}/${MISS_LIMIT}`,
  };
  for (const key of Object.keys(values)) {
    if (hud[key].textContent !== values[key]) hud[key].textContent = values[key];
  }
  hud.misses.classList.toggle('miss-warning', missStreak >= MISS_LIMIT - 1);
}

function setMode(next, message) {
  mode = next;
  status.textContent = message;
  reset.textContent = mode === 'running' || mode === 'paused' ? 'Restart' : 'Start';
  pause.textContent = mode === 'paused' ? 'Resume' : 'Pause';
  pause.disabled = mode !== 'running' && mode !== 'paused';
}

function start() {
  prepare();
  setMode('running', 'Aim between the flagged poles. Release early to settle your turn.');
}

function togglePause() {
  if (mode === 'running') setMode('paused', 'Paused.');
  else if (mode === 'paused') setMode('running', 'Follow the highlighted gate.');
}

function step(dt) {
  const held = [...keys].map((key) => steering.get(key)).concat([...pointers.values()]);
  const direction = Number(held.includes(1)) - Number(held.includes(-1));
  const previousX = x;
  const previousDistance = distance;
  ({ x, velocity } = carve(x, velocity, direction, dt));
  speed = Math.min(300, initialSpeed + distance / 60);
  distance += speed * dt;

  if (!tracks.length || distance - tracks.at(-1).at >= 5) tracks.push({ x, at: distance });
  tracks = tracks.filter((point) => point.at >= distance - SKIER_Y - 8);

  const gate = gates.find((candidate) => !candidate.result);
  const result = judgeGate(gate, previousDistance, distance, previousX, x);
  if (result) {
    gate.result = result;
    const streak = nextMissStreak(missStreak, result);
    missStreak = streak.count;
    if (result === 'clear') {
      cleared += 1;
      bonus += 130;
    } else {
      missed += 1;
      bonus -= 50;
    }
    if (streak.ended) {
      setMode('ended', `${MISS_LIMIT} gates missed in a row. Press Start or Space to try again.`);
    } else {
      const message = { clear: 'GATE CLEAR  +130', miss: 'GATE MISSED  −50', clip: 'POLE CLIPPED  −50' }[result];
      feedback = { message, color: result === 'clear' ? '#a7ffe5' : '#ffbac9', until: distance + 160 };
      status.textContent = missStreak === MISS_LIMIT - 1 ? `${message}. Clear the next gate to stay in.` : message;
    }
  }

  gates = gates.filter((gate) => gate.at >= distance - SKIER_Y - 60);
  trees = trees.filter((tree) => tree.at >= distance - SKIER_Y - 80);
  fillCourse();
  updateHud();
}

const screenY = (at) => SKIER_Y + at - distance;
const snow = ctx.createLinearGradient(0, 0, WIDTH, height);
snow.addColorStop(0, '#b5ccdf');
snow.addColorStop(0.32, '#ecf5fb');
snow.addColorStop(0.7, '#d5e7f3');
snow.addColorStop(1, '#a8c7de');
const flecks = Array.from({ length: 100 }, (_, i) => ({
  x: mod(i * 193.17, WIDTH), y: mod(i * 87.91, height), length: 2 + i % 8,
}));

function drawTerrain() {
  ctx.fillStyle = snow;
  ctx.fillRect(0, 0, WIDTH, height);
  for (const side of [0, WIDTH]) {
    ctx.beginPath();
    ctx.moveTo(side, 0);
    for (let y = 0; y <= height; y += 8) {
      const at = distance + y - SKIER_Y;
      const inset = 28 + 13 * Math.sin(at / 109 + side) + 7 * Math.sin(at / 45);
      ctx.lineTo(side === 0 ? inset : WIDTH - inset, y);
    }
    ctx.lineTo(side, height);
    ctx.closePath();
    ctx.fillStyle = '#5389b426';
    ctx.fill();
  }
  const firstRow = Math.floor((distance - SKIER_Y - 45) / 68);
  for (let row = firstRow; screenY(row * 68) < height + 45; row++) {
    const y = screenY(row * 68);
    ctx.beginPath();
    for (let px = -8; px <= WIDTH + 8; px += 8) {
      const contour = y + Math.sin(px / 84 + row * 0.38) * 15 + Math.cos(px / 40 - row * 0.2) * 5;
      if (px === -8) ctx.moveTo(px, contour);
      else ctx.lineTo(px, contour);
    }
    ctx.strokeStyle = row % 3 === 0 ? '#719cba38' : '#ffffff76';
    ctx.lineWidth = row % 3 === 0 ? 2 : 3;
    ctx.stroke();
  }
  flecks.forEach((fleck) => {
    const y = mod(fleck.y - distance, height);
    ctx.fillStyle = fleck.length > 6 ? '#779bb539' : '#ffffff9a';
    ctx.fillRect(fleck.x, y, 1.5, fleck.length);
  });
  for (const side of [-5, 5]) {
    ctx.beginPath();
    tracks.forEach((point, i) => {
      if (i === 0) ctx.moveTo(point.x + side, screenY(point.at));
      else ctx.lineTo(point.x + side, screenY(point.at));
    });
    ctx.lineTo(x + side, SKIER_Y);
    ctx.strokeStyle = '#4e79994f';
    ctx.lineWidth = 1.6;
    if (tracks.length) ctx.stroke();
  }
}

function ellipse(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(tree) {
  const { x, radius: r } = tree;
  const y = screenY(tree.at);
  ellipse(x + 10, y + 4, r * 1.45, r * 0.53, '#284d7135');
  ctx.fillStyle = '#735747';
  ctx.fillRect(x - 3, y - 12, 6, 17);
  for (let layer = 0; layer < 3; layer++) {
    const top = y - r * (2.5 + layer * 0.64);
    const spread = r * (1.24 - layer * 0.23);
    const bottom = top + r * 2.15;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + spread, bottom);
    ctx.quadraticCurveTo(x, bottom + 7, x - spread, bottom);
    ctx.closePath();
    ctx.fillStyle = ['#214f56', '#2b666a', '#397a76'][layer];
    ctx.fill();
    ctx.strokeStyle = '#d9f1f2b5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - spread * 0.8, bottom - 4);
    ctx.lineTo(x, bottom);
    ctx.lineTo(x + spread * 0.56, bottom - 2);
    ctx.stroke();
  }
}

function drawGate(gate, next) {
  const y = screenY(gate.at);
  const { center, half, color } = gate;
  ctx.save();
  ctx.globalAlpha = gate.result ? 0.36 : next ? 1 : 0.72;
  if (next) {
    ctx.fillStyle = '#51edca58';
    ctx.fillRect(center - half, y - 11, half * 2, 22);
    ctx.fillStyle = '#166453';
    ctx.beginPath();
    ctx.moveTo(center - 8, y - 23);
    ctx.lineTo(center + 8, y - 23);
    ctx.lineTo(center, y - 13);
    ctx.fill();
  }
  ctx.strokeStyle = next ? '#176f64' : '#456780';
  ctx.lineWidth = next ? 2.5 : 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(center - half, y);
  ctx.lineTo(center + half, y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const side of [-1, 1]) {
    const poleX = center + side * half;
    ellipse(poleX + 3, y + 2, 7, 3, '#284d714d');
    ctx.fillStyle = '#293f55';
    ctx.fillRect(poleX - 2, y - 25, 4, 26);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(poleX, y - 29);
    ctx.lineTo(poleX + side * 16, y - 25);
    ctx.lineTo(poleX + side * 16, y - 15);
    ctx.lineTo(poleX, y - 18);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkier() {
  ellipse(x + 4, SKIER_Y + 2, 17, 9, '#24446b45');
  ctx.save();
  ctx.translate(x, SKIER_Y);
  ctx.rotate(-velocity / 510);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#173954';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (const offset of [-6, 6]) {
    ctx.moveTo(offset, -13);
    ctx.lineTo(offset, 15);
  }
  ctx.stroke();
  ellipse(0, -3, 10, 10, '#d82f58');
  ellipse(0, 4, 6, 6, '#182c4c');
  ellipse(0, 6, 5, 2, '#75ffe7');
  ctx.restore();
}

function label(title, subtitle, y) {
  ctx.fillStyle = '#101e38ed';
  ctx.fillRect(80, y, WIDTH - 160, subtitle ? 74 : 36);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b5ffef';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(title, WIDTH / 2, y + 24);
  if (subtitle) {
    ctx.fillStyle = '#eefaff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(subtitle, WIDTH / 2, y + 50);
  }
}

function draw() {
  drawTerrain();
  const nextGate = gates.find((gate) => !gate.result);
  // Draw from back to front using the contact point on the slope.
  const objects = [...trees.map((tree) => ({ at: tree.at, draw: () => drawTree(tree) })),
    ...gates.map((gate) => ({ at: gate.at, draw: () => drawGate(gate, gate === nextGate) })),
    { at: distance, draw: drawSkier }];
  objects.sort((a, b) => a.at - b.at).forEach((object) => object.draw());
  if (mode === 'ready') label('SLALOM', 'Press Start or Space', 66);
  else if (mode === 'paused') label('PAUSED', 'Press P or Resume', 66);
  else if (mode === 'ended') label('RUN OVER', `${MISS_LIMIT} gates missed in a row · Start or Space to retry`, 66);
  else if (missStreak === MISS_LIMIT - 1) label('LAST CHANCE', 'Clear the next gate to stay in', 30);
  else if (feedback && distance < feedback.until) {
    ctx.fillStyle = '#101e38ed';
    ctx.fillRect(154, 30, 212, 36);
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = feedback.color;
    ctx.fillText(feedback.message, WIDTH / 2, 53);
  }
}

function frame(time) {
  const dt = lastFrame ? Math.min(0.05, (time - lastFrame) / 1000) : 0;
  lastFrame = time;
  if (mode === 'running' && dt > 0) step(dt);
  draw();
  requestAnimationFrame(frame);
}

reset.addEventListener('click', start);
pause.addEventListener('click', togglePause);
$('back-button').addEventListener('click', () => { window.location.href = '../index.html'; });
window.addEventListener('keydown', (event) => {
  if (steering.has(event.code)) {
    event.preventDefault();
    keys.add(event.code);
  } else if (event.code === 'KeyP' && !event.repeat) {
    togglePause();
  } else if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    if (!event.repeat && (mode === 'ready' || mode === 'ended')) start();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  pointers.clear();
  if (mode === 'running') togglePause();
});
for (const button of document.querySelectorAll('.touch-controls button')) {
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, button.dataset.action === 'left' ? -1 : 1);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, (event) => pointers.delete(event.pointerId));
  }
}

prepare();
setMode('ready', 'Press Start or Space to play.');
requestAnimationFrame(frame);
