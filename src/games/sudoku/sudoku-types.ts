/**
 * @module games/sudoku/sudoku-types
 * @summary Type definitions for Sudoku game.
 */

import type { Cell, CellCoord } from '../../board/board-types.js';

/**
 * Sudoku cell value: 1-9 or empty string.
 */
export type SudokuValue = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '';

/**
 * Solved Sudoku digit stored in puzzle definitions.
 */
export type SudokuDigit = Exclude<SudokuValue, ''>;

/** Choose between entering a value and recording a candidate. */
export type SudokuEntryMode = 'game' | 'note';

/**
 * Sudoku cell: extends generic Cell with initial flag.
 */
export interface SudokuCell extends Cell<SudokuValue> {
  /** Whether this cell is a given clue. */
  isInitial: boolean;
  /** Expected value at this position. */
  solution?: SudokuDigit;
  /** Candidate digits recorded by the player. */
  notes?: SudokuDigit[];
}

/**
 * Sudoku puzzle metadata.
 */
export interface SudokuConfig {
  /** Puzzle difficulty rating. */
  difficulty?: 'easy' | 'medium' | 'hard' | 'expert';
  /** Puzzle title. */
  title?: string;
  /** Attribution for the puzzle. */
  source?: string;
}

/**
 * Validation result for Sudoku constraints.
 */
export interface SudokuValidationResult {
  /** Whether the current entries satisfy the constraints. */
  isValid: boolean;
  /** Whether every required cell is filled and the grid passes validation. */
  isComplete: boolean;
  /** Positions and constraints involved in violations. */
  conflicts: Array<{
    /** Cell involved in the conflict. */
    coord: CellCoord;
    /** Constraint violated at this position. */
    type: 'row' | 'col' | 'box';
  }>;
}
