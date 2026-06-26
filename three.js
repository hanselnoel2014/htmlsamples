const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Size canvas to fit nicely in the viewport
canvas.width  = Math.min(window.innerWidth  - 40, 900);
canvas.height = Math.min(window.innerHeight - 100, 700);

const W = canvas.width;
const H = canvas.height;

// Launcher 1 — bottom-left, sits on grass
const L1_X = 60;
const L1_Y = H * 0.88 - 10;

// Launcher 2 — bottom-right, shoots left
const L2_X = W - 60;
const L2_Y = H - 60;

const LAUNCHER_LEN = 50;

const GRAVITY = 0.18;
const BALL_RADIUS = 18;
const BOUNCE_DAMPEN = 0.6;
const FRICTION = 0.98;

const ballColors = ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e91e63','#ff6b6b','#ffd93d'];
const ballShapes = ['circle', 'square', 'triangle', 'star', 'pentagon'];

let balls = [];
let particles = [];
let angle1 = 45;
let angle2 = 135;
let launchCount = 0;

// ── Draw cannon ───────────────────────────────────────
function drawLauncher(x, y, angle, barrelColor) {
  const rad = (angle * Math.PI) / 180;

  ctx.save();
  ctx.translate(x, y);

  // Wheels
  ctx.beginPath();
  ctx.arc(-10, 10, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#4a3728';
  ctx.fill();
  ctx.strokeStyle = '#2c1f14';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Wheel spokes
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(-10 + Math.cos(a) * 4, 10 + Math.sin(a) * 4);
    ctx.lineTo(-10 + Math.cos(a) * 14, 10 + Math.sin(a) * 14);
    ctx.strokeStyle = '#2c1f14';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Cannon body (rounded rectangle base)
  ctx.beginPath();
  ctx.roundRect(-22, -8, 30, 18, 6);
  ctx.fillStyle = '#5a5a5a';
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Barrel (rotated)
  ctx.save();
  ctx.rotate(-rad);
  // Barrel tube
  ctx.beginPath();
  ctx.roundRect(0, -8, 52, 16, 8);
  ctx.fillStyle = '#6e6e6e';
  ctx.fill();
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Barrel rings
  [12, 28, 44].forEach(rx => {
    ctx.beginPath();
    ctx.rect(rx, -9, 6, 18);
    ctx.fillStyle = '#555';
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  // Muzzle end
  ctx.beginPath();
  ctx.arc(52, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#444';
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ── Smoke puff on fire ────────────────────────────────
function spawnSmoke(x, y, angle) {
  const rad = (angle * Math.PI) / 180;
  const muzzleX = x + Math.cos(rad) * 52;
  const muzzleY = y - Math.sin(rad) * 52;
  for (let i = 0; i < 8; i++) {
    particles.push({
      x: muzzleX + (Math.random() - 0.5) * 6,
      y: muzzleY + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 1.5 + Math.cos(rad) * 1.5,
      vy: (Math.random() - 0.5) * 1.5 - Math.sin(rad) * 1.5 - 1,
      r: Math.random() * 7 + 4,
      color: '#aaaaaa',
      alpha: 0.7,
      gravity: -0.03  // smoke floats up
    });
  }
}

// ── Sky & ground background ───────────────────────────
function drawBackground() {
  // Sky gradient — light blue at top to horizon
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.88);
  sky.addColorStop(0,   '#1a6fbd');
  sky.addColorStop(0.5, '#4da6e8');
  sky.addColorStop(1,   '#a8d8f0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H * 0.88);

  // Ground gradient — rich green to darker green
  const ground = ctx.createLinearGradient(0, H * 0.88, 0, H);
  ground.addColorStop(0,   '#4caf50');
  ground.addColorStop(0.3, '#388e3c');
  ground.addColorStop(1,   '#1b5e20');
  ctx.fillStyle = ground;
  ctx.fillRect(0, H * 0.88, W, H * 0.22);

  // Grass edge — bumpy line between sky and ground
  ctx.beginPath();
  ctx.moveTo(0, H * 0.88);
  for (let gx = 0; gx <= W; gx += 12) {
    const bump = Math.sin(gx * 0.3) * 4 + Math.sin(gx * 0.7 + 1) * 3;
    ctx.lineTo(gx, H * 0.88 + bump);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = '#66bb6a';
  ctx.fill();
}

// ── Draw floor ────────────────────────────────────────
function drawFloor() {
  // subtle darker line at grass surface
  ctx.beginPath();
  ctx.moveTo(0, H * 0.88);
  ctx.lineTo(W, H * 0.88);
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ── Launch from Launcher 1 (bottom-left, shoots right) ──
function launchLeft() {
  angle1 = Math.floor(Math.random() * 61) + 20; // 20°–80°
  const rad = (angle1 * Math.PI) / 180;
  const speed = (Math.random() * 6 + 10) * 1.05 * 1.8;

  balls.push({
    x: L1_X, y: L1_Y,
    vx:  Math.cos(rad) * speed,
    vy: -Math.sin(rad) * speed,
    r: BALL_RADIUS,
    color: ballColors[Math.floor(Math.random() * ballColors.length)],
    shape: ballShapes[Math.floor(Math.random() * ballShapes.length)],
    trail: [], bounces: 0,
    parachute: false, prevVy: -1,
    // 40% chance of mid-air explosion, fuse is a frame countdown
    fuse: Math.random() < 0.4 ? Math.floor(Math.random() * 60 + 30) : null
  });

  document.getElementById('angle1').textContent = angle1 + '°';
  document.getElementById('clickCount').textContent = ++launchCount;
  spawnSmoke(L1_X, L1_Y, angle1);
}

// ── Draw a shape ──────────────────────────────────────
function drawShape(b) {
  const x = b.x, y = b.y, r = b.r;
  ctx.fillStyle = b.color;
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 12;
  ctx.beginPath();

  if (b.shape === 'circle') {
    ctx.arc(x, y, r, 0, Math.PI * 2);

  } else if (b.shape === 'square') {
    ctx.rect(x - r, y - r, r * 2, r * 2);

  } else if (b.shape === 'triangle') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.lineTo(x - r, y + r);
    ctx.closePath();

  } else if (b.shape === 'star') {
    const spikes = 5, outerR = r, innerR = r * 0.45;
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.moveTo(x, y - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(x + Math.cos(rot) * outerR, y + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(x + Math.cos(rot) * innerR, y + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();

  } else if (b.shape === 'pentagon') {
    const sides = 5;
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI / sides) - Math.PI / 2;
      i === 0
        ? ctx.moveTo(x + r * Math.cos(angle), y + r * Math.sin(angle))
        : ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
    }
    ctx.closePath();
  }

  ctx.fill();
  ctx.shadowBlur = 0;
}

// ── Spawn explosion particles ─────────────────────────
function explode(x, y, color) {
  const count = color === '#ffffff' ? 10 : 22;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 8 + 2;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      r: Math.random() * 5 + 2,
      color,
      alpha: 1,
      gravity: 0.12
    });
  }
}

// ── Update & draw particles ───────────────────────────
function updateParticles() {
  particles = particles.filter(p => p.alpha > 0.02);
  particles.forEach(p => {
    p.vy += p.gravity;
    p.x  += p.vx;
    p.y  += p.vy;
    p.alpha -= 0.025;
    p.r *= 1.01; // smoke expands slightly
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color + Math.floor(Math.max(0, p.alpha) * 255).toString(16).padStart(2, '0');
    ctx.fill();
  });
}

// ── Draw parachute ────────────────────────────────────
function drawParachute(b) {
  const px = b.x;
  const py = b.y - b.r - 10;
  const pw = 44;
  const ph = 24;

  // Rope lines from ball to canopy edges
  ctx.beginPath();
  ctx.moveTo(b.x - 4, b.y - b.r);
  ctx.lineTo(px - pw / 2, py);
  ctx.moveTo(b.x + 4, b.y - b.r);
  ctx.lineTo(px + pw / 2, py);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Canopy dome
  ctx.beginPath();
  ctx.ellipse(px, py, pw / 2, ph / 2, 0, Math.PI, 0);
  ctx.fillStyle = b.color + 'cc';
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Canopy stripes
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * (pw / 4), py);
    ctx.lineTo(px + i * (pw / 6), py - ph / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// ── Update & draw balls ───────────────────────────────
function updateBalls() {
  balls = balls.filter(b => b.bounces < 6);

  balls.forEach(b => {
    // Save trail
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 20) b.trail.shift();

    // Draw trail
    b.trail.forEach((p, i) => {
      const alpha = i / b.trail.length;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.r * alpha * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = b.color + Math.floor(alpha * 99).toString(16).padStart(2, '0');
      ctx.fill();
    });

    // Draw parachute if deployed
    if (b.parachute) drawParachute(b);

    // Draw shape
    drawShape(b);

    // Fuse countdown — mid-air explosion
    if (b.fuse !== null) {
      b.fuse--;
      // Draw fuse flicker on the ball
      if (b.fuse > 0 && b.fuse % 6 < 3) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 200, 0, ${0.4 + 0.4 * Math.sin(b.fuse * 0.5)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (b.fuse <= 0) {
        // Big colorful air burst
        explode(b.x, b.y, b.color);
        explode(b.x, b.y, '#FFD700');
        explode(b.x, b.y, '#ffffff');
        b.bounces = 6; // remove ball
        return;
      }
    }

    // Detect peak — when vy crosses from negative to positive on first ascent
    if (!b.parachute && b.bounces === 0 && b.prevVy < 0 && b.vy >= 0) {
      b.parachute = true;
      b.vx *= 0.3;
    }
    b.prevVy = b.vy;

    // Physics
    b.vy += b.parachute ? 0.08 : GRAVITY;
    b.x  += b.vx;
    b.y  += b.vy;
    b.vx *= b.parachute ? 0.995 : FRICTION;

    // Floor collision — land on grass
    if (b.y + b.r >= H * 0.88) {
      b.y = H * 0.88 - b.r;
      if (b.parachute) {
        // Soft landing — explode gently and remove
        explode(b.x, b.y, b.color);
        b.bounces = 6;
      } else {
        // Hard landing — big explosion on first hit, remove
        explode(b.x, b.y, b.color);
        explode(b.x, b.y, b.color); // double burst for impact
        b.bounces = 6;
      }
    }

    // Cap parachute fall speed
    if (b.parachute && b.vy > 1.5) b.vy = 1.5;

    // Ceiling
    if (b.y - b.r <= 0) {
      b.y  = b.r;
      b.vy = Math.abs(b.vy);
    }
    // Left / right walls
    if (b.x - b.r <= 0) {
      b.x = b.r;
      b.vx = Math.abs(b.vx);
    }
    if (b.x + b.r >= W) {
      b.x = W - b.r;
      b.vx = -Math.abs(b.vx);
    }
  });
}

// ── Main loop ─────────────────────────────────────────
function loop() {
  drawBackground();
  drawFloor();
  drawLauncher(L1_X, L1_Y, angle1, '#f39c12');
  updateBalls();
  updateParticles();
  requestAnimationFrame(loop);
}

loop();
launchLeft();

// ── Click counter ─────────────────────────────────────
