import { getLevelConfig, TOTAL_LEVELS } from '../config/levels.js';

const STORAGE_KEY = 'climbing-route-state-v1';

const DEFAULT_SETTINGS = Object.freeze({
  soundEnabled: true,
  showReachRing: true,
  showElevationGuides: true,
  reducedMotion: false
});

/**
 * Centralized state store for Climbing Route.
 * Manages active screen, level unlocks, user settings, stamina, reach, score, and route progress.
 */
export class GameState {
  constructor() {
    this._listeners = new Set();
    const saved = this._loadPersisted();

    this._state = {
      screen: 'menu', // 'menu' | 'levels' | 'settings' | 'how-to-play' | 'game'
      level: 1,
      totalLevels: TOTAL_LEVELS,
      unlockedLevel: saved.unlockedLevel,
      bestScore: saved.bestScore,
      settings: { ...DEFAULT_SETTINGS, ...saved.settings },
      stamina: 100,
      maxStamina: 100,
      baseReach: 1.0,
      reach: 1.0,
      progress: 0,
      score: 0,
      status: 'paused', // 'running' | 'paused'
      elapsedTime: 0
    };

    this._applyLevelParameters(this._state.level);
  }

  _loadPersisted() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { unlockedLevel: 1, bestScore: 0, settings: {} };
      }
      const parsed = JSON.parse(raw);
      const unlockedLevel = Math.max(
        1,
        Math.min(TOTAL_LEVELS, Number(parsed.unlockedLevel) || 1)
      );
      const bestScore = Math.max(0, Number(parsed.bestScore) || 0);
      const settings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
      return { unlockedLevel, bestScore, settings };
    } catch {
      return { unlockedLevel: 1, bestScore: 0, settings: {} };
    }
  }

  _persist() {
    try {
      const payload = {
        unlockedLevel: this._state.unlockedLevel,
        bestScore: this._state.bestScore,
        settings: this._state.settings
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors in private/restricted contexts
    }
  }

  /**
   * Returns a shallow immutable snapshot of the current state plus active level config.
   */
  getSnapshot() {
    return {
      ...this._state,
      settings: { ...this._state.settings },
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

  setScreen(screen) {
    const allowed = new Set(['menu', 'levels', 'settings', 'how-to-play', 'game']);
    if (!allowed.has(screen) || this._state.screen === screen) return;
    this._state.screen = screen;
    this._notify();
  }

  isLevelUnlocked(levelNumber) {
    return levelNumber >= 1 && levelNumber <= this._state.unlockedLevel;
  }

  unlockUpTo(levelNumber) {
    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
    if (clamped > this._state.unlockedLevel) {
      this._state.unlockedLevel = clamped;
      this._persist();
      this._notify();
    }
  }

  /**
   * Selects an unlocked level and resets route-specific progress/stamina.
   * @param {number} levelNumber
   * @returns {boolean} whether the level was unlocked and selected
   */
  setLevel(levelNumber) {
    const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.round(levelNumber)));
    if (!this.isLevelUnlocked(clamped)) {
      return false;
    }
    this._applyLevelParameters(clamped);
    this._state.stamina = this._state.maxStamina;
    this._state.progress = 0;
    this._notify();
    return true;
  }

  updateSettings(partial) {
    this._state.settings = {
      ...this._state.settings,
      ...partial
    };
    this._persist();
    this._notify();
  }

  resetProgress() {
    this._state.unlockedLevel = 1;
    this._state.bestScore = 0;
    this._state.score = 0;
    this._state.progress = 0;
    this._state.stamina = this._state.maxStamina;
    this._applyLevelParameters(1);
    this._persist();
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
    if (this._state.score > this._state.bestScore) {
      this._state.bestScore = this._state.score;
      this._persist();
    }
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
