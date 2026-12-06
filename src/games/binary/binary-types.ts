/**
 * @module games/binary/binary-types
 * @summary Type definitions for binary puzzles.
 */

import type { Cell } from '../../board/board-types.js';

export type BinaryValue = '0' | '1' | '';

export interface BinaryCell extends Cell<BinaryValue> {
  notes?: string;
  isInitial: boolean;
  solution?: BinaryValue;
}

export interface BinaryConflict {
  coord: { row: number; col: number };
  type: 'row' | 'col';
  reason: 'triple' | 'count';
}

export interface BinaryValidationResult {
  isValid: boolean;
  isComplete: boolean;
  conflicts: BinaryConflict[];
}
