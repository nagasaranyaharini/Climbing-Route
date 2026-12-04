import { getLevelConfig, TOTAL_LEVELS } from '../config/levels.js';

/**
 * Centralized state store for Climbing Route.
 * Manages stamina, reach, score, route progress, level selection, and loop status.
 */
export class GameState {
  constructor() {
    this._listeners = new Set();
    this._state = {
      level: 1,
      totalLevels: TOTAL_LEVELS,
      stamina: 100,
      maxStamina: 100,
      baseReach: 1.0,
      reach: 1.0,
      progress: 0,
      score: 0,
      status: 'running', // 'ready' | 'running' | 'paused'
      elapsedTime: 0
    };

    this._applyLevelParameters(1);
  }

  /**
   * Returns a shallow immutable snapshot of the current state plus active level config.
   */
  getSnapshot() {
    return {
      ...this._state,
      levelConfig: getLevelConfig(this._state.level)
    };
  }

  /**
   * Subscribes a listener to state changes. Immediately invokes with current snapshot.
   * @param {(snapshot: object) => void} listener
   * @returns {() => void} unsubscribe callback
   */
  subscribe(listener) {
    this._listeners.add(listener);
    listener(this.getSnapshot());
    return () => this._listeners.delete(listener);
  }

  _notify() {
    const snapshot = this.getSnapshot();
    for (const listener of this._listeners) {
      listener(snapshot);
    }
  }

  _applyLevelParameters(levelNumber) {
    const config = getLevelConfig(levelNumber);
    this._state.level = config.id;
    this._state.reach = Number((this._state.baseReach * config.reachMultiplier).toFixed(2));
  }

  /**
   * Switches to one of the 9 planned levels and resets route-specific progress/stamina.
   * @param {number} levelNumber
   */
  setLevel(levelNumber) {
    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
    this._applyLevelParameters(clamped);
    this._state.stamina = this._state.maxStamina;
    this._state.progress = 0;
    this._notify();
  }

  setStamina(value) {
    const clamped = Math.max(0, Math.min(this._state.maxStamina, value));
    if (clamped !== this._state.stamina) {
      this._state.stamina = clamped;
      this._notify();
    }
  }

  setReach(multiplier) {
    const next = Math.max(0.5, Math.min(2.0, Number(multiplier.toFixed(2))));
    if (next !== this._state.reach) {
      this._state.reach = next;
      this._notify();
    }
  }

  setProgress(percent) {
    const clamped = Math.max(0, Math.min(100, percent));
    if (clamped !== this._state.progress) {
      this._state.progress = clamped;
      this._notify();
    }
  }

  addScore(points) {
    if (!Number.isFinite(points) || points === 0) return;
    this._state.score = Math.max(0, Math.round(this._state.score + points));
    this._notify();
  }

  setStatus(status) {
    if (status !== this._state.status) {
      this._state.status = status;
      this._notify();
    }
  }

  advanceTime(dt) {
    this._state.elapsedTime += dt;
  }

  resetRoute() {
    this._state.stamina = this._state.maxStamina;
    this._state.progress = 0;
    this._state.score = 0;
    this._applyLevelParameters(this._state.level);
    this._notify();
  }
}
