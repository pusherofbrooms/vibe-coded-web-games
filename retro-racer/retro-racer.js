const canvas = document.getElementById("racer-canvas");
const context = canvas.getContext("2d");

const distanceElement = document.getElementById("distance");
const speedElement = document.getElementById("speed");
const passedElement = document.getElementById("passed");
const livesElement = document.getElementById("lives");
const statusElement = document.getElementById("status");
const resetButton = document.getElementById("reset-game");
const pauseButton = document.getElementById("toggle-pause");
const backButton = document.getElementById("back-button");
const touchButtons = document.querySelectorAll(".touch-controls button");

const inputState = {
  left: false,
  right: false,
  accelerate: false,
  brake: false,
};

const player = {
  x: 0,
  speed: 0,
  lives: 3,
  invulnerableTimer: 0,
};

const road = {
  curve: 0,
  position: 0,
  samples: [],
};

const colors = {
  skyTop: "#3d77bd",
  skyBottom: "#b7daf5",
  grassA: "#2f8a3a",
  grassB: "#277530",
  roadA: "#535966",
  roadB: "#474d59",
  rumbleRed: "#e03c36",
  rumbleWhite: "#fff2e8",
  lane: "#ffe16b",
  playerBody: "#e2222b",
  playerGlass: "#73c7f0",
};

const horizonY = 170;
const focalLength = 260;
const cameraHeight = 295;
const roadHalfWidth = 440;
const nearZ = 240;
const playerZ = 320;
const farZ = 6000;
const sampleLength = 40;
const worldSpeed = 9;
const bendLength = 7000;
const bends = [0, 0.9, 0, -1, -0.65, 0, 1, -0.85];
const trafficCars = [];
const scenery = [];
const lanes = [-0.58, 0, 0.58];

let passedCars = 0;
let distanceMiles = 0;
let spawnTimer = 0;
let sceneryTimer = 0;
let lastTime = 0;
let running = false;
let paused = false;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function updateStatus(message) {
  statusElement.textContent = message;
}

function updatePauseButton() {
  pauseButton.textContent = paused ? "Resume" : "Pause";
}

function updateHud() {
  distanceElement.textContent = `${distanceMiles.toFixed(1)} mi`;
  speedElement.textContent = `${Math.round(player.speed)} mph`;
  passedElement.textContent = String(passedCars);
  livesElement.textContent = String(player.lives);
}

function curveAt(position) {
  const section = Math.floor(position / bendLength);
  const t = (position % bendLength) / bendLength;
  const envelope = Math.min(1, t / 0.22, (1 - t) / 0.22);
  const smooth = envelope * envelope * (3 - 2 * envelope);
  return bends[section % bends.length] * smooth;
}

function buildRoad() {
  road.samples = [0];
  let offset = 0;
  let heading = 0;
  for (let z = sampleLength; z <= farZ + sampleLength; z += sampleLength) {
    const curvature = z > playerZ ? curveAt(road.position + z - playerZ) * 0.0004 : 0;
    offset += heading * sampleLength + curvature * sampleLength ** 2 / 2;
    heading += curvature * sampleLength;
    road.samples.push(offset);
  }
}

function projectDepth(z) {
  const index = z / sampleLength;
  const low = Math.floor(index);
  const offset = road.samples[low] + (road.samples[low + 1] - road.samples[low]) * (index - low);
  const scale = focalLength / z;
  return {
    y: horizonY + cameraHeight * scale,
    width: roadHalfWidth * scale,
    center: canvas.width / 2 + (offset - player.x * roadHalfWidth) * scale,
    scale,
  };
}

function screenPoint(lanePosition, z) {
  const point = projectDepth(z);
  return { x: point.center + lanePosition * point.width, y: point.y, roadWidth: point.width };
}

function drawPolygon(points, fillStyle) {
  context.fillStyle = fillStyle;
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
  context.closePath();
  context.fill();
}

function drawBackground() {
  const skyGradient = context.createLinearGradient(0, 0, 0, horizonY);
  skyGradient.addColorStop(0, colors.skyTop);
  skyGradient.addColorStop(1, colors.skyBottom);
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, canvas.width, horizonY);

  context.fillStyle = "#6e85a5";
  context.beginPath();
  context.moveTo(0, horizonY - 3);
  context.lineTo(72, horizonY - 52);
  context.lineTo(145, horizonY - 8);
  context.lineTo(230, horizonY - 64);
  context.lineTo(338, horizonY - 10);
  context.lineTo(430, horizonY - 48);
  context.lineTo(530, horizonY - 5);
  context.lineTo(640, horizonY - 55);
  context.lineTo(640, horizonY + 10);
  context.lineTo(0, horizonY + 10);
  context.closePath();
  context.fill();

  context.fillStyle = "#d8e5f1";
  context.fillRect(0, horizonY - 2, canvas.width, 4);
}

function drawRoad() {
  context.fillStyle = colors.grassA;
  context.fillRect(0, horizonY, canvas.width, canvas.height - horizonY);
  const stripLength = 120;
  const first = Math.floor((road.position + nearZ) / stripLength);
  const last = Math.floor((road.position + farZ) / stripLength);
  for (let i = last; i >= first; i -= 1) {
    const near = projectDepth(Math.max(nearZ, i * stripLength - road.position));
    const far = projectDepth(Math.min(farZ, (i + 1) * stripLength - road.position));
    const grassColor = i % 2 === 0 ? colors.grassA : colors.grassB;
    const roadColor = i % 2 === 0 ? colors.roadA : colors.roadB;
    const rumbleColor = i % 2 === 0 ? colors.rumbleRed : colors.rumbleWhite;

    context.fillStyle = grassColor;
    context.fillRect(0, far.y, canvas.width, near.y - far.y + 1);

    const nearRumble = near.width * 1.09;
    const farRumble = far.width * 1.09;
    drawPolygon([
      { x: near.center - nearRumble, y: near.y },
      { x: near.center + nearRumble, y: near.y },
      { x: far.center + farRumble, y: far.y },
      { x: far.center - farRumble, y: far.y },
    ], rumbleColor);

    drawPolygon([
      { x: near.center - near.width, y: near.y },
      { x: near.center + near.width, y: near.y },
      { x: far.center + far.width, y: far.y },
      { x: far.center - far.width, y: far.y },
    ], roadColor);

    if (i % 6 < 3) {
      [-0.33, 0.33].forEach((lane) => {
        const nearX = near.center + lane * near.width;
        const farX = far.center + lane * far.width;
        const nearMarker = near.width * 0.012;
        const farMarker = far.width * 0.012;
        drawPolygon([
          { x: nearX - nearMarker, y: near.y },
          { x: nearX + nearMarker, y: near.y },
          { x: farX + farMarker, y: far.y },
          { x: farX - farMarker, y: far.y },
        ], colors.lane);
      });
    }
  }
}

function drawBillboard(item) {
  const point = screenPoint(item.side * 1.36, item.z);
  const scale = playerZ / item.z;
  const poleHeight = 42 * scale;
  const width = 72 * scale;
  const height = 30 * scale;
  context.fillStyle = "#222";
  context.fillRect(point.x - 2 * scale, point.y - poleHeight, 4 * scale, poleHeight);
  context.fillStyle = item.color;
  context.fillRect(point.x - width / 2, point.y - poleHeight - height, width, height);
  context.strokeStyle = "#f4f4f4";
  context.lineWidth = Math.max(1, 3 * scale);
  context.strokeRect(point.x - width / 2, point.y - poleHeight - height, width, height);
}

function drawCarSprite(x, y, width, height, bodyColor, glassColor) {
  const bottom = y + height * 0.48;
  const top = y - height * 0.52;
  context.fillStyle = "rgba(0, 0, 0, 0.3)";
  context.fillRect(x - width * 0.47, bottom - height * 0.08, width * 0.94, height * 0.16);
  context.fillStyle = bodyColor;
  context.beginPath();
  context.moveTo(x - width * 0.5, bottom);
  context.lineTo(x + width * 0.5, bottom);
  context.lineTo(x + width * 0.32, top + height * 0.33);
  context.lineTo(x + width * 0.18, top + height * 0.05);
  context.lineTo(x - width * 0.18, top + height * 0.05);
  context.lineTo(x - width * 0.32, top + height * 0.33);
  context.closePath();
  context.fill();
  context.fillStyle = glassColor;
  context.beginPath();
  context.moveTo(x - width * 0.22, top + height * 0.4);
  context.lineTo(x + width * 0.22, top + height * 0.4);
  context.lineTo(x + width * 0.31, top + height * 0.63);
  context.lineTo(x - width * 0.31, top + height * 0.63);
  context.closePath();
  context.fill();
  context.fillStyle = "#20242b";
  context.fillRect(x - width * 0.46, bottom - height * 0.18, width * 0.16, height * 0.16);
  context.fillRect(x + width * 0.3, bottom - height * 0.18, width * 0.16, height * 0.16);
  context.fillStyle = "#b51225";
  context.fillRect(x - width * 0.31, bottom - height * 0.1, width * 0.16, height * 0.07);
  context.fillRect(x + width * 0.15, bottom - height * 0.1, width * 0.16, height * 0.07);
}

function carColor(index) {
  return ["#f08c24", "#4aa6d6", "#8b65d7", "#58b957", "#f6d34f"][index % 5];
}

function carBounds(car, index) {
  const point = screenPoint(car.lane, car.z);
  const width = 58 * playerZ / car.z;
  const height = 64 * playerZ / car.z;
  return { x: point.x, y: point.y - height * 0.48, width, height, color: carColor(index) };
}

function drawPlayer() {
  if (player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 12) % 2 === 0) {
    return;
  }
  const steering = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
  const point = screenPoint(player.x, playerZ);
  context.save();
  context.translate(point.x, point.y - 64 * 0.48);
  context.rotate(steering * 0.065 * player.speed / 318);
  drawCarSprite(0, 0, 58, 64, colors.playerBody, colors.playerGlass);
  context.fillStyle = "#171d29";
  context.fillRect(-34, 8, 12, 23);
  context.fillRect(22, 8, 12, 23);
  context.fillStyle = "#ff4545";
  context.fillRect(-35, 16, 70, 7);
  context.restore();
}

function drawFrame() {
  buildRoad();
  drawBackground();
  drawRoad();
  const objects = [
    ...scenery.map((item) => ({ z: item.z, draw: () => drawBillboard(item) })),
    ...trafficCars.map((car, index) => ({ z: car.z, draw: () => {
      const b = carBounds(car, index);
      drawCarSprite(b.x, b.y, b.width, b.height, b.color, "#dff4ff");
    } })),
  ];
  objects.filter((item) => item.z >= nearZ && item.z <= farZ)
    .sort((a, b) => b.z - a.z).forEach((item) => item.draw());
  drawPlayer();
}

function setActionState(action, isDown) {
  if (Object.prototype.hasOwnProperty.call(inputState, action)) {
    inputState[action] = isDown;
  }
}

function resetInputs() {
  inputState.left = false;
  inputState.right = false;
  inputState.accelerate = false;
  inputState.brake = false;
  touchButtons.forEach((button) => button.classList.remove("is-active"));
}

function startGame() {
  player.x = 0;
  player.speed = 120;
  player.lives = 3;
  player.invulnerableTimer = 0;
  road.curve = 0;
  road.position = 0;
  buildRoad();
  trafficCars.length = 0;
  scenery.length = 0;
  passedCars = 0;
  distanceMiles = 0;
  spawnTimer = 550;
  sceneryTimer = 300;
  running = true;
  paused = false;
  resetButton.textContent = "Reset";
  updatePauseButton();
  updateStatus("Green flag! Hold the racing line and pass cleanly.");
  updateHud();
}

function stopGame(message) {
  running = false;
  paused = false;
  resetButton.textContent = "Start";
  updatePauseButton();
  updateStatus(message);
}

function togglePause() {
  if (!running) return;
  paused = !paused;
  updatePauseButton();
  updateStatus(paused ? "Paused." : "Back on track.");
}

function crash(message) {
  if (player.invulnerableTimer > 0 || !running) return;
  player.lives -= 1;
  player.speed = 95;
  player.x *= 0.35;
  player.invulnerableTimer = 1.6;
  if (player.lives <= 0) {
    stopGame(message || "Out of lives. Press Start for another race.");
  } else {
    updateStatus(message || "Crash! Recover and get back up to speed.");
  }
  updateHud();
}

function spawnTrafficCar() {
  const occupiedLanes = trafficCars.filter((car) => car.z > farZ - 900).map((car) => car.lane);
  const availableLanes = lanes.filter((lane) => !occupiedLanes.includes(lane));
  const lane = availableLanes[Math.floor(Math.random() * availableLanes.length)] ?? lanes[Math.floor(Math.random() * lanes.length)];
  trafficCars.push({ lane, speed: 90 + Math.random() * 105, z: farZ });
}

function updatePlayer(deltaSeconds) {
  const steering = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
  const acceleration = inputState.accelerate ? 190 : 0;
  const braking = inputState.brake ? 270 : 0;
  player.speed += (acceleration - braking - 54) * deltaSeconds;
  player.speed = clamp(player.speed, 0, 318);

  const steerRate = 2.2 * Math.min(1, player.speed / 100);
  player.x += steering * steerRate * deltaSeconds;
  player.x -= road.curve * (player.speed / 318) ** 2 * deltaSeconds * 1.45;
  player.x = clamp(player.x, -1.18, 1.18);

  if (Math.abs(player.x) > 0.94) {
    player.speed = Math.max(0, player.speed - 120 * deltaSeconds);
  }
  if (Math.abs(player.x) > 1.08) {
    crash("You dropped wheels off the course!");
  }

  if (player.invulnerableTimer > 0) {
    player.invulnerableTimer = Math.max(0, player.invulnerableTimer - deltaSeconds);
  }
}

function updateRoad(deltaSeconds) {
  road.position += player.speed * worldSpeed * deltaSeconds;
  road.curve = curveAt(road.position);
}

function updateTraffic(deltaSeconds) {
  spawnTimer -= deltaSeconds * 1000;
  if (spawnTimer <= 0) {
    spawnTrafficCar();
    spawnTimer = 520 + Math.random() * 760 - clamp(player.speed / 318, 0, 1) * 170;
  }

  for (let i = trafficCars.length - 1; i >= 0; i -= 1) {
    const car = trafficCars[i];
    const relativeSpeed = player.speed - car.speed;
    const previousZ = car.z;
    car.z -= relativeSpeed * worldSpeed * deltaSeconds;
    if (car.z > farZ + 1200) {
      trafficCars.splice(i, 1);
      continue;
    }

    if (Math.min(previousZ, car.z) < playerZ + 55 && Math.max(previousZ, car.z) > playerZ - 55) {
      if (Math.abs(car.lane - player.x) * roadHalfWidth < 68) {
        trafficCars.splice(i, 1);
        crash("Traffic collision!");
        continue;
      }
    }
    if (car.z < nearZ) {
      trafficCars.splice(i, 1);
      passedCars += 1;
    }
  }
}

function updateScenery(deltaSeconds) {
  sceneryTimer -= deltaSeconds * 1000 * player.speed / 180;
  if (sceneryTimer <= 0) {
    scenery.push({ side: Math.random() < 0.5 ? -1 : 1, z: farZ, color: Math.random() < 0.5 ? "#f13b32" : "#2b6edb" });
    sceneryTimer = 900 + Math.random() * 900;
  }
  for (let i = scenery.length - 1; i >= 0; i -= 1) {
    scenery[i].z -= player.speed * worldSpeed * deltaSeconds;
    if (scenery[i].z < nearZ) scenery.splice(i, 1);
  }
}

function updateDistance(deltaSeconds) {
  distanceMiles += player.speed * deltaSeconds / 3600;
}

function step(time = 0) {
  const deltaMs = Math.min(48, Math.max(0, time - lastTime));
  const deltaSeconds = deltaMs / 1000;
  lastTime = time;
  if (running && !paused) {
    updateRoad(deltaSeconds);
    updatePlayer(deltaSeconds);
    updateTraffic(deltaSeconds);
    updateScenery(deltaSeconds);
    updateDistance(deltaSeconds);
    updateHud();
  }
  drawFrame();
  window.requestAnimationFrame(step);
}

function handleKeyDown(event) {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    setActionState("left", true);
    event.preventDefault();
  }
  if (event.code === "ArrowRight" || event.code === "KeyD") {
    setActionState("right", true);
    event.preventDefault();
  }
  if (event.code === "ArrowUp" || event.code === "KeyW") {
    setActionState("accelerate", true);
    event.preventDefault();
  }
  if (event.code === "ArrowDown" || event.code === "KeyS") {
    setActionState("brake", true);
    event.preventDefault();
  }
  if (event.code === "Space") {
    startGame();
    event.preventDefault();
  }
  if (event.code === "KeyP") togglePause();
}

function handleKeyUp(event) {
  if (event.code === "ArrowLeft" || event.code === "KeyA") setActionState("left", false);
  if (event.code === "ArrowRight" || event.code === "KeyD") setActionState("right", false);
  if (event.code === "ArrowUp" || event.code === "KeyW") setActionState("accelerate", false);
  if (event.code === "ArrowDown" || event.code === "KeyS") setActionState("brake", false);
}

resetButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", togglePause);
backButton.addEventListener("click", () => {
  window.location.href = "../index.html";
});
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", resetInputs);

touchButtons.forEach((button) => {
  const action = button.dataset.action;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.classList.add("is-active");
    setActionState(action, true);
  });
  button.addEventListener("pointerup", (event) => {
    event.preventDefault();
    button.classList.remove("is-active");
    setActionState(action, false);
  });
  button.addEventListener("pointerleave", () => {
    button.classList.remove("is-active");
    setActionState(action, false);
  });
  button.addEventListener("pointercancel", () => {
    button.classList.remove("is-active");
    setActionState(action, false);
  });
});

updateHud();
updateStatus("Press Start to race.");
updatePauseButton();
drawFrame();
window.requestAnimationFrame(step);
