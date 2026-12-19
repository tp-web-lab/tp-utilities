/**
 * Match the letters in an addition to the digits in its solution.
 *
 * @example
 * ```typescript
 * import { parseCryptarithm } from '@tp/tp-utilities/games/cryptarithm';
 *
 * const puzzle = parseCryptarithm('SEND + MORE = MONEY', '9567 + 1085 = 10652');
 * console.log(puzzle.solutionByLetter.M); // 1
 * ```
 *
 * @module games/cryptarithm
 */

export type {
  CryptarithmPuzzle,
  CryptarithmSpec,
  CryptarithmValidationResult,
} from './cryptarithm-types.js';
export { parseCryptarithm, parseCryptarithmSpec } from './cryptarithm-parser.js';
export { CryptarithmEngine } from './cryptarithm-engine.js';
export type { CryptarithmEngineOptions } from './cryptarithm-engine.js';
export { CRYPTARITHM_CSS, CRYPTARITHM_STYLE_ID, createCryptarithmShellMarkup } from './cryptarithm-ui.js';
