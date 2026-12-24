export class Enemy {
  constructor(x, y, bounds, obstacles = [], variant = "basic") {
    this.x = x;
    this.y = y;
    this.bounds = bounds;
    this.obstacles = obstacles;
    this.variant = variant;
    this.radius = 13;

    this.chaseSpeed = variant === "agile" ? 115 : 62;
    this.detectionRadius = variant === "agile" ? 420 : 320;
    this.state = "IDLE";

    this.vx = 0;
    this.vy = 0;
    this.animTime = Math.random() * Math.PI * 2;
    this.strafeTimer = Math.random() * Math.PI * 2;
    this.strafeSign = Math.random() < 0.5 ? 1 : -1;
  }

  getHitbox() {
    return { x: this.x, y: this.y, radius: this.radius };
  }

  update(dt, player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= this.detectionRadius && dist > 1) {
      this.state = "CHASE";
      const dirX = dx / dist;
      const dirY = dy / dist;

      if (this.variant === "agile") {
        this.strafeTimer += dt * 2.4;
        const perpX = -dirY * this.strafeSign;
        const perpY = dirX * this.strafeSign;

        // Evade perpendicular to player's dash if player is dashing nearby
        if (player.isDashAttackActive() && dist < 170) {
          this.vx = perpX * this.chaseSpeed * 1.25;
          this.vy = perpY * this.chaseSpeed * 1.25;
        } else {
          const flank = Math.sin(this.strafeTimer) * 0.65;
          const moveX = dirX + perpX * flank;
          const moveY = dirY + perpY * flank;
          const len = Math.hypot(moveX, moveY) || 1;
          this.vx = (moveX / len) * this.chaseSpeed;
          this.vy = (moveY / len) * this.chaseSpeed;
        }
      } else {
        this.vx = dirX * this.chaseSpeed;
        this.vy = dirY * this.chaseSpeed;
      }
    } else {
      this.state = "IDLE";
      this.vx = 0;
      this.vy = 0;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const { left, right, top, bottom } = this.bounds;
    this.x = Math.max(left + this.radius, Math.min(right - this.radius, this.x));
    this.y = Math.max(top + this.radius, Math.min(bottom - this.radius, this.y));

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
      }
    }

    this.animTime += dt * (this.state === "CHASE" ? 7 : 3);
  }

  draw(ctx) {
    const isChasing = this.state === "CHASE";
    const pulse = Math.sin(this.animTime) * (isChasing ? 1.8 : 1.1);
    const bobY = Math.cos(this.animTime * 0.8) * 1.5;

    ctx.save();
    ctx.translate(this.x, this.y + bobY);

    // Subtle detection aura when chasing
    if (isChasing) {
      ctx.strokeStyle = "rgba(244, 63, 94, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 5 + pulse * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer hexagonal/diamond drone body
    ctx.fillStyle =
      this.variant === "agile"
        ? isChasing
          ? "#fb7185"
          : "#e11d48"
        : isChasing
        ? "#f43f5e"
        : "#be123c";
    ctx.beginPath();
    ctx.moveTo(0, -(this.radius + pulse * 0.4));
    ctx.lineTo(this.radius + pulse * 0.4, 0);
    ctx.lineTo(0, this.radius + pulse * 0.4);
    ctx.lineTo(-(this.radius + pulse * 0.4), 0);
    ctx.closePath();
    ctx.fill();

    // Inner glowing eye core
    ctx.fillStyle = isChasing ? "#fecdd3" : "#fda4af";
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
