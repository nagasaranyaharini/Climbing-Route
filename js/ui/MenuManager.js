import { LEVELS, TOTAL_LEVELS } from '../config/levels.js';

/**
 * Manages screen transitions, Main Menu, Level Selection (9 levels),
 * Settings, and How to Play UI interactions.
 */
export class MenuManager {
  /**
   * @param {import('../core/GameState.js').GameState} gameState
   * @param {{ onEnterGame: () => void, onLeaveGame: () => void }} callbacks
   */
  constructor(gameState, callbacks) {
    this.gameState = gameState;
    this.callbacks = callbacks;

    this.screens = {
      menu: document.getElementById('screen-menu'),
      levels: document.getElementById('screen-levels'),
      settings: document.getElementById('screen-settings'),
      'how-to-play': document.getElementById('screen-how-to'),
      game: document.getElementById('screen-game')
    };

    // Main Menu elements
    this.btnPlay = document.getElementById('btn-menu-play');
    this.btnLevels = document.getElementById('btn-menu-levels');
    this.btnSettings = document.getElementById('btn-menu-settings');
    this.btnHowTo = document.getElementById('btn-menu-how-to');
    this.elPlayHint = document.getElementById('menu-play-hint');
    this.elUnlockHint = document.getElementById('menu-unlock-hint');
    this.elActiveGrade = document.getElementById('menu-active-grade');
    this.elUnlockedCount = document.getElementById('menu-unlocked-count');
    this.elBestScore = document.getElementById('menu-best-score');

    // Level Selection elements
    this.btnLevelsBack = document.getElementById('btn-levels-back');
    this.elLevelsGrid = document.getElementById('level-cards-grid');
    this.elLevelsUnlockedPill = document.getElementById('levels-unlocked-pill');
    this.elLevelsFeedback = document.getElementById('levels-feedback');

    // Settings elements
    this.btnSettingsBack = document.getElementById('btn-settings-back');
    this.chkSound = document.getElementById('setting-sound');
    this.chkReachRing = document.getElementById('setting-reach-ring');
    this.chkElevationGuides = document.getElementById('setting-elevation-guides');
    this.chkReducedMotion = document.getElementById('setting-reduced-motion');
    this.btnSettingsReset = document.getElementById('btn-settings-reset');
    this.elSettingsStatus = document.getElementById('settings-status');

    // How to Play elements
    this.btnHowToBack = document.getElementById('btn-how-to-back');
    this.btnHowToPlay = document.getElementById('btn-how-to-play');

    this._lastScreen = null;
    this._levelCards = [];
    this._feedbackTimer = null;

    this._buildLevelCards();
    this._bindEvents();
    this._unsubscribe = this.gameState.subscribe((snapshot) => this.render(snapshot));
  }

  _buildLevelCards() {
    this.elLevelsGrid.innerHTML = '';
    this._levelCards = LEVELS.map((lvl) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card';
      card.setAttribute('role', 'listitem');
      card.dataset.levelId = String(lvl.id);

      card.innerHTML = `
        <div class="level-card__top">
          <span class="level-card__num">Level ${String(lvl.id).padStart(2, '0')}</span>
          <div class="level-card__badges">
            <span class="grade-pill">${lvl.grade}</span>
            <span class="level-card__state" data-role="state"></span>
          </div>
        </div>
        <h3 class="level-card__name">${lvl.name}</h3>
        <p class="level-card__desc">${lvl.description}</p>
        <div class="level-card__meta">
          <span>${lvl.wallAngleDeg}° Wall</span>
          <span>${lvl.holdCount} Holds</span>
        </div>
      `;

      card.addEventListener('click', () => this._handleLevelCardClick(lvl, card));
      this.elLevelsGrid.appendChild(card);
      return card;
    });
  }

  _handleLevelCardClick(lvl, cardEl) {
    if (this.gameState.setLevel(lvl.id)) {
      this.elLevelsFeedback.textContent = '';
      this.gameState.setScreen('game');
      return;
    }

    cardEl.classList.remove('level-card--shake');
    void cardEl.offsetWidth;
    cardEl.classList.add('level-card--shake');
    this.elLevelsFeedback.textContent = `Level ${lvl.id} (${lvl.name}) is locked — complete Level ${lvl.id - 1} to unlock.`;

    clearTimeout(this._feedbackTimer);
    this._feedbackTimer = setTimeout(() => {
      this.elLevelsFeedback.textContent = '';
    }, 3200);
  }

  _bindEvents() {
    this.btnPlay.addEventListener('click', () => {
      this.gameState.setScreen('game');
    });

    this.btnLevels.addEventListener('click', () => {
      this.elLevelsFeedback.textContent = '';
      this.gameState.setScreen('levels');
    });

    this.btnSettings.addEventListener('click', () => {
      this.elSettingsStatus.textContent = '';
      this.gameState.setScreen('settings');
    });

    this.btnHowTo.addEventListener('click', () => {
      this.gameState.setScreen('how-to-play');
    });

    this.btnLevelsBack.addEventListener('click', () => this.gameState.setScreen('menu'));
    this.btnSettingsBack.addEventListener('click', () => this.gameState.setScreen('menu'));
    this.btnHowToBack.addEventListener('click', () => this.gameState.setScreen('menu'));

    this.btnHowToPlay.addEventListener('click', () => {
      this.gameState.setScreen('game');
    });

    this.chkSound.addEventListener('change', () => {
      this.gameState.updateSettings({ soundEnabled: this.chkSound.checked });
      this._showSettingsStatus('Audio preference updated.');
    });

    this.chkReachRing.addEventListener('change', () => {
      this.gameState.updateSettings({ showReachRing: this.chkReachRing.checked });
      this._showSettingsStatus('Reach indicator updated.');
    });

    this.chkElevationGuides.addEventListener('change', () => {
      this.gameState.updateSettings({ showElevationGuides: this.chkElevationGuides.checked });
      this._showSettingsStatus('Elevation guides updated.');
    });

    this.chkReducedMotion.addEventListener('change', () => {
      this.gameState.updateSettings({ reducedMotion: this.chkReducedMotion.checked });
      this._showSettingsStatus('Motion preference updated.');
    });

    this.btnSettingsReset.addEventListener('click', () => {
      this.gameState.resetProgress();
      this._showSettingsStatus('Progress reset to Level 1.');
    });

    this._onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      const { screen } = this.gameState.getSnapshot();
      if (screen === 'levels' || screen === 'settings' || screen === 'how-to-play') {
        this.gameState.setScreen('menu');
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  _showSettingsStatus(message) {
    this.elSettingsStatus.textContent = message;
  }

  _syncScreens(activeScreen) {
    if (this._lastScreen === activeScreen) return;
    const prevScreen = this._lastScreen;
    this._lastScreen = activeScreen;

    for (const [name, el] of Object.entries(this.screens)) {
      if (!el) continue;
      if (name === activeScreen) {
        el.hidden = false;
        el.classList.remove('screen--active');
        requestAnimationFrame(() => {
          el.classList.add('screen--active');
        });
      } else {
        el.classList.remove('screen--active');
        el.hidden = true;
      }
    }

    if (activeScreen === 'game') {
      this.callbacks.onEnterGame();
    } else if (prevScreen === 'game') {
      this.callbacks.onLeaveGame();
    }
  }

  render(snapshot) {
    const { screen, level, unlockedLevel, bestScore, settings, levelConfig } = snapshot;

    this._syncScreens(screen);
    document.body.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));

    // Main Menu dynamic metadata
    this.elPlayHint.textContent = `${levelConfig.grade} · ${levelConfig.name}`;
    this.elUnlockHint.textContent = `${unlockedLevel} / ${TOTAL_LEVELS} Routes Unlocked`;
    this.elActiveGrade.textContent = levelConfig.grade;
    this.elUnlockedCount.textContent = `${unlockedLevel} / ${TOTAL_LEVELS}`;
    this.elBestScore.textContent = String(bestScore).padStart(4, '0');

    // Level Selection cards
    this.elLevelsUnlockedPill.textContent = `${unlockedLevel} / ${TOTAL_LEVELS} Unlocked`;
    this._levelCards.forEach((card, idx) => {
      const levelNum = idx + 1;
      const isUnlocked = levelNum <= unlockedLevel;
      const isSelected = levelNum === level;

      card.classList.toggle('level-card--unlocked', isUnlocked);
      card.classList.toggle('level-card--locked', !isUnlocked);
      card.classList.toggle('level-card--selected', isSelected && isUnlocked);
      card.setAttribute('aria-disabled', String(!isUnlocked));

      const stateEl = card.querySelector('[data-role="state"]');
      if (stateEl) {
        stateEl.className = `level-card__state ${
          isUnlocked ? 'level-card__state--open' : 'level-card__state--locked'
        }`;
        stateEl.textContent = isUnlocked ? 'Unlocked' : 'Locked';
      }
    });

    // Settings checkboxes
    this.chkSound.checked = Boolean(settings.soundEnabled);
    this.chkReachRing.checked = Boolean(settings.showReachRing);
    this.chkElevationGuides.checked = Boolean(settings.showElevationGuides);
    this.chkReducedMotion.checked = Boolean(settings.reducedMotion);
  }

  destroy() {
    if (this._unsubscribe) this._unsubscribe();
    window.removeEventListener('keydown', this._onKeyDown);
    clearTimeout(this._feedbackTimer);
  }
}
