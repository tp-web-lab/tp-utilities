/**
 * @module games/binary/binary-types
 * @summary Type definitions for binary puzzles.
 */

import type { Cell, CellCoord } from '../../board/board-types.js';

/** Contents of a Binary cell, with an empty string for a blank. */
export type BinaryValue = '0' | '1' | '';

export interface BinaryCell extends Cell<BinaryValue> {
  /** Candidate digits recorded by the player. */
  notes?: string;
  /** Whether this cell is a given clue. */
  isInitial: boolean;
  /** Expected value at this position. */
  solution?: BinaryValue;
}

/** A cell involved in a row or column violation. */
export interface BinaryConflict {
  /** Cell involved in the conflict. */
  coord: CellCoord;
  /** Constraint violated at this position. */
  type: 'row' | 'col';
  /** Conflict category. Solution mismatches are reported as `count`. */
  reason: 'triple' | 'count';
}

/** Result of checking the Binary grid. */
export interface BinaryValidationResult {
  /** Whether the current entries satisfy the constraints. */
  isValid: boolean;
  /** Whether every cell matches its solution. */
  isComplete: boolean;
  /** Positions and constraints involved in violations. */
  conflicts: BinaryConflict[];
}
