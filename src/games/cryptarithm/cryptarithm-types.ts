/**
 * @module games/cryptarithm/cryptarithm-types
 * @summary Types for cryptarithm puzzles.
 */

export interface CryptarithmSpec {
  equation: string;
  solution: string;
}

export interface CryptarithmPuzzle {
  equation: string;
  solution: string;
  addends: string[];
  result: string;
  solutionAddends: string[];
  solutionResult: string;
  letters: string[];
  leadingLetters: string[];
  solutionByLetter: Record<string, string>;
  initialLetters: string[];
}

export interface CryptarithmValidationResult {
  isComplete: boolean;
  isSolved: boolean;
  hasDuplicateDigits: boolean;
  hasLeadingZero: boolean;
  equationMatches: boolean;
}
