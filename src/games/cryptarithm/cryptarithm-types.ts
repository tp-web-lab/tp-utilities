/**
 * @module games/cryptarithm/cryptarithm-types
 * @summary Types for cryptarithm puzzles.
 */

/** Text inputs for a letter addition puzzle. */
export interface CryptarithmSpec {
  /** Addition written with letters. */
  equation: string;
  /** Corresponding numeric addition. */
  solution: string;
}

/** Parsed addition with its letter assignments. */
export interface CryptarithmPuzzle {
  /** Symbolic addition. */
  equation: string;
  /** Numeric addition. */
  solution: string;
  /** Words on the left of the equals sign. */
  addends: string[];
  /** Word on the right of the equals sign. */
  result: string;
  /** Numeric strings corresponding to the addends. */
  solutionAddends: string[];
  /** Numeric string corresponding to the sum. */
  solutionResult: string;
  /** Distinct letters in the puzzle. */
  letters: string[];
  /** Letters subject to the leading-zero rule. */
  leadingLetters: string[];
  /** Expected digit for each letter. */
  solutionByLetter: Record<string, string>;
  /** Letters whose digits are given at the start. */
  initialLetters: string[];
}

/** Checks on the current digit assignments. */
export interface CryptarithmValidationResult {
  /** Whether every letter has a digit. */
  isComplete: boolean;
  /** Whether the completed assignment solves the puzzle. */
  isSolved: boolean;
  /** Whether multiple letters share a digit. */
  hasDuplicateDigits: boolean;
  /** Whether a leading letter has digit zero. */
  hasLeadingZero: boolean;
  /** Whether the assigned addends equal the assigned sum. */
  equationMatches: boolean;
}
