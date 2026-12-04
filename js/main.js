import { GameState } from './core/GameState.js';
import { CanvasManager } from './core/CanvasManager.js';
import { GameLoop } from './core/GameLoop.js';
import { ClimbingWall } from './entities/ClimbingWall.js';
import { HoldSystem } from './entities/HoldSystem.js';
import { Player } from './entities/Player.js';
import { HudManager } from './ui/HudManager.js';
import { MenuManager } from './ui/MenuManager.js';

/**
 * Climbing Route — Entry Point (Phase 3: Climbing Wall & Player System)
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const stage = document.getElementById('canvas-stage');

  const gameState = new GameState();
  const wall = new ClimbingWall();
  const holdSystem = new HoldSystem();
  const player = new Player();

  let activeLevelId = gameState.getSnapshot().level;
  holdSystem.generateForLevel(gameState.getSnapshot().levelConfig);
  player.snapToHold(holdSystem.getStartHold());

  const interaction = {
    hoveredHoldId: null,
    rejectedHoldId: null,
    rejectTimer: null
  };

  player.setOnArrive((hold) => {
    gameState.setProgress(hold.progressPct);
  });

  const canvasManager = new CanvasManager(canvas, stage);
  canvasManager.init();

  const getWallBounds = () => {
    const { width, height } = canvasManager.getMetrics();
    return wall.getBounds(width, height);
  };

  const syncPlayerToLevel = (levelConfig) => {
    activeLevelId = levelConfig.id;
    holdSystem.generateForLevel(levelConfig);
    player.snapToHold(holdSystem.getStartHold());
    interaction.hoveredHoldId = null;
    interaction.rejectedHoldId = null;
  };

  gameState.subscribe((snapshot) => {
    if (snapshot.levelConfig.id !== activeLevelId) {
      syncPlayerToLevel(snapshot.levelConfig);
    }
  });

  const flashRejectedHold = (holdId) => {
    interaction.rejectedHoldId = holdId;
    clearTimeout(interaction.rejectTimer);
    interaction.rejectTimer = setTimeout(() => {
      interaction.rejectedHoldId = null;
    }, 420);
  };

  const getPointerCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  };

  const handlePointerMove = (event) => {
    const snapshot = gameState.getSnapshot();
    if (snapshot.screen !== 'game') return;

    const { x, y } = getPointerCoords(event);
    const wallBounds = getWallBounds();
    const hit = holdSystem.findHoldAtPoint(x, y, wallBounds);

    interaction.hoveredHoldId = hit ? hit.id : null;
    if (!hit) {
      canvas.style.cursor = 'default';
      return;
    }

    const reachable = player.isHoldReachable(hit, holdSystem, wallBounds, snapshot.reach);
    canvas.style.cursor = reachable ? 'pointer' : 'not-allowed';
  };

  const handlePointerDown = (event) => {
    const snapshot = gameState.getSnapshot();
    if (snapshot.screen !== 'game' || gameLoop.isPaused()) return;

    const { x, y } = getPointerCoords(event);
    const wallBounds = getWallBounds();
    const hit = holdSystem.findHoldAtPoint(x, y, wallBounds);
    if (!hit) return;

    const result = player.moveToHold(hit, holdSystem, wallBounds, snapshot.reach);
    if (!result.accepted && result.reason === 'out-of-reach') {
      flashRejectedHold(hit.id);
    }
  };

  const handleKeyDown = (event) => {
    const snapshot = gameState.getSnapshot();
    if (snapshot.screen !== 'game' || gameLoop.isPaused()) return;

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
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();
    const anchorPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const reachRadius = player.getReachRadius(wallBounds, snapshot.reach);
    const candidates = holdSystem.getReachableHolds(
      anchorPos.x,
      anchorPos.y,
      reachRadius,
      wallBounds,
      currentHold.id
    );

    let bestHold = null;
    let bestScore = -Infinity;

    for (const candidate of candidates) {
      const cPos = holdSystem.toPixelPosition(candidate, wallBounds);
      const vx = cPos.x - anchorPos.x;
      const vy = cPos.y - anchorPos.y;
      const dist = Math.hypot(vx, vy) || 1;
      const dot = (vx / dist) * dir.dx + (vy / dist) * dir.dy;
      if (dot > 0.2) {
        const score = dot * 2 - dist / (reachRadius || 1);
        if (score > bestScore) {
          bestScore = score;
          bestHold = candidate;
        }
      }
    }

    if (bestHold) {
      player.moveToHold(bestHold, holdSystem, wallBounds, snapshot.reach);
    }
  };

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('keydown', handleKeyDown);

  const update = (dt) => {
    gameState.advanceTime(dt);
    const wallBounds = getWallBounds();
    player.update(dt, wall, wallBounds, holdSystem);
  };

  const render = () => {
    const snapshot = gameState.getSnapshot();
    const { width, height } = canvasManager.getMetrics();
    const ctx = canvasManager.ctx;

    canvasManager.clear();

    const wallBounds = wall.render(ctx, width, height, snapshot.levelConfig, {
      showElevationGuides: snapshot.settings.showElevationGuides
    });

    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();
    const anchorPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const reachRadius = player.getReachRadius(wallBounds, snapshot.reach);
    const reachableIds = new Set(
      holdSystem
        .getReachableHolds(anchorPos.x, anchorPos.y, reachRadius, wallBounds, currentHold.id)
        .map((h) => h.id)
    );

    holdSystem.render(ctx, wallBounds, snapshot.levelConfig, {
      activeHoldId: player.currentHoldId,
      hoveredHoldId: interaction.hoveredHoldId,
      reachableIds,
      rejectedHoldId: interaction.rejectedHoldId
    });

    player.render(ctx, wall, wallBounds, holdSystem, snapshot);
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
      player.snapToHold(holdSystem.getStartHold());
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

  // Expose debug/test handle for automated verification
  window.__CLIMBING_ROUTE__ = {
    getState: () => gameState.getSnapshot(),
    setScreen: (screen) => gameState.setScreen(screen),
    getHoldCount: () => holdSystem.getHolds().length,
    getHolds: () => holdSystem.getHolds().map((h) => ({ ...h })),
    getPlayerState: () => {
      const wb = getWallBounds();
      return {
        currentHoldId: player.currentHoldId,
        nx: player.nx,
        ny: player.ny,
        pixel: player.getPixelPosition(wall, wb),
        collider: player.getCollider(wall, wb),
        wallBounds: wb
      };
    },
    moveToHoldIndex: (index) => {
      const holds = holdSystem.getHolds();
      const target = holds[index];
      const wb = getWallBounds();
      return player.moveToHold(target, holdSystem, wb, gameState.getSnapshot().reach);
    },
    testHoldCollision: (index) => {
      const target = holdSystem.getHolds()[index];
      const wb = getWallBounds();
      return player.collidesWithHold(target, holdSystem, wall, wb);
    },
    testClampPosition: (x, y) => wall.clampPosition(x, y, getWallBounds()),
    destroy: () => {
      clearTimeout(interaction.rejectTimer);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      gameLoop.stop();
      canvasManager.destroy();
      hud.destroy();
      menu.destroy();
    }
  };
}

window.addEventListener('DOMContentLoaded', bootstrap);
