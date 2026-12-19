/**
 * Rewrite symbols in parallel to generate successive generations.
 *
 * @example
 * ```typescript
 * import { rewriteOnce } from '@tp/tp-utilities/l-system';
 *
 * const rules = new Map([['A', 'AB'], ['B', 'A']]);
 * console.log(rewriteOnce('AB', { rules })); // ABA
 * ```
 *
 * @module l-system
 */

export type {
  LSystemDefinition,
  LSystemRule,
  LSystemRuleV2,
  LSystemRulePredecessor,
  LSystemRuleBranch,
  LSystemExpansion,
  LSystemTurtleState,
  LSystemSegment,
  LSystemBounds,
  LSystemTurtleResult,
  LSystemSvgOptions,
  LSystemOrientationMode,
  LSystemRenderMode,
  LSystemParserOptions,
} from './l-system.types.js';

export { parseLSystem } from './l-system-parser.js';
export { expandLSystem, rewriteOnce } from './l-system-expander.js';
export { interpretLSystemTurtle } from './l-system-turtle.js';
export { renderLSystemSvg } from './l-system-svg.js';

export type { LSystemPresetKey } from './l-system-presets.js';
export {
  listLSystemPresets,
  hasLSystemPreset,
  getLSystemPreset,
} from './l-system-presets.js';
