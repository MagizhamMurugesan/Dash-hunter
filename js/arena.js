export class LevelOneArena {
  constructor(width, height) {
    this.width = width;
    this.height = height;

    // Clearly defined playable area above the ground platform
    this.bounds = {
      left: 48,
      top: 40,
      right: width - 48,
      bottom: height - 84,
    };

    this.groundY = this.bounds.bottom;
    this.obstacles = [];
    this.blockers = [];
  }

  update() {}

  getAllObstacles() {
    return this.obstacles;
  }

  draw(ctx) {
    this.drawBackdrop(ctx);
    this.drawBackgroundDecorations(ctx);
    this.drawPlayableArea(ctx);
    this.drawGroundPlatform(ctx);
    this.drawBoundaries(ctx);
  }

  drawBackdrop(ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, "#05070d");
    gradient.addColorStop(0.75, "#0b1120");
    gradient.addColorStop(1, "#060911");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawBackgroundDecorations(ctx) {
    // Subtle distant monolith pillars (kept low-contrast to avoid clutter)
    const pillars = [
      { x: 110, w: 46, h: 170 },
      { x: 240, w: 32, h: 120 },
      { x: 690, w: 38, h: 145 },
      { x: 800, w: 52, h: 185 },
    ];

    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    for (const p of pillars) {
      ctx.fillRect(p.x, this.groundY - p.h, p.w, p.h);
    }

    // Faint level label in the background
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
    ctx.fillText("LEVEL 01  //  DASH ARENA", this.width / 2, this.bounds.top + 34);
    ctx.restore();
  }

  drawPlayableArea(ctx) {
    const { left, top, right, bottom } = this.bounds;
    const areaW = right - left;
    const areaH = bottom - top;

    // Slightly lighter interior to separate playable space from outer frame
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.fillRect(left, top, areaW, areaH);

    // Subtle grid clipped to playable area
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, areaW, areaH);
    ctx.clip();

    ctx.strokeStyle = "rgba(34, 211, 238, 0.055)";
    ctx.lineWidth = 1;
    const gridSize = 48;

    for (let x = left; x <= right; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }

    for (let y = top; y <= bottom; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawGroundPlatform(ctx) {
    const { left, right } = this.bounds;
    const platformH = this.height - this.groundY;

    // Main ground platform body
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, this.groundY, this.width, platformH);

    // Top surface highlight along the playable floor
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(left, this.groundY, right - left, 8);

    ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, this.groundY);
    ctx.lineTo(right, this.groundY);
    ctx.stroke();
  }

  drawBoundaries(ctx) {
    const { left, top, right, bottom } = this.bounds;

    // Side and top arena boundary lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(left, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bottom);
    ctx.stroke();

    // Corner brackets for clear visual framing
    const bracket = 14;
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2.5;

    const corners = [
      [left, top, 1, 1],
      [right, top, -1, 1],
      [left, bottom, 1, -1],
      [right, bottom, -1, -1],
    ];

    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * bracket, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * bracket);
      ctx.stroke();
    }
  }
}

export class LevelTwoArena extends LevelOneArena {
  constructor(width, height) {
    super(width, height);
    const { left, top, right, bottom } = this.bounds;
    const midX = (left + right) / 2;
    const midY = (top + bottom) / 2;

    // Symmetrical obstacles creating narrower lanes and dash corridors
    this.obstacles = [
      { x: midX - 180, y: midY - 95, w: 44, h: 190 },
      { x: midX + 136, y: midY - 95, w: 44, h: 190 },
      { x: midX - 55, y: top + 60, w: 110, h: 32 },
      { x: midX - 55, y: bottom - 92, w: 110, h: 32 },
    ];

    // Moving blockers (horizontal and vertical) with moderate speed
    this.blockers = [
      {
        x: midX - 28,
        y: midY - 10,
        w: 56,
        h: 20,
        vx: 110,
        vy: 0,
        minX: midX - 120,
        maxX: midX + 120,
      },
      {
        x: left + 75,
        y: midY - 28,
        w: 20,
        h: 56,
        vx: 0,
        vy: 95,
        minY: top + 45,
        maxY: bottom - 45,
      },
      {
        x: right - 95,
        y: midY - 28,
        w: 20,
        h: 56,
        vx: 0,
        vy: -95,
        minY: top + 45,
        maxY: bottom - 45,
      },
    ];
  }

  getAllObstacles() {
    return [...this.obstacles, ...this.blockers];
  }

  update(dt) {
    for (const b of this.blockers) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.vx !== 0 && (b.x <= b.minX || b.x + b.w >= b.maxX)) {
        b.vx *= -1;
        b.x = Math.max(b.minX, Math.min(b.maxX - b.w, b.x));
      }

      if (b.vy !== 0 && (b.y <= b.minY || b.y + b.h >= b.maxY)) {
        b.vy *= -1;
        b.y = Math.max(b.minY, Math.min(b.maxY - b.h, b.y));
      }
    }
  }

  drawBackgroundDecorations(ctx) {
    super.drawBackgroundDecorations(ctx);
    ctx.save();
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(this.width / 2 - 120, this.bounds.top + 18, 240, 22);
    ctx.textAlign = "center";
    ctx.font = "700 13px Segoe UI, sans-serif";
    ctx.fillStyle = "rgba(244, 63, 94, 0.32)";
    ctx.fillText("LEVEL 02  //  GAUNTLET ARENA", this.width / 2, this.bounds.top + 34);
    ctx.restore();
  }

  draw(ctx) {
    super.draw(ctx);
    this.drawObstacles(ctx);
    this.drawBlockers(ctx);
  }

  drawBlockers(ctx) {
    for (const b of this.blockers) {
      ctx.fillStyle = "#451a03";
      ctx.fillRect(b.x, b.y, b.w, b.h);

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  }

  drawObstacles(ctx) {
    for (const obs of this.obstacles) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      ctx.strokeStyle = "rgba(244, 63, 94, 0.6)";
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
    }
  }
}
