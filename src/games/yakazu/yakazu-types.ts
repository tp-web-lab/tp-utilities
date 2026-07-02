/**
 * @module games/yakazu/yakazu-types
 * @summary Type definitions for Yakazu puzzles.
 */

import type { Cell } from '../../board/board-types.js';

export type YakazuValue = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '';

export type YakazuDigit = Exclude<YakazuValue, ''>;

export type YakazuEntryMode = 'game' | 'note';

export interface YakazuCell extends Cell<YakazuValue> {
  isBlack: boolean;
  isInitial: boolean;
  solution?: YakazuDigit;
  notes?: YakazuDigit[];
}

export interface YakazuConflict {
  coord: { row: number; col: number };
  type: 'row' | 'col';
}

export interface YakazuValidationResult {
  isValid: boolean;
  isComplete: boolean;
  conflicts: YakazuConflict[];
}
