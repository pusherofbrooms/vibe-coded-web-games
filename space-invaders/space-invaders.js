const byId = id => document.getElementById(id);
const meter = document.querySelector('meter');
const sources = new Map();

function syncControls() {
  const playing = state.running && !state.paused;
  pauseButton.disabled = !state.running;
  byId('aurora').disabled = byId('patrol').disabled = playing;
  if (meter.value !== reactor.charge) meter.value = reactor.charge;
  const ready = enhanced && reactor.charge === 8 && !reactor.boost;
  if (ready && playing && !byId('powers').classList.contains('ready')) {
    playTone(750, .2, 'triangle');
    setStatus('Reactor full · Choose Boost or Pulse.');
  }
  byId('powers').classList.toggle('ready', ready);
  for (const button of touchButtons) {
    const action = button.dataset.action;
    if (action === 'boost' || action === 'pulse') {
      button.disabled = !playing || reactor.charge < 8 || reactor.boost > 0;
    }
    button.classList.toggle('is-active', Boolean(input[action]));
  }
}

function selectMode(aurora) {
  sources.clear();
  enhanced = aurora;
  state.highScore = loadBest();
  startGame();
  state.running = false;
  resetButton.textContent = 'Start';
  byId('aurora').setAttribute('aria-pressed',aurora);
  byId('patrol').setAttribute('aria-pressed',!aurora);
  byId('powers').hidden = byId('guide').hidden = !aurora;
  setStatus(aurora ? 'Defend the polar base.' : 'Endless formations. No reactor or carriers.');
  syncControls();
  render();
}

function pause() {
  sources.clear();
  pauseGame();
  if (state.paused) setStatus('Paused. Changing mode ends this run.');
  syncControls();
  render();
}

function press(id, action) {
  if (action === 'fire') {
    if (!state.running) {
      sources.clear();
      startGame();
    }
    else if (state.paused) pause();
    spawnPlayerShot();
  }
  if (!state.running || state.paused) return;
  if (action === 'boost' || action === 'pulse') {
    if (enhanced && reactor.spend(action,shields,state.enemyShots)) {
      playTone(640,.3,'triangle');
      setStatus(action === 'boost' ? 'Boost engaged · Hold Fire!' : 'Pulse released · Cover repaired.');
    }
  } else {
    sources.set(id,action);
    input[action] = true;
  }
}

function release(id) {
  const action = sources.get(id);
  sources.delete(id);
  if (action) input[action] = [...sources.values()].includes(action);
}

Object.assign(keyMap,{ KeyB:'boost', KeyE:'pulse' });
window.addEventListener('keydown',event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'Space' && event.target.matches('button')) return;
  if (!keyMap[event.code] && event.code !== 'KeyP') return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === 'KeyP') pause();
  else press(event.code,keyMap[event.code]);
});
window.addEventListener('keyup',event => release(event.code));
window.addEventListener('blur',() => { if (state.running && !state.paused) pause(); });
document.addEventListener('visibilitychange',() => {
  if (document.hidden && state.running && !state.paused) pause();
});
for (const button of touchButtons) {
  button.onpointerdown = event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press(event.pointerId,button.dataset.action);
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = event => release(event.pointerId);
  button.onclick = event => {
    if (!event.detail) {
      const action = button.dataset.action;
      press('keyboard',action);
      if (state.running && !state.paused && (action === 'left' || action === 'right')) {
        player.position.x = clamp(player.position.x + (action === 'left' ? -18 : 18),16,584);
      }
      release('keyboard');
    }
  };
}
document.addEventListener('click',event => {
  if (event.target.matches('button') && (event.detail || state.running)) event.target.blur();
});
resetButton.onclick = () => { sources.clear(); startGame(); syncControls(); };
pauseButton.onclick = pause;
backButton.onclick = () => { location.href = '../index.html'; };
byId('aurora').onclick = () => { if (!enhanced) selectMode(true); };
byId('patrol').onclick = () => { if (enhanced) selectMode(false); };
byId('sound').onclick = () => {
  sound = !sound;
  byId('sound').textContent = sound ? 'Sound on' : 'Sound off';
  byId('sound').setAttribute('aria-pressed',sound);
  playTone(480);
};

// One clock for the lifetime of the page, including restarts.
function frame(now) {
  if (state.running && !state.paused) {
    const dt = state.lastFrameTime ? (now-state.lastFrameTime)/1000 : 0;
    state.lastFrameTime = now;
    state.accumulator += Math.min(.1, dt);
    while (state.running && state.accumulator >= 1/60) {
      update(1/60);
      state.accumulator -= 1/60;
    }
    syncControls();
    render();
  }
  requestAnimationFrame(frame);
}
selectMode(true);
requestAnimationFrame(frame);
