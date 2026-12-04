import { getHoldPropertiesForLevel } from './config/holds.js';
import { GameState } from './core/GameState.js';
import { CanvasManager } from './core/CanvasManager.js';
import { GameLoop } from './core/GameLoop.js';
import { ClimbingWall } from './entities/ClimbingWall.js';
import { HoldSystem } from './entities/HoldSystem.js';
import { Player } from './entities/Player.js';
import { InputController } from './input/InputController.js';
import { HudManager } from './ui/HudManager.js';
import { MenuManager } from './ui/MenuManager.js';

/**
 * Climbing Route — Entry Point (Phase 6: Hold Types & Hold Inspection)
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

  player.setOnArrive((hold) => {
    gameState.setProgress(hold.progressPct);
  });

  const canvasManager = new CanvasManager(canvas, stage);
  canvasManager.init();

  const getWallBounds = () => {
    const { width, height } = canvasManager.getMetrics();
    return wall.getBounds(width, height);
  };

  const getReachableHolds = (wallBounds) => {
    const snapshot = gameState.getSnapshot();
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();
    const anchorPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const reachRadius = player.getReachRadius(wallBounds, snapshot.reach);
    return holdSystem.getReachableHolds(
      anchorPos.x,
      anchorPos.y,
      reachRadius,
      wallBounds,
      currentHold.id
    );
  };

  const canSelectHold = (targetHold, wallBounds) => {
    const snapshot = gameState.getSnapshot();
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();
    const reachable = player.isHoldReachable(targetHold, holdSystem, wallBounds, snapshot.reach);
    if (!reachable) {
      return { reachable: false, affordable: false, allowed: false, reason: 'out-of-reach' };
    }
    const cost = gameState.calculateMoveCost(currentHold, targetHold);
    const affordable = gameState.canAffordMove(cost);
    return {
      reachable: true,
      affordable,
      allowed: affordable && !player.isMoving(),
      cost,
      reason: affordable ? null : 'insufficient-stamina'
    };
  };

  const buildHoldInfo = (hold, wallBounds, snapshot) => {
    const props = getHoldPropertiesForLevel(hold.type, snapshot.levelConfig);
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();

    let effectText = '';
    if (hold.id === currentHold.id) {
      effectText = props.restoresStamina
        ? `Restores +${props.recoveryRate}%/s stamina`
        : `Active grip · ${props.description}`;
    } else if (!player.isHoldReachable(hold, holdSystem, wallBounds, snapshot.reach)) {
      effectText = `Out of reach · ${props.staminaCostMultiplier}x drain`;
    } else {
      const cost = gameState.calculateMoveCost(currentHold, hold);
      const affordSuffix = gameState.canAffordMove(cost) ? '' : ' (Low Stamina)';
      effectText = props.restoresStamina
        ? `Move -${cost}% · Restores +${props.recoveryRate}%/s${affordSuffix}`
        : `Move cost: -${cost}% stamina${affordSuffix}`;
    }

    return {
      id: hold.id,
      type: hold.type,
      name: `${props.name} Hold`,
      difficulty: props.difficulty,
      color: props.colors.fill,
      effectText
    };
  };

  const attemptMoveToHold = (targetHold, wallBounds) => {
    if (!targetHold) return { accepted: false, reason: 'no-target' };
    if (player.isMoving()) return { accepted: false, reason: 'busy' };
    if (targetHold.id === player.currentHoldId) return { accepted: false, reason: 'same-hold' };

    const snapshot = gameState.getSnapshot();
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();

    if (!player.isHoldReachable(targetHold, holdSystem, wallBounds, snapshot.reach)) {
      return { accepted: false, reason: 'out-of-reach' };
    }

    const moveCost = gameState.calculateMoveCost(currentHold, targetHold);
    if (!gameState.canAffordMove(moveCost)) {
      return { accepted: false, reason: 'insufficient-stamina', required: moveCost };
    }

    const result = player.moveToHold(targetHold, holdSystem, wallBounds, snapshot.reach, wall);
    if (result.accepted) {
      gameState.consumeStamina(moveCost);
      player.triggerStaminaCue(`-${moveCost}%`, '#f4a261');
    }
    return { ...result, cost: moveCost };
  };

  const findBestHoldInDirection = (dir, wallBounds) => {
    const snapshot = gameState.getSnapshot();
    const currentHold = holdSystem.getHoldById(player.currentHoldId) || holdSystem.getStartHold();
    const anchorPos = holdSystem.toPixelPosition(currentHold, wallBounds);
    const reachRadius = player.getReachRadius(wallBounds, snapshot.reach);
    const candidates = getReachableHolds(wallBounds);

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

    return bestHold;
  };

  const inputController = new InputController(canvas, {
    holdSystem,
    getWallBounds,
    getReachableHolds,
    canSelectHold,
    findBestHoldInDirection,
    isActive: () => gameState.getSnapshot().screen === 'game' && !gameLoop.isPaused(),
    onSelectHold: (hold, wallBounds) => attemptMoveToHold(hold, wallBounds),
    onInvalidInput: (result) => {
      if (result.reason === 'insufficient-stamina') {
        hud.showInsufficientStamina(result.required);
        player.triggerStaminaCue(`Need ${result.required}%`, '#ef4444');
      } else if (result.reason === 'out-of-reach') {
        hud.showControlFeedback('Out of Reach');
        player.triggerStaminaCue('Out of Reach', '#ef4444');
      } else if (result.reason === 'no-hold-in-direction') {
        hud.showControlFeedback('No Reachable Hold That Way');
      }
    }
  });

  const syncPlayerToLevel = (levelConfig) => {
    activeLevelId = levelConfig.id;
    holdSystem.generateForLevel(levelConfig);
    player.snapToHold(holdSystem.getStartHold());
    inputController.clearSelection();
  };

  gameState.subscribe((snapshot) => {
    if (snapshot.levelConfig.id !== activeLevelId) {
      syncPlayerToLevel(snapshot.levelConfig);
    }
  });

  const update = (dt) => {
    gameState.advanceTime(dt);
    const wallBounds = getWallBounds();
    inputController.update(dt);
    player.update(dt, wall, wallBounds, holdSystem);

    if (!player.isMoving()) {
      const currentHold = holdSystem.getHoldById(player.currentHoldId);
      gameState.regenerateStamina(dt, currentHold);
    } else {
      gameState.regenerateStamina(0, null);
    }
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
    const reachableHolds = getReachableHolds(wallBounds);

    const reachableIds = new Set();
    const affordableIds = new Set();
    const costByHoldId = new Map();

    for (const hold of reachableHolds) {
      reachableIds.add(hold.id);
      const cost = gameState.calculateMoveCost(currentHold, hold);
      costByHoldId.set(hold.id, cost);
      if (gameState.canAffordMove(cost)) {
        affordableIds.add(hold.id);
      }
    }

    holdSystem.render(ctx, wallBounds, snapshot.levelConfig, {
      activeHoldId: player.currentHoldId,
      selectedHoldId: player.getTargetHoldId(),
      hoveredHoldId: inputController.hoveredHoldId,
      focusedHoldId: inputController.focusedHoldId,
      reachableIds,
      affordableIds,
      costByHoldId,
      rejectedHoldId: inputController.rejectedHoldId,
      tapRipple: inputController.tapRipple,
      animTime: snapshot.elapsedTime
    });

    const inspectedId =
      inputController.inspectedHoldId ||
      inputController.focusedHoldId ||
      player.getTargetHoldId() ||
      currentHold.id;
    const inspectedHold = holdSystem.getHoldById(inspectedId) || currentHold;
    hud.renderHoldInfo(buildHoldInfo(inspectedHold, wallBounds, snapshot));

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
      inputController.clearSelection();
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
    unlockAllForTest: () => gameState.unlockUpTo(9),
    setLevel: (lvl) => gameState.setLevel(lvl),
    setStamina: (val) => gameState.setStamina(val),
    getHoldCount: () => holdSystem.getHolds().length,
    getHolds: () => holdSystem.getHolds().map((h) => ({ ...h })),
    getHoldInfo: (holdId) => {
      const h = holdSystem.getHoldById(holdId);
      return h ? buildHoldInfo(h, getWallBounds(), gameState.getSnapshot()) : null;
    },
    getMoveCostBetween: (fromIdx, toIdx) => {
      const hs = holdSystem.getHolds();
      return gameState.calculateMoveCost(hs[fromIdx], hs[toIdx]);
    },
    getInputState: () => ({
      hoveredHoldId: inputController.hoveredHoldId,
      inspectedHoldId: inputController.inspectedHoldId,
      focusedHoldId: inputController.focusedHoldId,
      rejectedHoldId: inputController.rejectedHoldId
    }),
    getPlayerState: () => {
      const wb = getWallBounds();
      return {
        currentHoldId: player.currentHoldId,
        isMoving: player.isMoving(),
        nx: player.nx,
        ny: player.ny,
        pixel: player.getPixelPosition(wall, wb),
        collider: player.getCollider(wall, wb),
        wallBounds: wb
      };
    },
    moveToHoldIndex: (index) => {
      const target = holdSystem.getHolds()[index];
      return attemptMoveToHold(target, getWallBounds());
    },
    getReachableHoldIndices: () => getReachableHolds(getWallBounds()).map((h) => h.index),
    testHoldCollision: (index) => {
      const target = holdSystem.getHolds()[index];
      const wb = getWallBounds();
      return player.collidesWithHold(target, holdSystem, wall, wb);
    },
    testClampPosition: (x, y) => wall.clampPosition(x, y, getWallBounds()),
    destroy: () => {
      inputController.destroy();
      gameLoop.stop();
      canvasManager.destroy();
      hud.destroy();
      menu.destroy();
    }
  };
}

window.addEventListener('DOMContentLoaded', bootstrap);
