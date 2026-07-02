/**
 * @module games/sudoku/sudoku-types
 * @summary Type definitions for Sudoku game.
 */

import type { Cell } from '../../board/board-types.js';

/**
 * Sudoku cell value: 1-9 or empty string.
 */
export type SudokuValue = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '';

/**
 * Solved Sudoku digit stored in puzzle definitions.
 */
export type SudokuDigit = Exclude<SudokuValue, ''>;

export type SudokuEntryMode = 'game' | 'note';

/**
 * Sudoku cell: extends generic Cell with initial flag.
 */
export interface SudokuCell extends Cell<SudokuValue> {
  isInitial: boolean;
  solution?: SudokuDigit;
  notes?: SudokuDigit[];
}

/**
 * Sudoku puzzle metadata.
 */
export interface SudokuConfig {
  difficulty?: 'easy' | 'medium' | 'hard' | 'expert';
  title?: string;
  source?: string;
}

/**
 * Validation result for Sudoku constraints.
 */
export interface SudokuValidationResult {
  isValid: boolean;
  isComplete: boolean;
  conflicts: Array<{
    coord: { row: number; col: number };
    type: 'row' | 'col' | 'box';
  }>;
}
