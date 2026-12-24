import { LevelOneArena, LevelTwoArena } from "./arena.js";
import { Player } from "./player.js";
import { Enemy } from "./enemy.js";
import { SoundEffects } from "./audio.js";

export const GAME_STATES = {
  MENU: "MENU",
  LEVEL_1: "LEVEL_1",
  LEVEL_2: "LEVEL_2",
  PAUSED: "PAUSED",
  VICTORY: "VICTORY",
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
    this.arena = this.createArena(this.level);

    this.state = GAME_STATES.MENU;
    this.previousState = GAME_STATES.LEVEL_1;
    this.level = 1;
    this.elapsedTime = 0;
    this.score = 0;
    this.lastTime = 0;
    this.rafId = null;
    this.spawnTimer = 0;

    this.player = new Player(this.arena.bounds, this.arena.getAllObstacles());
    this.targets = [];
    this.particles = [];
    this.eliminations = [];
    this.spawnPoints = this.createSpawnPoints();
    this.spawnIndex = 0;
    this.trainingStep = 0;
    this.defeatedCount = 0;
    this.audio = new SoundEffects();
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = "#22d3ee";

    this.bindOverlayButtons();
  }

  isPlayingState() {
    return this.state === GAME_STATES.LEVEL_1 || this.state === GAME_STATES.LEVEL_2;
  }

  getActiveLevelState() {
    return this.level === 1 ? GAME_STATES.LEVEL_1 : GAME_STATES.LEVEL_2;
  }

  bindOverlayButtons() {
    if (this.ui.nextLevelBtn) {
      this.ui.nextLevelBtn.addEventListener("click", () => {
        this.level += 1;
        this.reset();
        this.state = this.getActiveLevelState();
        this.syncOverlayButtons();
      });
    }

    if (this.ui.restartBtn) {
      this.ui.restartBtn.addEventListener("click", () => {
        this.reset();
        this.state = this.getActiveLevelState();
        this.syncOverlayButtons();
      });
    }
  }

  syncOverlayButtons() {
    if (!this.ui.overlayActions) return;
    const isVictory = this.state === GAME_STATES.VICTORY;
    const isGameOver = this.state === GAME_STATES.GAME_OVER;

    this.ui.overlayActions.classList.toggle("hidden", !isVictory && !isGameOver);
    this.ui.nextLevelBtn?.classList.toggle("hidden", !isVictory);
    this.ui.restartBtn?.classList.toggle("hidden", !isVictory && !isGameOver);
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

  createArena(level) {
    return level === 1
      ? new LevelOneArena(this.width, this.height)
      : new LevelTwoArena(this.width, this.height);
  }

  getDashConfig() {
    return this.level === 1
      ? { dashDuration: 0.16, dashCooldown: 0.8 }
      : { dashDuration: 0.12, dashCooldown: 1.15 };
  }

  reset() {
    this.arena = this.createArena(this.level);
    this.score = 0;
    this.elapsedTime = 0;
    this.spawnTimer = 0;
    this.player = new Player(
      this.arena.bounds,
      this.arena.getAllObstacles(),
      this.getDashConfig()
    );
    this.targets = [];
    this.particles = [];
    this.eliminations = [];
    this.shakeTimer = 0;
    this.flashAlpha = 0;
    this.spawnIndex = 0;
    this.trainingStep = 0;
    this.defeatedCount = 0;
    this.audio = new SoundEffects();
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = "#22d3ee";
    const enemyCount = this.level === 1 ? 3 : 5;
    for (let i = 0; i < enemyCount; i += 1) {
      this.spawnTarget();
    }
    this.syncHud();
    this.syncOverlayButtons();
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const loop = (timestamp) => {
      const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
      this.lastTime = timestamp;

      this.update(dt);
      this.render();
      this.input.endFrame();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  update(dt) {
    if (this.state === GAME_STATES.MENU) {
      if (this.input.wasPressed("Enter") || this.input.wasPressed("Space")) {
        this.level = 1;
        this.reset();
        this.state = GAME_STATES.LEVEL_1;
      }
      return;
    }

    if (this.state === GAME_STATES.GAME_OVER || this.state === GAME_STATES.VICTORY) {
      if (this.input.wasPressed("KeyR") || this.input.wasPressed("Enter")) {
        this.reset();
        this.state = this.getActiveLevelState();
        this.syncOverlayButtons();
      }
      return;
    }

    if (this.input.wasPressed("KeyP") || this.input.wasPressed("Escape")) {
      if (this.isPlayingState()) {
        this.previousState = this.state;
        this.state = GAME_STATES.PAUSED;
      } else if (this.state === GAME_STATES.PAUSED) {
        this.state = this.previousState;
      }
      return;
    }

    if (!this.isPlayingState()) {
      return;
    }

    this.elapsedTime += dt;
    this.arena.update(dt);
    this.player.obstacles = this.arena.getAllObstacles();
    this.player.update(dt, this.input);

    if (this.player.justDashed) {
      this.audio.playDash();
      this.emitBurst(this.player.x, this.player.y, "#67e8f9", 6);
    }
    if (this.player.justBumped) {
      this.audio.playBump();
      this.emitBurst(this.player.x, this.player.y, "#f59e0b", 5);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    }
    this.updateTrainingProgress();
    this.updateTargets(dt);
    this.updateParticles(dt);
    this.syncHud();
  }

  updateTrainingProgress() {
    if (this.trainingStep === 0 && Math.hypot(this.player.vx, this.player.vy) > 30) {
      this.trainingStep = 1;
    } else if (this.trainingStep === 1 && this.player.isDashAttackActive()) {
      this.trainingStep = 2;
    } else if (this.trainingStep === 2 && this.defeatedCount >= 1) {
      this.trainingStep = 3;
    }
  }

  spawnTarget() {
    const points =
      this.level >= 2 ? this.getLevelTwoSpawnPoints() : this.spawnPoints;
    const point = points[this.spawnIndex % points.length];
    this.spawnIndex += 1;
    const variant = this.level >= 2 ? "agile" : "basic";
    this.targets.push(
      new Enemy(
        point.x,
        point.y,
        this.arena.bounds,
        this.arena.getAllObstacles(),
        variant
      )
    );
  }

  getLevelTwoSpawnPoints() {
    const { left, right, top, bottom } = this.arena.bounds;
    const midX = (left + right) / 2;
    const midY = (top + bottom) / 2;
    return [
      { x: left + 40, y: top + 40 },
      { x: right - 40, y: top + 40 },
      { x: left + 40, y: bottom - 40 },
      { x: right - 40, y: bottom - 40 },
      { x: midX, y: midY - 125 },
    ];
  }

  checkSpriteCollision(a, b) {
    const hbA = a.getHitbox();
    const hbB = b.getHitbox();
    return Math.hypot(hbA.x - hbB.x, hbA.y - hbB.y) < hbA.radius + hbB.radius;
  }

  updateTargets(dt) {
    const p = this.player;
    const isDashing = p.isDashAttackActive();
    const obstacles = this.arena.getAllObstacles();

    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const t = this.targets[i];
      t.obstacles = obstacles;
      t.update(dt, p);

      if (this.checkSpriteCollision(p, t)) {
        if (isDashing) {
          const points = 100;
          this.score += points;
          this.defeatedCount += 1;
          this.audio.playDefeat();
          this.triggerFeedback(4, 0.12, "#22d3ee", 0.18);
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
        } else if (p.invulnTimer === 0) {
          p.health = Math.max(0, p.health - 1);
          p.invulnTimer = 0.9;
          this.audio.playDamage();
          this.triggerFeedback(8, 0.22, "#f43f5e", 0.28);
          this.emitBurst(p.x, p.y, "#f43f5e");
          if (p.health === 0) {
            this.state = GAME_STATES.GAME_OVER;
            this.syncOverlayButtons();
            break;
          }
        }
      }
    }

    if (this.isPlayingState() && this.targets.length === 0) {
      this.state = GAME_STATES.VICTORY;
      this.syncOverlayButtons();
    }
  }

  triggerFeedback(intensity, duration, flashColor, flashAlpha) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
    this.flashColor = flashColor;
    this.flashAlpha = flashAlpha;
  }

  emitBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count;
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

  formatTime(seconds) {
    const total = Math.floor(seconds);
    const mins = String(Math.floor(total / 60)).padStart(2, "0");
    const secs = String(total % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  syncHud() {
    this.ui.levelEl.textContent = String(this.level);
    this.ui.timerEl.textContent = this.formatTime(this.elapsedTime);
    this.ui.healthEl.textContent = `${this.player.health}/${this.player.maxHealth}`;
    this.ui.scoreEl.textContent = String(this.score);
    this.ui.defeatedEl.textContent = String(this.defeatedCount);
    this.ui.remainingEl.textContent = String(this.targets.length);

    const p = this.player;
    if (p.dashTimer > 0) {
      this.ui.dashEl.textContent = "ATTACK!";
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

    ctx.save();
    if (this.shakeTimer > 0) {
      const sx = (Math.random() * 2 - 1) * this.shakeIntensity;
      const sy = (Math.random() * 2 - 1) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    this.arena.draw(ctx);
    this.drawEntities(ctx);
    ctx.restore();

    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (this.isPlayingState()) {
      if (this.level === 1) {
        this.drawTrainingPrompt(ctx);
      }
    } else {
      this.drawOverlay(ctx);
    }
  }

  drawTrainingPrompt(ctx) {
    const prompts = [
      "STEP 1: Move around using WASD or Arrow Keys",
      "STEP 2: Press SPACE to Dash",
      "STEP 3: Dash into a drone while the cyan aura is active",
      `TRAINING: Defeat remaining drones (${this.targets.length} left)`,
    ];
    const text = prompts[this.trainingStep] || prompts[3];

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
    ctx.lineWidth = 1;
    const boxW = 480;
    const boxH = 30;
    const boxX = (this.width - boxW) / 2;
    const boxY = this.arena.bounds.top + 10;

    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 13px Segoe UI, sans-serif";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(text, this.width / 2, boxY + boxH / 2);
    ctx.restore();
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
    } else if (this.state === GAME_STATES.VICTORY) {
      ctx.fillStyle = "#22d3ee";
      ctx.fillText(`LEVEL ${this.level} COMPLETE`, this.width / 2, this.height / 2 - 44);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "18px Segoe UI, sans-serif";
      ctx.fillText(`Final Score: ${this.score}`, this.width / 2, this.height / 2 - 8);
    } else if (this.state === GAME_STATES.GAME_OVER) {
      ctx.fillStyle = "#f43f5e";
      ctx.fillText("GAME OVER", this.width / 2, this.height / 2 - 44);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "18px Segoe UI, sans-serif";
      ctx.fillText(`Final Score: ${this.score}`, this.width / 2, this.height / 2 - 8);
    }
  }
}
