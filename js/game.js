import { LevelOneArena } from "./arena.js";
import { Player } from "./player.js";
import { Enemy } from "./enemy.js";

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

    this.player = new Player(this.arena.bounds);
    this.targets = [];
    this.particles = [];
    this.eliminations = [];
    this.spawnPoints = this.createSpawnPoints();
    this.spawnIndex = 0;
  }

  createSpawnPoints() {
    const { left, right, top, bottom } = this.arena.bounds;
    const pad = 42;
    const midX = (left + right) / 2;
    const midY = (top + bottom) / 2;
    return [
      { x: left + pad, y: top + pad },
      { x: right - pad, y: top + pad },
      { x: left + pad, y: bottom - pad },
      { x: right - pad, y: bottom - pad },
      { x: midX, y: top + pad },
      { x: midX, y: bottom - pad },
      { x: left + pad, y: midY },
      { x: right - pad, y: midY },
    ];
  }

  reset() {
    this.score = 0;
    this.spawnTimer = 0;
    this.player = new Player(this.arena.bounds);
    this.targets = [];
    this.particles = [];
    this.eliminations = [];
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

    this.player.update(dt, this.input);
    this.updateTargets(dt);
    this.updateParticles(dt);
    this.syncHud();
  }

  spawnTarget() {
    const point = this.spawnPoints[this.spawnIndex % this.spawnPoints.length];
    this.spawnIndex += 1;
    this.targets.push(new Enemy(point.x, point.y, this.arena.bounds));
  }

  checkSpriteCollision(a, b) {
    const hbA = a.getHitbox();
    const hbB = b.getHitbox();
    return Math.hypot(hbA.x - hbB.x, hbA.y - hbB.y) < hbA.radius + hbB.radius;
  }

  updateTargets(dt) {
    this.spawnTimer += dt;
    if (this.spawnTimer >= 2.0 && this.targets.length < 7) {
      this.spawnTimer = 0;
      this.spawnTarget();
    }

    const p = this.player;
    const isDashing = p.isDashAttackActive();

    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const t = this.targets[i];
      t.update(dt, p);

      if (this.checkSpriteCollision(p, t)) {
        if (isDashing) {
          const points = 100;
          this.score += points;
          this.emitBurst(t.x, t.y, "#22d3ee");
          this.eliminations.push({
            x: t.x,
            y: t.y,
            radius: t.radius,
            life: 0.45,
            maxLife: 0.45,
            points,
          });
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

    for (let i = this.eliminations.length - 1; i >= 0; i -= 1) {
      const el = this.eliminations[i];
      el.life -= dt;
      el.radius += dt * 95;
      el.y -= dt * 28;
      if (el.life <= 0) {
        this.eliminations.splice(i, 1);
      }
    }
  }

  syncHud() {
    this.ui.scoreEl.textContent = String(this.score);

    const p = this.player;
    if (p.dashTimer > 0) {
      this.ui.dashEl.textContent = "DASHING";
      this.ui.dashEl.style.color = "#67e8f9";
      if (this.ui.dashBarFill) {
        this.ui.dashBarFill.style.width = "100%";
        this.ui.dashBarFill.style.background = "#67e8f9";
      }
    } else if (p.cooldownTimer === 0) {
      this.ui.dashEl.textContent = "READY";
      this.ui.dashEl.style.color = "#22d3ee";
      if (this.ui.dashBarFill) {
        this.ui.dashBarFill.style.width = "100%";
        this.ui.dashBarFill.style.background = "#22d3ee";
      }
    } else {
      const pct = Math.round((1 - p.cooldownTimer / p.dashCooldown) * 100);
      this.ui.dashEl.textContent = `${p.cooldownTimer.toFixed(1)}s`;
      this.ui.dashEl.style.color = "#94a3b8";
      if (this.ui.dashBarFill) {
        this.ui.dashBarFill.style.width = `${pct}%`;
        this.ui.dashBarFill.style.background = "#64748b";
      }
    }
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
    for (const t of this.targets) {
      t.draw(ctx);
    }

    this.player.draw(ctx);

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      ctx.globalAlpha = 1;
    }

    for (const el of this.eliminations) {
      const alpha = Math.max(0, el.life / el.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(el.x, el.y, el.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#67e8f9";
      ctx.font = "bold 14px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`+${el.points}`, el.x, el.y - 10);
      ctx.restore();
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
