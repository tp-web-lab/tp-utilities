/**
 * @module games/sudoku
 * @summary Sudoku game implementation.
 */

export type { SudokuCell, SudokuValue, SudokuConfig, SudokuValidationResult } from './sudoku-types.js';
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
