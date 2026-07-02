/**
 * @module games/cryptarithm
 * @summary Cryptarithm game exports.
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

