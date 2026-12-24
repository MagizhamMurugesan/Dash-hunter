export class Player {
  constructor(bounds, obstacles = [], config = {}) {
    this.bounds = bounds;
    this.obstacles = obstacles;
    this.radius = 15;

    this.x = (bounds.left + bounds.right) / 2;
    this.y = (bounds.top + bounds.bottom) / 2;

    this.vx = 0;
    this.vy = 0;
    this.speed = 270;
    this.accel = 18;

    this.dashSpeed = 760;
    this.dashDuration = config.dashDuration ?? 0.16;
    this.dashCooldown = config.dashCooldown ?? 0.8;
    this.dashTimer = 0;
    this.cooldownTimer = 0;

    this.facingX = 1;
    this.facingY = 0;
    this.animTime = 0;
    this.trail = [];

    this.maxHealth = 3;
    this.health = this.maxHealth;
    this.invulnTimer = 0;
    this.bumpCooldown = 0;
    this.justDashed = false;
    this.justBumped = false;
  }

  update(dt, input) {
    let moveX = 0;
    let moveY = 0;

    if (input.isDown("KeyW") || input.isDown("ArrowUp")) moveY -= 1;
    if (input.isDown("KeyS") || input.isDown("ArrowDown")) moveY += 1;
    if (input.isDown("KeyA") || input.isDown("ArrowLeft")) moveX -= 1;
    if (input.isDown("KeyD") || input.isDown("ArrowRight")) moveX += 1;

    const length = Math.hypot(moveX, moveY);
    if (length > 0) {
      moveX /= length;
      moveY /= length;
      this.facingX = moveX;
      this.facingY = moveY;
    }

    if (this.cooldownTimer > 0) {
      this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.bumpCooldown > 0) {
      this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    }

    this.justDashed = false;
    this.justBumped = false;

    if (input.wasPressed("Space") && this.cooldownTimer === 0 && this.dashTimer === 0) {
      this.dashTimer = this.dashDuration;
      this.cooldownTimer = this.dashCooldown;
      this.justDashed = true;
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.facingX * this.dashSpeed;
      this.vy = this.facingY * this.dashSpeed;
      this.trail.push({ x: this.x, y: this.y, alpha: 0.75 });
    } else {
      const targetVx = moveX * this.speed;
      const targetVy = moveY * this.speed;
      const blend = Math.min(1, this.accel * dt);
      this.vx += (targetVx - this.vx) * blend;
      this.vy += (targetVy - this.vy) * blend;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.resolveArenaCollision();

    const speedMag = Math.hypot(this.vx, this.vy);
    this.animTime += dt * (speedMag > 20 ? 10 : 3);

    for (let i = this.trail.length - 1; i >= 0; i -= 1) {
      this.trail[i].alpha -= dt * 4;
      if (this.trail[i].alpha <= 0) {
        this.trail.splice(i, 1);
      }
    }
  }

  isDashAttackActive() {
    return this.dashTimer > 0;
  }

  getHitbox() {
    return { x: this.x, y: this.y, radius: this.radius };
  }

  resolveArenaCollision() {
    const { left, right, top, bottom } = this.bounds;

    if (this.x - this.radius < left) {
      this.x = left + this.radius;
      this.vx = 0;
    } else if (this.x + this.radius > right) {
      this.x = right - this.radius;
      this.vx = 0;
    }

    if (this.y - this.radius < top) {
      this.y = top + this.radius;
      this.vy = 0;
    } else if (this.y + this.radius > bottom) {
      this.y = bottom - this.radius;
      this.vy = 0;
    }

    for (const obs of this.obstacles) {
      const closestX = Math.max(obs.x, Math.min(this.x, obs.x + obs.w));
      const closestY = Math.max(obs.y, Math.min(this.y, obs.y + obs.h));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      const dist = Math.hypot(dx, dy);

      if (dist < this.radius && dist > 0) {
        const overlap = this.radius - dist;
        this.x += (dx / dist) * overlap;
        this.y += (dy / dist) * overlap;
        if (this.bumpCooldown === 0) {
          this.justBumped = true;
          this.bumpCooldown = 0.2;
        }
      }
    }
  }

  draw(ctx) {
    // Dash afterimage trail
    for (const ghost of this.trail) {
      ctx.fillStyle = `rgba(34, 211, 238, ${ghost.alpha * 0.45})`;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, this.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    const isDashing = this.isDashAttackActive();
    const bob = Math.sin(this.animTime) * (Math.hypot(this.vx, this.vy) > 20 ? 2 : 1);
    const angle = Math.atan2(this.facingY, this.facingX);

    // Active dash attack aura or readiness indicator
    if (isDashing) {
      ctx.save();
      ctx.strokeStyle = "rgba(165, 243, 252, 0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.cooldownTimer === 0) {
      const readyPulse = 0.25 + Math.sin(this.animTime * 1.5) * 0.12;
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${readyPulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cooldown ring around player while recharging
    if (!isDashing && this.cooldownTimer > 0) {
      const progress = 1 - this.cooldownTimer / this.dashCooldown;
      ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(
        this.x,
        this.y,
        this.radius + 7,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * progress
      );
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(this.x, this.y + bob);
    ctx.rotate(angle);

    // Speed streak behind player during dash
    if (isDashing) {
      ctx.strokeStyle = "rgba(103, 232, 249, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-this.radius, -6);
      ctx.lineTo(-this.radius - 22, -6);
      ctx.moveTo(-this.radius - 4, 0);
      ctx.lineTo(-this.radius - 28, 0);
      ctx.moveTo(-this.radius, 6);
      ctx.lineTo(-this.radius - 22, 6);
      ctx.stroke();
    }

    // Outer glow
    ctx.shadowColor = isDashing ? "#67e8f9" : "#22d3ee";
    ctx.shadowBlur = isDashing ? 18 : 10;

    // Hunter body (sleek diamond/chevron silhouette)
    const isHitFlash = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0;
    ctx.fillStyle = isHitFlash ? "#f43f5e" : isDashing ? "#67e8f9" : "#0ea5e9";
    ctx.beginPath();
    ctx.moveTo(this.radius + 3, 0);
    ctx.lineTo(-this.radius + 2, -this.radius + 2);
    ctx.lineTo(-this.radius + 6, 0);
    ctx.lineTo(-this.radius + 2, this.radius - 2);
    ctx.closePath();
    ctx.fill();

    // Visor core
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
