const drawPlayer = () => {
  const x = Math.round(player.position.x);
  const y = Math.round(player.position.y);
  context.fillStyle = palette.player;
  context.shadowColor = palette.player;
  context.shadowBlur = 8;
  context.fillRect(x + 18, y - 8, 4, 8);
  context.fillRect(x + 14, y - 4, 12, 4);
  context.fillRect(x + 6, y, 28, 6);
  context.fillRect(x, y + 6, player.width, 12);
  context.fillStyle = '#143951';
  context.fillRect(x+4,y+10,32,5);
  context.fillStyle = reactor.boost ? '#ffdb58' : '#ffffff';
  context.fillRect(x+14,y+6,12,9);
  context.shadowBlur = 0;
};

const drawInvaderSprite = (enemy) => {
  const frames = invaderSprites[enemy.type];
  const frame = frames[state.animationFrame % frames.length];
  const pixelSize = 3;
  const spriteWidth = frame[0].length * pixelSize;
  const spriteHeight = frame.length * pixelSize;
  const startX = enemy.x + (enemy.width - spriteWidth) / 2;
  const startY = enemy.y + (enemy.height - spriteHeight) / 2;

  let color = palette.enemy3;
  if (enemy.row === 0) {
    color = palette.enemy1;
  } else if (enemy.row <= 2) {
    color = palette.enemy2;
  }

  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = 6;
  context.beginPath();
  frame.forEach((row, rowIndex) => {
    [...row].forEach((cell, colIndex) => {
      if (cell !== "1") {
        return;
      }
      context.rect(
        startX + colIndex * pixelSize,
        startY + rowIndex * pixelSize,
        pixelSize,
        pixelSize
      );
    });
  });
  context.fill();
  context.shadowBlur = 0;
};

const drawMysteryShip = () => {
  if (!state.mysteryShip) {
    return;
  }
  const { x, y, width, height } = state.mysteryShip;
  context.fillStyle = palette.mystery;
  context.shadowColor = palette.mystery;
  context.shadowBlur = 10;
  context.fillRect(x + 8, y, width - 16, 4);
  context.fillRect(x, y + 4, width, 8);
  context.fillRect(x + 6, y + 12, 8, height - 12);
  context.fillRect(x + width - 14, y + 12, 8, height - 12);
  context.fillRect(x + 20, y + 12, 8, height - 12);
  context.shadowBlur = 0;
};

const drawEnemies = () => {
  drawMysteryShip();
  enemies.forEach((enemy) => {
    if (!enemy.alive) {
      return;
    }
    drawInvaderSprite(enemy);
  });
};

const drawShields = () => {
  shields.forEach((block) => {
    if (block.health <= 0) {
      return;
    }
    context.fillStyle =
      block.health === 2 ? palette.shield : "#42879c";
    context.shadowColor = palette.shield;
    context.shadowBlur = block.health === 2 ? 5 : 0;
    context.fillRect(block.x, block.y, block.width, block.height);
    context.shadowBlur = 0;
  });
};

const drawShots = () => {
  context.fillStyle = palette.shot;
  context.shadowColor = palette.shot;
  context.shadowBlur = 8;
  state.shots.forEach((shot) => {
    context.fillRect(shot.x, shot.y, shot.width, shot.height);
  });

  context.shadowColor = context.fillStyle = palette.enemyShot;
  state.enemyShots.forEach((shot) => {
    context.fillRect(shot.x, shot.y, shot.width, shot.height);
    context.fillRect(shot.x - 2, shot.y + 4, shot.width + 4, 2);
  });
  context.shadowBlur = 0;
};

const drawExplosions = () => {
  state.explosions.forEach((spark) => {
    context.fillStyle = spark.color;
    context.shadowColor = spark.color;
    context.shadowBlur = 8;
    context.fillRect(spark.x, spark.y, 4, 4);
  });
  context.shadowBlur = 0;
};

const drawCrtOverlay = () => {
  context.fillStyle = "rgba(255, 255, 255, 0.035)";
  for (let y = 0; y < canvasBounds.height; y += 4) {
    context.fillRect(0, y, canvasBounds.width, 1);
  }

  const vignette = context.createRadialGradient(
    canvasBounds.width / 2,
    canvasBounds.height / 2,
    80,
    canvasBounds.width / 2,
    canvasBounds.height / 2,
    canvasBounds.width / 1.35
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.48)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, canvasBounds.width, canvasBounds.height);
};

