(function initRenderModule() {
  const C = window.JoustConstants;
  const sprites = window.JoustSprites;
  const valley = new Image();
  valley.src = 'valley.png';
  const ink = '#120d27';
  const gold = '#ffd578';
  let time = 0;

  function rect(ctx, color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), width, height);
  }

  function drawLava(ctx) {
    const y = C.HAZARDS.lavaY;
    const width = C.CANVAS_WIDTH;
    rect(ctx, '#e53434', 0, y, width, C.CANVAS_HEIGHT - y);
    rect(ctx, '#ff6828', 0, y, width, 28);
    rect(ctx, '#ffae35', 0, y, width, 10);
    rect(ctx, '#ffe578', 0, y, width, 3);
    for (let i = 0; i < 140; i++) {
      const x = (i * 137) % width + 9 * Math.sin(time * 2 + i);
      const depth = (i * 23) % 53;
      const light = depth < 10 ? '#fff591' : '#ffa332';
      rect(ctx, i % 3 ? light : '#bf273a', x, y + depth, 6 + i % 25, 2);
    }
    for (let i = 0; i < 50; i++) {
      const rise = (time * (25 + i % 17) + i * 73) % 92;
      ctx.globalAlpha = 1 - rise / 92;
      rect(ctx, i % 2 ? '#ff9538' : '#fff48c', (i * 197) % width + Math.sin(time * 2 + i) * 6, y - rise, 2, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlatform(ctx, { x, y, width, height }) {
    ctx.save();
    ctx.translate(x, y);
    rect(ctx, ink, 0, 0, width, height - 4);
    rect(ctx, ink, 4, 4, width - 8, height - 4);
    const blocks = Math.round(width / 24);
    for (let i = 0; i < blocks; i++) {
      const left = Math.round(i * width / blocks);
      const size = Math.round((i + 1) * width / blocks) - left;
      rect(ctx, i % 2 ? '#443666' : '#362753', left + 2, 5, size - 2, 9);
      rect(ctx, '#786490', left + 2, 5, size - 2, 3);
      rect(ctx, '#665181', left + 2, 8, 3, 4);
      rect(ctx, '#a57996', left + 2, 14, size - 3, 1);
    }
    rect(ctx, gold, 1, 0, width - 2, 2);
    rect(ctx, '#c47752', 2, 2, width - 4, 2);
    for (const end of [2, width - 12]) {
      rect(ctx, '#783a4d', end, 2, 10, 12);
      rect(ctx, '#e99750', end + 2, 2, 6, 10);
      rect(ctx, '#fff1ae', end + 2, 2, 2, 6);
      rect(ctx, ink, end + 4, 6, 2, 3);
    }
    ctx.translate(width / 2, 10);
    ctx.rotate(Math.PI / 4);
    for (const [size, color] of [[9, ink], [7, gold], [5, '#712f68'], [3, '#ff68ab']]) {
      rect(ctx, color, -size, -size, size * 2, size * 2);
    }
    rect(ctx, '#fff3ca', -3, -3, 3, 3);
    ctx.restore();
  }

  function label(ctx, text, x, y, color, size) {
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = ink;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawPopups(ctx, state, dt) {
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const popup = state.popups[i];
      popup.ttl -= dt;
      popup.y -= 20 * dt;
      if (popup.ttl <= 0) {
        state.popups.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, popup.ttl * 3);
      label(ctx, popup.text, popup.x, popup.y, popup.color, 16);
    }
    ctx.globalAlpha = 1;
  }

  function drawReady(ctx) {
    const perch = C.PLATFORM_LAYOUT.at(-1);
    const y = perch.y - C.PLAYER.height / 2;
    sprites.rider(ctx, { x: 355, y, onGround: true, facing: 1, tier: 'player' }, time);
    sprites.rider(ctx, { x: 495, y, onGround: true, facing: -1, tier: 'bounder' }, time + 1);
    label(ctx, 'YOU', 355, y - 42 + Math.round(Math.sin(time * 3) * 2), '#77ffff', 19);
    label(ctx, '◆  PRESS SPACE OR TAP FLAP  ◆', 425, 455, gold, 22);
  }

  function renderFrame(ctx, state, dt) {
    if (state.phase === 'paused') dt = 0;
    time += dt;
    // Helmets extend above the collision box when a rider reaches the ceiling.
    const headroom = ctx.canvas.height - C.CANVAS_HEIGHT;
    ctx.setTransform(1, 0, 0, 1, 0, headroom);
    rect(ctx, '#130c4a', 0, -headroom, C.CANVAS_WIDTH, ctx.canvas.height);
    if (valley.naturalWidth) ctx.drawImage(valley, 0, 0);
    drawLava(ctx);
    for (const platform of C.PLATFORM_LAYOUT) drawPlatform(ctx, platform);
    if (state.phase === 'ready') {
      drawReady(ctx);
      return;
    }
    for (const egg of state.eggs) sprites.egg(ctx, egg, time);
    for (const hatchling of state.hatchlings) sprites.hatchling(ctx, hatchling, time);
    for (const enemy of state.enemies) sprites.rider(ctx, enemy, time);
    for (const ptero of state.pterodactyls) sprites.pterodactyl(ctx, ptero, time);
    sprites.rider(ctx, state.player, time);
    drawPopups(ctx, state, dt);
    const center = C.CANVAS_WIDTH / 2;
    if (state.troll.grabbing) {
      label(ctx, `FLAP TO ESCAPE! ${state.troll.flapCount}/${C.HAZARDS.trollRequiredFlaps}`, center, 455, gold, 21);
    }
    if (state.phase === 'paused' || state.phase === 'gameOver') {
      const paused = state.phase === 'paused';
      rect(ctx, '#100a26ad', 0, -headroom, C.CANVAS_WIDTH, ctx.canvas.height);
      label(ctx, paused ? 'PAUSED' : 'GAME OVER', center, 265, gold, 42);
      label(ctx, paused ? 'Press P or tap Resume' : `Score ${state.score}  ·  Wave ${state.waveNumber}`, center, 300, '#fff5df', 19);
    }
  }

  window.JoustRender = { renderFrame };
})();
