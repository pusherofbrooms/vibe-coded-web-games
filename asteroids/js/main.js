'use strict';

let game, state, best, audio;
let sound = false;
const controls = flightControls(action => {
  if (action === 'fire' && (state === 'ready' || state === 'over')) start();
}, togglePause);

function tone(hz, duration = .12) {
  if (!sound) return;
  const osc = audio.createOscillator(), gain = audio.createGain();
  const now = audio.currentTime;
  osc.frequency.value = hz;
  osc.frequency.exponentialRampToValueAtTime(hz * .45, now + duration);
  gain.gain.setValueAtTime(.055, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(now + duration);
}

function effect(event, body) {
  if (event === 'break') effects.burst(body, body.kind === 'cache' ? '#ffd073' : '#bedbff');
  if (event === 'hit') effects.burst(body, '#ff9862', 48);
  if (event === 'collect') effects.burst(body, '#85ffff');
  tone({break: 165, fire: 730, hit: 90, collect: 1250, wave: 480}[event], event === 'hit' ? .5 : .12);
}

function transition(next) {
  state = next;
  controls.clear();
  showState(game, state);
  updateStats(game, state, best);
  if (state === 'playing') {
    previous = performance.now();
    canvas.focus({preventScroll: true});
  }
}

function select(mode) {
  game = new Flight(mode);
  game.emit = effect;
  best = 0;
  try { best = Number(localStorage.getItem(`asteroids.best.${mode}`)) || 0; } catch { /* Optional storage. */ }
  effects.particles.length = 0;
  transition('ready');
  drawField(game, 0);
  if (matchMedia('(orientation: landscape) and (max-height: 580px)').matches) window.scrollTo(0, 0);
}

function start() {
  if (state !== 'ready') select(game.mode);
  transition('playing');
  tone(480);
}

function togglePause() {
  if (state === 'playing') transition('paused');
  else if (state === 'paused') transition('playing');
}

function leave() {
  controls.clear();
  if (state === 'playing') transition('paused');
}
window.addEventListener('blur', leave);
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
for (const tab of tabs) tab.onclick = () => select(tab.dataset.mode);
element('pause').onclick = element('resume').onclick = togglePause;
element('restart').onclick = start;
element('quit').onclick = () => select(game.mode);
element('sound').onclick = () => {
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  text('sound', sound ? 'Sound on' : 'Sound off');
  element('sound').setAttribute('aria-pressed', sound);
  tone(750);
};

let previous = 0;
function frame(now) {
  const dt = Math.max(0, (now - previous) / 1000);
  previous = now;
  if (state === 'playing') {
    if (dt) game.update(dt, controls.read());
    if (game.score > best) {
      best = game.score;
      try { localStorage.setItem(`asteroids.best.${game.mode}`, best); } catch { /* Session only. */ }
    }
    drawField(game, dt);
    if (game.over) transition('over');
    else updateStats(game, state, best);
  }
  requestAnimationFrame(frame);
}
select('classic');
requestAnimationFrame(frame);
