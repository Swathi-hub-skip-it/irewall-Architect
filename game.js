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
  // Control room & network environment
  firewallCore: {
    x: CONFIG.LOGICAL_WIDTH / 2,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 10,
    radius: 76,
    rotation: 0,
    pulsePhase: 0,
    shieldActive: true,
    integrity: 100,
  },
  incomingNodes: [
    { id: "IN-01", label: "EXT-GATE A", x: 130, y: 180, status: "active" },
    { id: "IN-02", label: "EXT-GATE B", x: 130, y: 370, status: "active" },
    { id: "IN-03", label: "EXT-GATE C", x: 130, y: 560, status: "warning" },
  ],
  serverStations: [
    { id: "SRV-01", label: "AUTH DB", x: 1120, y: 180, load: 0.42, leds: [1, 1, 0, 1] },
    { id: "SRV-02", label: "CORE API", x: 1120, y: 370, load: 0.68, leds: [1, 1, 1, 0] },
    { id: "SRV-03", label: "VAULT", x: 1120, y: 560, load: 0.25, leds: [1, 0, 1, 1] },
  ],
  packets: [],
  packetSpawnTimer: 0,
  bgParticles: Array.from({ length: 36 }, (_, i) => ({
    x: (i * 197) % CONFIG.LOGICAL_WIDTH,
    y: (i * 113) % CONFIG.LOGICAL_HEIGHT,
    speed: 12 + (i % 5) * 6,
    size: 1.5 + (i % 3) * 0.8,
    alpha: 0.15 + (i % 4) * 0.08,
  })),
};

function startGame() {
  gameState.current = GAME_STATES.PLAYING;
}

function spawnNetworkPacket() {
  const isIncoming = Math.random() < 0.65;
  const lane = Math.floor(Math.random() * 3);
  const isThreat = isIncoming && Math.random() < 0.25;

  if (isIncoming) {
    const start = gameState.incomingNodes[lane];
    gameState.packets.push({
      x: start.x + 36,
      y: start.y,
      targetX: gameState.firewallCore.x - 70,
      targetY: gameState.firewallCore.y,
      speed: 150 + Math.random() * 70,
      isThreat,
      direction: "in",
      lane,
      radius: isThreat ? 7 : 5,
    });
  } else {
    const end = gameState.serverStations[lane];
    gameState.packets.push({
      x: gameState.firewallCore.x + 70,
      y: gameState.firewallCore.y,
      targetX: end.x - 46,
      targetY: end.y,
      speed: 160 + Math.random() * 60,
      isThreat: false,
      direction: "out",
      lane,
      radius: 5,
    });
  }
}

function updateGame(dt) {
  gameState.elapsedTime += dt;

  // Animate background cyber particles in all states
  for (const p of gameState.bgParticles) {
    p.y -= p.speed * dt;
    if (p.y < -10) {
      p.y = CONFIG.LOGICAL_HEIGHT + 10;
    }
  }

  if (gameState.current === GAME_STATES.TITLE) {
    gameState.startButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.startButton
    );
    return;
  }

  // Animate central firewall control panel
  gameState.firewallCore.rotation += dt * 0.65;
  gameState.firewallCore.pulsePhase += dt * 2.5;

  // Spawn and move animated network packets
  gameState.packetSpawnTimer += dt;
  if (gameState.packetSpawnTimer >= 0.45) {
    gameState.packetSpawnTimer = 0;
    spawnNetworkPacket();
  }

  for (let i = gameState.packets.length - 1; i >= 0; i--) {
    const pkt = gameState.packets[i];
    const dx = pkt.targetX - pkt.x;
    const dy = pkt.targetY - pkt.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 6) {
      gameState.packets.splice(i, 1);
    } else {
      pkt.x += (dx / dist) * pkt.speed * dt;
      pkt.y += (dy / dist) * pkt.speed * dt;
    }
  }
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
  // Deep cyber control-room gradient
  const grad = ctx.createRadialGradient(
    CONFIG.LOGICAL_WIDTH / 2,
    CONFIG.LOGICAL_HEIGHT / 2,
    60,
    CONFIG.LOGICAL_WIDTH / 2,
    CONFIG.LOGICAL_HEIGHT / 2,
    780
  );
  grad.addColorStop(0, "#101c36");
  grad.addColorStop(1, "#060a14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  // Subtle perspective grid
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

  // Floating cyber data particles
  for (const p of gameState.bgParticles) {
    ctx.fillStyle = `rgba(0, 229, 255, ${p.alpha})`;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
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

function drawControlRoomHUD() {
  // Top control bar
  ctx.fillStyle = "rgba(10, 18, 36, 0.85)";
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, 56);
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.lineTo(CONFIG.LOGICAL_WIDTH, 56);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FIREWALL ARCHITECT // CONTROL ROOM", 24, 28);

  ctx.textAlign = "right";
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `SHIELD INTEGRITY: ${gameState.firewallCore.integrity}%   |   STATUS: ONLINE`,
    CONFIG.LOGICAL_WIDTH - 24,
    28
  );

  // Subtle corner brackets for futuristic HUD framing
  ctx.strokeStyle = "rgba(0, 229, 255, 0.4)";
  ctx.lineWidth = 2;
  const m = 16;
  const len = 24;
  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(m, CONFIG.LOGICAL_HEIGHT - m - len);
  ctx.lineTo(m, CONFIG.LOGICAL_HEIGHT - m);
  ctx.lineTo(m + len, CONFIG.LOGICAL_HEIGHT - m);
  ctx.stroke();
  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(CONFIG.LOGICAL_WIDTH - m - len, CONFIG.LOGICAL_HEIGHT - m);
  ctx.lineTo(CONFIG.LOGICAL_WIDTH - m, CONFIG.LOGICAL_HEIGHT - m);
  ctx.lineTo(CONFIG.LOGICAL_WIDTH - m, CONFIG.LOGICAL_HEIGHT - m - len);
  ctx.stroke();
}

function drawNetworkPaths() {
  const core = gameState.firewallCore;

  // Incoming paths (left -> center)
  for (const node of gameState.incomingNodes) {
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(node.x + 36, node.y);
    ctx.lineTo(core.x - 70, core.y);
    ctx.stroke();

    // Animated dashed signal flow
    ctx.save();
    ctx.strokeStyle = "rgba(0, 229, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -gameState.elapsedTime * 45;
    ctx.beginPath();
    ctx.moveTo(node.x + 36, node.y);
    ctx.lineTo(core.x - 70, core.y);
    ctx.stroke();
    ctx.restore();
  }

  // Outgoing paths (center -> right)
  for (const srv of gameState.serverStations) {
    ctx.strokeStyle = "rgba(52, 211, 153, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(core.x + 70, core.y);
    ctx.lineTo(srv.x - 46, srv.y);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -gameState.elapsedTime * 45;
    ctx.beginPath();
    ctx.moveTo(core.x + 70, core.y);
    ctx.lineTo(srv.x - 46, srv.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawIncomingNodeSprite(node) {
  const isWarn = node.status === "warning";
  const color = isWarn ? "#f59e0b" : "#38bdf8";

  // Outer hex/box frame
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(node.x - 36, node.y - 28, 72, 56, 8);
  ctx.fill();
  ctx.stroke();

  // Pulsing port indicator
  const pulse = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 4);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.5 + pulse * 0.5;
  ctx.beginPath();
  ctx.arc(node.x + 22, node.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Labels
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(node.id, node.x - 6, node.y - 8);
  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(node.label, node.x - 6, node.y + 10);
}

function drawServerStationSprite(srv) {
  // Server rack chassis
  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(srv.x - 46, srv.y - 38, 92, 76, 8);
  ctx.fill();
  ctx.stroke();

  // Server blades & animated status LEDs
  for (let i = 0; i < 3; i++) {
    const bladeY = srv.y - 24 + i * 16;
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fillRect(srv.x - 36, bladeY, 72, 11);

    const ledOn =
      (srv.leds[i] + Math.floor(gameState.elapsedTime * 2 + i)) % 2 === 0;
    ctx.fillStyle = ledOn ? "#34d399" : "#065f46";
    ctx.fillRect(srv.x - 31, bladeY + 3, 5, 5);
  }

  // Label
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`${srv.id} · ${srv.label}`, srv.x, srv.y + 27);
}

function drawFirewallCore() {
  const core = gameState.firewallCore;
  const pulse = Math.sin(core.pulsePhase) * 4;

  // Outer glow
  const glow = ctx.createRadialGradient(
    core.x,
    core.y,
    core.radius * 0.3,
    core.x,
    core.y,
    core.radius + 35
  );
  glow.addColorStop(0, "rgba(0, 229, 255, 0.25)");
  glow.addColorStop(1, "rgba(0, 229, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(core.x, core.y, core.radius + 35, 0, Math.PI * 2);
  ctx.fill();

  // Rotating segmented shield ring
  ctx.save();
  ctx.translate(core.x, core.y);
  ctx.rotate(core.rotation);
  ctx.strokeStyle = CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      core.radius + pulse * 0.5,
      i * (Math.PI / 2) + 0.15,
      (i + 1) * (Math.PI / 2) - 0.15
    );
    ctx.stroke();
  }
  ctx.restore();

  // Inner control panel core
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(core.x, core.y, core.radius - 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FIREWALL", core.x, core.y - 10);
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CORE PANEL", core.x, core.y + 10);
}

function drawPackets() {
  for (const pkt of gameState.packets) {
    ctx.fillStyle = pkt.isThreat
      ? "#ef4444"
      : pkt.direction === "in"
      ? "#00e5ff"
      : "#34d399";
    ctx.beginPath();
    ctx.arc(pkt.x, pkt.y, pkt.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGameplayScreen() {
  drawNetworkPaths();
  drawPackets();

  for (const node of gameState.incomingNodes) {
    drawIncomingNodeSprite(node);
  }
  for (const srv of gameState.serverStations) {
    drawServerStationSprite(srv);
  }

  drawFirewallCore();
  drawControlRoomHUD();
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
