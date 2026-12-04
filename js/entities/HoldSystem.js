import { HOLD_TYPES, getHoldPropertiesForLevel } from '../config/holds.js';

/**
 * Climbing hold system.
 * Generates climbable, visually distinct holds across the 5 hold types
 * (Jug, Crimp, Sloper, Pinch, Rest) configured per level.
 */
export class HoldSystem {
  constructor() {
    this._activeLevelId = null;
    this._holds = [];
  }

  /**
   * Builds deterministic, climbable holds for the given level configuration.
   * @param {object} levelConfig
   */
  generateForLevel(levelConfig) {
    this._activeLevelId = levelConfig.id;
    const count = levelConfig.holdCount;
    const types = levelConfig.allowedHoldTypes;
    const restStep = levelConfig.holdConfig?.restStep ?? (levelConfig.id <= 4 ? 3 : 4);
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
        type = 'rest';
        role = 'start';
      } else if (i === count - 1) {
        type = 'jug';
        role = 'finish';
      } else if (i % restStep === 0 && i < count - 1) {
        type = 'rest';
        role = 'rest';
      }

      const props = getHoldPropertiesForLevel(type, levelConfig);

      holds.push({
        id: `L${levelConfig.id}-H${i + 1}`,
        index: i,
        nx,
        ny,
        type,
        role,
        isRestHold: props.restoresStamina,
        difficulty: props.difficulty,
        progressPct: Math.round(progress * 100),
        scale:
          role === 'start' || role === 'finish' || type === 'rest'
            ? Math.max(1.08, levelConfig.holdScale)
            : levelConfig.holdScale,
        rotation: type === 'rest' ? 0 : ((i * 37 + levelConfig.id * 19) % 44) - 22
      });
    }

    // Enforce minimum separation between holds so hitboxes never overlap
    const minSepNorm = 0.082;
    for (let i = 1; i < holds.length; i += 1) {
      for (let j = 0; j < i; j += 1) {
        const dx = holds[i].nx - holds[j].nx;
        const dy = holds[i].ny - holds[j].ny;
        const dist = Math.hypot(dx, dy);
        if (dist < minSepNorm) {
          const pushX = dx >= 0 ? 0.04 : -0.04;
          holds[i].nx = Math.max(0.15, Math.min(0.85, holds[i].nx + pushX));
        }
      }
    }

    this._holds = holds;
  }

  getHolds() {
    return this._holds;
  }

  getRestHolds() {
    return this._holds.filter((h) => h.type === 'rest');
  }

  getHoldById(id) {
    return this._holds.find((h) => h.id === id) || null;
  }

  getStartHold() {
    return (
      this._holds[0] || {
        id: 'fallback-start',
        index: 0,
        nx: 0.5,
        ny: 0.93,
        type: 'rest',
        role: 'start',
        isRestHold: true,
        difficulty: 'Recovery',
        progressPct: 0,
        scale: 1.1,
        rotation: 0
      }
    );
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
      selectedHoldId = null,
      hoveredHoldId = null,
      focusedHoldId = null,
      reachableIds = new Set(),
      affordableIds = new Set(),
      costByHoldId = new Map(),
      rejectedHoldId = null,
      tapRipple = null,
      animTime = 0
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

    // Active selection / movement trajectory line from current hold to targeted reachable hold
    const targetHighlightId = selectedHoldId || hoveredHoldId || focusedHoldId;
    if (activeHoldId && targetHighlightId && reachableIds.has(targetHighlightId)) {
      const fromHold = this.getHoldById(activeHoldId);
      const toHold = this.getHoldById(targetHighlightId);
      if (fromHold && toHold) {
        const fromPos = this.toPixelPosition(fromHold, wallBounds);
        const toPos = this.toPixelPosition(toHold, wallBounds);
        const canAfford = affordableIds.has(toHold.id);
        ctx.strokeStyle = canAfford ? 'rgba(46, 196, 182, 0.72)' : 'rgba(239, 68, 68, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(fromPos.x, fromPos.y);
        ctx.lineTo(toPos.x, toPos.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();

    for (const hold of this._holds) {
      const pos = this.toPixelPosition(hold, wallBounds);
      const isReachable = reachableIds.has(hold.id);
      const canAfford = affordableIds.has(hold.id);
      this._drawHold(ctx, pos.x, pos.y, pos.radius, hold, {
        isActive: hold.id === activeHoldId,
        isSelected: hold.id === selectedHoldId,
        isHovered: hold.id === hoveredHoldId || hold.id === focusedHoldId,
        isReachable,
        canAfford,
        moveCost: costByHoldId.get(hold.id) ?? null,
        isRejected: hold.id === rejectedHoldId,
        animTime
      });
    }

    // Touch / click ripple feedback
    if (tapRipple && tapRipple.active) {
      const t = tapRipple.age / tapRipple.duration;
      ctx.save();
      ctx.strokeStyle = tapRipple.color;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tapRipple.x, tapRipple.y, 10 + t * 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHold(ctx, x, y, radius, hold, state) {
    const typeSpec = HOLD_TYPES[hold.type] || HOLD_TYPES.jug;
    const palette = typeSpec.colors;
    const isDisabled = !state.isActive && (!state.isReachable || !state.canAfford);

    ctx.save();
    ctx.translate(x, y);

    // Dim unreachable holds visually so reachable holds stand out
    if (!state.isActive && !state.isReachable) {
      ctx.globalAlpha = 0.44;
    } else if (!state.isActive && state.isReachable && !state.canAfford) {
      ctx.globalAlpha = 0.72;
    }

    // Rest hold emerald aura
    if (hold.type === 'rest') {
      const pulse = 0.5 + 0.5 * Math.sin(state.animTime * 3.2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.35 + pulse * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 7 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Reachable / Active / Selected / Insufficient / Rejected ring
    if (state.isRejected) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.isSelected) {
      ctx.strokeStyle = '#f4a261';
      ctx.fillStyle = 'rgba(244, 162, 97, 0.16)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (state.isActive) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (state.isReachable && !state.canAfford) {
      ctx.strokeStyle = 'rgba(244, 162, 97, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (state.isHovered && state.isReachable && state.canAfford) {
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (state.isReachable && state.canAfford) {
      ctx.strokeStyle = 'rgba(46, 196, 182, 0.78)';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.rotate((hold.rotation * Math.PI) / 180);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 3, radius * 1.1, radius * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Distinct shape for each of the 5 hold types
    ctx.beginPath();
    if (hold.type === 'crimp') {
      // Narrow rectangular finger rail
      ctx.roundRect(-radius * 1.12, -radius * 0.36, radius * 2.24, radius * 0.72, 3);
    } else if (hold.type === 'pinch') {
      // Vertical sculpted pinch block
      ctx.roundRect(-radius * 0.48, -radius * 1.05, radius * 0.96, radius * 2.1, 5);
    } else if (hold.type === 'sloper') {
      // Smooth rounded friction dome
      ctx.ellipse(0, 0, radius * 1.24, radius * 0.74, 0, 0, Math.PI * 2);
    } else if (hold.type === 'rest') {
      // Broad flat-topped recovery ledge (pentagon/ledge platform)
      ctx.moveTo(-radius * 1.2, -radius * 0.35);
      ctx.lineTo(radius * 1.2, -radius * 0.35);
      ctx.lineTo(radius * 0.9, radius * 0.72);
      ctx.lineTo(-radius * 0.9, radius * 0.72);
      ctx.closePath();
    } else {
      // 'jug': deep curved bucket
      ctx.moveTo(-radius, 0);
      ctx.quadraticCurveTo(-radius * 0.85, -radius * 0.88, 0, -radius * 0.82);
      ctx.quadraticCurveTo(radius * 0.95, -radius * 0.78, radius, radius * 0.15);
      ctx.quadraticCurveTo(radius * 0.6, radius * 0.78, -radius * 0.2, radius * 0.68);
      ctx.closePath();
    }

    ctx.fillStyle = hold.role === 'start' ? '#f4a261' : palette.fill;
    ctx.fill();

    ctx.strokeStyle = isDisabled ? 'rgba(255, 255, 255, 0.22)' : palette.border;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Texture / highlight detail
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.18, -radius * 0.2, radius * 0.42, radius * 0.16, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Center bolt hole detail
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, radius * 0.16), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Rest "+" badge on Rest holds
    if (hold.type === 'rest') {
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(radius * 0.9, -radius * 0.78, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ecfdf5';
      ctx.font = '800 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', radius * 0.9, -radius * 0.75);
    }

    // Start / Finish / Rest label
    if (hold.role === 'start' || hold.role === 'finish' || hold.role === 'rest') {
      ctx.fillStyle = 'rgba(243, 245, 248, 0.9)';
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textBaseline = 'alphabetic';
      if (hold.role === 'start') {
        ctx.textAlign = 'right';
        ctx.fillText('START', -radius - 10, 3);
      } else if (hold.role === 'finish') {
        ctx.textAlign = 'center';
        ctx.fillText('TOP', 0, radius + 13);
      } else {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText('REST', radius + 9, 3);
      }
    }

    // Cost / Recovery tag when hovering or selecting a hold
    if (state.isHovered && state.isReachable && state.moveCost !== null) {
      const label = hold.type === 'rest' ? `-${state.moveCost}%/+` : `-${state.moveCost}%`;
      ctx.fillStyle = state.canAfford ? 'rgba(14, 19, 24, 0.9)' : 'rgba(127, 29, 29, 0.92)';
      ctx.strokeStyle = state.canAfford ? 'rgba(46, 196, 182, 0.65)' : 'rgba(239, 68, 68, 0.8)';
      ctx.lineWidth = 1;
      const w = label.length > 4 ? 44 : 36;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -radius - 23, w, 15, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = state.canAfford ? '#f8fafc' : '#fecaca';
      ctx.font = '700 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -radius - 15.5);
    }

    ctx.restore();
  }
}
