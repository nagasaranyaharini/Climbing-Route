/**
 * Handles mouse, touch, and keyboard climbing controls.
 * Restricts hold selection to reachable holds, manages selection highlights,
 * and triggers visual feedback for valid and invalid movement attempts.
 */
export class InputController {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} deps
   */
  constructor(canvas, deps) {
    this.canvas = canvas;
    this.deps = deps;

    this.hoveredHoldId = null;
    this.inspectedHoldId = null;
    this.focusedHoldId = null;
    this.rejectedHoldId = null;
    this.tapRipple = {
      active: false,
      x: 0,
      y: 0,
      color: '#2ec4b6',
      age: 0,
      duration: 0.35
    };

    this._rejectTimer = null;
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);

    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('keydown', this._onKeyDown);
  }

  clearSelection() {
    this.hoveredHoldId = null;
    this.inspectedHoldId = null;
    this.focusedHoldId = null;
    this.rejectedHoldId = null;
    this.tapRipple.active = false;
  }

  flashRejectedHold(holdId) {
    this.rejectedHoldId = holdId;
    clearTimeout(this._rejectTimer);
    this._rejectTimer = setTimeout(() => {
      this.rejectedHoldId = null;
    }, 450);
  }

  triggerRipple(x, y, color = '#2ec4b6') {
    this.tapRipple = {
      active: true,
      x,
      y,
      color,
      age: 0,
      duration: 0.35
    };
  }

  update(dt) {
    if (!this.tapRipple.active) return;
    this.tapRipple.age += dt;
    if (this.tapRipple.age >= this.tapRipple.duration) {
      this.tapRipple.active = false;
    }
  }

  _getPointerCoords(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  _getHitPadding(event) {
    return event.pointerType === 'touch' ? 24 : 14;
  }

  _handlePointerMove(event) {
    const { isActive } = this.deps;
    if (!isActive()) return;

    const { x, y } = this._getPointerCoords(event);
    const { holdSystem, getWallBounds, canSelectHold } = this.deps;
    const wallBounds = getWallBounds();
    const hit = holdSystem.findHoldAtPoint(x, y, wallBounds, this._getHitPadding(event));

    if (!hit) {
      this.hoveredHoldId = null;
      this.inspectedHoldId = null;
      this.canvas.style.cursor = 'default';
      return;
    }

    this.inspectedHoldId = hit.id;
    const check = canSelectHold(hit, wallBounds);
    // Only highlight reachable holds as selectable
    this.hoveredHoldId = check.reachable ? hit.id : null;
    this.canvas.style.cursor = check.allowed ? 'pointer' : 'not-allowed';
  }

  _handlePointerLeave() {
    this.hoveredHoldId = null;
    this.inspectedHoldId = null;
    this.canvas.style.cursor = 'default';
  }

  _handlePointerDown(event) {
    const { isActive, holdSystem, getWallBounds, onSelectHold, onInvalidInput } = this.deps;
    if (!isActive()) return;

    if (event.pointerType === 'touch') {
      event.preventDefault();
    }

    const { x, y } = this._getPointerCoords(event);
    const wallBounds = getWallBounds();
    const hit = holdSystem.findHoldAtPoint(x, y, wallBounds, this._getHitPadding(event));

    if (!hit) {
      this.focusedHoldId = null;
      this.inspectedHoldId = null;
      this.triggerRipple(x, y, 'rgba(154, 167, 184, 0.55)');
      return;
    }

    this.inspectedHoldId = hit.id;
    const pos = holdSystem.toPixelPosition(hit, wallBounds);
    const result = onSelectHold(hit, wallBounds);
    if (result.accepted) {
      this.focusedHoldId = null;
      this.triggerRipple(pos.x, pos.y, '#2ec4b6');
    } else {
      this.triggerRipple(pos.x, pos.y, '#ef4444');
      if (result.reason === 'out-of-reach' || result.reason === 'insufficient-stamina') {
        this.flashRejectedHold(hit.id);
      }
      if (onInvalidInput) {
        onInvalidInput(result, hit);
      }
    }
  }

  _handleKeyDown(event) {
    const { isActive, getReachableHolds, onSelectHold, onInvalidInput, getWallBounds, holdSystem } = this.deps;
    if (!isActive()) return;

    // Tab cycles selection highlight strictly among reachable holds
    if (event.key === 'Tab') {
      const wallBounds = getWallBounds();
      const reachable = getReachableHolds(wallBounds);
      if (reachable.length === 0) return;

      event.preventDefault();
      const idx = reachable.findIndex((h) => h.id === this.focusedHoldId);
      const step = event.shiftKey ? -1 : 1;
      const nextIdx = idx === -1 ? 0 : (idx + step + reachable.length) % reachable.length;
      this.focusedHoldId = reachable[nextIdx].id;
      return;
    }

    // Enter or Space confirms climb to currently highlighted reachable hold
    if (event.key === 'Enter' || event.key === ' ') {
      if (!this.focusedHoldId) return;
      event.preventDefault();
      const wallBounds = getWallBounds();
      const target = holdSystem.getHoldById(this.focusedHoldId);
      if (!target) return;
      const pos = holdSystem.toPixelPosition(target, wallBounds);
      const result = onSelectHold(target, wallBounds);
      if (result.accepted) {
        this.focusedHoldId = null;
        this.triggerRipple(pos.x, pos.y, '#2ec4b6');
      } else {
        this.triggerRipple(pos.x, pos.y, '#ef4444');
        if (onInvalidInput) onInvalidInput(result, target);
      }
      return;
    }

    const dirMap = {
      ArrowUp: { dx: 0, dy: -1 },
      w: { dx: 0, dy: -1 },
      W: { dx: 0, dy: -1 },
      ArrowDown: { dx: 0, dy: 1 },
      s: { dx: 0, dy: 1 },
      S: { dx: 0, dy: 1 },
      ArrowLeft: { dx: -1, dy: 0 },
      a: { dx: -1, dy: 0 },
      A: { dx: -1, dy: 0 },
      ArrowRight: { dx: 1, dy: 0 },
      d: { dx: 1, dy: 0 },
      D: { dx: 1, dy: 0 }
    };

    const dir = dirMap[event.key];
    if (!dir) return;
    event.preventDefault();

    const wallBounds = getWallBounds();
    const candidate = this.deps.findBestHoldInDirection(dir, wallBounds);
    if (!candidate) {
      if (onInvalidInput) {
        onInvalidInput({ accepted: false, reason: 'no-hold-in-direction' }, null);
      }
      return;
    }

    const pos = holdSystem.toPixelPosition(candidate, wallBounds);
    const result = onSelectHold(candidate, wallBounds);
    if (result.accepted) {
      this.focusedHoldId = null;
      this.triggerRipple(pos.x, pos.y, '#2ec4b6');
    } else {
      this.triggerRipple(pos.x, pos.y, '#ef4444');
      this.flashRejectedHold(candidate.id);
      if (onInvalidInput) onInvalidInput(result, candidate);
    }
  }

  destroy() {
    clearTimeout(this._rejectTimer);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('keydown', this._onKeyDown);
  }
}
