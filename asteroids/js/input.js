'use strict';

function flightControls(press, pause) {
  const keys = {ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust', Space: 'fire'};
  const held = new Map();
  const pending = new Set();
  const codeFor = e => e.code || (e.key === ' ' ? 'Space' : e.key);
  function begin(id, action) {
    press(action);
    held.set(id, action);
    // Preserve a tap even when press and release land between frames.
    pending.add(action);
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const code = codeFor(e);
    if (code === 'Space' && e.target.closest?.('button, a')) return;
    if (!keys[code] && code !== 'KeyP') return;
    e.preventDefault();
    if (e.repeat) return;
    if (code === 'KeyP') return pause();
    begin(code, keys[code]);
  });
  window.addEventListener('keyup', e => held.delete(codeFor(e)));
  document.addEventListener('click', e => {
    if (e.detail && e.target.matches('button')) e.target.blur();
  });
  for (const button of document.querySelectorAll('[data-action]')) {
    const action = button.dataset.action;
    button.oncontextmenu = e => e.preventDefault();
    button.onpointerdown = e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      begin(e.pointerId, action);
    };
    button.onlostpointercapture = e => held.delete(e.pointerId);
    button.onclick = e => {
      if (e.detail) return;
      begin(button, action);
      setTimeout(() => held.delete(button), 100);
    };
  }
  return {
    clear() {
      held.clear();
      pending.clear();
    },
    read() {
      const input = {left: false, right: false, thrust: false, fire: false};
      for (const action of held.values()) input[action] = true;
      for (const action of pending) input[action] = true;
      pending.clear();
      return input;
    }
  };
}
