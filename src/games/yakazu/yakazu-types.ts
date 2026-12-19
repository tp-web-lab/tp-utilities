/**
 * @module games/yakazu/yakazu-types
 * @summary Type definitions for Yakazu puzzles.
 */

import type { Cell, CellCoord } from '../../board/board-types.js';

/** Contents of a Yakazu cell, with an empty string for a blank. */
export type YakazuValue = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '';

/** Nonempty digit allowed in a playable cell. */
export type YakazuDigit = Exclude<YakazuValue, ''>;

/** Choose between entering a value and recording a candidate. */
export type YakazuEntryMode = 'game' | 'note';

export interface YakazuCell extends Cell<YakazuValue> {
  /** Whether this cell separates playable runs. */
  isBlack: boolean;
  /** Whether this cell is a given clue. */
  isInitial: boolean;
  /** Expected value at this position. */
  solution?: YakazuDigit;
  /** Candidate digits recorded by the player. */
  notes?: YakazuDigit[];
}

/** A cell involved in a row or column violation. */
export interface YakazuConflict {
  /** Cell involved in the conflict. */
  coord: CellCoord;
  /** Constraint violated at this position. */
  type: 'row' | 'col';
}

/** Result of checking the Yakazu grid. */
export interface YakazuValidationResult {
  /** Whether the current entries satisfy the constraints. */
  isValid: boolean;
  /** Whether every required cell is filled and the grid passes validation. */
  isComplete: boolean;
  /** Positions and constraints involved in violations. */
  conflicts: YakazuConflict[];
}
