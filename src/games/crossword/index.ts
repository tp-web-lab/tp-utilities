/**
 * Define rows with lowercase labels and across clues with uppercase labels.
 *
 * @example
 * ```typescript
 * import { parseCrossword } from '@tp/tp-utilities/games/crossword';
 *
 * const puzzle = parseCrossword('a. CAT\nA. A household pet');
 * console.log(puzzle.colCount); // 3
 * ```
 *
 * @module games/crossword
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
export type { CrosswordEngineOptions, CrosswordActiveClues, CrosswordCluePosition, CrosswordStateChangeEvent } from './crossword-engine.js';
export { splitClueLabel, normalizeClueKey, splitClueParts } from './clues.js';
