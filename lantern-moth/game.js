const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const view = gardenView(canvas);
const sound = byId('sound');
const start = byId('start-button');
const overlay = byId('overlay');
const statusText = byId('status');
const keys = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 };
let game = Garden.create();
let best = 0;
let clock = 0;
let lastFrame = performance.now();
let audio;
try { best = Number(localStorage.getItem('lantern-moth.best')) || 0; } catch { /* Session only. */ }

function chime(notes) {
  if (audio?.state !== 'running') return;
  notes.forEach((frequency, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + i * .09;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(.055, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + .14);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + .14);
  });
}

sound.hidden = !window.AudioContext;
sound.onclick = async () => {
  const enable = sound.getAttribute('aria-pressed') !== 'true';
  audio ??= new AudioContext();
  if (enable) await audio.resume();
  else await audio.suspend();
  sound.setAttribute('aria-pressed', enable);
  sound.textContent = enable ? 'Sound on' : 'Sound off';
  chime([523, 784]);
};

function updateUI() {
  if (game.score > best) {
    best = game.score;
    try { localStorage.setItem('lantern-moth.best', best); } catch { /* Session only. */ }
  }
  for (const key of ['score', 'lives', 'level', 'remaining']) byId(key).textContent = game[key];
  byId('best').textContent = best;
  const phase = game.phase;
  const paused = phase === 'paused';
  const over = phase === 'over';
  const playing = phase === 'playing';
  start.disabled = phase === 'caught' || phase === 'clear';
  start.textContent = playing ? 'Pause' : paused ? 'Resume' : over ? 'Retry' : 'Start';
  overlay.hidden = !paused && !over;
  byId('title').textContent = paused ? 'Paused' : 'Lights out';
  byId('summary').textContent = `Garden ${game.level} · ${game.score} points`;
  byId('resume').hidden = over;
  byId('restart').textContent = over ? 'Play again' : 'Restart';
  const messages = {
    ready: 'Steer to start', playing: game.power ? 'Catch the spiders!' : 'Follow the sparks',
    paused: 'Paused', caught: game.lives ? 'Caught! Try again' : 'Caught!',
    clear: 'Garden clear! +500', over: 'Game over',
  };
  if (statusText.textContent !== messages[phase]) statusText.textContent = messages[phase];
}

function steer(dir) {
  const before = game.phase;
  Garden.steer(game, dir);
  if (before !== game.phase) {
    lastFrame = performance.now();
    updateUI();
  }
}

function togglePause() {
  if (game.phase === 'playing') game.phase = 'paused';
  else if (game.phase === 'paused') game.phase = 'playing';
  lastFrame = performance.now();
  updateUI();
}

function restart() {
  game = Garden.create();
  steer(2);
}

start.onclick = () => {
  if (game.phase === 'over') restart();
  else if (game.phase === 'ready') steer(2);
  else togglePause();
};
byId('resume').onclick = togglePause;
byId('restart').onclick = restart;
function pauseOnExit() { if (game.phase === 'playing') togglePause(); }
window.addEventListener('blur', pauseOnExit);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseOnExit(); });
window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  const code = event.code;
  if (code in keys) {
    event.preventDefault();
    if (!event.repeat) steer(keys[code]);
  } else if (code === 'KeyP' && !event.repeat) togglePause();
  else if (code === 'Space' && !event.target.matches('button')) {
    event.preventDefault();
    if (!event.repeat) start.click();
  }
});
for (const button of document.querySelectorAll('[data-dir]')) {
  button.onpointerdown = event => { if (event.button === 0) steer(Number(button.dataset.dir)); };
  button.onclick = event => { if (!event.detail) steer(Number(button.dataset.dir)); };
}
let origin;
canvas.onpointerdown = event => {
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  origin = event;
};
canvas.onpointermove = event => {
  if (origin?.pointerId !== event.pointerId) return;
  const x = event.clientX - origin.clientX, y = event.clientY - origin.clientY;
  if (Math.max(Math.abs(x), Math.abs(y)) < 15) return;
  steer(Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : (y > 0 ? 1 : 3));
  origin = event;
};
canvas.onlostpointercapture = () => { origin = null; };

function frame(now) {
  const elapsed = Math.max(0, Math.min(.1, (now - lastFrame) / 1000));
  lastFrame = now;
  const phase = game.phase;
  if (phase !== 'paused' && phase !== 'over') {
    clock += elapsed;
    const powered = game.power > 0;
    Garden.update(game, elapsed);
    if (game.phase !== phase || powered !== (game.power > 0) || game.events.length) updateUI();
    for (const event of game.events) {
      if (event.kind === '.') chime([game.remaining % 2 ? 660 : 523]);
      else {
        view.effect(event, clock);
        const notes = { '*': [523, 659, 784], catch: [784, 1047], hit: [330, 247, 165], clear: [523, 659, 784, 1047] };
        chime(notes[event.kind]);
      }
    }
    game.events.length = 0;
    byId('power').style.transform = `scaleX(${game.power / game.duration})`;
    view.render(game, clock);
  }
  requestAnimationFrame(frame);
}
updateUI();
requestAnimationFrame(frame);
