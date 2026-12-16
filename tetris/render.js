function createRenderer(field, hold, next) {
  const ctx = field.getContext('2d');
  const tiles = new Map();
  function block(c, x, y, color, size, ghost = false) {
    if (ghost) {
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.strokeRect(x+5,y+5,size-10,size-10);
      return;
    }
    if (!tiles.has(color)) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 60;
      const t = tile.getContext('2d');
      t.fillStyle = color;
      t.beginPath();
      t.roundRect(2,2,56,56,8);
      t.fill();
      t.clip();
      const bevel = t.createLinearGradient(0,0,0,60);
      bevel.addColorStop(0,'#ffffffaa');
      bevel.addColorStop(.15,'#ffffff30');
      bevel.addColorStop(.78,'#00000010');
      bevel.addColorStop(1,'#020b3999');
      t.fillStyle = bevel;
      t.fillRect(0,0,60,60);
      t.fillStyle = color;
      t.fillRect(10,10,40,37);
      t.fillStyle = '#ffffff66';
      t.fillRect(10,10,40,3);
      tiles.set(color,tile);
    }
    c.drawImage(tiles.get(color),x,y,size,size);
  }

  function shape(c, piece, x, y, size, ghost) {
    piece.shape.forEach((row,j) => row.forEach((v,i) => {
      if (v) block(c,x+i*size,y+j*size,piece.color,size,ghost);
    }));
  }

  function preview(canvas, types) {
    const c = canvas.getContext('2d');
    c.clearRect(0,0,200,canvas.height);
    types.forEach((type,i) => {
      const piece = tetrominoes[type];
      if (piece) shape(c,piece,100-piece.shape[0].length*21,50+i*100-piece.shape.length*21,42);
    });
  }

  const grid = ctx.createLinearGradient(0,0,0,1200);
  grid.addColorStop(0,'#101d33');
  grid.addColorStop(1,'#080e20');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return game => {
    preview(hold,[game.held]);
    hold.style.opacity = game.usedHold ? .45 : 1;
    preview(next,game.queue.slice(0,game.assist ? 3 : 1));
    ctx.fillStyle = grid;
    ctx.fillRect(0,0,600,1200);
    game.board.forEach((row,y) => row.forEach((color,x) => {
      ctx.strokeStyle = '#26344c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x*60,y*60,60,60);
      if (color) block(ctx,x*60,y*60,color,60);
    }));
    if (!game.result) {
      const p = game.piece;
      if (game.assist) shape(ctx,p,p.column*60,(p.row+game.distance())*60,60,true);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 16;
      shape(ctx,p,p.column*60,p.row*60,60);
      ctx.shadowBlur = 0;
    }
    const fx = game.effect;
    if (!fx || reduced.matches) return;
    const fade = 1-(game.elapsed-fx.time)/300;
    if (fade <= 0) return;
    ctx.fillStyle = `rgba(215,255,255,${fade*.85})`;
    if (fx.cleared.length) {
      for (const y of fx.cleared) ctx.fillRect(0,y*60+30*(1-fade),600,60*fade);
    } else {
      const p = fx.piece;
      p.shape.forEach((row,y) => row.forEach((v,x) => {
        if (v) ctx.fillRect((p.column+x)*60,(p.row+y)*60,60,5*fade);
      }));
    }
  };
}
