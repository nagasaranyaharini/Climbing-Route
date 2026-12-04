import { LEVELS, TOTAL_LEVELS } from '../config/levels.js';

/**
 * Synchronizes GameState snapshots with the in-game DOM HUD and route controls.
 */
export class HudManager {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {{ onToggleLoop: () => void, onReset: () => void, onOpenMenu: () => void, onOpenLevels: () => void }} actions
   */
  constructor(gameState, actions) {
    this.gameState = gameState;
    this.actions = actions;

    this.elLevel = document.getElementById('hud-level');
    this.elGrade = document.getElementById('hud-grade');
    this.elRouteMeta = document.getElementById('hud-route-meta');
    this.elStaminaCard = document.querySelector('.metric-card--stamina');
    this.elStaminaText = document.getElementById('hud-stamina-text');
    this.elStaminaFill = document.getElementById('hud-stamina-fill');
    this.elStaminaGhost = document.getElementById('hud-stamina-ghost');
    this.elStaminaWrap = document.getElementById('hud-stamina-bar-wrap');
    this.elProgressText = document.getElementById('hud-progress-text');
    this.elProgressFill = document.getElementById('hud-progress-fill');
    this.elProgressWrap = document.getElementById('hud-progress-bar-wrap');
    this.elScore = document.getElementById('hud-score');
    this.elReachPill = document.getElementById('hud-reach-pill');
    this.elReachText = document.getElementById('hud-reach-text');
    this.elLoopDot = document.getElementById('loop-status-dot');
    this.elLoopText = document.getElementById('loop-status-text');
    this.elHoldInfoDot = document.getElementById('hold-info-dot');
    this.elHoldInfoName = document.getElementById('hold-info-name');
    this.elHoldInfoDiff = document.getElementById('hold-info-diff');
    this.elHoldInfoEffect = document.getElementById('hold-info-effect');

    this.elPips = document.getElementById('level-pips');
    this.btnPrev = document.getElementById('btn-prev-level');
    this.btnNext = document.getElementById('btn-next-level');
    this.btnToggleLoop = document.getElementById('btn-toggle-loop');
    this.btnReset = document.getElementById('btn-reset-route');
    this.btnGameMenu = document.getElementById('btn-game-menu');
    this.btnGameLevels = document.getElementById('btn-game-levels');

    this._pipButtons = [];
    this._blockedMessage = null;
    this._blockedTimer = null;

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

    this.btnGameMenu.addEventListener('click', () => {
      this.actions.onOpenMenu();
    });

    this.btnGameLevels.addEventListener('click', () => {
      this.actions.onOpenLevels();
    });
  }

  showControlFeedback(message, isStaminaAlert = false) {
    this._blockedMessage = message;
    if (isStaminaAlert) {
      this.elStaminaCard.classList.remove('metric-card--stamina-blocked');
      void this.elStaminaCard.offsetWidth;
      this.elStaminaCard.classList.add('metric-card--stamina-blocked');
    }

    clearTimeout(this._blockedTimer);
    this._blockedTimer = setTimeout(() => {
      this._blockedMessage = null;
      this.elStaminaCard.classList.remove('metric-card--stamina-blocked');
      this.render(this.gameState.getSnapshot());
    }, 1400);

    this.render(this.gameState.getSnapshot());
  }

  showInsufficientStamina(requiredCost) {
    this.showControlFeedback(`Insufficient Stamina (Need ${requiredCost}%)`, true);
  }

  renderHoldInfo(info) {
    if (!info || !this.elHoldInfoName) return;
    this.elHoldInfoDot.style.background = info.color;
    this.elHoldInfoName.textContent = info.name;
    this.elHoldInfoDiff.textContent = info.difficulty;
    this.elHoldInfoEffect.textContent = info.effectText;
  }

  render(snapshot) {
    const {
      level,
      unlockedLevel,
      stamina,
      maxStamina,
      isResting,
      isFatigued,
      progress,
      score,
      reach,
      status,
      levelConfig
    } = snapshot;

    this.elLevel.textContent = String(level);
    this.elGrade.textContent = levelConfig.grade;
    this.elRouteMeta.textContent = `${levelConfig.grade} · ${levelConfig.name} · ${levelConfig.wallAngleDeg}°`;

    const staminaPct = Math.round((stamina / maxStamina) * 100);
    this.elStaminaText.textContent = `${staminaPct}%`;
    this.elStaminaFill.style.width = `${staminaPct}%`;
    if (this.elStaminaGhost) {
      this.elStaminaGhost.style.width = `${staminaPct}%`;
    }
    this.elStaminaWrap.setAttribute('aria-valuenow', String(staminaPct));
    this.elStaminaFill.classList.toggle('meter__fill--warn', staminaPct <= 50 && staminaPct > 25);
    this.elStaminaFill.classList.toggle('meter__fill--critical', staminaPct <= 25);

    const activelyResting = isResting && stamina < maxStamina;
    this.elStaminaCard.classList.toggle('metric-card--resting', activelyResting);

    const progressPct = Math.round(progress);
    this.elProgressText.textContent = `${progressPct}%`;
    this.elProgressFill.style.width = `${progressPct}%`;
    this.elProgressWrap.setAttribute('aria-valuenow', String(progressPct));

    this.elScore.textContent = String(score).padStart(4, '0');
    this.elReachText.textContent = isFatigued ? `${reach.toFixed(2)}x (Low)` : `${reach.toFixed(2)}x`;
    if (this.elReachPill) {
      this.elReachPill.classList.toggle('reach-pill--fatigued', Boolean(isFatigued));
    }

    const isPaused = status === 'paused';
    this.btnToggleLoop.textContent = isPaused ? 'Resume' : 'Pause';
    if (this._blockedMessage) {
      this.elLoopText.textContent = this._blockedMessage;
    } else if (isPaused) {
      this.elLoopText.textContent = 'Loop Paused';
    } else if (activelyResting) {
      this.elLoopText.textContent = 'Rest Hold · Recovering';
    } else {
      this.elLoopText.textContent = isResting ? 'Rest Hold' : 'Climbing';
    }
    this.elLoopDot.classList.toggle('phase-badge__dot--paused', isPaused);

    this.btnPrev.disabled = level <= 1;
    this.btnNext.disabled = level >= Math.min(TOTAL_LEVELS, unlockedLevel);

    this._pipButtons.forEach((btn, idx) => {
      const levelNum = idx + 1;
      const isUnlocked = levelNum <= unlockedLevel;
      const isActive = levelNum === level;
      btn.disabled = !isUnlocked;
      btn.classList.toggle('level-pip--active', isActive);
      btn.classList.toggle('level-pip--locked', !isUnlocked);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  destroy() {
    clearTimeout(this._blockedTimer);
    if (this._unsubscribe) {
      this._unsubscribe();
    }
  }
}
