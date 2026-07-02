/**
 * @module games/crossword/crossword-types
 * @summary Types for crossword puzzles.
 */

import type { Cell } from '../../board/board-types.js';

export type CrosswordValue = '' | string;

export interface CrosswordCell extends Cell<CrosswordValue> {
  isBlack: boolean;
  isInitial: boolean;
  solution?: string;
}

export interface CrosswordPuzzle {
  rows: CrosswordCell[][];
  rowLabels: string[];
  colCount: number;
  rowClues: string[];
  colClues: string[];
}

export interface CrosswordValidationResult {
  isComplete: boolean;
}

export type CrosswordOrientation = 'across' | 'down';
