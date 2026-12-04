import { GameState } from './core/GameState.js';
import { CanvasManager } from './core/CanvasManager.js';
import { GameLoop } from './core/GameLoop.js';
import { ClimbingWall } from './entities/ClimbingWall.js';
import { HoldSystem } from './entities/HoldSystem.js';
import { Player } from './entities/Player.js';
import { HudManager } from './ui/HudManager.js';
import { MenuManager } from './ui/MenuManager.js';

/**
 * Climbing Route — Entry Point (Phase 1 Foundation + Phase 2 Main Menu)
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const stage = document.getElementById('canvas-stage');

  const gameState = new GameState();
  const wall = new ClimbingWall();
  const holdSystem = new HoldSystem();
  const player = new Player();

  holdSystem.generateForLevel(gameState.getSnapshot().levelConfig);

  const canvasManager = new CanvasManager(canvas, stage);
  canvasManager.init();

  const update = (dt) => {
    gameState.advanceTime(dt);
    player.update(dt);
  };

  const render = () => {
    const snapshot = gameState.getSnapshot();
    const { width, height } = canvasManager.getMetrics();
    const ctx = canvasManager.ctx;

    canvasManager.clear();

    const wallBounds = wall.render(ctx, width, height, snapshot.levelConfig, {
      showElevationGuides: snapshot.settings.showElevationGuides
    });
    holdSystem.render(ctx, wallBounds, snapshot.levelConfig);

    const startHold = holdSystem.getStartHold();
    const startHoldPos = holdSystem.toPixelPosition(startHold, wallBounds);
    player.render(ctx, wallBounds, startHoldPos, snapshot);
  };

  const gameLoop = new GameLoop(update, render);

  const hud = new HudManager(gameState, {
    onToggleLoop: () => {
      if (gameLoop.isPaused()) {
        gameLoop.resume();
        gameState.setStatus('running');
      } else {
        gameLoop.pause();
        gameState.setStatus('paused');
      }
    },
    onReset: () => {
      gameState.resetRoute();
      if (gameLoop.isPaused()) {
        gameLoop.resume();
        gameState.setStatus('running');
      }
    },
    onOpenMenu: () => {
      gameState.setScreen('menu');
    },
    onOpenLevels: () => {
      gameState.setScreen('levels');
    }
  });

  const menu = new MenuManager(gameState, {
    onEnterGame: () => {
      requestAnimationFrame(() => {
        canvasManager.resize();
        gameLoop.resume();
        gameState.setStatus('running');
        render();
      });
    },
    onLeaveGame: () => {
      gameLoop.pause();
      gameState.setStatus('paused');
    }
  });

  canvasManager.onResize = () => {
    if (gameState.getSnapshot().screen === 'game' && gameLoop.isPaused()) {
      render();
    }
  };

  // Expose minimal debug handle for automated verification
  window.__CLIMBING_ROUTE__ = {
    getState: () => gameState.getSnapshot(),
    setScreen: (screen) => gameState.setScreen(screen),
    getHoldCount: () => holdSystem.getHolds().length,
    destroy: () => {
      gameLoop.stop();
      canvasManager.destroy();
      hud.destroy();
      menu.destroy();
    }
  };
}

window.addEventListener('DOMContentLoaded', bootstrap);
