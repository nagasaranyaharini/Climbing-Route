import { LEVELS, TOTAL_LEVELS } from '../config/levels.js';

/**
 * Synchronizes GameState snapshots with the DOM HUD and level/loop controls.
 */
export class HudManager {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {{ onToggleLoop: () => void, onReset: () => void }} actions
   */
  constructor(gameState, actions) {
    this.gameState = gameState;
    this.actions = actions;

    this.elLevel = document.getElementById('hud-level');
    this.elGrade = document.getElementById('hud-grade');
    this.elRouteMeta = document.getElementById('hud-route-meta');
    this.elStaminaText = document.getElementById('hud-stamina-text');
    this.elStaminaFill = document.getElementById('hud-stamina-fill');
    this.elStaminaWrap = document.getElementById('hud-stamina-bar-wrap');
    this.elProgressText = document.getElementById('hud-progress-text');
    this.elProgressFill = document.getElementById('hud-progress-fill');
    this.elProgressWrap = document.getElementById('hud-progress-bar-wrap');
    this.elScore = document.getElementById('hud-score');
    this.elReachText = document.getElementById('hud-reach-text');
    this.elLoopDot = document.getElementById('loop-status-dot');
    this.elLoopText = document.getElementById('loop-status-text');

    this.elPips = document.getElementById('level-pips');
    this.btnPrev = document.getElementById('btn-prev-level');
    this.btnNext = document.getElementById('btn-next-level');
    this.btnToggleLoop = document.getElementById('btn-toggle-loop');
    this.btnReset = document.getElementById('btn-reset-route');

    this._pipButtons = [];
    this._buildLevelPips();
    this._bindEvents();
    this._unsubscribe = this.gameState.subscribe((snapshot) => this.render(snapshot));
  }

  _buildLevelPips() {
    this.elPips.innerHTML = '';
    this._pipButtons = LEVELS.map((lvl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-pip';
      btn.textContent = String(lvl.id);
      btn.title = `Level ${lvl.id}: ${lvl.name} (${lvl.grade})`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-label', `Level ${lvl.id} ${lvl.name}`);
      btn.addEventListener('click', () => this.gameState.setLevel(lvl.id));
      this.elPips.appendChild(btn);
      return btn;
    });
  }

  _bindEvents() {
    this.btnPrev.addEventListener('click', () => {
      const { level } = this.gameState.getSnapshot();
      this.gameState.setLevel(level - 1);
    });

    this.btnNext.addEventListener('click', () => {
      const { level } = this.gameState.getSnapshot();
      this.gameState.setLevel(level + 1);
    });

    this.btnToggleLoop.addEventListener('click', () => {
      this.actions.onToggleLoop();
    });

    this.btnReset.addEventListener('click', () => {
      this.actions.onReset();
    });
  }

  render(snapshot) {
    const { level, stamina, maxStamina, progress, score, reach, status, levelConfig } = snapshot;

    this.elLevel.textContent = String(level);
    this.elGrade.textContent = levelConfig.grade;
    this.elRouteMeta.textContent = `${levelConfig.grade} · ${levelConfig.name} · ${levelConfig.wallAngleDeg}°`;

    const staminaPct = Math.round((stamina / maxStamina) * 100);
    this.elStaminaText.textContent = `${staminaPct}%`;
    this.elStaminaFill.style.width = `${staminaPct}%`;
    this.elStaminaWrap.setAttribute('aria-valuenow', String(staminaPct));
    this.elStaminaFill.classList.toggle('meter__fill--warn', staminaPct <= 50 && staminaPct > 25);
    this.elStaminaFill.classList.toggle('meter__fill--critical', staminaPct <= 25);

    const progressPct = Math.round(progress);
    this.elProgressText.textContent = `${progressPct}%`;
    this.elProgressFill.style.width = `${progressPct}%`;
    this.elProgressWrap.setAttribute('aria-valuenow', String(progressPct));

    this.elScore.textContent = String(score).padStart(4, '0');
    this.elReachText.textContent = `${reach.toFixed(2)}x`;

    const isPaused = status === 'paused';
    this.btnToggleLoop.textContent = isPaused ? 'Resume' : 'Pause';
    this.elLoopText.textContent = isPaused ? 'Loop Paused' : 'Foundation Live';
    this.elLoopDot.classList.toggle('phase-badge__dot--paused', isPaused);

    this.btnPrev.disabled = level <= 1;
    this.btnNext.disabled = level >= TOTAL_LEVELS;

    this._pipButtons.forEach((btn, idx) => {
      const isActive = idx + 1 === level;
      btn.classList.toggle('level-pip--active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  destroy() {
    if (this._unsubscribe) {
      this._unsubscribe();
    }
  }
}
