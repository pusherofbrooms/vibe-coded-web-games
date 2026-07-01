const canvas = document.querySelector("#playfield");
const context = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const livesEl = document.querySelector("#lives");
const waveEl = document.querySelector("#wave");
const statusEl = document.querySelector("#status");
const resetButton = document.querySelector("#reset-game");
const pauseButton = document.querySelector("#toggle-pause");
const backButton = document.querySelector("#back-button");
const touchButtons = document.querySelectorAll("[data-action]");

const canvasBounds = {
  width: canvas.width,
  height: canvas.height,
};

const state = {
  running: false,
  paused: false,
  gameOver: false,
  lastFrameTime: 0,
  accumulator: 0,
  score: 0,
  wave: 1,
  lives: 3,
  shots: [],
  enemyShots: [],
  explosions: [],
  mysteryShip: null,
  mysteryTimer: 8,
  highScore: Number(localStorage.getItem("spaceInvadersHighScore")) || 0,
  animationTimer: 0,
  animationFrame: 0,
};

const input = {
  left: false,
  right: false,
  fire: false,
  fireLocked: false,
};

const player = {
  width: 40,
  height: 18,
  speed: 220,
  shotSpeed: 360,
  cooldown: 0.4,
  cooldownRemaining: 0,
  position: {
    x: canvasBounds.width / 2 - 20,
    y: canvasBounds.height - 46,
  },
};

const formation = {
  columns: 11,
  rows: 5,
  spacingX: 46,
  spacingY: 34,
  offsetX: 60,
  offsetY: 70,
  direction: 1,
  speed: 18,
  drop: 22,
  stepCooldown: 0.5,
  stepTimer: 0,
};

const shieldConfig = {
  width: 64,
  height: 36,
  blocksX: 8,
  blocksY: 4,
  gap: 20,
};

const invaderSprites = {
  squid: [
    [
      "00111100",
      "01111110",
      "11111111",
      "10111101",
      "11111111",
      "01100110",
      "11000011",
      "01100110",
    ],
    [
      "00111100",
      "01111110",
      "11111111",
      "10111101",
      "11111111",
      "01100110",
      "00111100",
      "11000011",
    ],
  ],
  crab: [
    [
      "01100110",
      "11111111",
      "11111111",
      "11011011",
      "11111111",
      "00100100",
      "01011010",
      "10100101",
    ],
    [
      "01100110",
      "11111111",
      "11111111",
      "11011011",
      "11111111",
      "00100100",
      "01011010",
      "01000010",
    ],
  ],
  octopus: [
    [
      "00111100",
      "01111110",
      "11111111",
      "11011011",
      "11111111",
      "00100100",
      "01011010",
      "10100101",
    ],
    [
      "00111100",
      "01111110",
      "11111111",
      "11011011",
      "11111111",
      "00100100",
      "01011010",
      "01000010",
    ],
  ],
};

let enemies = [];
let shields = [];
let audioContext = null;
let invaderBeat = 0;

const palette = {
  player: "#8dff7a",
  enemy1: "#ffffff",
  enemy2: "#ffffff",
  enemy3: "#ffffff",
  mystery: "#ff4b4b",
  shield: "#69ff57",
  shot: "#ffffff",
  enemyShot: "#ffffff",
  text: "#e8f7ff",
  greenOverlay: "rgba(92, 255, 104, 0.16)",
  amberOverlay: "rgba(255, 157, 60, 0.18)",
};

const keyMap = {
  ArrowLeft: "left",
  ArrowRight: "right",
  KeyA: "left",
  KeyD: "right",
  Space: "fire",
};

const scoreByRow = [40, 30, 20, 20, 10];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const getAudioContext = () => {
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      return null;
    }
    audioContext = new AudioCtor();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
  return audioContext;
};

const playTone = (frequency, duration = 0.08, type = "square", volume = 0.045) => {
  const audio = getAudioContext();
  if (!audio) {
    return;
  }
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
};

const playInvaderStep = () => {
  const notes = [82, 74, 65, 55];
  playTone(notes[invaderBeat % notes.length], 0.09, "square", 0.035);
  invaderBeat += 1;
};

const rectsOverlap = (a, b) =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;

const updateText = (element, value) => {
  element.textContent = value;
};

const setStatus = (message) => {
  statusEl.textContent = message;
};

const resetInput = () => {
  input.left = false;
  input.right = false;
  input.fire = false;
  input.fireLocked = false;
};

const createEnemies = () => {
  enemies = [];
  formation.direction = 1;
  formation.stepTimer = 0;
  formation.speed = 18 + (state.wave - 1) * 6;

  for (let row = 0; row < formation.rows; row += 1) {
    for (let col = 0; col < formation.columns; col += 1) {
      let type = "octopus";
      if (row === 0) {
        type = "squid";
      } else if (row <= 2) {
        type = "crab";
      }
      enemies.push({
        row,
        col,
        width: 34,
        height: 22,
        type,
        x: formation.offsetX + col * formation.spacingX,
        y: formation.offsetY + row * formation.spacingY,
        alive: true,
      });
    }
  }
};

const createShields = () => {
  shields = [];
  const totalWidth =
    shieldConfig.width * 4 + shieldConfig.gap * 3;
  const startX = (canvasBounds.width - totalWidth) / 2;
  const y = canvasBounds.height - 140;

  for (let index = 0; index < 4; index += 1) {
    const shieldX = startX + index * (shieldConfig.width + shieldConfig.gap);
    for (let blockY = 0; blockY < shieldConfig.blocksY; blockY += 1) {
      for (let blockX = 0; blockX < shieldConfig.blocksX; blockX += 1) {
        const isGap =
          blockY === shieldConfig.blocksY - 1 &&
          (blockX === 3 || blockX === 4);
        if (isGap) {
          continue;
        }
        shields.push({
          x: shieldX + blockX * (shieldConfig.width / shieldConfig.blocksX),
          y: y + blockY * (shieldConfig.height / shieldConfig.blocksY),
          width: shieldConfig.width / shieldConfig.blocksX - 2,
          height: shieldConfig.height / shieldConfig.blocksY - 2,
          health: 2,
        });
      }
    }
  }
};

const startGame = () => {
  state.running = true;
  state.paused = false;
  state.gameOver = false;
  state.score = 0;
  state.wave = 1;
  state.lives = 3;
  state.shots = [];
  state.enemyShots = [];
  state.explosions = [];
  state.mysteryShip = null;
  state.mysteryTimer = 7 + Math.random() * 5;
  state.animationTimer = 0;
  state.animationFrame = 0;
  player.position.x = canvasBounds.width / 2 - player.width / 2;
  player.cooldownRemaining = 0;
  resetButton.textContent = "Restart";
  createEnemies();
  createShields();
  resetInput();
  updateHud();
  setStatus("Wave 1 - clear the formation.");
};

const nextWave = () => {
  state.wave += 1;
  state.shots = [];
  state.enemyShots = [];
  state.explosions = [];
  state.mysteryShip = null;
  state.mysteryTimer = 7 + Math.random() * 5;
  state.animationTimer = 0;
  state.animationFrame = 0;
  player.position.x = canvasBounds.width / 2 - player.width / 2;
  player.cooldownRemaining = 0;
  createEnemies();
  createShields();
  updateHud();
  setStatus(`Wave ${state.wave} - keep pushing!`);
};

const updateHud = () => {
  if (state.score > state.highScore) {
    state.highScore = state.score;
    localStorage.setItem("spaceInvadersHighScore", String(state.highScore));
  }
  updateText(scoreEl, state.score);
  updateText(livesEl, state.lives);
  updateText(waveEl, state.wave);
};

const pauseGame = () => {
  if (!state.running || state.gameOver) {
    return;
  }
  state.paused = !state.paused;
  pauseButton.textContent = state.paused ? "Resume" : "Pause";
  setStatus(state.paused ? "Paused." : "Back in action.");
};

const loseLife = () => {
  state.lives -= 1;
  updateHud();
  if (state.lives <= 0) {
    state.gameOver = true;
    state.running = false;
    setStatus("Game over. Press Restart to try again.");
    return;
  }
  state.shots = [];
  state.enemyShots = [];
  state.explosions = [];
  player.position.x = canvasBounds.width / 2 - player.width / 2;
  setStatus("Ship down! Ready for another push.");
};

const endGame = (message) => {
  state.running = false;
  state.gameOver = true;
  setStatus(message);
};

const spawnPlayerShot = () => {
  if (player.cooldownRemaining > 0) {
    return;
  }
  state.shots.push({
    x: player.position.x + player.width / 2 - 2,
    y: player.position.y - 10,
    width: 4,
    height: 10,
    speed: player.shotSpeed,
  });
  playTone(880, 0.06, "square", 0.035);
  player.cooldownRemaining = player.cooldown;
};

const spawnEnemyShot = (enemy) => {
  state.enemyShots.push({
    x: enemy.x + enemy.width / 2 - 3,
    y: enemy.y + enemy.height + 4,
    width: 6,
    height: 12,
    speed: 180 + state.wave * 8,
  });
};

const spawnMysteryShip = () => {
  const direction = Math.random() > 0.5 ? 1 : -1;
  state.mysteryShip = {
    x: direction === 1 ? -58 : canvasBounds.width + 10,
    y: 38,
    width: 48,
    height: 18,
    speed: 72 * direction,
    value: [50, 100, 150, 300][Math.floor(Math.random() * 4)],
  };
  playTone(140, 0.18, "sawtooth", 0.025);
};

const updateMysteryShip = (deltaTime) => {
  if (state.mysteryShip) {
    state.mysteryShip.x += state.mysteryShip.speed * deltaTime;
    const offLeft = state.mysteryShip.x + state.mysteryShip.width < -8;
    const offRight = state.mysteryShip.x > canvasBounds.width + 8;
    if (offLeft || offRight) {
      state.mysteryShip = null;
      state.mysteryTimer = 9 + Math.random() * 7;
    }
    return;
  }

  state.mysteryTimer -= deltaTime;
  if (state.mysteryTimer <= 0) {
    spawnMysteryShip();
  }
};

const maybeFireEnemyShot = (deltaTime) => {
  if (enemies.length === 0) {
    return;
  }
  const livingEnemies = enemies.filter((enemy) => enemy.alive);
  if (livingEnemies.length === 0) {
    return;
  }
  const chance = 0.35 + state.wave * 0.05;
  if (Math.random() > deltaTime * chance) {
    return;
  }
  const shooter = livingEnemies[Math.floor(Math.random() * livingEnemies.length)];
  spawnEnemyShot(shooter);
};

const updatePlayer = (deltaTime) => {
  if (input.left) {
    player.position.x -= player.speed * deltaTime;
  }
  if (input.right) {
    player.position.x += player.speed * deltaTime;
  }
  player.position.x = clamp(
    player.position.x,
    16,
    canvasBounds.width - player.width - 16
  );

  if (input.fire && !input.fireLocked) {
    spawnPlayerShot();
    input.fireLocked = true;
  }
  if (!input.fire) {
    input.fireLocked = false;
  }

  if (player.cooldownRemaining > 0) {
    player.cooldownRemaining -= deltaTime;
  }
};

const updateShots = (deltaTime) => {
  state.shots.forEach((shot) => {
    shot.y -= shot.speed * deltaTime;
  });
  state.shots = state.shots.filter((shot) => shot.y + shot.height > 0);

  state.enemyShots.forEach((shot) => {
    shot.y += shot.speed * deltaTime;
  });
  state.enemyShots = state.enemyShots.filter(
    (shot) => shot.y < canvasBounds.height + shot.height
  );
  updateMysteryShip(deltaTime);
};

const updateExplosions = (deltaTime) => {
  state.explosions.forEach((spark) => {
    spark.life -= deltaTime;
    spark.x += spark.vx * deltaTime;
    spark.y += spark.vy * deltaTime;
  });
  state.explosions = state.explosions.filter((spark) => spark.life > 0);
};

const updateAnimationFrame = (deltaTime) => {
  state.animationTimer += deltaTime;
  if (state.animationTimer >= 0.5) {
    state.animationTimer = 0;
    state.animationFrame = state.animationFrame === 0 ? 1 : 0;
  }
};

const createExplosion = (x, y, color) => {
  for (let i = 0; i < 8; i += 1) {
    state.explosions.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 120,
      vy: (Math.random() - 0.5) * 120,
      life: 0.4 + Math.random() * 0.4,
      color,
    });
  }
};

const updateEnemies = (deltaTime) => {
  if (enemies.length === 0) {
    return;
  }

  formation.stepTimer += deltaTime;
  const stepInterval = Math.max(
    0.12,
    formation.stepCooldown - (state.wave - 1) * 0.04
  );
  if (formation.stepTimer >= stepInterval) {
    formation.stepTimer = 0;
    const liveEnemies = enemies.filter((enemy) => enemy.alive);
    if (liveEnemies.length === 0) {
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    liveEnemies.forEach((enemy) => {
      minX = Math.min(minX, enemy.x);
      maxX = Math.max(maxX, enemy.x + enemy.width);
    });

    const moveDistance = formation.speed * formation.direction;
    const wouldHitEdge =
      minX + moveDistance < 16 ||
      maxX + moveDistance > canvasBounds.width - 16;

    if (wouldHitEdge) {
      formation.direction *= -1;
      liveEnemies.forEach((enemy) => {
        enemy.y += formation.drop;
      });
    } else {
      liveEnemies.forEach((enemy) => {
        enemy.x += moveDistance;
      });
    }
    playInvaderStep();
  }
};

const handlePlayerHits = () => {
  const remainingShots = [];
  state.shots.forEach((shot) => {
    let hit = false;

    if (state.mysteryShip && rectsOverlap(shot, state.mysteryShip)) {
      hit = true;
      state.score += state.mysteryShip.value;
      setStatus(`Mystery ship! ${state.mysteryShip.value} points.`);
      createExplosion(
        state.mysteryShip.x + state.mysteryShip.width / 2,
        state.mysteryShip.y + state.mysteryShip.height / 2,
        palette.mystery
      );
      playTone(520, 0.18, "square", 0.05);
      state.mysteryShip = null;
      state.mysteryTimer = 9 + Math.random() * 7;
    }

    enemies.forEach((enemy) => {
      if (!enemy.alive || hit) {
        return;
      }
      if (
        rectsOverlap(shot, {
          x: enemy.x,
          y: enemy.y,
          width: enemy.width,
          height: enemy.height,
        })
      ) {
        enemy.alive = false;
        hit = true;
        state.score += scoreByRow[enemy.row] || 10;
        createExplosion(
          enemy.x + enemy.width / 2,
          enemy.y + enemy.height / 2,
          palette.enemy1
        );
        playTone(120, 0.08, "square", 0.04);
      }
    });

    shields.forEach((block) => {
      if (hit || block.health <= 0) {
        return;
      }
      if (
        rectsOverlap(shot, {
          x: block.x,
          y: block.y,
          width: block.width,
          height: block.height,
        })
      ) {
        hit = true;
        block.health -= 1;
      }
    });

    if (!hit) {
      remainingShots.push(shot);
    }
  });

  state.shots = remainingShots;
};

const handleEnemyHits = () => {
  const remainingShots = [];
  state.enemyShots.forEach((shot) => {
    let hit = false;

    const playerRect = {
      x: player.position.x,
      y: player.position.y,
      width: player.width,
      height: player.height,
    };

    if (rectsOverlap(shot, playerRect)) {
      hit = true;
      createExplosion(
        player.position.x + player.width / 2,
        player.position.y + player.height / 2,
        palette.enemy2
      );
      playTone(70, 0.25, "sawtooth", 0.06);
      loseLife();
    }

    shields.forEach((block) => {
      if (hit || block.health <= 0) {
        return;
      }
      if (
        rectsOverlap(shot, {
          x: block.x,
          y: block.y,
          width: block.width,
          height: block.height,
        })
      ) {
        hit = true;
        block.health -= 1;
      }
    });

    if (!hit) {
      remainingShots.push(shot);
    }
  });

  state.enemyShots = remainingShots;
};

const handleEnemyLanding = () => {
  const liveEnemies = enemies.filter((enemy) => enemy.alive);
  if (liveEnemies.length === 0) {
    return false;
  }
  const lowestEnemy = liveEnemies.reduce(
    (lowest, enemy) => (enemy.y > lowest.y ? enemy : lowest),
    liveEnemies[0]
  );

  if (lowestEnemy.y + lowestEnemy.height >= player.position.y - 12) {
    endGame("The invaders reached the base.");
    return true;
  }
  return false;
};

const clearDeadEnemies = () => {
  if (enemies.every((enemy) => !enemy.alive)) {
    nextWave();
  }
};

const update = (deltaTime) => {
  updatePlayer(deltaTime);
  updateEnemies(deltaTime);
  updateShots(deltaTime);
  updateExplosions(deltaTime);
  updateAnimationFrame(deltaTime);
  maybeFireEnemyShot(deltaTime);
  handlePlayerHits();
  handleEnemyHits();
  handleEnemyLanding();
  clearDeadEnemies();
  updateHud();
};

const drawBackground = () => {
  context.fillStyle = "#05070a";
  context.fillRect(0, 0, canvasBounds.width, canvasBounds.height);

  context.fillStyle = palette.amberOverlay;
  context.fillRect(0, 34, canvasBounds.width, 34);
  context.fillStyle = palette.greenOverlay;
  context.fillRect(0, canvasBounds.height - 160, canvasBounds.width, 108);

  context.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 44; i += 1) {
    const x = (i * 53) % canvasBounds.width;
    const y = 20 + ((i * 97) % (canvasBounds.height - 80));
    context.fillRect(x, y, 2, 2);
  }

  context.fillStyle = "rgba(232, 247, 255, 0.55)";
  context.fillRect(16, canvasBounds.height - 34, canvasBounds.width - 32, 2);
};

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
  frame.forEach((row, rowIndex) => {
    [...row].forEach((cell, colIndex) => {
      if (cell !== "1") {
        return;
      }
      context.fillRect(
        startX + colIndex * pixelSize,
        startY + rowIndex * pixelSize,
        pixelSize,
        pixelSize
      );
    });
  });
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
      block.health === 2 ? palette.shield : "rgba(105,255,87,0.48)";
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

  context.fillStyle = palette.enemyShot;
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

const drawHud = () => {
  context.fillStyle = palette.text;
  context.font = "16px 'Courier New', monospace";
  context.fillText(`SCORE ${String(state.score).padStart(4, "0")}`, 16, 22);
  context.fillText(`HI-SCORE ${String(state.highScore).padStart(4, "0")}`, 230, 22);
  context.fillText(`WAVE ${state.wave}`, canvasBounds.width - 96, 22);

  for (let life = 1; life < state.lives; life += 1) {
    const x = 20 + (life - 1) * 28;
    const y = canvasBounds.height - 24;
    context.fillStyle = palette.player;
    context.fillRect(x + 8, y - 5, 4, 5);
    context.fillRect(x + 4, y, 16, 5);
    context.fillRect(x, y + 5, 24, 7);
  }
};

const render = () => {
  drawBackground();
  drawShields();
  drawEnemies();
  drawPlayer();
  drawShots();
  drawExplosions();
  drawHud();
  drawCrtOverlay();
};

const gameLoop = (timestamp) => {
  if (!state.running) {
    render();
    return;
  }
  if (state.paused) {
    render();
    requestAnimationFrame(gameLoop);
    return;
  }

  if (!state.lastFrameTime) {
    state.lastFrameTime = timestamp;
  }

  const frameTime = (timestamp - state.lastFrameTime) / 1000;
  state.lastFrameTime = timestamp;
  state.accumulator += frameTime;

  const step = 1 / 60;
  while (state.accumulator >= step) {
    update(step);
    state.accumulator -= step;
  }

  render();
  requestAnimationFrame(gameLoop);
};

const handleKey = (event, isDown) => {
  const action = keyMap[event.code];
  if (!action) {
    return;
  }
  event.preventDefault();

  if (action === "fire" && isDown && !state.running && !state.gameOver) {
    startGame();
    state.lastFrameTime = 0;
    state.accumulator = 0;
    requestAnimationFrame(gameLoop);
    return;
  }

  if (action === "fire" && isDown && state.paused) {
    pauseGame();
    return;
  }

  input[action] = isDown;
};

const handleTouch = (action, isDown) => {
  if (action === "fire") {
    input.fire = isDown;
    if (!isDown) {
      input.fireLocked = false;
    }
    return;
  }
  input[action] = isDown;
};

const bindTouchControls = () => {
  touchButtons.forEach((button) => {
    const action = button.dataset.action;
    const start = (event) => {
      event.preventDefault();
      handleTouch(action, true);
    };
    const end = (event) => {
      event.preventDefault();
      handleTouch(action, false);
    };

    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", end);
    button.addEventListener("pointerleave", end);
  });
};

const init = () => {
  updateHud();
  setStatus("Press Start to begin.");
  render();
  bindTouchControls();

  window.addEventListener("keydown", (event) => handleKey(event, true));
  window.addEventListener("keyup", (event) => handleKey(event, false));

  resetButton.addEventListener("click", () => {
    startGame();
    state.lastFrameTime = 0;
    state.accumulator = 0;
    requestAnimationFrame(gameLoop);
  });

  pauseButton.addEventListener("click", () => {
    pauseGame();
  });

  backButton.addEventListener("click", () => {
    window.location.href = "../index.html";
  });
};

init();
