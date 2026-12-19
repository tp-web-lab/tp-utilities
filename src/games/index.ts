/**
 * Import several puzzle parsers and engines together.
 *
 * @example
 * ```typescript
 * import { parseBinary, parseYakazu } from '@tp/tp-utilities/games';
 *
 * const binary = parseBinary('01\n10');
 * const yakazu = parseYakazu('12#21');
 * console.log(binary.length, yakazu.length); // 2 1
 * ```
 *
 * @module games
 */

export * from './binary/index.js';
export * from './sudoku/index.js';
export * from './yakazu/index.js';
export * from './crossword/index.js';
export * from './cryptarithm/index.js';
