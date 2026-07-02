/**
 * @module games/sudoku/sudoku-rules
 * @summary Sudoku constraint validation and completion detection.
 */

import type { SudokuCell, SudokuValidationResult } from './sudoku-types.js';

/**
 * Get the 3x3 box index for a cell at (row, col).
 */
function getBoxIndex(row: number, col: number): number {
  return Math.floor(row / 3) * 3 + Math.floor(col / 3);
}

/**
 * Validate Sudoku grid against all constraints (rows, columns, 3x3 boxes).
 *
 * Returns conflicts for any duplicate values in the same row, column, or box.
 */
export function validateSudoku(grid: SudokuCell[][]): SudokuValidationResult {
  const conflicts: Array<{
    coord: { row: number; col: number };
    type: 'row' | 'col' | 'box';
  }> = [];

  // Track used values per row, col, box
  const rows = Array.from({ length: 9 }, () => new Set<string>());
  const cols = Array.from({ length: 9 }, () => new Set<string>());
  const boxes = Array.from({ length: 9 }, () => new Set<string>());

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const cell = grid[row]?.[col];
      if (!cell || cell.value === '') continue;

      const value = cell.value;
      const boxIdx = getBoxIndex(row, col);

      const coord = { row, col };

      // Check row constraint
      if (rows[row]?.has(value)) {
        conflicts.push({ coord, type: 'row' });
      } else {
        rows[row]?.add(value);
      }

      // Check column constraint
      if (cols[col]?.has(value)) {
        conflicts.push({ coord, type: 'col' });
      } else {
        cols[col]?.add(value);
      }

      // Check box constraint
      if (boxes[boxIdx]?.has(value)) {
        conflicts.push({ coord, type: 'box' });
      } else {
        boxes[boxIdx]?.add(value);
      }
    }
  }

  const isValid = conflicts.length === 0;
  const isComplete = isValid && isSudokuComplete(grid);

  return { isValid, isComplete, conflicts };
}

/**
 * Check if Sudoku is completely filled and valid.
 */
export function isSudokuComplete(grid: SudokuCell[][]): boolean {
  for (const row of grid) {
    for (const cell of row) {
      if (cell.value === '') return false;
    }
  }
  return true;
}

/**
 * Check if Sudoku is filled, valid, and matches any embedded solution digits.
 */
export function isSudokuSolved(grid: SudokuCell[][]): boolean {
  for (const row of grid) {
    for (const cell of row) {
      if (cell.value === '') return false;
      if (cell.solution && cell.value !== cell.solution) return false;
    }
  }

  return true;
}

/**
 * Check if a single cell can contain a specific value (for hints/validation).
 */
export function canPlaceValue(
  grid: SudokuCell[][],
  row: number,
  col: number,
  value: string,
): boolean {
  if (!/[1-9]/.test(value)) return false;

  const cell = grid[row]?.[col];
  if (!cell) return false;

  // Check row
  for (let c = 0; c < 9; c++) {
    if (c !== col && grid[row]?.[c]?.value === value) {
      return false;
    }
  }

  // Check column
  for (let r = 0; r < 9; r++) {
    if (r !== row && grid[r]?.[col]?.value === value) {
      return false;
    }
  }

  // Check box
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r]?.[c]?.value === value) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Get list of possible values for a cell (for hints/solver).
 */
export function getPossibleValues(
  grid: SudokuCell[][],
  row: number,
  col: number,
): string[] {
  const cell = grid[row]?.[col];
  if (!cell || cell.value !== '') return [];

  const possible = [];
  for (let digit = 1; digit <= 9; digit++) {
    if (canPlaceValue(grid, row, col, String(digit))) {
      possible.push(String(digit));
    }
  }
  return possible;
}
