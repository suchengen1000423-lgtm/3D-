"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const hpEl = document.getElementById("hp");
const waveEl = document.getElementById("wave");
const scoreEl = document.getElementById("score");
const weaponEl = document.getElementById("weapon");
const startOverlay = document.getElementById("startOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const finalStatsEl = document.getElementById("finalStats");
const startBtn = document.getElementById("startBtn");
const restartBtn = document.getElementById("restartBtn");

let audioCtx = null;
function playSound(freq, type = "square", duration = 0.08, volume = 0.06) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

const obstacles = [
  { x: 210, y: 140, w: 90, h: 40 },
  { x: 500, y: 140, w: 90, h: 40 },
  { x: 210, y: 360, w: 90, h: 40 },
  { x: 500, y: 360, w: 90, h: 40 },
  { x: 370, y: 245, w: 60, h: 50 }
];

const keys = {};
const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };

let gameRunning = false;
let score = 0;
let wave = 1;
let enemiesToSpawn = 0;
let spawnTimer = 0;
let lastShot = 0;

const player = {
  x: canvas.width / 2,
  y: canvas.height / 2 + 120,
  r: 16,
  speed: 240,
  hp: 100,
  maxHp: 100,
  spreadTimer: 0,
  invulnTimer: 0
};

let bullets = [];
let enemies = [];
let pickups = [];
let particles = [];

function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < cr * cr;
}

function resolveObstacleCollision(entity) {
  entity.x = Math.max(entity.r + 6, Math.min(canvas.width - entity.r - 6, entity.x));
  entity.y = Math.max(entity.r + 6, Math.min(canvas.height - entity.r - 6, entity.y));
  for (const ob of obstacles) {
    if (circleRectCollide(entity.x, entity.y, entity.r, ob.x, ob.y, ob.w, ob.h)) {
      const cx = ob.x + ob.w / 2;
      const cy = ob.y + ob.h / 2;
      const dx = entity.x - cx;
      const dy = entity.y - cy;
      const overlapX = ob.w / 2 + entity.r - Math.abs(dx);
      const overlapY = ob.h / 2 + entity.r - Math.abs(dy);
      if (overlapX < overlapY) {
        entity.x += dx >= 0 ? overlapX : -overlapX;
      } else {
        entity.y += dy >= 0 ? overlapY : -overlapY;
      }
    }
  }
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 150;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.25 + Math.random() * 0.25,
      color
    });
  }
}

function startWave(w) {
  wave = w;
  enemiesToSpawn = 4 + w * 2;
  spawnTimer = 0.4;
  updateHud();
}

function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  let x = 30, y = 30;
  if (edge === 0) { x = Math.random() * canvas.width; y = 24; }
  else if (edge === 1) { x = Math.random() * canvas.width; y = canvas.height - 24; }
  else if (edge === 2) { x = 24; y = Math.random() * canvas.height; }
  else { x = canvas.width - 24; y = Math.random() * canvas.height; }

  const isFast = Math.random() < Math.min(0.45, wave * 0.08);
  enemies.push({
    x,
    y,
    r: isFast ? 13 : 16,
    speed: isFast ? 125 + wave * 5 : 75 + wave * 4,
    hp: isFast ? 20 + wave * 4 : 35 + wave * 8,
    shootCooldown: 1.1 + Math.random() * 1.1,
    isFast
  });
}

function shootPlayer(now) {
  const fireInterval = 160;
  if (now - lastShot < fireInterval) return;
  lastShot = now;

  const baseAngle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  const angles = player.spreadTimer > 0
    ? [baseAngle - 0.16, baseAngle, baseAngle + 0.16]
    : [baseAngle];

  for (const ang of angles) {
    bullets.push({
      x: player.x + Math.cos(ang) * (player.r + 4),
      y: player.y + Math.sin(ang) * (player.r + 4),
      vx: Math.cos(ang) * 560,
      vy: Math.sin(ang) * 560,
      r: 4,
      fromPlayer: true,
      dmg: 18,
      color: player.spreadTimer > 0 ? "#ffd54f" : "#00e5ff"
    });
  }
  playSound(player.spreadTimer > 0 ? 680 : 540, "sawtooth", 0.06, 0.045);
}

function resetGame() {
  score = 0;
  player.x = canvas.width / 2;
  player.y = canvas.height / 2 + 120;
  player.hp = player.maxHp;
  player.spreadTimer = 0;
  player.invulnTimer = 0;
  bullets = [];
  enemies = [];
  pickups = [];
  particles = [];
  gameRunning = true;
  startOverlay.classList.add("hidden");
  gameOverOverlay.classList.add("hidden");
  startWave(1);
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.ceil(player.hp));
  waveEl.textContent = wave;
  scoreEl.textContent = score;
  weaponEl.textContent = player.spreadTimer > 0
    ? `三連雷射 (${player.spreadTimer.toFixed(1)}s)`
    : "標準雷射";
}

function update(dt, now) {
  if (!gameRunning) return;

  if (player.spreadTimer > 0) player.spreadTimer = Math.max(0, player.spreadTimer - dt);
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

  let moveX = 0, moveY = 0;
  if (keys["KeyW"] || keys["ArrowUp"]) moveY -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) moveY += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) moveX -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) moveX += 1;

  if (moveX !== 0 || moveY !== 0) {
    const len = Math.hypot(moveX, moveY);
    player.x += (moveX / len) * player.speed * dt;
    player.y += (moveY / len) * player.speed * dt;
    resolveObstacleCollision(player);
  }

  if (mouse.down) shootPlayer(now);

  if (enemiesToSpawn > 0) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      enemiesToSpawn--;
      spawnTimer = Math.max(0.35, 1.15 - wave * 0.06);
    }
  } else if (enemies.length === 0) {
    startWave(wave + 1);
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    let remove = b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height;
    if (!remove) {
      for (const ob of obstacles) {
        if (circleRectCollide(b.x, b.y, b.r, ob.x, ob.y, ob.w, ob.h)) {
          remove = true;
          spawnParticles(b.x, b.y, b.color, 4);
          break;
        }
      }
    }

    if (!remove && b.fromPlayer) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.r) {
          e.hp -= b.dmg;
          remove = true;
          spawnParticles(b.x, b.y, "#ff7043", 5);
          if (e.hp <= 0) {
            score += e.isFast ? 150 : 100;
            spawnParticles(e.x, e.y, "#ff5252", 14);
            playSound(170, "triangle", 0.14, 0.08);
            if (Math.random() < 0.24) {
              pickups.push({
                x: e.x,
                y: e.y,
                r: 10,
                type: Math.random() < 0.55 ? "heal" : "spread",
                ttl: 9
              });
            }
            enemies.splice(j, 1);
          }
          break;
        }
      }
    } else if (!remove && !b.fromPlayer) {
      if (Math.hypot(b.x - player.x, b.y - player.y) < b.r + player.r) {
        remove = true;
        if (player.invulnTimer <= 0) {
          player.hp -= 12;
          player.invulnTimer = 0.35;
          spawnParticles(player.x, player.y, "#ff1744", 10);
          playSound(120, "sawtooth", 0.15, 0.08);
        }
      }
    }

    if (remove) bullets.splice(i, 1);
  }

  for (const e of enemies) {
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    e.x += Math.cos(ang) * e.speed * dt;
    e.y += Math.sin(ang) * e.speed * dt;
    resolveObstacleCollision(e);

    if (Math.hypot(player.x - e.x, player.y - e.y) < player.r + e.r && player.invulnTimer <= 0) {
      player.hp -= 15;
      player.invulnTimer = 0.5;
      playSound(110, "sawtooth", 0.16, 0.08);
    }

    e.shootCooldown -= dt;
    if (e.shootCooldown <= 0) {
      e.shootCooldown = Math.max(0.85, 2.0 - wave * 0.08) + Math.random() * 0.5;
      bullets.push({
        x: e.x + Math.cos(ang) * (e.r + 4),
        y: e.y + Math.sin(ang) * (e.r + 4),
        vx: Math.cos(ang) * 290,
        vy: Math.sin(ang) * 290,
        r: 4.5,
        fromPlayer: false,
        color: "#ff5252"
      });
    }
  }

  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.ttl -= dt;
    if (Math.hypot(player.x - p.x, player.y - p.y) < player.r + p.r) {
      if (p.type === "heal") {
        player.hp = Math.min(player.maxHp, player.hp + 25);
        playSound(760, "sine", 0.14, 0.07);
      } else {
        player.spreadTimer = 8;
        playSound(880, "triangle", 0.16, 0.07);
      }
      pickups.splice(i, 1);
      continue;
    }
    if (p.ttl <= 0) pickups.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  updateHud();

  if (player.hp <= 0) {
    gameRunning = false;
    finalStatsEl.textContent = `最終分數：${score}｜最高波數：${wave}`;
    gameOverOverlay.classList.remove("hidden");
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(79, 195, 247, 0.07)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  for (const ob of obstacles) {
    ctx.fillStyle = "#1b2b48";
    ctx.strokeStyle = "#4fc3f7";
    ctx.lineWidth = 2;
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
  }

  for (const p of pickups) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.type === "heal" ? "#66bb6a" : "#ffd54f";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const aimAngle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(aimAngle);
  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, Math.PI * 2);
  ctx.fillStyle = player.invulnTimer > 0 ? "#80deea" : "#00e5ff";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(6, -3, 14, 6);
  ctx.restore();

  for (const e of enemies) {
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fillStyle = e.isFast ? "#ff9800" : "#ef5350";
    ctx.fill();
    ctx.strokeStyle = "#ffcdd2";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = b.color;
    ctx.fill();
  }

  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 3);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt, now);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => { keys[e.code] = true; });
window.addEventListener("keyup", (e) => { keys[e.code] = false; });

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  mouse.x = (e.clientX - rect.left) * scaleX;
  mouse.y = (e.clientY - rect.top) * scaleY;
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) mouse.down = true;
});
window.addEventListener("mouseup", () => { mouse.down = false; });

startBtn.addEventListener("click", resetGame);
restartBtn.addEventListener("click", resetGame);

requestAnimationFrame(loop);
