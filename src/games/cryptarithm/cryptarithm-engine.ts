/**
 * @module games/cryptarithm/cryptarithm-engine
 * @summary Core engine for cryptarithm puzzles.
 */

import { parseCryptarithm } from './cryptarithm-parser.js';
import type {
  CryptarithmPuzzle,
  CryptarithmValidationResult,
} from './cryptarithm-types.js';

/** Callbacks for the Cryptarithm engine. */
export interface CryptarithmEngineOptions {
  /** Callback invoked when the game state changes. */
  onChange?: () => void;
}

type AssignmentMap = Record<string, string>;

/** Manage moves, history and rendering for a Cryptarithm puzzle. */
export class CryptarithmEngine {
  private readonly onChange?: () => void;
  private puzzle: CryptarithmPuzzle | null = null;
  private boardElement: HTMLElement | null = null;
  private assignments: AssignmentMap = {};
  private history: AssignmentMap[] = [];
  private historyIndex = 0;
  private showingIncorrect = false;
  private activeLetter: string | null = null;

  constructor(options: CryptarithmEngineOptions = {}) {
    this.onChange = options.onChange;
  }

  /** Load a puzzle and prepare its initial state. */
  initialize(equation: string, solution: string): void {
    this.puzzle = parseCryptarithm(equation, solution);
    this.assignments = cloneAssignments(this.getInitialAssignments());
    this.history = [cloneAssignments(this.assignments)];
    this.historyIndex = 0;
    this.showingIncorrect = false;
    this.activeLetter = this.getFirstEditableLetter();
  }

  /** Render the equation and letter assignments. */
  renderBoard(container: HTMLElement): void {
    this.boardElement = container;
    this.rerenderBoard(false);
  }

  /** Whether a previous move can be undone. */
  canUndo(): boolean {
    return this.historyIndex > 0;
  }

  /** Whether an undone move can be replayed. */
  canRedo(): boolean {
    return this.historyIndex < this.history.length - 1;
  }

  /** Revert the last move. */
  undo(): void {
    if (!this.canUndo()) {
      return;
    }

    this.historyIndex -= 1;
    this.assignments = cloneAssignments(this.history[this.historyIndex]);
    this.rerenderBoard(true);
    this.onChange?.();
  }

  /** Replay the most recently undone move. */
  redo(): void {
    if (!this.canRedo()) {
      return;
    }

    this.historyIndex += 1;
    this.assignments = cloneAssignments(this.history[this.historyIndex]);
    this.rerenderBoard(true);
    this.onChange?.();
  }

  /** Restore the initial puzzle. */
  resetGame(): boolean {
    if (!this.puzzle) {
      return false;
    }

    this.assignments = cloneAssignments(this.getInitialAssignments());
    this.history = [cloneAssignments(this.assignments)];
    this.historyIndex = 0;
    this.showingIncorrect = false;
    this.activeLetter = this.getFirstEditableLetter();
    this.rerenderBoard(false);
    this.onChange?.();
    return true;
  }

  /** Return the currently selected letter. */
  getActiveLetter(): string | null {
    return this.activeLetter;
  }

  /** Select the letter to edit. */
  setActiveLetter(letter: string | null, restoreFocus = false): void {
    if (this.activeLetter === letter) {
      return;
    }

    this.activeLetter = letter;
    if (this.showingIncorrect) {
      this.showingIncorrect = false;
    }
    this.rerenderBoard(restoreFocus);
    this.onChange?.();
  }

  /** Assign a digit to a letter. */
  setAssignment(letter: string, value: string): boolean {
    if (!this.puzzle || !this.puzzle.letters.includes(letter) || this.puzzle.initialLetters.includes(letter)) {
      return false;
    }

    const sanitized = value === '' ? '' : value.charAt(value.length - 1);
    if (sanitized !== '' && !/^\d$/.test(sanitized)) {
      return false;
    }

    if ((this.assignments[letter] ?? '') === sanitized) {
      return false;
    }

    const next = cloneAssignments(this.assignments);
    if (sanitized === '') {
      delete next[letter];
    } else {
      next[letter] = sanitized;
    }

    this.assignments = next;
    this.pushHistory(next);
    this.rerenderBoard(true);
    this.onChange?.();
    return true;
  }

  /** Highlight digits that disagree with the solution. */
  showIncorrectAssignments(): boolean {
    this.showingIncorrect = true;
    this.rerenderBoard(false);
    this.onChange?.();
    return this.countIncorrectLetters() > 0;
  }

  /** Remove highlighting without changing assignments. */
  hideIncorrectAssignments(): boolean {
    if (!this.showingIncorrect) {
      return false;
    }

    this.showingIncorrect = false;
    this.rerenderBoard(false);
    this.onChange?.();
    return true;
  }

  /** Whether incorrect digits are highlighted. */
  isShowingIncorrectAssignments(): boolean {
    return this.showingIncorrect;
  }

  /** Erase assignments that disagree with the solution. */
  clearIncorrectAssignments(): boolean {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return false;
    }

    const next = cloneAssignments(this.assignments);
    let changed = false;

    for (const letter of puzzle.letters) {
      const current = next[letter];
      if (current !== undefined && current !== puzzle.solutionByLetter[letter]) {
        if (puzzle.initialLetters.includes(letter)) {
          continue;
        }
        delete next[letter];
        changed = true;
      }
    }

    if (!changed) {
      return false;
    }

    this.assignments = next;
    this.pushHistory(next);
    this.showingIncorrect = false;
    this.rerenderBoard(true);
    this.onChange?.();
    return true;
  }

  /** Reveal the digit for one letter. */
  showLetter(letter = this.activeLetter): boolean {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return false;
    }

    const targetLetter =
      letter && puzzle.letters.includes(letter) && !puzzle.initialLetters.includes(letter)
        ? letter
        : puzzle.letters.find(
            (current) =>
              !puzzle.initialLetters.includes(current)
              && this.assignments[current] !== puzzle.solutionByLetter[current],
          ) ?? null;

    if (!targetLetter) {
      return false;
    }

    return this.setAssignment(targetLetter, puzzle.solutionByLetter[targetLetter] ?? '');
  }

  /** Reveal the full solution. */
  showSolution(): boolean {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return false;
    }

    const next = {
      ...cloneAssignments(this.getInitialAssignments()),
      ...cloneAssignments(puzzle.solutionByLetter),
    };
    if (areAssignmentsEqual(this.assignments, next, puzzle.letters)) {
      return false;
    }

    this.assignments = next;
    this.pushHistory(next);
    this.showingIncorrect = false;
    this.rerenderBoard(false);
    this.onChange?.();
    return true;
  }

  /** Count letters without a digit. */
  countEmptyLetters(): number {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return 0;
    }

    return puzzle.letters.filter(
      (letter) => !puzzle.initialLetters.includes(letter) && (this.assignments[letter] ?? '') === '',
    ).length;
  }

  /** Count assigned digits that disagree with the solution. */
  countIncorrectLetters(): number {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return 0;
    }

    return puzzle.letters.filter((letter) => {
      const value = this.assignments[letter];
      return (
        !puzzle.initialLetters.includes(letter)
        && value !== undefined
        && value !== ''
        && value !== puzzle.solutionByLetter[letter]
      );
    }).length;
  }

  /** Check the current puzzle state. */
  getValidation(): CryptarithmValidationResult {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return {
        isComplete: false,
        isSolved: false,
        hasDuplicateDigits: false,
        hasLeadingZero: false,
        equationMatches: false,
      };
    }

    const digits = puzzle.letters
      .map((letter) => this.assignments[letter] ?? '')
      .filter((digit) => digit !== '');
    const uniqueDigits = new Set(digits);
    const hasDuplicateDigits = uniqueDigits.size !== digits.length;
    const hasLeadingZero = puzzle.leadingLetters.some((letter) => this.assignments[letter] === '0');
    const isComplete = puzzle.letters.every((letter) => (this.assignments[letter] ?? '') !== '');
    const equationMatches = isComplete
      && !hasLeadingZero
      && puzzle.addends.reduce((total, term) => total + BigInt(this.resolveTerm(term)), 0n)
        === BigInt(this.resolveTerm(puzzle.result));
    const isSolved = isComplete
      && !hasDuplicateDigits
      && !hasLeadingZero
      && equationMatches
      && puzzle.letters.every((letter) => this.assignments[letter] === puzzle.solutionByLetter[letter]);

    return {
      isComplete,
      isSolved,
      hasDuplicateDigits,
      hasLeadingZero,
      equationMatches,
    };
  }

  private rerenderBoard(restoreFocus: boolean): void {
    const puzzle = this.puzzle;
    const boardElement = this.boardElement;
    if (!puzzle || !boardElement) {
      return;
    }

    const maxLength = Math.max(
      puzzle.result.length,
      ...puzzle.addends.map((term) => term.length),
    );

    const rows = puzzle.addends.map((term, index) =>
      this.renderEquationRow(term, maxLength, index === 0 ? '' : '+'),
    );
    const resultRow = this.renderEquationRow(puzzle.result, maxLength, '=');
    const preview = `${puzzle.addends.map((term) => this.resolveTerm(term, '_')).join(' + ')} = ${this.resolveTerm(puzzle.result, '_')}`;

    const assignments = puzzle.letters
      .map((letter) => {
        const value = this.assignments[letter] ?? '';
        const classes = ['tp-cryptarithm-assignment'];
        if (this.activeLetter === letter) {
          classes.push('current-letter');
        }
        if (puzzle.initialLetters.includes(letter)) {
          classes.push('initial');
        }
        if (this.showingIncorrect && value !== '' && value !== puzzle.solutionByLetter[letter]) {
          classes.push('incorrect');
        }

        return `
          <label class="${classes.join(' ')}">
            <span class="tp-cryptarithm-assignment-label">${letter}</span>
            <input
              class="tp-cryptarithm-assignment-input"
              type="text"
              inputmode="numeric"
              maxlength="1"
              data-letter="${letter}"
              value="${escapeHtml(value)}"
              ${puzzle.initialLetters.includes(letter) ? 'readonly' : ''}
              aria-label="Digit for ${letter}"
            >
          </label>
        `;
      })
      .join('');

    boardElement.innerHTML = `
      <div class="tp-cryptarithm-equation" style="--tp-cryptarithm-cols: ${maxLength};">
        ${rows.join('')}
        <div class="tp-cryptarithm-result-separator"></div>
        ${resultRow}
      </div>
      <div class="tp-cryptarithm-preview">${escapeHtml(preview)}</div>
      <div class="tp-cryptarithm-assignments">${assignments}</div>
    `;

    for (const input of boardElement.querySelectorAll<HTMLInputElement>('.tp-cryptarithm-assignment-input')) {
      input.addEventListener('focus', () => {
        const letter = input.dataset.letter ?? null;
        this.setActiveLetter(letter, true);
      });

      input.addEventListener('click', () => {
        const letter = input.dataset.letter ?? null;
        this.setActiveLetter(letter, true);
      });

      input.addEventListener('input', () => {
        const letter = input.dataset.letter ?? '';
        if (puzzle.initialLetters.includes(letter)) {
          input.value = this.assignments[letter] ?? '';
          return;
        }
        const raw = input.value.trim();
        const nextValue = raw === '' ? '' : raw.charAt(raw.length - 1);
        if (!/^\d?$/.test(nextValue)) {
          input.value = '';
          this.setAssignment(letter, '');
          return;
        }
        this.setAssignment(letter, nextValue);
      });

      input.addEventListener('keydown', (event) => {
        const letter = input.dataset.letter ?? '';
        const index = puzzle.letters.indexOf(letter);
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          const previous = puzzle.letters.at((index - 1 + puzzle.letters.length) % puzzle.letters.length) ?? null;
          this.setActiveLetter(previous, true);
        } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          const next = puzzle.letters.at((index + 1) % puzzle.letters.length) ?? null;
          this.setActiveLetter(next, true);
        } else if (event.key === 'Delete') {
          event.preventDefault();
          this.setAssignment(letter, '');
        }
      });
    }

    if (restoreFocus && this.activeLetter) {
      const activeInput = boardElement.querySelector<HTMLInputElement>(
        `.tp-cryptarithm-assignment-input[data-letter="${this.activeLetter}"]`,
      );
      activeInput?.focus();
      if (activeInput && activeInput.value !== '') {
        activeInput.select();
      }
    }
  }

  private renderEquationRow(term: string, maxLength: number, operator: string): string {
    const padding = maxLength - term.length;
    const spacerCells = Array.from({ length: padding }, () => '<div class="tp-cryptarithm-spacer"></div>').join('');
    const letterCells = term
      .split('')
      .map((letter) => {
        const digit = this.assignments[letter] ?? '';
        const classes = ['tp-cryptarithm-char'];
        if (letter === this.activeLetter) {
          classes.push('current-letter');
        }

        return `
          <div class="${classes.join(' ')}">
            <span class="tp-cryptarithm-char-symbol">${letter}</span>
            <span class="tp-cryptarithm-char-digit">${escapeHtml(digit || ' ')}</span>
          </div>
        `;
      })
      .join('');

    return `
      <div class="tp-cryptarithm-equation-row">
        <span class="tp-cryptarithm-operator">${escapeHtml(operator)}</span>
        ${spacerCells}
        ${letterCells}
      </div>
    `;
  }

  private resolveTerm(term: string, missing = ''): string {
    return term
      .split('')
      .map((letter) => this.assignments[letter] ?? missing)
      .join('');
  }

  private pushHistory(assignments: AssignmentMap): void {
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(cloneAssignments(assignments));
    this.historyIndex = this.history.length - 1;
  }

  private getInitialAssignments(): AssignmentMap {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return {};
    }

    const initialAssignments: AssignmentMap = {};
    for (const letter of puzzle.initialLetters) {
      const value = puzzle.solutionByLetter[letter];
      if (value !== undefined) {
        initialAssignments[letter] = value;
      }
    }

    return initialAssignments;
  }

  private getFirstEditableLetter(): string | null {
    const puzzle = this.puzzle;
    if (!puzzle) {
      return null;
    }

    return puzzle.letters.find((letter) => !puzzle.initialLetters.includes(letter)) ?? puzzle.letters[0] ?? null;
  }
}

function cloneAssignments(assignments: AssignmentMap | undefined): AssignmentMap {
  return { ...(assignments ?? {}) };
}

function areAssignmentsEqual(
  left: AssignmentMap,
  right: AssignmentMap,
  letters: string[],
): boolean {
  return letters.every((letter) => (left[letter] ?? '') === (right[letter] ?? ''));
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
