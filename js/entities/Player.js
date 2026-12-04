/**
 * Articulated 2D climber character.
 * Manages hold-to-hold movement, smooth climbing interpolation,
 * sprite collision detection, and wall boundary clamping.
 */
export class Player {
  constructor() {
    this.animTime = 0;
    this.currentHoldId = null;
    this.nx = 0.5;
    this.ny = 0.93;
    this.facing = 1;
    this._onArrive = null;

    this._move = {
      active: false,
      fromNx: 0.5,
      fromNy: 0.93,
      toNx: 0.5,
      toNy: 0.93,
      targetHold: null,
      progress: 0,
      duration: 0.34
    };

    this._chalkPuff = {
      active: false,
      nx: 0.5,
      ny: 0.93,
      alpha: 0
    };

    this._staminaCue = {
      active: false,
      text: '',
      color: '#f4a261',
      nx: 0.5,
      ny: 0.93,
      age: 0,
      duration: 0.75
    };
  }

  isMoving() {
    return this._move.active;
  }

  getTargetHoldId() {
    return this._move.active && this._move.targetHold ? this._move.targetHold.id : null;
  }

  triggerStaminaCue(text, color = '#f4a261') {
    this._staminaCue = {
      active: true,
      text,
      color,
      nx: this.nx,
      ny: this.ny,
      age: 0,
      duration: 0.75
    };
  }

  setOnArrive(callback) {
    this._onArrive = callback;
  }

  /**
   * Places the climber immediately onto the specified hold (e.g., START or reset).
   */
  snapToHold(hold) {
    if (!hold) return;
    this.currentHoldId = hold.id;
    this.nx = hold.nx;
    this.ny = hold.ny;
    this._move.active = false;
    this._move.targetHold = null;
    this._move.progress = 0;
    this._chalkPuff.active = false;
  }

  getReachRadius(wallBounds, reachMultiplier = 1) {
    const baseReachPx = Math.min(wallBounds.width, wallBounds.height) * 0.26;
    return baseReachPx * reachMultiplier;
  }

  /**
   * Computes pixel coordinates of the climber torso center inside wall bounds,
   * clamped strictly within wall boundaries.
   */
  getPixelPosition(wall, wallBounds) {
    const climbHeight = wallBounds.baseY - wallBounds.topY;
    const rawX = wallBounds.x + this.nx * wallBounds.width;
    // Offset torso slightly below the hand hold while staying above the crash mat
    const scale = this._getScale(wallBounds);
    const rawY = wallBounds.topY + this.ny * climbHeight + 16 * scale;
    const clamped = wall.clampPosition(
      rawX,
      rawY,
      wallBounds,
      22 * scale,
      26 * scale,
      18 * scale
    );
    return { x: clamped.x, y: clamped.y, scale, hitBoundary: clamped.hitBoundary };
  }

  /**
   * Returns the climber's sprite bounding collider in pixel coordinates.
   */
  getCollider(wall, wallBounds) {
    const pos = this.getPixelPosition(wall, wallBounds);
    return {
      x: pos.x,
      y: pos.y - 6 * pos.scale,
      radius: 20 * pos.scale,
      handReachOffsetY: -18 * pos.scale
    };
  }

  /**
   * Checks sprite collision between the climber's body/hand collider and a hold.
   */
  collidesWithHold(hold, holdSystem, wall, wallBounds) {
    if (!hold) return false;
    const collider = this.getCollider(wall, wallBounds);
    const holdPos = holdSystem.toPixelPosition(hold, wallBounds);
    const dist = Math.hypot(holdPos.x - collider.x, holdPos.y - collider.y);
    return dist <= collider.radius + holdPos.radius;
  }

  /**
   * Checks whether a target hold is within the climber's current reach radius.
   */
  isHoldReachable(targetHold, holdSystem, wallBounds, reachMultiplier) {
    if (!targetHold || targetHold.id === this.currentHoldId) return false;
    const currentHold = holdSystem.getHoldById(this.currentHoldId) || holdSystem.getStartHold();
    const anchorPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const targetPos = holdSystem.toPixelPosition(targetHold, wallBounds);
    const reachRadius = this.getReachRadius(wallBounds, reachMultiplier);
    const dist = Math.hypot(targetPos.x - anchorPos.x, targetPos.y - anchorPos.y);
    return dist <= reachRadius + targetPos.radius * 0.4;
  }

  /**
   * Initiates smooth movement toward a reachable hold after validating bounds and state.
   */
  moveToHold(targetHold, holdSystem, wallBounds, reachMultiplier, wall = null) {
    if (!targetHold || this._move.active) {
      return { accepted: false, reason: 'busy' };
    }
    if (targetHold.id === this.currentHoldId) {
      return { accepted: false, reason: 'same-hold' };
    }
    if (!this.isHoldReachable(targetHold, holdSystem, wallBounds, reachMultiplier)) {
      return { accepted: false, reason: 'out-of-reach' };
    }

    // Ensure target coordinates resolve inside playable wall boundaries
    let safeNx = Math.max(0.08, Math.min(0.92, targetHold.nx));
    let safeNy = Math.max(0.04, Math.min(0.96, targetHold.ny));
    if (wall && wallBounds) {
      const targetPos = holdSystem.toPixelPosition(targetHold, wallBounds);
      const scale = this._getScale(wallBounds);
      const clamped = wall.clampPosition(
        targetPos.x,
        targetPos.y + 16 * scale,
        wallBounds,
        22 * scale,
        26 * scale,
        18 * scale
      );
      if (clamped.hitBoundary) {
        safeNx = (clamped.x - wallBounds.x) / wallBounds.width;
      }
    }

    const dx = safeNx - this.nx;
    if (Math.abs(dx) > 0.005) {
      this.facing = dx >= 0 ? 1 : -1;
    }

    this._chalkPuff = {
      active: true,
      nx: this.nx,
      ny: this.ny,
      alpha: 0.75
    };

    this._move = {
      active: true,
      fromNx: this.nx,
      fromNy: this.ny,
      toNx: safeNx,
      toNy: safeNy,
      targetHold,
      progress: 0,
      duration: 0.34
    };

    return { accepted: true };
  }

  update(dt, wall, wallBounds, holdSystem) {
    this.animTime += dt;

    if (this._chalkPuff.active) {
      this._chalkPuff.alpha = Math.max(0, this._chalkPuff.alpha - dt * 1.9);
      if (this._chalkPuff.alpha <= 0) {
        this._chalkPuff.active = false;
      }
    }

    if (this._staminaCue.active) {
      this._staminaCue.age += dt;
      if (this._staminaCue.age >= this._staminaCue.duration) {
        this._staminaCue.active = false;
      }
    }

    if (!this._move.active) return;

    this._move.progress = Math.min(1, this._move.progress + dt / this._move.duration);
    const t = this._easeInOutCubic(this._move.progress);

    this.nx = this._move.fromNx + (this._move.toNx - this._move.fromNx) * t;
    this.ny = this._move.fromNy + (this._move.toNy - this._move.fromNy) * t;

    // Enforce wall boundaries in normalized space as well
    if (wall && wallBounds) {
      const climbHeight = wallBounds.baseY - wallBounds.topY;
      const scale = this._getScale(wallBounds);
      const px = wallBounds.x + this.nx * wallBounds.width;
      const py = wallBounds.topY + this.ny * climbHeight + 16 * scale;
      const clamped = wall.clampPosition(px, py, wallBounds, 22 * scale, 26 * scale, 18 * scale);
      if (clamped.hitBoundary) {
        this.nx = (clamped.x - wallBounds.x) / wallBounds.width;
      }
    }

    // Complete climb on arrival / hold sprite collision
    const arrivedByTime = this._move.progress >= 1;
    const arrivedByCollision =
      this._move.progress >= 0.88 &&
      wall &&
      wallBounds &&
      holdSystem &&
      this.collidesWithHold(this._move.targetHold, holdSystem, wall, wallBounds);

    if (arrivedByTime || arrivedByCollision) {
      const target = this._move.targetHold;
      this.nx = target.nx;
      this.ny = target.ny;
      this.currentHoldId = target.id;
      this._move.active = false;
      this._move.targetHold = null;

      if (this._onArrive) {
        this._onArrive(target);
      }
    }
  }

  render(ctx, wall, wallBounds, holdSystem, snapshot) {
    const pos = this.getPixelPosition(wall, wallBounds);
    const { x: centerX, y: baseCenterY, scale } = pos;

    const currentHold = holdSystem.getHoldById(this.currentHoldId) || holdSystem.getStartHold();
    const anchorHoldPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const reachRadius = this.getReachRadius(wallBounds, snapshot.reach);

    const idleBreath = this._move.active ? 0 : Math.sin(this.animTime * 2.4) * 1.8;
    const idleSway = this._move.active ? 0 : Math.cos(this.animTime * 1.5) * 1.1;
    const climbArc = this._move.active ? Math.sin(this._move.progress * Math.PI) * 5 * scale : 0;

    const cx = centerX + idleSway;
    const cy = baseCenterY + idleBreath - climbArc;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(wallBounds.x, wallBounds.y, wallBounds.width, wallBounds.height, 14);
    ctx.clip();

    // Chalk puff on departure hold
    if (this._chalkPuff.active) {
      const puffPos = holdSystem.toPixelPosition({ nx: this._chalkPuff.nx, ny: this._chalkPuff.ny }, wallBounds);
      ctx.fillStyle = `rgba(248, 250, 252, ${this._chalkPuff.alpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(puffPos.x, puffPos.y, (1 - this._chalkPuff.alpha) * 20 * scale + 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reach radius ring centered on active hold anchor
    if (snapshot.settings?.showReachRing !== false) {
      ctx.strokeStyle = snapshot.isFatigued
        ? 'rgba(244, 162, 97, 0.45)'
        : 'rgba(46, 196, 182, 0.34)';
      ctx.fillStyle = snapshot.isFatigued
        ? 'rgba(244, 162, 97, 0.05)'
        : 'rgba(46, 196, 182, 0.05)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(anchorHoldPos.x, anchorHoldPos.y, reachRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Soft recovery aura when regenerating stamina on a rest hold
    if (snapshot.isResting && snapshot.stamina < snapshot.maxStamina && !this._move.active) {
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 4.2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.22 + pulse * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - 4 * scale, 22 * scale + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Articulated 2D climber sprite
    const moveT = this._move.active ? this._move.progress : 0;
    const stride = this._move.active ? Math.sin(moveT * Math.PI) : 0;

    const targetHandPos =
      this._move.active && this._move.targetHold
        ? holdSystem.toPixelPosition(this._move.targetHold, wallBounds)
        : anchorHoldPos;

    // Left & right hand targets
    const leftHandX =
      this._move.active && this.facing < 0
        ? targetHandPos.x - 4 * scale
        : anchorHoldPos.x - 7 * scale;
    const leftHandY =
      this._move.active && this.facing < 0
        ? targetHandPos.y
        : anchorHoldPos.y - stride * 4 * scale;

    const rightHandX =
      this._move.active && this.facing >= 0
        ? targetHandPos.x + 4 * scale
        : anchorHoldPos.x + 7 * scale;
    const rightHandY =
      this._move.active && this.facing >= 0
        ? targetHandPos.y
        : anchorHoldPos.y - stride * 4 * scale;

    // Sprite drop shadow on wall
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx + 3 * scale, cy + 4 * scale, 12 * scale, 22 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arms (two-segment sleeves + forearm)
    this._drawLimb(ctx, cx - 7 * scale, cy - 12 * scale, cx - 16 * scale, cy - 22 * scale, leftHandX, leftHandY, 4.2 * scale, '#e2e8f0');
    this._drawLimb(ctx, cx + 7 * scale, cy - 12 * scale, cx + 16 * scale, cy - 22 * scale, rightHandX, rightHandY, 4.2 * scale, '#e2e8f0');

    // Hands
    ctx.fillStyle = '#fde68a';
    for (const [hx, hy] of [[leftHandX, leftHandY], [rightHandX, rightHandY]]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 3.1 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Legs (climbing pants + bent knees + shoes)
    const leftKneeLift = this._move.active && this.facing < 0 ? stride * 9 * scale : stride * 3 * scale;
    const rightKneeLift = this._move.active && this.facing >= 0 ? stride * 9 * scale : stride * 3 * scale;

    this._drawLimb(
      ctx,
      cx - 5 * scale,
      cy + 8 * scale,
      cx - 14 * scale,
      cy + 19 * scale - leftKneeLift,
      cx - 9 * scale,
      cy + 31 * scale - leftKneeLift * 0.7,
      4.6 * scale,
      '#475569'
    );
    this._drawLimb(
      ctx,
      cx + 5 * scale,
      cy + 8 * scale,
      cx + 14 * scale,
      cy + 19 * scale - rightKneeLift,
      cx + 9 * scale,
      cy + 31 * scale - rightKneeLift * 0.7,
      4.6 * scale,
      '#475569'
    );

    // Climbing shoes
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 1.2 * scale;
    for (const [sx, sy] of [
      [cx - 9 * scale, cy + 31 * scale - leftKneeLift * 0.7],
      [cx + 9 * scale, cy + 31 * scale - rightKneeLift * 0.7]
    ]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1.5 * scale, 4.2 * scale, 2.4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Torso jersey
    ctx.fillStyle = '#e86f52';
    ctx.beginPath();
    ctx.roundRect(cx - 9 * scale, cy - 16 * scale, 18 * scale, 25 * scale, 7 * scale);
    ctx.fill();

    // Jersey highlight stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.roundRect(cx - 6 * scale, cy - 13 * scale, 5 * scale, 18 * scale, 3 * scale);
    ctx.fill();

    // Harness & carabiner loop
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - 9.5 * scale, cy + 3 * scale, 19 * scale, 5 * scale);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4 * scale;
    ctx.beginPath();
    ctx.arc(cx - 6 * scale, cy + 7.5 * scale, 2.4 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Chalk bag at waist
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(cx + 6.5 * scale, cy + 2 * scale, 6 * scale, 7.5 * scale, 2.5 * scale);
    ctx.fill();

    // Head & climbing helmet
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(cx, cy - 24 * scale, 6.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy - 25.5 * scale, 7.4 * scale, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Helmet accent stripe
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(cx - 6 * scale, cy - 25.5 * scale);
    ctx.lineTo(cx + 6 * scale, cy - 25.5 * scale);
    ctx.stroke();

    // Floating stamina feedback cue (e.g. "-9%" or "Low Stamina")
    if (this._staminaCue.active) {
      const cueRatio = this._staminaCue.age / this._staminaCue.duration;
      const cueAlpha = Math.max(0, 1 - cueRatio);
      const cuePos = holdSystem.toPixelPosition(
        { nx: this._staminaCue.nx, ny: this._staminaCue.ny },
        wallBounds
      );
      ctx.globalAlpha = cueAlpha;
      ctx.font = `700 ${Math.round(11 * scale)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = this._staminaCue.color;
      ctx.fillText(this._staminaCue.text, cuePos.x, cuePos.y - 26 * scale - cueRatio * 20 * scale);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  _drawLimb(ctx, x0, y0, x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  _getScale(wallBounds) {
    return Math.max(0.76, Math.min(1.15, wallBounds.width / 460));
  }

  _easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}
