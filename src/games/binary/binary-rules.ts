/**
 * @module games/binary/binary-rules
 * @summary Validation helpers for binary puzzles.
 */

import type { BinaryCell, BinaryValidationResult } from './binary-types.js';

/** Compare entered digits with the stored solution, ignoring blank cells and givens. */
export function validateBinary(cells: BinaryCell[][]): BinaryValidationResult {
  const conflicts: BinaryValidationResult['conflicts'] = [];

  for (let row = 0; row < cells.length; row++) {
    for (let col = 0; col < (cells[row]?.length ?? 0); col++) {
      const cell = cells[row]?.[col];
      if (!cell || cell.isInitial || cell.solution === undefined) {
        continue;
      }

      if (cell.value !== '' && cell.value !== cell.solution) {
        conflicts.push({ coord: { row, col }, type: 'row', reason: 'count' });
      }
    }
  }

  const isComplete = cells.flat().every(
    (cell) => cell.value !== '' && cell.solution !== undefined && cell.value === cell.solution,
  );

  return {
    isValid: conflicts.length === 0,
    isComplete,
    conflicts,
  };
}
