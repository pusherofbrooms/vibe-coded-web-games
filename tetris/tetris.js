(() => {
  const el = id => document.getElementById(id);
  const draw = createRenderer(el('playfield'),el('hold'),el('next'));
  const modes = document.querySelectorAll('[data-mode]');
  const descriptions = {
    classic:'Clear lines to level up', sprint:'Clear 40 lines as fast as you can', rush:'Score as much as you can in 90 seconds'
  };
  const records = {};
  const held = new Map();
  let game, state, last, audio, sound = false, previousEffect, bonusUntil;
  const format = ms => `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${Math.floor(ms/100)%10}`;
  let assist = false;
  try { assist = localStorage.getItem('arcade.tetris.assist') === 'true'; } catch {}
  // Existing records were earned with all assists enabled.
  const recordKey = mode => `arcade.tetris.best.${mode}${assist ? '' : '.solo'}`;
  el('assist').onclick = () => {
    assist = !assist;
    try { localStorage.setItem('arcade.tetris.assist',assist); } catch {}
    reset(game.mode);
  };

  function tone(hz, delay = 0) {
    if (!sound || !audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    const start = audio.currentTime + delay;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(.06,start);
    gain.gain.exponentialRampToValueAtTime(.001,start+.13);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start+.14);
  }
  el('sound').onclick = () => {
    if (!audio && window.AudioContext) audio = new AudioContext();
    sound = !sound && !!audio;
    if (sound) audio.resume();
    el('sound').textContent = sound ? 'Sound on' : 'Sound off';
    el('sound').setAttribute('aria-pressed',sound);
    tone(660);
  };

  function update() {
    const {mode,effect,score,lines,level,elapsed} = game;
    const sprint = mode === 'sprint';
    const key = recordKey(mode);
    if (effect && previousEffect !== effect) {
      previousEffect = effect;
      tone(effect.points ? 523 : 160);
      if (effect.points) {
        tone(784,.08);
        if (effect.levelUp) tone(1046,.16);
        el('bonus').textContent = [effect.levelUp && `Level ${level}`, game.combo > 1 && `${game.combo}× combo`, `+${effect.points}`].filter(Boolean).join('\n');
        bonusUntil = elapsed + 750;
      }
    }
    if (game.result && state !== 'over') {
      state = 'over';
      held.clear();
      const best = records[key];
      const improved = sprint ? lines >= 40 && (!best || elapsed < best) : score > best;
      if (improved) {
        records[key] = sprint ? elapsed : score;
        try { localStorage.setItem(key,records[key]); } catch {}
      }
      el('cover').textContent = game.result + (improved ? '\nNew best!' : '');
    }
    el('score').textContent = score;
    el('best').textContent = records[key] ? (sprint ? format(records[key]) : records[key]) : '—';
    el('level').textContent = level;
    el('lines').textContent = sprint ? `${lines}/40` : lines;
    el('clock').hidden = mode === 'classic';
    el('time').textContent = format(sprint ? elapsed : 90000-elapsed);
    el('reset-game').textContent = state === 'ready' ? 'Start' : 'Restart';
    el('pause').disabled = state === 'ready' || state === 'over';
    el('pause').textContent = state === 'paused' ? 'Resume' : 'Pause';
    el('assist').disabled = state === 'playing';
    for (const button of modes) button.disabled = state === 'playing';
    if (state !== 'playing' || elapsed >= bonusUntil) el('bonus').textContent = '';
    draw(game);
  }

  function reset(mode, play = false) {
    held.clear();
    if (!play || state !== 'ready') game = new FallingBlocks(mode,assist);
    const key = recordKey(mode);
    try { records[key] ??= Number(localStorage.getItem(key)) || 0; } catch {}
    el('assist').textContent = assist ? 'Assist on' : 'Assist off';
    el('assist').setAttribute('aria-pressed',assist);
    el('hold').parentElement.hidden = !assist;
    document.querySelector('[data-action="hold"]').hidden = !assist;
    el('next').height = assist ? 300 : 100;
    state = play ? 'playing' : 'ready';
    last = performance.now();
    for (const button of modes) button.setAttribute('aria-pressed',button.dataset.mode === mode);
    el('cover').textContent = play ? '' : descriptions[mode] + '\nPress Start or Space';
    update();
  }
  function start() { reset(game.mode,true); }
  function pause() {
    if (!['playing','paused'].includes(state)) return;
    held.clear();
    state = state === 'playing' ? 'paused' : 'playing';
    last = performance.now();
    el('cover').textContent = state === 'paused' ? 'Paused\nChanging mode or Assist ends this run.' : '';
    update();
  }
  for (const button of modes) button.onclick = () => {
    if (button.dataset.mode !== game.mode) reset(button.dataset.mode);
  };
  el('reset-game').onclick = start;
  el('pause').onclick = pause;
  window.addEventListener('blur',() => { if (state === 'playing') pause(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden && state === 'playing') pause(); });

  function press(id,action) {
    if (state !== 'playing') return;
    if (['left','right','down'].includes(action)) {
      held.set(id,{action,next:performance.now() + (action === 'down' ? 45 : 155)});
    }
    if (game.act(action) && ['cw','ccw','hold'].includes(action)) tone(360);
    update();
  }
  const keys = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'down',KeyS:'down',
    ArrowUp:'cw',KeyW:'cw',KeyX:'cw',KeyZ:'ccw',KeyC:'hold',Space:'drop'};
  window.addEventListener('keydown',e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (['Enter','Space'].includes(e.code) && e.target.matches('button,a,summary')) return;
    if (!keys[e.code] && !['Enter','KeyP'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyP') pause();
    else if (['ready','over'].includes(state) && ['Enter','Space'].includes(e.code)) start();
    else if (keys[e.code]) press(e.code,keys[e.code]);
  });
  window.addEventListener('keyup',e => held.delete(e.code));
  document.addEventListener('click',e => {
    if (e.target.matches('button') && (e.detail || state === 'playing')) e.target.blur();
  });
  for (const button of document.querySelectorAll('[data-action]')) {
    button.onpointerdown = e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      press(e.pointerId,button.dataset.action);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => held.delete(e.pointerId);
    button.onclick = e => { if (!e.detail) press(null,button.dataset.action); held.delete(null); };
  }

  function frame(now) {
    if (state === 'playing' && now > last) {
      const piece = game.piece, row = piece.row, effect = game.effect;
      const animating = effect && game.elapsed-effect.time < 300;
      const tenth = Math.floor(game.elapsed/100);
      game.tick(now-last);
      last = now;
      let changed = false;
      for (const input of held.values()) {
        if (now >= input.next) {
          input.next = now + (input.action === 'down' ? 35 : 55);
          game.act(input.action);
          changed = true;
        }
      }
      if (changed || animating || game.result || game.piece !== piece || row !== piece.row ||
          tenth !== Math.floor(game.elapsed/100)) update();
    }
    requestAnimationFrame(frame);
  }
  reset('classic');
  requestAnimationFrame(frame);
})();
