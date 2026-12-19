/**
 * @module games/binary/binary-engine
 * @summary Core binary game engine.
 */

import type { CellCoord } from '../../board/board-types.js';
import { bindGridNavigation, gridInput } from '../grid-navigation.js';
import { Board } from '../../board/board.js';
import { parseBinary } from './binary-parser.js';
import { validateBinary } from './binary-rules.js';
import type { BinaryCell, BinaryValue, BinaryValidationResult } from './binary-types.js';

/** Notification of a move in the Binary puzzle. */
export interface BinaryStateChangeEvent {
  /** Action that triggered this notification. */
  kind: 'input' | 'undo' | 'redo' | 'assist';
  /** Row affected by the action, when applicable. */
  row: number;
  /** Column affected by the action, when applicable. */
  col: number;
}

/** Callbacks for the Binary engine. */
export interface BinaryEngineOptions {
  /** Callback invoked when the game state changes. */
  onChange?: (event: BinaryStateChangeEvent) => void;
}

/** Manage moves, history and rendering for a Binary puzzle. */
export class BinaryEngine {
  private board: Board<BinaryValue> | null = null;
  private gridElement: HTMLElement | null = null;
  private readonly onChange?: (event: BinaryStateChangeEvent) => void;
  private activeCell: { row: number; col: number } | null = null;
  private revealIncorrect = false;
  /** Whether input edits candidate notes. */
  noteMode = false;
  private initialPuzzle = '';
  private suppressRestoreFocusOnce = false;

  constructor(options: BinaryEngineOptions = {}) {
    this.onChange = options.onChange;
  }

  /** Load a puzzle and prepare its initial state. */
  initialize(puzzle: string): void {
    const cells = parseBinary(puzzle);
    this.board = new Board(
      { rows: cells.length, cols: cells[0]?.length ?? 0 },
      cells,
    );
    this.initialPuzzle = puzzle;
    this.revealIncorrect = false;
    this.noteMode = false;
    this.activeCell = null;
  }

  /** Render the current cells into the grid. */
  renderGrid(gridContainer: HTMLElement): void {
    const cells = this.getBinaryCells();
    const dimensions = this.board?.getDimensions();
    if (!cells || !dimensions) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }

    this.gridElement = gridContainer;
    gridContainer.innerHTML = '';
    gridContainer.className = 'tp-binary-grid';
    gridContainer.style.gridTemplateColumns = `repeat(${dimensions.cols}, minmax(0, 1fr))`;

    const validation = this.getValidation();
    const incorrect = new Set(validation.conflicts.map(({ coord }) => `${coord.row}:${coord.col}`));

    for (let row = 0; row < dimensions.rows; row++) {
      for (let col = 0; col < dimensions.cols; col++) {
        const cell = cells[row]?.[col];
        if (!cell) continue;

        const cellEl = document.createElement('div');
        cellEl.className = 'tp-binary-cell';

        if (cell.isInitial) {
          cellEl.classList.add('initial');
        }

        if (this.revealIncorrect && incorrect.has(`${row}:${col}`)) {
          cellEl.classList.add('incorrect');
        }

        if (this.isHighlightedCell(row, col)) {
          cellEl.classList.add('current-line');
        }

        if (this.activeCell?.row === row && this.activeCell?.col === col) {
          cellEl.classList.add('current-cell');
        }

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'tp-binary-input';
        input.value = cell.value;
        input.maxLength = 1;
        input.inputMode = 'numeric';
        input.readOnly = cell.isInitial;
        input.dataset.row = String(row);
        input.dataset.col = String(col);
        input.setAttribute('aria-label', `Binary cell ${row + 1},${col + 1}`);

        input.addEventListener('click', () => {
          this.setActiveCell(row, col);
        });

        input.addEventListener('focus', () => {
          this.setActiveCell(row, col);
          if (!cell.isInitial && input.value !== '') {
            requestAnimationFrame(() => input.select());
          }
        });

        if (!cell.isInitial) {
          input.addEventListener('input', () => {
            this.enterDigit(row, col, input.value);
          });
        }

        if (!cell.value && cell.notes) {
          const notes = document.createElement('span');
          notes.className = 'tp-binary-notes';
          notes.textContent = [...cell.notes].join(' ');
          cellEl.append(notes);
        }
        cellEl.appendChild(input);
        gridContainer.appendChild(cellEl);
      }
    }

    this.attachKeyboardNavigation(gridContainer);
    this.restoreActiveCellFocus();
  }

  /** Display a prefix of a solver trace while preserving the original clues. */
  displaySteps(steps: ReadonlyArray<readonly [number, number, BinaryValue]>): void {
    this.initialize(this.initialPuzzle);
    this.board?.setCells(steps.map(([row, col, value]) => ({ coord: { row, col }, value })));
    if (this.gridElement) this.renderGrid(this.gridElement);
  }

  /** Check the current puzzle state. */
  getValidation(): BinaryValidationResult {
    const cells = this.getBinaryCells();
    if (!cells) {
      return { isValid: true, isComplete: false, conflicts: [] };
    }

    return validateBinary(cells);
  }

  /** Count unfilled playable cells. */
  countEmptyCells(): number {
    const cells = this.getBinaryCells();
    if (!cells) return 0;

    return cells.flat().filter((cell) => cell.value === '').length;
  }

  /** Count filled cells that disagree with the solution. */
  countIncorrectCells(): number {
    return this.getValidation().conflicts.length;
  }

  /** Whether incorrect entries are highlighted. */
  isShowingIncorrectCells(): boolean {
    return this.revealIncorrect;
  }

  /** Whether a previous move can be undone. */
  canUndo(): boolean {
    return this.board?.canUndo() ?? false;
  }

  /** Whether an undone move can be replayed. */
  canRedo(): boolean {
    return this.board?.canRedo() ?? false;
  }

  /** Return the selected cell coordinates or null. */
  getActiveCell(): CellCoord | null {
    return this.activeCell ? { ...this.activeCell } : null;
  }

  /** Select a cell by its row and column. */
  setActiveCell(row: number, col: number, focus = false): void {
    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    const previous = this.activeCell;
    this.activeCell = { row, col };
    this.refreshActiveHighlights();

    if (!previous || previous.row !== row || previous.col !== col) {
      this.onChange?.({ kind: 'assist', row, col });
    }

    if (focus) {
      this.focusCell(row, col);
    }
  }

  /** Enter a value at the specified position. */
  setCell(
    row: number,
    col: number,
    value: BinaryValue,
    nextActiveCell: { row: number; col: number } | null = null,
  ): void {
    if (!this.board) return;

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.activeCell = nextActiveCell ?? { row, col };
    const cell = this.board.getCell({ row, col }) as BinaryCell | null;
    if (this.noteMode && cell && !cell.value) {
      const current = cell.notes ?? '';
      const notes = !value ? '' : current.includes(value) ? current.replace(value, '') : [...current, value].sort().join('');
      this.board.setCellState({ row, col }, { notes }, 'edit notes');
    } else if (!this.noteMode) {
      this.board.setCellState({ row, col }, { value, notes: '' });
    }

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'input', row, col });
  }

  /** Revert the last move. */
  undo(): void {
    if (!this.board?.canUndo()) return;
    this.board.undo();
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'undo', row: -1, col: -1 });
  }

  /** Replay the most recently undone move. */
  redo(): void {
    if (!this.board?.canRedo()) return;
    this.board.redo();
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'redo', row: -1, col: -1 });
  }

  /** Highlight entries that disagree with the solution. */
  showIncorrectCells(): boolean {
    this.revealIncorrect = true;
    this.suppressRestoreFocusOnce = true;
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
      value: '' as BinaryValue,
    }));

    if (changes.length === 0) {
      return false;
    }

    const changed = this.board.setCells(changes, 'clear incorrect cells');
    this.revealIncorrect = false;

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

    const cells = parseBinary(this.initialPuzzle);
    this.board = new Board({ rows: cells.length, cols: cells[0]?.length ?? 0 }, cells);
    this.revealIncorrect = false;
    this.noteMode = false;
    this.activeCell = null;

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return true;
  }

  /** Reveal the solution at a cell. */
  showCell(_row: number, _col: number): boolean {
    if (!this.board) return false;

    const active = this.activeCell;
    const row = active?.row ?? _row;
    const col = active?.col ?? _col;
    const cell = this.getBinaryCells()?.[row]?.[col];
    const solution = cell?.solution;

    if (!cell || cell.isInitial || typeof solution !== 'string') {
      return false;
    }

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    const changed = this.board.setCell({ row, col }, solution, 'show box');
    this.activeCell = { row, col };

    if (changed && this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    if (changed) {
      this.onChange?.({ kind: 'assist', row, col });
    }

    return changed;
  }

  /** Reveal the full solution. */
  showSolution(resolved?: number[][]): boolean {
    if (!this.board) return false;

    const cells = this.getBinaryCells();
    if (!cells) return false;

    const changes: Array<{ coord: { row: number; col: number }; value: BinaryValue }> = [];

    for (let row = 0; row < cells.length; row++) {
      for (let col = 0; col < (cells[0]?.length ?? 0); col++) {
        const cell = cells[row]?.[col];
        const solution = resolved ? String(resolved[row]?.[col]) as BinaryValue : cell?.solution;
        if (!cell || cell.isInitial || cell.value === solution || typeof solution !== 'string') {
          continue;
        }

        changes.push({ coord: { row, col }, value: solution });
      }
    }

    if (changes.length === 0) {
      return false;
    }

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    const changed = this.board.setCells(changes, 'show solution');
    if (changed && this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    if (changed) {
      this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    }

    return changed;
  }

  private hideIncorrectCells(): void {
    this.revealIncorrect = false;
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
  }

  private getBinaryCells(): BinaryCell[][] | null {
    const state = this.board?.getState();
    return state ? (state.cells as BinaryCell[][]) : null;
  }

  private getIncorrectCoords(): Array<{ row: number; col: number }> {
    const cells = this.getBinaryCells();
    if (!cells) {
      return [];
    }

    const validation = this.getValidation();
    return validation.conflicts
      .map(({ coord }) => coord)
      .filter(({ row, col }) => !cells[row]?.[col]?.isInitial);
  }

  /** Applies a typed value with the same editing and focus rules as the grid. */
  enterDigit(row: number, col: number, text: string): void {
    const target = gridInput(this.gridElement, row, col);
    if (!target || target.readOnly) return;
    let value = text.trim();

    if (value) {
      value = value.charAt(value.length - 1);
    }

    if (value && !/^[01]$/.test(value)) {
      target.value = '';
      value = '';
    }

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.setCell(row, col, value as BinaryValue);
  }

  /** Moves focus to the next editable cell along a row or column. */
  moveFocus(row: number, col: number, rowStep: number, colStep: number): void {
    if (!gridInput(this.gridElement, row, col) ||
        !Number.isInteger(rowStep) || !Number.isInteger(colStep) ||
        Math.abs(rowStep) + Math.abs(colStep) !== 1) return;
    if (this.revealIncorrect) this.hideIncorrectCells();
    this.moveByDirection(row, col, rowStep, colStep);
  }
  /** Applies the grid's deletion rules at the given cell. */
  eraseCell(row: number, col: number, backward = false): void {
    const input = gridInput(this.gridElement, row, col);
    if (!input || (!backward && input.readOnly)) return;
    if (!backward) {
      this.setCell(row, col, '', {row, col});
      this.setActiveCell(row, col, true);
      return;
    }
    if (this.noteMode) { this.setCell(row, col, ''); return; }
    const previous = this.findNextEditableCell(row, col, 0, -1);
    if (input.value) this.setCell(row, col, '', previous);
    else if (previous) this.setCell(previous.row, previous.col, '');
    if (previous) this.focusCell(previous.row, previous.col);
  }

  private attachKeyboardNavigation(gridContainer: HTMLElement): void {
    if (gridContainer.dataset.binaryNavAttached === 'true') {
      return;
    }

    gridContainer.dataset.binaryNavAttached = 'true';

    bindGridNavigation(gridContainer, this.moveFocus.bind(this), this.eraseCell.bind(this));
  }

  private moveByDirection(row: number, col: number, rowStep: number, colStep: number): void {
    const next = this.findNextEditableCell(row, col, rowStep, colStep);
    if (!next) return;
    this.setActiveCell(next.row, next.col, true);
  }

  private findNextEditableCell(
    row: number,
    col: number,
    rowStep: number,
    colStep: number,
  ): { row: number; col: number } | null {
    const cells = this.getBinaryCells();
    const dimensions = this.board?.getDimensions();
    if (!cells || !dimensions) return null;

    let nextRow = row;
    let nextCol = col;
    for (let step = 1; step < Math.max(dimensions.rows, dimensions.cols); step++) {
      nextRow = (nextRow + rowStep + dimensions.rows) % dimensions.rows;
      nextCol = (nextCol + colStep + dimensions.cols) % dimensions.cols;
      const cell = cells[nextRow]?.[nextCol];
      if (cell && !cell.isInitial) {
        return { row: nextRow, col: nextCol };
      }
    }

    return null;
  }

  private focusCell(row: number, col: number): void {
    if (!this.gridElement) return;

    const input = this.gridElement.querySelector(
      `input[data-row="${row}"][data-col="${col}"]`,
    ) as HTMLInputElement | null;

    if (input) {
      requestAnimationFrame(() => input.focus());
    }
  }

  private refreshActiveHighlights(): void {
    if (!this.gridElement) return;

    const cells = this.gridElement.querySelectorAll<HTMLElement>('.tp-binary-cell');
    for (const element of cells) {
      element.classList.remove('current-line', 'current-cell');
    }

    if (!this.activeCell) return;

    for (const cell of this.getHighlightedCells()) {
      const td = this.gridElement.querySelector(
        `input[data-row="${cell.row}"][data-col="${cell.col}"]`,
      )?.closest('.tp-binary-cell') as HTMLElement | null;
      if (td) {
        td.classList.add('current-line');
      }
    }

    const active = this.gridElement.querySelector(
      `input[data-row="${this.activeCell.row}"][data-col="${this.activeCell.col}"]`,
    )?.closest('.tp-binary-cell') as HTMLElement | null;
    if (active) {
      active.classList.add('current-cell');
    }
  }

  private isHighlightedCell(row: number, col: number): boolean {
    return this.getHighlightedCells().some((cell) => cell.row === row && cell.col === col);
  }

  private getHighlightedCells(): Array<{ row: number; col: number }> {
    const active = this.activeCell;
    const dimensions = this.board?.getDimensions();
    if (!active || !dimensions) {
      return [];
    }

    const result: Array<{ row: number; col: number }> = [];
    const seen = new Set<string>();
    for (let row = 0; row < dimensions.rows; row++) {
      const key = `${row}:${active.col}`;
      if (!seen.has(key)) {
        result.push({ row, col: active.col });
        seen.add(key);
      }
    }

    for (let col = 0; col < dimensions.cols; col++) {
      const key = `${active.row}:${col}`;
      if (!seen.has(key)) {
        result.push({ row: active.row, col });
        seen.add(key);
      }
    }

    return result;
  }

  private restoreActiveCellFocus(): void {
    if (this.suppressRestoreFocusOnce) {
      this.suppressRestoreFocusOnce = false;
      return;
    }

    if (!this.gridElement || !this.activeCell) return;
    this.focusCell(this.activeCell.row, this.activeCell.col);
  }
}
