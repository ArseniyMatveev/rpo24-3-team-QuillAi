/* =========================================================
   QuillAI — mini-game "Dino" (Chrome Dino style, Canvas)
   Shown only while a summary is being generated.
   ========================================================= */

const GRAVITY = 1700;
const JUMP_VELOCITY = 560;
const BASE_SPEED = 250;
const MAX_SPEED = 390;

const DEFAULT_COLORS = {
  text: '#4b5563',
  border: '#d1d5db',
  bg: '#ffffff',
};

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function intersects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class DinoGame {
  constructor(container) {
    this.container = container;
    this.canvas = null;
    this.ctx = null;
    this.scoreEl = null;

    this.raf = 0;
    this.running = false;
    this.lastTs = 0;

    this.width = 640;
    this.height = 170;
    this.groundY = this.height - 24;

    this.dino = { x: 48, w: 30, h: 32, y: this.groundY, vy: 0, grounded: true };
    this.obstacles = [];
    this.spawnTimer = 0.8;
    this.score = 0;
    this.baseSpeed = BASE_SPEED;
    this.speed = BASE_SPEED;
    this.lastShownScore = -1;
    this.colors = { ...DEFAULT_COLORS };

    // Bound handlers so add/removeEventListener use identical references.
    this._loop = this._loop.bind(this);
    this._onKey = this._onKey.bind(this);
    this._onPointer = this._onPointer.bind(this);
    this._onTouch = this._onTouch.bind(this);
  }

  /* ---------- Lifecycle ---------- */

  start() {
    if (this.running) this.stop();
    if (!this.bind()) return;

    this.readColors();
    this.resetRound();
    this.running = true;
    this.lastTs = 0;

    this.raf = requestAnimationFrame(this._loop);
  }

  stop() {
    this.running = false;

    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;

    if (this.ctx) this.ctx.clearRect(0, 0, this.width, this.height);
    this._detachCanvas();

    if (this.container) this.container.hidden = true;
    const current = document.getElementById('dino-container');
    if (current) current.hidden = true;
  }

  /* ---------- DOM binding (survives view re-renders) ---------- */

  bind() {
    let container = this.container;
    if (!container || !container.isConnected) {
      container = document.getElementById('dino-container');
      this.container = container;
    }
    if (!container) return false;

    container.hidden = false;

    const canvas = container.querySelector('canvas');
    if (canvas && canvas !== this.canvas) {
      this._detachCanvas();
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = canvas.width || 640;
      this.height = canvas.height || 170;
      this.groundY = this.height - 24;
      if (this.dino.grounded) this.dino.y = this.groundY;
      this._attachCanvas();
    }

    this.scoreEl = container.querySelector('.dino__score');
    return Boolean(this.ctx);
  }

  _attachCanvas() {
    if (!this.canvas) return;
    this.canvas.addEventListener('keydown', this._onKey);
    this.canvas.addEventListener('mousedown', this._onPointer);
    this.canvas.addEventListener('touchstart', this._onTouch, { passive: false });
  }

  _detachCanvas() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('keydown', this._onKey);
    this.canvas.removeEventListener('mousedown', this._onPointer);
    this.canvas.removeEventListener('touchstart', this._onTouch);
    this.canvas = null;
    this.ctx = null;
  }

  /* ---------- Input ---------- */

  _onKey(event) {
    if (!this.running) return;
    const isSpace = event.code === 'Space' || event.key === ' ' || event.key === 'Spacebar';
    const isUp = event.code === 'ArrowUp' || event.key === 'ArrowUp';
    if (!isSpace && !isUp) return;
    event.preventDefault();
    this.jump();
  }

  _onPointer(event) {
    if (!this.running) return;
    event.preventDefault();
    this.jump();
  }

  _onTouch(event) {
    if (!this.running) return;
    event.preventDefault();
    this.jump();
  }

  jump() {
    if (!this.running) return;
    if (this.dino.grounded) {
      this.dino.vy = -JUMP_VELOCITY;
      this.dino.grounded = false;
    }
  }

  /* ---------- Round ---------- */

  resetRound() {
    this.obstacles = [];
    this.score = 0;
    this.lastShownScore = -1;
    this.spawnTimer = 0.7;
    this.speed = this.baseSpeed;
    this.dino.x = 48;
    this.dino.w = 30;
    this.dino.h = 32;
    this.dino.y = this.groundY;
    this.dino.vy = 0;
    this.dino.grounded = true;
    this._updateScoreText();
  }

  /* ---------- Loop ---------- */

  _loop(ts) {
    if (!this.running) return;
    if (!this.bind()) {
      this.stop();
      return;
    }

    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;

    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this._loop);
  }

  update(dt) {
    const dino = this.dino;

    // Gravity + jump
    dino.vy += GRAVITY * dt;
    dino.y += dino.vy * dt;
    if (dino.y >= this.groundY) {
      dino.y = this.groundY;
      dino.vy = 0;
      dino.grounded = true;
    }

    // Score + speed
    this.score += dt * 10;
    this.speed = Math.min(this.baseSpeed + this.score * 0.35, MAX_SPEED);

    // Obstacles
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnObstacle();
      const factor = 260 / this.speed;
      this.spawnTimer = rand(1.0, 1.7) * Math.max(0.7, factor);
    }

    for (const obstacle of this.obstacles) obstacle.x -= this.speed * dt;
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -30);

    // Collision
    const dinoBox = {
      x: dino.x + 5,
      y: dino.y - dino.h + 4,
      w: dino.w - 10,
      h: dino.h - 6,
    };
    for (const obstacle of this.obstacles) {
      const box = {
        x: obstacle.x + 2,
        y: this.groundY - obstacle.h,
        w: obstacle.w - 4,
        h: obstacle.h,
      };
      if (intersects(dinoBox, box)) {
        this._hit();
        break;
      }
    }

    this._updateScoreText();
  }

  _spawnObstacle() {
    this.obstacles.push({
      x: this.width + 20,
      w: rand(12, 20),
      h: rand(26, 42),
    });
  }

  _hit() {
    this.obstacles = [];
    this.score = 0;
    this.speed = this.baseSpeed;
    this.spawnTimer = 1.1;
    this.dino.y = this.groundY;
    this.dino.vy = 0;
    this.dino.grounded = true;
  }

  _updateScoreText() {
    const value = Math.floor(this.score);
    if (value === this.lastShownScore) return;
    this.lastShownScore = value;
    if (this.scoreEl) this.scoreEl.textContent = String(value);
  }

  /* ---------- Colors ---------- */

  readColors() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name, fallback) => {
      const value = styles.getPropertyValue(name).trim();
      return value || fallback;
    };
    this.colors = {
      text: read('--text-secondary', DEFAULT_COLORS.text),
      border: read('--border-strong', DEFAULT_COLORS.border),
      bg: read('--bg', DEFAULT_COLORS.bg),
    };
  }

  /* ---------- Draw ---------- */

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;

    const { width, height, groundY } = this;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, width, height);

    // Ground line
    ctx.strokeStyle = this.colors.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY + 2);
    ctx.lineTo(width, groundY + 2);
    ctx.stroke();

    this._drawDino(ctx);

    ctx.fillStyle = this.colors.text;
    for (const obstacle of this.obstacles) this._drawCactus(ctx, obstacle);
  }

  _drawDino(ctx) {
    const dino = this.dino;
    const x = dino.x;
    const top = dino.y - dino.h;

    ctx.fillStyle = this.colors.text;
    // Tail
    ctx.fillRect(x - 5, top + 12, 8, 6);
    // Body
    ctx.fillRect(x + 2, top + 8, dino.w - 6, dino.h - 16);
    // Head
    ctx.fillRect(x + dino.w - 12, top, 14, 13);
    // Eye
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(x + dino.w - 5, top + 4, 3, 3);
    // Legs
    ctx.fillStyle = this.colors.text;
    const lift = dino.grounded ? 0 : 3;
    ctx.fillRect(x + 6, top + dino.h - 8, 6, 8 - lift);
    ctx.fillRect(x + dino.w - 12, top + dino.h - 8, 6, 8 - lift);
  }

  _drawCactus(ctx, obstacle) {
    const top = this.groundY - obstacle.h;
    ctx.fillRect(obstacle.x, top, obstacle.w, obstacle.h);
    ctx.fillRect(obstacle.x - 4, top + 8, 4, 6);
    ctx.fillRect(obstacle.x + obstacle.w, top + 12, 4, 6);
  }
}
