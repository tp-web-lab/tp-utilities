/**
 * @module l-system/l-system-presets
 * @summary Built-in L-system presets catalog (V1 + V2).
 *
 * This module exposes:
 * - a typed preset key union,
 * - a catalog of preset seeds,
 * - helpers to list/check/fetch normalized `LSystemDefinition` objects.
 *
 * Design notes:
 * - V1 presets use `rules` (legacy map symbol -> replacement).
 * - V2 presets use `rulesV2` (parametric/weighted/conditional rules).
 * - A preset may technically define both (mixed mode), but most presets use one style.
 */

import type {
  LSystemDefinition,
  LSystemOrientationMode,
  LSystemRuleV2,
} from './l-system.types.js';

/**
 * Supported built-in preset identifiers.
 */
export type LSystemPresetKey =
  | 'fractal-tree'
  | 'koch-curve'
  | 'sierpinski-triangle'
  | 'dragon-curve'
  | 'hilbert-curve'
  | 'peano-curve'
  | 'barnsley-fern'
  | 'levy-c-curve'
  | 'gosper-curve'
  | 'pythagoras-tree'
  | 'sierpinski-carpet'
  | 'sierpinski-arrowhead'
  | 'sierpinski-gasket'
  | 'sierpinski-sponge'
  | 'sierpinski-tetrahedron'
  // V2-specific presets
  | 'v2-weighted-tree'
  | 'v2-parametric-tree'
  | 'v2-parametric-conditional-tree';

/**
 * Seed shape used internally to declare presets.
 *
 * `rules` and `rulesV2` are both optional to support:
 * - pure V1 presets,
 * - pure V2 presets,
 * - mixed presets.
 */
type LSystemPresetSeed = {
  axiom: string;
  iterations: number;
  angleDeg: number;
  step: number;
  orientation?: LSystemOrientationMode;
  drawSymbols?: readonly string[];
  moveSymbols?: readonly string[];
  rules?: Record<string, string>;
  rulesV2?: readonly LSystemRuleV2[];
  metadata?: Record<string, unknown>;
};

const PRESET_SEEDS: Record<LSystemPresetKey, LSystemPresetSeed> = {
  'fractal-tree': {
    axiom: 'F',
    iterations: 5,
    angleDeg: 25,
    step: 6,
    orientation: 'north',
    drawSymbols: ['F'],
    rules: {
      F: 'F[+F]F[-F]F',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'koch-curve': {
    axiom: 'F',
    iterations: 4,
    angleDeg: 60,
    step: 8,
    drawSymbols: ['F'],
    rules: {
      F: 'F+F--F+F',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'dragon-curve': {
    axiom: 'FX',
    iterations: 10,
    angleDeg: 90,
    step: 8,
    drawSymbols: ['F'],
    rules: {
      X: 'X+YF+',
      Y: '-FX-Y',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'hilbert-curve': {
    axiom: 'A',
    iterations: 5,
    angleDeg: 90,
    step: 8,
    drawSymbols: ['F'],
    rules: {
      A: '+BF-AFA-FB+',
      B: '-AF+BFB+FA-',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'peano-curve': {
    axiom: 'F',
    iterations: 3,
    angleDeg: 90,
    step: 6,
    drawSymbols: ['F'],
    rules: {
      F: 'F+F-F-F-F+F+F+F-F',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'barnsley-fern': {
    axiom: 'X',
    iterations: 6,
    angleDeg: 25,
    step: 5,
    orientation: 'north',
    drawSymbols: ['F'],
    rules: {
      X: 'F+[[X]-X]-F[-FX]+X',
      F: 'FF',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'levy-c-curve': {
    axiom: 'F',
    iterations: 12,
    angleDeg: 45,
    step: 8,
    drawSymbols: ['F'],
    rules: {
      F: '+F--F+',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'gosper-curve': {
    axiom: 'A',
    iterations: 4,
    angleDeg: 60,
    step: 6,
    drawSymbols: ['A', 'B'],
    rules: {
      A: 'A-B--B+A++AA+B-',
      B: '+A-BB--B-A++A+B',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'pythagoras-tree': {
    axiom: 'F',
    iterations: 6,
    angleDeg: 45,
    step: 6,
    orientation: 'north',
    drawSymbols: ['F'],
    rules: {
      F: 'F[+F][-F]',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'sierpinski-triangle': {
    axiom: 'F-G-G',
    iterations: 5,
    angleDeg: 120,
    step: 8,
    drawSymbols: ['F', 'G'],
    rules: {
      F: 'F-G+F+G-F',
      G: 'GG',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'sierpinski-carpet': {
    axiom: 'F-F-F-F',
    iterations: 3,
    angleDeg: 90,
    step: 6,
    drawSymbols: ['F'],
    rules: {
      F: 'F+F-F-F-G+F+F+F-F',
      G: 'GGG',
    },
    metadata: { dimension: '2D-approx', version: 'v1' },
  },

  'sierpinski-arrowhead': {
    axiom: 'A',
    iterations: 7,
    angleDeg: 60,
    step: 6,
    drawSymbols: ['A', 'B'],
    rules: {
      A: 'B-A-B',
      B: 'A+B+A',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'sierpinski-gasket': {
    axiom: 'F--F--F',
    iterations: 6,
    angleDeg: 60,
    step: 6,
    drawSymbols: ['F'],
    rules: {
      F: 'F--F--F--GG',
      G: 'GG',
    },
    metadata: { dimension: '2D', version: 'v1' },
  },

  'sierpinski-sponge': {
    axiom: 'F',
    iterations: 3,
    angleDeg: 90,
    step: 5,
    drawSymbols: ['F'],
    rules: {
      F: 'F+F-F-F-F+F+F+F-F',
    },
    metadata: { note: '2D projection placeholder for 3D sponge', version: 'v1' },
  },

  'sierpinski-tetrahedron': {
    axiom: 'F',
    iterations: 3,
    angleDeg: 120,
    step: 6,
    drawSymbols: ['F'],
    rules: {
      F: 'F[+F]F[-F]F',
    },
    metadata: { note: '2D projection placeholder for 3D tetrahedron', version: 'v1' },
  },

  // ----------------------------
  // V2 presets
  // ----------------------------

  'v2-weighted-tree': {
    axiom: 'F',
    iterations: 7,
    angleDeg: 25,
    step: 6,
    orientation: 'north',
    drawSymbols: ['F'],
    rulesV2: [
      {
        predecessor: { symbol: 'F' },
        branches: [
          { weight: 0.5, replacement: 'F[+F]F' },
          { weight: 0.33, replacement: 'F[-F]F' },
          { weight: 0.33, replacement: 'FF' },
        ],
      },
    ],
    metadata: { dimension: '2D', version: 'v2', feature: 'weighted' },
  },

  'v2-parametric-tree': {
    axiom: 'F(14)',
    iterations: 6,
    angleDeg: 22.5,
    step: 8,
    orientation: 'north',
    drawSymbols: ['F'],
    rulesV2: [
      {
        predecessor: { symbol: 'F', params: ['x'] },
        branches: [{ replacement: 'F(x*0.9)[+F(x*0.7)][-F(x*0.7)]' }],
      },
    ],
    metadata: { dimension: '2D', version: 'v2', feature: 'parametric' },
  },

  'v2-parametric-conditional-tree': {
    axiom: 'F(30)',
    iterations: 7,
    angleDeg: 22.5,
    step: 7,
    orientation: 'north',
    drawSymbols: ['F', 'G'],
    rulesV2: [
      {
        predecessor: { symbol: 'F', params: ['x'] },
        condition: 'x > 9',
        branches: [
          {
            // phase "croissance"
            replacement: 'F(x*0.82)[+(24)F(x*0.58)][-(24)F(x*0.58)]',
          },
        ],
      },
      {
        predecessor: { symbol: 'F', params: ['x'] },
        condition: 'x <= 9',
        branches: [
          {
            // phase "finition" très différente visuellement
            replacement: 'G(2.8)[+(55)G(1.6)][-(55)G(1.6)]',
          },
        ],
      },
    ],
    metadata: {
      dimension: '2D',
      version: 'v2',
      feature: 'parametric+conditional',
      pedagogical: 'two-phase morphology',
    },
  },
};

/**
 * Lists all available preset keys.
 */
export function listLSystemPresets(): LSystemPresetKey[] {
  return Object.keys(PRESET_SEEDS) as LSystemPresetKey[];
}

/**
 * Returns true when preset exists.
 *
 * @param key - Candidate preset key.
 */
export function hasLSystemPreset(key: string): key is LSystemPresetKey {
  return Object.prototype.hasOwnProperty.call(PRESET_SEEDS, key);
}

/**
 * Builds a normalized `LSystemDefinition` from a preset seed.
 *
 * Notes:
 * - Legacy rules are always normalized as a `Map`.
 * - V2 rules are cloned defensively to avoid accidental shared mutation.
 *
 * @param key - Preset key.
 */
export function getLSystemPreset(key: LSystemPresetKey): LSystemDefinition {
  const seed = PRESET_SEEDS[key];

  return {
    axiom: seed.axiom,
    iterations: seed.iterations,
    angleDeg: seed.angleDeg,
    step: seed.step,
    orientation: seed.orientation,
    drawSymbols: seed.drawSymbols ? [...seed.drawSymbols] : undefined,
    moveSymbols: seed.moveSymbols ? [...seed.moveSymbols] : undefined,
    rules: new Map(Object.entries(seed.rules ?? {})),
    rulesV2: seed.rulesV2 ? cloneRulesV2(seed.rulesV2) : undefined,
    metadata: {
      preset: key,
      ...(seed.metadata ?? {}),
    },
  };
}

/**
 * Creates a deep-ish clone of V2 rules (object graph used by runtime).
 */
function cloneRulesV2(rules: readonly LSystemRuleV2[]): LSystemRuleV2[] {
  return rules.map((rule) => ({
    predecessor: {
      symbol: rule.predecessor.symbol,
      params: rule.predecessor.params ? [...rule.predecessor.params] : undefined,
    },
    condition: rule.condition,
    branches: rule.branches.map((branch) => ({
      weight: branch.weight,
      replacement: branch.replacement,
    })),
  }));
}