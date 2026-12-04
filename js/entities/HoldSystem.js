/**
 * Placeholder hold system.
 * Generates a deterministic layout of climbing holds for each of the 9 levels
 * and renders hold silhouettes using normalized wall coordinates.
 */
export class HoldSystem {
  constructor() {
    this._activeLevelId = null;
    this._holds = [];
  }

  /**
   * Builds placeholder holds for the given level configuration.
   * @param {object} levelConfig
   */
  generateForLevel(levelConfig) {
    this._activeLevelId = levelConfig.id;
    const count = levelConfig.holdCount;
    const types = levelConfig.allowedHoldTypes;
    const holds = [];

    for (let i = 0; i < count; i += 1) {
      const progress = i / (count - 1);
      // Deterministic horizontal zig-zag seeded by level id and hold index
      const wave = Math.sin((i + 1) * 1.45 + levelConfig.id * 0.9);
      const lateralSpread = 0.16 + levelConfig.difficulty * 0.2;
      const nx = Math.max(0.14, Math.min(0.86, 0.5 + wave * lateralSpread));
      const ny = 0.94 - progress * 0.88;

      let type = types[i % types.length];
      let role = 'intermediate';
      if (i === 0) {
        type = 'jug';
        role = 'start';
      } else if (i === count - 1) {
        type = 'jug';
        role = 'finish';
      }

      holds.push({
        id: `L${levelConfig.id}-H${i + 1}`,
        index: i,
        nx,
        ny,
        type,
        role,
        scale: role === 'start' || role === 'finish' ? Math.max(1.05, levelConfig.holdScale) : levelConfig.holdScale,
        rotation: ((i * 37 + levelConfig.id * 19) % 50) - 25
      });
    }

    this._holds = holds;
  }

  getHolds() {
    return this._holds;
  }

  getStartHold() {
    return this._holds[0] || { nx: 0.5, ny: 0.92 };
  }

  /**
   * Maps a normalized hold into canvas pixel coordinates inside wall bounds.
   */
  toPixelPosition(hold, wallBounds) {
    const climbHeight = wallBounds.baseY - wallBounds.topY;
    return {
      x: wallBounds.x + hold.nx * wallBounds.width,
      y: wallBounds.topY + hold.ny * climbHeight
    };
  }

  render(ctx, wallBounds, levelConfig) {
    if (this._activeLevelId !== levelConfig.id) {
      this.generateForLevel(levelConfig);
    }

    // Faint preview route spline connecting holds
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    this._holds.forEach((hold, idx) => {
      const pos = this.toPixelPosition(hold, wallBounds);
      if (idx === 0) ctx.moveTo(pos.x, pos.y);
      else ctx.lineTo(pos.x, pos.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Render individual holds
    const baseRadius = Math.max(10, Math.min(16, wallBounds.width * 0.032));
    for (const hold of this._holds) {
      const pos = this.toPixelPosition(hold, wallBounds);
      const radius = baseRadius * hold.scale;
      this._drawHold(ctx, pos.x, pos.y, radius, hold, levelConfig.accentColor);
    }
  }

  _drawHold(ctx, x, y, radius, hold, accentColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((hold.rotation * Math.PI) / 180);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(2, 3, radius * 1.08, radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hold silhouette by type
    ctx.beginPath();
    if (hold.type === 'crimp') {
      ctx.roundRect(-radius, -radius * 0.45, radius * 2, radius * 0.9, 4);
    } else if (hold.type === 'pinch') {
      ctx.roundRect(-radius * 0.55, -radius * 0.95, radius * 1.1, radius * 1.9, 6);
    } else if (hold.type === 'sloper') {
      ctx.ellipse(0, 0, radius * 1.2, radius * 0.72, 0, 0, Math.PI * 2);
    } else {
      // 'jug' or 'edge'
      ctx.moveTo(-radius, 0);
      ctx.quadraticCurveTo(-radius * 0.85, -radius * 0.88, 0, -radius * 0.82);
      ctx.quadraticCurveTo(radius * 0.95, -radius * 0.78, radius, radius * 0.15);
      ctx.quadraticCurveTo(radius * 0.6, radius * 0.78, -radius * 0.2, radius * 0.68);
      ctx.closePath();
    }

    const fill =
      hold.role === 'finish'
        ? '#2ec4b6'
        : hold.role === 'start'
          ? '#f4a261'
          : accentColor;

    ctx.fillStyle = fill;
    ctx.fill();

    // Rim highlight + chalk mark
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.18, -radius * 0.22, radius * 0.42, radius * 0.18, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Start / Finish tag
    if (hold.role === 'start' || hold.role === 'finish') {
      ctx.rotate((-hold.rotation * Math.PI) / 180);
      ctx.fillStyle = 'rgba(243, 245, 248, 0.88)';
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      if (hold.role === 'start') {
        ctx.textAlign = 'right';
        ctx.fillText('START', -radius - 8, 3);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText('TOP', 0, radius + 12);
      }
    }

    ctx.restore();
  }
}
