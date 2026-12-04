/**
 * requestAnimationFrame-based main game loop with clamped delta time.
 */
export class GameLoop {
  /**
   * @param {(dt: number) => void} updateFn
   * @param {() => void} renderFn
   */
  constructor(updateFn, renderFn) {
    this._update = updateFn;
    this._render = renderFn;
    this._rafId = null;
    this._lastTimestamp = 0;
    this._running = false;
    this._paused = false;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._paused = false;
    this._lastTimestamp = performance.now();
    this._rafId = requestAnimationFrame(this._tick);
  }

  pause() {
    this._paused = true;
  }

  resume() {
    if (!this._running) {
      this.start();
      return;
    }
    this._paused = false;
    this._lastTimestamp = performance.now();
  }

  stop() {
    this._running = false;
    this._paused = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  isPaused() {
    return this._paused;
  }

  _tick(timestamp) {
    if (!this._running) return;

    const rawDt = (timestamp - this._lastTimestamp) / 1000;
    this._lastTimestamp = timestamp;

    // Clamp dt to protect against tab-switch spikes.
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (!this._paused) {
      this._update(dt);
    }

    this._render();
    this._rafId = requestAnimationFrame(this._tick);
  }
}
