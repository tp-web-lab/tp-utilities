/**
 * @module games/crossword/crossword-types
 * @summary Types for crossword puzzles.
 */

import type { Cell } from '../../board/board-types.js';

/** Contents of a Crossword cell, with an empty string for a blank. */
export type CrosswordValue = '' | string;

export interface CrosswordCell extends Cell<CrosswordValue> {
  /** Whether this cell separates playable runs. */
  isBlack: boolean;
  /** Whether this cell is a given clue. */
  isInitial: boolean;
  /** Expected value at this position. */
  solution?: string;
}

/** Parsed grid and its across and down clues. */
export interface CrosswordPuzzle {
  /** Grid contents in row order. */
  rows: CrosswordCell[][];
  /** Labels identifying the grid rows. */
  rowLabels: string[];
  /** Number of grid columns. */
  colCount: number;
  /** Across clues indexed by row. */
  rowClues: string[];
  /** Down clues indexed by column. */
  colClues: string[];
}

/** Result of checking the Crossword grid. */
export interface CrosswordValidationResult {
  /** Whether every required cell is filled and the grid passes validation. */
  isComplete: boolean;
}

/** Direction in which a word is entered. */
export type CrosswordOrientation = 'across' | 'down';
