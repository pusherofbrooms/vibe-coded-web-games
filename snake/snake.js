const $ = id => document.getElementById(id);
const canvas = $('playfield');
const view = createRenderer(canvas);
const modes = document.querySelectorAll('[data-mode]');
const rules = {
  classic: 'Eat red fruit for 10 points. Avoid walls and your tail. Speed up every 5 fruit.',
  wrap: 'Cross an edge to appear on the opposite side. Watch out for your tail!',
  challenge: 'Avoid purple walls. More appear every 4 reds. Grab gold within 5 seconds for +50!',
};
const n = SnakeGame.size;
const keys = { ArrowUp: -n, ArrowDown: n, ArrowRight: 1, ArrowLeft: -1, KeyW: -n, KeyS: n, KeyD: 1, KeyA: -1 };
const records = {};
let mode = 'classic';
let state = 'ready';
let game, previous, audio, lastFrame, messageTimer;
let accumulator = 0;
let clock = 0;

function tone(frequency, duration = .09, delay = 0) {
  if (!audio || audio.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const at = audio.currentTime + delay;
  oscillator.frequency.value = frequency;
  oscillator.type = 'triangle';
  gain.gain.setValueAtTime(.13, at);
  gain.gain.exponentialRampToValueAtTime(.001, at + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + duration);
}

$('sound').hidden = !window.AudioContext;
$('sound').onclick = async () => {
  if (!audio) audio = new AudioContext();
  else if (audio.state === 'running') {
    await audio.suspend();
    $('sound').textContent = 'Sound off';
    return;
  }
  await audio.resume();
  $('sound').textContent = 'Sound on';
  tone(660);
};

function stats() {
  if (game.score > records[mode]) {
    records[mode] = game.score;
    try { localStorage.setItem(`snake.best.${mode}`, game.score); } catch { /* Session only. */ }
  }
  $('score').textContent = game.score;
  $('best').textContent = records[mode];
  $('speed').textContent = `${game.speed}/s`;
  $('length').textContent = game.body.length;
}

function show(next) {
  state = next;
  const paused = state === 'paused';
  const ready = state === 'ready';
  const finished = state === 'finished';
  $('pause').disabled = !paused && state !== 'playing';
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  $('overlay').hidden = !ready && !paused && !finished;
  $('overlay').classList.toggle('intro', ready);
  $('pauseActions').hidden = !paused;
  $('title').textContent = ready ? 'Snake' : paused ? 'Paused' : game.result;
  $('start').textContent = ready ? 'Start game' : paused ? 'Resume' : 'Play again';
  $('summary').textContent = finished ? `Score ${game.score} · Length ${game.body.length}\nSpeed ${game.speed}/s · Time ${(game.elapsed / 1000).toFixed(1)}s` : '';
  $('notice').textContent = '';
  for (const option of modes) option.disabled = !ready && !finished;
}

function selectMode(value) {
  mode = value;
  if (!(mode in records)) {
    records[mode] = 0;
    try { records[mode] = Number(localStorage.getItem(`snake.best.${mode}`)) || 0; } catch { /* Storage unavailable. */ }
  }
  for (const option of modes) {
    option.setAttribute('aria-pressed', option.dataset.mode === mode);
    if (option.dataset.mode === mode) $('caption').textContent = option.textContent;
  }
  $('rules').textContent = rules[mode];
  game = SnakeGame.create(mode);
  previous = game.body;
  stats();
  show('ready');
}

function start(direction = 1) {
  game = SnakeGame.create(mode, direction);
  previous = game.body;
  accumulator = 0;
  lastFrame = performance.now();
  stats();
  show('playing');
  tone(440);
  tone(660, .12, .08);
}

function pause() {
  if (state === 'playing') show('paused');
  else if (state === 'paused') {
    lastFrame = performance.now();
    show('playing');
  }
}

function steer(direction) {
  if (state === 'ready') start(direction);
  else if (state === 'playing') SnakeGame.turn(game, direction);
}

function announce(text) {
  $('notice').textContent = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { $('notice').textContent = ''; }, 950);
}

function tick() {
  const { score, speed, stage, bonus } = game;
  previous = game.body.slice();
  SnakeGame.step(game);
  if (game.score !== score) {
    stats();
    const gold = game.score - score === 50;
    view.burst(game.body[0], gold ? '#ffdf55' : '#ff487e', clock);
    tone(gold ? 990 : 660);
    tone(gold ? 1320 : 880, .1, .06);
    const messages = [];
    if (gold) messages.push('+50');
    if (game.speed > speed) messages.push('Speed up!');
    if (game.stage > stage) messages.push('New walls!');
    if (game.bonus !== null && bonus !== game.bonus) messages.push('Gold fruit!');
    if (messages.length) announce(messages.join(' · '));
  }
  if (game.result) {
    show('ending');
    const won = game.result === 'Board cleared';
    view.burst(game.body[0], won ? '#beff56' : '#ff487e', clock);
    (won ? [440, 660, 880] : [330, 220, 110]).forEach((note, i) => tone(note, .2, i * .1));
    setTimeout(() => show('finished'), 450);
  }
}

function frame(now) {
  const delta = Math.max(0, Math.min(200, now - lastFrame));
  lastFrame = now;
  if (state !== 'paused') clock += delta;
  if (state === 'playing') {
    SnakeGame.advanceTime(game, delta);
    accumulator += delta;
    while (state === 'playing' && accumulator >= 1000 / game.speed) {
      accumulator -= 1000 / game.speed;
      tick();
    }
  }
  const progress = game.result ? 1 : Math.min(1, accumulator * game.speed / 750);
  view.render(game, previous, progress, clock, state === 'ready');
  requestAnimationFrame(frame);
}

for (const option of modes) option.onclick = () => selectMode(option.dataset.mode);
$('start').onclick = () => state === 'paused' ? pause() : start();
$('restart').onclick = () => start();
$('quit').onclick = () => selectMode(mode);
$('pause').onclick = pause;
window.addEventListener('blur', () => { if (state === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pause(); });
window.addEventListener('keydown', event => {
  const code = event.code;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (keys[code]) {
    event.preventDefault();
    if (!event.repeat) steer(keys[code]);
  } else if (!event.repeat && code === 'KeyP') pause();
  else if (code === 'Space' && (state === 'ready' || state === 'finished')) {
    if (event.target.matches('button:not([aria-pressed=true])')) return;
    event.preventDefault();
    if (!event.repeat) start();
  }
});
for (const button of document.querySelectorAll('[data-key]')) {
  button.onpointerdown = event => {
    if (event.button === 0) steer(keys[button.dataset.key]);
  };
  button.onclick = event => { if (!event.detail) steer(keys[button.dataset.key]); };
}
let origin;
canvas.onpointerdown = event => {
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  origin = event;
};
canvas.onpointermove = event => {
  if (!origin || origin.pointerId !== event.pointerId) return;
  const dx = event.clientX - origin.clientX;
  const dy = event.clientY - origin.clientY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  steer(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * n);
  origin = event;
};
canvas.onlostpointercapture = () => { origin = null; };
selectMode(mode);
lastFrame = performance.now();
requestAnimationFrame(frame);
