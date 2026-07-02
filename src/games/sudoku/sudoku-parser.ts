/**
 * @module games/sudoku/sudoku-parser
 * @summary Parser for Sudoku puzzle syntax.
 */

import type { SudokuCell, SudokuDigit, SudokuValue } from './sudoku-types.js';

/**
 * Parse a Sudoku puzzle from a string.
 *
 * Format: 9x9 grid with digits 1-9, `.` for empty, `2!` for initial values.
 * Digits without `!` are part of the hidden solution and are rendered as
 * editable empty cells.
 *
 * @example
 * ```
 * 12!34567!89
 * ..........
 * ...
 * ```
 *
 * @param input Multi-line string with one row per line
 * @returns 9x9 grid of SudokuCell
 */
export function parseSudoku(input: string): SudokuCell[][] {
  const lines = input.trim().split('\n').filter((line) => line.trim().length > 0);

  if (lines.length !== 9) {
    throw new Error(
      `Sudoku must have exactly 9 rows, got ${lines.length}`,
    );
  }

  const grid: SudokuCell[][] = [];

  for (let row = 0; row < 9; row++) {
    const line = lines[row];
    if (!line) throw new Error(`Missing row ${row}`);

    const cells: SudokuCell[] = [];
    let colIndex = 0;

    for (let i = 0; i < line.length && colIndex < 9; i++) {
      const char = line.charAt(i);

      // Skip whitespace
      if (/\s/.test(char)) continue;

      let isInitial = false;
      let value: SudokuValue = '';
      let solution: SudokuDigit | undefined;

      if (char === '.') {
        value = '';
      } else if (/[1-9]/.test(char)) {
        solution = char as SudokuDigit;

        // Check for `!` suffix (initial marker)
        if (i + 1 < line.length && line[i + 1] === '!') {
          isInitial = true;
          value = solution;
          i += 1; // Skip the `!`
        } else {
          value = '';
        }
      } else if (char === '!') {
        // Stray `!` without a digit
        throw new Error(
          `Unexpected '!' at row ${row}, col ${colIndex}: must follow a digit`,
        );
      } else {
        throw new Error(
          `Invalid character '${char}' at row ${row}, col ${colIndex}: expected digit, '.', or '!'`,
        );
      }

      cells.push({
        value,
        isEditable: !isInitial,
        isInitial,
        solution,
        isError: false,
        notes: [],
      });

      colIndex += 1;
    }

    if (cells.length !== 9) {
      throw new Error(
        `Row ${row} has ${cells.length} columns, expected 9`,
      );
    }

    grid.push(cells);
  }

  return grid;
}

/**
 * Export Sudoku grid to string format.
 */
export function exportSudoku(grid: SudokuCell[][]): string {
  const lines: string[] = [];

  for (const row of grid) {
    const chars: string[] = [];
    for (const cell of row) {
      if (cell.solution && !cell.isInitial) {
        chars.push(cell.solution);
      } else if (cell.value === '') {
        chars.push('.');
      } else {
        chars.push(cell.value);
        if (cell.isInitial) {
          chars.push('!');
        }
      }
    }
    lines.push(chars.join(''));
  }

  return lines.join('\n');
}
