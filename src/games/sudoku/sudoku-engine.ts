/**
 * @module games/sudoku/sudoku-engine
 * @summary Core Sudoku game engine for UI rendering and interaction.
 *
 * Encapsulates Sudoku game state, UI rendering, and keyboard navigation.
 * Can be used by any UI (web component, markdown renderer, etc.) without
 * creating circular dependencies.
 */

import type { CellCoord } from '../../board/board-types.js';
import { bindGridNavigation, gridInput } from '../grid-navigation.js';
import { Board } from '../../board/board.js';
import type { SudokuCell, SudokuDigit, SudokuEntryMode, SudokuValue } from './sudoku-types.js';
import { parseSudoku } from './sudoku-parser.js';
import { validateSudoku, getPossibleValues, isSudokuSolved } from './sudoku-rules.js';

const SUDOKU_DIGITS: SudokuDigit[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Event fired when the sudoku state changes.
 */
export interface SudokuStateChangeEvent {
  /** Action that triggered this notification. */
  kind: 'input' | 'undo' | 'redo' | 'assist';
  /** Row affected by the action, when applicable. */
  row: number;
  /** Column affected by the action, when applicable. */
  col: number;
}

/**
 * Options for creating a Sudoku engine instance.
 */
export interface SudokuEngineOptions {
  /**
   * Container element where the grid will be rendered.
   * If not provided, grid elements must be managed externally.
   */
  container?: HTMLElement;

  /**
   * Callback when state changes.
   */
  onChange?: (event: SudokuStateChangeEvent) => void;
}

/**
 * Core Sudoku game engine.
 *
 * Manages game state, renders the grid, and handles user interactions
 * (keyboard navigation, cell input).
 */
export class SudokuEngine {
  private board: Board<SudokuValue> | null = null;
  private gridElement: HTMLElement | null = null;
  private readonly onChange?: (event: SudokuStateChangeEvent) => void;
  private activeCell: { row: number; col: number } | null = null;
  private revealIncorrect = false;
  private initialPuzzle = '';
  private entryMode: SudokuEntryMode = 'game';

  constructor(options: SudokuEngineOptions = {}) {
    this.onChange = options.onChange;
  }

  /**
   * Initializes the engine with a puzzle string.
   *
   * @param puzzle - Puzzle string (9x9 cells)
   * @throws Error if puzzle format is invalid
   */
  initialize(puzzle: string): void {
    const cells = parseSudoku(puzzle);
    this.board = new Board({ rows: 9, cols: 9 }, cells);
    this.initialPuzzle = puzzle;
    this.revealIncorrect = false;
    this.activeCell = null;
    this.entryMode = 'game';
  }

  /** Restore a solver frame, including candidates removed by logical deductions. */
  displaySteps(steps: ReadonlyArray<readonly [string, 'place' | 'remove', ReadonlyArray<readonly [number, number]>]>, showInitialCandidates = false): void {
    this.initialize(this.initialPuzzle);
    if (!this.board) return;
    const excluded = new Map<number, Set<string>>();
    for (const [, kind, effects] of steps) {
      for (const [position, digit] of effects) {
        const index = position - 1;
        const value = String(digit) as SudokuDigit;
        if (kind === 'place') {
          this.board.setCell({row: Math.floor(index / 9), col: index % 9}, value);
        } else {
          const digits = excluded.get(position) ?? new Set<string>();
          digits.add(value);
          excluded.set(position, digits);
        }
      }
    }
    const current = this.getSudokuCells();
    if ((steps.length || showInitialCandidates) && current) {
      for (const [r,row] of current.entries()) {
        for (const [c,cell] of row.entries()) {
          if (cell.value) continue;
          const removed = excluded.get(9*r+c+1);
          const notes = getPossibleValues(current,r,c).filter(d => !removed?.has(d));
          this.board.setCellState({row:r,col:c},{notes});
        }
      }
    }
    if (this.gridElement) this.renderGrid(this.gridElement);
  }

  /**
   * Renders the sudoku grid into a container element.
   *
   * @param gridContainer - Element where grid cells will be rendered
   */
  renderGrid(gridContainer: HTMLElement): void {
    if (!this.board) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }

    this.gridElement = gridContainer;
    gridContainer.innerHTML = '';

    const cells = this.getSudokuCells();

    if (!cells) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cell = cells[row]?.[col];
        if (!cell) continue;

        const cellEl = document.createElement('div');
        cellEl.className = 'tp-sudoku-cell';
        if (row % 3 === 0) cellEl.classList.add('box-top');
        if (row % 3 === 2) cellEl.classList.add('box-bottom');
        if (col % 3 === 0) cellEl.classList.add('box-left');
        if (col % 3 === 2) cellEl.classList.add('box-right');

        // Check if cell is initial (non-editable)
        const isInitial = cell.isInitial;
        if (isInitial) {
          cellEl.classList.add('initial');
        }

        const isIncorrect =
          this.revealIncorrect &&
          cell.value !== '' &&
          typeof cell.solution === 'string' &&
          cell.value !== cell.solution;

        if (isIncorrect) {
          cellEl.classList.add('incorrect');
        }

        if (this.isHighlightedCell(row, col)) {
          cellEl.classList.add('current-line');
        }

        if (this.activeCell?.row === row && this.activeCell?.col === col) {
          cellEl.classList.add('current-cell');
        }

        const notes = cell.value === '' ? this.getCellNotes(cell) : [];
        if (notes.length > 0) {
          cellEl.classList.add('has-notes');
          cellEl.appendChild(this.createNotesElement(notes));
        }

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'tp-sudoku-input';
        input.value = cell.value;
        input.maxLength = 1;
        input.inputMode = 'numeric';
        input.readOnly = isInitial;
        input.dataset.row = String(row);
        input.dataset.col = String(col);
        input.setAttribute('aria-label', `Sudoku cell ${row + 1},${col + 1}`);

        input.addEventListener('click', () => {
          this.setActiveCell(row, col);
        });

        input.addEventListener('focus', () => {
          this.setActiveCell(row, col);
          if (!isInitial && input.value !== '') {
            requestAnimationFrame(() => input.select());
          }
        });

        if (!isInitial) {
          input.addEventListener('input', () => {
            this.enterDigit(row, col, input.value);
          });
        }

        cellEl.appendChild(input);
        gridContainer.appendChild(cellEl);
      }
    }

    // Attach keyboard navigation handler
    this.attachKeyboardNavigation(gridContainer);
    this.restoreActiveCellFocus();
  }

  /** Applies a typed value with the same editing and focus rules as the grid. */
  enterDigit(row: number, col: number, text: string): void {
    const target = gridInput(this.gridElement, row, col);
    if (!target || target.readOnly) return;
    let value = text.trim();

    if (value) {
      value = value.charAt(value.length - 1);
    }

    if (value && !/^[1-9]$/.test(value)) {
      target.value = '';
      value = '';
    }

    if (this.entryMode === 'note' && value !== '') {
      target.value = '';
      this.toggleNote(row, col, value as SudokuDigit);
      return;
    }

    this.setCell(row, col, value as SudokuValue);
  }

  /** Moves focus to the next editable cell along a row or column. */
  moveFocus(row: number, col: number, rowStep: number, colStep: number): void {
    if (!gridInput(this.gridElement, row, col) ||
        !Number.isInteger(rowStep) || !Number.isInteger(colStep) ||
        Math.abs(rowStep) + Math.abs(colStep) !== 1) return;
    const nextRow = (row + rowStep + 9) % 9;
    const nextCol = (col + colStep + 9) % 9;
    const next = this.findNextEditableCell(nextRow, nextCol, rowStep, colStep);
    gridInput(this.gridElement, next?.row ?? nextRow, next?.col ?? nextCol)?.focus();
  }
  /** Applies the grid's deletion rules at the given cell. */
  eraseCell(row: number, col: number): void {
    const input = gridInput(this.gridElement, row, col);
    if (!input || input.readOnly) return;
    if (this.entryMode === 'note') this.clearNotes(row, col);
    else this.setCell(row, col, '');
  }

  /**
   * Attaches keyboard navigation (arrow keys) to the grid.
   *
   * @param gridContainer - Grid container element
   */
  private attachKeyboardNavigation(gridContainer: HTMLElement): void {
    if (gridContainer.dataset.sudokuNavAttached === 'true') {
      return;
    }

    gridContainer.dataset.sudokuNavAttached = 'true';

    bindGridNavigation(gridContainer, this.moveFocus.bind(this), this.eraseCell.bind(this));
  }

  /**
   * Sets a cell value and re-renders the grid.
   *
   * @param row - Row index
   * @param col - Column index
   * @param value - New value
   */
  setCell(row: number, col: number, value: SudokuValue): void {
    if (!this.board) return;

    if (this.revealIncorrect) {
      this.revealIncorrect = false;
    }

    this.setActiveCell(row, col);
    this.board.setCellState(
      { row, col },
      { value, notes: value === '' ? this.getCellNotesAt(row, col) : [] },
    );

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'input', row, col });
  }

  /**
   * Performs undo and re-renders the grid.
   */
  undo(): void {
    if (!this.board?.canUndo()) return;

    this.board.undo();

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'undo', row: -1, col: -1 });
  }

  /**
   * Performs redo and re-renders the grid.
   */
  redo(): void {
    if (!this.board?.canRedo()) return;

    this.board.redo();

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'redo', row: -1, col: -1 });
  }

  /**
   * Gets the current board state.
   *
   * @returns Board state or null if not initialized
   */
  getState() {
    return this.board?.getState() ?? null;
  }

  /**
   * Gets validation result for the current state.
   *
   * @returns Validation result
   */
  getValidation() {
    const cells = this.getSudokuCells();
    if (!cells) return validateSudoku([]);
    const validation = validateSudoku(cells);

    return {
      ...validation,
      isComplete: validation.isValid && isSudokuSolved(cells),
    };
  }

  /**
   * Checks if undo is available.
   */
  canUndo(): boolean {
    return this.board?.canUndo() ?? false;
  }

  /**
   * Checks if redo is available.
   */
  canRedo(): boolean {
    return this.board?.canRedo() ?? false;
  }

  /** Return the current value or note entry mode. */
  getEntryMode(): SudokuEntryMode {
    return this.entryMode;
  }

  /** Switch between entering answers and candidate notes. */
  toggleEntryMode(): SudokuEntryMode {
    this.entryMode = this.entryMode === 'game' ? 'note' : 'game';
    this.onChange?.({ kind: 'assist', row: this.activeCell?.row ?? -1, col: this.activeCell?.col ?? -1 });
    return this.entryMode;
  }

  /** Count unfilled playable cells. */
  countEmptyCells(): number {
    const cells = this.getSudokuCells();
    if (!cells) return 0;

    return cells.flat().filter((cell) => cell.value === '').length;
  }

  /** Count filled cells that disagree with the solution. */
  countIncorrectCells(): number {
    return this.getIncorrectCoords().length;
  }

  /** Whether incorrect entries are highlighted. */
  isShowingIncorrectCells(): boolean {
    return this.revealIncorrect;
  }

  /**
   * Gets a hint for a specific cell.
   *
   * Returns the first possible value for the cell, or null if:
   * - Cell is already filled
   * - Cell is initial (non-editable)
   * - No valid values exist
   *
   * @param row - Row index
   * @param col - Column index
   * @returns First possible value, or null if no hint available
   */
  getHint(row: number, col: number): SudokuValue | null {
    if (!this.board) return null;

    const cells = this.getSudokuCells();
    if (!cells) return null;

    const cell = cells[row]?.[col];

    if (!cell || cell.value !== '') return null;
    if (cell.isInitial) return null;
    if (typeof cell.solution === 'string') {
      return cell.solution as SudokuValue;
    }

    const possible = getPossibleValues(cells, row, col);

    return possible.length > 0 ? (possible[0] as SudokuValue) : null;
  }

  /**
   * Sets a hint for the currently focused cell.
   *
   * @param focusedRow - Row of focused cell
   * @param focusedCol - Column of focused cell
   * @returns True if hint was applied, false otherwise
   */
  applyHint(focusedRow: number, focusedCol: number): boolean {
    const hint = this.getHint(focusedRow, focusedCol);
    if (!hint) return false;

    this.setCell(focusedRow, focusedCol, hint);
    return true;
  }

  /** Highlight entries that disagree with the solution. */
  showIncorrectCells(): boolean {
    this.revealIncorrect = true;

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return this.countIncorrectCells() > 0;
  }

  /** Erase incorrect entries. */
  clearIncorrectCells(): boolean {
    if (!this.board) return false;

    const changes = this.getIncorrectCoords().map(({ row, col }) => ({
      coord: { row, col },
      updates: { value: '' as SudokuValue },
    }));

    if (changes.length === 0) {
      return false;
    }

    const changed = this.board.setCellsState(changes, 'clear incorrect cells');
    this.revealIncorrect = false;
    this.activeCell = changes[0]?.coord ?? this.activeCell;

    if (changed && this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    if (changed) {
      this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    }

    return changed;
  }

  /** Reveal the solution at a cell. */
  showCell(row: number, col: number): boolean {
    if (!this.board) return false;

    const cells = this.getSudokuCells();
    const cell = cells?.[row]?.[col];

    if (!cell || cell.isInitial || typeof cell.solution !== 'string') {
      return false;
    }

    this.activeCell = { row, col };
    const changed = this.board.setCellState(
      { row, col },
      { value: cell.solution, notes: [] },
      'show cell',
    );

    if (changed && this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    if (changed) {
      this.onChange?.({ kind: 'assist', row, col });
    }

    return changed;
  }

  /** Reveal the full solution. */
  showSolution(): boolean {
    if (!this.board) return false;

    const cells = this.getSudokuCells();
    if (!cells) return false;

    const changes: Array<{
      coord: CellCoord;
      updates: { value: SudokuValue; notes: SudokuDigit[] };
    }> = [];

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cell = cells[row]?.[col];
        if (
          !cell ||
          cell.isInitial ||
          typeof cell.solution !== 'string' ||
          cell.value === cell.solution
        ) {
          continue;
        }

        changes.push({
          coord: { row, col },
          updates: { value: cell.solution, notes: [] },
        });
      }
    }

    if (changes.length === 0) {
      return false;
    }

    this.activeCell = changes[0]?.coord ?? this.activeCell;
    const changed = this.board.setCellsState(changes, 'show solution');

    if (changed && this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    if (changed) {
      this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    }

    return changed;
  }

  /** Restore the initial puzzle. */
  resetGame(): boolean {
    if (this.initialPuzzle === '') {
      return false;
    }

    const cells = parseSudoku(this.initialPuzzle);
    this.board = new Board({ rows: 9, cols: 9 }, cells);
    this.entryMode = 'game';
    this.revealIncorrect = false;
    this.activeCell = null;

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return true;
  }

  private getSudokuCells(): SudokuCell[][] | null {
    const state = this.board?.getState();
    return state ? (state.cells as SudokuCell[][]) : null;
  }

  private getIncorrectCoords(): Array<{ row: number; col: number }> {
    const cells = this.getSudokuCells();
    if (!cells) {
      return [];
    }

    const incorrect: Array<{ row: number; col: number }> = [];

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        const cell = cells[row]?.[col];
        if (
          cell &&
          !cell.isInitial &&
          cell.value !== '' &&
          typeof cell.solution === 'string' &&
          cell.value !== cell.solution
        ) {
          incorrect.push({ row, col });
        }
      }
    }

    return incorrect;
  }

  private setActiveCell(row: number, col: number): void {
    this.activeCell = { row, col };
    if (this.revealIncorrect) {
      this.revealIncorrect = false;
      if (this.gridElement) {
        this.renderGrid(this.gridElement);
        return;
      }
    }
    this.refreshActiveHighlights();
  }

  private isHighlightedCell(row: number, col: number): boolean {
    const active = this.activeCell;
    return !!active && (active.row === row || active.col === col);
  }

  private refreshActiveHighlights(): void {
    if (!this.gridElement) {
      return;
    }

    const cells = this.gridElement.querySelectorAll<HTMLElement>('.tp-sudoku-cell');
    for (const element of cells) {
      element.classList.remove('current-line', 'current-cell');
    }

    if (!this.activeCell) {
      return;
    }

    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (row !== this.activeCell.row && col !== this.activeCell.col) {
          continue;
        }

        const cell = this.gridElement.querySelector(
          `input[data-row="${row}"][data-col="${col}"]`,
        )?.closest('.tp-sudoku-cell') as HTMLElement | null;
        if (cell) {
          cell.classList.add('current-line');
        }
      }
    }

    const active = this.gridElement.querySelector(
      `input[data-row="${this.activeCell.row}"][data-col="${this.activeCell.col}"]`,
    )?.closest('.tp-sudoku-cell') as HTMLElement | null;

    if (active) {
      active.classList.add('current-cell');
    }
  }

  private restoreActiveCellFocus(): void {
    if (!this.gridElement || !this.activeCell) {
      return;
    }

    const input = this.gridElement.querySelector(
      `input[data-row="${this.activeCell.row}"][data-col="${this.activeCell.col}"]`,
    ) as HTMLInputElement | null;

    if (!input || input.readOnly) {
      return;
    }

    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  private findNextEditableCell(
    startRow: number,
    startCol: number,
    rowStep: number,
    colStep: number,
  ): { row: number; col: number } | null {
    const cells = this.getSudokuCells();
    if (!cells) {
      return null;
    }

    let row = startRow;
    let col = startCol;

    for (let index = 0; index < 81; index++) {
      const cell = cells[row]?.[col];
      if (cell && !cell.isInitial) {
        return { row, col };
      }

      row = (row + rowStep + 9) % 9;
      col = (col + colStep + 9) % 9;
    }

    return null;
  }

  private getCellNotes(cell: SudokuCell): SudokuDigit[] {
    return [...(cell.notes ?? [])].sort();
  }

  private getCellNotesAt(row: number, col: number): SudokuDigit[] {
    const cell = this.getSudokuCells()?.[row]?.[col];
    return cell ? this.getCellNotes(cell) : [];
  }

  private clearNotes(row: number, col: number): void {
    if (!this.board) {
      return;
    }

    const changed = this.board.setCellState({ row, col }, { notes: [] }, 'clear notes');
    if (!changed) {
      return;
    }

    this.setActiveCell(row, col);
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'input', row, col });
  }

  private toggleNote(row: number, col: number, digit: SudokuDigit): void {
    if (!this.board) {
      return;
    }

    const cell = this.getSudokuCells()?.[row]?.[col];
    if (!cell || cell.value !== '') {
      return;
    }

    if (this.revealIncorrect) {
      this.revealIncorrect = false;
    }

    const currentNotes = this.getCellNotes(cell);
    const notes = currentNotes.includes(digit)
      ? currentNotes.filter((note) => note !== digit)
      : [...currentNotes, digit].sort();
    const changed = this.board.setCellState({ row, col }, { notes }, `toggle note ${digit}`);

    if (!changed) {
      return;
    }

    this.setActiveCell(row, col);
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'input', row, col });
  }

  private createNotesElement(notes: SudokuDigit[]): HTMLElement {
    const notesEl = document.createElement('div');
    notesEl.className = 'tp-sudoku-notes';

    for (const digit of SUDOKU_DIGITS) {
      const noteEl = document.createElement('span');
      noteEl.textContent = notes.includes(digit) ? digit : '';
      notesEl.appendChild(noteEl);
    }

    return notesEl;
  }
}
