'use strict';

const el = id => document.getElementById(id);
const canvas = el('playfield');
const view = renderer(canvas);
const tabs = document.querySelectorAll('[data-mode]');
let game, best, recordKey, audio;
let paused = false, sound = false;
const held = new Set();
let target = null;

function reset(mode) {
  game = newGame(mode);
  paused = false;
  target = null;
  held.clear();
  recordKey = `breakout.best.${mode}`;
  best = 0;
  try { best = Number(localStorage.getItem(recordKey)) || 0; } catch { /* Storage optional. */ }
  for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.mode === mode);
  el('powers').hidden = game.classic;
  el('rules').textContent = game.classic
    ? 'Endless walls, faster each round. No power-ups, just angles and timing.'
    : 'Clear six stages. Chain breaks before a paddle hit for up to 5× points. Striped bricks take two hits.';
  sync();
}

function sync() {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem(recordKey, best); } catch { /* Keep the session record. */ }
  }
  const ended = ['lost', 'won'].includes(game.state);
  const playing = game.state === 'playing';
  const started = playing || game.lives < 3 || game.level > 1;
  const stage = game.classic ? `Wall ${game.level}` : `${game.level}/${stages.length} · ${stages[game.level - 1]}`;
  const hint = paused ? 'Paused' : ended ? `${game.score} points` : playing ? `${game.bricks.filter(b => b.hp).length} bricks left` : 'Tap or press Space to launch';
  const labels = {
    score: game.score, best, lives: game.lives, level: game.level,
    combo: game.combo > 1 ? `×${game.combo}` : '—',
    pause: paused ? 'Resume' : 'Pause', status: `${stage} · ${hint}`,
    title: paused ? 'Paused' : game.state === 'won' ? 'All stages clear!' : 'Game over',
    launch: playing ? 'In play' : 'Launch',
  };
  for (const [id, value] of Object.entries(labels)) {
    if (el(id).textContent !== String(value)) el(id).textContent = value;
  }
  el('overlay').hidden = !paused && !ended;
  el('resume').hidden = !paused;
  el('pause').disabled = ended || !started;
  el('launch').disabled = playing || paused || ended;
  for (const tab of tabs) tab.disabled = started && !ended;
}

function togglePause() {
  if (el('pause').disabled) return;
  paused = !paused;
  target = null;
  held.clear();
  sync();
}

function start() {
  if (paused) return togglePause();
  if (['lost', 'won'].includes(game.state)) reset(game.classic ? 'classic' : 'arcade');
  launch(game);
  sync();
}

function tone(frequency) {
  if (!sound || !audio) return;
  const osc = audio.createOscillator(), volume = audio.createGain();
  osc.frequency.value = frequency;
  volume.gain.setValueAtTime(.065, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .13);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + .14);
}

function effect(event, object) {
  if (event === 'brick') view.burst(object);
  if (event === 'clear' || event === 'miss') target = null;
  tone({brick: 360 + game.combo * 70, bounce: 240, catch: 880, miss: 105, clear: 1100}[event]);
  sync();
}

el('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  el('sound').textContent = sound ? 'Sound on' : 'Sound off';
  el('sound').setAttribute('aria-pressed', sound);
  tone(660);
};
el('pause').onclick = el('resume').onclick = togglePause;
el('restart').onclick = () => reset(game.classic ? 'classic' : 'arcade');
el('launch').onclick = start;
for (const tab of tabs) tab.onclick = () => reset(tab.dataset.mode);

// Pointer clicks shouldn't leave Space bound to the last clicked button.
document.addEventListener('click', e => {
  if (e.detail && e.target.matches('button')) e.target.blur();
});
const keys = new Set(['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD']);
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (keys.has(e.code)) {
    e.preventDefault();
    held.add(e.code);
    target = null;
  } else if (e.code === 'Space' || e.code === 'KeyP') {
    if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
    e.preventDefault();
    if (!e.repeat) e.code === 'Space' ? start() : togglePause();
  }
});
window.addEventListener('keyup', e => held.delete(e.code));
window.addEventListener('blur', () => {
  held.clear();
  if (!paused && game.state === 'playing') togglePause();
});

for (const id of ['left', 'right']) {
  const button = el(id);
  button.onpointerdown = e => {
    button.setPointerCapture(e.pointerId);
    held.add(id);
    target = null;
  };
  button.onlostpointercapture = () => held.delete(id);
  button.onclick = e => {
    if (!e.detail) target = game.x + (id === 'left' ? -40 : 40);
  };
}
function steer(e) {
  const rect = canvas.getBoundingClientRect();
  target = (e.clientX - rect.left) * W / rect.width;
}
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  steer(e);
  start();
};
canvas.onpointermove = e => {
  if (e.pointerType === 'mouse' || canvas.hasPointerCapture(e.pointerId)) steer(e);
};

let previous = 0;
function frame(now) {
  const dt = Math.min((now - previous) / 1000, .05);
  previous = now;
  if (!paused) {
    const left = held.has('left') || held.has('ArrowLeft') || held.has('KeyA');
    const right = held.has('right') || held.has('ArrowRight') || held.has('KeyD');
    step(game, dt, target ?? game.x + (right - left) * 500 * dt, effect);
    view.draw(game, dt);
  }
  requestAnimationFrame(frame);
}
reset('arcade');
requestAnimationFrame(frame);
