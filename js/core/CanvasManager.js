/**
 * Manages responsive HTML5 Canvas sizing and HiDPI (devicePixelRatio) scaling
 * across desktop and mobile viewports.
 */
export class CanvasManager {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} container
   * @param {(metrics: {width: number, height: number, dpr: number, isCompact: boolean}) => void} [onResize]
   */
  constructor(canvas, container, onResize) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext('2d');
    this.onResize = onResize;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.isCompact = false;

    this._handleResize = this.resize.bind(this);
    this._resizeObserver = null;
  }

  init() {
    this.resize();

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(this._handleResize);
      this._resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this._handleResize, { passive: true });
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.isCompact = width < 640;

    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.onResize) {
      this.onResize(this.getMetrics());
    }
  }

  getMetrics() {
    return {
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      isCompact: this.isCompact
    };
  }

  clear() {
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    window.removeEventListener('resize', this._handleResize);
  }
}
