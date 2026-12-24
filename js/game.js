import { LevelOneArena } from "./arena.js";

export const GAME_STATES = {
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
};

export class DashHunterGame {
  constructor(canvas, input, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.input = input;
    this.ui = ui;

    this.width = canvas.width;
    this.height = canvas.height;
    this.arena = new LevelOneArena(this.width, this.height);

    this.state = GAME_STATES.MENU;
    this.score = 0;
    this.lastTime = 0;
    this.spawnTimer = 0;

    this.player = this.createPlayer();
    this.targets = [];
    this.particles = [];
    this.trail = [];
  }

  createPlayer() {
    const { left, right, top, bottom } = this.arena.bounds;
    return {
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      radius: 14,
      speed: 260,
      dashSpeed: 760,
      dashDuration: 0.16,
      dashCooldown: 0.8,
      dashTimer: 0,
      cooldownTimer: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
    };
  }

  reset() {
    this.score = 0;
    this.spawnTimer = 0;
    this.player = this.createPlayer();
    this.targets = [];
    this.particles = [];
    this.trail = [];
    this.spawnTarget();
    this.spawnTarget();
    this.syncHud();
  }

  start() {
    this.lastTime = performance.now();
    const loop = (timestamp) => {
      const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
      this.lastTime = timestamp;

      this.update(dt);
      this.render();
      this.input.endFrame();

      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(dt) {
    if (this.state === GAME_STATES.MENU) {
      if (this.input.wasPressed("Enter") || this.input.wasPressed("Space")) {
        this.reset();
        this.state = GAME_STATES.PLAYING;
      }
      return;
    }

    if (this.state === GAME_STATES.GAME_OVER) {
      if (this.input.wasPressed("KeyR") || this.input.wasPressed("Enter")) {
        this.reset();
        this.state = GAME_STATES.PLAYING;
      }
      return;
    }

    if (this.input.wasPressed("KeyP") || this.input.wasPressed("Escape")) {
      this.state =
        this.state === GAME_STATES.PLAYING ? GAME_STATES.PAUSED : GAME_STATES.PLAYING;
      return;
    }

    if (this.state !== GAME_STATES.PLAYING) {
      return;
    }

    this.updatePlayer(dt);
    this.updateTargets(dt);
    this.updateParticles(dt);
    this.syncHud();
  }

  updatePlayer(dt) {
    const p = this.player;
    let moveX = 0;
    let moveY = 0;

    if (this.input.isDown("KeyW") || this.input.isDown("ArrowUp")) moveY -= 1;
    if (this.input.isDown("KeyS") || this.input.isDown("ArrowDown")) moveY += 1;
    if (this.input.isDown("KeyA") || this.input.isDown("ArrowLeft")) moveX -= 1;
    if (this.input.isDown("KeyD") || this.input.isDown("ArrowRight")) moveX += 1;

    const length = Math.hypot(moveX, moveY);
    if (length > 0) {
      moveX /= length;
      moveY /= length;
      p.facingX = moveX;
      p.facingY = moveY;
    }

    if (p.cooldownTimer > 0) {
      p.cooldownTimer = Math.max(0, p.cooldownTimer - dt);
    }

    if (this.input.wasPressed("Space") && p.cooldownTimer === 0 && p.dashTimer === 0) {
      p.dashTimer = p.dashDuration;
      p.cooldownTimer = p.dashCooldown;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.facingX * p.dashSpeed;
      p.vy = p.facingY * p.dashSpeed;
      this.trail.push({ x: p.x, y: p.y, alpha: 0.7 });
    } else {
      p.vx = moveX * p.speed;
      p.vy = moveY * p.speed;
    }

    const { left, right, top, bottom } = this.arena.bounds;
    p.x = Math.max(left + p.radius, Math.min(right - p.radius, p.x + p.vx * dt));
    p.y = Math.max(top + p.radius, Math.min(bottom - p.radius, p.y + p.vy * dt));

    for (let i = this.trail.length - 1; i >= 0; i -= 1) {
      this.trail[i].alpha -= dt * 3.5;
      if (this.trail[i].alpha <= 0) {
        this.trail.splice(i, 1);
      }
    }
  }

  spawnTarget() {
    const { left, right, top, bottom } = this.arena.bounds;
    const margin = 28;
    const radius = 12;
    const x = left + margin + Math.random() * (right - left - margin * 2);
    const y = top + margin + Math.random() * (bottom - top - margin * 2);
    const angle = Math.random() * Math.PI * 2;
    const speed = 75 + Math.random() * 65;

    this.targets.push({
      x,
      y,
      radius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    });
  }

  updateTargets(dt) {
    this.spawnTimer += dt;
    if (this.spawnTimer >= 2.0 && this.targets.length < 7) {
      this.spawnTimer = 0;
      this.spawnTarget();
    }

    const p = this.player;
    const isDashing = p.dashTimer > 0;

    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const t = this.targets[i];
      t.x += t.vx * dt;
      t.y += t.vy * dt;

      const { left, right, top, bottom } = this.arena.bounds;
      if (t.x <= left + t.radius || t.x >= right - t.radius) t.vx *= -1;
      if (t.y <= top + t.radius || t.y >= bottom - t.radius) t.vy *= -1;

      const dist = Math.hypot(p.x - t.x, p.y - t.y);
      if (dist < p.radius + t.radius) {
        if (isDashing) {
          this.score += 100;
          this.emitBurst(t.x, t.y, "#22d3ee");
          this.targets.splice(i, 1);
        } else {
          this.emitBurst(p.x, p.y, "#f43f5e");
          this.state = GAME_STATES.GAME_OVER;
          break;
        }
      }
    }
  }

  emitBurst(x, y, color) {
    for (let i = 0; i < 12; i += 1) {
      const angle = (Math.PI * 2 * i) / 12;
      const speed = 90 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45,
        color,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  syncHud() {
    this.ui.scoreEl.textContent = String(this.score);
    this.ui.dashEl.textContent =
      this.player.cooldownTimer === 0 ? "READY" : `${this.player.cooldownTimer.toFixed(1)}s`;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    this.arena.draw(ctx);
    this.drawEntities(ctx);

    if (this.state !== GAME_STATES.PLAYING) {
      this.drawOverlay(ctx);
    }
  }

  drawBackground(ctx) {
    const gradient = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      40,
      this.width / 2,
      this.height / 2,
      this.width * 0.65
    );
    gradient.addColorStop(0, "#0f172a");
    gradient.addColorStop(1, "#05070c");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.strokeStyle = "rgba(34, 211, 238, 0.06)";
    ctx.lineWidth = 1;
    const gridSize = 48;

    for (let x = 0; x <= this.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    for (let y = 0; y <= this.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  drawEntities(ctx) {
    for (const ghost of this.trail) {
      ctx.fillStyle = `rgba(34, 211, 238, ${ghost.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, this.player.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const t of this.targets) {
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const p = this.player;
    ctx.fillStyle = p.dashTimer > 0 ? "#67e8f9" : "#22d3ee";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      ctx.globalAlpha = 1;
    }
  }

  drawOverlay(ctx) {
    ctx.fillStyle = "rgba(5, 7, 12, 0.72)";
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.textAlign = "center";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 36px Segoe UI, sans-serif";

    if (this.state === GAME_STATES.MENU) {
      ctx.fillText("DASH HUNTER", this.width / 2, this.height / 2 - 20);
      ctx.font = "16px Segoe UI, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Press ENTER or SPACE to Start", this.width / 2, this.height / 2 + 22);
    } else if (this.state === GAME_STATES.PAUSED) {
      ctx.fillText("PAUSED", this.width / 2, this.height / 2 - 10);
      ctx.font = "16px Segoe UI, sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Press P or ESC to Resume", this.width / 2, this.height / 2 + 24);
    } else if (this.state === GAME_STATES.GAME_OVER) {
      ctx.fillStyle = "#f43f5e";
      ctx.fillText("GAME OVER", this.width / 2, this.height / 2 - 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "18px Segoe UI, sans-serif";
      ctx.fillText(`Final Score: ${this.score}`, this.width / 2, this.height / 2 + 12);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "15px Segoe UI, sans-serif";
      ctx.fillText("Press R or ENTER to Play Again", this.width / 2, this.height / 2 + 44);
    }
  }
}
