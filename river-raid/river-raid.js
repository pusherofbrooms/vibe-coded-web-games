(function () {
  'use strict';

  const { Raid, W, FIELD, PLANE_Y, terrain, screenY, worldY } = globalThis.RiverRaidEngine;

  const canvas = document.getElementById('raid-canvas');
  const ctx = canvas.getContext('2d');
  const game = new Raid();
  const keys = new Set();
  const pointers = new Map();
  const buttons = [...document.querySelectorAll('[data-action]')];
  const start = document.getElementById('reset-game');
  const pause = document.getElementById('toggle-pause');
  const mute = document.getElementById('toggle-mute');
  const bindings = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'fire' };
  let audio, muted = true, last = 0, accumulator = 0;

  // Original tiny bitmap silhouettes, drawn in logical pixels; no external assets.
  const sprites = {
    player: ['000010000', '000010000', '000111000', '000111000', '001111100', '111111111', '000111000', '001101100'],
    tanker: ['00000111000', '00111111100', '11111111111', '01111111110', '00111111100'],
    helicopter: ['11111111111', '00000100000', '00011110000', '11111111110', '10011110000', '00010010000'],
    jet: ['00000100000', '00001100000', '11111111111', '00111111000', '00001100000'],
  };
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function text(value, x, y, color = '#101010', size = 10) {
    ctx.fillStyle = color; ctx.font = `bold ${size}px monospace`; ctx.textAlign = 'center'; ctx.fillText(value, x, y);
  }
  function sprite(name, x, y, color) {
    const rows = sprites[name];
    rows.forEach((row, j) => [...row].forEach((pixel, i) => {
      if (pixel === '1') rect(x - row.length + i * 2, y - rows.length + j * 2, 2, 2, color);
    }));
  }
  function draw() {
    rect(0, 0, W, FIELD, '#438b37');
    for (let y = 0; y < FIELD; y++) {
      const t = terrain(worldY(y, game.distance));
      rect(t.left, y, t.right - t.left, 1, '#284daf');
      if (t.island) rect(160 - t.island, y, t.island * 2, 1, '#438b37');
    }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, FIELD); ctx.clip();
    for (const t of game.targets()) {
      const y = screenY(t.world, game.distance);
      if (t.type === 'bridge') {
        rect(0, y - 5, W, 10, '#999995');
        for (let x = 0; x < W; x += 16) rect(x, y - 1, 8, 2, '#d7cc7c');
        rect(104, y - 6, 4, 12, '#6b4530'); rect(212, y - 6, 4, 12, '#6b4530');
      } else if (t.type === 'fuel') {
        rect(t.x - 12, y - 26, 24, 52, '#d9d9b5');
        rect(t.x - 10, y - 24, 20, 48, '#b72d32');
        for (let i = 0; i < 4; i++) text('FUEL'[i], t.x, y - 14 + i * 11, '#fff5ba', 10);
      } else sprite(t.type, t.x, y, { tanker: '#a93629', helicopter: '#ddddbf', jet: '#e58db0' }[t.type]);
    }
    game.bullets.forEach(b => rect(b.x - 1, screenY(b.world, game.distance) - 3, 2, 6, '#ffff85'));
    if (game.mode === 'dead' || game.mode === 'gameover') {
      text('*', game.x, PLANE_Y + 8, '#ff962e', 30);
    } else sprite('player', game.x, PLANE_Y, '#fff23b');
    ctx.restore();
    rect(0, FIELD, W, 40, '#999995');
    text(String(game.score).padStart(6, '0'), 160, 212, '#faff95', 12);
    text(`LIVES ${game.lives}`, 43, 228, '#141414', 9);
    text('E', 102, 228); text('F', 220, 228);
    rect(112, 219, 98, 10, '#333333');
    rect(114, 221, Math.round(game.fuel * 0.94), 6, game.fuel < 20 ? '#b82521' : '#f3ef7c');
    text(game.refueling ? 'FILL' : 'FUEL', 266, 228, '#141414', 9);
    if (game.mode !== 'playing') {
      rect(46, 76, 228, 43, '#171717');
      const title = { ready: 'RIVER RAID', paused: 'PAUSED', dead: 'AIRCRAFT LOST', gameover: 'GAME OVER' }[game.mode];
      text(title, 160, 92, '#fff23b', 13);
      text(game.mode === 'paused' ? 'P / RESUME' : 'SPACE / START TO FLY', 160, 108, '#ffffff', 9);
    }
  }
  function release() {
    keys.clear();
    const held = [...pointers]; pointers.clear();
    for (const [id, button] of held) if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    buttons.forEach(b => b.classList.remove('is-active'));
  }
  function focusPlayfield() {
    if (game.mode === 'playing') canvas.focus({ preventScroll: true });
  }
  function activate() {
    release();
    if (game.mode === 'dead') game.restart(); else game.reset();
    focusPlayfield();
  }
  function togglePause() { game.pause(); release(); focusPlayfield(); }
  function suspend() { if (game.mode === 'playing') game.pause(); release(); }
  function sound(event) {
    if (muted || !audio || audio.state !== 'running') return;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(event === 'shot' ? 550 : event === 'hit' ? 180 : 80, now);
    oscillator.frequency.exponentialRampToValueAtTime(35, now + 0.12);
    gain.gain.setValueAtTime(0.025, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(); oscillator.stop(now + 0.15);
  }
  start.addEventListener('click', activate);
  pause.addEventListener('click', togglePause);
  mute.addEventListener('click', () => {
    focusPlayfield();
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { mute.textContent = 'Audio unavailable'; mute.disabled = true; return; }
    audio ||= new Audio(); muted = !muted;
    if (!muted) audio.resume().catch(() => {});
    mute.textContent = muted ? 'Sound: Off' : 'Sound: On'; mute.setAttribute('aria-pressed', String(!muted));
  });
  document.getElementById('back-button').addEventListener('click', () => { suspend(); window.location.href = '../index.html'; });
  window.addEventListener('keydown', e => {
    if (e.target.closest?.('button, input, select, textarea')) return;
    if (e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) togglePause(); return; }
    if (!bindings[e.code]) return;
    e.preventDefault();
    if (e.code === 'Space' && ['ready', 'dead', 'gameover'].includes(game.mode)) {
      if (!e.repeat) activate(); return;
    }
    if (game.mode === 'playing') keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  buttons.forEach(button => {
    button.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (game.mode !== 'playing') return;
      pointers.set(e.pointerId, button); button.setPointerCapture(e.pointerId); button.classList.add('is-active');
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (![...pointers.values()].includes(button)) button.classList.remove('is-active');
    };
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('lostpointercapture', end);
  });
  function frame(time) {
    accumulator += Math.min((time - (last || time)) / 1000, 0.05); last = time;
    const input = {};
    keys.forEach(key => { input[bindings[key]] = true; });
    pointers.forEach(button => { input[button.dataset.action] = true; });
    while (accumulator >= 1 / 120) {
      const previous = game.mode; game.step(1 / 120, input); accumulator -= 1 / 120;
      if (game.mode !== previous) release();
    }
    game.events.splice(0).forEach(sound);
    for (const [id, value] of Object.entries({ score: game.score, fuel: `${Math.round(game.fuel)}%`, distance: Math.floor(game.distance), lives: game.lives })) {
      document.getElementById(id).textContent = value;
    }
    pause.disabled = !['playing', 'paused'].includes(game.mode);
    pause.textContent = game.mode === 'paused' ? 'Resume' : 'Pause';
    start.textContent = game.mode === 'dead' ? 'Continue' : ['ready', 'gameover'].includes(game.mode) ? 'Start' : 'Restart';
    const message = game.mode === 'paused' ? 'Paused. Press P or Resume.' : game.mode === 'ready' ? 'Press Start to fly.' : ['dead', 'gameover'].includes(game.mode) ? `${game.message} ${game.lives ? 'Continue from the last crossed bridge.' : 'Start a new mission.'}` : game.refueling ? 'Refueling — slow down to take on more fuel.' : 'Mission active.';
    const status = document.getElementById('status');
    if (status.textContent !== message) status.textContent = message;
    draw(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
