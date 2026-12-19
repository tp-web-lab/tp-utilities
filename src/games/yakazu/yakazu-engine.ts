/**
 * @module games/yakazu/yakazu-engine
 * @summary Core Yakazu game engine.
 */

import type { CellCoord } from '../../board/board-types.js';
import { bindGridNavigation, gridInput } from '../grid-navigation.js';
import { Board } from '../../board/board.js';
import { parseYakazu } from './yakazu-parser.js';
import { validateYakazu } from './yakazu-rules.js';
import type {
  YakazuCell,
  YakazuDigit,
  YakazuEntryMode,
  YakazuValue,
  YakazuValidationResult,
} from './yakazu-types.js';

const YAKAZU_DIGITS: YakazuDigit[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Notification of a move in the Yakazu puzzle. */
export interface YakazuStateChangeEvent {
  /** Action that triggered this notification. */
  kind: 'input' | 'undo' | 'redo' | 'assist';
  /** Row affected by the action, when applicable. */
  row: number;
  /** Column affected by the action, when applicable. */
  col: number;
}

/** Callbacks for the Yakazu engine. */
export interface YakazuEngineOptions {
  /** Callback invoked when the game state changes. */
  onChange?: (event: YakazuStateChangeEvent) => void;
}

/** Manage moves, history and rendering for a Yakazu puzzle. */
export class YakazuEngine {
  private board: Board<YakazuValue> | null = null;
  private gridElement: HTMLElement | null = null;
  private readonly onChange?: (event: YakazuStateChangeEvent) => void;
  private activeCell: { row: number; col: number } | null = null;
  private revealIncorrect = false;
  private initialPuzzle = '';
  private entryMode: YakazuEntryMode = 'game';

  constructor(options: YakazuEngineOptions = {}) {
    this.onChange = options.onChange;
  }

  /** Load a puzzle and prepare its initial state. */
  initialize(puzzle: string): void {
    const cells = parseYakazu(puzzle);
    this.board = new Board(
      { rows: cells.length, cols: cells[0]?.length ?? 0 },
      cells,
    );
    this.initialPuzzle = puzzle;
    this.revealIncorrect = false;
    this.activeCell = null;
    this.entryMode = 'game';
  }

  /** Render the current cells into the grid. */
  renderGrid(gridContainer: HTMLElement): void {
    const cells = this.getYakazuCells();
    const dimensions = this.board?.getDimensions();
    if (!cells || !dimensions) {
      throw new Error('Engine not initialized. Call initialize() first.');
    }

    this.gridElement = gridContainer;
    gridContainer.innerHTML = '';
    gridContainer.className = 'tp-yakazu-grid';
    gridContainer.style.gridTemplateColumns = `repeat(${dimensions.cols}, minmax(0, 1fr))`;

    const validation = this.getValidation();
    const incorrect = new Set(validation.conflicts.map(({ coord }) => `${coord.row}:${coord.col}`));

    for (let row = 0; row < dimensions.rows; row++) {
      for (let col = 0; col < dimensions.cols; col++) {
        const cell = cells[row]?.[col];
        if (!cell) continue;

        const cellEl = document.createElement('div');
        cellEl.className = 'tp-yakazu-cell';

        if (cell.isBlack) {
          cellEl.classList.add('black');
          cellEl.addEventListener('click', () => {
            this.clearActiveCell();
          });
          gridContainer.appendChild(cellEl);
          continue;
        }

        if (cell.isInitial) {
          cellEl.classList.add('initial');
        }

        if (this.revealIncorrect && !cell.isInitial && incorrect.has(`${row}:${col}`)) {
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
        input.className = 'tp-yakazu-input';
        input.value = cell.value;
        input.maxLength = 1;
        input.inputMode = 'numeric';
        input.readOnly = cell.isInitial;
        input.dataset.row = String(row);
        input.dataset.col = String(col);
        input.setAttribute('aria-label', `Yakazu cell ${row + 1},${col + 1}`);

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

        cellEl.appendChild(input);
        gridContainer.appendChild(cellEl);
      }
    }

    this.attachKeyboardNavigation(gridContainer);
    this.restoreActiveCellFocus();
  }

  /** Check the current puzzle state. */
  getValidation(): YakazuValidationResult {
    const cells = this.getYakazuCells();
    if (!cells) {
      return { isValid: true, isComplete: false, conflicts: [] };
    }

    return validateYakazu(cells);
  }

  /** Count unfilled playable cells. */
  countEmptyCells(): number {
    const cells = this.getYakazuCells();
    if (!cells) return 0;

    return cells.flat().filter((cell) => !cell.isBlack && cell.value === '').length;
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

  /** Return the current value or note entry mode. */
  getEntryMode(): YakazuEntryMode {
    return this.entryMode;
  }

  /** Switch between entering answers and candidate notes. */
  toggleEntryMode(): YakazuEntryMode {
    this.entryMode = this.entryMode === 'game' ? 'note' : 'game';
    this.onChange?.({
      kind: 'assist',
      row: this.activeCell?.row ?? -1,
      col: this.activeCell?.col ?? -1,
    });
    return this.entryMode;
  }

  /** Return the selected cell coordinates or null. */
  getActiveCell(): CellCoord | null {
    return this.activeCell ? { ...this.activeCell } : null;
  }

  /** Select a cell by its row and column. */
  setActiveCell(row: number, col: number, focus = false): void {
    const previous = this.activeCell;
    this.activeCell = { row, col };
    if (this.revealIncorrect) {
      this.revealIncorrect = false;
      if (this.gridElement) {
        this.renderGrid(this.gridElement);
      }
      if (focus) {
        this.focusCell(row, col);
      }
      return;
    }
    this.refreshActiveHighlights();

    if (!previous || previous.row !== row || previous.col !== col) {
      this.onChange?.({ kind: 'assist', row, col });
    }

    if (focus) {
      this.focusCell(row, col);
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
  setCell(
    row: number,
    col: number,
    value: YakazuValue,
  ): void {
    if (!this.board) return;

    if (this.revealIncorrect) {
      this.revealIncorrect = false;
    }

    this.activeCell = { row, col };
    this.board.setCellState(
      { row, col },
      { value, notes: value === '' ? this.getCellNotesAt(row, col) : [] },
    );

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
      updates: { value: '' as YakazuValue },
    }));

    if (changes.length === 0) {
      return false;
    }

    const changed = this.board.setCellsState(changes, 'clear incorrect cells');
    this.revealIncorrect = false;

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

    const cells = this.getYakazuCells();
    const cell = cells?.[row]?.[col];
    if (!cell || cell.isBlack || cell.isInitial || typeof cell.solution !== 'string') {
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

    const cells = this.getYakazuCells();
    const dimensions = this.board.getDimensions();
    if (!cells) return false;

    const changes: Array<{
      coord: CellCoord;
      updates: { value: YakazuValue; notes: YakazuDigit[] };
    }> = [];

    for (let row = 0; row < dimensions.rows; row++) {
      for (let col = 0; col < dimensions.cols; col++) {
        const cell = cells[row]?.[col];
        if (
          !cell ||
          cell.isBlack ||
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

    const cells = parseYakazu(this.initialPuzzle);
    this.board = new Board({ rows: cells.length, cols: cells[0]?.length ?? 0 }, cells);
    this.revealIncorrect = false;
    this.activeCell = null;
    this.entryMode = 'game';

    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }

    this.onChange?.({ kind: 'assist', row: -1, col: -1 });
    return true;
  }

  private hideIncorrectCells(): void {
    this.revealIncorrect = false;
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
  }

  private getYakazuCells(): YakazuCell[][] | null {
    const state = this.board?.getState();
    return state ? (state.cells as YakazuCell[][]) : null;
  }

  private getIncorrectCoords(): Array<{ row: number; col: number }> {
    const cells = this.getYakazuCells();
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

    if (value && !/^[1-9]$/.test(value)) {
      target.value = '';
      value = '';
    }

    if (this.entryMode === 'note' && value !== '') {
      target.value = '';
      this.toggleNote(row, col, value as YakazuDigit);
      return;
    }

    this.setCell(row, col, value as YakazuValue);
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
  eraseCell(row: number, col: number): void {
    const input = gridInput(this.gridElement, row, col);
    if (!input || input.readOnly) return;
    if (this.entryMode === 'note') this.clearNotes(row, col);
    else this.setCell(row, col, '');
    this.setActiveCell(row, col, true);
  }

  private attachKeyboardNavigation(gridContainer: HTMLElement): void {
    if (gridContainer.dataset.yakazuNavAttached === 'true') {
      return;
    }

    gridContainer.dataset.yakazuNavAttached = 'true';

    bindGridNavigation(gridContainer, this.moveFocus.bind(this), this.eraseCell.bind(this));
  }

  private moveByDirection(row: number, col: number, rowStep: number, colStep: number): void {
    const next = this.findNextEditableCellWithWrap(row, col, rowStep, colStep);
    if (!next) return;
    this.setActiveCell(next.row, next.col, true);
  }

  private findNextEditableCellWithWrap(
    row: number,
    col: number,
    rowStep: number,
    colStep: number,
  ): { row: number; col: number } | null {
    const cells = this.getYakazuCells();
    const dimensions = this.board?.getDimensions();
    if (!cells || !dimensions) return null;

    let nextRow = row;
    let nextCol = col;
    for (let step = 1; step < Math.max(dimensions.rows, dimensions.cols); step++) {
      nextRow = (nextRow + rowStep + dimensions.rows) % dimensions.rows;
      nextCol = (nextCol + colStep + dimensions.cols) % dimensions.cols;
      const cell = cells[nextRow]?.[nextCol];
      if (cell && cell.isEditable && !cell.isBlack) {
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

    const cells = this.gridElement.querySelectorAll<HTMLElement>('.tp-yakazu-cell');
    for (const element of cells) {
      element.classList.remove('current-line', 'current-cell');
    }

    if (!this.activeCell) return;

    for (const cell of this.getHighlightedWordCells()) {
      const td = this.gridElement.querySelector(
        `input[data-row="${cell.row}"][data-col="${cell.col}"]`,
      )?.closest('.tp-yakazu-cell') as HTMLElement | null;
      if (td) {
        td.classList.add('current-line');
      }
    }

    const active = this.gridElement.querySelector(
      `input[data-row="${this.activeCell.row}"][data-col="${this.activeCell.col}"]`,
    )?.closest('.tp-yakazu-cell') as HTMLElement | null;
    if (active) {
      active.classList.add('current-cell');
    }
  }

  private isHighlightedCell(row: number, col: number): boolean {
    return this.getHighlightedWordCells().some((cell) => cell.row === row && cell.col === col);
  }

  private getHighlightedWordCells(): Array<{ row: number; col: number }> {
    const highlighted = new Map<string, { row: number; col: number }>();

    for (const cell of this.getWordCellsForOrientation('across')) {
      highlighted.set(`${cell.row}:${cell.col}`, cell);
    }

    for (const cell of this.getWordCellsForOrientation('down')) {
      highlighted.set(`${cell.row}:${cell.col}`, cell);
    }

    return [...highlighted.values()];
  }

  private getWordCellsForOrientation(
    orientation: 'across' | 'down',
  ): Array<{ row: number; col: number }> {
    const active = this.activeCell;
    const cells = this.getYakazuCells();
    const dimensions = this.board?.getDimensions();
    if (!active || !cells || !dimensions) {
      return [];
    }

    const activeCell = cells[active.row]?.[active.col];
    if (!activeCell || activeCell.isBlack) {
      return [];
    }

    const dr = orientation === 'across' ? 0 : 1;
    const dc = orientation === 'across' ? 1 : 0;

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
    while (currentRow < dimensions.rows && currentCol < dimensions.cols) {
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

  private restoreActiveCellFocus(): void {
    if (!this.gridElement || !this.activeCell) return;
    this.focusCell(this.activeCell.row, this.activeCell.col);
  }

  private getCellNotes(cell: YakazuCell): YakazuDigit[] {
    return [...(cell.notes ?? [])].sort();
  }

  private getCellNotesAt(row: number, col: number): YakazuDigit[] {
    const cell = this.getYakazuCells()?.[row]?.[col];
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

    this.activeCell = { row, col };
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'input', row, col });
  }

  private toggleNote(row: number, col: number, digit: YakazuDigit): void {
    if (!this.board) {
      return;
    }

    const cell = this.getYakazuCells()?.[row]?.[col];
    if (!cell || cell.isBlack || cell.value !== '') {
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

    this.activeCell = { row, col };
    if (this.gridElement) {
      this.renderGrid(this.gridElement);
    }
    this.onChange?.({ kind: 'input', row, col });
  }

  private createNotesElement(notes: YakazuDigit[]): HTMLElement {
    const notesEl = document.createElement('div');
    notesEl.className = 'tp-yakazu-notes';

    for (const digit of YAKAZU_DIGITS) {
      const noteEl = document.createElement('span');
      noteEl.textContent = notes.includes(digit) ? digit : '';
      notesEl.appendChild(noteEl);
    }

    return notesEl;
  }
}
