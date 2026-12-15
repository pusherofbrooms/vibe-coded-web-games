'use strict';

const element = id => document.getElementById(id);
const canvas = element('gameCanvas');
const ctx = canvas.getContext('2d');
const effects = new SpaceEffects();
const tabs = document.querySelectorAll('[data-mode]');
const rules = {
  classic: 'Three lives. Split rocks into smaller fragments and clear each wave. The field wraps in every direction.',
  survival: 'Three lives. Dodge faster waves and collect upgrades. Break rocks within 2 seconds of each other for up to 5× points.',
  time: 'Score as much as you can in 90 seconds. Unlimited ships. Chain breaks within 2 seconds for up to 5× points. Crashes reset your combo.'
};

function text(id, value) {
  const node = element(id);
  if (node.textContent !== String(value)) node.textContent = value;
}

function showState(game, state) {
  const paused = state === 'paused', ended = state === 'over';
  const active = paused || state === 'playing';
  for (const tab of tabs) {
    tab.disabled = active;
    tab.setAttribute('aria-pressed', tab.dataset.mode === game.mode);
  }
  text('rules', rules[game.mode]);
  element('chain').hidden = game.mode === 'classic';
  element('survival').hidden = game.mode !== 'survival';
  text('resource', game.mode === 'time' ? 'Time' : 'Lives');
  element('pause').disabled = !active;
  text('pause', paused ? 'Resume' : 'Pause');
  text('fire', state === 'ready' ? 'Start' : 'Fire');
  element('overlay').hidden = !paused && !ended;
  element('resume').hidden = !paused;
  text('title', paused ? 'Paused' : game.mode === 'time' ? 'Time’s up' : 'Game over');
  text('summary', `${game.score} points · Wave ${game.wave}`);
  for (const button of document.querySelectorAll('[data-action]')) button.disabled = paused || ended;
}

function updateStats(game, state, best) {
  text('score', game.score);
  text('best', best);
  text('wave', game.wave);
  text('remaining', game.mode === 'time' ? `${Math.ceil(game.time)}s` : game.lives);
  text('combo', game.combo > 1 ? `×${game.combo}` : '—');
  const info = [`${game.rocks.length} rocks`];
  if (game.ship.shield) info.push(`Shield ${Math.ceil(game.ship.shield)}s`);
  if (game.ship.spread) info.push(`Triple fire ${Math.ceil(game.ship.spread)}s`);
  text('status', {ready: 'Press Start or Space to launch.', paused: 'Paused', over: 'Press Restart or Space to fly again.', playing: info.join(' · ')}[state]);
  const banner = element('banner');
  const visible = state === 'playing' && game.banner > 0;
  if (banner.hidden === visible) banner.hidden = !visible;
  if (visible) text('banner', `Wave ${game.wave}`);
}

function drawPickup(item) {
  const shield = item.type === 'shield';
  ctx.fillStyle = '#091828';
  ctx.strokeStyle = shield ? '#85ffff' : '#ffd073';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, item.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.font = 'bold 20px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(shield ? 'S' : 'T', 0, 7);
}

// Render matching copies at seams so wraparound collisions are visible.
function drawWrapped(body) {
  const margin = body.radius + 20;
  const xs = [body.x], ys = [body.y];
  if (body.x < margin) xs.push(body.x + Field.width);
  if (body.x > Field.width - margin) xs.push(body.x - Field.width);
  if (body.y < margin) ys.push(body.y + Field.height);
  if (body.y > Field.height - margin) ys.push(body.y - Field.height);
  for (const x of xs) for (const y of ys) {
    ctx.save();
    ctx.translate(x, y);
    if (body.type) drawPickup(body);
    else body.draw(ctx);
    ctx.restore();
  }
}

function drawField(game, dt) {
  effects.draw(ctx, dt, game.ship);
  game.rocks.forEach(drawWrapped);
  game.bullets.forEach(drawWrapped);
  game.pickups.forEach(drawWrapped);
  if (game.lives) drawWrapped(game.ship);
}
