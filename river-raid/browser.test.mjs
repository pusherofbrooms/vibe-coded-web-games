import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';

// Minimal browser contract harness: no DOM or canvas dependency required.
class Element {
  constructor(action) {
    this.dataset = { action }; this.listeners = {}; this.textContent = ''; this.captures = new Set();
    this.classes = new Set(); this.classList = { add: c => this.classes.add(c), remove: c => this.classes.delete(c) };
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, extra = {}) {
    const e = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, target: globalThis.document?.activeElement || this, ...extra };
    (this.listeners[type] || []).forEach(fn => fn(e));
    return e;
  }
  setPointerCapture(id) { this.captures.add(id); }
  hasPointerCapture(id) { return this.captures.has(id); }
  releasePointerCapture(id) { this.captures.delete(id); this.emit('lostpointercapture', { pointerId: id }); }
  focus() { globalThis.document.activeElement = this; }
  closest(selector) { return this.isButton && selector.split(', ').includes('button') ? this : null; }
  setAttribute() {}
}
test('browser wiring: start, repeat-safe pause, blur, touch capture, death continue, menu', async () => {
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); };
  const touch = ['left', 'right', 'up', 'down', 'fire'].map(a => new Element(a));
  const drawing = new Proxy({}, { get: () => () => {} });
  get('raid-canvas').getContext = () => drawing;
  const document = new Element(); document.getElementById = get; document.querySelectorAll = () => touch;
  const window = new Element(); window.location = {};
  let frame, time = 0;
  globalThis.document = document; globalThis.window = window;
  const context = createContext({ document, window, requestAnimationFrame: callback => { frame = callback; } });
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const scripts = [...html.matchAll(/<script\b([^>]*)>\s*<\/script>/g)];
  assert.deepEqual(scripts.map(([, attributes]) => attributes.trim()), [
    'src="engine.js"', 'src="river-raid.js"',
  ], 'file:// launch requires ordered classic scripts');
  for (const [, attributes] of scripts) {
    const src = attributes.match(/src="([^"]+)"/)[1];
    runInContext(await readFile(new URL(src, import.meta.url), 'utf8'), context, { filename: src });
  }
  assert.equal(typeof context.RiverRaidEngine.Raid, 'function');
  assert.equal(context.Raid, undefined);
  assert.equal(context.game, undefined);
  const advance = (count = 1) => { for (let i = 0; i < count; i++) { time += 16.667; frame(time); } };
  advance(); assert.equal(get('reset-game').textContent, 'Start');

  // Clicks must begin with real button focus, and keys target the active element.
  for (const id of ['reset-game', 'toggle-pause', 'toggle-mute', 'back-button']) get(id).isButton = true;
  const click = id => { get(id).focus(); get(id).emit('click'); advance(); };
  const press = code => window.emit('keydown', { code, repeat: false });
  const canvas = get('raid-canvas');
  assert.match(html, /<canvas[^>]*tabindex="0"[^>]*aria-label="[^"]+"/);
  get('reset-game').focus();
  for (const code of ['Space', 'Enter', 'Tab', 'KeyP']) assert.equal(press(code).defaultPrevented, false);
  assert.equal(get('reset-game').textContent, 'Start');
  click('reset-game'); assert.equal(document.activeElement, canvas);
  assert.equal(press('Space').defaultPrevented, true);
  window.emit('keyup', { code: 'Space' });
  press('KeyP'); advance(); assert.equal(get('toggle-pause').textContent, 'Resume');
  click('toggle-pause'); assert.equal(document.activeElement, canvas);
  press('KeyP'); advance(); assert.equal(get('toggle-pause').textContent, 'Resume');
  click('toggle-mute'); assert.equal(document.activeElement, get('toggle-mute'));
  click('toggle-pause');
  // Both unavailable audio and supported audio return focus during play.
  click('toggle-mute'); assert.equal(document.activeElement, canvas);
  get('toggle-mute').disabled = false;
  window.AudioContext = class { resume() { return Promise.resolve(); } };
  for (let i = 0; i < 2; i++) {
    click('toggle-mute'); assert.equal(document.activeElement, canvas);
    press('KeyP'); advance(); assert.equal(get('toggle-pause').textContent, 'Resume');
    click('toggle-pause');
  }
  delete window.AudioContext;
  click('reset-game');
  // Steering from the restored focus reaches the simulation (and the bank).
  press('ArrowLeft'); advance(120);
  assert.equal(get('reset-game').textContent, 'Continue');
  click('reset-game'); assert.equal(document.activeElement, canvas);
  click('reset-game');
  window.emit('keydown', { code: 'Space', repeat: false }); advance(20);
  assert.equal(get('reset-game').textContent, 'Restart');
  window.emit('keydown', { code: 'KeyP', repeat: false }); advance();
  assert.equal(get('toggle-pause').textContent, 'Resume');
  const distance = get('distance').textContent;
  window.emit('keydown', { code: 'KeyP', repeat: true }); advance(30);
  assert.equal(get('distance').textContent, distance);
  get('toggle-pause').emit('click'); advance();
  touch[0].emit('pointerdown', { pointerId: 4 }); assert.ok(touch[0].hasPointerCapture(4));
  window.emit('blur'); advance(); assert.ok(!touch[0].hasPointerCapture(4));
  assert.ok(!touch[0].classes.has('is-active')); assert.equal(get('toggle-pause').textContent, 'Resume');
  get('toggle-pause').emit('click'); advance(40); assert.equal(get('lives').textContent, 3);
  touch[1].emit('pointerdown', { pointerId: 9 }); touch[1].emit('lostpointercapture', { pointerId: 9 });
  assert.ok(!touch[1].classes.has('is-active'));
  touch[0].emit('pointerdown', { pointerId: 5 }); advance(120);
  assert.equal(get('lives').textContent, 2); assert.equal(get('reset-game').textContent, 'Continue');
  assert.ok(!touch[0].hasPointerCapture(5));
  window.emit('keydown', { code: 'Space', repeat: true }); advance();
  assert.equal(get('reset-game').textContent, 'Continue');
  get('reset-game').emit('click'); advance(); assert.equal(get('reset-game').textContent, 'Restart');
  document.hidden = true; document.emit('visibilitychange'); advance();
  assert.equal(get('toggle-pause').textContent, 'Resume');
  get('toggle-mute').emit('click'); assert.equal(get('toggle-mute').textContent, 'Audio unavailable');
  get('back-button').emit('click'); assert.equal(window.location.href, '../index.html');
  delete globalThis.document; delete globalThis.window;
});
