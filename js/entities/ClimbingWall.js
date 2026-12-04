/**
 * Vertical 2D climbing wall entity.
 * Renders the wall surface, geometric climbing panels, elevation markers,
 * top anchor hardware, base crash pad, and provides boundary collision helpers.
 */
export class ClimbingWall {
  constructor() {
    this.panelGrid = this._buildPanelLayout();
  }

  /**
   * Computes responsive climbing wall bounds inside the viewport.
   * Centers a proportioned climbing lane on wide desktops and fills mobile screens.
   * @param {number} canvasWidth
   * @param {number} canvasHeight
   */
  getBounds(canvasWidth, canvasHeight) {
    const isCompact = canvasWidth < 640;
    const padTop = isCompact ? 38 : Math.max(14, canvasHeight * 0.04);
    const padBottom = isCompact ? 10 : Math.max(14, canvasHeight * 0.04);
    const maxWallWidth = Math.min(canvasWidth - 24, 620);
    const wallWidth = isCompact ? canvasWidth - 16 : Math.max(360, maxWallWidth);
    const x = (canvasWidth - wallWidth) / 2;
    const y = padTop;
    const height = Math.max(180, canvasHeight - padTop - padBottom);

    return {
      x,
      y,
      width: wallWidth,
      height,
      topY: y + 34,
      baseY: y + height - 38
    };
  }

  /**
   * Returns the safe inner bounds where the player sprite center can exist
   * without overlapping or leaving the wall perimeter.
   * @param {object} wallBounds
   * @param {number} marginX
   * @param {number} marginTop
   * @param {number} marginBottom
   */
  getPlayableBounds(wallBounds, marginX = 22, marginTop = 28, marginBottom = 20) {
    return {
      minX: wallBounds.x + marginX,
      maxX: wallBounds.x + wallBounds.width - marginX,
      minY: wallBounds.topY + marginTop,
      maxY: wallBounds.baseY - marginBottom
    };
  }

  /**
   * Clamps a sprite position strictly inside the vertical wall boundaries.
   * @param {number} x
   * @param {number} y
   * @param {object} wallBounds
   * @param {number} [marginX=22]
   * @param {number} [marginTop=28]
   * @param {number} [marginBottom=20]
   * @returns {{ x: number, y: number, hitBoundary: boolean }}
   */
  clampPosition(x, y, wallBounds, marginX = 22, marginTop = 28, marginBottom = 20) {
    const playable = this.getPlayableBounds(wallBounds, marginX, marginTop, marginBottom);
    const clampedX = Math.max(playable.minX, Math.min(playable.maxX, x));
    const clampedY = Math.max(playable.minY, Math.min(playable.maxY, y));
    return {
      x: clampedX,
      y: clampedY,
      hitBoundary: clampedX !== x || clampedY !== y
    };
  }

  _buildPanelLayout() {
    return [
      { yStart: 0.0, yEnd: 0.25, splitX: 0.42 },
      { yStart: 0.25, yEnd: 0.5, splitX: 0.62 },
      { yStart: 0.5, yEnd: 0.75, splitX: 0.36 },
      { yStart: 0.75, yEnd: 1.0, splitX: 0.56 }
    ];
  }

  render(ctx, canvasWidth, canvasHeight, levelConfig, options = {}) {
    const { showElevationGuides = true } = options;
    const bounds = this.getBounds(canvasWidth, canvasHeight);
    const { x, y, width, height, topY, baseY } = bounds;

    // Outer ambient backdrop around the wall lane
    ctx.fillStyle = '#0d1218';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    ctx.save();

    // Wall slab background
    const wallGrad = ctx.createLinearGradient(x, y, x + width, y + height);
    wallGrad.addColorStop(0, levelConfig.wallTint);
    wallGrad.addColorStop(0.55, '#19212c');
    wallGrad.addColorStop(1, '#121820');

    this._roundRect(ctx, x, y, width, height, 14);
    ctx.fillStyle = wallGrad;
    ctx.fill();
    ctx.clip();

    // Vertical boundary edge rails
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fillRect(x, y, 8, height);
    ctx.fillRect(x + width - 8, y, 8, height);

    // Geometric panel seams
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1.25;
    for (const panel of this.panelGrid) {
      const py1 = y + panel.yStart * height;
      const py2 = y + panel.yEnd * height;
      const sx = x + panel.splitX * width;

      ctx.beginPath();
      ctx.moveTo(x, py2);
      ctx.lineTo(x + width, py2);
      ctx.moveTo(sx, py1);
      ctx.lineTo(sx, py2);
      ctx.stroke();
    }

    // Subtle T-nut bolt grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    const cols = 7;
    const rows = 10;
    for (let r = 1; r < rows; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        const bx = x + (width / cols) * c;
        const by = y + (height / rows) * r;
        ctx.beginPath();
        ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Elevation guide markers (25%, 50%, 75%)
    if (showElevationGuides) {
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const climbSpan = baseY - topY;
      for (const pct of [0.25, 0.5, 0.75]) {
        const markerY = baseY - climbSpan * pct;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(x + 12, markerY);
        ctx.lineTo(x + width - 12, markerY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(154, 167, 184, 0.55)';
        ctx.fillText(`${Math.round(pct * 100)}%`, x + 12, markerY - 8);
      }
    }

    // Top anchor zone + twin anchor bolts
    ctx.fillStyle = 'rgba(46, 196, 182, 0.08)';
    ctx.fillRect(x, y, width, topY - y + 6);
    ctx.strokeStyle = levelConfig.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, topY);
    ctx.lineTo(x + width - 20, topY);
    ctx.stroke();

    for (const bx of [x + 28, x + width - 28]) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(bx, y + 18, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(243, 245, 248, 0.78)';
    ctx.font = '700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TOP ANCHOR · ${levelConfig.wallAngleDeg}° WALL`, x + width / 2, y + 18);

    // Base crash pad mat
    const matGrad = ctx.createLinearGradient(x, baseY, x, y + height);
    matGrad.addColorStop(0, '#222b36');
    matGrad.addColorStop(1, '#161c24');
    ctx.fillStyle = matGrad;
    ctx.fillRect(x, baseY + 4, width, y + height - baseY);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 4);
    ctx.lineTo(x + width, baseY + 4);
    ctx.stroke();

    ctx.restore();

    // Crisp wall border
    this._roundRect(ctx, x, y, width, height, 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    return bounds;
  }

  _roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }
}
