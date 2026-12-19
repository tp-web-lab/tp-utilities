/**
 * @module board/board-types
 * @summary Generic types for rectangular game boards.
 */

/**
 * Coordinates of a cell on the board.
 */
export interface CellCoord {
  /** Zero-based row index. */
  row: number;
  /** Zero-based column index. */
  col: number;
}

/**
 * A single cell containing a value and metadata.
 */
export interface Cell<T> {
  /** Current cell contents. */
  value: T;
  /** Whether the player can edit this cell. */
  isEditable: boolean;
  /** Whether to highlight this cell as incorrect. */
  isError?: boolean;
  /** Application-specific information attached to the cell. */
  metadata?: Record<string, unknown>;
}

/**
 * State of a single cell change in history.
 */
export interface CellChange<T> {
  /** Position of the edited cell. */
  coord: CellCoord;
  /** Value before the edit. */
  oldValue: T;
  /** Value after the edit. */
  newValue: T;
  /** Time of the edit. */
  timestamp: number;
  /** Cell state restored by undo. */
  oldCellSnapshot?: Record<string, unknown>;
  /** Cell state restored by redo. */
  newCellSnapshot?: Record<string, unknown>;
}

/**
 * History entry tracking a board change.
 */
export interface HistoryEntry<T> {
  /** Edits undone or redone together. */
  changes: CellChange<T>[];
  /** Time of this group of edits. */
  timestamp: number;
  /** Description of the grouped action. */
  label?: string;
}

/**
 * Complete board state snapshot.
 */
export interface BoardState<T> {
  /** Current cells in row order. */
  cells: Cell<T>[][];
  /** Recorded actions in chronological order. */
  history: HistoryEntry<T>[];
  /** Current position in the undo history. */
  historyIndex: number;
  /** Whether the board is complete. */
  isComplete?: boolean;
}

/**
 * Board configuration.
 */
export interface BoardConfig {
  /** Number of rows. */
  rows: number;
  /** Number of columns. */
  cols: number;
}

/**
 * Board validation result.
 */
export interface ValidationResult {
  /** Whether all checks passed. */
  isValid: boolean;
  /** Descriptions of failed checks. */
  errors: string[];
}

/**
 * Event emitted when a cell changes.
 */
export interface CellChangeEvent<T> {
  /** Position of the changed cell. */
  coord: CellCoord;
  /** Value before the change. */
  oldValue: T;
  /** Value after the change. */
  newValue: T;
  /** Origin of the change. */
  source: 'user' | 'system';
}

/**
 * Event emitted when board completes.
 */
export interface BoardCompleteEvent {
  /** Time of completion. */
  timestamp: number;
  /** Elapsed playing time. */
  duration: number;
}
