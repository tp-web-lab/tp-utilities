/**
 * @module games/crossword
 * @summary Crossword game exports.
 */

export type {
  CrosswordCell,
  CrosswordPuzzle,
  CrosswordValue,
  CrosswordValidationResult,
  CrosswordOrientation,
} from './crossword-types.js';
export { parseCrossword } from './crossword-parser.js';
export { CrosswordEngine } from './crossword-engine.js';
export type { CrosswordEngineOptions, CrosswordStateChangeEvent } from './crossword-engine.js';
