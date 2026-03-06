const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startBtn = document.getElementById("startBtn");
const jumpThresholdInput = document.getElementById("jumpThreshold");
const meterFill = document.getElementById("meterFill");
const statusText = document.getElementById("statusText");
const levelValue = document.getElementById("levelValue");
const distanceValue = document.getElementById("distanceValue");
const bestValue = document.getElementById("bestValue");

const WORLD = {
  width: 18,
  gravity: -47,
  walkSpeed: 4.3,
  jumpVelocity: 14.5,
  segmentLength: 36,
  trapRate: 0.27
};

const state = {
  running: true,
  testMode: false,
  micReady: false,
  micLevel: 0,
  jumpThreshold: Number(jumpThresholdInput.value),
  distance: 0,
  bestDistance: Number(localStorage.getItem("chicken-voice-best") || 0),
  lastAction: 0,
  cameraX: 0,
  level: 1,
  nextLevelAt: 110,
  terrain: [],
  traps: [],
  chicken: {
    x: 2.5,
    y: 0,
    vx: 0,
    vy: 0,
    width: 0.85,
    height: 0.95,
    onGround: true,
    flapping: 0
  }
};

const testInput = {
  left: false,
  right: false,
  jumpQueued: false
};

let audioContext;
let analyser;
let micData;

bestValue.textContent = Math.floor(state.bestDistance).toString();

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(300, Math.floor(rect.width * devicePixelRatio));
  canvas.height = Math.max(520, Math.floor(rect.height * devicePixelRatio));
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function groundHeightAt(x) {
  const t = state.terrain;
  for (let i = 0; i < t.length; i += 1) {
    const seg = t[i];
    if (x >= seg.x && x < seg.x + seg.w) {
      return seg.h;
    }
  }
  return 0;
}

function generateSegment(startX) {
  let cursor = startX;
  const base = 1.7 + Math.random() * 1.4;
  const chunks = 6;

  for (let i = 0; i < chunks; i += 1) {
    const w = 4 + Math.random() * 3.5;
    const h = Math.max(0.8, base + (Math.random() - 0.5) * 1.2 + state.level * 0.05);
    state.terrain.push({ x: cursor, w, h });

    if (Math.random() < WORLD.trapRate + Math.min(0.22, state.level * 0.015)) {
      state.traps.push({
        x: cursor + 0.9 + Math.random() * (w - 1.7),
        w: 0.8,
        h: 0.9 + Math.random() * 0.6
      });
    }

    if (Math.random() < 0.25) {
      const gap = 0.85 + Math.random() * Math.min(2.2, 0.7 + state.level * 0.15);
      cursor += w + gap;
    } else {
      cursor += w;
    }
  }
}

function ensureWorldAhead() {
  const lastSeg = state.terrain[state.terrain.length - 1];
  const needsMore = !lastSeg || lastSeg.x + lastSeg.w < state.cameraX + 55;
  if (needsMore) {
    const startX = lastSeg ? lastSeg.x + lastSeg.w : 0;
    generateSegment(startX);
  }

  const pruneBefore = state.cameraX - 20;
  state.terrain = state.terrain.filter((s) => s.x + s.w > pruneBefore);
  state.traps = state.traps.filter((t) => t.x + t.w > pruneBefore);
}

function initWorld() {
  state.terrain = [{ x: 0, w: 12, h: 2.1 }];
  state.traps = [];
  generateSegment(12);
  const floor = groundHeightAt(state.chicken.x);
  state.chicken.y = floor + state.chicken.height;
}

function collideTrap(player, trap) {
  const px = player.x - player.width / 2;
  const py = player.y - player.height;

  const tx = trap.x;
  const ty = groundHeightAt(trap.x + trap.w / 2);
  const tw = trap.w;
  const th = trap.h;

  return px < tx + tw && px + player.width > tx && py < ty + th && py + player.height > ty;
}

function resetRun() {
  state.distance = 0;
  state.level = 1;
  state.nextLevelAt = 110;
  levelValue.textContent = "1";

  state.chicken.x = 2.5;
  state.chicken.vx = 0;
  state.chicken.vy = 0;
  state.chicken.onGround = true;

  state.cameraX = 0;
  initWorld();
  statusText.textContent = "Run reset. Make quiet sounds to walk and loud sounds to jump.";
}

function handleVoiceControl(now) {
  if (!state.micReady) {
    state.chicken.vx = 0;
    return;
  }

  const level = state.micLevel;
  const canAct = now - state.lastAction > 130;

  if (!canAct) {
    return;
  }

  if (level > state.jumpThreshold && state.chicken.onGround) {
    state.chicken.vy = WORLD.jumpVelocity;
    state.chicken.onGround = false;
    state.chicken.vx = WORLD.walkSpeed * 0.8;
    state.chicken.flapping = 0.26;
    state.lastAction = now;
    return;
  }

  if (level > 0.04) {
    state.chicken.vx = WORLD.walkSpeed;
    state.lastAction = now;
  } else {
    state.chicken.vx *= 0.82;
    if (Math.abs(state.chicken.vx) < 0.1) {
      state.chicken.vx = 0;
    }
  }
}

function handleTestControl(now) {
  const p = state.chicken;
  const canAct = now - state.lastAction > 90;

  const dir = (testInput.right ? 1 : 0) - (testInput.left ? 1 : 0);
  if (dir !== 0) {
    p.vx = WORLD.walkSpeed * dir;
    state.lastAction = now;
  } else {
    p.vx *= 0.82;
    if (Math.abs(p.vx) < 0.1) {
      p.vx = 0;
    }
  }

  if (testInput.jumpQueued && canAct && p.onGround) {
    p.vy = WORLD.jumpVelocity;
    p.onGround = false;
    p.vx = p.vx === 0 ? WORLD.walkSpeed * 0.8 : p.vx;
    p.flapping = 0.26;
    state.lastAction = now;
  }

  testInput.jumpQueued = false;
}

function setTestMode(enabled) {
  state.testMode = enabled;
  testInput.left = false;
  testInput.right = false;
  testInput.jumpQueued = false;

  if (enabled) {
    statusText.textContent = "Test mode ON. Arrow keys to walk, Space/Arrow Up to jump. Press T to exit.";
    startBtn.textContent = "Mic Disabled (Test Mode)";
    startBtn.disabled = true;
    return;
  }

  if (state.micReady) {
    statusText.textContent = "Microphone active. Quiet = walk, loud = jump.";
    startBtn.textContent = "Mic Active";
    startBtn.disabled = true;
  } else {
    statusText.textContent = "Test mode OFF. Tap Start Mic, allow access, then make quiet and loud sounds.";
    startBtn.textContent = "Start Mic";
    startBtn.disabled = false;
  }
}

function update(dt, now) {
  if (state.testMode) {
    handleTestControl(now);
  } else {
    handleVoiceControl(now);
  }
  ensureWorldAhead();

  const p = state.chicken;

  p.x += p.vx * dt;
  p.vy += WORLD.gravity * dt;
  p.y += p.vy * dt;
  p.flapping = Math.max(0, p.flapping - dt);

  const ground = groundHeightAt(p.x);
  const feet = p.y - p.height;

  if (feet <= ground) {
    p.y = ground + p.height;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  for (let i = 0; i < state.traps.length; i += 1) {
    if (collideTrap(p, state.traps[i])) {
      state.running = false;
      statusText.textContent = "You hit a trap. Tap canvas or press Space to restart.";
      break;
    }
  }

  if (feet < -3) {
    state.running = false;
    statusText.textContent = "You fell. Tap canvas or press Space to restart.";
  }

  state.cameraX = Math.max(0, p.x - 4.5);
  state.distance = Math.max(state.distance, p.x - 2.5);

  if (state.distance > state.bestDistance) {
    state.bestDistance = state.distance;
    localStorage.setItem("chicken-voice-best", String(state.bestDistance));
  }

  if (state.distance >= state.nextLevelAt) {
    state.level += 1;
    state.nextLevelAt += 120 + state.level * 8;
    statusText.textContent = `Level ${state.level}: traps increase and gaps get bigger.`;
    levelValue.textContent = String(state.level);
  }

  distanceValue.textContent = Math.floor(state.distance).toString();
  bestValue.textContent = Math.floor(state.bestDistance).toString();
}

function worldToScreen(wx, wy) {
  const scale = canvas.clientWidth / WORLD.width;
  const sx = (wx - state.cameraX) * scale;
  const sy = canvas.clientHeight - wy * scale;
  return { x: sx, y: sy, scale };
}

function draw() {
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

  ctx.fillStyle = "rgba(255,255,255,0.18)";
  for (let i = 0; i < 8; i += 1) {
    const cloudX = ((i * 19 + 9 - state.cameraX * 0.12) % 40) - 10;
    const pos = worldToScreen(cloudX, 14 + (i % 3) * 1.7);
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < state.terrain.length; i += 1) {
    const seg = state.terrain[i];
    const p = worldToScreen(seg.x, seg.h);
    const scale = p.scale;
    const w = seg.w * scale;
    const h = seg.h * scale;

    ctx.fillStyle = "#7dbb47";
    ctx.fillRect(p.x, canvas.clientHeight - h, w, h);
    ctx.fillStyle = "#699d3b";
    ctx.fillRect(p.x, canvas.clientHeight - h, w, 7);
  }

  for (let i = 0; i < state.traps.length; i += 1) {
    const trap = state.traps[i];
    const baseH = groundHeightAt(trap.x + trap.w / 2);
    const p = worldToScreen(trap.x, baseH);
    const scale = p.scale;
    const tw = trap.w * scale;
    const th = trap.h * scale;

    ctx.fillStyle = "#d7263d";
    ctx.beginPath();
    ctx.moveTo(p.x, canvas.clientHeight - baseH * scale);
    ctx.lineTo(p.x + tw / 2, canvas.clientHeight - (baseH + trap.h) * scale);
    ctx.lineTo(p.x + tw, canvas.clientHeight - baseH * scale);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#a2182a";
    ctx.fillRect(p.x + tw * 0.46, canvas.clientHeight - (baseH + trap.h) * scale, tw * 0.08, th);
  }

  const c = state.chicken;
  const cp = worldToScreen(c.x, c.y);
  const cw = c.width * cp.scale;
  const ch = c.height * cp.scale;
  const left = cp.x - cw / 2;
  const top = cp.y - ch;

  ctx.fillStyle = "#fff3b0";
  ctx.beginPath();
  ctx.ellipse(cp.x, top + ch * 0.56, cw * 0.48, ch * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  const wingLift = c.flapping > 0 ? Math.sin(performance.now() * 0.05) * 8 : 0;
  ctx.fillStyle = "#ffe079";
  ctx.beginPath();
  ctx.ellipse(cp.x - cw * 0.1, top + ch * 0.6 - wingLift * 0.12, cw * 0.28, ch * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f78c1f";
  ctx.beginPath();
  ctx.moveTo(cp.x + cw * 0.34, top + ch * 0.54);
  ctx.lineTo(cp.x + cw * 0.58, top + ch * 0.6);
  ctx.lineTo(cp.x + cw * 0.33, top + ch * 0.69);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#211a14";
  ctx.beginPath();
  ctx.arc(cp.x + cw * 0.16, top + ch * 0.44, Math.max(2, cw * 0.04), 0, Math.PI * 2);
  ctx.fill();

  if (!state.running) {
    ctx.fillStyle = "rgba(20, 10, 5, 0.55)";
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    ctx.fillStyle = "#fff2df";
    ctx.font = "bold 28px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText("Run Over", canvas.clientWidth / 2, canvas.clientHeight * 0.42);
    ctx.font = "600 17px Trebuchet MS";
    ctx.fillText("Tap canvas or press Space", canvas.clientWidth / 2, canvas.clientHeight * 0.49);
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (state.running) {
    update(dt, now);
  }

  draw();
  requestAnimationFrame(frame);
}

async function setupMicrophone() {
  try {
    if (screen.orientation?.lock) {
      try {
        await screen.orientation.lock("portrait");
      } catch (_) {
        // Some browsers allow lock only in fullscreen or installed mode.
      }
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.72;

    source.connect(analyser);

    micData = new Uint8Array(analyser.fftSize);
    state.micReady = true;
    statusText.textContent = "Microphone active. Quiet = walk, loud = jump.";
    startBtn.textContent = "Mic Active";
    startBtn.disabled = true;
  } catch (error) {
    statusText.textContent = "Microphone failed. Allow permission and try again.";
    console.error(error);
  }
}

function sampleMic() {
  if (!analyser || !micData) {
    meterFill.style.width = "0%";
    return;
  }

  analyser.getByteTimeDomainData(micData);

  let sum = 0;
  for (let i = 0; i < micData.length; i += 1) {
    const n = (micData[i] - 128) / 128;
    sum += n * n;
  }

  const rms = Math.sqrt(sum / micData.length);
  state.micLevel = rms;
  meterFill.style.width = `${Math.min(100, rms * 360)}%`;

  requestAnimationFrame(sampleMic);
}

startBtn.addEventListener("click", async () => {
  if (state.testMode) {
    statusText.textContent = "Press T to exit test mode before starting microphone.";
    return;
  }
  await setupMicrophone();
  sampleMic();
});

jumpThresholdInput.addEventListener("input", () => {
  state.jumpThreshold = Number(jumpThresholdInput.value);
});

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyT") {
    setTestMode(!state.testMode);
    return;
  }

  if (state.testMode && state.running) {
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
      testInput.left = true;
    }
    if (event.code === "ArrowRight" || event.code === "KeyD") {
      testInput.right = true;
    }
    if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
      testInput.jumpQueued = true;
      event.preventDefault();
    }
  }

  if (event.code === "Space" && !state.running) {
    state.running = true;
    resetRun();
  }
});

window.addEventListener("keyup", (event) => {
  if (!state.testMode) {
    return;
  }
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    testInput.left = false;
  }
  if (event.code === "ArrowRight" || event.code === "KeyD") {
    testInput.right = false;
  }
});

canvas.addEventListener("pointerdown", () => {
  if (!state.running) {
    state.running = true;
    resetRun();
  }
});

initWorld();
requestAnimationFrame(frame);
