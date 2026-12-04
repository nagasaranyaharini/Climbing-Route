/**
 * Progressive 9-level route configuration (V0 to V8).
 * Each level configures wall angle, hold mix across the 5 hold types
 * (Jug, Crimp, Sloper, Pinch, Rest), rest-hold placement, and stamina scaling.
 */
export const LEVELS = Object.freeze([
  {
    id: 1,
    name: 'Warm-Up Slab',
    grade: 'V0',
    wallAngleDeg: 80,
    difficulty: 0.12,
    holdCount: 12,
    holdScale: 1.2,
    allowedHoldTypes: ['jug', 'crimp'],
    holdConfig: {
      restStep: 3,
      staminaCostScale: 0.9,
      recoveryScale: 1.15,
      typeOverrides: {
        crimp: { staminaCostMultiplier: 1.2 }
      }
    },
    staminaDrainRate: 2.0,
    staminaRecoveryRate: 8.0,
    reachMultiplier: 1.15,
    wallTint: '#1b242e',
    accentColor: '#2ec4b6',
    description: 'Low-angle slab with generous jugs, rest ledges, and starter crimps.'
  },
  {
    id: 2,
    name: 'Chalk & Granite',
    grade: 'V1',
    wallAngleDeg: 88,
    difficulty: 0.22,
    holdCount: 12,
    holdScale: 1.12,
    allowedHoldTypes: ['jug', 'crimp', 'sloper'],
    holdConfig: {
      restStep: 3,
      staminaCostScale: 0.95,
      recoveryScale: 1.08
    },
    staminaDrainRate: 2.8,
    staminaRecoveryRate: 7.2,
    reachMultiplier: 1.1,
    wallTint: '#1c2430',
    accentColor: '#38bdf8',
    description: 'Near-vertical face introducing slopers between positive jugs.'
  },
  {
    id: 3,
    name: 'Edge Runner',
    grade: 'V2',
    wallAngleDeg: 94,
    difficulty: 0.34,
    holdCount: 11,
    holdScale: 1.04,
    allowedHoldTypes: ['jug', 'crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 3,
      staminaCostScale: 1.0,
      recoveryScale: 1.0
    },
    staminaDrainRate: 3.6,
    staminaRecoveryRate: 6.5,
    reachMultiplier: 1.05,
    wallTint: '#1e2532',
    accentColor: '#60a5fa',
    description: 'Slight incline mixing jugs, crimps, slopers, and intro pinches.'
  },
  {
    id: 4,
    name: 'Crux Corner',
    grade: 'V3',
    wallAngleDeg: 100,
    difficulty: 0.46,
    holdCount: 11,
    holdScale: 0.96,
    allowedHoldTypes: ['jug', 'crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 3,
      staminaCostScale: 1.04,
      recoveryScale: 0.96
    },
    staminaDrainRate: 4.5,
    staminaRecoveryRate: 5.8,
    reachMultiplier: 1.0,
    wallTint: '#212533',
    accentColor: '#a78bfa',
    description: 'Technical dihedral demanding balance across slopers and crimps.'
  },
  {
    id: 5,
    name: 'Sandstone Traverse',
    grade: 'V4',
    wallAngleDeg: 106,
    difficulty: 0.57,
    holdCount: 10,
    holdScale: 0.9,
    allowedHoldTypes: ['crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 4,
      staminaCostScale: 1.08,
      recoveryScale: 0.94
    },
    staminaDrainRate: 5.4,
    staminaRecoveryRate: 5.2,
    reachMultiplier: 0.96,
    wallTint: '#252432',
    accentColor: '#f4a261',
    description: 'Steeper overhang with lateral traverse sequences and pinches.'
  },
  {
    id: 6,
    name: 'Overhang Drift',
    grade: 'V5',
    wallAngleDeg: 112,
    difficulty: 0.68,
    holdCount: 10,
    holdScale: 0.84,
    allowedHoldTypes: ['crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 4,
      staminaCostScale: 1.12,
      recoveryScale: 0.9
    },
    staminaDrainRate: 6.4,
    staminaRecoveryRate: 4.5,
    reachMultiplier: 0.92,
    wallTint: '#272330',
    accentColor: '#fb923c',
    description: 'Sustained overhang with scarce rest ledges and technical grips.'
  },
  {
    id: 7,
    name: 'Highball Tension',
    grade: 'V6',
    wallAngleDeg: 118,
    difficulty: 0.79,
    holdCount: 9,
    holdScale: 0.78,
    allowedHoldTypes: ['crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 4,
      staminaCostScale: 1.16,
      recoveryScale: 0.88
    },
    staminaDrainRate: 7.5,
    staminaRecoveryRate: 3.9,
    reachMultiplier: 0.88,
    wallTint: '#2a222d',
    accentColor: '#e86f52',
    description: 'Wider vertical reach gaps between small technical grips.'
  },
  {
    id: 8,
    name: 'Obsidian Dyno',
    grade: 'V7',
    wallAngleDeg: 126,
    difficulty: 0.9,
    holdCount: 9,
    holdScale: 0.72,
    allowedHoldTypes: ['crimp', 'pinch', 'sloper'],
    holdConfig: {
      restStep: 4,
      staminaCostScale: 1.2,
      recoveryScale: 0.85
    },
    staminaDrainRate: 8.6,
    staminaRecoveryRate: 3.2,
    reachMultiplier: 0.84,
    wallTint: '#2b2029',
    accentColor: '#f43f5e',
    description: 'Sparse crimps and pinches on steep rock testing maximum reach.'
  },
  {
    id: 9,
    name: 'Apex Roof',
    grade: 'V8',
    wallAngleDeg: 135,
    difficulty: 1.0,
    holdCount: 8,
    holdScale: 0.66,
    allowedHoldTypes: ['crimp', 'sloper', 'pinch'],
    holdConfig: {
      restStep: 4,
      staminaCostScale: 1.24,
      recoveryScale: 0.82
    },
    staminaDrainRate: 9.8,
    staminaRecoveryRate: 2.5,
    reachMultiplier: 0.8,
    wallTint: '#2d1e26',
    accentColor: '#ef4444',
    description: 'The final roof crux: minimal holds and peak stamina pressure.'
  }
]);

export const TOTAL_LEVELS = LEVELS.length;

/**
 * Retrieves a level configuration safely by 1-based level number.
 * @param {number} levelNumber
 * @returns {object}
 */
export function getLevelConfig(levelNumber) {
  const index = Math.max(0, Math.min(LEVELS.length - 1, levelNumber - 1));
  return LEVELS[index];
}
