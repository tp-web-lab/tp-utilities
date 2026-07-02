/**
 * @module board/board-types
 * @summary Generic types for rectangular game boards.
 */

/**
 * Coordinates of a cell on the board.
 */
export interface CellCoord {
  row: number;
  col: number;
}

/**
 * A single cell containing a value and metadata.
 */
export interface Cell<T> {
  value: T;
  isEditable: boolean;
  isError?: boolean;
  metadata?: Record<string, unknown>;
}

/**
 * State of a single cell change in history.
 */
export interface CellChange<T> {
  coord: CellCoord;
  oldValue: T;
  newValue: T;
  timestamp: number;
  oldCellSnapshot?: Record<string, unknown>;
  newCellSnapshot?: Record<string, unknown>;
}

/**
 * History entry tracking a board change.
 */
export interface HistoryEntry<T> {
  changes: CellChange<T>[];
  timestamp: number;
  label?: string;
}

/**
 * Complete board state snapshot.
 */
export interface BoardState<T> {
  cells: Cell<T>[][];
  history: HistoryEntry<T>[];
  historyIndex: number;
  isComplete?: boolean;
}

/**
 * Board configuration.
 */
export interface BoardConfig {
  rows: number;
  cols: number;
}

/**
 * Board validation result.
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Event emitted when a cell changes.
 */
export interface CellChangeEvent<T> {
  coord: CellCoord;
  oldValue: T;
  newValue: T;
  source: 'user' | 'system';
}

/**
 * Event emitted when board completes.
 */
export interface BoardCompleteEvent {
  timestamp: number;
  duration: number;
}
