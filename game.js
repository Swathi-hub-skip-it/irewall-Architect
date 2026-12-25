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
// 1B. AUDIO SYSTEM (WEB AUDIO API)
// ============================================================================

const audio = {
  ctx: null,
  muted: false,
  volume: 0.35,
  musicTimer: null,
  musicStep: 0,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  },

  playTone(freq, duration, type = "sine", gainScale = 0.25, slideTo = null) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(this.volume * gainScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  playButton() {
    this.playTone(620, 0.07, "triangle", 0.2, 780);
  },

  playFirewallActivate() {
    this.playTone(240, 0.22, "sawtooth", 0.18, 520);
  },

  playAttackDetect() {
    this.playTone(880, 0.09, "sine", 0.12, 660);
  },

  playBlockSuccess() {
    this.playTone(520, 0.12, "triangle", 0.22, 860);
  },

  playLevelComplete() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.16, "triangle", 0.25), idx * 90);
    });
  },

  startMusic() {
    if (this.musicTimer) return;
    const bassNotes = [110, 110, 130.81, 98];
    this.musicTimer = setInterval(() => {
      if (this.muted || gameState.current !== GAME_STATES.PLAYING) return;
      const note = bassNotes[this.musicStep % bassNotes.length];
      this.playTone(note, 0.38, "sine", 0.08);
      this.musicStep += 1;
    }, 450);
  },

  toggleMute() {
    this.muted = !this.muted;
  },

  adjustVolume(delta) {
    this.volume = Math.max(0, Math.min(1, Math.round((this.volume + delta) * 10) / 10));
  },
};

// ============================================================================
// 2. GAME STATE & LOGIC
// ============================================================================

const ATTACK_CATEGORIES = {
  MALWARE: {
    key: "MALWARE",
    name: "Malware",
    color: "#ef4444",
    severity: "HIGH",
    port: 445,
    description: "Malicious payload attempting system infiltration.",
  },
  PHISHING: {
    key: "PHISHING",
    name: "Phishing",
    color: "#f59e0b",
    severity: "MEDIUM",
    port: 25,
    description: "Deceptive credential harvesting attempt.",
  },
  UNAUTHORIZED_ACCESS: {
    key: "UNAUTHORIZED_ACCESS",
    name: "Unauthorized Access",
    color: "#a855f7",
    severity: "HIGH",
    port: 22,
    description: "Brute-force or invalid token login attempt.",
  },
  DENIAL_OF_SERVICE: {
    key: "DENIAL_OF_SERVICE",
    name: "Denial of Service",
    color: "#ec4899",
    severity: "CRITICAL",
    port: 80,
    description: "High-volume flood targeting service availability.",
  },
};

const ATTACK_KEYS = Object.keys(ATTACK_CATEGORIES);

const GAME_STATES = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
};

const gameState = {
  current: GAME_STATES.TITLE,
  elapsedTime: 0,
  stateTransitionAlpha: 1,
  startButton: {
    x: CONFIG.LOGICAL_WIDTH / 2 - 120,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 40,
    width: 240,
    height: 52,
    hovered: false,
  },
  lvl1Button: {
    x: CONFIG.LOGICAL_WIDTH / 2 - 125,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 108,
    width: 115,
    height: 40,
    hovered: false,
  },
  lvl2Button: {
    x: CONFIG.LOGICAL_WIDTH / 2 + 10,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 108,
    width: 115,
    height: 40,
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
  player: {
    x: CONFIG.LOGICAL_WIDTH / 2 - 170,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 10,
    radius: 18,
    speed: 260,
    facingX: 1,
    facingY: 0,
    isMoving: false,
    walkCycle: 0,
    nearbyStation: null,
    interactionMessage: "",
    interactionTimer: 0,
  },
  incomingNodes: [
    { id: "IN-01", label: "EXT-GATE A", x: 130, y: 180, status: "active" },
    { id: "IN-02", label: "EXT-GATE B", x: 130, y: 310, status: "active" },
    { id: "IN-03", label: "EXT-GATE C", x: 130, y: 440, status: "warning" },
    { id: "IN-04", label: "EXT-GATE D", x: 130, y: 560, status: "active", minLevel: 2 },
  ],
  serverStations: [
    { id: "SRV-01", label: "AUTH DB", x: 1120, y: 180, load: 0.42, leds: [1, 1, 0, 1] },
    { id: "SRV-02", label: "CORE API", x: 1120, y: 310, load: 0.68, leds: [1, 1, 1, 0] },
    { id: "SRV-03", label: "VAULT", x: 1120, y: 440, load: 0.25, leds: [1, 0, 1, 1] },
    { id: "SRV-04", label: "AI CORE", x: 1120, y: 560, load: 0.55, leds: [1, 1, 0, 0], minLevel: 2 },
  ],
  switchPanels: [
    { id: "SW-A", label: "DEEP SCAN", x: 470, y: 150, active: false },
    { id: "SW-B", label: "SURGE SHUNT", x: 810, y: 150, active: false },
  ],
  resources: {
    cpu: 38,
    bandwidth: 45,
    ruleBudget: 100,
    maxRuleBudget: 100,
  },
  packets: [],
  packetSpawnTimer: 0,
  nextPacketId: 1,
  selectedPacketId: null,
  // Firewall rule-building & active rules
  ruleBuilder: {
    selectedCategory: "MALWARE",
    selectedAction: "BLOCK",
    validationMessage: "",
    validationOk: true,
    validationTimer: 0,
  },
  firewallRules: [],
  nextRuleId: 1,
  tutorial: {
    step: 0,
    completed: false,
    feedback: "",
  },
  effects: [],
  evaluation: {
    score: 0,
    level: 1,
    levelTargetScore: 500,
    levelProgress: 0,
    timeRemaining: 75,
    blockedCount: 0,
    allowedCount: 0,
    breachCount: 0,
    feedbackMessage: "",
    feedbackOk: true,
    feedbackTimer: 0,
  },
  restartButton: {
    x: CONFIG.LOGICAL_WIDTH / 2 - 220,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 95,
    width: 200,
    height: 48,
    hovered: false,
  },
  menuButton: {
    x: CONFIG.LOGICAL_WIDTH / 2 + 20,
    y: CONFIG.LOGICAL_HEIGHT / 2 + 95,
    width: 200,
    height: 48,
    hovered: false,
  },
  loseReason: "",
  completedLevel: 1,
  bgParticles: Array.from({ length: 36 }, (_, i) => ({
    x: (i * 197) % CONFIG.LOGICAL_WIDTH,
    y: (i * 113) % CONFIG.LOGICAL_HEIGHT,
    speed: 12 + (i % 5) * 6,
    size: 1.5 + (i % 3) * 0.8,
    alpha: 0.15 + (i % 4) * 0.08,
  })),
};

function startGame(targetLevel = 1) {
  gameState.current = GAME_STATES.PLAYING;
  gameState.stateTransitionAlpha = 1;
  gameState.packets = [];
  gameState.effects = [];
  gameState.firewallRules = [];
  gameState.nextRuleId = 1;
  gameState.nextPacketId = 1;
  gameState.packetSpawnTimer = 0;
  gameState.selectedPacketId = null;
  gameState.firewallCore.integrity = 100;
  gameState.firewallCore.shieldActive = true;
  gameState.resources.ruleBudget = gameState.resources.maxRuleBudget;
  for (const sw of gameState.switchPanels) {
    sw.active = false;
  }
  gameState.player.x = CONFIG.LOGICAL_WIDTH / 2 - 170;
  gameState.player.y = CONFIG.LOGICAL_HEIGHT / 2 + 10;
  gameState.player.interactionMessage = "";
  gameState.player.interactionTimer = 0;
  gameState.evaluation.score = 0;
  gameState.evaluation.level = targetLevel;
  gameState.evaluation.levelTargetScore = targetLevel === 1 ? 500 : 1250;
  gameState.evaluation.levelProgress = 0;
  gameState.evaluation.timeRemaining = targetLevel === 1 ? 75 : 60;
  gameState.evaluation.blockedCount = 0;
  gameState.evaluation.allowedCount = 0;
  gameState.evaluation.breachCount = 0;
  gameState.evaluation.feedbackMessage = "";
  gameState.evaluation.feedbackTimer = 0;
  gameState.loseReason = "";
  gameState.tutorial.step = 0;
  gameState.tutorial.completed = targetLevel > 1;
  gameState.tutorial.feedback = "";
  audio.playFirewallActivate();
  audio.startMusic();
}

function spawnTrafficPattern() {
  const lvl = gameState.evaluation.level;
  if (lvl === 1) {
    spawnNetworkPacket();
    return;
  }

  // Level 2+: alternate between single packets, mixed waves, and simultaneous multi-lane bursts
  const roll = Math.random();
  if (roll < 0.35) {
    // Simultaneous multi-lane burst with mixed legitimate and attack traffic
    const burstCount = Math.min(3, 2 + Math.floor((lvl - 2) * 0.5));
    for (let i = 0; i < burstCount; i++) {
      spawnNetworkPacket(i);
    }
  } else {
    spawnNetworkPacket();
  }
}

function spawnNetworkPacket(forcedLane = null) {
  const isIncoming = forcedLane !== null ? true : Math.random() < 0.72;
  const activeIncoming = gameState.incomingNodes.filter(
    (n) =>
      (!n.minLevel || gameState.evaluation.level >= n.minLevel) &&
      !(n.id === "IN-04" && gameState.switchPanels[1].active)
  );
  const activeServers = gameState.serverStations.filter(
    (s) => !s.minLevel || gameState.evaluation.level >= s.minLevel
  );
  const lane =
    forcedLane !== null
      ? forcedLane % activeIncoming.length
      : Math.floor(Math.random() * activeIncoming.length);
  const isThreat = isIncoming && Math.random() < 0.55;
  const id = `PKT-${String(gameState.nextPacketId++).padStart(3, "0")}`;

  if (isIncoming) {
    const start = activeIncoming[lane];
    const availableAttacks =
      gameState.evaluation.level === 1
        ? ["MALWARE", "PHISHING"]
        : ATTACK_KEYS;
    const attackKey = isThreat
      ? availableAttacks[Math.floor(Math.random() * availableAttacks.length)]
      : null;
    const attackInfo = attackKey ? ATTACK_CATEGORIES[attackKey] : null;

    gameState.packets.push({
      id,
      x: start.x + 36,
      y: start.y,
      targetX: gameState.firewallCore.x - 70,
      targetY: gameState.firewallCore.y,
      speed: attackKey === "DENIAL_OF_SERVICE" ? 195 : 130 + Math.random() * 50,
      isThreat,
      attackType: attackKey,
      category: attackInfo ? attackInfo.name : "Benign Traffic",
      severity: attackInfo ? attackInfo.severity : "LOW",
      port: attackInfo ? attackInfo.port : 443,
      description: attackInfo
        ? attackInfo.description
        : "Standard encrypted network traffic.",
      sourceIP: `192.168.${10 + lane}.${20 + Math.floor(Math.random() * 200)}`,
      detected: false,
      identified: false,
      direction: "in",
      lane,
      radius: isThreat ? 11 : 6,
    });
  } else {
    const end = activeServers[lane % activeServers.length];
    gameState.packets.push({
      id,
      x: gameState.firewallCore.x + 70,
      y: gameState.firewallCore.y,
      targetX: end.x - 46,
      targetY: end.y,
      speed: 160 + Math.random() * 60,
      isThreat: false,
      attackType: null,
      category: "Verified Outbound",
      severity: "NONE",
      port: 443,
      description: "Cleared traffic routed to server station.",
      sourceIP: "10.0.0.1",
      detected: true,
      identified: true,
      direction: "out",
      lane,
      radius: 5,
    });
  }
}

function updateGame(dt) {
  gameState.elapsedTime += dt;
  if (gameState.stateTransitionAlpha > 0) {
    gameState.stateTransitionAlpha = Math.max(
      0,
      gameState.stateTransitionAlpha - dt * 2.5
    );
  }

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
    gameState.lvl1Button.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.lvl1Button
    );
    gameState.lvl2Button.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.lvl2Button
    );
    return;
  }

  if (gameState.current === GAME_STATES.PAUSED) {
    gameState.restartButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.restartButton
    );
    gameState.menuButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.menuButton
    );
    return;
  }

  if (
    gameState.current === GAME_STATES.GAME_OVER ||
    gameState.current === GAME_STATES.LEVEL_COMPLETE
  ) {
    gameState.restartButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.restartButton
    );
    gameState.menuButton.hovered = isPointInRect(
      input.mouse.x,
      input.mouse.y,
      gameState.menuButton
    );
    return;
  }

  // Level-based countdown timer (only runs during active gameplay)
  gameState.evaluation.timeRemaining = Math.max(
    0,
    gameState.evaluation.timeRemaining - dt
  );
  if (gameState.evaluation.timeRemaining <= 0) {
    gameState.loseReason = "TIME EXPIRED BEFORE REACHING TARGET SCORE";
    gameState.current = GAME_STATES.GAME_OVER;
    gameState.stateTransitionAlpha = 1;
    return;
  }
  if (gameState.firewallCore.integrity <= 0) {
    gameState.loseReason = "FIREWALL INTEGRITY DEPLETED BY BREACHES";
    gameState.current = GAME_STATES.GAME_OVER;
    gameState.stateTransitionAlpha = 1;
    return;
  }

  // Animate central firewall control panel
  gameState.firewallCore.rotation += dt * 0.65;
  gameState.firewallCore.pulsePhase += dt * 2.5;

  // Update player movement, collisions, and station proximity
  updatePlayer(dt);

  if (gameState.ruleBuilder.validationTimer > 0) {
    gameState.ruleBuilder.validationTimer = Math.max(
      0,
      gameState.ruleBuilder.validationTimer - dt
    );
  }

  if (gameState.evaluation.feedbackTimer > 0) {
    gameState.evaluation.feedbackTimer = Math.max(
      0,
      gameState.evaluation.feedbackTimer - dt
    );
  }

  // Spawn and move animated network packets with balanced wave frequencies
  const baseInterval =
    gameState.evaluation.level === 1
      ? 1.15
      : Math.max(0.38, 0.62 - (gameState.evaluation.level - 2) * 0.08);
  const waveMod =
    gameState.evaluation.level >= 2
      ? 0.12 * Math.sin(gameState.elapsedTime * 0.8)
      : 0;
  const spawnInterval = Math.max(0.3, baseInterval + waveMod);

  gameState.packetSpawnTimer += dt;
  if (gameState.packetSpawnTimer >= spawnInterval) {
    gameState.packetSpawnTimer = 0;
    spawnTrafficPattern();
  }

  for (let i = gameState.packets.length - 1; i >= 0; i--) {
    const pkt = gameState.packets[i];
    const dx = pkt.targetX - pkt.x;
    const dy = pkt.targetY - pkt.y;
    const dist = Math.hypot(dx, dy);

    // Attack detection & identification as traffic approaches the firewall core
    if (pkt.direction === "in") {
      const distToCore = Math.hypot(
        gameState.firewallCore.x - pkt.x,
        gameState.firewallCore.y - pkt.y
      );
      const deepScan = gameState.evaluation.level >= 2 && gameState.switchPanels[0].active;
      const detectRange = deepScan ? 540 : 420;
      const idRange = deepScan ? 420 : 300;
      if (distToCore < detectRange) {
        if (!pkt.detected && pkt.isThreat) audio.playAttackDetect();
        pkt.detected = true;
      }
      if (distToCore < idRange) pkt.identified = true;

      // Collision detection with the firewall barrier
      const barrier = {
        x: gameState.firewallCore.x,
        y: gameState.firewallCore.y,
        radius: gameState.firewallCore.radius + 6,
      };
      if (circlesOverlap({ x: pkt.x, y: pkt.y, radius: pkt.radius }, barrier)) {
        const result = evaluateIncomingPacket(pkt);
        spawnBarrierEffect(pkt.x, pkt.y, result);

        if (result === "blocked") {
          // Stop blocked attacks at the barrier
          if (gameState.selectedPacketId === pkt.id) {
            gameState.selectedPacketId = null;
          }
          gameState.packets.splice(i, 1);
          continue;
        } else {
          // Permitted or bypassed traffic passes through to a server station
          const srv = gameState.serverStations[pkt.lane];
          pkt.direction = "out";
          pkt.targetX = srv.x - 46;
          pkt.targetY = srv.y;
          continue;
        }
      }
    }

    if (dist < 6) {
      if (gameState.selectedPacketId === pkt.id) {
        gameState.selectedPacketId = null;
      }
      gameState.packets.splice(i, 1);
    } else {
      const speedMult =
        pkt.direction === "in" &&
        pkt.isThreat &&
        gameState.evaluation.level >= 2 &&
        gameState.switchPanels[0].active
          ? 0.75
          : 1;
      pkt.x += (dx / dist) * pkt.speed * speedMult * dt;
      pkt.y += (dy / dist) * pkt.speed * speedMult * dt;
    }
  }

  // Update barrier visual effects
  for (let i = gameState.effects.length - 1; i >= 0; i--) {
    const fx = gameState.effects[i];
    fx.age += dt;
    fx.radius += fx.expandSpeed * dt;
    if (fx.age >= fx.duration) {
      gameState.effects.splice(i, 1);
    }
  }
}

function getStationColliders() {
  const colliders = [
    {
      type: "core",
      id: "CORE",
      label: "FIREWALL CORE",
      shape: "circle",
      x: gameState.firewallCore.x,
      y: gameState.firewallCore.y,
      radius: gameState.firewallCore.radius - 10,
      ref: gameState.firewallCore,
    },
  ];

  for (const node of gameState.incomingNodes) {
    if (node.minLevel && gameState.evaluation.level < node.minLevel) continue;
    colliders.push({
      type: "incoming",
      id: node.id,
      label: node.label,
      shape: "rect",
      x: node.x - 36,
      y: node.y - 28,
      width: 72,
      height: 56,
      cx: node.x,
      cy: node.y,
      ref: node,
    });
  }

  for (const srv of gameState.serverStations) {
    if (srv.minLevel && gameState.evaluation.level < srv.minLevel) continue;
    colliders.push({
      type: "server",
      id: srv.id,
      label: srv.label,
      shape: "rect",
      x: srv.x - 46,
      y: srv.y - 38,
      width: 92,
      height: 76,
      cx: srv.x,
      cy: srv.y,
      ref: srv,
    });
  }

  if (gameState.evaluation.level >= 2) {
    for (const sw of gameState.switchPanels) {
      colliders.push({
        type: "switch",
        id: sw.id,
        label: sw.label,
        shape: "rect",
        x: sw.x - 32,
        y: sw.y - 20,
        width: 64,
        height: 40,
        cx: sw.x,
        cy: sw.y,
        ref: sw,
      });
    }
  }

  return colliders;
}

function updatePlayer(dt) {
  const p = gameState.player;
  let moveX = 0;
  let moveY = 0;

  if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) moveY -= 1;
  if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) moveY += 1;
  if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) moveX -= 1;
  if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) moveX += 1;

  p.isMoving = moveX !== 0 || moveY !== 0;

  if (p.isMoving) {
    const len = Math.hypot(moveX, moveY);
    moveX /= len;
    moveY /= len;
    p.facingX = moveX;
    p.facingY = moveY;
    p.walkCycle += dt * 12;

    const nextX = p.x + moveX * p.speed * dt;
    const nextY = p.y + moveY * p.speed * dt;

    // Resolve X and Y axes separately for smooth sliding along control panels
    const colliders = getStationColliders();

    let canMoveX = true;
    for (const c of colliders) {
      if (c.shape === "circle") {
        if (circlesOverlap({ x: nextX, y: p.y, radius: p.radius }, c)) {
          canMoveX = false;
          break;
        }
      } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (circleIntersectsRect(nextX, p.y, p.radius, c)) {
        canMoveX = false;
        break;
      }
    }
    if (canMoveX) p.x = nextX;

    let canMoveY = true;
    for (const c of colliders) {
      if (c.shape === "circle") {
        if (circlesOverlap({ x: p.x, y: nextY, radius: p.radius }, c)) {
          canMoveY = false;
          break;
        }
      } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (circleIntersectsRect(p.x, nextY, p.radius, c)) {
        canMoveY = false;
        break;
      }
    }
    if (canMoveY) p.y = nextY;
  }

  // Keep player inside the playable screen bounds (below the 56px HUD bar)
  const margin = p.radius + 8;
  p.x = Math.max(margin, Math.min(CONFIG.LOGICAL_WIDTH - margin, p.x));
  p.y = Math.max(56 + margin, Math.min(CONFIG.LOGICAL_HEIGHT - margin, p.y));

  // Detect nearest interactable firewall station
  p.nearbyStation = null;
  let bestDist = 95;
  for (const c of getStationColliders()) {
    const cx = c.shape === "circle" ? c.x : c.cx;
    const cy = c.shape === "circle" ? c.y : c.cy;
    const dist = Math.hypot(p.x - cx, p.y - cy);
    const threshold = c.shape === "circle" ? c.radius + 45 : 85;
    if (dist < threshold && dist < bestDist) {
      bestDist = dist;
      p.nearbyStation = c;
    }
  }

  if (p.interactionTimer > 0) {
    p.interactionTimer = Math.max(0, p.interactionTimer - dt);
  }
}

const RULE_CATEGORIES = [
  { key: "MALWARE", label: "Malware", cost: 25 },
  { key: "PHISHING", label: "Phishing", cost: 20 },
  { key: "UNAUTHORIZED_ACCESS", label: "Unauth", cost: 30 },
  { key: "DENIAL_OF_SERVICE", label: "DoS", cost: 35 },
  { key: "BENIGN", label: "Benign", cost: 15 },
];

function validateAndApplyRule() {
  const rb = gameState.ruleBuilder;
  if (!rb.selectedCategory || !rb.selectedAction) {
    rb.validationMessage = "Select a category and action.";
    rb.validationOk = false;
    rb.validationTimer = 2.5;
    return;
  }

  const catObj = RULE_CATEGORIES.find((c) => c.key === rb.selectedCategory);
  const cost = catObj ? catObj.cost : 25;
  if (rb.selectedCategory === "BENIGN" && rb.selectedAction === "BLOCK") {
    rb.validationMessage = "Invalid: Cannot BLOCK legitimate Benign traffic.";
    rb.validationOk = false;
    rb.validationTimer = 2.8;
    return;
  }

  if (gameState.resources.ruleBudget < cost) {
    rb.validationMessage = `Insufficient budget! Need ${cost}, have ${gameState.resources.ruleBudget}.`;
    rb.validationOk = false;
    rb.validationTimer = 2.8;
    return;
  }

  gameState.resources.ruleBudget -= cost;
  gameState.firewallRules.push({
    id: `R-${String(gameState.nextRuleId++).padStart(2, "0")}`,
    categoryKey: rb.selectedCategory,
    categoryLabel: catObj ? catObj.label : rb.selectedCategory,
    action: rb.selectedAction,
    cost,
  });

  rb.validationMessage = `Rule applied (-${cost} budget): ${rb.selectedAction} ${catObj.label}`;
  rb.validationOk = true;
  rb.validationTimer = 2.5;
  audio.playButton();
}

function evaluateIncomingPacket(pkt) {
  const ev = gameState.evaluation;
  const categoryKey = pkt.isThreat ? pkt.attackType : "BENIGN";
  const matchingRules = gameState.firewallRules.filter(
    (r) => r.categoryKey === categoryKey
  );
  const matchingRule = matchingRules[0] || null;
  const hasPriorityConflict =
    matchingRules.length > 1 &&
    matchingRules.some((r) => r.action !== matchingRule.action);

  let result = "allowed";
  if (pkt.isThreat) {
    if (matchingRule && matchingRule.action === "BLOCK") {
      ev.blockedCount += 1;
      ev.score += 100;
      ev.feedbackMessage = `BLOCKED ${pkt.category} (+100)`;
      ev.feedbackOk = true;
      ev.feedbackTimer = 2.0;
      audio.playBlockSuccess();
      result = "blocked";
    } else {
      ev.breachCount += 1;
      ev.score = Math.max(0, ev.score - 50);
      gameState.firewallCore.integrity = Math.max(
        0,
        gameState.firewallCore.integrity - 8
      );
      ev.feedbackMessage = hasPriorityConflict
        ? `PRIORITY CONFLICT: #1 ALLOW overrode BLOCK for ${pkt.category}! (-50)`
        : matchingRule
        ? `MISCONFIGURED: ${pkt.category} was ALLOWED! (-50)`
        : `MISSED: No BLOCK rule for ${pkt.category}! (-50)`;
      ev.feedbackOk = false;
      ev.feedbackTimer = 2.5;
      result = "breach";
    }
  } else {
    if (matchingRule && matchingRule.action === "BLOCK") {
      ev.score = Math.max(0, ev.score - 25);
      ev.feedbackMessage = `MISCONFIGURED: Legitimate traffic blocked! (-25)`;
      ev.feedbackOk = false;
      ev.feedbackTimer = 2.5;
      result = "blocked";
    } else {
      ev.allowedCount += 1;
      ev.score += 25;
      result = "allowed";
    }
  }

  // Unlock next level or complete Level 2 when required score is reached
  if (ev.score >= ev.levelTargetScore) {
    gameState.completedLevel = ev.level;
    gameState.current = GAME_STATES.LEVEL_COMPLETE;
    gameState.stateTransitionAlpha = 1;
    audio.playLevelComplete();
  }
  ev.levelProgress = Math.min(1, ev.score / ev.levelTargetScore);

  return result;
}

function spawnBarrierEffect(x, y, result) {
  const color =
    result === "blocked"
      ? "#00e5ff"
      : result === "allowed"
      ? "#34d399"
      : "#ef4444";
  gameState.effects.push({
    x,
    y,
    radius: 8,
    expandSpeed: 90,
    duration: 0.45,
    age: 0,
    color,
  });
}

function interactWithStation() {
  const p = gameState.player;
  if (!p.nearbyStation) return;

  const st = p.nearbyStation;
  if (st.type === "core") {
    st.ref.shieldActive = !st.ref.shieldActive;
    audio.playFirewallActivate();
    p.interactionMessage = `FIREWALL CORE: ${st.ref.shieldActive ? "SHIELD ENGAGED" : "STANDBY MODE"}`;
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (st.type === "incoming") {
    st.ref.status = "active";
    p.interactionMessage = `${st.id} (${st.label}): GATEWAY VERIFIED`;
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (st.type === "server") {
    p.interactionMessage = `${st.id} (${st.label}): LOAD ${Math.round(st.ref.load * 100)}%`;
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (st.type === "switch") {
    st.ref.active = !st.ref.active;
    p.interactionMessage = `${st.id} (${st.label}): ${st.ref.active ? "ENGAGED" : "DISENGAGED"}`;
  }
  p.interactionTimer = 2.2;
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

function circleIntersectsRect(cx, cy, radius, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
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

  if (gameState.current === GAME_STATES.TITLE) {
    if (isPointInRect(pos.x, pos.y, gameState.startButton)) {
      audio.playButton();
      startGame(1);
      return;
    }
    if (isPointInRect(pos.x, pos.y, gameState.lvl1Button)) {
      audio.playButton();
      startGame(1);
      return;
    }
    if (isPointInRect(pos.x, pos.y, gameState.lvl2Button)) {
      audio.playButton();
      startGame(2);
      return;
    }
    return;
  }

  if (gameState.current === GAME_STATES.PAUSED) {
    if (isPointInRect(pos.x, pos.y, { x: CONFIG.LOGICAL_WIDTH / 2 - 100, y: CONFIG.LOGICAL_HEIGHT / 2 + 20, width: 200, height: 48 })) {
      audio.playButton();
      gameState.current = GAME_STATES.PLAYING;
      return;
    }
    if (isPointInRect(pos.x, pos.y, gameState.restartButton)) {
      audio.playButton();
      startGame(gameState.evaluation.level);
      return;
    }
    if (isPointInRect(pos.x, pos.y, gameState.menuButton)) {
      audio.playButton();
      gameState.current = GAME_STATES.TITLE;
      gameState.stateTransitionAlpha = 1;
      return;
    }
    return;
  }

  if (
    gameState.current === GAME_STATES.GAME_OVER ||
    gameState.current === GAME_STATES.LEVEL_COMPLETE
  ) {
    if (isPointInRect(pos.x, pos.y, gameState.restartButton)) {
      audio.playButton();
      if (
        gameState.current === GAME_STATES.LEVEL_COMPLETE &&
        gameState.completedLevel === 1
      ) {
        // Advance to Level 2
        const ev = gameState.evaluation;
        ev.level = 2;
        ev.levelTargetScore += 750;
        ev.levelProgress = Math.min(1, ev.score / ev.levelTargetScore);
        ev.timeRemaining = 60;
        gameState.packets = [];
        gameState.effects = [];
        gameState.current = GAME_STATES.PLAYING;
        gameState.stateTransitionAlpha = 1;
      } else {
        startGame();
      }
      return;
    }
    if (isPointInRect(pos.x, pos.y, gameState.menuButton)) {
      audio.playButton();
      gameState.current = GAME_STATES.TITLE;
      gameState.stateTransitionAlpha = 1;
      return;
    }
  }

  if (gameState.current === GAME_STATES.PLAYING) {
    // 0. Audio HUD controls (Mute, Vol-, Vol+)
    if (isPointInRect(pos.x, pos.y, { x: 380, y: 16, width: 52, height: 24 })) {
      audio.toggleMute();
      return;
    }
    if (isPointInRect(pos.x, pos.y, { x: 438, y: 16, width: 24, height: 24 })) {
      audio.adjustVolume(-0.1);
      audio.playButton();
      return;
    }
    if (isPointInRect(pos.x, pos.y, { x: 466, y: 16, width: 24, height: 24 })) {
      audio.adjustVolume(0.1);
      audio.playButton();
      return;
    }

    if (isPointInRect(pos.x, pos.y, { x: 496, y: 16, width: 54, height: 24 })) {
      audio.playButton();
      gameState.current = GAME_STATES.PAUSED;
      return;
    }

    // Tutorial Continue button
    if (
      gameState.evaluation.level === 1 &&
      !gameState.tutorial.completed &&
      isPointInRect(pos.x, pos.y, { x: 350, y: 102, width: 74, height: 22 })
    ) {
      gameState.tutorial.step += 1;
      if (gameState.tutorial.step > 3) {
        gameState.tutorial.completed = true;
      }
      return;
    }

    // 1. Check Rule Builder UI clicks
    const rbX = 430;
    const rbY = 586;
    for (let i = 0; i < RULE_CATEGORIES.length; i++) {
      const btnRect = {
        x: rbX + 12 + i * 72,
        y: rbY + 30,
        width: 66,
        height: 24,
      };
      if (isPointInRect(pos.x, pos.y, btnRect)) {
        gameState.ruleBuilder.selectedCategory = RULE_CATEGORIES[i].key;
        return;
      }
    }

    // Allow / Block action buttons
    if (isPointInRect(pos.x, pos.y, { x: rbX + 12, y: rbY + 62, width: 84, height: 26 })) {
      gameState.ruleBuilder.selectedAction = "ALLOW";
      return;
    }
    if (isPointInRect(pos.x, pos.y, { x: rbX + 104, y: rbY + 62, width: 84, height: 26 })) {
      gameState.ruleBuilder.selectedAction = "BLOCK";
      return;
    }

    // Apply Rule button
    if (isPointInRect(pos.x, pos.y, { x: rbX + 204, y: rbY + 62, width: 164, height: 26 })) {
      validateAndApplyRule();
      return;
    }

    // Active Rules priority reorder (▲ / ▼) & remove ([×]) clicks
    const arX = 826;
    const arY = 586;
    for (let i = 0; i < Math.min(gameState.firewallRules.length, 4); i++) {
      const ry = arY + 28 + i * 20;
      if (i > 0 && isPointInRect(pos.x, pos.y, { x: arX + 162, y: ry, width: 16, height: 16 })) {
        const tmp = gameState.firewallRules[i - 1];
        gameState.firewallRules[i - 1] = gameState.firewallRules[i];
        gameState.firewallRules[i] = tmp;
        return;
      }
      if (
        i < gameState.firewallRules.length - 1 &&
        isPointInRect(pos.x, pos.y, { x: arX + 182, y: ry, width: 16, height: 16 })
      ) {
        const tmp = gameState.firewallRules[i + 1];
        gameState.firewallRules[i + 1] = gameState.firewallRules[i];
        gameState.firewallRules[i] = tmp;
        return;
      }
      const rmRect = { x: arX + 204, y: ry, width: 18, height: 16 };
      if (isPointInRect(pos.x, pos.y, rmRect)) {
        const [removed] = gameState.firewallRules.splice(i, 1);
        gameState.resources.ruleBudget = Math.min(
          gameState.resources.maxRuleBudget,
          gameState.resources.ruleBudget + (removed.cost || 0)
        );
        return;
      }
    }

    // Switch panel direct click in Level 2+
    if (gameState.evaluation.level >= 2) {
      for (const sw of gameState.switchPanels) {
        if (
          isPointInRect(pos.x, pos.y, {
            x: sw.x - 32,
            y: sw.y - 20,
            width: 64,
            height: 40,
          })
        ) {
          sw.active = !sw.active;
          gameState.player.interactionMessage = `${sw.id} (${sw.label}): ${sw.active ? "ENGAGED" : "DISENGAGED"}`;
          gameState.player.interactionTimer = 2.0;
          return;
        }
      }
    }

    // 2. Check incoming packet selection
    let clickedPacket = null;
    for (let i = gameState.packets.length - 1; i >= 0; i--) {
      const pkt = gameState.packets[i];
      if (Math.hypot(pos.x - pkt.x, pos.y - pkt.y) <= pkt.radius + 8) {
        clickedPacket = pkt;
        break;
      }
    }
    gameState.selectedPacketId = clickedPacket ? clickedPacket.id : null;
    if (
      clickedPacket &&
      gameState.evaluation.level === 1 &&
      gameState.tutorial.step === 0
    ) {
      gameState.tutorial.step = 1;
      gameState.tutorial.feedback = "Packet identified! Now learn Allow vs Block.";
    }
  }
});

window.addEventListener("mouseup", () => {
  input.mouse.isDown = false;
});

window.addEventListener("keydown", (e) => {
  input.keys.add(e.code);

  if (
    (gameState.current === GAME_STATES.TITLE ||
      gameState.current === GAME_STATES.GAME_OVER) &&
    (e.code === "Enter" || e.code === "Space")
  ) {
    startGame();
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (
    gameState.current === GAME_STATES.PLAYING &&
    e.code === "KeyE"
  ) {
    interactWithStation();
  }
});

window.addEventListener("keyup", (e) => {
  input.keys.delete(e.code);
});

// ============================================================================
// 5. RENDERING
// ============================================================================

function drawBackgroundGrid() {
  // Deep cyber control-room gradient (visually distinct in Level 2+)
  const isAdv = gameState.current === GAME_STATES.PLAYING && gameState.evaluation.level >= 2;
  const grad = ctx.createRadialGradient(
    CONFIG.LOGICAL_WIDTH / 2,
    CONFIG.LOGICAL_HEIGHT / 2,
    60,
    CONFIG.LOGICAL_WIDTH / 2,
    CONFIG.LOGICAL_HEIGHT / 2,
    780
  );
  grad.addColorStop(0, isAdv ? "#231033" : "#101c36");
  grad.addColorStop(1, isAdv ? "#09040f" : "#060a14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  // Subtle perspective grid
  ctx.strokeStyle = isAdv ? "rgba(236, 72, 153, 0.08)" : CONFIG.GRID_COLOR;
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
  ctx.fillText("START GAME", centerX, btn.y + btn.height / 2);

  // Level 1 & Level 2 direct navigation buttons
  for (const [lBtn, label] of [
    [gameState.lvl1Button, "LEVEL 1"],
    [gameState.lvl2Button, "LEVEL 2"],
  ]) {
    ctx.fillStyle = lBtn.hovered
      ? "rgba(56, 189, 248, 0.25)"
      : "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lBtn.x, lBtn.y, lBtn.width, lBtn.height, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CONFIG.TEXT_PRIMARY;
    ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(label, lBtn.x + lBtn.width / 2, lBtn.y + lBtn.height / 2);
  }

  // Hint
  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Press ENTER or SPACE to begin", centerX, gameState.lvl1Button.y + 66);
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
  ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FIREWALL ARCHITECT", 24, 28);

  // Audio controls: MUTE, -, +
  const muteRect = { x: 380, y: 16, width: 52, height: 24 };
  ctx.fillStyle = audio.muted ? "rgba(239, 68, 68, 0.25)" : "rgba(0, 229, 255, 0.15)";
  ctx.strokeStyle = audio.muted ? "#ef4444" : CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(muteRect.x, muteRect.y, muteRect.width, muteRect.height, 4);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(audio.muted ? "MUTED" : "AUDIO", muteRect.x + 26, 28);

  for (const [bx, label] of [
    [438, "-"],
    [466, "+"],
  ]) {
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
    ctx.beginPath();
    ctx.roundRect(bx, 16, 24, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CONFIG.TEXT_PRIMARY;
    ctx.fillText(label, bx + 12, 28);
  }

  // PAUSE button
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
  ctx.beginPath();
  ctx.roundRect(496, 16, 54, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("PAUSE", 523, 28);

  ctx.textAlign = "right";
  const ev = gameState.evaluation;
  const secs = Math.ceil(ev.timeRemaining);
  ctx.fillStyle = secs <= 10 ? "#ef4444" : "#38bdf8";
  ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `TIME: ${secs}s  |  SCORE: ${ev.score}  |  BLOCKED: ${ev.blockedCount}  |  MISSED: ${ev.breachCount}  |  RULES: ${gameState.firewallRules.length}  |  BUDGET: ${gameState.resources.ruleBudget}/${gameState.resources.maxRuleBudget}`,
    CONFIG.LOGICAL_WIDTH - 190,
    28
  );

  // Level progress indicator
  const barX = CONFIG.LOGICAL_WIDTH - 170;
  const barY = 20;
  const barW = 146;
  const barH = 16;

  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  ctx.strokeStyle = "rgba(0, 229, 255, 0.5)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.beginPath();
  ctx.roundRect(barX + 2, barY + 2, Math.max(0, (barW - 4) * ev.levelProgress), barH - 4, 3);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`LVL ${ev.level}`, barX + barW / 2, barY + barH / 2 + 0.5);

  if (ev.feedbackTimer > 0 && ev.feedbackMessage) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10, 18, 36, 0.92)";
    ctx.strokeStyle = ev.feedbackOk ? "#34d399" : "#ef4444";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CONFIG.LOGICAL_WIDTH / 2 - 210, 68, 420, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ev.feedbackOk ? "#34d399" : "#ef4444";
    ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(ev.feedbackMessage, CONFIG.LOGICAL_WIDTH / 2, 82);
  }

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
    if (node.minLevel && gameState.evaluation.level < node.minLevel) continue;
    const routeClosed = node.id === "IN-04" && gameState.switchPanels[1].active;
    ctx.strokeStyle = routeClosed
      ? "rgba(100, 116, 139, 0.2)"
      : "rgba(56, 189, 248, 0.25)";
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
    if (srv.minLevel && gameState.evaluation.level < srv.minLevel) continue;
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

  // Rotating segmented shield ring (firewall activation effect)
  if (core.shieldActive) {
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.rotate(-core.rotation * 0.5);
    ctx.strokeStyle = "rgba(0, 229, 255, 0.28)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, core.radius + 14 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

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
    const isSelected = gameState.selectedPacketId === pkt.id;

    ctx.save();
    ctx.translate(pkt.x, pkt.y);

    if (isSelected) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pkt.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!pkt.isThreat) {
      ctx.fillStyle = pkt.direction === "in" ? "rgba(0, 229, 255, 0.25)" : "rgba(52, 211, 153, 0.25)";
      ctx.beginPath();
      ctx.arc(pkt.direction === "in" ? -8 : 8, 0, pkt.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pkt.direction === "in" ? "#00e5ff" : "#34d399";
      ctx.beginPath();
      ctx.arc(0, 0, pkt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    const info = ATTACK_CATEGORIES[pkt.attackType];
    ctx.fillStyle = info.color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;

    if (pkt.attackType === "MALWARE") {
      // Spiky diamond
      ctx.beginPath();
      ctx.moveTo(0, -pkt.radius - 2);
      ctx.lineTo(pkt.radius + 2, 0);
      ctx.lineTo(0, pkt.radius + 2);
      ctx.lineTo(-pkt.radius - 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (pkt.attackType === "PHISHING") {
      // Hooked triangle
      ctx.beginPath();
      ctx.moveTo(pkt.radius + 2, 0);
      ctx.lineTo(-pkt.radius, -pkt.radius);
      ctx.lineTo(-pkt.radius + 3, 0);
      ctx.lineTo(-pkt.radius, pkt.radius);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (pkt.attackType === "UNAUTHORIZED_ACCESS") {
      // Hexagon
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const px = Math.cos(angle) * pkt.radius;
        const py = Math.sin(angle) * pkt.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (pkt.attackType === "DENIAL_OF_SERVICE") {
      // Pulsing multi-ring flood burst
      const pulse = 2 * Math.sin(gameState.elapsedTime * 10);
      ctx.beginPath();
      ctx.arc(0, 0, pkt.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pkt.radius + 2 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Detection/identification tag
    if (pkt.detected) {
      ctx.fillStyle = pkt.identified ? info.color : "#94a3b8";
      ctx.font = "bold 9px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pkt.identified ? info.key.slice(0, 4) : "SCAN", 0, -pkt.radius - 7);
    }

    ctx.restore();
  }
}

function drawSelectedAttackPanel() {
  if (!gameState.selectedPacketId) return;
  const pkt = gameState.packets.find((p) => p.id === gameState.selectedPacketId);
  if (!pkt) return;

  const panelX = 24;
  const panelY = CONFIG.LOGICAL_HEIGHT - 134;
  const panelW = 390;
  const panelH = 110;

  ctx.fillStyle = "rgba(10, 18, 36, 0.94)";
  ctx.strokeStyle = pkt.isThreat
    ? ATTACK_CATEGORIES[pkt.attackType].color
    : CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = pkt.isThreat
    ? ATTACK_CATEGORIES[pkt.attackType].color
    : CONFIG.ACCENT_COLOR;
  ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
  const title = pkt.identified
    ? `${pkt.id} // ${pkt.category.toUpperCase()}`
    : `${pkt.id} // IDENTIFYING...`;
  ctx.fillText(title, panelX + 14, panelY + 22);

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `SRC: ${pkt.sourceIP}   |   PORT: ${pkt.port}   |   SEVERITY: ${pkt.severity}`,
    panelX + 14,
    panelY + 48
  );

  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    pkt.identified ? pkt.description : "Scanning packet signature...",
    panelX + 14,
    panelY + 74
  );
}

function drawPlayer() {
  const p = gameState.player;
  const bob = p.isMoving ? Math.sin(p.walkCycle) * 2.5 : 0;

  ctx.save();
  ctx.translate(p.x, p.y + bob);

  // Subtle shadow / hover ring
  ctx.fillStyle = "rgba(0, 229, 255, 0.18)";
  ctx.beginPath();
  ctx.ellipse(0, p.radius - 2 - bob, p.radius * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated thrusters / feet when moving
  if (p.isMoving) {
    const stride = Math.sin(p.walkCycle) * 4;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(-6, p.radius - 4 + stride * 0.5, 4, 0, Math.PI * 2);
    ctx.arc(6, p.radius - 4 - stride * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Architect suit body
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Directional cyber visor
  const visorX = p.facingX * 6;
  const visorY = p.facingY * 6;
  ctx.fillStyle = "#34d399";
  ctx.beginPath();
  ctx.arc(visorX, visorY, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Interaction prompt above player when near a station
  if (p.nearbyStation) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = CONFIG.ACCENT_COLOR;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 68, p.y - 46, 136, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CONFIG.ACCENT_COLOR;
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`[E] ${p.nearbyStation.id}`, p.x, p.y - 35);
  }

  // Feedback banner after interacting
  if (p.interactionTimer > 0 && p.interactionMessage) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CONFIG.LOGICAL_WIDTH / 2 - 190, 72, 380, 32, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#34d399";
    ctx.font = "bold 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(p.interactionMessage, CONFIG.LOGICAL_WIDTH / 2, 88);
  }
}

function drawRuleBuilderPanel() {
  const rb = gameState.ruleBuilder;
  const x = 430;
  const y = 586;
  const w = 380;
  const h = 118;

  ctx.fillStyle = "rgba(10, 18, 36, 0.94)";
  ctx.strokeStyle = "rgba(0, 229, 255, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("FIREWALL RULE BUILDER", x + 12, y + 16);

  // Category buttons
  for (let i = 0; i < RULE_CATEGORIES.length; i++) {
    const cat = RULE_CATEGORIES[i];
    const bx = x + 12 + i * 72;
    const by = y + 30;
    const selected = rb.selectedCategory === cat.key;

    ctx.fillStyle = selected
      ? "rgba(0, 229, 255, 0.25)"
      : "rgba(30, 41, 59, 0.85)";
    ctx.strokeStyle = selected ? CONFIG.ACCENT_COLOR : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, 66, 24, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = selected ? CONFIG.TEXT_PRIMARY : CONFIG.TEXT_MUTED;
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(cat.label, bx + 33, by + 12);
  }

  // ALLOW / BLOCK buttons
  const actions = [
    { label: "ALLOW", x: x + 12, color: "#34d399" },
    { label: "BLOCK", x: x + 104, color: "#ef4444" },
  ];
  for (const act of actions) {
    const selected = rb.selectedAction === act.label;
    ctx.fillStyle = selected ? `${act.color}33` : "rgba(30, 41, 59, 0.85)";
    ctx.strokeStyle = selected ? act.color : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(act.x, y + 62, 84, 26, 4);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = selected ? act.color : CONFIG.TEXT_MUTED;
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(act.label, act.x + 42, y + 75);
  }

  // APPLY RULE button
  ctx.fillStyle = "rgba(0, 229, 255, 0.2)";
  ctx.strokeStyle = CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + 204, y + 62, 164, 26, 4);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("APPLY RULE", x + 286, y + 75);

  // Validation feedback
  if (rb.validationTimer > 0 && rb.validationMessage) {
    ctx.textAlign = "left";
    ctx.fillStyle = rb.validationOk ? "#34d399" : "#f59e0b";
    ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(rb.validationMessage, x + 12, y + 104);
  }
}

function drawActiveRulesPanel() {
  const x = 826;
  const y = 586;
  const w = 232;
  const h = 118;

  ctx.fillStyle = "rgba(10, 18, 36, 0.94)";
  ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#34d399";
  ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`ACTIVE RULES (${gameState.firewallRules.length})`, x + 12, y + 16);

  if (gameState.firewallRules.length === 0) {
    ctx.fillStyle = CONFIG.TEXT_MUTED;
    ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("No rules configured.", x + 12, y + 54);
    return;
  }

  for (let i = 0; i < Math.min(gameState.firewallRules.length, 4); i++) {
    const rule = gameState.firewallRules[i];
    const ry = y + 36 + i * 20;
    const isBlock = rule.action === "BLOCK";

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`#${i + 1}`, x + 10, ry);

    ctx.fillStyle = isBlock ? "#ef4444" : "#34d399";
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(rule.action, x + 32, ry);

    ctx.fillStyle = CONFIG.TEXT_PRIMARY;
    ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(rule.categoryLabel, x + 82, ry);

    ctx.fillStyle = i > 0 ? "#38bdf8" : "#334155";
    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("▲", x + 164, ry);

    ctx.fillStyle = i < gameState.firewallRules.length - 1 ? "#38bdf8" : "#334155";
    ctx.fillText("▼", x + 184, ry);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("[×]", x + 204, ry);
  }
}

function drawBarrierEffects() {
  for (const fx of gameState.effects) {
    const alpha = Math.max(0, 1 - fx.age / fx.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = fx.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawLevel1Guide() {
  if (gameState.evaluation.level !== 1 || gameState.tutorial.completed) return;

  const tut = gameState.tutorial;
  const hasMalwareRule = gameState.firewallRules.some(
    (r) => r.categoryKey === "MALWARE"
  );
  if (tut.step === 2 && hasMalwareRule) {
    tut.step = 3;
    tut.feedback = "Rule created! Malware will now be blocked.";
  }

  const steps = [
    {
      title: "TUTORIAL 1/4 // IDENTIFY ATTACKS",
      text: "Click any incoming packet to inspect its category, IP, and port.",
    },
    {
      title: "TUTORIAL 2/4 // ALLOW vs BLOCK",
      text: "ALLOW lets safe Benign traffic pass. BLOCK stops threats like Malware.",
    },
    {
      title: "TUTORIAL 3/4 // CREATE A RULE",
      text: "Click 'Malware', select 'BLOCK', then click 'APPLY RULE' below.",
    },
    {
      title: "TUTORIAL 4/4 // READY TO DEFEND",
      text: tut.feedback || "Create a BLOCK rule for Phishing too. Click CONTINUE!",
    },
  ];

  const current = steps[Math.min(tut.step, steps.length - 1)];

  ctx.fillStyle = "rgba(10, 18, 36, 0.94)";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(24, 68, 410, 64, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(current.title, 36, 86);

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(current.text, 36, 108);

  // Continue button
  ctx.fillStyle = "rgba(0, 229, 255, 0.2)";
  ctx.strokeStyle = CONFIG.ACCENT_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(350, 102, 74, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("CONTINUE", 387, 113);

  // Highlight relevant Rule Builder controls during Step 3
  if (tut.step === 2) {
    const pulse = 0.5 + 0.5 * Math.sin(gameState.elapsedTime * 6);
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.6})`;
    ctx.lineWidth = 2.5;
    // Highlight Malware, BLOCK, and APPLY RULE buttons
    ctx.strokeRect(442, 616, 66, 24);
    ctx.strokeRect(534, 648, 84, 26);
    ctx.strokeRect(634, 648, 164, 26);
  }
}

function drawLevel2Environment() {
  if (gameState.evaluation.level < 2) return;

  // Environmental switch panels
  for (const sw of gameState.switchPanels) {
    ctx.fillStyle = sw.active ? "rgba(168, 85, 247, 0.25)" : "rgba(15, 23, 42, 0.92)";
    ctx.strokeStyle = sw.active ? "#a855f7" : "#64748b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sw.x - 32, sw.y - 20, 64, 40, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = sw.active ? "#e9d5ff" : CONFIG.TEXT_MUTED;
    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(sw.id, sw.x, sw.y - 6);
    ctx.font = "9px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(sw.active ? "ON" : "OFF", sw.x, sw.y + 8);

    // Animated status LED on switch
    const ledPulse = sw.active ? 0.6 + 0.4 * Math.sin(gameState.elapsedTime * 6) : 0.3;
    ctx.fillStyle = sw.active ? `rgba(192, 132, 252, ${ledPulse})` : "rgba(100, 116, 139, 0.4)";
    ctx.beginPath();
    ctx.arc(sw.x + 22, sw.y - 11, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Resource management indicators (CPU & Bandwidth)
  const cpuLoad = Math.min(100, 35 + gameState.packets.length * 4 + (gameState.switchPanels[0].active ? 15 : 0));
  const bwLoad = Math.min(100, 30 + gameState.packets.length * 5 - (gameState.switchPanels[1].active ? 12 : 0));

  ctx.fillStyle = "rgba(10, 18, 36, 0.9)";
  ctx.strokeStyle = "rgba(236, 72, 153, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(24, 68, 240, 74, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ec4899";
  ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`CPU: ${cpuLoad}%   |   BW: ${Math.max(10, bwLoad)}%`, 36, 84);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText(
    `TARGET SCORE: ${gameState.evaluation.score} / ${gameState.evaluation.levelTargetScore}`,
    36,
    104
  );
  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "10px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Use SW-A/SW-B & prioritize rules!", 36, 124);
}

function drawGameplayScreen() {
  drawNetworkPaths();
  drawPackets();
  drawBarrierEffects();

  for (const node of gameState.incomingNodes) {
    if (node.minLevel && gameState.evaluation.level < node.minLevel) continue;
    drawIncomingNodeSprite(node);
  }
  for (const srv of gameState.serverStations) {
    if (srv.minLevel && gameState.evaluation.level < srv.minLevel) continue;
    drawServerStationSprite(srv);
  }

  drawLevel2Environment();
  drawFirewallCore();
  drawPlayer();
  drawSelectedAttackPanel();
  drawRuleBuilderPanel();
  drawActiveRulesPanel();
  drawLevel1Guide();
  drawControlRoomHUD();
}

function drawEndScreenButtons(primaryLabel) {
  const rBtn = gameState.restartButton;
  const mBtn = gameState.menuButton;

  for (const [btn, label, color] of [
    [rBtn, primaryLabel, CONFIG.ACCENT_COLOR],
    [mBtn, "MAIN MENU", "#94a3b8"],
  ]) {
    ctx.fillStyle = btn.hovered ? "rgba(0, 229, 255, 0.22)" : "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.width, btn.height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = CONFIG.TEXT_PRIMARY;
    ctx.font = "bold 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(label, btn.x + btn.width / 2, btn.y + btn.height / 2);
  }
}

function drawLevelCompleteScreen() {
  const cx = CONFIG.LOGICAL_WIDTH / 2;
  const cy = CONFIG.LOGICAL_HEIGHT / 2;
  const ev = gameState.evaluation;
  const isFinal = gameState.completedLevel >= 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#34d399";
  ctx.font = "bold 52px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    isFinal ? "LEVEL 2 COMPLETE // VICTORY!" : "LEVEL 1 COMPLETE",
    cx,
    cy - 105
  );

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "22px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`FINAL SCORE: ${ev.score}`, cx, cy - 40);

  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `BLOCKED: ${ev.blockedCount}   |   ALLOWED: ${ev.allowedCount}   |   MISSED: ${ev.breachCount}   |   INTEGRITY: ${gameState.firewallCore.integrity}%`,
    cx,
    cy + 10
  );

  drawEndScreenButtons(isFinal ? "PLAY AGAIN" : "NEXT LEVEL");
}

function drawGameOverScreen() {
  const cx = CONFIG.LOGICAL_WIDTH / 2;
  const cy = CONFIG.LOGICAL_HEIGHT / 2;
  const ev = gameState.evaluation;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ef4444";
  ctx.font = "bold 54px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("GAME OVER", cx, cy - 110);

  ctx.fillStyle = "#f59e0b";
  ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(gameState.loseReason || "SIMULATION FAILED", cx, cy - 55);

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`FINAL SCORE: ${ev.score}   |   LEVEL: ${ev.level}`, cx, cy - 10);

  ctx.fillStyle = CONFIG.TEXT_MUTED;
  ctx.font = "15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    `BLOCKED: ${ev.blockedCount}   |   ALLOWED: ${ev.allowedCount}   |   MISSED: ${ev.breachCount}`,
    cx,
    cy + 30
  );

  drawEndScreenButtons("RESTART");
}

function drawPauseScreen() {
  drawGameplayScreen();
  ctx.fillStyle = "rgba(6, 10, 20, 0.78)";
  ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  const cx = CONFIG.LOGICAL_WIDTH / 2;
  const cy = CONFIG.LOGICAL_HEIGHT / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CONFIG.ACCENT_COLOR;
  ctx.font = "bold 48px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("SIMULATION PAUSED", cx, cy - 60);

  // Resume button
  ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
  ctx.strokeStyle = "#34d399";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 100, cy + 20, 200, 48, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = CONFIG.TEXT_PRIMARY;
  ctx.font = "bold 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("RESUME", cx, cy + 44);

  drawEndScreenButtons("RESTART");
}

function renderGame() {
  drawBackgroundGrid();

  if (gameState.current === GAME_STATES.TITLE) {
    drawTitleScreen();
  } else if (gameState.current === GAME_STATES.PAUSED) {
    drawPauseScreen();
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (gameState.current === GAME_STATES.LEVEL_COMPLETE) {
    drawLevelCompleteScreen();
  } else if (
    (gameState.current === GAME_STATES.PLAYING ||
      gameState.current === GAME_STATES.PAUSED) &&
    (e.code === "Escape" || e.code === "KeyP")
  ) {
    gameState.current =
      gameState.current === GAME_STATES.PLAYING
        ? GAME_STATES.PAUSED
        : GAME_STATES.PLAYING;
  } else if (gameState.current === GAME_STATES.GAME_OVER) {
    drawGameOverScreen();
  } else {
    drawGameplayScreen();
  }

  // Smooth fade-in transition between game states
  if (gameState.stateTransitionAlpha > 0) {
    ctx.fillStyle = `rgba(6, 10, 20, ${gameState.stateTransitionAlpha})`;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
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
