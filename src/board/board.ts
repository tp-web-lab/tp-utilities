/**
 * @module board/board
 * @summary Generic rectangular board with state management and history.
 */

import type {
  CellCoord,
  Cell,
  BoardState,
  BoardConfig,
  ValidationResult,
  HistoryEntry,
  CellChange,
} from './board-types.js';

/**
 * Generic board class for rectangular game boards.
 * Manages cell values, validation, and edit history.
 */
export class Board<T> {
  private rows: number;
  private cols: number;
  private cells: Cell<T>[][];
  private history: HistoryEntry<T>[] = [];
  private historyIndex = -1;
  private startTime = Date.now();

  constructor(
    config: BoardConfig,
    initialCells: Cell<T>[][],
  ) {
    this.rows = config.rows;
    this.cols = config.cols;
    this.cells = initialCells;

    if (this.cells.length !== this.rows) {
      throw new Error(
        `Expected ${this.rows} rows, got ${this.cells.length}`,
      );
    }

    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i]?.length !== this.cols) {
        throw new Error(
          `Row ${i}: expected ${this.cols} cols, got ${this.cells[i]?.length}`,
        );
      }
    }
  }

  /**
   * Get board dimensions.
   */
  getDimensions(): BoardConfig {
    return { rows: this.rows, cols: this.cols };
  }

  /**
   * Get a cell at coordinates.
   */
  getCell(coord: CellCoord): Cell<T> | null {
    if (!this.isValidCoord(coord)) return null;
    return this.cells[coord.row]?.[coord.col] ?? null;
  }

  /**
   * Get all cells.
   */
  getCells(): Cell<T>[][] {
    return this.cells.map((row) => [...row]);
  }

  /**
   * Update a full cell state snapshot. Only allowed for editable cells.
   */
  setCellState(
    coord: CellCoord,
    updates: Partial<Cell<T>> & Record<string, unknown>,
    label?: string,
  ): boolean {
    const cell = this.getCell(coord);
    if (!cell || !cell.isEditable) return false;

    const oldCellSnapshot = cloneCellSnapshot(cell);
    Object.assign(cell, updates);
    const newCellSnapshot = cloneCellSnapshot(cell);

    if (JSON.stringify(oldCellSnapshot) === JSON.stringify(newCellSnapshot)) {
      return false;
    }

    const change: CellChange<T> = {
      coord,
      oldValue: oldCellSnapshot.value as T,
      newValue: newCellSnapshot.value as T,
      timestamp: Date.now(),
      oldCellSnapshot,
      newCellSnapshot,
    };

    this.addToHistory([change], label);
    return true;
  }

  /**
   * Batch update multiple full cell state snapshots.
   */
  setCellsState(
    changes: Array<{ coord: CellCoord; updates: Partial<Cell<T>> & Record<string, unknown> }>,
    label?: string,
  ): boolean {
    const cellChanges: CellChange<T>[] = [];

    for (const { coord, updates } of changes) {
      const cell = this.getCell(coord);
      if (!cell || !cell.isEditable) continue;

      const oldCellSnapshot = cloneCellSnapshot(cell);
      Object.assign(cell, updates);
      const newCellSnapshot = cloneCellSnapshot(cell);

      if (JSON.stringify(oldCellSnapshot) === JSON.stringify(newCellSnapshot)) {
        continue;
      }

      cellChanges.push({
        coord,
        oldValue: oldCellSnapshot.value as T,
        newValue: newCellSnapshot.value as T,
        timestamp: Date.now(),
        oldCellSnapshot,
        newCellSnapshot,
      });
    }

    if (cellChanges.length > 0) {
      this.addToHistory(cellChanges, label);
      return true;
    }

    return false;
  }

  /**
   * Set a cell value. Only allowed for editable cells.
   */
  setCell(
    coord: CellCoord,
    newValue: T,
    label?: string,
  ): boolean {
    const cell = this.getCell(coord);
    if (!cell || !cell.isEditable) return false;

    const oldValue = cell.value;

    if (oldValue === newValue) return false;

    cell.value = newValue;

    const change: CellChange<T> = {
      coord,
      oldValue,
      newValue,
      timestamp: Date.now(),
    };

    this.addToHistory([change], label);
    return true;
  }

  /**
   * Batch set multiple cells.
   */
  setCells(
    changes: Array<{ coord: CellCoord; value: T }>,
    label?: string,
  ): boolean {
    const cellChanges: CellChange<T>[] = [];

    for (const { coord, value } of changes) {
      const cell = this.getCell(coord);
      if (!cell || !cell.isEditable) continue;

      if (cell.value !== value) {
        cellChanges.push({
          coord,
          oldValue: cell.value,
          newValue: value,
          timestamp: Date.now(),
        });
        cell.value = value;
      }
    }

    if (cellChanges.length > 0) {
      this.addToHistory(cellChanges, label);
      return true;
    }

    return false;
  }

  /**
   * Undo last action.
   */
  undo(): boolean {
    if (this.historyIndex < 0) return false;

    const entry = this.history[this.historyIndex];
    if (!entry) return false;

    for (const change of entry.changes) {
      const cell = this.getCell(change.coord);
      if (cell) {
        restoreCellSnapshot(cell, change.oldCellSnapshot, change.oldValue);
      }
    }

    this.historyIndex -= 1;
    return true;
  }

  /**
   * Redo last undone action.
   */
  redo(): boolean {
    if (this.historyIndex >= this.history.length - 1) return false;

    const entry = this.history[this.historyIndex + 1];
    if (!entry) return false;

    for (const change of entry.changes) {
      const cell = this.getCell(change.coord);
      if (cell) {
        restoreCellSnapshot(cell, change.newCellSnapshot, change.newValue);
      }
    }

    this.historyIndex += 1;
    return true;
  }

  /**
   * Check if undo is available.
   */
  canUndo(): boolean {
    return this.historyIndex >= 0;
  }

  /**
   * Check if redo is available.
   */
  canRedo(): boolean {
    return this.historyIndex < this.history.length - 1;
  }

  /**
   * Get current state.
   */
  getState(): BoardState<T> {
    return {
      cells: this.getCells(),
      history: this.history,
      historyIndex: this.historyIndex,
    };
  }

  /**
   * Validate the board. Subclasses override for game-specific rules.
   */
  validate(): ValidationResult {
    return {
      isValid: true,
      errors: [],
    };
  }

  /**
   * Check if board is complete. Subclasses override.
   */
  isComplete(): boolean {
    return false;
  }

  /**
   * Get elapsed time in milliseconds.
   */
  getElapsedTime(): number {
    return Date.now() - this.startTime;
  }

  /**
   * Reset board to initial state.
   */
  reset(): void {
    this.history = [];
    this.historyIndex = -1;
    this.startTime = Date.now();

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const cell = this.cells[row]?.[col];
        if (cell) {
          cell.value = '' as unknown as T;
          cell.isError = false;
        }
      }
    }
  }

  /**
   * Private: check if coordinates are valid.
   */
  private isValidCoord(coord: CellCoord): boolean {
    return (
      coord.row >= 0 &&
      coord.row < this.rows &&
      coord.col >= 0 &&
      coord.col < this.cols
    );
  }

  /**
   * Private: add changes to history.
   */
  private addToHistory(changes: CellChange<T>[], label?: string): void {
    this.history = this.history.slice(0, this.historyIndex + 1);

    this.history.push({
      changes,
      timestamp: Date.now(),
      label,
    });

    this.historyIndex = this.history.length - 1;
  }
}

function cloneCellSnapshot<T>(cell: Cell<T> | Record<string, unknown>): Record<string, unknown> {
  if (typeof structuredClone === 'function') {
    return structuredClone(cell) as Record<string, unknown>;
  }

  return JSON.parse(JSON.stringify(cell)) as Record<string, unknown>;
}

function restoreCellSnapshot<T>(
  cell: Cell<T>,
  snapshot: Record<string, unknown> | undefined,
  fallbackValue: T,
): void {
  if (snapshot) {
    for (const key of Object.keys(cell)) {
      if (!(key in snapshot)) {
        delete (cell as unknown as Record<string, unknown>)[key];
      }
    }

    Object.assign(cell as unknown as Record<string, unknown>, cloneCellSnapshot(snapshot));
    return;
  }

  cell.value = fallbackValue;
}
