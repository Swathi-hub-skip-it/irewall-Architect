"use strict";

// ============================================================================
// 1. CONFIGURATION & CANVAS INITIALIZATION (RESPONSIVE SCALING)
// ============================================================================

const CONFIG = {
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  BG_COLOR: "#0b1120",
  GRID_COLOR: "rgba(0, 229, 255, 0.06)",
  ACCENT_COLOR: "#00e5ff",
  TEXT_PRIMARY: "#e2e8f0",
  TEXT_MUTED: "#94a3b8",
};

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const viewport = {
  scale: 1,
  dpr: 1,
};

function resizeCanvas() {
  viewport.dpr = window.devicePixelRatio || 1;
  const maxWidth = window.innerWidth;
  const maxHeight = window.innerHeight;

  const scaleX = maxWidth / CONFIG.LOGICAL_WIDTH;
  const scaleY = maxHeight / CONFIG.LOGICAL_HEIGHT;
  viewport.scale = Math.min(scaleX, scaleY);

  const displayWidth = Math.floor(CONFIG.LOGICAL_WIDTH * viewport.scale);
  const displayHeight = Math.floor(CONFIG.LOGICAL_HEIGHT * viewport.scale);

  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;

  canvas.width = Math.floor(CONFIG.LOGICAL_WIDTH * viewport.dpr);
  canvas.height = Math.floor(CONFIG.LOGICAL_HEIGHT * viewport.dpr);

  ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// ============================================================================
// 2. GAME STATE & LOGIC
// ============================================================================

const GAME_STATES = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
};

const gameState = {
  current: GAME_STATES.TITLE,
  elapsedTime: 0,
  startButton: {
    x: CONFIG.LOGICAL_WIDTH / 2 - 120,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 70,
    width: 240,
    height: 56,
    hovered: false,
  },
};

function startGame() {
  gameState.current = GAME_STATES.PLAYING;
}

function updateGame(dt) {
  gameState.elapsedTime += dt;

  if (gameState.current === GAME_STATES.TITLE) {
    gameState.startButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.startButton
    );
    return;
  }

  // Active gameplay logic will be added here
}

// ============================================================================
// 3. COLLISION DETECTION
// ============================================================================

function isPointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.width &&
    py >= rect.y &&
    py <= rect.y + rect.height
  );
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function circlesOverlap(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const radiusSum = a.radius + b.radius;
  return dx * dx + dy * dy <= radiusSum * radiusSum;
}

// ============================================================================
// 4. INPUT HANDLING
// ============================================================================

const input = {
  mouse: {
    x: 0,
    y: 0,
    isDown: false,
  },
  keys: new Set(),
};

function toLogicalCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CONFIG.LOGICAL_WIDTH,
    y: ((clientY - rect.top) / rect.height) * CONFIG.LOGICAL_HEIGHT,
  };
}

canvas.addEventListener("mousemove", (e) => {
  const pos = toLogicalCoords(e.clientX, e.clientY);
  input.mouse.x = pos.x;
  input.mouse.y = pos.y;
});

canvas.addEventListener("mousedown", (e) => {
  const pos = toLogicalCoords(e.clientX, e.clientY);
  input.mouse.x = pos.x;
  input.mouse.y = pos.y;
  input.mouse.isDown = true;

  if (
    gameState.current === GAME_STATES.TITLE &&
    isPointInRect(pos.x, pos.y, gameState.startButton)
  ) {
    startGame();
  }
});

window.addEventListener("mouseup", () => {
  input.mouse.isDown = false;
});

window.addEventListener("keydown", (e) => {
  input.keys.add(e.code);

  if (
    gameState.current === GAME_STATES.TITLE &&
    (e.code === "Enter" || e.code === "Space")
  ) {
    startGame();
  }
});

window.addEventListener("keyup", (e) => {
  input.keys.delete(e.code);
});

// ============================================================================
// 5. RENDERING
// ============================================================================

function drawBackgroundGrid() {
  ctx.fillStyle = CONFIG.BG_COLOR;
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  ctx.strokeStyle = CONFIG.GRID_COLOR;
  ctx.lineWidth = 1;
  const gridSize = 40;

  ctx.beginPath();
  for (let x = 0; x <= CONFIG.LOGICAL_WIDTH; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CONFIG.LOGICAL_HEIGHT);
  }
  for (let y = 0; y <= CONFIG.LOGICAL_HEIGHT; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(CONFIG.LOGICAL_WIDTH, y);
  }
  ctx.stroke();
}

function drawTitleScreen() {
  const centerX = CONFIG.LOGICAL_WIDTH / 2;
  const centerY = CONFIG.LOGICAL_HEIGHT / 2;

  // Title
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.font = "bold 64px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FIREWALL ARCHITECT", centerX, centerY - 80);

  // Subtitle
  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "22px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    "Design, defend, and route network traffic",
    centerX,
    centerY - 20
  );

  // Start Button
  const btn = gameState.startButton;
  ctx.fillStyle = btn.hovered
    ? "rgba(0, 229, 255, 0.22)"
    : "rgba(0, 229, 255, 0.1)";
  ctx.strokeStyle = CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.width, btn.height, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("START SIMULATION", centerX, btn.y + btn.height / 2);

  // Hint
  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Press ENTER or SPACE to begin", centerX, btn.y + btn.height + 32);
}

function drawGameplayScreen() {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 28px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    "SIMULATION ACTIVE",
    CONFIG.LOGICAL_WIDTH / 2,
    CONFIG.LOGICAL_HEIGHT / 2
  );
}

function renderGame() {
  drawBackgroundGrid();

  if (gameState.current === GAME_STATES.TITLE) {
    drawTitleScreen();
  } else {
    drawGameplayScreen();
  }
}

// ============================================================================
// 6. MAIN GAME LOOP
// ============================================================================

let lastTimestamp = 0;

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
  lastTimestamp = timestamp;

  updateGame(dt);
  renderGame();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame((timestamp) => {
  lastTimestamp = timestamp;
  requestAnimationFrame(gameLoop);
});
