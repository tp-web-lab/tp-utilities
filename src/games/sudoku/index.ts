/**
 * Check a nine-by-nine Sudoku grid. A dot leaves the cell empty.
 *
 * @example
 * ```typescript
 * import { parseSudoku, validateSudoku } from '@tp/tp-utilities/games/sudoku';
 *
 * const rows = ['5!5!.......', ...Array(8).fill('.........')];
 * console.log(validateSudoku(parseSudoku(rows.join('\n'))).isValid); // false
 * ```
 *
 * @module games/sudoku
 */

export type { SudokuCell, SudokuDigit, SudokuEntryMode, SudokuValue, SudokuConfig, SudokuValidationResult } from './sudoku-types.js';
export { parseSudoku, exportSudoku } from './sudoku-parser.js';
export {
  validateSudoku,
  isSudokuComplete,
  isSudokuSolved,
  canPlaceValue,
  getPossibleValues,
} from './sudoku-rules.js';
export { SudokuEngine } from './sudoku-engine.js';
export type { SudokuStateChangeEvent, SudokuEngineOptions } from './sudoku-engine.js';
