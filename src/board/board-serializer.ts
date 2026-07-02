/**
 * @module board/board-serializer
 * @summary Serialize and deserialize board state.
 */

import type { BoardState, Cell } from './board-types.js';

/**
 * Serialize board state to JSON.
 */
export function serializeBoardState<T>(state: BoardState<T>): string {
  return JSON.stringify(state, null, 2);
}

/**
 * Deserialize board state from JSON.
 */
export function deserializeBoardState<T>(json: string): BoardState<T> {
  try {
    return JSON.parse(json) as BoardState<T>;
  } catch (error) {
    throw new Error(
      `Failed to deserialize board state: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Serialize cells to a compact string format (for display/debugging).
 */
export function serializeCells<T>(
  cells: Cell<T>[][],
  valueToString: (value: T) => string,
): string {
  return cells
    .map((row) =>
      row
        .map((cell) => {
          if (!cell.isEditable) return '#';
          return valueToString(cell.value);
        })
        .join(' '),
    )
    .join('\n');
}

/**
 * Export board state as downloadable JSON.
 */
export function exportBoardState<T>(
  state: BoardState<T>,
  filename: string,
): void {
  const json = serializeBoardState(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}
