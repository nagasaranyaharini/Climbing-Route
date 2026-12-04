const HOLD_PALETTE = Object.freeze({
  jug: { fill: '#2ec4b6', highlight: '#7be8dd', border: '#a9f5ed' },
  edge: { fill: '#38bdf8', highlight: '#7dd3fc', border: '#bae6fd' },
  crimp: { fill: '#f59e0b', highlight: '#fbbf24', border: '#fde68a' },
  sloper: { fill: '#a78bfa', highlight: '#c4b5fd', border: '#ddd6fe' },
  pinch: { fill: '#e86f52', highlight: '#f39b85', border: '#fbc8ba' }
});

/**
 * Climbing hold system.
 * Generates climbable, visually distinct holds with varied shapes and colors
 * for each of the 9 levels, and supports reachability & hit-testing queries.
 */
export class HoldSystem {
  constructor() {
    this._activeLevelId = null;
    this._holds = [];
  }

  /**
   * Builds deterministic, climbable holds for the given level configuration.
   * Each consecutive hold stays within safe horizontal bounds and climbable spacing.
   * @param {object} levelConfig
   */
  generateForLevel(levelConfig) {
    this._activeLevelId = levelConfig.id;
    const count = levelConfig.holdCount;
    const types = levelConfig.allowedHoldTypes;
    const holds = [];

    let prevNx = 0.5;

    for (let i = 0; i < count; i += 1) {
      const progress = i / (count - 1);
      const ny = 0.93 - progress * 0.85;

      let nx = 0.5;
      if (i > 0) {
        const direction = Math.sin(i * 1.9 + levelConfig.id * 1.15) >= 0 ? 1 : -1;
        const stepSize = 0.055 + (0.045 * ((i * 7 + levelConfig.id * 3) % 5)) / 4;
        nx = prevNx + direction * stepSize;
        if (nx < 0.16) nx = prevNx + Math.abs(stepSize);
        if (nx > 0.84) nx = prevNx - Math.abs(stepSize);
        nx = Math.max(0.15, Math.min(0.85, nx));
      }
      prevNx = nx;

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
        progressPct: Math.round(progress * 100),
        scale:
          role === 'start' || role === 'finish'
            ? Math.max(1.08, levelConfig.holdScale)
            : levelConfig.holdScale,
        rotation: ((i * 37 + levelConfig.id * 19) % 44) - 22
      });
    }

    this._holds = holds;
  }

  getHolds() {
    return this._holds;
  }

  getHoldById(id) {
    return this._holds.find((h) => h.id === id) || null;
  }

  getStartHold() {
    return this._holds[0] || { id: 'fallback-start', index: 0, nx: 0.5, ny: 0.93, type: 'jug', role: 'start', progressPct: 0, scale: 1.1, rotation: 0 };
  }

  /**
   * Maps a normalized hold into canvas pixel coordinates and collision radius.
   */
  toPixelPosition(hold, wallBounds) {
    const climbHeight = wallBounds.baseY - wallBounds.topY;
    const baseRadius = Math.max(10, Math.min(16, wallBounds.width * 0.032));
    return {
      x: wallBounds.x + hold.nx * wallBounds.width,
      y: wallBounds.topY + hold.ny * climbHeight,
      radius: baseRadius * (hold.scale || 1)
    };
  }

  /**
   * Finds the closest hold colliding with a pointer/target coordinate.
   * @param {number} px
   * @param {number} py
   * @param {object} wallBounds
   * @param {number} [padding=14]
   */
  findHoldAtPoint(px, py, wallBounds, padding = 14) {
    let bestHold = null;
    let bestDist = Infinity;

    for (const hold of this._holds) {
      const pos = this.toPixelPosition(hold, wallBounds);
      const dist = Math.hypot(px - pos.x, py - pos.y);
      const hitRadius = pos.radius + padding;
      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        bestHold = hold;
      }
    }

    return bestHold;
  }

  /**
   * Returns all holds within the given reach radius from an anchor point,
   * excluding the specified currentHoldId.
   */
  getReachableHolds(anchorX, anchorY, reachRadius, wallBounds, currentHoldId = null) {
    return this._holds.filter((hold) => {
      if (hold.id === currentHoldId) return false;
      const pos = this.toPixelPosition(hold, wallBounds);
      const dist = Math.hypot(pos.x - anchorX, pos.y - anchorY);
      return dist <= reachRadius + pos.radius * 0.4;
    });
  }

  render(ctx, wallBounds, levelConfig, interaction = {}) {
    if (this._activeLevelId !== levelConfig.id) {
      this.generateForLevel(levelConfig);
    }

    const {
      activeHoldId = null,
      hoveredHoldId = null,
      reachableIds = new Set(),
      rejectedHoldId = null
    } = interaction;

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

    for (const hold of this._holds) {
      const pos = this.toPixelPosition(hold, wallBounds);
      this._drawHold(ctx, pos.x, pos.y, pos.radius, hold, {
        isActive: hold.id === activeHoldId,
        isHovered: hold.id === hoveredHoldId,
        isReachable: reachableIds.has(hold.id),
        isRejected: hold.id === rejectedHoldId
      });
    }
  }

  _drawHold(ctx, x, y, radius, hold, state) {
    const palette = HOLD_PALETTE[hold.type] || HOLD_PALETTE.jug;

    ctx.save();
    ctx.translate(x, y);

    // Reachable / Active / Rejected outer indicator ring
    if (state.isRejected) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.isActive) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.isHovered && state.isReachable) {
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (state.isReachable) {
      ctx.strokeStyle = 'rgba(46, 196, 182, 0.58)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate((hold.rotation * Math.PI) / 180);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 3, radius * 1.1, radius * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hold silhouette by type
    ctx.beginPath();
    if (hold.type === 'crimp') {
      ctx.roundRect(-radius * 1.05, -radius * 0.4, radius * 2.1, radius * 0.8, 4);
    } else if (hold.type === 'pinch') {
      ctx.roundRect(-radius * 0.52, -radius * 1.0, radius * 1.04, radius * 2.0, 5);
    } else if (hold.type === 'sloper') {
      ctx.ellipse(0, 0, radius * 1.24, radius * 0.74, 0, 0, Math.PI * 2);
    } else if (hold.type === 'edge') {
      ctx.roundRect(-radius * 1.05, -radius * 0.58, radius * 2.1, radius * 1.16, 6);
    } else {
      // 'jug'
      ctx.moveTo(-radius, 0);
      ctx.quadraticCurveTo(-radius * 0.85, -radius * 0.88, 0, -radius * 0.82);
      ctx.quadraticCurveTo(radius * 0.95, -radius * 0.78, radius, radius * 0.15);
      ctx.quadraticCurveTo(radius * 0.6, radius * 0.78, -radius * 0.2, radius * 0.68);
      ctx.closePath();
    }

    ctx.fillStyle =
      hold.role === 'finish'
        ? '#2ec4b6'
        : hold.role === 'start'
          ? '#f4a261'
          : palette.fill;
    ctx.fill();

    // Rim highlight + chalk smudge
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.18, -radius * 0.2, radius * 0.42, radius * 0.18, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Center bolt hole detail
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, radius * 0.16), 0, Math.PI * 2);
    ctx.fill();

    // Start / Finish tag
    if (hold.role === 'start' || hold.role === 'finish') {
      ctx.rotate((-hold.rotation * Math.PI) / 180);
      ctx.fillStyle = 'rgba(243, 245, 248, 0.9)';
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      if (hold.role === 'start') {
        ctx.textAlign = 'right';
        ctx.fillText('START', -radius - 9, 3);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText('TOP', 0, radius + 13);
      }
    }

    ctx.restore();
  }
}
