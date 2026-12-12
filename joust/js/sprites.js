(function initSprites() {
  const ink = '#140e29';
  const metal = { '#': ink, w: '#fffbe6', s: '#afd5f6', d: '#576092', g: '#ffcd55', o: '#d36a33' };
  const mounts = {
    player: ['#fff4a4', '#ffc637', '#dc6121', '#38ffff'],
    bounder: ['#ffac80', '#fa404d', '#aa204b', '#ffcd4b'],
    hunter: ['#cdffae', '#48da97', '#147573', '#7de29d'],
    shadowLord: ['#f4baff', '#b464ff', '#622db1', '#ef8aff'],
  };

  // Coordinates in two-pixel cells, relative to the collision box center.
  function stamp(ctx, x, y, rows, palette) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const color = palette[row[i]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x + i, y + j, 1, 1);
      }
    });
  }

  function place(ctx, actor, facing) {
    ctx.save();
    ctx.translate(Math.round(actor.x), Math.round(actor.y));
    ctx.scale(2 * facing, 2);
  }

  const knight = [
    '...######',
    '.##aaaaaa#',
    '#aa###awws#',
    '#a#..#wsssw#',
    '.#...#sd####',
    '.....#ds#a#',
    '....##dsss#..#.......##',
    '...#a#ddd####g#######sw#',
    '..#aa#sssw#sgwggggggg##',
    '.#aa#dsds#ds#g#######',
    '#aa##ddd#..#.#',
    '###.####',
  ];
  const bird = [
    '................####',
    '...............#hhbh#',
    '..............#hbb#wg#',
    '..............#hbbbggo#',
    '..............#hbr####',
    '##....#########hb#',
    '#hb###rrgggggr#hb#',
    '.#bbrrbbrrrbbbhhb#',
    '#rhbbbbbbbbbbhhbr#',
    '###rrbbbbbbbhhbr#',
    '..###rrbbbbbbrr#',
    '.....##rrrrrr##',
    '.......######',
  ];
  const wings = [
    ['##', '#hh##', '.#bhh##', '.#hbbhh##', '..#bhbbbb#', '...#bbhrb#', '....#rbr#', '.....###'],
    ['...######', '###hhhhhb#', '#hhbbbbbbr#', '.#bbbhbbr#', '..#hbbrr#', '.#brrr##', '.#####'],
    ['.....####', '...##hhhb#', '..#hhbbbr#', '..#bbhbr#', '.#hbbbr#', '.#bhrb#', '#hbr##', '#br#', '###'],
  ];

  function rider(ctx, actor, time) {
    const [h, b, r, a] = mounts[actor.tier];
    const palette = { ...metal, h, b, r, a };
    place(ctx, actor, actor.facing);
    if (actor.invulnerableTimer > 0) ctx.globalAlpha = 0.78 + 0.22 * Math.sin(time * 24);
    const walking = actor.onGround && Math.abs(actor.vx) > 15;
    const stride = walking && Math.sin(time * 21) > 0;
    stamp(ctx, -4, 4, actor.onGround
      ? stride ? ['..#o#g#', '...#og#', '...#g#g#', '...###gg#'] : ['..#o##g#', '.#o#..#g#', '.#o#..#g#', '.#oo#.#gg#']
      : ['..#o##g#', '.#o##g#', '#oo##gg#'], metal);
    const bob = stride || (actor.onGround && !walking && Math.sin(time * 3) > 0) ? 1 : 0;
    stamp(ctx, -10, -7 + bob, bird, palette);
    stamp(ctx, -10, -16 + bob, knight, palette);
    const pose = actor.onGround ? 1 : actor.flapCooldown > 0 ? 2 : Math.round(1 + Math.sin(time * 15));
    stamp(ctx, -11, [-6, -2, -1][pose] + bob, wings[pose], palette);
    stamp(ctx, -2, -4 + bob, ['.###', '#sww#', '#dss#', '.#d#', '.#gg#', '..###'], metal);
    ctx.restore();
  }

  function egg(ctx, actor, time) {
    place(ctx, actor, 1);
    if (actor.hatchTimer < 2) ctx.rotate(0.16 * Math.sin(time * 25));
    stamp(ctx, -5, -6, ['....##', '...#ww#', '..#wwws#', '.#wwggws#', '.#wwgwws#', '#wwwwwsss#', '#wwwswwss#', '#wwwwsgsd#', '#swswsgsd#', '.#sssssd#', '..#dddd#', '...####'], metal);
    if (actor.hatchTimer < 3) stamp(ctx, -1, -5, ['.#', '#', '.#', '..#', '.#'], metal);
    ctx.restore();
  }

  function hatchling(ctx, actor, time) {
    place(ctx, actor, Math.sign(actor.vx) || 1);
    stamp(ctx, -5, -6, ['....###', '...#wgg#', '...#gg#g#', '...#gggoo#', '#..#go##', '#g#ggg#', '#wggggg#', '.#oggo#', '..####'], metal);
    stamp(ctx, -4, 3, Math.sin(time * 18) > 0 ? ['..#o#o#', '.#o#.#oo#', '.#oo#'] : ['..#o#o#', '..#oo#o#', '.....#oo#'], metal);
    ctx.restore();
  }

  function pterodactyl(ctx, actor, time) {
    place(ctx, actor, Math.sign(actor.vx));
    const scales = { ...metal, t: '#54ffe1', v: '#176589' };
    stamp(ctx, -13, -5, ['............####', '.............#tt####', '..............#vtt#g###', '.........#####vttttttttt##', '##....###tttttvvv#########', '.#####tttttttvvv#ooo', '..#vvttttttvvv#vttttttt#', '...#####vvvvv##########', '......#v####', '....#gg#'], scales);
    ctx.scale(1, Math.sin(time * 12) > 0 ? 1 : -1);
    stamp(ctx, -11, -11, ['########', '.#tttttt##', '...##vvvtt#', '.....#vvvtt#', '....#vvvvgtt#', '...#v##vggvt#', '..##..#vgvvt#', '.....#vv#vvt#', '.....##..#vt#', '.........#vt#', '..........##'], scales);
    ctx.restore();
  }

  window.JoustSprites = { rider, egg, hatchling, pterodactyl };
})();
