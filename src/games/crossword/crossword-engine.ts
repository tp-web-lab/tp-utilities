/**
 * @module games/crossword/crossword-engine
 * @summary Core crossword game engine.
 */

import type { CellCoord } from '../../board/board-types.js';
import { bindGridNavigation, gridInput } from '../grid-navigation.js';
import { Board } from '../../board/board.js';
import { parseCrossword } from './crossword-parser.js';
import type {
  CrosswordCell,
  CrosswordOrientation,
  CrosswordPuzzle,
  CrosswordValue,
  CrosswordValidationResult,
} from './crossword-types.js';

/** Notification of a move in the Crossword puzzle. */
export interface CrosswordStateChangeEvent {
  /** Action that triggered this notification. */
  kind: 'input' | 'undo' | 'redo' | 'assist';
  /** Row affected by the action, when applicable. */
  row: number;
  /** Column affected by the action, when applicable. */
  col: number;
}

/** Callbacks for the Crossword engine. */
export interface CrosswordEngineOptions {
  /** Callback invoked when the game state changes. */
  onChange?: (event: CrosswordStateChangeEvent) => void;
}

/** One segment of a clue separated by black squares. */
export interface CrosswordCluePosition {
  /** Row label or column number. */
  key: string;
  /** Zero-based segment within that row or column. */
  partIndex: number;
}

/** Clues crossing the current cell, ordered by direction of play. */
export interface CrosswordActiveClues {
  /** Horizontal clue information. */
  across: CrosswordCluePosition | null;
  /** Vertical clue information. */
  down: CrosswordCluePosition | null;
  /** Current direction of play. */
  primary: CrosswordOrientation;
  /** Direction perpendicular to the current word. */
  secondary: CrosswordOrientation;
}

/** Manage moves, history and rendering for a Crossword puzzle. */
export class CrosswordEngine {
  private board: Board<CrosswordValue> | null = null;
  private gridElement: HTMLElement | null = null;
  private readonly onChange?: (event: CrosswordStateChangeEvent) => void;
  private puzzle: CrosswordPuzzle | null = null;
  private initialPuzzle = '';
  private revealIncorrect = false;
  private activeCell: { row: number; col: number } | null = null;
  private orientation: CrosswordOrientation = 'across';
  private silentBlackCells = false;
  private suppressRestoreFocusOnce = false;

  private getModeToggleIcon(): string {
    return this.orientation === 'across' ? '↔' : '↕';
  }

  constructor(options: CrosswordEngineOptions = {}) {
    this.onChange = options.onChange;
  }

  /** Load a puzzle and prepare its initial state. */
  initialize(puzzleInput: string, options: { silent?: boolean } = {}): void {
    const puzzle = parseCrossword(puzzleInput);

    if (options.silent === true) {
      for (const row of puzzle.rows) {
        for (const cell of row) {
          if (cell.isBlack) {
            cell.isEditable = true;
          }
        }
      }
    }

    this.puzzle = puzzle;
    this.board = new Board(
      { rows: puzzle.rows.length, cols: puzzle.colCount },
      puzzle.rows,
    );
    this.initialPuzzle = puzzleInput;
    this.silentBlackCells = options.silent === true;
    this.revealIncorrect = false;
    this.activeCell = null;
    this.orientation = 'across';
  }

  /** Render the current cells into the grid. */
  renderGrid(gridContainer: HTMLElement): void {
    const puzzle = this.puzzle;
    const cells = this.getCells();

    if (!puzzle || !cells) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }

    this.gridElement = gridContainer;
    gridContainer.innerHTML = '';

    const table = document.createElement('table');
    table.className = 'tp-crossword-table';

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const corner = document.createElement('th');
    corner.className = 'tp-crossword-corner';
    const modeToggle = document.createElement('button');
    modeToggle.type = 'button';
    modeToggle.className = 'tp-crossword-mode-toggle';
    modeToggle.textContent = this.getModeToggleIcon();
    modeToggle.setAttribute('aria-label', `Switch mode (current: ${this.orientation})`);
    modeToggle.title = `Mode: ${this.orientation}`;
    modeToggle.addEventListener('click', (event) => {
      event.preventDefault();
      const active = this.activeCell ? { ...this.activeCell } : null;
      this.toggleOrientation();
      if (active) {
        this.focusCell(active.row, active.col, false);
      }
    });
    corner.appendChild(modeToggle);
    headerRow.appendChild(corner);

    for (let col = 0; col < puzzle.colCount; col++) {
      const th = document.createElement('th');
      th.className = 'tp-crossword-col-label';
      th.textContent = String(col + 1);
      headerRow.appendChild(th);
    }

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');

    for (let row = 0; row < cells.length; row++) {
      const tr = document.createElement('tr');
      const rowLabel = document.createElement('th');
      rowLabel.className = 'tp-crossword-row-label';
      rowLabel.textContent = puzzle.rowLabels[row] ?? String.fromCharCode(65 + row);
      tr.appendChild(rowLabel);

      for (let col = 0; col < puzzle.colCount; col++) {
        const cell = cells[row]?.[col];
        if (!cell) continue;

        const td = document.createElement('td');
        td.className = 'tp-crossword-cell';
        if (cell.isBlack) td.classList.add('black');
        if (cell.isInitial) td.classList.add('initial');
        if (
          this.revealIncorrect &&
          !cell.isBlack &&
          cell.value !== '' &&
          typeof cell.solution === 'string' &&
          cell.value !== cell.solution
        ) {
          td.classList.add('incorrect');
        }

        if (cell.isBlack && this.silentBlackCells) {
          td.classList.add('silent-black');
        }

        if (cell.isBlack) {
          td.addEventListener('click', () => {
            this.clearActiveCell();
          });
        }

        const highlightRole = this.getHighlightRole(row, col);
        if (highlightRole === 'primary') {
          td.classList.add('current-word-primary');
        } else if (highlightRole === 'secondary') {
          td.classList.add('current-word-secondary');
        }
        if (this.activeCell?.row === row && this.activeCell?.col === col) {
          td.classList.add('current-cell');
        }

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'tp-crossword-input';
        input.value = cell.value;
        input.maxLength = 1;
        input.dataset.row = String(row);
        input.dataset.col = String(col);
        input.readOnly = cell.isInitial || (cell.isBlack && !this.silentBlackCells);
        input.setAttribute('aria-label', `Crossword cell ${row + 1},${col + 1}`);

        if (cell.isBlack && !this.silentBlackCells) {
          input.tabIndex = -1;
        }

        if (!cell.isBlack || this.silentBlackCells) {
          input.addEventListener('click', () => {
            this.handleUserNavigation(row, col);
          });

          input.addEventListener('focus', () => {
            this.setActiveCell(row, col);
            if (!input.readOnly && input.value !== '') {
              requestAnimationFrame(() => input.select());
            }
          });
        }

        if (!input.readOnly) {
          input.addEventListener('dblclick', () => {
            this.toggleOrientation();
          });

          input.addEventListener('input', () => {
            this.enterLetter(row, col, input.value);
          });
        }

        td.appendChild(input);
        tr.appendChild(td);
      }

      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    gridContainer.appendChild(table);
    this.attachKeyboardNavigation(gridContainer);
    this.restoreActiveCellFocus();
  }

  /** Return the current direction of play. */
  getOrientation(): CrosswordOrientation {
    return this.orientation;
  }

  /** Whether black squares are editable in silent mode. */
  isSilent(): boolean {
    return this.silentBlackCells;
  }

  /** Return the selected cell coordinates or null. */
  getActiveCell(): CellCoord | null {
    if (!this.activeCell) {
      return null;
    }

    return { ...this.activeCell };
  }

  /** Return the clues crossing the selected cell, if any. */
  getActiveClues(): CrosswordActiveClues | null {
    const active = this.activeCell;
    const puzzle = this.puzzle;
    if (!active || !puzzle) {
      return null;
    }

    const acrossKey = (puzzle.rowLabels[active.row] ?? String.fromCharCode(65 + active.row)).toUpperCase();
    const downKey = String(active.col + 1);

    if (this.silentBlackCells) {
      return {
        across: { key: acrossKey, partIndex: this.getAcrossWordPartIndex(active.row, active.col) },
        down: { key: downKey, partIndex: this.getDownWordPartIndex(active.row, active.col) },
        primary: this.orientation,
        secondary: this.orientation === 'across' ? 'down' : 'across',
      };
    }

    const acrossLength = this.getAcrossWordLength(active.row, active.col);
    const downLength = this.getDownWordLength(active.row, active.col);

    return {
      across: acrossLength > 1 ? { key: acrossKey, partIndex: this.getAcrossWordPartIndex(active.row, active.col) } : null,
      down: downLength > 1 ? { key: downKey, partIndex: this.getDownWordPartIndex(active.row, active.col) } : null,
      primary: this.orientation,
      secondary: this.orientation === 'across' ? 'down' : 'across',
    };
  }

  /** Switch between across and down. */
  toggleOrientation(): CrosswordOrientation {
    this.orientation = this.orientation === 'across' ? 'down' : 'across';
    this.updateModeToggleButton();
    this.refreshActiveHighlights();
    this.onChange?.({ kind: 'assist', row: this.activeCell?.row ?? -1, col: this.activeCell?.col ?? -1 });
    return this.orientation;
  }

  /** Select a cell by its row and column. */
  setActiveCell(row: number, col: number, focus = false): void {
    const previous = this.activeCell;
    this.activeCell = { row, col };
    this.refreshActiveHighlights();
    if (!previous || previous.row !== row || previous.col !== col) {
      this.onChange?.({ kind: 'assist', row, col });
    }

    if (focus && this.gridElement) {
      this.focusCell(row, col, true);
    }
  }

  /** Remove the current selection. */
  clearActiveCell(): void {
    if (!this.activeCell) {
      return;
    }

    this.activeCell = null;
    this.refreshActiveHighlights();
    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
  }

  /** Enter a value at the specified position. */
  setCell(row: number, col: number, value: CrosswordValue): void {
    if (!this.board) return;

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.activeCell = { row, col };
    this.board.setCell({ row, col }, value);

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

  /** Whether a previous move can be undone. */
  canUndo(): boolean {
    return this.board?.canUndo() ?? false;
  }

  /** Whether an undone move can be replayed. */
  canRedo(): boolean {
    return this.board?.canRedo() ?? false;
  }

  /** Count unfilled playable cells. */
  countEmptyCells(): number {
    const cells = this.getCells();
    if (!cells) return 0;
    return cells
      .flat()
      .filter((cell) => (this.silentBlackCells ? true : !cell.isBlack) && cell.value === '')
      .length;
  }

  /** Count filled cells that disagree with the solution. */
  countIncorrectCells(): number {
    return this.getIncorrectCoords().length;
  }

  /** Whether incorrect entries are highlighted. */
  isShowingIncorrectCells(): boolean {
    return this.revealIncorrect;
  }

  /** Check the current puzzle state. */
  getValidation(): CrosswordValidationResult {
    return { isComplete: this.countEmptyCells() === 0 && this.countIncorrectCells() === 0 };
  }

  /** Highlight entries that disagree with the solution. */
  showIncorrectCells(): boolean {
    this.revealIncorrect = true;
    if (this.gridElement) this.renderGrid(this.gridElement);
    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return this.countIncorrectCells() > 0;
  }

  /** Remove error highlighting without changing entries. */
  hideIncorrectCells(): boolean {
    if (!this.revealIncorrect) return false;
    this.revealIncorrect = false;
    if (this.gridElement) this.renderGrid(this.gridElement);
    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return true;
  }

  /** Erase incorrect entries. */
  clearIncorrectCells(): boolean {
    if (!this.board) return false;
    const changes = this.getIncorrectCoords().map(({ row, col }) => ({
      coord: { row, col },
      value: '' as CrosswordValue,
    }));

    if (changes.length === 0) return false;
    const changed = this.board.setCells(changes, 'clear incorrect');
    this.revealIncorrect = false;
    this.activeCell = changes[0]?.coord ?? this.activeCell;

    if (changed && this.gridElement) this.renderGrid(this.gridElement);
    if (changed) this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return changed;
  }

  /** Reveal the solution at a cell. */
  showCell(row: number, col: number): boolean {
    if (!this.board) return false;
    const cells = this.getCells();
    const cell = cells?.[row]?.[col];
    if (!cell || cell.isBlack || cell.isInitial || typeof cell.solution !== 'string') {
      return false;
    }

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.activeCell = { row, col };
    const changed = this.board.setCell({ row, col }, cell.solution, 'show cell');
    if (changed && this.gridElement) this.renderGrid(this.gridElement);
    if (changed) this.onChange?.({ kind: 'assist', row, col });
    return changed;
  }

  /** Reveal the active word in the current direction. */
  showWord(row: number, col: number): boolean {
    if (!this.board) return false;
    const cells = this.getCells();
    if (!cells) return false;
    const cell = cells[row]?.[col];
    if (!cell || cell.isBlack) return false;

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.activeCell = { row, col };
    const changes: Array<{ coord: { row: number; col: number }; value: CrosswordValue }> = [];
    for (const current of this.getCurrentWordCells()) {
      const wordCell = cells[current.row]?.[current.col];
      if (
        !wordCell ||
        wordCell.isBlack ||
        wordCell.isInitial ||
        typeof wordCell.solution !== 'string' ||
        wordCell.value === wordCell.solution
      ) {
        continue;
      }

      changes.push({
        coord: { row: current.row, col: current.col },
        value: wordCell.solution,
      });
    }

    if (changes.length === 0) return false;
    this.activeCell = changes[0]?.coord ?? this.activeCell;
    const changed = this.board.setCells(changes, 'show word');
    if (changed && this.gridElement) this.renderGrid(this.gridElement);
    if (changed) this.onChange?.({ kind: 'assist', row, col });
    return changed;
  }

  /** Reveal the full solution. */
  showSolution(): boolean {
    if (!this.board) return false;
    const cells = this.getCells();
    if (!cells) return false;

    const changes: Array<{ coord: { row: number; col: number }; value: CrosswordValue }> = [];
    for (let row = 0; row < cells.length; row++) {
      for (let col = 0; col < (cells[0]?.length ?? 0); col++) {
        const cell = cells[row]?.[col];
        if (!cell || cell.isBlack || cell.isInitial || typeof cell.solution !== 'string' || cell.value === cell.solution) {
          continue;
        }

        changes.push({ coord: { row, col }, value: cell.solution });
      }
    }

    if (changes.length === 0) return false;
    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }
    this.activeCell = changes[0]?.coord ?? this.activeCell;
    const changed = this.board.setCells(changes, 'show solution');
    if (changed && this.gridElement) this.renderGrid(this.gridElement);
    if (changed) this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return changed;
  }

  /** Restore the initial puzzle. */
  resetGame(): boolean {
    if (this.initialPuzzle === '') return false;
    this.initialize(this.initialPuzzle, { silent: this.silentBlackCells });
    if (this.gridElement) this.renderGrid(this.gridElement);
    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return true;
  }

  /** Return clue lists grouped by direction. */
  getClues(): {
    /** Horizontal clue information. */
    across: string[];
    /** Vertical clue information. */
    down: string[];
  } {
    return {
      across: this.puzzle?.rowClues ?? [],
      down: this.puzzle?.colClues ?? [],
    };
  }

  /** Applies a typed value with the same editing and focus rules as the grid. */
  enterLetter(row: number, col: number, text: string): void {
    const target = gridInput(this.gridElement, row, col);
    if (!target || target.readOnly) return;
    const raw = text.trim();
    const lastChar = raw === '' ? '' : raw.charAt(raw.length - 1);
    const value =
      lastChar === ''
        ? ''
        : this.silentBlackCells && lastChar === '#'
          ? '#'
          : lastChar
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toUpperCase();

    if (value !== '' && value !== '#' && !/[A-Z]/.test(value)) {
      target.value = '';
      this.setCell(row, col, '');
      return;
    }

    // Compute next cell before setCell so we can arm the flag before
    // renderGrid → restoreActiveCellFocus runs (which would otherwise
    // schedule a parasitic rAF that re-focuses the current cell).
    let next: { row: number; col: number } | null = null;
    if (value !== '') {
      next = this.findNextEditableCell(
        row,
        col,
        this.orientation === 'across' ? 0 : 1,
        this.orientation === 'across' ? 1 : 0,
      );
      if (next) {
        this.suppressRestoreFocusOnce = true;
      }
    }

    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }

    this.setCell(row, col, value);

    if (next) {
      this.activeCell = next;
      this.setActiveCell(next.row, next.col, true);
    }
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
      this.setCell(row, col, '');
      this.setActiveCell(row, col, true);
      return;
    }
    if (input.value) {
      this.setCell(row, col, '');
      this.moveFromCellByOrientation(row, col, -1);
      return;
    }
    const previous = this.getAdjacentEditableCellInOrientation(row, col, -1);
    if (previous) this.setCell(previous.row, previous.col, '');
  }

  private attachKeyboardNavigation(gridContainer: HTMLElement): void {
    if (gridContainer.dataset.crosswordNavAttached === 'true') return;
    gridContainer.dataset.crosswordNavAttached = 'true';

    bindGridNavigation(gridContainer, this.moveFocus.bind(this), this.eraseCell.bind(this));
  }

  private moveByDirection(row: number, col: number, dr: number, dc: number): void {
    const next = this.findNextEditableCell(row, col, dr, dc);
    if (!next || !this.gridElement) return;
    this.setActiveCell(next.row, next.col, true);
  }

  private moveFromCellByOrientation(row: number, col: number, direction: 1 | -1): void {
    const next = this.getAdjacentEditableCellInOrientation(row, col, direction);
    if (!next || !this.gridElement) return;
    this.setActiveCell(next.row, next.col, true);
  }

  private getAdjacentEditableCellInOrientation(
    row: number,
    col: number,
    direction: 1 | -1,
  ): { row: number; col: number } | null {
    const [dr, dc] = this.orientation === 'across'
      ? [0, direction]
      : [direction, 0];

    return this.findNextEditableCell(row, col, dr, dc);
  }

  private findNextEditableCell(
    row: number,
    col: number,
    dr: number,
    dc: number,
  ): { row: number; col: number } | null {
    const cells = this.getCells();
    if (!cells) return null;
    const rows = cells.length;
    const cols = cells[0]?.length ?? 0;
    if (rows === 0 || cols === 0) return null;

    let nextRow = row;
    let nextCol = col;
    for (let index = 0; index < rows * cols; index++) {
      nextRow = (nextRow + dr + rows) % rows;
      nextCol = (nextCol + dc + cols) % cols;
      const cell = cells[nextRow]?.[nextCol];
      if (cell && !cell.isInitial && (!cell.isBlack || this.silentBlackCells)) {
        return { row: nextRow, col: nextCol };
      }
    }

    return null;
  }

  private restoreActiveCellFocus(): void {
    if (this.suppressRestoreFocusOnce) {
      this.suppressRestoreFocusOnce = false;
      return;
    }

    if (!this.gridElement || !this.activeCell) return;
    this.focusCell(this.activeCell.row, this.activeCell.col, true);
  }

  private updateModeToggleButton(): void {
    if (!this.gridElement) return;
    const toggle = this.gridElement.querySelector('.tp-crossword-mode-toggle') as HTMLButtonElement | null;
    if (!toggle) return;
    toggle.textContent = this.getModeToggleIcon();
    toggle.setAttribute('aria-label', `Switch mode (current: ${this.orientation})`);
    toggle.title = `Mode: ${this.orientation}`;
  }

  private focusCell(row: number, col: number, selectIfEditable: boolean): void {
    if (!this.gridElement) return;
    const input = this.gridElement.querySelector(
      `input[data-row="${row}"][data-col="${col}"]`,
    ) as HTMLInputElement | null;
    if (!input) return;

    requestAnimationFrame(() => {
      input.focus();
      if (selectIfEditable && !input.readOnly && input.value !== '') {
        input.select();
      }
    });
  }

  private handleUserNavigation(row: number, col: number): void {
    if (this.revealIncorrect) {
      this.hideIncorrectCells();
    }
    this.setActiveCell(row, col);
  }

  private refreshActiveHighlights(): void {
    if (!this.gridElement) {
      return;
    }

    const inputs = this.gridElement.querySelectorAll<HTMLElement>('.tp-crossword-cell');
    for (const element of inputs) {
      element.classList.remove('current-word-primary', 'current-word-secondary', 'current-cell');
    }

    if (!this.activeCell) {
      return;
    }

    const cells = this.getCells();
    if (!cells) {
      return;
    }

    for (const cell of this.getWordCellsForOrientation(this.orientation)) {
      const td = this.gridElement.querySelector(
        `.tp-crossword-cell input[data-row="${cell.row}"][data-col="${cell.col}"]`,
      )?.closest('.tp-crossword-cell') as HTMLElement | null;
      if (td) {
        td.classList.add('current-word-primary');
      }
    }

    const secondaryOrientation = this.orientation === 'across' ? 'down' : 'across';
    for (const cell of this.getWordCellsForOrientation(secondaryOrientation)) {
      const td = this.gridElement.querySelector(
        `.tp-crossword-cell input[data-row="${cell.row}"][data-col="${cell.col}"]`,
      )?.closest('.tp-crossword-cell') as HTMLElement | null;
      if (td && !td.classList.contains('current-word-primary')) {
        td.classList.add('current-word-secondary');
      }
    }

    const active = this.activeCell;
    if (active) {
      const td = this.gridElement.querySelector(
        `.tp-crossword-cell input[data-row="${active.row}"][data-col="${active.col}"]`,
      )?.closest('.tp-crossword-cell') as HTMLElement | null;
      if (td) {
        td.classList.add('current-cell');
      }
    }
  }

  private getHighlightRole(row: number, col: number): 'primary' | 'secondary' | null {
    if (this.getWordCellsForOrientation(this.orientation).some((cell) => cell.row === row && cell.col === col)) {
      return 'primary';
    }

    const secondaryOrientation = this.orientation === 'across' ? 'down' : 'across';
    if (
      this.getWordCellsForOrientation(secondaryOrientation).some(
        (cell) => cell.row === row && cell.col === col,
      )
    ) {
      return 'secondary';
    }

    return null;
  }

  private getCurrentWordCells(): Array<{ row: number; col: number }> {
    return this.getWordCellsForOrientation(this.orientation);
  }

  private getWordCellsForOrientation(
    orientation: CrosswordOrientation,
  ): Array<{ row: number; col: number }> {
    const active = this.activeCell;
    const cells = this.getCells();
    if (!active || !cells) {
      return [];
    }

    const activeCell = cells[active.row]?.[active.col];
    if (!activeCell) {
      return [];
    }

    if (this.silentBlackCells) {
      const result: Array<{ row: number; col: number }> = [];
      if (orientation === 'across') {
        for (let col = 0; col < (cells[0]?.length ?? 0); col++) {
          result.push({ row: active.row, col });
        }
      } else {
        for (let row = 0; row < cells.length; row++) {
          result.push({ row, col: active.col });
        }
      }
      return result;
    }

    if (activeCell.isBlack) {
      return [];
    }

    const dr = orientation === 'across' ? 0 : 1;
    const dc = orientation === 'across' ? 1 : 0;
    const rows = cells.length;
    const cols = cells[0]?.length ?? 0;

    let startRow = active.row;
    let startCol = active.col;
    while (startRow - dr >= 0 && startCol - dc >= 0) {
      const prevRow = startRow - dr;
      const prevCol = startCol - dc;
      const prevCell = cells[prevRow]?.[prevCol];
      if (!prevCell || prevCell.isBlack) {
        break;
      }
      startRow = prevRow;
      startCol = prevCol;
    }

    const result: Array<{ row: number; col: number }> = [];
    let currentRow = startRow;
    let currentCol = startCol;
    while (currentRow < rows && currentCol < cols) {
      const current = cells[currentRow]?.[currentCol];
      if (!current || current.isBlack) {
        break;
      }
      result.push({ row: currentRow, col: currentCol });
      currentRow += dr;
      currentCol += dc;
    }

    return result;
  }

  private getAcrossWordPartIndex(row: number, col: number): number {
    const cells = this.getCells();
    if (!cells) return 0;

    let partIndex = -1;
    for (let currentCol = 0; currentCol < (cells[0]?.length ?? 0); currentCol++) {
      const cell = cells[row]?.[currentCol];
      if (!cell || cell.isBlack) continue;
      const left = currentCol > 0 ? cells[row]?.[currentCol - 1] : null;
      const isWordStart = currentCol === 0 || !!left?.isBlack;
      if (isWordStart) {
        partIndex += 1;
      }
      if (currentCol === col) {
        return Math.max(partIndex, 0);
      }
    }

    return 0;
  }

  private getDownWordPartIndex(row: number, col: number): number {
    const cells = this.getCells();
    if (!cells) return 0;

    let partIndex = -1;
    for (let currentRow = 0; currentRow < cells.length; currentRow++) {
      const cell = cells[currentRow]?.[col];
      if (!cell || cell.isBlack) continue;
      const top = currentRow > 0 ? cells[currentRow - 1]?.[col] : null;
      const isWordStart = currentRow === 0 || !!top?.isBlack;
      if (isWordStart) {
        partIndex += 1;
      }
      if (currentRow === row) {
        return Math.max(partIndex, 0);
      }
    }

    return 0;
  }

  private getCells(): CrosswordCell[][] | null {
    const state = this.board?.getState();
    return state ? (state.cells as CrosswordCell[][]) : null;
  }

  private getAcrossWordLength(row: number, col: number): number {
    const cells = this.getCells();
    if (!cells) return 0;

    const cell = cells[row]?.[col];
    if (!cell || cell.isBlack) return 0;

    // Find the start of the word
    let startCol = col;
    for (let c = col - 1; c >= 0; c--) {
      if (cells[row]?.[c]?.isBlack) break;
      startCol = c;
    }

    // Count the length
    let length = 0;
    for (let c = startCol; c < (cells[0]?.length ?? 0); c++) {
      if (cells[row]?.[c]?.isBlack) break;
      length += 1;
    }

    return length;
  }

  private getDownWordLength(row: number, col: number): number {
    const cells = this.getCells();
    if (!cells) return 0;

    const cell = cells[row]?.[col];
    if (!cell || cell.isBlack) return 0;

    // Find the start of the word
    let startRow = row;
    for (let r = row - 1; r >= 0; r--) {
      if (cells[r]?.[col]?.isBlack) break;
      startRow = r;
    }

    // Count the length
    let length = 0;
    for (let r = startRow; r < cells.length; r++) {
      if (cells[r]?.[col]?.isBlack) break;
      length += 1;
    }

    return length;
  }

  private getIncorrectCoords(): Array<{ row: number; col: number }> {
    const cells = this.getCells();
    if (!cells) return [];

    const incorrect: Array<{ row: number; col: number }> = [];
    for (let row = 0; row < cells.length; row++) {
      for (let col = 0; col < (cells[0]?.length ?? 0); col++) {
        const cell = cells[row]?.[col];
        if (
          cell &&
          !cell.isBlack &&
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
}
