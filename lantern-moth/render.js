function gardenView(canvas) {
  const { width, height, xOf, yOf, cell, position } = Garden;
  const ctx = canvas.getContext('2d');
  const unit = canvas.width / width;
  const tau = Math.PI * 2;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = ['#ff786c', '#58e3ff', '#cb92ff', '#8eed90'];
  const layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  const bg = layer.getContext('2d');
  for (const c of [ctx, bg]) {
    c.scale(unit, unit);
    c.translate(.5, .5);
    c.lineCap = c.lineJoin = 'round';
  }
  let lastBoard;
  let effects = [];

  function oval(c, x, y, w, h, fill, angle = 0) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, tau);
    c.fill();
  }

  function line(c, points, color, thickness) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = thickness;
    c.stroke();
  }

  function paintGarden(g) {
    const winter = g.level % 2 === 0;
    const shades = winter ? ['#41436c', '#222846', '#34395d', '#626495'] : ['#296064', '#102a38', '#19434a', '#397065'];
    bg.fillStyle = '#060e1e';
    bg.fillRect(-.5, -.5, width, height);
    // Trace the continuous hedge once, then layer the rim, shadow and leaves.
    const branches = new Path2D();
    g.tiles.forEach((t, i) => {
      if (t !== '#') return;
      const x = xOf(i), y = yOf(i);
      branches.moveTo(x, y);
      branches.lineTo(x + .01, y);
      if (x < width - 1 && g.tiles[i + 1] === '#') branches.lineTo(x + 1, y);
      if (g.tiles[i + width] === '#') {
        branches.moveTo(x, y);
        branches.lineTo(x, y + 1);
      }
    });
    for (const [i, thickness] of [1, .92, .78].entries()) {
      bg.lineWidth = thickness;
      bg.strokeStyle = shades[i];
      bg.stroke(branches);
    }
    g.tiles.forEach((t, i) => {
      if (t !== '#') return;
      const x = xOf(i), y = yOf(i);
      const tilt = Math.sin(i * 51) * .8;
      oval(bg, x - .11, y - .12, .17, .066, shades[3], tilt + .5);
      oval(bg, x + .13, y + .1, .15, .07, shades[1], tilt - .5);
      if (i % 11 === 0) oval(bg, x + .16, y - .14, .046, .046, '#9bcca4');
    });
    // Moon dial in the center island.
    oval(bg, 11, 9, 1.28, 1.28, shades[3]);
    oval(bg, 11, 9, 1.23, 1.23, '#102136');
    for (let i = 0; i < 24; i++) oval(bg, 11 + Math.cos(i * tau / 24), 9 + Math.sin(i * tau / 24), .028, .028, '#9cacb8');
    oval(bg, 11, 9, .67, .67, '#ffe2a1');
    oval(bg, 11.26, 8.77, .62, .62, '#102136');
    oval(bg, 11.4, 8.85, .08, .08, '#fff4c5');
    for (let y = 0; y < height; y++) {
      if (g.tiles[cell(0, y)] === '#') continue;
      for (const x of [0, width - 1]) {
        const d = x ? 1 : -1;
        line(bg, [[x + .16*d, y - .22], [x + .36*d, y], [x + .16*d, y + .22]], '#70bcb3', .07);
      }
    }
  }

  function flower(x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = '#ff68ac';
    ctx.shadowBlur = 12;
    ctx.rotate(t * .45);
    for (let i = 0; i < 5; i++) {
      ctx.rotate(tau / 5);
      oval(ctx, 0, .24, .14, .2 + .035 * Math.sin(t * 4), '#ff91bd');
    }
    oval(ctx, 0, 0, .15, .15, '#fff5c9');
    ctx.restore();
  }

  function moth(g, t) {
    ctx.rotate(g.moth.dir * Math.PI / 2);
    ctx.shadowColor = g.power ? '#ff71bd' : '#ffb32b';
    ctx.shadowBlur = 14;
    if (g.power) oval(ctx, 0, 0, .57, .57, '#ff68a64d');
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side * (.87 + .13 * Math.cos(t * 20)));
      line(ctx, [[.23, 0], [.49, .19]], '#fff4c2', .044);
      oval(ctx, -.25, .23, .21, .19, '#f28b3d');
      oval(ctx, .04, .29, .23, .35, g.power ? '#ffb0dc' : '#ffcf59', -.36);
      ctx.shadowBlur = 0;
      oval(ctx, .11, .46, .097, .073, '#a0552b');
      oval(ctx, .11, .46, .054, .039, '#fff2b5');
      ctx.restore();
    }
    ctx.shadowBlur = 0;
    oval(ctx, 0, 0, .4, .123, '#fff6c7');
    oval(ctx, .31, 0, .14, .15, '#fff6c7');
    for (const y of [-.085, .085]) oval(ctx, .36, y, .048, .048, '#482830');
  }

  function spider(s, power, t) {
    const scared = power > 0 && !s.rest;
    const flash = power < 1.5 && Math.sin(t * 10) > 0;
    const color = scared ? (flash ? colors[s.id] : '#fff4bf') : colors[s.id];
    if (s.rest) ctx.globalAlpha = .52;
    if (scared) {
      ctx.shadowColor = '#ff86d4';
      ctx.shadowBlur = 12;
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = (i - 1.5) * .18;
        line(ctx, [[0, y * .6], [side * .38, y * 1.22 - .05], [side * .5, y * 1.4 + .06 * Math.sin(t * 17 + i)]], color, .066);
      }
    }
    oval(ctx, 0, 0, .36, .4, color);
    ctx.shadowBlur = 0;
    oval(ctx, 0, .02, .29, .25, scared ? '#762755' : '#16172b');
    for (const side of [-1, 1]) {
      const x = side * .135;
      oval(ctx, x, .015, .103, .122, 'white');
      oval(ctx, x + .04 * Math.cos(s.dir * Math.PI / 2), .015 + .04 * Math.sin(s.dir * Math.PI / 2), .053, .068, '#11172b');
    }
    if (scared) line(ctx, [[-.11, .22], [0, .16], [.11, .22]], '#fff', .042);
  }

  function sprite(a, draw) {
    const { x, y } = position(a);
    const xs = [x];
    if (x < .1) xs.push(x + width);
    if (x > width - 1.1) xs.push(x - width);
    for (const sx of xs) {
      ctx.save();
      ctx.translate(sx, y);
      draw();
      ctx.restore();
    }
  }

  function render(g, time) {
    if (g.tiles !== lastBoard) {
      paintGarden(g);
      lastBoard = g.tiles;
      effects = [];
    }
    const t = quiet.matches ? 0 : time;
    ctx.drawImage(layer, -.5, -.5, width, height);
    g.tiles.forEach((tile, i) => {
      if (tile === '.') oval(ctx, xOf(i), yOf(i), .09, .09, '#f7dca4');
      if (tile === '*') flower(xOf(i), yOf(i), t);
    });
    if (g.power) {
      // Keep the countdown visible inside the maze, near the action.
      ctx.beginPath();
      ctx.arc(11, 9, 1.16, -tau / 4, tau * (g.power / g.duration - .25));
      ctx.strokeStyle = '#ff99c0';
      ctx.lineWidth = .13;
      ctx.stroke();
    }
    for (const s of g.spiders) sprite(s, () => spider(s, g.power, t));
    if (g.phase !== 'caught') sprite(g.moth, () => moth(g, t));
    effects = effects.filter(e => time - e.time < .75);
    for (const event of effects) {
      const age = (time - event.time) / .75;
      const x = xOf(event.at), y = yOf(event.at);
      ctx.save();
      ctx.globalAlpha = 1 - age;
      if (!quiet.matches) {
        for (let i = 0; i < 12; i++) {
          const r = .3 + 1.4 * age;
          oval(ctx, x + r * Math.cos(i*tau/12), y + r * Math.sin(i*tau/12), .07, .07, event.kind === '*' ? '#ff96cb' : '#ffdb81');
        }
      }
      if (event.points) {
        ctx.font = 'bold .57px system-ui';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(`+${event.points}`, x, y - (quiet.matches ? 0 : age));
      }
      ctx.restore();
    }
  }
  return { render, effect: (event, time) => effects.push({ ...event, time }) };
}
