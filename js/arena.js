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
