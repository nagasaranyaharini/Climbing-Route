/**
 * Canonical definitions for the 5 climbing hold types:
 * Jug, Crimp, Sloper, Pinch, and Rest.
 */
export const HOLD_TYPES = Object.freeze({
  jug: {
    id: 'jug',
    name: 'Jug',
    difficulty: 'Easy',
    difficultyLevel: 1,
    staminaCostMultiplier: 0.85,
    restoresStamina: false,
    recoveryMultiplier: 0,
    colors: {
      fill: '#2ec4b6',
      highlight: '#7be8dd',
      border: '#a9f5ed'
    },
    description: 'Deep, positive grip with low stamina drain.'
  },
  crimp: {
    id: 'crimp',
    name: 'Crimp',
    difficulty: 'Moderate',
    difficultyLevel: 3,
    staminaCostMultiplier: 1.35,
    restoresStamina: false,
    recoveryMultiplier: 0,
    colors: {
      fill: '#f59e0b',
      highlight: '#fbbf24',
      border: '#fde68a'
    },
    description: 'Narrow finger rail requiring high finger strength.'
  },
  sloper: {
    id: 'sloper',
    name: 'Sloper',
    difficulty: 'Hard',
    difficultyLevel: 4,
    staminaCostMultiplier: 1.5,
    restoresStamina: false,
    recoveryMultiplier: 0,
    colors: {
      fill: '#a78bfa',
      highlight: '#c4b5fd',
      border: '#ddd6fe'
    },
    description: 'Open friction dome demanding tension and balance.'
  },
  pinch: {
    id: 'pinch',
    name: 'Pinch',
    difficulty: 'Crux',
    difficultyLevel: 5,
    staminaCostMultiplier: 1.65,
    restoresStamina: false,
    recoveryMultiplier: 0,
    colors: {
      fill: '#e86f52',
      highlight: '#f39b85',
      border: '#fbc8ba'
    },
    description: 'Vertical squeeze block with maximum stamina demand.'
  },
  rest: {
    id: 'rest',
    name: 'Rest',
    difficulty: 'Recovery',
    difficultyLevel: 0,
    staminaCostMultiplier: 0.6,
    restoresStamina: true,
    recoveryMultiplier: 1.0,
    colors: {
      fill: '#10b981',
      highlight: '#6ee7b7',
      border: '#a7f3d0'
    },
    description: 'Broad recovery ledge that restores stamina while held.'
  }
});

export const HOLD_TYPE_LIST = Object.freeze(Object.values(HOLD_TYPES));

/**
 * Resolves a hold type definition combined with per-level configuration overrides.
 * @param {string} holdTypeId
 * @param {object} levelConfig
 */
export function getHoldPropertiesForLevel(holdTypeId, levelConfig) {
  const base = HOLD_TYPES[holdTypeId] || HOLD_TYPES.jug;
  const overrides = levelConfig?.holdConfig?.typeOverrides?.[holdTypeId] || {};
  const levelCostScale = levelConfig?.holdConfig?.staminaCostScale ?? 1.0;
  const levelRecoveryScale = levelConfig?.holdConfig?.recoveryScale ?? 1.0;

  const staminaCostMultiplier = Number(
    ((overrides.staminaCostMultiplier ?? base.staminaCostMultiplier) * levelCostScale).toFixed(2)
  );
  const recoveryRate = base.restoresStamina
    ? Number(
        (
          (levelConfig?.staminaRecoveryRate ?? 5.0) *
          2.4 *
          (overrides.recoveryMultiplier ?? base.recoveryMultiplier) *
          levelRecoveryScale
        ).toFixed(1)
      )
    : 0;

  return {
    ...base,
    ...overrides,
    staminaCostMultiplier,
    recoveryRate
  };
}
